import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminTimetable = new Hono();
adminTimetable.use('*', requireAuth, requirePermission('timetable:read'));

// GET /admin/timetable?batchId=xxx
adminTimetable.get('/', async (c) => {
  const batchId = c.req.query('batchId');
  if (!batchId) return c.json({ success: false, error: 'batchId is required' }, 400);

  const entries = await db.timetableEntry.findMany({
    where: { batchId },
    orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    include: {
      subject: { select: { name: true, code: true } },
      batch: { select: { name: true } },
    },
  });

  return c.json({ success: true, data: entries });
});

// POST /admin/timetable
const createEntrySchema = z.object({
  batchId: z.string().min(1),
  subjectId: z.string().min(1),
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  room: z.string().optional(),
});

adminTimetable.post('/', requirePermission('timetable:write'), async (c) => {
  const body = await c.req.json();
  const result = createEntrySchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const entry = await db.timetableEntry.create({
    data: result.data,
    include: {
      subject: { select: { name: true, code: true } },
      batch: { select: { name: true } },
    },
  });

  return c.json({ success: true, data: entry }, 201);
});

// PATCH /admin/timetable/:id
const updateEntrySchema = z.object({
  subjectId: z.string().min(1).optional(),
  dayOfWeek: z.number().int().min(0).max(6).optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  room: z.string().nullable().optional(),
});

adminTimetable.patch('/:id', requirePermission('timetable:write'), async (c) => {
  const body = await c.req.json();
  const result = updateEntrySchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const entry = await db.timetableEntry.update({
    where: { id: c.req.param('id') },
    data: result.data,
    include: {
      subject: { select: { name: true, code: true } },
      batch: { select: { name: true } },
    },
  });

  return c.json({ success: true, data: entry });
});

// DELETE /admin/timetable/:id
adminTimetable.delete('/:id', requirePermission('timetable:write'), async (c) => {
  await db.timetableEntry.delete({ where: { id: c.req.param('id') } });
  return c.json({ success: true });
});

export default adminTimetable;
