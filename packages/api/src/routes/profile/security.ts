import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { generateSecret, generateURI, verifySync } from 'otplib';

const profileSecurity = new Hono();

// In-memory store for EMAIL 2FA setup OTPs (keeps twoFactorSecret safe for APP)
const emailSetupOtpStore = new Map<string, { otp: string; expiresAt: number }>();

// Clean expired email setup OTPs every 60s
setInterval(() => {
  const now = Date.now();
  for (const [userId, data] of emailSetupOtpStore) {
    if (data.expiresAt < now) emailSetupOtpStore.delete(userId);
  }
}, 60_000);

profileSecurity.use('*', requireAuth);

// GET /profile/security
// Returns current 2FA status
profileSecurity.get('/', async (c) => {
  const tokenUser = getUser(c);
  
  const user = await db.user.findUnique({
    where: { id: tokenUser.userId },
    select: { twoFactorAppEnabled: true, twoFactorEmailEnabled: true },
  });

  if (!user) return c.json({ success: false, error: 'User not found' }, 404);

  return c.json({
    success: true,
    data: {
      appConfigured: user.twoFactorAppEnabled,
      emailConfigured: user.twoFactorEmailEnabled,
    },
  });
});

// POST /profile/security/setup-2fa
const setup2faSchema = z.object({
  type: z.enum(['APP', 'EMAIL', 'NONE']),
});

profileSecurity.post('/setup-2fa', async (c) => {
  const tokenUser = getUser(c);
  const body = await c.req.json();
  const result = setup2faSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { type } = result.data;

  if (type === 'NONE') {
    // Disable all 2FA
    await db.user.update({
      where: { id: tokenUser.userId },
      data: { twoFactorAppEnabled: false, twoFactorEmailEnabled: false, twoFactorSecret: null },
    });
    return c.json({ success: true, message: 'All 2FA deactivated successfully' });
  }

  if (type === 'APP') {
    const secret = generateSecret();
    await db.user.update({
      where: { id: tokenUser.userId },
      data: { twoFactorSecret: secret }, // Temporarily store secret
    });

    const user = await db.user.findUnique({ where: { id: tokenUser.userId } });
    const otpauth = generateURI({ issuer: 'WMCH Pro', label: user?.email || 'user', secret });
    
    return c.json({
      success: true,
      data: { secret, otpauth },
    });
  }

  if (type === 'EMAIL') {
    // Generate a 6-digit OTP — store in memory, NOT in twoFactorSecret (that's for APP TOTP)
    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    console.log(`\n\n========================================\nEMAIL 2FA SETUP OTP: ${otp}\n========================================\n\n`);
    
    emailSetupOtpStore.set(tokenUser.userId, {
      otp,
      expiresAt: Date.now() + 5 * 60_000,
    });

    return c.json({ success: true, message: 'Ready to verify email 2FA' });
  }
});

// POST /profile/security/verify-setup-2fa
const verifySetupSchema = z.object({
  code: z.string().min(6).max(6),
  type: z.enum(['APP', 'EMAIL']),
});

profileSecurity.post('/verify-setup-2fa', async (c) => {
  const tokenUser = getUser(c);
  const body = await c.req.json();
  const result = verifySetupSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { code, type } = result.data;

  const user = await db.user.findUnique({ where: { id: tokenUser.userId } });
  if (!user) {
    return c.json({ success: false, error: 'User not found' }, 400);
  }

  if (type === 'APP') {
    if (!user.twoFactorSecret) {
      return c.json({ success: false, error: 'App setup not initiated' }, 400);
    }
    const isValid = verifySync({ token: code, secret: user.twoFactorSecret }).valid;
    if (!isValid) {
      return c.json({ success: false, error: 'Invalid authenticator code' }, 400);
    }
    
    await db.user.update({
      where: { id: tokenUser.userId },
      data: { twoFactorAppEnabled: true },
    });
  } else if (type === 'EMAIL') {
    const stored = emailSetupOtpStore.get(tokenUser.userId);
    if (!stored || stored.expiresAt < Date.now() || stored.otp !== code) {
      return c.json({ success: false, error: 'Invalid or expired email confirmation code' }, 400);
    }
    emailSetupOtpStore.delete(tokenUser.userId);
    await db.user.update({
      where: { id: tokenUser.userId },
      data: { twoFactorEmailEnabled: true },
    });
  }

  return c.json({ success: true, message: `${type} 2FA verified and enabled successfully` });
});

export default profileSecurity;
