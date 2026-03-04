import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';

const teacherExams = new Hono();
teacherExams.use('*', requireAuth, requireRole('TEACHER', 'ADMIN'));

// GET /teacher/exams — list exams for this faculty's subjects
teacherExams.get('/', async (c) => {
  const user = getUser(c);

  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return c.json({ success: false, error: 'Profile not found' }, 404);

  const faculty = await db.faculty.findUnique({ where: { profileId: profile.id } });
  if (!faculty) return c.json({ success: false, error: 'Faculty record not found' }, 404);

  const assignments = await db.facultySubject.findMany({
    where: { facultyId: faculty.id },
    select: { subjectId: true, batchId: true },
  });

  const subjectIds = [...new Set(assignments.map((a) => a.subjectId))];
  const batchIds = [...new Set(assignments.map((a) => a.batchId))];

  const exams = await db.exam.findMany({
    where: {
      subjectId: { in: subjectIds },
      batchId: { in: batchIds },
    },
    include: {
      subject: { select: { name: true, code: true } },
      batch: { select: { name: true } },
      _count: { select: { results: true } },
    },
    orderBy: { date: 'desc' },
  });

  return c.json({ success: true, data: exams });
});

// POST /teacher/exams — create an exam
const createExamSchema = z.object({
  subjectId: z.string(),
  batchId: z.string(),
  examType: z.enum(['INTERNAL', 'EXTERNAL', 'PRACTICAL']),
  date: z.string(),
  maxMarks: z.number().positive(),
});

teacherExams.post('/', async (c) => {
  const body = await c.req.json();
  const result = createExamSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { date: dateStr, ...rest } = result.data;
  const exam = await db.exam.create({
    data: { ...rest, date: new Date(dateStr) },
  });

  return c.json({ success: true, data: exam }, 201);
});

// GET /teacher/exams/:id/results
teacherExams.get('/:id/results', async (c) => {
  const examId = c.req.param('id');

  const exam = await db.exam.findUnique({
    where: { id: examId },
    include: {
      subject: { select: { name: true } },
      batch: {
        include: {
          students: {
            include: { profile: { select: { fullName: true } } },
            orderBy: { rollNumber: 'asc' },
          },
        },
      },
      results: true,
    },
  });

  if (!exam) return c.json({ success: false, error: 'Exam not found' }, 404);

  const resultMap = new Map(exam.results.map((r) => [r.studentId, r]));

  const students = exam.batch.students.map((s) => ({
    studentId: s.id,
    rollNumber: s.rollNumber,
    name: s.profile.fullName,
    marksObtained: resultMap.get(s.id)?.marksObtained ?? null,
    grade: resultMap.get(s.id)?.grade ?? null,
    resultId: resultMap.get(s.id)?.id ?? null,
  }));

  return c.json({
    success: true,
    data: {
      exam: {
        id: exam.id,
        subjectName: exam.subject.name,
        batchName: exam.batch.name,
        examType: exam.examType,
        date: exam.date,
        maxMarks: exam.maxMarks,
      },
      students,
    },
  });
});

// POST /teacher/exams/:id/results — bulk enter results
const bulkResultSchema = z.object({
  results: z.array(z.object({
    studentId: z.string(),
    marksObtained: z.number().min(0),
    grade: z.string().optional(),
  })),
});

teacherExams.post('/:id/results', async (c) => {
  const examId = c.req.param('id');
  const body = await c.req.json();
  const result = bulkResultSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const ops = result.data.results.map((r) =>
    db.examResult.upsert({
      where: { examId_studentId: { examId, studentId: r.studentId } },
      update: { marksObtained: r.marksObtained, grade: r.grade },
      create: { examId, studentId: r.studentId, marksObtained: r.marksObtained, grade: r.grade },
    })
  );

  await db.$transaction(ops);

  return c.json({ success: true, message: `Saved ${result.data.results.length} results` });
});

export default teacherExams;
