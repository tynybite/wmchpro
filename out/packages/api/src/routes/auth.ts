import { Hono } from 'hono';
import { z } from 'zod';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
const { hash, compare } = bcrypt;
import { db } from '../lib/db';
import { Role } from '../lib/generated-prisma/index.js';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../lib/jwt';
import { requireAuth, getUser } from '../middleware/auth';
import { verifySync } from 'otplib';
import { sendEmail, loginOtpEmail, forgotPasswordLinkEmail } from '../services/email';
import { redis } from '../lib/redis';
import fs from 'fs';
import path from 'path';

const auth = new Hono();

// ---- In-memory fallback stores (used when Redis is unavailable) ----
const _authCodeStore = new Map<string, { accessToken: string; refreshToken: string; expiresAt: number }>();
const _temp2faStore = new Map<string, { userId: string; expiresAt: number; otp?: string; lastOtpSentAt?: number }>();
const _loginAttempts = new Map<string, { count: number; lockedUntil: number }>();

// Clean in-memory fallback stores every 60s
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of _authCodeStore) if (v.expiresAt < now) _authCodeStore.delete(k);
  for (const [k, v] of _temp2faStore) if (v.expiresAt < now) _temp2faStore.delete(k);
  for (const [email, v] of _loginAttempts) if (v.lockedUntil < now && v.count === 0) _loginAttempts.delete(email);
}, 60_000);

// ---- Redis-backed auth store helpers ----

async function setAuthCode(code: string, data: { accessToken: string; refreshToken: string; expiresAt: number }) {
  const ttlSec = Math.ceil((data.expiresAt - Date.now()) / 1000);
  if (redis) {
    await redis.set(`auth:code:${code}`, JSON.stringify(data), 'EX', ttlSec);
  } else {
    _authCodeStore.set(code, data);
  }
}

async function getAuthCode(code: string) {
  if (redis) {
    const raw = await redis.get(`auth:code:${code}`);
    return raw ? (JSON.parse(raw) as { accessToken: string; refreshToken: string; expiresAt: number }) : null;
  }
  return _authCodeStore.get(code) ?? null;
}

async function delAuthCode(code: string) {
  if (redis) await redis.del(`auth:code:${code}`);
  else _authCodeStore.delete(code);
}

async function setTemp2fa(token: string, data: { userId: string; expiresAt: number; otp?: string; lastOtpSentAt?: number }) {
  const ttlSec = Math.ceil((data.expiresAt - Date.now()) / 1000);
  if (redis) {
    await redis.set(`auth:2fa:${token}`, JSON.stringify(data), 'EX', ttlSec);
  } else {
    _temp2faStore.set(token, data);
  }
}

async function getTemp2fa(token: string) {
  if (redis) {
    const raw = await redis.get(`auth:2fa:${token}`);
    return raw ? (JSON.parse(raw) as { userId: string; expiresAt: number; otp?: string; lastOtpSentAt?: number }) : null;
  }
  return _temp2faStore.get(token) ?? null;
}

async function delTemp2fa(token: string) {
  if (redis) await redis.del(`auth:2fa:${token}`);
  else _temp2faStore.delete(token);
}

// ---- Account lockout tracking ----
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes

async function getLoginAttempts(email: string) {
  if (redis) {
    const raw = await redis.get(`auth:lockout:${email}`);
    return raw ? (JSON.parse(raw) as { count: number; lockedUntil: number }) : null;
  }
  return _loginAttempts.get(email) ?? null;
}

async function recordFailedAttempt(email: string) {
  const current = (await getLoginAttempts(email)) ?? { count: 0, lockedUntil: 0 };
  current.count += 1;
  if (current.count >= MAX_LOGIN_ATTEMPTS) {
    current.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    current.count = 0;
  }
  const ttlSec = current.lockedUntil > Date.now() ? Math.ceil((current.lockedUntil - Date.now()) / 1000) : 60 * 16;
  if (redis) {
    await redis.set(`auth:lockout:${email}`, JSON.stringify(current), 'EX', ttlSec);
  } else {
    _loginAttempts.set(email, current);
  }
}

