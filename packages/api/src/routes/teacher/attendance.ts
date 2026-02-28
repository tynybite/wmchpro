import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';

const teacherAttendance = new Hono();
teacherAttendance.use('*', requireAuth, requireRole('TEACHER', 'ADMIN'));

// GET /teacher/attendance/current-class
// Auto-detect the current or next class for this teacher based on timetable
teacherAttendance.get('/current-class', async (c) => {
  const user = getUser(c);

  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return c.json({ success: false, error: 'Profile not found' }, 404);

  const faculty = await db.faculty.findUnique({ where: { profileId: profile.id } });
  if (!faculty) return c.json({ success: false, error: 'Faculty record not found' }, 404);

  // Today's date (midnight) for filtering
  const now = new Date();
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  // Current time as "HH:mm"
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  // Get today's timetable entries assigned to this faculty
  const todayEntries = await db.timetableEntry.findMany({
    where: {
      facultyId: faculty.id,
      date: today,
    },
    include: {
      subject: { select: { id: true, name: true, code: true } },
      batch: {
        select: {
          id: true,
          name: true,
          program: { select: { name: true, shortName: true } },
        },
      },
    },
    orderBy: { startTime: 'asc' },
  });

  if (todayEntries.length === 0) {
    return c.json({ success: true, data: { currentClass: null, todayClasses: [] } });
  }

  // Find the class that is currently running (startTime <= now <= endTime)
  let currentClass = todayEntries.find(
    (e) => e.startTime <= currentTime && e.endTime >= currentTime
  );

  // If no class is running, find the next upcoming class
  if (!currentClass) {
    currentClass = todayEntries.find((e) => e.startTime > currentTime);
  }

  // If no upcoming class, use the last class of the day
  if (!currentClass) {
    currentClass = todayEntries[todayEntries.length - 1];
  }

  // Get students for the current class's batch with attendance for today
  let students: any[] = [];
  if (currentClass) {
    const batchStudents = await db.student.findMany({
      where: { batchId: currentClass.batchId, status: 'ACTIVE' },
      include: {
        profile: { select: { fullName: true, avatarUrl: true } },
      },
      orderBy: { rollNumber: 'asc' },
    });

    // Existing attendance for this subject+date
    const records = await db.attendance.findMany({
      where: {
        subjectId: currentClass.subjectId,
        date: today,
        studentId: { in: batchStudents.map((s) => s.id) },
      },
    });
    const recordMap = new Map(records.map((r) => [r.studentId, r]));

    students = batchStudents.map((s) => ({
      studentId: s.id,
      rollNumber: s.rollNumber,
      name: s.profile.fullName,
      avatarUrl: s.profile.avatarUrl,
      enrollmentNumber: s.enrollmentNumber,
      status: recordMap.get(s.id)?.status || null,
      attendanceId: recordMap.get(s.id)?.id || null,
    }));
  }

  return c.json({
    success: true,
    data: {
      currentClass: currentClass
        ? {
            timetableEntryId: currentClass.id,
            subjectId: currentClass.subjectId,
            subjectName: currentClass.subject.name,
            subjectCode: currentClass.subject.code,
            batchId: currentClass.batchId,
            batchName: currentClass.batch.name,
            programName: currentClass.batch.program?.name,
            programShort: currentClass.batch.program?.shortName,
            startTime: currentClass.startTime,
            endTime: currentClass.endTime,
            room: currentClass.room,
          }
        : null,
      todayClasses: todayEntries.map((e) => ({
        timetableEntryId: e.id,
        subjectId: e.subjectId,
        subjectName: e.subject.name,
        subjectCode: e.subject.code,
        batchId: e.batchId,
        batchName: e.batch.name,
        startTime: e.startTime,
        endTime: e.endTime,
        room: e.room,
      })),
      students,
    },
  });
});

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
    where: { batchId, status: 'ACTIVE' },
    include: { profile: { select: { fullName: true, avatarUrl: true } } },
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
    avatarUrl: s.profile.avatarUrl,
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
    status: z.enum(['PRESENT', 'ABSENT']),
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
