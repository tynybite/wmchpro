import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminFeeHeads = new Hono();
adminFeeHeads.use('*', requireAuth, requirePermission('fees:read'));

// ---- GET /admin/fee-heads ----
adminFeeHeads.get('/', async (c) => {
  const heads = await db.feeHead.findMany({
    orderBy: { createdAt: 'asc' },
  });
  return c.json({ success: true, data: heads });
});

// ---- POST /admin/fee-heads ----
const createHeadSchema = z.object({
  name: z.string().min(1, 'Name is required'),
  category: z.enum(['ACADEMIC', 'HOSTEL', 'EXAM', 'OTHER']),
  isRefundable: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

adminFeeHeads.post('/', requirePermission('fees:write'), async (c) => {
  const body = await c.req.json();
  const result = createHeadSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const existing = await db.feeHead.findUnique({ where: { name: result.data.name } });
  if (existing) return c.json({ success: false, error: 'Fee component with this name already exists' }, 400);

  const head = await db.feeHead.create({ data: result.data });
  return c.json({ success: true, data: head }, 201);
});

// ---- PATCH /admin/fee-heads/:id ----
const updateHeadSchema = z.object({
  name: z.string().min(1).optional(),
  category: z.enum(['ACADEMIC', 'HOSTEL', 'EXAM', 'OTHER']).optional(),
  isRefundable: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

adminFeeHeads.patch('/:id', requirePermission('fees:write'), async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const result = updateHeadSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  if (result.data.name) {
    const existing = await db.feeHead.findUnique({ where: { name: result.data.name } });
    if (existing && existing.id !== id) {
      return c.json({ success: false, error: 'Fee component with this name already exists' }, 400);
    }
  }

  try {
    const head = await db.feeHead.update({ where: { id }, data: result.data });
    return c.json({ success: true, data: head });
  } catch (error) {
    return c.json({ success: false, error: 'Fee component not found' }, 404);
  }
});

// ---- DELETE /admin/fee-heads/:id ----
adminFeeHeads.delete('/:id', requirePermission('fees:write'), async (c) => {
  try {
    await db.feeHead.delete({ where: { id: c.req.param('id') } });
    return c.json({ success: true });
  } catch (error: any) {
    // Prisma throws P2003 if there's a foreign key constraint failure (e.g. used in a template)
    if (error.code === 'P2003') {
      return c.json({ success: false, error: 'Cannot delete fee component as it is used in fee packages.' }, 400);
    }
    return c.json({ success: false, error: 'Failed to delete fee component' }, 400);
  }
});

export default adminFeeHeads;
