import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminFinance = new Hono();
adminFinance.use('*', requireAuth, requirePermission('fees:read'));

// ============================================================
// FEE STRUCTURES
// ============================================================

// ---- GET /admin/finance/structures ----
adminFinance.get('/structures', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const programId = c.req.query('programId');

  const where: any = {};
  if (programId) where.programId = programId;

  const [data, total] = await Promise.all([
    db.feeStructure.findMany({
      where,
      orderBy: [{ year: 'desc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
      include: {
        program: { select: { name: true, shortName: true } },
        _count: { select: { ledgers: true } },
      },
    }),
    db.feeStructure.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ---- GET /admin/finance/structures/:id ----
adminFinance.get('/structures/:id', async (c) => {
  const structure = await db.feeStructure.findUnique({
    where: { id: c.req.param('id') },
    include: {
      program: true,
      _count: { select: { ledgers: true } },
    },
  });

  if (!structure) return c.json({ success: false, error: 'Fee structure not found' }, 404);
  return c.json({ success: true, data: structure });
});

// ---- POST /admin/finance/structures ----
const createFeeStructureSchema = z.object({
  programId: z.string().min(1),
  year: z.number().int().min(2000),
  components: z.array(z.object({
    label: z.string().min(1),
    amount: z.number().min(0),
  })).min(1),
  totalAmount: z.number().min(0),
});

adminFinance.post('/structures', requirePermission('fees:write'), async (c) => {
  const body = await c.req.json();
  const result = createFeeStructureSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const structure = await db.feeStructure.create({
    data: {
      programId: result.data.programId,
      year: result.data.year,
      components: result.data.components as any,
      totalAmount: result.data.totalAmount,
    },
    include: { program: { select: { name: true, shortName: true } } },
  });

  return c.json({ success: true, data: structure }, 201);
});

// ---- PATCH /admin/finance/structures/:id ----
const updateFeeStructureSchema = z.object({
  year: z.number().int().min(2000).optional(),
  components: z.array(z.object({
    label: z.string().min(1),
    amount: z.number().min(0),
  })).optional(),
  totalAmount: z.number().min(0).optional(),
});

adminFinance.patch('/structures/:id', requirePermission('fees:write'), async (c) => {
  const body = await c.req.json();
  const result = updateFeeStructureSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { components, ...rest } = result.data;
  const structure = await db.feeStructure.update({
    where: { id: c.req.param('id') },
    data: {
      ...rest,
      ...(components !== undefined && { components: components as any }),
    },
    include: { program: { select: { name: true, shortName: true } } },
  });

  return c.json({ success: true, data: structure });
});

// ---- DELETE /admin/finance/structures/:id ----
adminFinance.delete('/structures/:id', requirePermission('fees:write'), async (c) => {
  await db.feeStructure.delete({ where: { id: c.req.param('id') } });
  return c.json({ success: true });
});

// ============================================================
// FEE LEDGERS
// ============================================================

// ---- GET /admin/finance/ledgers ----
adminFinance.get('/ledgers', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const status = c.req.query('status');
  const studentId = c.req.query('studentId');

  const where: any = {};
  if (status) where.status = status;
  if (studentId) where.studentId = studentId;

  const [data, total] = await Promise.all([
    db.feeLedger.findMany({
      where,
      orderBy: { dueDate: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        student: {
          include: {
            profile: { select: { fullName: true } },
            batch: { select: { name: true } },
          },
        },
        feeStructure: {
          include: { program: { select: { name: true, shortName: true } } },
        },
      },
    }),
    db.feeLedger.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ---- GET /admin/finance/ledgers/:id ----
adminFinance.get('/ledgers/:id', async (c) => {
  const ledger = await db.feeLedger.findUnique({
    where: { id: c.req.param('id') },
    include: {
      student: {
        include: { profile: { select: { fullName: true } } },
      },
      feeStructure: {
        include: { program: { select: { name: true, shortName: true } } },
      },
      payments: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!ledger) return c.json({ success: false, error: 'Ledger not found' }, 404);
  return c.json({ success: true, data: ledger });
});

// ---- PATCH /admin/finance/ledgers/:id ----
const updateLedgerSchema = z.object({
  amountPaid: z.number().min(0).optional(),
  status: z.enum(['PENDING', 'PARTIAL', 'PAID', 'OVERDUE']).optional(),
  dueDate: z.string().optional(),
});

adminFinance.patch('/ledgers/:id', requirePermission('fees:write'), async (c) => {
  const body = await c.req.json();
  const result = updateLedgerSchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const { dueDate, ...rest } = result.data;
  const ledger = await db.feeLedger.update({
    where: { id: c.req.param('id') },
    data: {
      ...rest,
      ...(dueDate && { dueDate: new Date(dueDate) }),
    },
    include: {
      student: { include: { profile: { select: { fullName: true } } } },
    },
  });

  return c.json({ success: true, data: ledger });
});

// ---- GET /admin/finance/overview ----
adminFinance.get('/overview', async (c) => {
  const [totalDue, totalPaid, pendingCount, overdueCount, paidCount, partialCount] = await Promise.all([
    db.feeLedger.aggregate({ _sum: { amountDue: true } }),
    db.feeLedger.aggregate({ _sum: { amountPaid: true } }),
    db.feeLedger.count({ where: { status: 'PENDING' } }),
    db.feeLedger.count({ where: { status: 'OVERDUE' } }),
    db.feeLedger.count({ where: { status: 'PAID' } }),
    db.feeLedger.count({ where: { status: 'PARTIAL' } }),
  ]);

  return c.json({
    success: true,
    data: {
      totalDue: totalDue._sum.amountDue ?? 0,
      totalCollected: totalPaid._sum.amountPaid ?? 0,
      outstanding: (totalDue._sum.amountDue ?? 0) - (totalPaid._sum.amountPaid ?? 0),
      counts: {
        pending: pendingCount,
        overdue: overdueCount,
        paid: paidCount,
        partial: partialCount,
      },
    },
  });
});

export default adminFinance;
