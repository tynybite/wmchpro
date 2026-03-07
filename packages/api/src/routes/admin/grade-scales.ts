import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminGradeScales = new Hono();
adminGradeScales.use('*', requireAuth, requirePermission('exams:read'));

// GET /admin/grade-scales
adminGradeScales.get('/', async (c) => {
  const scales = await db.gradeScale.findMany({
    include: { entries: { orderBy: { minPercentage: 'desc' } } },
    orderBy: { createdAt: 'desc' },
  });
  return c.json({ success: true, data: scales });
});

// POST /admin/grade-scales
const createScaleSchema = z.object({
  name: z.string().min(1),
  isDefault: z.boolean().optional(),
  entries: z.array(z.object({
    grade: z.string().min(1),
    minPercentage: z.number().min(0).max(100),
    maxPercentage: z.number().min(0).max(100),
    gradePoint: z.number().min(0),
    description: z.string().optional(),
  })).min(1),
});

adminGradeScales.post('/', requirePermission('exams:write'), async (c) => {
  const body = await c.req.json();
  const parsed = createScaleSchema.safeParse(body);
  if (!parsed.success) return c.json({ success: false, errors: parsed.error.flatten() }, 400);

  // If setting as default, unset other defaults first
  if (parsed.data.isDefault) {
    await db.gradeScale.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
  }

  const scale = await db.gradeScale.create({
    data: {
      name: parsed.data.name,
      isDefault: parsed.data.isDefault ?? false,
      entries: { create: parsed.data.entries },
    },
    include: { entries: true },
  });

  return c.json({ success: true, data: scale }, 201);
});

// PUT /admin/grade-scales/:id
adminGradeScales.put('/:id', requirePermission('exams:write'), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const parsed = createScaleSchema.safeParse(body);
  if (!parsed.success) return c.json({ success: false, errors: parsed.error.flatten() }, 400);

  const existing = await db.gradeScale.findUnique({ where: { id } });
  if (!existing) return c.json({ success: false, error: 'Grade scale not found' }, 404);

  if (parsed.data.isDefault) {
    await db.gradeScale.updateMany({ where: { isDefault: true, id: { not: id } }, data: { isDefault: false } });
  }

  // Delete existing entries and recreate
  await db.gradeScaleEntry.deleteMany({ where: { gradeScaleId: id } });

  const scale = await db.gradeScale.update({
    where: { id },
    data: {
      name: parsed.data.name,
      isDefault: parsed.data.isDefault ?? existing.isDefault,
      entries: { create: parsed.data.entries },
    },
    include: { entries: true },
  });

  return c.json({ success: true, data: scale });
});

// DELETE /admin/grade-scales/:id
adminGradeScales.delete('/:id', requirePermission('exams:write'), async (c) => {
  const id = c.req.param('id');
  const existing = await db.gradeScale.findUnique({ where: { id } });
  if (!existing) return c.json({ success: false, error: 'Grade scale not found' }, 404);
  if (existing.isDefault) return c.json({ success: false, error: 'Cannot delete the default grade scale' }, 400);

  await db.gradeScale.delete({ where: { id } });
  return c.json({ success: true, message: 'Grade scale deleted' });
});

// POST /admin/grade-scales/:id/set-default
adminGradeScales.post('/:id/set-default', requirePermission('exams:write'), async (c) => {
  const id = c.req.param('id');
  const existing = await db.gradeScale.findUnique({ where: { id } });
  if (!existing) return c.json({ success: false, error: 'Grade scale not found' }, 404);

  await db.gradeScale.updateMany({ where: { isDefault: true }, data: { isDefault: false } });
  const scale = await db.gradeScale.update({
    where: { id },
    data: { isDefault: true },
    include: { entries: true },
  });

  return c.json({ success: true, data: scale });
});

export default adminGradeScales;
