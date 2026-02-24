import { Hono } from 'hono';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
const { hash } = bcrypt;
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { sendEmail, adminWelcomeEmail, passwordResetEmail } from '../../services/email';
import crypto from 'crypto';

/**
 * Generates a random 12-character alphanumeric password
 */
function generateTempPassword() {
  return crypto.randomBytes(6).toString('hex');
}

const adminUsers = new Hono();

// All routes require users:read permission minimum
adminUsers.use('*', requireAuth, requirePermission('users:read'));

// ---- GET /admin/users ----
adminUsers.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);

  const [users, total] = await Promise.all([
    db.user.findMany({
      where: { role: { in: ['ADMIN', 'MODERATOR'] } },
      include: { profile: true },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.user.count({ where: { role: { in: ['ADMIN', 'MODERATOR'] } } })
  ]);

  // Strip hashes before sending to frontend
  const safeUsers = users.map(u => ({
    id: u.id,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    twoFactorAppEnabled: u.twoFactorAppEnabled,
    customPermissions: u.customPermissions,
    createdAt: u.createdAt,
    profile: u.profile,
  }));

  return c.json({ 
    success: true, 
    data: safeUsers,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
  });
});

// ---- POST /admin/users ----
const createUserSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(1),
  role: z.enum(['ADMIN', 'MODERATOR']),
  customPermissions: z.array(z.string()).optional(),
});

adminUsers.post('/', requirePermission('users:write'), async (c) => {
  const body = await c.req.json();
  const result = createUserSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { email, fullName, role, customPermissions } = result.data;

  // Check if exists
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    return c.json({ success: false, error: 'User with this email already exists' }, 409);
  }

  // Generate temp password
  const tempPassword = generateTempPassword();
  const hashedPassword = await hash(tempPassword, 12);

  const user = await db.$transaction(async (tx) => {
    const newUser = await tx.user.create({
      data: {
        email,
        hashedPassword,
        role,
        emailVerified: true,
        mustChangePassword: true,
        twoFactorEmailEnabled: true, // Always enable email backup for staff
        customPermissions: role === 'MODERATOR' ? (customPermissions as any) : null,
      },
    });

    const profile = await tx.profile.create({
      data: {
        userId: newUser.id,
        fullName,
      },
    });

    return { ...newUser, profile };
  });

  // Send welcome email in background
  sendEmail({
    to: email,
    ...adminWelcomeEmail(fullName, tempPassword),
  }).catch(err => console.error('Failed to send admin welcome email:', err));

  return c.json({ 
    success: true, 
    data: {
      id: user.id,
      email: user.email,
      role: user.role,
      profile: user.profile,
    } 
  }, 201);
});

// ---- PATCH /admin/users/:id ----
const updateUserSchema = z.object({
  role: z.enum(['ADMIN', 'MODERATOR']).optional(),
  isActive: z.boolean().optional(),
  customPermissions: z.array(z.string()).nullable().optional(),
});

adminUsers.patch('/:id', requirePermission('users:write'), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const result = updateUserSchema.safeParse(body);

  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  // Determine customPermissions logic
  let customPermissionsUpdate: any = undefined;
  if ('customPermissions' in result.data) {
    // If role is being changed to ADMIN, clear custom permissions
    if (result.data.role === 'ADMIN') {
      customPermissionsUpdate = null;
    } else {
      customPermissionsUpdate = result.data.customPermissions;
    }
  }

  try {
    const updated = await db.user.update({
      where: { id },
      data: {
        ...(result.data.role && { role: result.data.role }),
        ...(result.data.isActive !== undefined && { isActive: result.data.isActive }),
        ...(customPermissionsUpdate !== undefined && { customPermissions: customPermissionsUpdate as any }),
      },
      select: { id: true, email: true, role: true, isActive: true, customPermissions: true }
    });

    return c.json({ success: true, data: updated });
  } catch (err) {
    return c.json({ success: false, error: 'User not found or update failed' }, 400);
  }
});

// ---- POST /admin/users/:id/reset-password ----
adminUsers.post('/:id/reset-password', requirePermission('users:write'), async (c) => {
  const id = c.req.param('id');
  
  const user = await db.user.findUnique({
    where: { id },
    include: { profile: true },
  });

  if (!user) return c.json({ success: false, error: 'User not found' }, 404);

  const tempPassword = generateTempPassword();
  const hashedPassword = await hash(tempPassword, 12);

  await db.user.update({
    where: { id },
    data: {
      hashedPassword,
      mustChangePassword: true,
      sessions: { deleteMany: {} },
    }
  });

  sendEmail({
    to: user.email,
    ...passwordResetEmail(user.profile?.fullName ?? 'User', tempPassword),
  }).catch(err => console.error('Failed to send password reset email:', err));

  return c.json({ success: true, message: 'Password reset and email sent' });
});

export default adminUsers;
