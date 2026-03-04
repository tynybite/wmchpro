import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';

const teacherBatches = new Hono();
teacherBatches.use('*', requireAuth, requireRole('TEACHER', 'ADMIN'));

// GET /teacher/batches - Search batches
teacherBatches.get('/', async (c) => {
  const search = c.req.query('search') || '';
  const limit = Math.min(Number(c.req.query('limit') || 20), 50);

  const where: any = {};
  if (search) {
    where.name = { contains: search };
  }

  const batches = await db.batch.findMany({
    where,
    take: limit,
    include: {
      program: { select: { name: true, shortName: true } },
    },
    orderBy: { name: 'asc' },
  });

  return c.json({ success: true, data: batches });
});

export default teacherBatches;
