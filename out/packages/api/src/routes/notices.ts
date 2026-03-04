import { Hono } from 'hono';
import { db } from '../lib/db';
import { requireAuth, getUser } from '../middleware/auth';

const notices = new Hono();
notices.use('*', requireAuth);

/**
 * Returns the list of `NoticeTarget` conditions that match the current user.
 */
async function getUserTargetConditions(userId: string, role: string) {
  const profile = await db.profile.findUnique({
    where: { userId },
    include: { student: true, faculty: true },
  });

  if (!profile) return [];

  const conditions: any[] = [
    { targetType: 'ALL' },
    { targetType: 'ROLE', targetId: role.toLowerCase() },
    { targetType: 'SPECIFIC', targetId: profile.id },
  ];

  if (profile.student?.batchId) {
    conditions.push({ targetType: 'BATCH', targetId: profile.student.batchId });
  }

  return conditions;
}

// ---- GET /notices ----
// Get the notice feed for the current user
notices.get('/', async (c) => {
  const user = getUser(c);
  const targetConditions = await getUserTargetConditions(user.userId, user.role);

  if (targetConditions.length === 0) {
    return c.json({ success: true, data: [] });
  }

  // Fetch notices that have AT LEAST ONE target matching our conditions
  const data = await db.notice.findMany({
    where: {
      isActive: true,
      targets: {
        some: {
          OR: targetConditions,
        },
      },
    },
    orderBy: { publishedAt: 'desc' },
    include: {
      creator: { select: { fullName: true } },
      // Include boolean indicating if the current user has read it
      reads: {
        where: { profile: { userId: user.userId } },
        select: { id: true }
      }
    },
  });

  // Map to transform `reads` array into `isRead` boolean
  const formattedData = data.map(n => ({
    ...n,
    isRead: n.reads.length > 0,
    reads: undefined // remove the array from response
  }));

  return c.json({ success: true, data: formattedData });
});

// ---- GET /notices/unread-count ----
notices.get('/unread-count', async (c) => {
  const user = getUser(c);
  const targetConditions = await getUserTargetConditions(user.userId, user.role);

  if (targetConditions.length === 0) {
    return c.json({ success: true, data: { count: 0 } });
  }

  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return c.json({ success: true, data: { count: 0 } });

  const count = await db.notice.count({
    where: {
      isActive: true,
      targets: {
        some: {
          OR: targetConditions,
        },
      },
      NOT: {
        reads: {
          some: {
            profileId: profile.id,
          },
        },
      },
    },
  });

  return c.json({ success: true, data: { count } });
});

// ---- GET /notices/:id ----
notices.get('/:id', async (c) => {
  const user = getUser(c);
  const noticeId = c.req.param('id');
  const targetConditions = await getUserTargetConditions(user.userId, user.role);

  if (targetConditions.length === 0) {
    return c.json({ success: false, error: 'Notice not found or disconnected profile' }, 404);
  }

  const notice = await db.notice.findFirst({
    where: {
      id: noticeId,
      isActive: true,
      targets: {
        some: {
          OR: targetConditions,
        },
      },
    },
    include: {
      creator: { select: { fullName: true } },
      reads: {
        where: { profile: { userId: user.userId } },
        select: { id: true },
      },
    },
  });

  if (!notice) {
    return c.json({ success: false, error: 'Notice not found or not accessible' }, 404);
  }

  const formattedData = {
    ...notice,
    isRead: notice.reads.length > 0,
    reads: undefined,
  };

  return c.json({ success: true, data: formattedData });
});

// ---- POST /notices/:id/read ----
notices.post('/:id/read', async (c) => {
  const user = getUser(c);
  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return c.json({ success: false, error: 'Profile not found' }, 404);

  const noticeId = c.req.param('id');

  // Upsert to handle concurrent identical requests gracefully without duplicates
  await db.noticeRead.upsert({
    where: {
      noticeId_profileId: {
        noticeId,
        profileId: profile.id,
      },
    },
    update: {},
    create: {
      noticeId,
      profileId: profile.id,
    },
  });

  return c.json({ success: true });
});

export default notices;
