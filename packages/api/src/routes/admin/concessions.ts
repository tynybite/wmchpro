import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const app = new Hono();

app.use('*', requireAuth);
app.use('*', requirePermission('fees:write'));

// ── List all concession definitions ──────────────────────────────────────────
app.get('/', async (c) => {
  const concessions = await (db as any).concession.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { assignments: true } } },
  });
  return c.json({ success: true, data: concessions });
});

// ── Create concession definition ──────────────────────────────────────────────
const createSchema = z.object({
  name: z.string().min(2),
  type: z.enum(['PERCENTAGE', 'FIXED']),
  value: z.number().positive(),
  isActive: z.boolean().optional().default(true),
});

app.post('/', zValidator('json', createSchema), async (c) => {
  const body = c.req.valid('json');
  try {
    const concession = await (db as any).concession.create({ data: body });
    return c.json({ success: true, data: concession }, 201);
  } catch (e: any) {
    if (e?.code === 'P2002') return c.json({ success: false, error: 'A concession with this name already exists.' }, 409);
    throw e;
  }
});

// ── Update concession definition ──────────────────────────────────────────────
const updateSchema = z.object({
  name: z.string().min(2).optional(),
  type: z.enum(['PERCENTAGE', 'FIXED']).optional(),
  value: z.number().positive().optional(),
  isActive: z.boolean().optional(),
});

app.patch('/:id', zValidator('json', updateSchema), async (c) => {
  const id = c.req.param('id');
  const body = c.req.valid('json');
  try {
    const concession = await (db as any).concession.update({ where: { id }, data: body });
    return c.json({ success: true, data: concession });
  } catch {
    return c.json({ success: false, error: 'Concession not found.' }, 404);
  }
});

// ── Get concessions assigned to a student ────────────────────────────────────
app.get('/student/:studentId', async (c) => {
  const studentId = c.req.param('studentId');
  const concessions = await (db as any).studentConcession.findMany({
    where: { studentId },
    include: {
      concession: true,
      account: { select: { academicYear: true, semester: true, totalAmount: true, dueAmount: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  return c.json({ success: true, data: concessions });
});

// ── Assign concession to a student account ────────────────────────────────────
const assignSchema = z.object({
  studentId: z.string(),
  accountId: z.string(),
  concessionId: z.string(),
  remarks: z.string().optional(),
});

app.post('/assign', zValidator('json', assignSchema), async (c) => {
  const { studentId, accountId, concessionId, remarks } = c.req.valid('json');

  const [concession, account] = await Promise.all([
    (db as any).concession.findUnique({ where: { id: concessionId } }),
    db.studentFeeAccount.findUnique({ where: { id: accountId } }),
  ]);

  if (!concession) return c.json({ success: false, error: 'Concession not found.' }, 404);
  if (!account) return c.json({ success: false, error: 'Fee account not found.' }, 404);
  if (account.studentId !== studentId) return c.json({ success: false, error: 'Account does not belong to this student.' }, 400);

  // Calculate applied amount
  const appliedAmount = concession.type === 'PERCENTAGE'
    ? Math.round((account.totalAmount * concession.value) / 100 * 100) / 100
    : concession.value;

  if (appliedAmount <= 0) return c.json({ success: false, error: 'Concession value must be positive.' }, 400);
  if (appliedAmount > account.dueAmount + 0.01) return c.json({ success: false, error: 'Concession amount exceeds remaining due amount.' }, 400);

  try {
    const result = await db.$transaction(async (tx) => {
      const sc = await (tx as any).studentConcession.create({
        data: { studentId, accountId, concessionId, appliedAmount, remarks: remarks || null },
        include: { concession: true },
      });

      await (tx as any).studentFeeAccount.update({
        where: { id: accountId },
        data: {
          concessionAmount: { increment: appliedAmount },
          dueAmount: { decrement: appliedAmount },
        },
      });

      return sc;
    });

    return c.json({ success: true, data: result }, 201);
  } catch (e: any) {
    if (e?.code === 'P2002') return c.json({ success: false, error: 'This concession has already been applied to this student for this account.' }, 409);
    throw e;
  }
});

// ── Revoke a student concession ──────────────────────────────────────────────
app.delete('/student-concession/:id', async (c) => {
  const id = c.req.param('id');
  const sc = await (db as any).studentConcession.findUnique({ where: { id } });
  if (!sc) return c.json({ success: false, error: 'Not found.' }, 404);

  await db.$transaction(async (tx) => {
    await (tx as any).studentConcession.delete({ where: { id } });
    await (tx as any).studentFeeAccount.update({
      where: { id: sc.accountId },
      data: {
        concessionAmount: { decrement: sc.appliedAmount },
        dueAmount: { increment: sc.appliedAmount },
      },
    });
  });

  return c.json({ success: true, message: 'Concession revoked.' });
});
// ── Batch-level concession: apply concession to all students in a batch ────────
const batchAssignSchema = z.object({
  batchId: z.string(),
  concessionId: z.string(),
  remarks: z.string().optional(),
});

app.post('/batch', zValidator('json', batchAssignSchema), async (c) => {
  const { batchId, concessionId, remarks } = c.req.valid('json');

  const concession = await (db as any).concession.findUnique({ where: { id: concessionId } });
  if (!concession) return c.json({ success: false, error: 'Concession not found.' }, 404);

  // Find all students in the batch
  const students = await db.student.findMany({
    where: { batchId, status: 'ACTIVE' },
    select: { id: true },
  });

  if (students.length === 0) {
    return c.json({ success: false, error: 'No active students found in this batch.' }, 404);
  }

  // Find all active fee accounts for these students
  const accounts = await db.studentFeeAccount.findMany({
    where: {
      studentId: { in: students.map(s => s.id) },
      status: 'ACTIVE',
    },
  });

  if (accounts.length === 0) {
    return c.json({ success: false, error: 'No active fee accounts found for students in this batch.' }, 404);
  }

  let applied = 0;
  let skipped = 0;

  await db.$transaction(async (tx) => {
    for (const account of accounts) {
      // Calculate applied amount
      const appliedAmount = concession.type === 'PERCENTAGE'
        ? Math.round((account.totalAmount * concession.value) / 100 * 100) / 100
        : concession.value;

      if (appliedAmount <= 0 || appliedAmount > account.dueAmount + 0.01) {
        skipped++;
        continue;
      }

      // Check if already applied
      const existing = await (tx as any).studentConcession.findFirst({
        where: { studentId: account.studentId, accountId: account.id, concessionId },
      });
      if (existing) { skipped++; continue; }

      await (tx as any).studentConcession.create({
        data: {
          studentId: account.studentId,
          accountId: account.id,
          concessionId,
          appliedAmount,
          remarks: remarks || null,
        },
      });

      await (tx as any).studentFeeAccount.update({
        where: { id: account.id },
        data: {
          concessionAmount: { increment: appliedAmount },
          dueAmount: { decrement: appliedAmount },
        },
      });

      applied++;
    }
  });

  return c.json({
    success: true,
    data: { applied, skipped, totalAccounts: accounts.length },
    message: `Concession applied to ${applied} account(s), ${skipped} skipped.`,
  });
});

export const adminConcessionsRoutes = app;
