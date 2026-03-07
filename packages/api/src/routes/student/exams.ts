import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { calculateCGPA } from '../../services/gpa';

const studentExams = new Hono();

// Auth and permissions for all routes
studentExams.use('*', requireAuth);

// ---- GET /student/exams/results ----
studentExams.get('/results', async (c) => {
  const user = getUser(c);
  
  const student = await db.student.findFirst({
    where: { profile: { userId: user.userId } }
  });

  if (!student) {
    return c.json({ success: false, error: 'Student record not found' }, 404);
  }

  const results = await db.examResult.findMany({
    where: {
      studentId: student.id,
      exam: { isPublished: true }
    },
    include: {
      exam: {
        include: {
          subject: true,
          batch: true
        }
      }
    },
    orderBy: [
      { exam: { subject: { semester: 'asc' } } },
      { exam: { date: 'desc' } }
    ]
  });

  // Compute CGPA
  const cgpaResult = await calculateCGPA(student.id);

  return c.json({
    success: true,
    data: results,
    gpa: cgpaResult ? {
      cgpa: cgpaResult.cgpa,
      totalCredits: cgpaResult.totalCredits,
      semesters: cgpaResult.semesterResults,
    } : null,
  });
});

export default studentExams;

