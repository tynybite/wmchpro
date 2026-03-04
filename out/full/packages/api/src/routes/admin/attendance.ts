import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminAttendance = new Hono();
adminAttendance.use('*', requireAuth, requirePermission('attendance:read'));

// ---- GET /admin/attendance ----
adminAttendance.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const batchId = c.req.query('batchId');
  const subjectId = c.req.query('subjectId');
  const studentId = c.req.query('studentId');
  const status = c.req.query('status');
  const dateFrom = c.req.query('dateFrom');
  const dateTo = c.req.query('dateTo');

  const where: any = {};
  if (subjectId) where.subjectId = subjectId;
  if (studentId) where.studentId = studentId;
  if (status) where.status = status;
  if (batchId) {
    where.student = { batchId };
  }
  if (dateFrom || dateTo) {
    where.date = {};
    if (dateFrom) where.date.gte = new Date(dateFrom);
    if (dateTo) where.date.lte = new Date(dateTo);
  }

  const [data, total] = await Promise.all([
    db.attendance.findMany({
      where,
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        student: {
          include: {
            profile: { select: { fullName: true } },
            batch: { select: { name: true } },
          },
        },
        subject: { select: { name: true, code: true } },
      },
    }),
    db.attendance.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ---- GET /admin/attendance/stats ----
adminAttendance.get('/stats', async (c) => {
  const batchId = c.req.query('batchId');
  const subjectId = c.req.query('subjectId');

  const where: any = {};
  if (batchId) where.student = { batchId };
  if (subjectId) where.subjectId = subjectId;

  const [totalRecords, presentCount, absentCount, lateCount] = await Promise.all([
    db.attendance.count({ where }),
    db.attendance.count({ where: { ...where, status: 'PRESENT' } }),
    db.attendance.count({ where: { ...where, status: 'ABSENT' } }),
    db.attendance.count({ where: { ...where, status: 'LATE' } }),
  ]);

  const attendanceRate = totalRecords > 0 ? ((presentCount + lateCount) / totalRecords * 100).toFixed(1) : '0.0';

  // Low attendance students (below 75%)
  let lowAttendanceStudents: any[] = [];
  if (batchId) {
    const students = await db.student.findMany({
      where: { batchId },
      include: {
        profile: { select: { fullName: true } },
        attendance: {
          where: subjectId ? { subjectId } : {},
          select: { status: true },
        },
      },
    });

    lowAttendanceStudents = students
      .map((s) => {
        const total = s.attendance.length;
        const present = s.attendance.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
        const rate = total > 0 ? (present / total) * 100 : 100;
        return {
          studentId: s.id,
          name: s.profile.fullName,
          totalClasses: total,
          attended: present,
          rate: Number(rate.toFixed(1)),
        };
      })
      .filter((s) => s.rate < 75 && s.totalClasses > 0)
      .sort((a, b) => a.rate - b.rate)
      .slice(0, 20);
  }

  return c.json({
    success: true,
    data: {
      totalRecords,
      present: presentCount,
      absent: absentCount,
      late: lateCount,
      attendanceRate: Number(attendanceRate),
      lowAttendanceStudents,
    },
  });
});

// ---- POST /admin/attendance/bulk ----
const bulkAttendanceSchema = z.object({
  subjectId: z.string().min(1),
  date: z.string(),
  markedBy: z.string().min(1),
  records: z.array(z.object({
    studentId: z.string().min(1),
    status: z.enum(['PRESENT', 'ABSENT', 'LATE']),
  })).min(1),
});

adminAttendance.post('/bulk', requirePermission('attendance:write'), async (c) => {
  const body = await c.req.json();
  const result = bulkAttendanceSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { subjectId, date, markedBy, records } = result.data;
  const attendanceDate = new Date(date);

  // Upsert each record (update if exists for same student+subject+date)
  const results = await db.$transaction(
    records.map((r) =>
      db.attendance.upsert({
        where: {
          studentId_subjectId_date: {
            studentId: r.studentId,
            subjectId,
            date: attendanceDate,
          },
        },
        update: { status: r.status, markedBy },
        create: {
          studentId: r.studentId,
          subjectId,
          date: attendanceDate,
          status: r.status,
          markedBy,
        },
      })
    )
  );

  return c.json({ success: true, data: { marked: results.length } }, 201);
});

// ---- PATCH /admin/attendance/:id ----
const updateAttendanceSchema = z.object({
  status: z.enum(['PRESENT', 'ABSENT', 'LATE']),
});

adminAttendance.patch('/:id', requirePermission('attendance:write'), async (c) => {
  const body = await c.req.json();
  const result = updateAttendanceSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const record = await db.attendance.update({
    where: { id: c.req.param('id') },
    data: { status: result.data.status },
    include: {
      student: { include: { profile: { select: { fullName: true } } } },
      subject: { select: { name: true, code: true } },
    },
  });

  return c.json({ success: true, data: record });
});

// ---- DELETE /admin/attendance/:id ----
adminAttendance.delete('/:id', requirePermission('attendance:write'), async (c) => {
  await db.attendance.delete({ where: { id: c.req.param('id') } });
  return c.json({ success: true });
});

export default adminAttendance;
