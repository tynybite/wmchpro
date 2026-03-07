import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { sendEmail, resultPublishedEmail } from '../../services/email';
import { applyGradeScale } from '../../services/gpa';

const adminExams = new Hono();

// Auth and permissions for all routes
adminExams.use('*', requireAuth, requirePermission('exams:read'));

// ---- GET /admin/exams ----
adminExams.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const batchId = c.req.query('batchId');
  const examType = c.req.query('examType');
  const isPublished = c.req.query('isPublished');
  const sessionId = c.req.query('sessionId');
  const search = c.req.query('search');

  const where: any = {};
  if (batchId) where.batchId = batchId;
  if (examType) where.examType = examType;
  if (isPublished === 'true') where.isPublished = true;
  else if (isPublished === 'false') where.isPublished = false;
  if (sessionId) where.sessionId = sessionId;
  if (search) {
    where.subject = {
      OR: [
        { name: { contains: search } },
        { code: { contains: search } },
      ],
    };
  }

  const [data, total] = await Promise.all([
    db.exam.findMany({
      where,
      orderBy: { date: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        subject: { select: { name: true, code: true, semester: true } },
        batch: { select: { name: true } },
        session: { select: { id: true, name: true } },
        _count: { select: { results: true } },
      },
    }),
    db.exam.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ---- POST /admin/exams ----
const createExamSchema = z.object({
  batchId: z.string().min(1),
  semester: z.number().min(1).max(10),
  sessionId: z.string().optional(),
  examType: z.enum(['INTERNAL', 'EXTERNAL', 'PRACTICAL']),
  date: z.string(),
  maxMarks: z.number().min(1),
});

adminExams.post('/', requirePermission('exams:write'), async (c) => {
  const body = await c.req.json();
  const parsed = createExamSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ success: false, errors: parsed.error.flatten() }, 400);
  }

  const batch = await db.batch.findUnique({
    where: { id: parsed.data.batchId },
    select: { programId: true }
  });

  if (!batch) {
    return c.json({ success: false, error: 'Batch not found' }, 404);
  }

  // Find all subjects for this batch's program in the specified semester
  const subjects = await db.subject.findMany({
    where: {
      programId: batch.programId,
      semester: parsed.data.semester,
    }
  });

  if (subjects.length === 0) {
    return c.json({ success: false, error: `No subjects found for semester ${parsed.data.semester}` }, 400);
  }

  // Create an exam for each subject
  const exams = await db.$transaction(
    subjects.map(subject => 
      db.exam.create({
        data: {
          subjectId: subject.id,
          batchId: parsed.data.batchId,
          sessionId: parsed.data.sessionId || null,
          examType: parsed.data.examType as any,
          date: new Date(parsed.data.date),
          maxMarks: parsed.data.maxMarks,
        }
      })
    )
  );

  return c.json({ success: true, message: `Created ${exams.length} exams for semester ${parsed.data.semester}` }, 201);
});

// ---- GET /admin/exams/batch/:batchId/students for template generation ----
adminExams.get('/batch/:batchId/students', async (c) => {
  const students = await db.student.findMany({
    where: { batchId: c.req.param('batchId'), status: 'ACTIVE' },
    select: { rollNumber: true },
    orderBy: { rollNumber: 'asc' }
  });
  return c.json({ success: true, data: students });
});

// ---- GET /admin/exams/session/:sessionId/template ----
// Returns metadata for generating Excel template on frontend
adminExams.get('/session/:sessionId/template', async (c) => {
  const sessionId = c.req.param('sessionId')!;

  const session = await db.examSession.findUnique({
    where: { id: sessionId },
    include: {
      batch: { select: { id: true, name: true } },
      exams: {
        include: {
          subject: { select: { code: true, name: true, semester: true } },
        },
        orderBy: { subject: { code: 'asc' } },
      },
    },
  });

  if (!session) return c.json({ success: false, error: 'Session not found' }, 404);

  // Get all active students in the session's batch
  const students = await db.student.findMany({
    where: { batchId: session.batch.id, status: 'ACTIVE' },
    select: { rollNumber: true, profile: { select: { fullName: true } } },
    orderBy: { rollNumber: 'asc' },
  });

  return c.json({
    success: true,
    data: {
      session: { id: session.id, name: session.name, batchName: session.batch.name },
      subjects: session.exams.map(e => ({
        examId: e.id,
        code: e.subject.code,
        name: e.subject.name,
        maxMarks: e.maxMarks,
      })),
      students: students.map(s => ({
        rollNumber: s.rollNumber,
        name: s.profile.fullName,
      })),
    },
  });
});

// ---- POST /admin/exams/session/:sessionId/results/bulk ----
// Accepts pivot-table results: { results: [{ rollNumber, subjects: { [subjectCode]: marks } }] }
const bulkSessionResultSchema = z.object({
  results: z.array(z.object({
    rollNumber: z.string(),
    subjects: z.record(z.string(), z.number().nullable()),
  })),
});

