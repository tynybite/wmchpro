import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminFeeTemplates = new Hono();
adminFeeTemplates.use('*', requireAuth, requirePermission('fees:read'));

// ---- GET /admin/fee-templates ----
adminFeeTemplates.get('/', async (c) => {
  const programId = c.req.query('programId');
  const where = programId ? { programId } : {};

  const templates = await db.feeTemplate.findMany({
    where,
    orderBy: [{ academicYear: 'desc' }, { createdAt: 'desc' }],
    include: {
      program: { select: { name: true, shortName: true } },
      items: {
        include: { feeHead: { select: { name: true } } },
        orderBy: [{ semester: 'asc' }],
      },
    }
  });

  // Add computed fields: semesterCount, semesterTotals
  const data = templates.map(t => {
    const semesters = new Set(t.items.map(i => i.semester));
    const semesterTotals: Record<number, number> = {};
    for (const item of t.items) {
      semesterTotals[item.semester] = (semesterTotals[item.semester] || 0) + item.amount;
    }
    return { ...t, semesterCount: semesters.size, semesterTotals };
  });

  return c.json({ success: true, data });
});

// ---- GET /admin/fee-templates/:id ----
adminFeeTemplates.get('/:id', async (c) => {
  const template = await db.feeTemplate.findUnique({
    where: { id: c.req.param('id') },
    include: {
      program: true,
      items: {
        include: { feeHead: true },
        orderBy: [{ semester: 'asc' }],
      }
    }
  });

  if (!template) return c.json({ success: false, error: 'Package not found' }, 404);
  return c.json({ success: true, data: template });
});

// ---- POST /admin/fee-templates ----
const templateSchema = z.object({
  programId: z.string().min(1),
  academicYear: z.number().int().min(2000),
  name: z.string().min(1),
  installmentCount: z.number().int().min(1).max(12).default(6),
  items: z.array(z.object({
    feeHeadId: z.string().min(1),
    amount: z.number().min(0),
    semester: z.number().int().min(1),
  })).min(1),
});

adminFeeTemplates.post('/', requirePermission('fees:write'), async (c) => {
  const body = await c.req.json();
  const result = templateSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { items, ...templateData } = result.data;
  const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

  try {
    const template = await db.$transaction(async (tx) => {
      const newTemplate = await tx.feeTemplate.create({
        data: { ...templateData, totalAmount }
      });

      await tx.feeTemplateItem.createMany({
        data: items.map(item => ({
          templateId: newTemplate.id,
          feeHeadId: item.feeHeadId,
          amount: item.amount,
          semester: item.semester,
        }))
      });

      return tx.feeTemplate.findUnique({
        where: { id: newTemplate.id },
        include: {
          program: { select: { shortName: true } },
          items: { include: { feeHead: true }, orderBy: [{ semester: 'asc' }] }
        }
      });
    });

    return c.json({ success: true, data: template }, 201);
  } catch (error: any) {
    if (error.code === 'P2002') {
      return c.json({ success: false, error: 'A fee package for this program and year already exists.' }, 400);
    }
    return c.json({ success: false, error: 'Failed to create fee package.' }, 500);
  }
});

// ---- PUT /admin/fee-templates/:id ----
adminFeeTemplates.put('/:id', requirePermission('fees:write'), async (c) => {
  const id = c.req.param('id')!;
  const body = await c.req.json();
  const result = templateSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { items, ...templateData } = result.data;
  const totalAmount = items.reduce((sum, item) => sum + item.amount, 0);

  try {
    const template = await db.$transaction(async (tx) => {
      await tx.feeTemplateItem.deleteMany({ where: { templateId: id } });

      await tx.feeTemplate.update({
        where: { id },
        data: { ...templateData, totalAmount }
      });

      await tx.feeTemplateItem.createMany({
        data: items.map(item => ({
          templateId: id,
          feeHeadId: item.feeHeadId,
          amount: item.amount,
          semester: item.semester,
        }))
      });

      return tx.feeTemplate.findUnique({
        where: { id },
        include: {
          program: { select: { shortName: true } },
          items: { include: { feeHead: true }, orderBy: [{ semester: 'asc' }] }
        }
      });
    });

    return c.json({ success: true, data: template });
  } catch (error: any) {
    if (error.code === 'P2002') {
      return c.json({ success: false, error: 'A fee package for this program and year already exists.' }, 400);
    }
    return c.json({ success: false, error: 'Failed to update fee package.' }, 500);
  }
});


// ---- DELETE /admin/fee-templates/:id ----
adminFeeTemplates.delete('/:id', requirePermission('fees:write'), async (c) => {
  try {
    await db.feeTemplate.delete({ where: { id: c.req.param('id') } });
    return c.json({ success: true });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to delete fee package.' }, 400);
  }
});

export default adminFeeTemplates;
