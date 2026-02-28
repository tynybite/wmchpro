import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { cacheInvalidate } from '../../lib/cache';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminPrograms = new Hono();
adminPrograms.use('*', requireAuth, requirePermission('programs:read'));

// ---- GET /admin/programs ----
adminPrograms.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const search = c.req.query('search');
  const degreeType = c.req.query('degreeType');

  const where: any = {};
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { shortName: { contains: search } },
    ];
  }
  if (degreeType) where.degreeType = degreeType;

  const [data, total] = await Promise.all([
    db.program.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        _count: { select: { admissionCycles: true, batches: true, subjects: true, feeStructures: true } },
      },
    }),
    db.program.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ---- GET /admin/programs/:id ----
adminPrograms.get('/:id', async (c) => {
  const program = await db.program.findUnique({
    where: { id: c.req.param('id') },
    include: {
      admissionCycles: { orderBy: { year: 'desc' } },
      _count: { select: { batches: true, subjects: true, feeStructures: true } },
    },
  });

  if (!program) return c.json({ success: false, error: 'Program not found' }, 404);
  return c.json({ success: true, data: program });
});

// ---- POST /admin/programs ----
const createProgramSchema = z.object({
  name: z.string().min(1),
  shortName: z.string().min(1),
  degreeType: z.enum(['BEMS', 'MD', 'PHD', 'DEMS', 'CEMS']),
  durationMonths: z.number().int().min(1),
  durationDisplay: z.string().min(1),
  tuitionInr: z.number().min(0).default(0),
  tuitionDisplay: z.string().default(''),
  description: z.string().min(1),
  eligibility: z.array(z.unknown()).default([]),
  outcomes: z.array(z.unknown()).default([]),
  tags: z.array(z.string()).default([]),
  isActive: z.boolean().default(true),
});

adminPrograms.post('/', requirePermission('programs:write'), async (c) => {
  const body = await c.req.json();
  const result = createProgramSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const program = await db.program.create({
    data: {
      ...result.data,
      eligibility: result.data.eligibility as any,
      outcomes: result.data.outcomes as any,
      tags: result.data.tags as any,
    },
  });

  await cacheInvalidate('public:programs');
  return c.json({ success: true, data: program }, 201);
});

// ---- PATCH /admin/programs/:id ----
const updateProgramSchema = z.object({
  name: z.string().min(1).optional(),
  shortName: z.string().min(1).optional(),
  degreeType: z.enum(['BEMS', 'MD', 'PHD', 'DEMS', 'CEMS']).optional(),
  durationMonths: z.number().int().min(1).optional(),
  durationDisplay: z.string().min(1).optional(),
  tuitionInr: z.number().min(0).optional(),
  tuitionDisplay: z.string().optional(),
  description: z.string().min(1).optional(),
  eligibility: z.array(z.unknown()).optional(),
  outcomes: z.array(z.unknown()).optional(),
  tags: z.array(z.string()).optional(),
  isActive: z.boolean().optional(),
});

adminPrograms.patch('/:id', requirePermission('programs:write'), async (c) => {
  const body = await c.req.json();
  const result = updateProgramSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { eligibility, outcomes, tags, ...rest } = result.data;
  const program = await db.program.update({
    where: { id: c.req.param('id') },
    data: {
      ...rest,
      ...(eligibility !== undefined && { eligibility: eligibility as any }),
      ...(outcomes !== undefined && { outcomes: outcomes as any }),
      ...(tags !== undefined && { tags: tags as any }),
    },
  });

  await cacheInvalidate('public:programs');
  return c.json({ success: true, data: program });
});

// ---- DELETE /admin/programs/:id ----
adminPrograms.delete('/:id', requirePermission('programs:write'), async (c) => {
  await db.program.delete({ where: { id: c.req.param('id') } });
  await cacheInvalidate('public:programs');
  return c.json({ success: true });
});

// ============================================================
// ADMISSION CYCLES (nested under programs)
// ============================================================

// ---- GET /admin/programs/:id/cycles ----
adminPrograms.get('/:id/cycles', async (c) => {
  const cycles = await db.admissionCycle.findMany({
    where: { programId: c.req.param('id') },
    orderBy: { year: 'desc' },
    include: { _count: { select: { applications: true } } },
  });
  return c.json({ success: true, data: cycles });
});

// ---- POST /admin/programs/:id/cycles ----
const createCycleSchema = z.object({
  year: z.number().int().min(2000),
  startDate: z.string(),
  endDate: z.string(),
  isOpen: z.boolean().default(true),
});

adminPrograms.post('/:id/cycles', requirePermission('programs:write'), async (c) => {
  const body = await c.req.json();
  const result = createCycleSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const cycle = await db.admissionCycle.create({
    data: {
      programId: c.req.param('id'),
      year: result.data.year,
      startDate: new Date(result.data.startDate),
      endDate: new Date(result.data.endDate),
      isOpen: result.data.isOpen,
    },
    include: { _count: { select: { applications: true } } },
  });

  return c.json({ success: true, data: cycle }, 201);
});

// ---- PATCH /admin/programs/cycles/:cycleId ----
const updateCycleSchema = z.object({
  year: z.number().int().min(2000).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  isOpen: z.boolean().optional(),
});

adminPrograms.patch('/cycles/:cycleId', requirePermission('programs:write'), async (c) => {
  const body = await c.req.json();
  const result = updateCycleSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { startDate, endDate, ...rest } = result.data;
  const cycle = await db.admissionCycle.update({
    where: { id: c.req.param('cycleId') },
    data: {
      ...rest,
      ...(startDate && { startDate: new Date(startDate) }),
      ...(endDate && { endDate: new Date(endDate) }),
    },
    include: { _count: { select: { applications: true } } },
  });

  return c.json({ success: true, data: cycle });
});

// ---- DELETE /admin/programs/cycles/:cycleId ----
adminPrograms.delete('/cycles/:cycleId', requirePermission('programs:write'), async (c) => {
  await db.admissionCycle.delete({ where: { id: c.req.param('cycleId') } });
  return c.json({ success: true });
});

export default adminPrograms;
