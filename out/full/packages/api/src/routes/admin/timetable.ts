import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminTimetable = new Hono();
adminTimetable.use('*', requireAuth, requirePermission('timetable:read'));

// GET /admin/timetable
adminTimetable.get('/', async (c) => {
  const batchId = c.req.query('batchId');
  const startDateStr = c.req.query('startDate');
  const endDateStr = c.req.query('endDate');

  const where: any = {};
  if (batchId) where.batchId = batchId;
  
  if (startDateStr && endDateStr) {
    where.date = {
      gte: new Date(startDateStr),
      lte: new Date(endDateStr),
    };
  }

  const entries = await db.timetableEntry.findMany({
    where,
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    include: {
      subject: { select: { name: true, code: true, semester: true } },
      batch: { 
        select: { 
          name: true, 
          currentSemester: true,
          program: { select: { name: true, shortName: true } }
        } 
      },
      faculty: {
        select: {
          id: true,
          profile: { select: { fullName: true } },
        },
      },
    },
  });

  return c.json({ success: true, data: entries });
});

// POST /admin/timetable
const createEntrySchema = z.object({
  batchId: z.string().min(1),
  subjectId: z.string().min(1),
  facultyId: z.string().optional(),
  date: z.string(), // YYYY-MM-DD
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  room: z.string().optional(),
});

adminTimetable.post('/', requirePermission('timetable:write'), async (c) => {
  const body = await c.req.json();
  const result = createEntrySchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const entry = await db.timetableEntry.create({
    data: {
      ...result.data,
      date: new Date(result.data.date),
    },
    include: {
      subject: { select: { name: true, code: true, semester: true } },
      batch: { select: { name: true, currentSemester: true } },
      faculty: { select: { id: true, profile: { select: { fullName: true } } } },
    },
  });

  return c.json({ success: true, data: entry }, 201);
});

// POST /admin/timetable/copy
const copyEntrySchema = z.object({
  batchId: z.string().min(1),
  sourceDate: z.string(),
  targetDates: z.array(z.string()).min(1),
});

adminTimetable.post('/copy', requirePermission('timetable:write'), async (c) => {
  const body = await c.req.json();
  const result = copyEntrySchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { batchId, sourceDate, targetDates } = result.data;
  
  const sourceEntries = await db.timetableEntry.findMany({
    where: { batchId, date: new Date(sourceDate) }
  });

  if (sourceEntries.length === 0) {
    return c.json({ success: false, error: 'No entries found on source date' }, 404);
  }

  const newEntries = [];
  for (const targetDateStr of targetDates) {
    const tDate = new Date(targetDateStr);
    for (const entry of sourceEntries) {
      newEntries.push({
        batchId: entry.batchId,
        subjectId: entry.subjectId,
        date: tDate,
        startTime: entry.startTime,
        endTime: entry.endTime,
        room: entry.room,
      });
    }
  }

  // Use createMany to insert them, ignoring duplicates if needed
  // Using Prisma's createMany with skipDuplicates
  const created = await db.timetableEntry.createMany({
    data: newEntries,
    skipDuplicates: true,
  });

  return c.json({ success: true, message: `Copied ${created.count} entries.` }, 201);
});

// PATCH /admin/timetable/:id
const updateEntrySchema = z.object({
  subjectId: z.string().min(1).optional(),
  facultyId: z.string().nullable().optional(),
  date: z.string().optional(),
  startTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  room: z.string().nullable().optional(),
});

adminTimetable.patch('/:id', requirePermission('timetable:write'), async (c) => {
  const body = await c.req.json();
  const result = updateEntrySchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { date, ...rest } = result.data;

  const entry = await db.timetableEntry.update({
    where: { id: c.req.param('id') },
    data: {
      ...rest,
      ...(date && { date: new Date(date) }),
    },
    include: {
      subject: { select: { name: true, code: true, semester: true } },
      batch: { select: { name: true, currentSemester: true } },
      faculty: { select: { id: true, profile: { select: { fullName: true } } } },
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
