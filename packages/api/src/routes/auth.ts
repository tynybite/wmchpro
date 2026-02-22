import { Hono } from 'hono';
import { z } from 'zod';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
const { hash, compare } = bcrypt;
import { db } from '../lib/db';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/jwt';
import { requireAuth, getUser } from '../middleware/auth';

const auth = new Hono();

// ---- In-memory auth code store (short-lived, for secure cross-origin login) ----
const authCodeStore = new Map<string, { accessToken: string; refreshToken: string; expiresAt: number }>();

// Clean expired codes every 60s
setInterval(() => {
  const now = Date.now();
  for (const [code, data] of authCodeStore) {
    if (data.expiresAt < now) authCodeStore.delete(code);
  }
}, 60_000);

// ---- Account lockout tracking (in-memory) ----
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const loginAttempts = new Map<string, { count: number; lockedUntil: number }>();

// Clean stale lockout entries every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [email, data] of loginAttempts) {
    if (data.lockedUntil < now && data.count === 0) loginAttempts.delete(email);
  }
}, 5 * 60_000);

// ---- POST /auth/login ----
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

auth.post('/login', async (c) => {
  const body = await c.req.json();
  const result = loginSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { email, password } = result.data;

  // Check account lockout
  const attempts = loginAttempts.get(email);
  if (attempts && attempts.lockedUntil > Date.now()) {
    const remainingSeconds = Math.ceil((attempts.lockedUntil - Date.now()) / 1000);
    return c.json({
      success: false,
      error: `Account is temporarily locked. Try again in ${Math.ceil(remainingSeconds / 60)} minutes.`,
    }, 429);
  }

  // Find user
  const user = await db.user.findUnique({
    where: { email },
    include: { profile: true },
  });

  if (!user) {
    // Track failed attempt even for non-existent users (prevent enumeration)
    recordFailedAttempt(email);
    return c.json({ success: false, error: 'Invalid email or password' }, 401);
  }

  // Verify password
  const validPassword = await compare(password, user.hashedPassword);
  if (!validPassword) {
    recordFailedAttempt(email);
    const current = loginAttempts.get(email);
    if (current && current.lockedUntil > Date.now()) {
      return c.json({
        success: false,
        error: `Too many failed attempts. Account locked for 15 minutes.`,
      }, 429);
    }
    return c.json({ success: false, error: 'Invalid email or password' }, 401);
  }

  // Successful login — clear failed attempts
  loginAttempts.delete(email);

  // Create session in DB (manual, no Lucia)
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await db.session.create({
    data: { id: sessionId, userId: user.id, expiresAt },
  });

  // Sign tokens
  const accessToken = signAccessToken({
    userId: user.id,
    email: user.email,
    role: user.role,
    profileId: user.profile?.id,
    fullName: user.profile?.fullName,
    sessionId,
  });

  const refreshToken = signRefreshToken({
    userId: user.id,
    sessionId,
  });

  // Generate a one-time auth code for secure cross-origin redirect
  const authCode = crypto.randomBytes(32).toString('hex');
  authCodeStore.set(authCode, {
    accessToken,
    refreshToken,
    expiresAt: Date.now() + 30_000, // 30 seconds TTL
  });

  return c.json({
    success: true,
    data: {
      authCode, // Frontend uses this for secure redirect (not the raw tokens)
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        fullName: user.profile?.fullName ?? '',
        avatarUrl: user.profile?.avatarUrl ?? null,
      },
    },
  });
});

function recordFailedAttempt(email: string) {
  const current = loginAttempts.get(email) || { count: 0, lockedUntil: 0 };
  current.count += 1;
  if (current.count >= MAX_LOGIN_ATTEMPTS) {
    current.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    current.count = 0; // Reset count after locking
  }
  loginAttempts.set(email, current);
}

// ---- POST /auth/exchange-code ----
// Server-to-server exchange: short-lived auth code → tokens
auth.post('/exchange-code', async (c) => {
  const body = await c.req.json();
  const { code } = body;

  if (!code || typeof code !== 'string') {
    return c.json({ success: false, error: 'Auth code is required' }, 400);
  }

  const stored = authCodeStore.get(code);

  if (!stored || stored.expiresAt < Date.now()) {
    authCodeStore.delete(code);
    return c.json({ success: false, error: 'Invalid or expired auth code' }, 401);
  }

  // Delete code immediately (one-time use)
  authCodeStore.delete(code);

  return c.json({
    success: true,
    data: {
      accessToken: stored.accessToken,
      refreshToken: stored.refreshToken,
    },
  });
});

// ---- POST /auth/logout ----
auth.post('/logout', requireAuth, async (c) => {
  const user = getUser(c);

  // Invalidate the session in DB
  try {
    await db.session.delete({ where: { id: user.sessionId } });
  } catch {
    // Session may already be deleted — that's OK
  }

  return c.json({ success: true });
});

// ---- POST /auth/refresh ----
auth.post('/refresh', async (c) => {
  const body = await c.req.json();
  const { refreshToken: token } = body;

  if (!token) {
    return c.json({ success: false, error: 'Refresh token required' }, 400);
  }

  try {
    const payload = verifyRefreshToken(token);

    // Verify session still exists in DB
    const session = await db.session.findUnique({
      where: { id: payload.sessionId },
    });

    if (!session || session.expiresAt < new Date()) {
      return c.json({ success: false, error: 'Session expired' }, 401);
    }

    // Fetch fresh user data
    const user = await db.user.findUnique({
      where: { id: payload.userId },
      include: { profile: true },
    });

    if (!user) {
      return c.json({ success: false, error: 'User not found' }, 401);
    }

    // Issue new access token
    const accessToken = signAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      profileId: user.profile?.id,
      fullName: user.profile?.fullName,
      sessionId: payload.sessionId,
    });

    return c.json({ success: true, data: { accessToken } });
  } catch {
    return c.json({ success: false, error: 'Invalid refresh token' }, 401);
  }
});

