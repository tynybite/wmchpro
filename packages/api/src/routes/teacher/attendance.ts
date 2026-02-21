import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';

const teacherAttendance = new Hono();
teacherAttendance.use('*', requireAuth, requireRole('TEACHER', 'ADMIN'));

// GET /teacher/attendance?subjectId=X&batchId=Y&date=YYYY-MM-DD
teacherAttendance.get('/', async (c) => {
  const subjectId = c.req.query('subjectId');
  const batchId = c.req.query('batchId');
  const dateStr = c.req.query('date');

  if (!subjectId || !batchId) {
    return c.json({ success: false, error: 'subjectId and batchId are required' }, 400);
  }

  const date = dateStr ? new Date(dateStr) : new Date();
  date.setHours(0, 0, 0, 0);

  // Get students in this batch
  const students = await db.student.findMany({
    where: { batchId },
    include: { profile: { select: { fullName: true } } },
    orderBy: { rollNumber: 'asc' },
  });

  // Get existing attendance for this date
  const records = await db.attendance.findMany({
    where: { subjectId, date, studentId: { in: students.map((s) => s.id) } },
  });

  const recordMap = new Map(records.map((r) => [r.studentId, r]));

  const data = students.map((s) => ({
    studentId: s.id,
    rollNumber: s.rollNumber,
    name: s.profile.fullName,
    enrollmentNumber: s.enrollmentNumber,
    status: recordMap.get(s.id)?.status || null,
    attendanceId: recordMap.get(s.id)?.id || null,
  }));

  return c.json({ success: true, data });
});

// POST /teacher/attendance — bulk mark
const markAttendanceSchema = z.object({
  subjectId: z.string(),
  batchId: z.string(),
  date: z.string(),
  records: z.array(z.object({
    studentId: z.string(),
    status: z.enum(['PRESENT', 'ABSENT', 'LATE']),
  })),
});

teacherAttendance.post('/', async (c) => {
  const user = getUser(c);
  const body = await c.req.json();
  const result = markAttendanceSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { subjectId, date: dateStr, records } = result.data;
  const date = new Date(dateStr);
  date.setHours(0, 0, 0, 0);

  // Upsert each attendance record
  const ops = records.map((r) =>
    db.attendance.upsert({
      where: {
        studentId_subjectId_date: {
          studentId: r.studentId,
          subjectId,
          date,
        },
      },
      update: { status: r.status },
      create: {
        studentId: r.studentId,
        subjectId,
        date,
        status: r.status,
        markedBy: user.userId,
      },
    })
  );

  await db.$transaction(ops);

  return c.json({ success: true, message: `Marked ${records.length} records` });
});

export default teacherAttendance;
