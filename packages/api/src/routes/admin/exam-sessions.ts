import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { applyGradeScale } from '../../services/gpa';
import { sendEmail, resultPublishedEmail } from '../../services/email';

const adminExamSessions = new Hono();
adminExamSessions.use('*', requireAuth, requirePermission('exams:read'));

// GET /admin/exam-sessions
adminExamSessions.get('/', async (c) => {
  const batchId = c.req.query('batchId');
  const semester = c.req.query('semester');

  const where: any = {};
  if (batchId) where.batchId = batchId;
  if (semester) where.semester = parseInt(semester);

  const sessions = await db.examSession.findMany({
    where,
    include: {
      batch: { select: { name: true, program: { select: { shortName: true } } } },
      _count: { select: { exams: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  return c.json({ success: true, data: sessions });
});

// POST /admin/exam-sessions
const createSessionSchema = z.object({
  name: z.string().min(1),
  batchId: z.string().min(1),
  semester: z.number().int().positive(),
  startDate: z.string(),
  endDate: z.string(),
});

adminExamSessions.post('/', requirePermission('exams:write'), async (c) => {
  const body = await c.req.json();
  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) return c.json({ success: false, errors: parsed.error.flatten() }, 400);

  const session = await db.examSession.create({
    data: {
      name: parsed.data.name,
      batchId: parsed.data.batchId,
      semester: parsed.data.semester,
      startDate: new Date(parsed.data.startDate),
      endDate: new Date(parsed.data.endDate),
    },
    include: { batch: { select: { name: true } } },
  });

  return c.json({ success: true, data: session }, 201);
});

// GET /admin/exam-sessions/:id
adminExamSessions.get('/:id', async (c) => {
  const session = await db.examSession.findUnique({
    where: { id: c.req.param('id') },
    include: {
      batch: { include: { program: true } },
      exams: {
        include: {
          subject: { select: { name: true, code: true, semester: true, credits: true } },
          _count: { select: { results: true } },
        },
        orderBy: { date: 'asc' },
      },
    },
  });

  if (!session) return c.json({ success: false, error: 'Session not found' }, 404);
  return c.json({ success: true, data: session });
});

// PUT /admin/exam-sessions/:id
adminExamSessions.put('/:id', requirePermission('exams:write'), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const parsed = createSessionSchema.safeParse(body);
  if (!parsed.success) return c.json({ success: false, errors: parsed.error.flatten() }, 400);

  const existing = await db.examSession.findUnique({ where: { id } });
  if (!existing) return c.json({ success: false, error: 'Session not found' }, 404);
  if (existing.isPublished) return c.json({ success: false, error: 'Cannot modify a published session' }, 400);

  const session = await db.examSession.update({
    where: { id },
    data: {
      name: parsed.data.name,
      batchId: parsed.data.batchId,
      semester: parsed.data.semester,
      startDate: new Date(parsed.data.startDate),
      endDate: new Date(parsed.data.endDate),
    },
  });

  return c.json({ success: true, data: session });
});

// DELETE /admin/exam-sessions/:id
adminExamSessions.delete('/:id', requirePermission('exams:write'), async (c) => {
  const id = c.req.param('id');
  const session = await db.examSession.findUnique({
    where: { id },
    include: { _count: { select: { exams: true } } },
  });

  if (!session) return c.json({ success: false, error: 'Session not found' }, 404);
  if (session._count.exams > 0) {
    return c.json({ success: false, error: 'Cannot delete session with linked exams. Remove exams first.' }, 400);
  }

  await db.examSession.delete({ where: { id } });
  return c.json({ success: true, message: 'Session deleted' });
});

// POST /admin/exam-sessions/:id/publish — Publish all exams in session
adminExamSessions.post('/:id/publish', requirePermission('exams:write'), async (c) => {
  const id = c.req.param('id');

  const session = await db.examSession.findUnique({
    where: { id },
    include: {
      exams: {
        include: {
          subject: true,
          results: {
            include: {
              student: { include: { profile: { include: { user: true } } } },
            },
          },
        },
      },
    },
  });

  if (!session) return c.json({ success: false, error: 'Session not found' }, 404);
  if (session.isPublished) return c.json({ success: false, error: 'Session is already published' }, 400);

  const unpublishedExams = session.exams.filter((e) => !e.isPublished);

  if (unpublishedExams.length === 0) {
    return c.json({ success: false, error: 'No unpublished exams in this session' }, 400);
  }

  // Apply grade scales and publish each exam
  for (const exam of unpublishedExams) {
    await applyGradeScale(exam.id);
    await db.exam.update({
      where: { id: exam.id },
      data: { isPublished: true, publishedAt: new Date() },
    });
  }

  // Publish the session itself
  await db.examSession.update({
    where: { id },
    data: { isPublished: true, publishedAt: new Date() },
  });

  // Collect unique students to email
  const emailedStudents = new Set<string>();
  const sendMails = async () => {
    for (const exam of unpublishedExams) {
      for (const res of exam.results) {
        const email = res.student.profile.user?.email;
        const name = res.student.profile.fullName;
        if (email && !emailedStudents.has(email)) {
          emailedStudents.add(email);
          const tmpl = resultPublishedEmail(name, session.name);
          await sendEmail({ to: email, subject: tmpl.subject, html: tmpl.html });
        }
      }
    }
  };

  sendMails().catch(console.error);

  return c.json({
    success: true,
    message: `Published ${unpublishedExams.length} exams. Students are being notified.`,
  });
});

export default adminExamSessions;