// ---- GET /auth/me ----
auth.get('/me', requireAuth, async (c) => {
  const tokenUser = getUser(c);

  const user = await db.user.findUnique({
    where: { id: tokenUser.userId },
    include: { profile: true },
  });

  if (!user) {
    return c.json({ success: false, error: 'User not found' }, 404);
  }

  return c.json({
    success: true,
    data: {
      id: user.id,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
      profile: user.profile ? {
        id: user.profile.id,
        fullName: user.profile.fullName,
        avatarUrl: user.profile.avatarUrl,
        phone: user.profile.phone,
      } : null,
    },
  });
});

// ---- PATCH /auth/me ----
const updateProfileSchema = z.object({
  fullName: z.string().min(1).optional(),
  phone: z.string().optional(),
  avatarUrl: z.string().url().optional().nullable(),
});

auth.patch('/me', requireAuth, async (c) => {
  const tokenUser = getUser(c);
  const body = await c.req.json();
  const result = updateProfileSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const profile = await db.profile.findUnique({ where: { userId: tokenUser.userId } });
  if (!profile) {
    return c.json({ success: false, error: 'Profile not found' }, 404);
  }

  const updated = await db.profile.update({
    where: { id: profile.id },
    data: result.data,
  });

  return c.json({
    success: true,
    data: {
      fullName: updated.fullName,
      phone: updated.phone,
      avatarUrl: updated.avatarUrl,
    },
  });
});

// ---- POST /auth/register (admin-only user creation) ----
const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(1),
  role: z.enum(['ADMIN', 'MODERATOR', 'TEACHER', 'STUDENT']),
  phone: z.string().optional(),
});

auth.post('/register', requireAuth, async (c) => {
  const currentUser = getUser(c);

  // Only admins can create users
  if (currentUser.role !== 'ADMIN') {
    return c.json({ success: false, error: 'Only admins can create users' }, 403);
  }

  const body = await c.req.json();
  const result = registerSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { email, password, fullName, role, phone } = result.data;

  // Check if email already exists
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return c.json({ success: false, error: 'Email already registered' }, 409);
  }

  // Hash password
  const hashedPassword = await hash(password, 12);

  // Create user + profile in transaction
  const user = await db.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: { email, hashedPassword, role: role as any },
    });

    await tx.profile.create({
      data: {
        userId: newUser.id,
        fullName,
        phone,
      },
    });

    return newUser;
  });

  return c.json({
    success: true,
    data: { id: user.id, email: user.email, role: user.role },
  }, 201);
});

// ---- Password Reset Token Store (in-memory, 15-minute TTL) ----
const resetTokenStore = new Map<string, { userId: string; email: string; expiresAt: number }>();

// Clean expired reset tokens every 5 minutes
setInterval(() => {
  const now = Date.now();
  for (const [token, data] of resetTokenStore) {
    if (data.expiresAt < now) resetTokenStore.delete(token);
  }
}, 5 * 60_000);

// ---- POST /auth/forgot-password ----
const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

auth.post('/forgot-password', async (c) => {
  const body = await c.req.json();
  const result = forgotPasswordSchema.safeParse(body);
  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { email } = result.data;

  // Always return success to prevent email enumeration
  const user = await db.user.findUnique({ where: { email } });

  if (user) {
    // Invalidate any existing tokens for this user
    for (const [token, data] of resetTokenStore) {
      if (data.userId === user.id) resetTokenStore.delete(token);
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    resetTokenStore.set(resetToken, {
      userId: user.id,
      email: user.email,
      expiresAt: Date.now() + 15 * 60_000, // 15 minutes
    });

    // TODO: Send email with reset link
    // For now, log the reset link (dev only)
    const landingUrl = process.env.LANDING_URL || 'http://localhost:4321';
    console.log(`\n🔑 Password reset link for ${email}:`);
    console.log(`   ${landingUrl}/reset-password?token=${resetToken}\n`);
  }

  return c.json({
    success: true,
    message: 'If an account with that email exists, a   password reset link has been sent.',
  });
});

// ---- POST /auth/reset-password ----
const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

auth.post('/reset-password', async (c) => {
  const body = await c.req.json();
  const result = resetPasswordSchema.safeParse(body);
  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { token, password } = result.data;

  const stored = resetTokenStore.get(token);
  if (!stored || stored.expiresAt < Date.now()) {
    resetTokenStore.delete(token);
    return c.json({ success: false, error: 'Invalid or expired reset token' }, 400);
  }

  // Hash new password and update user
  const hashedPassword = await hash(password, 12);
  await db.user.update({
    where: { id: stored.userId },
    data: { hashedPassword },
  });

  // Delete the used token
  resetTokenStore.delete(token);

  // Invalidate all sessions for this user (security: force re-login)
  await db.session.deleteMany({ where: { userId: stored.userId } });

  return c.json({ success: true, message: 'Password has been reset successfully.' });
});

export default auth;