adminExams.post('/session/:sessionId/results/bulk', requirePermission('exams:write'), async (c) => {
  const sessionId = c.req.param('sessionId')!;
  const body = await c.req.json();
  const parsed = bulkSessionResultSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ success: false, errors: parsed.error.flatten() }, 400);
  }

  // Load session with exams
  const session = await db.examSession.findUnique({
    where: { id: sessionId },
    include: {
      exams: { include: { subject: { select: { code: true } } } },
    },
  });

  if (!session) return c.json({ success: false, error: 'Session not found' }, 404);

  // Build subjectCode → examId map
  const codeToExam = new Map(session.exams.map(e => [e.subject.code, { examId: e.id, batchId: e.batchId }]));

  // Get all relevant students
  const allRolls = parsed.data.results.map(r => r.rollNumber);
  const students = await db.student.findMany({
    where: { rollNumber: { in: allRolls }, batchId: session.exams[0]?.batchId },
    select: { id: true, rollNumber: true },
  });
  const rollToId = new Map(students.map(s => [s.rollNumber, s.id]));

  let totalSuccess = 0;
  const errors: string[] = [];
  const subjectSummary: Record<string, { success: number; errors: number }> = {};

  for (const row of parsed.data.results) {
    const studentId = rollToId.get(row.rollNumber);
    if (!studentId) {
      errors.push(`Student not found: ${row.rollNumber}`);
      continue;
    }

    for (const [subjectCode, marks] of Object.entries(row.subjects)) {
      if (marks === null || marks === undefined) continue;

      const examInfo = codeToExam.get(subjectCode);
      if (!examInfo) {
        errors.push(`Unknown subject code: ${subjectCode}`);
        if (!subjectSummary[subjectCode]) subjectSummary[subjectCode] = { success: 0, errors: 0 };
        subjectSummary[subjectCode].errors++;
        continue;
      }

      if (!subjectSummary[subjectCode]) subjectSummary[subjectCode] = { success: 0, errors: 0 };

      try {
        await db.examResult.upsert({
          where: { examId_studentId: { examId: examInfo.examId, studentId } },
          update: { marksObtained: marks },
          create: { examId: examInfo.examId, studentId, marksObtained: marks },
        });
        subjectSummary[subjectCode].success++;
        totalSuccess++;
      } catch (err) {
        subjectSummary[subjectCode].errors++;
        errors.push(`Failed to save ${row.rollNumber}/${subjectCode}`);
      }
    }
  }

  return c.json({
    success: true,
    message: `Processed ${totalSuccess} results across ${Object.keys(subjectSummary).length} subjects.`,
    subjectSummary,
    errors,
  });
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

// ---- DELETE /admin/exams/:id ----
adminExams.delete('/:id', requirePermission('exams:write'), async (c) => {
  const examId = c.req.param('id');
  const exam = await db.exam.findUnique({ where: { id: examId } });

  if (!exam) return c.json({ success: false, error: 'Exam not found' }, 404);
  if (exam.isPublished) return c.json({ success: false, error: 'Cannot delete a published exam' }, 400);

  await db.exam.delete({ where: { id: examId } });
  return c.json({ success: true, message: 'Exam deleted' });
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

  // Apply grade scale to compute grades and grade points
  await applyGradeScale(examId!);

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

// ---- DELETE /admin/exams/session/:sessionId/results ----
// Clear all results for all exams in a session (keeps exams, removes results)
adminExams.delete('/session/:sessionId/results', requirePermission('exams:write'), async (c) => {
  const sessionId = c.req.param('sessionId')!;

  const session = await db.examSession.findUnique({
    where: { id: sessionId },
    include: { exams: { select: { id: true, isPublished: true } } },
  });

  if (!session) return c.json({ success: false, error: 'Session not found' }, 404);

  const publishedCount = session.exams.filter(e => e.isPublished).length;
  if (publishedCount > 0) {
    return c.json({ success: false, error: `Cannot clear results: ${publishedCount} exam(s) are already published` }, 400);
  }

  const examIds = session.exams.map(e => e.id);

  const deleted = await db.examResult.deleteMany({
    where: { examId: { in: examIds } },
  });

  return c.json({ success: true, message: `Cleared ${deleted.count} results from ${examIds.length} exams.` });
});

// ---- DELETE /admin/exams/session/:sessionId/cascade ----
// Delete session + all its exams + all results
adminExams.delete('/session/:sessionId/cascade', requirePermission('exams:write'), async (c) => {
  const sessionId = c.req.param('sessionId')!;

  const session = await db.examSession.findUnique({
    where: { id: sessionId },
    include: { exams: { select: { id: true, isPublished: true } } },
  });

  if (!session) return c.json({ success: false, error: 'Session not found' }, 404);

  const publishedCount = session.exams.filter(e => e.isPublished).length;
  if (publishedCount > 0) {
    return c.json({ success: false, error: `Cannot delete: ${publishedCount} exam(s) are already published` }, 400);
  }

  const examIds = session.exams.map(e => e.id);

  // Delete in order: results → exams → session
  await db.examResult.deleteMany({ where: { examId: { in: examIds } } });
  await db.exam.deleteMany({ where: { id: { in: examIds } } });
  await db.examSession.delete({ where: { id: sessionId } });

  return c.json({ success: true, message: `Deleted session with ${examIds.length} exams.` });
});

export default adminExams;
