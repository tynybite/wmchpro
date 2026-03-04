import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { sendEmail, resultPublishedEmail } from '../../services/email';

const adminExams = new Hono();

// Auth and permissions for all routes
adminExams.use('*', requireAuth, requirePermission('exams:read'));

// ---- GET /admin/exams ----
adminExams.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);

  const [data, total] = await Promise.all([
    db.exam.findMany({
      orderBy: { date: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        subject: { select: { name: true, code: true, semester: true } },
        batch: { select: { name: true } },
        _count: { select: { results: true } },
      },
    }),
    db.exam.count(),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ---- POST /admin/exams ----
const createExamSchema = z.object({
  subjectId: z.string().min(1),
  batchId: z.string().min(1),
  examType: z.enum(['INTERNAL', 'EXTERNAL', 'PRACTICAL']),
  date: z.string(),
  maxMarks: z.number().min(1),
});

adminExams.post('/', requirePermission('exams:write'), async (c) => {
  const body = await c.req.json();
  const result = createExamSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const exam = await db.exam.create({
    data: {
      subjectId: result.data.subjectId,
      batchId: result.data.batchId,
      examType: result.data.examType as any,
      date: new Date(result.data.date),
      maxMarks: result.data.maxMarks,
    },
    include: {
      subject: true,
      batch: true,
    }
  });

  return c.json({ success: true, data: exam }, 201);
});

// ---- GET /admin/exams/:id ----
adminExams.get('/:id', async (c) => {
  const exam = await db.exam.findUnique({
    where: { id: c.req.param('id') },
    include: {
      subject: true,
      batch: { include: { program: true } },
      results: {
        include: {
          student: {
            include: { profile: true }
          }
        },
        orderBy: { student: { rollNumber: 'asc' } }
      }
    },
  });

  if (!exam) {
    return c.json({ success: false, error: 'Exam not found' }, 404);
  }

  return c.json({ success: true, data: exam });
});

// ---- POST /admin/exams/:id/results/csv (Bulk Upsert from CSV data) ----
const bulkResultSchema = z.object({
  results: z.array(z.object({
    rollNumber: z.string(),
    marksObtained: z.number(),
    remarks: z.string().optional(),
    grade: z.string().optional()
  }))
});

adminExams.post('/:id/results/csv', requirePermission('exams:write'), async (c) => {
  const examId = c.req.param('id')!;
  const body = await c.req.json();
  const parsed = bulkResultSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ success: false, errors: parsed.error.flatten() }, 400);
  }

  const exam = await db.exam.findUnique({ where: { id: examId } });
  if (!exam) return c.json({ success: false, error: 'Exam not found' }, 404);

  // We need to map rollNumbers to studentIds since results table uses studentId
  const students = await db.student.findMany({
    where: { rollNumber: { in: parsed.data.results.map(r => r.rollNumber) }, batchId: exam.batchId },
    select: { id: true, rollNumber: true }
  });

  const rollToIdMap = new Map(students.map(s => [s.rollNumber, s.id]));

  let successCount = 0;
  let errors: string[] = [];

  for (const item of parsed.data.results) {
    const studentId = rollToIdMap.get(item.rollNumber);
    if (!studentId) {
       errors.push(`Student not found in batch for roll mark: ${item.rollNumber}`);
       continue;
    }

    await db.examResult.upsert({
      where: {
        examId_studentId: { examId, studentId }
      },
      update: {
        marksObtained: item.marksObtained,
        grade: item.grade,
        remarks: item.remarks
      },
      create: {
        examId,
        studentId,
        marksObtained: item.marksObtained,
        grade: item.grade,
        remarks: item.remarks
      }
    });

    successCount++;
  }

  return c.json({ success: true, message: `Processed ${successCount} records.`, errors });
});

// ---- PUT /admin/exams/:id/results/:studentId (Update single result) ----
const singleResultSchema = z.object({
  marksObtained: z.number(),
  remarks: z.string().optional(),
  grade: z.string().optional()
});

adminExams.put('/:id/results/:studentId', requirePermission('exams:write'), async (c) => {
  const examId = c.req.param('id')!;
  const studentId = c.req.param('studentId')!;
  const body = await c.req.json();
  
  const parsed = singleResultSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ success: false, errors: parsed.error.flatten() }, 400);
  }

  const result = await db.examResult.upsert({
    where: { examId_studentId: { examId, studentId } },
    update: parsed.data,
    create: {
      examId,
      studentId,
      ...parsed.data
    }
  });

  return c.json({ success: true, data: result });
});


// ---- POST /admin/exams/:id/publish ----
adminExams.post('/:id/publish', requirePermission('exams:write'), async (c) => {
  const examId = c.req.param('id');
  
  const exam = await db.exam.findUnique({
    where: { id: examId },
    include: {
      subject: true,
      results: {
        include: {
          student: {
            include: { profile: { include: { user: true } } }
          }
        }
      }
    }
  });

  if (!exam) return c.json({ success: false, error: 'Exam not found' }, 404);
  if (exam.isPublished) return c.json({ success: false, error: 'Exam is already published' }, 400);

  // Update DB
  await db.exam.update({
    where: { id: examId },
    data: {
      isPublished: true,
      publishedAt: new Date()
    }
  });

  // Trigger emails asynchronously
  const sendMails = async () => {
    for (const res of exam.results) {
       const userEmail = res.student.profile.user?.email;
       const fullName = res.student.profile.fullName;
       if (userEmail) {
         const tmpl = resultPublishedEmail(fullName, exam.subject.name);
         await sendEmail({
           to: userEmail,
           subject: tmpl.subject,
           html: tmpl.html
         });
       }
    }
  };
  
  sendMails().catch(console.error);

  return c.json({ success: true, message: 'Results published successfully. Students are being notified.' });
});

export default adminExams;
