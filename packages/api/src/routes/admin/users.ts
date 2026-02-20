import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminUsers = new Hono();
adminUsers.use('*', requireAuth, requirePermission('users:read'));

// ---- GET /admin/users ----
adminUsers.get('/', async (c) => {
  const users = await db.user.findMany({
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      email: true,
      role: true,
      emailVerified: true,
      createdAt: true,
      profile: { select: { fullName: true, phone: true } },
    },
  });
  return c.json({ success: true, data: users });
});

export default adminUsers;
