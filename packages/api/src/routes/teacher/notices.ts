import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { cacheInvalidate } from '../../lib/cache';
import { requireAuth, getUser } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';

const teacherNotices = new Hono();
teacherNotices.use('*', requireAuth, requireRole('TEACHER', 'ADMIN'));

// GET /teacher/notices — notices visible to teachers
teacherNotices.get('/', async (c) => {
  const user = getUser(c);
  // fetch profile to get id
  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return c.json({ success: false, error: 'Profile not found' }, 404);

  // Teachers fetch notices they created
  const notices = await db.notice.findMany({
    where: { createdBy: profile.id },
    orderBy: { publishedAt: 'desc' },
    include: { 
      creator: { select: { fullName: true } },
      targets: true,
      _count: { select: { reads: true } }
    },
  });

  return c.json({ success: true, data: notices });
});

// POST /teacher/notices — teacher creates a notice (for their students)
const createNoticeSchema = z.object({
  title: z.string().min(1),
  content: z.string().min(1),
  targets: z.array(z.object({
    type: z.enum(['ALL', 'ROLE', 'BATCH', 'SPECIFIC']),
    id: z.string().optional().nullable(),
  })).min(1, "At least one target is required"),
});

teacherNotices.post('/', async (c) => {
  const user = getUser(c);
  const body = await c.req.json();
  const result = createNoticeSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return c.json({ success: false, error: 'Profile not found' }, 404);

  const notice = await db.notice.create({
    data: {
      title: result.data.title,
      content: result.data.content,
      createdBy: profile.id,
      targets: {
        create: result.data.targets.map((t: any) => ({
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

export default teacherNotices;
