import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminSubjects = new Hono();
adminSubjects.use('*', requireAuth, requirePermission('subjects:read'));

// GET /admin/subjects
adminSubjects.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const programId = c.req.query('programId');
  const semester = c.req.query('semester');

  const where: any = {};
  if (programId) where.programId = programId;
  if (semester) where.semester = Number(semester);

  const [data, total] = await Promise.all([
    db.subject.findMany({
      where,
      orderBy: [{ semester: 'asc' }, { name: 'asc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        program: { select: { name: true, shortName: true } },
        facultySubjects: {
          include: {
            faculty: {
              include: { profile: { select: { fullName: true } } },
            },
          },
        },
      },
    }),
    db.subject.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// GET /admin/subjects/:id
adminSubjects.get('/:id', async (c) => {
  const subject = await db.subject.findUnique({
    where: { id: c.req.param('id') },
    include: {
      program: true,
      facultySubjects: {
        include: {
          faculty: { include: { profile: { select: { fullName: true } } } },
          batch: { select: { name: true } },
        },
      },
    },
  });

  if (!subject) return c.json({ success: false, error: 'Subject not found' }, 404);
  return c.json({ success: true, data: subject });
});

// POST /admin/subjects
const createSubjectSchema = z.object({
  programId: z.string().min(1),
  name: z.string().min(1),
  code: z.string().min(1),
  semester: z.number().int().min(1),
  credits: z.number().int().min(1).default(3),
});

adminSubjects.post('/', requirePermission('subjects:write'), async (c) => {
  const body = await c.req.json();
  const result = createSubjectSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const existing = await db.subject.findUnique({ where: { code: result.data.code } });
  if (existing) return c.json({ success: false, error: 'Subject code already exists' }, 409);

  const subject = await db.subject.create({
    data: result.data,
    include: { program: { select: { name: true, shortName: true } } },
  });

  return c.json({ success: true, data: subject }, 201);
});

// PATCH /admin/subjects/:id
const updateSubjectSchema = z.object({
  name: z.string().min(1).optional(),
  code: z.string().min(1).optional(),
  semester: z.number().int().min(1).optional(),
  credits: z.number().int().min(1).optional(),
});

adminSubjects.patch('/:id', requirePermission('subjects:write'), async (c) => {
  const body = await c.req.json();
  const result = updateSubjectSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const subject = await db.subject.update({
    where: { id: c.req.param('id') },
    data: result.data,
    include: { program: { select: { name: true, shortName: true } } },
  });

  return c.json({ success: true, data: subject });
});

// DELETE /admin/subjects/:id
adminSubjects.delete('/:id', requirePermission('subjects:write'), async (c) => {
  await db.subject.delete({ where: { id: c.req.param('id') } });
  return c.json({ success: true });
});

export default adminSubjects;
