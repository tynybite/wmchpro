import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminFacultySubjects = new Hono();
adminFacultySubjects.use('*', requireAuth, requirePermission('faculty:read'));

// ---- GET /admin/faculty-subjects ----
adminFacultySubjects.get('/', async (c) => {
  const batchId = c.req.query('batchId');
  const subjectId = c.req.query('subjectId');
  const facultyId = c.req.query('facultyId');

  const where: any = {};
  if (batchId) where.batchId = batchId;
  if (subjectId) where.subjectId = subjectId;
  if (facultyId) where.facultyId = facultyId;

  const data = await db.facultySubject.findMany({
    where,
    include: {
      faculty: {
        include: { profile: { select: { fullName: true, avatarUrl: true } } },
      },
      subject: { select: { id: true, name: true, code: true, semester: true } },
      batch: { select: { id: true, name: true } },
    },
    orderBy: [{ batch: { name: 'asc' } }, { subject: { name: 'asc' } }],
  });

  return c.json({ success: true, data });
});

// ---- GET /admin/faculty-subjects/matrix ----
adminFacultySubjects.get('/matrix', async (c) => {
  const batchId = c.req.query('batchId');
  if (!batchId) return c.json({ success: false, error: 'batchId is required' }, 400);

  const assignments = await db.facultySubject.findMany({
    where: { batchId },
    include: {
      faculty: {
        include: { profile: { select: { fullName: true, avatarUrl: true } } },
      },
      subject: { select: { id: true, name: true, code: true, semester: true } },
    },
  });

  // Group by faculty
  const matrix: Record<string, { faculty: any; subjects: any[] }> = {};
  for (const a of assignments) {
    if (!matrix[a.facultyId]) {
      matrix[a.facultyId] = { faculty: a.faculty, subjects: [] };
    }
    matrix[a.facultyId].subjects.push(a.subject);
  }

  return c.json({ success: true, data: Object.values(matrix) });
});

// ---- POST /admin/faculty-subjects ----
const createAssignmentSchema = z.object({
  facultyId: z.string().min(1),
  subjectId: z.string().min(1),
  batchId: z.string().min(1),
});

adminFacultySubjects.post('/', requirePermission('faculty:write'), async (c) => {
  const body = await c.req.json();
  const result = createAssignmentSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  // Check for duplicate
  const existing = await db.facultySubject.findUnique({
    where: {
      facultyId_subjectId_batchId: {
        facultyId: result.data.facultyId,
        subjectId: result.data.subjectId,
        batchId: result.data.batchId,
      },
    },
  });
  if (existing) return c.json({ success: false, error: 'This assignment already exists' }, 409);

  const assignment = await db.facultySubject.create({
    data: result.data,
    include: {
      faculty: { include: { profile: { select: { fullName: true } } } },
      subject: { select: { id: true, name: true, code: true } },
      batch: { select: { id: true, name: true } },
    },
  });

  return c.json({ success: true, data: assignment }, 201);
});

// ---- POST /admin/faculty-subjects/bulk ----
const bulkAssignSchema = z.object({
  facultyId: z.string().min(1),
  batchId: z.string().min(1),
  subjectIds: z.array(z.string().min(1)).min(1),
});

adminFacultySubjects.post('/bulk', requirePermission('faculty:write'), async (c) => {
  const body = await c.req.json();
  const result = bulkAssignSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { facultyId, batchId, subjectIds } = result.data;

  // Skip existing assignments
  const existing = await db.facultySubject.findMany({
    where: { facultyId, batchId, subjectId: { in: subjectIds } },
  });
  const existingSubjectIds = new Set(existing.map((e) => e.subjectId));
  const newSubjectIds = subjectIds.filter((id) => !existingSubjectIds.has(id));

  if (newSubjectIds.length > 0) {
    await db.facultySubject.createMany({
      data: newSubjectIds.map((subjectId) => ({ facultyId, subjectId, batchId })),
    });
  }

  return c.json({
    success: true,
    data: { created: newSubjectIds.length, skipped: existingSubjectIds.size },
  }, 201);
});

// ---- DELETE /admin/faculty-subjects ----
const deleteAssignmentSchema = z.object({
  facultyId: z.string().min(1),
  subjectId: z.string().min(1),
  batchId: z.string().min(1),
});

adminFacultySubjects.delete('/', requirePermission('faculty:write'), async (c) => {
  const body = await c.req.json();
  const result = deleteAssignmentSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  await db.facultySubject.delete({
    where: {
      facultyId_subjectId_batchId: {
        facultyId: result.data.facultyId,
        subjectId: result.data.subjectId,
        batchId: result.data.batchId,
      },
    },
  });

  return c.json({ success: true });
});

export default adminFacultySubjects;
