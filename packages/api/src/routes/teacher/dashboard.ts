import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';

const teacherDashboard = new Hono();
teacherDashboard.use('*', requireAuth, requireRole('TEACHER', 'ADMIN'));

// GET /teacher/dashboard
teacherDashboard.get('/', async (c) => {
  const user = getUser(c);

  // Find the faculty profile for this user
  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return c.json({ success: false, error: 'Profile not found' }, 404);

  const faculty = await db.faculty.findUnique({ where: { profileId: profile.id } });
  if (!faculty) return c.json({ success: false, error: 'Faculty record not found' }, 404);

  // Get assigned subjects via FacultySubject
  const assignments = await db.facultySubject.findMany({
    where: { facultyId: faculty.id },
    include: {
      subject: true,
      batch: { include: { _count: { select: { students: true } } } },
    },
  });

  const totalSubjects = new Set(assignments.map((a) => a.subjectId)).size;
  const totalStudents = assignments.reduce((sum, a) => sum + a.batch._count.students, 0);
  const totalBatches = new Set(assignments.map((a) => a.batchId)).size;

  // Today's attendance count
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const attendanceToday = await db.attendance.count({
    where: {
      markedBy: user.userId,
      date: today,
    },
  });

  // Pending exams (exams with no results yet)
  const subjectIds = assignments.map((a) => a.subjectId);
  const batchIds = assignments.map((a) => a.batchId);

  const pendingExams = await db.exam.count({
    where: {
      subjectId: { in: subjectIds },
      batchId: { in: batchIds },
      results: { none: {} },
    },
  });

  return c.json({
    success: true,
    data: {
      facultyName: profile.fullName,
      totalSubjects,
      totalStudents,
      totalBatches,
      attendanceMarkedToday: attendanceToday,
      pendingExams,
    },
  });
});

export default teacherDashboard;