async function clearLoginAttempts(email: string) {
  if (redis) await redis.del(`auth:lockout:${email}`);
  else _loginAttempts.delete(email);
}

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
  const attempts = await getLoginAttempts(email);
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
    await recordFailedAttempt(email);
    return c.json({ success: false, error: 'Invalid email or password' }, 401);
  }

  // Verify password
  const validPassword = await compare(password, user.hashedPassword);
  if (!validPassword) {
    await recordFailedAttempt(email);
    const current = await getLoginAttempts(email);
    if (current && current.lockedUntil > Date.now()) {
      return c.json({
        success: false,
        error: `Too many failed attempts. Account locked for 15 minutes.`,
      }, 429);
    }
    return c.json({ success: false, error: 'Invalid email or password' }, 401);
  }

  // Successful login — clear failed attempts
  await clearLoginAttempts(email);

  // Check if password change is forced
  if (user.mustChangePassword) {
    // Issue a temporary token just for password change
    const changePwdToken = crypto.randomBytes(32).toString('hex');
    await setTemp2fa(changePwdToken, {
      userId: user.id,
      expiresAt: Date.now() + 15 * 60_000, // 15 mins to change password
      otp: '', // Not used here
    });

    return c.json({
      success: true,
      data: {
        mustChangePassword: true,
        tempToken: changePwdToken,
      },
    });
  }

  // Check 2FA Status
  if (user.twoFactorAppEnabled || user.twoFactorEmailEnabled) {
    // Requires 2FA verification before issuing actual session
    const allowedMethods: string[] = [];
    if (user.twoFactorAppEnabled) allowedMethods.push('APP');
    // EMAIL is always available as a fallback when any 2FA is active
    if (!allowedMethods.includes('EMAIL')) allowedMethods.push('EMAIL');

    const tempToken = crypto.randomBytes(32).toString('hex');
    // Always generate email OTP — it's needed whenever user selects EMAIL fallback
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    
    await setTemp2fa(tempToken, {
      userId: user.id,
      expiresAt: Date.now() + 5 * 60_000, // 5 mins
      otp,
      lastOtpSentAt: Date.now(),
    });

    // Always send email OTP so it's ready if the user picks EMAIL method
    console.log(`\n========================================\nLOGIN 2FA OTP for ${user.email}: ${otp}\n========================================\n`);
    try {
      const emailContent = loginOtpEmail(otp);
      await sendEmail({ to: user.email, ...emailContent });
    } catch {
      // Email send failed — OTP is printed to terminal as fallback
    }

    return c.json({
      success: true,
      data: {
        requiresTwoFactor: true,
        allowedMethods,
        tempToken,
      },
    });
  }

  // Generate session directly if no 2FA is active
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  await db.session.create({
    data: { id: sessionId, userId: user.id, expiresAt },
  });

  const accessToken = signAccessToken({
    userId: user.id,
    email: user.email,
    role: user.role as Role,
    profileId: user.profile?.id,
    fullName: user.profile?.fullName,
    sessionId,
    twoFactorAppEnabled: user.twoFactorAppEnabled,
    twoFactorEmailEnabled: user.twoFactorEmailEnabled,
  });

  const refreshToken = signRefreshToken({
    userId: user.id,
    sessionId,
  });

  const authCode = crypto.randomBytes(32).toString('hex');
  const requires2faSetup = !user.twoFactorAppEnabled;
  await setAuthCode(authCode, {
    accessToken,
    refreshToken,
    expiresAt: Date.now() + (requires2faSetup ? 10 * 60_000 : 30_000),
  });

  return c.json({
    success: true,
    data: {
      authCode,
      requires2faSetup,
      accessToken: requires2faSetup ? accessToken : undefined, // Only expose token for 2FA setup flow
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

// ---- POST /auth/verify-2fa ----
const verify2faSchema = z.object({
  email: z.string().email(),
  tempToken: z.string(),
  code: z.string().min(6).max(6),
  method: z.enum(['APP', 'EMAIL']),
});

auth.post('/verify-2fa', async (c) => {
  const body = await c.req.json();
  const result = verify2faSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { email, tempToken, code, method } = result.data;
  
  const tempSession = await getTemp2fa(tempToken);
  if (!tempSession || tempSession.expiresAt < Date.now()) {
    return c.json({ success: false, error: 'Session expired. Please log in again.' }, 401);
  }

  const user = await db.user.findUnique({
    where: { id: tempSession.userId },
    include: { profile: true },
  });

  if (!user || user.email !== email || (!user.twoFactorAppEnabled && !user.twoFactorEmailEnabled)) {
    return c.json({ success: false, error: 'Invalid 2FA request.' }, 400);
  }

  // Validate OTP
  let isValid = false;
  
  if (method === 'EMAIL') {
    // EMAIL is always allowed as fallback — validate against stored OTP
    if (tempSession.otp && tempSession.otp === code) {
      isValid = true;
    }
  } else if (method === 'APP' && user.twoFactorAppEnabled && user.twoFactorSecret) {
    try {
      isValid = verifySync({ token: code, secret: user.twoFactorSecret }).valid;
    } catch {
      isValid = false;
    }
  }

  if (!isValid) {
    return c.json({ success: false, error: 'Invalid verification code.' }, 401);
  }

  // Valid 2FA -> Issue session
  await delTemp2fa(tempToken);

  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); 

  await db.session.create({
    data: { id: sessionId, userId: user.id, expiresAt },
  });

  const accessToken = signAccessToken({
    userId: user.id,
    email: user.email,
    role: user.role as Role,
    profileId: user.profile?.id,
    fullName: user.profile?.fullName,
    sessionId,
    twoFactorAppEnabled: user.twoFactorAppEnabled,
    twoFactorEmailEnabled: user.twoFactorEmailEnabled,
  });

  const refreshToken = signRefreshToken({
    userId: user.id,
    sessionId,
  });

  const authCode = crypto.randomBytes(32).toString('hex');
  await setAuthCode(authCode, {
    accessToken,
    refreshToken,
    expiresAt: Date.now() + 30_000,
  });

  return c.json({
    success: true,
    data: {
      authCode,
      requires2faSetup: false,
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


// ---- POST /auth/exchange-code ----
// Server-to-server exchange: short-lived auth code → tokens
auth.post('/exchange-code', async (c) => {
  const body = await c.req.json();
  const { code } = body;

  if (!code || typeof code !== 'string') {
    return c.json({ success: false, error: 'Auth code is required' }, 400);
  }

  const stored = await getAuthCode(code);

  if (!stored || stored.expiresAt < Date.now()) {
    await delAuthCode(code);
    return c.json({ success: false, error: 'Invalid or expired auth code' }, 401);
  }

  // Delete code immediately (one-time use)
  await delAuthCode(code);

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
      role: user.role as Role,
      profileId: user.profile?.id,
      fullName: user.profile?.fullName,
      sessionId: payload.sessionId,
      twoFactorAppEnabled: user.twoFactorAppEnabled,
      twoFactorEmailEnabled: user.twoFactorEmailEnabled,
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

// ---- POST /auth/change-password ----
const changePasswordSchema = z.object({
  tempToken: z.string(),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

auth.post('/change-password', async (c) => {
  const body = await c.req.json();
  const result = changePasswordSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { tempToken, newPassword } = result.data;

  // Verify temp token
  const tempSession = await getTemp2fa(tempToken);
  if (!tempSession || tempSession.expiresAt < Date.now()) {
    return c.json({ success: false, error: 'Session expired. Please log in again.' }, 401);
  }

  // Hash new password
  const hashedPassword = await hash(newPassword, 12);

  // Update user
  await db.user.update({
    where: { id: tempSession.userId },
    data: {
      hashedPassword,
      mustChangePassword: false, // Clear flag
    },
  });

  // Delete temp session — user must log in again with new password
  await delTemp2fa(tempToken);

  return c.json({ success: true, message: 'Password changed successfully' });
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

// ---- POST /auth/me/avatar ----
const AVATARS_UPLOADS_DIR = path.resolve(process.cwd(), 'uploads', 'avatars');
const AVATARS_MAX_UPLOAD_SIZE = 5 * 1024 * 1024; // 5 MB
const AVATARS_ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp'];

if (!fs.existsSync(AVATARS_UPLOADS_DIR)) {
  fs.mkdirSync(AVATARS_UPLOADS_DIR, { recursive: true });
}

auth.post('/me/avatar', requireAuth, async (c) => {
  try {
    const tokenUser = getUser(c);
    const body = await c.req.parseBody({ all: true });
    const file = body['avatar'];

    // In some Node.js Hono environments, `instanceof File` can be flaky, so we check if it's an object with a size property.
    if (!file || typeof file === 'string' || !('size' in file)) {
      return c.json({ success: false, error: 'No image provided' }, 400);
    }

    if (!AVATARS_ALLOWED_MIME.includes(file.type)) {
      return c.json({ success: false, error: 'Only JPEG, PNG, and WebP are allowed' }, 400);
    }

    if (file.size > AVATARS_MAX_UPLOAD_SIZE) {
      return c.json({ success: false, error: 'File size must be less than 5MB' }, 400);
    }

    const ext = file.name.split('.').pop() || 'tmp';
    const filename = `${tokenUser.userId}-${Date.now()}.${ext}`;
    const filePath = path.join(AVATARS_UPLOADS_DIR, filename);

    // Write file
    const buffer = await file.arrayBuffer();
    fs.writeFileSync(filePath, Buffer.from(buffer));

    const avatarUrl = `/api/v1/auth/avatar/${filename}`;

    const profile = await db.profile.findUnique({ where: { userId: tokenUser.userId } });
    if (profile) {
      await db.profile.update({
        where: { id: profile.id },
        data: { avatarUrl },
      });
    }

    return c.json({ success: true, data: { avatarUrl } });
  } catch (err) {
    console.error('Avatar upload error:', err);
    return c.json({ success: false, error: 'Upload failed' }, 500);
  }
});

// ---- GET /auth/avatar/:filename ----
auth.get('/avatar/:filename', async (c) => {
  const filename = c.req.param('filename');
  // basic sanitization to prevent directory traversal
  if (filename.includes('/') || filename.includes('\\') || filename.includes('..')) {
    return c.json({ error: 'Invalid file' }, 400);
  }

  const filePath = path.join(process.cwd(), 'uploads', 'avatars', filename);

  if (!fs.existsSync(filePath)) {
    return c.json({ error: 'File not found' }, 404);
  }

  const fileExt = filename.split('.').pop()?.toLowerCase();
  let contentType = 'application/octet-stream';
  if (fileExt === 'jpg' || fileExt === 'jpeg') contentType = 'image/jpeg';
  if (fileExt === 'png') contentType = 'image/png';
  if (fileExt === 'webp') contentType = 'image/webp';

  c.header('Content-Type', contentType);
  c.header('Cache-Control', 'public, max-age=31536000');
  const buffer = fs.readFileSync(filePath);
  return c.body(buffer);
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
      data: { email, hashedPassword, role: role as any, twoFactorEmailEnabled: true },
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

    const landingUrl = process.env.LANDING_URL ?? '';
    const resetUrl = `${landingUrl}/reset-password?token=${resetToken}`;

    // Log as fallback for local dev
    console.log(`\n🔑 Password reset link for ${email}:\n   ${resetUrl}\n`);

    try {
      const emailContent = forgotPasswordLinkEmail(resetUrl);
      await sendEmail({ to: user.email, ...emailContent });
    } catch (err) {
      console.error('Failed to send password reset email:', err);
      // Token already stored — user can still use it if the link is retrieved from logs
    }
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

// ---- POST /auth/resend-2fa-otp ----
const resend2faSchema = z.object({
  tempToken: z.string(),
  email: z.string().email(),
});

auth.post('/resend-2fa-otp', async (c) => {
  const body = await c.req.json();
  const result = resend2faSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { tempToken, email: reqEmail } = result.data;

  const tempSession = await getTemp2fa(tempToken);
  if (!tempSession || tempSession.expiresAt < Date.now()) {
    return c.json({ success: false, error: 'Session expired. Please log in again.' }, 401);
  }

  // Rate limit: 1 resend per 60 seconds
  if (tempSession.lastOtpSentAt && Date.now() - tempSession.lastOtpSentAt < 60_000) {
    const wait = Math.ceil((60_000 - (Date.now() - tempSession.lastOtpSentAt)) / 1000);
    return c.json({ success: false, error: `Please wait ${wait} seconds before requesting a new code.` }, 429);
  }

  const user = await db.user.findUnique({ where: { id: tempSession.userId } });
  if (!user || user.email !== reqEmail) {
    return c.json({ success: false, error: 'Invalid request.' }, 400);
  }

  // Generate fresh OTP
  const otp = Math.floor(100000 + Math.random() * 900000).toString();

  // Update the temp session with new OTP and timestamp
  await setTemp2fa(tempToken, {
    ...tempSession,
    otp,
    lastOtpSentAt: Date.now(),
  });

  console.log(`\n========================================\nRESEND 2FA OTP for ${user.email}: ${otp}\n========================================\n`);

  try {
    const emailContent = loginOtpEmail(otp);
    await sendEmail({ to: user.email, ...emailContent });
  } catch {
    // Email send failed — OTP is printed to terminal as fallback
  }

  return c.json({ success: true, message: 'A new verification code has been sent to your email.' });
});

export default auth;
