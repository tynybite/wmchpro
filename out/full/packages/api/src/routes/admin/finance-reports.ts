import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const app = new Hono();

app.use('*', requireAuth);
app.use('*', requirePermission('fees:write'));

// ── Summary Stats ─────────────────────────────────────────────────────────────
app.get('/summary', async (c) => {
  const accounts = await db.studentFeeAccount.findMany({
    select: { totalAmount: true, dueAmount: true, concessionAmount: true, status: true } as any,
  });

  const totalAssigned = accounts.reduce((s: number, a: any) => s + a.totalAmount, 0);
  const totalDue = accounts.reduce((s: number, a: any) => s + a.dueAmount, 0);
  const totalConcessions = accounts.reduce((s: number, a: any) => s + (a.concessionAmount ?? 0), 0);
  const accountCount = accounts.length;
  const settledCount = accounts.filter((a: any) => a.status === 'SETTLED').length;
  const defaulterCount = accounts.filter((a: any) => a.dueAmount > 0 && a.status === 'ACTIVE').length;

  const paymentsRes = await db.payment.aggregate({
    where: { status: 'SUCCESS', studentFeeAccountId: { not: null } } as any,
    _sum: { amount: true },
  });
  const totalCollected = paymentsRes._sum?.amount ?? 0;

  return c.json({
    success: true,
    data: { totalAssigned, totalCollected, totalDue, totalConcessions, accountCount, settledCount, defaulterCount },
  });
});

// ── Batch-wise Report ──────────────────────────────────────────────────────────
app.get('/batch-wise', async (c) => {
  const accounts = await db.studentFeeAccount.findMany({
    select: {
      totalAmount: true, dueAmount: true, concessionAmount: true, status: true,
      student: { select: { batch: { select: { id: true, name: true } } } },
    } as any,
  });

  const batchMap: Record<string, any> = {};
  for (const acc of accounts as any[]) {
    const batchId = acc.student?.batch?.id ?? 'no-batch';
    const batchName = acc.student?.batch?.name ?? 'No Batch';
    if (!batchMap[batchId]) {
      batchMap[batchId] = { batchId, batchName, count: 0, totalAssigned: 0, totalDue: 0, totalConcession: 0, defaulters: 0 };
    }
    batchMap[batchId].count++;
    batchMap[batchId].totalAssigned += acc.totalAmount;
    batchMap[batchId].totalDue += acc.dueAmount;
    batchMap[batchId].totalConcession += acc.concessionAmount ?? 0;
    if (acc.dueAmount > 0 && acc.status === 'ACTIVE') batchMap[batchId].defaulters++;
  }

  return c.json({ success: true, data: Object.values(batchMap) });
});

// ── Head-wise Collection Report ───────────────────────────────────────────────
app.get('/head-wise', async (c) => {
  const items = await db.studentFeeAccountItem.findMany({
    include: { feeHead: { select: { id: true, name: true, category: true } } },
  });

  const headMap: Record<string, any> = {};
  for (const item of items) {
    const headId = item.feeHeadId;
    if (!headMap[headId]) {
      headMap[headId] = {
        headId,
        headName: (item.feeHead as any)?.name ?? '—',
        category: (item.feeHead as any)?.category ?? '—',
        totalBilled: 0,
      };
    }
    headMap[headId].totalBilled += item.amount;
  }

  return c.json({ success: true, data: Object.values(headMap).sort((a, b) => b.totalBilled - a.totalBilled) });
});

// ── Defaulters List ────────────────────────────────────────────────────────────
app.get('/defaulters', async (c) => {
  const query = c.req.query();
  const where: any = { dueAmount: { gt: 0 }, status: 'ACTIVE' };
  if (query.academicYear) where.academicYear = parseInt(query.academicYear);
  if (query.batchId) where.student = { batchId: query.batchId };

  const defaulters = await db.studentFeeAccount.findMany({
    where,
    include: {
      student: {
        select: {
          id: true,
          rollNumber: true,
          profile: { select: { fullName: true } },
          batch: { select: { name: true } },
        },
      },
      template: { select: { name: true } },
      installments: {
        where: { status: { in: ['PENDING', 'OVERDUE'] as any } },
        orderBy: { dueDate: 'asc' },
        take: 1,
      },
    },
    orderBy: { dueAmount: 'desc' },
  });

  return c.json({ success: true, data: defaulters });
});

// ── Send Fee Reminder Emails ──────────────────────────────────────────────────
const reminderSchema = z.object({
  accountIds: z.array(z.string()).min(1),
});

app.post('/reminders', zValidator('json', reminderSchema), async (c) => {
  const { accountIds } = c.req.valid('json');

  const accounts = await db.studentFeeAccount.findMany({
    where: { id: { in: accountIds } },
    include: {
      student: {
        select: { profile: { select: { fullName: true } }, batch: { select: { name: true } } },
      },
      installments: {
        where: { status: { in: ['PENDING', 'OVERDUE'] as any } },
        orderBy: { dueDate: 'asc' },
        take: 1,
      },
    },
  });

  // Import lazily to avoid circular dep
  const { sendEmail, feeReminderEmail } = await import('../../services/email');

  let sent = 0;
  const failed: string[] = [];

  for (const acc of accounts) {
    const profile = (acc.student as any)?.profile;
    const name = profile?.fullName ?? 'Student';
    // Profile doesn't always have email — skip silently if no email
    const email: string | undefined = (profile as any)?.email;
    if (!email) { failed.push(acc.id); continue; }

    const nextInstallment = (acc.installments as any[])?.[0];
    const dueDate = nextInstallment?.dueDate ? new Date(nextInstallment.dueDate).toLocaleDateString('en-IN') : 'as soon as possible';
    const { subject, html } = feeReminderEmail(name, acc.dueAmount, dueDate, 'https://wadeh.in/login');
    const result = await sendEmail({ to: email, subject, html });
    result.success ? sent++ : failed.push(acc.id);
  }

  return c.json({ success: true, data: { sent, failed: failed.length, failedIds: failed } });
});

export const adminFinanceReportsRoutes = app;
