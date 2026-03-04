import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminBatches = new Hono();
adminBatches.use('*', requireAuth, requirePermission('batches:read'));

// GET /admin/batches
adminBatches.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const programId = c.req.query('programId');

  const where: any = {};
  if (programId) where.programId = programId;

  const [data, total] = await Promise.all([
    db.batch.findMany({
      where,
      orderBy: { startDate: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        program: { select: { name: true, shortName: true } },
        _count: { select: { students: true } },
      },
    }),
    db.batch.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// GET /admin/batches/:id
adminBatches.get('/:id', async (c) => {
  const batch = await db.batch.findUnique({
    where: { id: c.req.param('id') },
    include: {
      program: true,
      students: {
        include: { profile: { select: { fullName: true } } },
        take: 100,
      },
      _count: { select: { students: true } },
    },
  });

  if (!batch) return c.json({ success: false, error: 'Batch not found' }, 404);
  return c.json({ success: true, data: batch });
});

// POST /admin/batches
const createBatchSchema = z.object({
  programId: z.string().min(1),
  name: z.string().min(1),
  currentSemester: z.number().int().min(1).optional().default(1),
  startDate: z.string(),
  endDate: z.string(),
});

adminBatches.post('/', requirePermission('batches:write'), async (c) => {
  const body = await c.req.json();
  const result = createBatchSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const batch = await db.batch.create({
    data: {
      ...result.data,
      startDate: new Date(result.data.startDate),
      endDate: new Date(result.data.endDate),
    },
    include: { program: { select: { name: true, shortName: true } } },
  });

  return c.json({ success: true, data: batch }, 201);
});

// PATCH /admin/batches/:id
const updateBatchSchema = z.object({
  name: z.string().min(1).optional(),
  currentSemester: z.number().int().min(1).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

adminBatches.patch('/:id', requirePermission('batches:write'), async (c) => {
  const body = await c.req.json();
  const result = updateBatchSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { startDate, endDate, ...rest } = result.data;
  const batch = await db.batch.update({
    where: { id: c.req.param('id') },
    data: {
      ...rest,
      ...(startDate && { startDate: new Date(startDate) }),
      ...(endDate && { endDate: new Date(endDate) }),
    },
    include: { program: { select: { name: true, shortName: true } } },
  });

  return c.json({ success: true, data: batch });
});

// DELETE /admin/batches/:id
adminBatches.delete('/:id', requirePermission('batches:write'), async (c) => {
  await db.batch.delete({ where: { id: c.req.param('id') } });
  return c.json({ success: true });
});

// POST /admin/batches/:id/promote  — Promote batch to next semester
adminBatches.post('/:id/promote', requirePermission('batches:write'), async (c) => {
  const batchId = c.req.param('id');

  const batch = await db.batch.findUnique({
    where: { id: batchId },
    select: { id: true, name: true, currentSemester: true, _count: { select: { students: true } } },
  });

  if (!batch) return c.json({ success: false, error: 'Batch not found' }, 404);

  const nextSemester = batch.currentSemester + 1;

  const updatedBatch = await db.batch.update({
    where: { id: batchId },
    data: { currentSemester: nextSemester },
    include: {
      program: { select: { name: true, shortName: true } },
      _count: { select: { students: true } },
    },
  });

  return c.json({
    success: true,
    data: updatedBatch,
    meta: {
      previousSemester: batch.currentSemester,
      newSemester: nextSemester,
      studentsAffected: batch._count.students,
    },
  });
});

export default adminBatches;

