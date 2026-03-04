import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { cacheInvalidate } from '../../lib/cache';
import { requireAuth, getUser } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminNotices = new Hono();
adminNotices.use('*', requireAuth);

// ---- GET /admin/notices ----
adminNotices.get('/', requirePermission('notices:read'), async (c) => {
  const data = await db.notice.findMany({
    orderBy: { createdAt: 'desc' },
    include: { 
      creator: { select: { fullName: true } },
      targets: true,
      _count: { select: { reads: true } }
    },
  });
  return c.json({ success: true, data });
});

// ---- POST /admin/notices ----
const createNoticeSchema = z.object({
  title: z.string().min(1),
  content: z.string().min(1),
  targets: z.array(z.object({
    type: z.enum(['ALL', 'ROLE', 'BATCH', 'SPECIFIC']),
    id: z.string().optional().nullable(),
  })).min(1, "At least one target is required"),
});

adminNotices.post('/', requirePermission('notices:write'), async (c) => {
  const body = await c.req.json();
  const result = createNoticeSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const user = getUser(c);

  // Get profile ID for createdBy
  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return c.json({ success: false, error: 'Profile not found' }, 404);

  const notice = await db.notice.create({
    data: { 
      title: result.data.title,
      content: result.data.content,
      createdBy: profile.id,
      targets: {
        create: result.data.targets.map(t => ({
          targetType: t.type,
          targetId: t.id || null
        }))
      }
    },
    include: { targets: true }
  });

  await cacheInvalidate('public:notices');
  return c.json({ success: true, data: notice }, 201);
});

// ---- PATCH /admin/notices/:id ----
const updateNoticeSchema = z.object({
  title: z.string().min(1).optional(),
  content: z.string().min(1).optional(),
  isActive: z.boolean().optional(),
});

adminNotices.patch('/:id', requirePermission('notices:write'), async (c) => {
  const body = await c.req.json();
  const result = updateNoticeSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const notice = await db.notice.update({
    where: { id: c.req.param('id') },
    data: result.data,
  });

  await cacheInvalidate('public:notices');
  return c.json({ success: true, data: notice });
});

// ---- GET /admin/notices/:id/receipts ----
adminNotices.get('/:id/receipts', requirePermission('notices:read'), async (c) => {
  const receipts = await db.noticeRead.findMany({
    where: { noticeId: c.req.param('id') },
    include: {
      profile: { select: { fullName: true, id: true, user: { select: { role: true, email: true } } } }
    },
    orderBy: { readAt: 'desc' }
  });
  return c.json({ success: true, data: receipts });
});

// ---- DELETE /admin/notices/:id ----
adminNotices.delete('/:id', requirePermission('notices:write'), async (c) => {
  await db.notice.delete({ where: { id: c.req.param('id') } });
  await cacheInvalidate('public:notices');
  return c.json({ success: true });
});

export default adminNotices;
