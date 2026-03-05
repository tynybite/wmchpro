import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { Prisma } from '../../lib/generated-prisma/index.js';
import { sendEmail, feePaymentReceiptEmail } from '../../services/email';

const app = new Hono();

// Auth for all routes except receipts (opened in new tab without auth header)
app.use('*', async (c, next) => {
  if (c.req.path.includes('/receipt/')) return next();
  return requireAuth(c, next);
});
app.use('*', async (c, next) => {
  if (c.req.path.includes('/receipt/')) return next();
  return requirePermission('fees:write')(c, next);
});

// ── HELPERS ─────────────────────────────────────────────────────────────────────

/** Build a CSV string from headers + rows */
function toCsv(headers: string[], rows: string[][]): string {
  const escape = (v: string) => {
    const s = String(v ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const lines = [headers.map(escape).join(',')];
  for (const row of rows) {
    lines.push(row.map(escape).join(','));
  }
  return lines.join('\n');
}

/** Assign a fee template to a single student — reusable across single + bulk assign */
async function assignTemplateToStudent(
  tx: any,
  studentId: string,
  template: any
): Promise<{ created: number; skipped: number }> {
  const semesterMap = new Map<number, Array<{ feeHeadId: string; amount: number }>>();
  for (const item of template.items) {
    if (!semesterMap.has(item.semester)) semesterMap.set(item.semester, []);
    semesterMap.get(item.semester)!.push({ feeHeadId: item.feeHeadId, amount: item.amount });
  }

  const currentYear = new Date().getFullYear();
  const installmentCount = template.installmentCount || 6;
  let created = 0;
  let skipped = 0;

  for (const [semester, semItems] of semesterMap) {
    const semTotal = semItems.reduce((sum, item) => sum + item.amount, 0);

    const existing = await tx.studentFeeAccount.findUnique({
      where: {
        studentId_templateId_semester: { studentId, templateId: template.id, semester }
      }
    });
    if (existing) { skipped++; continue; }

    const feeAccount = await tx.studentFeeAccount.create({
      data: {
        studentId,
        templateId: template.id,
        academicYear: currentYear,
        semester,
        totalAmount: semTotal,
        dueAmount: semTotal,
        status: 'ACTIVE',
      },
    });

    if (semItems.length > 0) {
      await tx.studentFeeAccountItem.createMany({
        data: semItems.map(item => ({
          accountId: feeAccount.id,
          feeHeadId: item.feeHeadId,
          amount: item.amount,
        })),
      });
    }

    const installmentAmount = Math.round((semTotal / installmentCount) * 100) / 100;
    const semStartMonth = 7 + ((semester - 1) * 6) % 12;
    const semStartYear = currentYear + Math.floor((7 + (semester - 1) * 6) / 12);
    const startDate = new Date(semStartYear, semStartMonth % 12, 1);

    await tx.installment.createMany({
      data: Array.from({ length: installmentCount }, (_, i) => {
        const dueDate = new Date(startDate);
        dueDate.setMonth(dueDate.getMonth() + i);
        return {
          accountId: feeAccount.id,
          name: `Sem ${semester} - Installment ${i + 1}`,
          dueDate,
          amount: i === installmentCount - 1
            ? semTotal - installmentAmount * (installmentCount - 1)
            : installmentAmount,
          paidAmount: 0,
          status: 'PENDING' as const,
        };
      }),
    });

    created++;
  }

  return { created, skipped };
}

/** Record a payment inside a transaction — reusable across single + bulk */
async function recordPaymentInTx(
  tx: any,
  account: any,
  body: {
    installmentId?: string;
    amount: number;
    paymentMode: string;
    offlineRef?: string;
    paymentDate?: string;
  },
  adminId?: string
): Promise<{ payment: any; receiptNumber: string }> {
  const year = new Date().getFullYear();
  const prefix = `WMCH-${year}-`;
  const lastReceipt = await tx.payment.findFirst({
    where: { receiptNumber: { startsWith: prefix } },
    orderBy: { receiptNumber: 'desc' },
  });
  let nextSeq = 1;
  if (lastReceipt?.receiptNumber) {
    const parts = lastReceipt.receiptNumber.split('-');
    nextSeq = parseInt(parts[parts.length - 1]) + 1;
  }
  const receiptNumber = `${prefix}${String(nextSeq).padStart(5, '0')}`;

  const payment = await tx.payment.create({
    data: {
      studentId: account.studentId,
      studentFeeAccountId: account.id,
      installmentId: body.installmentId || null,
      razorpayOrderId: '',
      amount: body.amount,
      status: 'SUCCESS',
      paymentMode: body.paymentMode as any,
      receiptNumber,
      offlineRef: body.offlineRef || null,
      recordedBy: adminId || null,
      createdAt: body.paymentDate ? new Date(body.paymentDate) : new Date(),
    } as any,
  });

  const newDue = Math.max(0, account.dueAmount - body.amount);
  await tx.studentFeeAccount.update({
    where: { id: account.id },
    data: {
      dueAmount: newDue,
      status: newDue <= 0 ? 'SETTLED' : 'ACTIVE',
    } as any,
  });

  if (body.installmentId) {
    const inst = await tx.installment.findUnique({ where: { id: body.installmentId } });
    if (inst) {
      const newPaid = (inst.paidAmount || 0) + body.amount;
      const newStatus = newPaid >= inst.amount ? 'PAID' : 'PARTIAL';
      await tx.installment.update({
        where: { id: body.installmentId },
        data: { paidAmount: newPaid, status: newStatus as any },
      });
    }
  }

  return { payment, receiptNumber };
}

// ── GET / — STUDENT-LEVEL aggregated list ───────────────────────────────────────
app.get('/', async (c) => {
  const query = c.req.query();
  const search = query.search?.trim();

  const accountWhere: any = {};
  if (query.batchId) {
    accountWhere.student = { batchId: query.batchId };
  }

  const allAccounts = await db.studentFeeAccount.findMany({
    where: { ...accountWhere, status: { not: 'CANCELLED' } },
    select: {
      studentId: true,
      totalAmount: true,
      dueAmount: true,
      concessionAmount: true,
      status: true,
      template: { select: { name: true } },
      student: {
        select: {
          id: true,
          rollNumber: true,
          enrollmentNumber: true,
          profile: { select: { fullName: true } },
          batch: { select: { id: true, name: true } },
        },
      },
      installments: {
        where: { status: { in: ['PENDING', 'PARTIAL'] } },
        orderBy: { dueDate: 'asc' },
        take: 1,
        select: { dueDate: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const studentMap = new Map<string, {
    student: any;
    templateName: string;
    totalAssigned: number;
    totalDue: number;
    totalConcession: number;
    accountCount: number;
    allSettled: boolean;
    hasOverdue: boolean;
  }>();

  const now = new Date();
  for (const acc of allAccounts) {
    const sid = acc.studentId;
    const existing = studentMap.get(sid);
    const nextDue = acc.installments[0]?.dueDate;
    const isOverdue = nextDue ? new Date(nextDue) < now : false;

    if (existing) {
      existing.totalAssigned += acc.totalAmount;
      existing.totalDue += acc.dueAmount;
      existing.totalConcession += acc.concessionAmount;
      existing.accountCount += 1;
      if (acc.status !== 'SETTLED') existing.allSettled = false;
      if (isOverdue) existing.hasOverdue = true;
    } else {
      studentMap.set(sid, {
        student: acc.student,
        templateName: acc.template?.name || '—',
        totalAssigned: acc.totalAmount,
        totalDue: acc.dueAmount,
        totalConcession: acc.concessionAmount,
        accountCount: 1,
        allSettled: acc.status === 'SETTLED',
        hasOverdue: isOverdue,
      });
    }
  }

  let rows = Array.from(studentMap.values()).map(r => ({
    studentId: r.student.id,
    studentName: r.student.profile?.fullName || '—',
    rollNumber: r.student.rollNumber || '',
    enrollmentNumber: r.student.enrollmentNumber || '',
    batchName: r.student.batch?.name || '—',
    batchId: r.student.batch?.id || null,
    templateName: r.templateName,
    totalAssigned: r.totalAssigned,
    totalPaid: r.totalAssigned - r.totalDue - r.totalConcession,
    totalDue: r.totalDue,
    totalConcession: r.totalConcession,
    accountCount: r.accountCount,
    status: r.allSettled ? 'SETTLED' : r.hasOverdue ? 'OVERDUE' : 'ACTIVE',
  }));

  if (search) {
    const q = search.toLowerCase();
    rows = rows.filter(r =>
      r.studentName.toLowerCase().includes(q) ||
      r.rollNumber.toLowerCase().includes(q) ||
      r.enrollmentNumber.toLowerCase().includes(q)
    );
  }

  const statusOrder: Record<string, number> = { OVERDUE: 0, ACTIVE: 1, SETTLED: 2 };
  rows.sort((a, b) => (statusOrder[a.status] ?? 9) - (statusOrder[b.status] ?? 9));

  const page = parseInt(query.page || '1');
  const limit = parseInt(query.limit || '50');
  const total = rows.length;
  const paginated = rows.slice((page - 1) * limit, page * limit);

  return c.json({
    success: true,
    data: paginated,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ── CSV EXPORTS (must be before /:studentId) ────────────────────────────────────

// GET /export/accounts
app.get('/export/accounts', async (c) => {
  const query = c.req.query();
  const where: any = { status: { not: 'CANCELLED' } };
  if (query.batchId) where.student = { batchId: query.batchId };
  if (query.status) where.status = query.status;

  const accounts = await db.studentFeeAccount.findMany({
    where,
    include: {
      student: {
        select: {
          rollNumber: true,
          enrollmentNumber: true,
          profile: { select: { fullName: true } },
          batch: { select: { name: true } },
        },
      },
      template: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const headers = ['Name', 'Roll No', 'Enrollment', 'Batch', 'Template', 'Semester', 'Total', 'Paid', 'Due', 'Concessions', 'Status'];
  const rows = accounts.map(a => [
    a.student.profile?.fullName || '—',
    a.student.rollNumber || '',
    a.student.enrollmentNumber || '',
    a.student.batch?.name || '—',
    a.template?.name || '—',
    a.semester ? String(a.semester) : 'Annual',
    String(a.totalAmount),
    String(a.totalAmount - a.dueAmount - a.concessionAmount),
    String(a.dueAmount),
    String(a.concessionAmount),
    a.status,
  ]);

  const csv = toCsv(headers, rows);
  c.header('Content-Type', 'text/csv');
  c.header('Content-Disposition', 'attachment; filename="fee-accounts.csv"');
  return c.body(csv);
});

// GET /export/payments
app.get('/export/payments', async (c) => {
  const query = c.req.query();
  const where: any = { status: 'SUCCESS' };
  if (query.batchId) {
    where.student = { batchId: query.batchId };
  }
  if (query.startDate || query.endDate) {
    where.createdAt = {};
    if (query.startDate) where.createdAt.gte = new Date(query.startDate);
    if (query.endDate) where.createdAt.lte = new Date(query.endDate + 'T23:59:59Z');
  }

  const payments = await (db as any).payment.findMany({
    where,
    include: {
      student: {
        select: {
          rollNumber: true,
          profile: { select: { fullName: true } },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  const fmtDate = (d: any) => new Date(d).toLocaleDateString('en-IN', { year: 'numeric', month: '2-digit', day: '2-digit' });
  const headers = ['Receipt No', 'Name', 'Roll No', 'Amount', 'Mode', 'Reference', 'Date'];
  const rows = payments.map((p: any) => [
    p.receiptNumber || '',
    p.student?.profile?.fullName || '—',
    p.student?.rollNumber || '',
    String(p.amount),
    p.paymentMode || p.paymentMethod || '',
    p.offlineRef || p.razorpayPaymentId || '',
    fmtDate(p.createdAt),
  ]);

  const csv = toCsv(headers, rows);
  c.header('Content-Type', 'text/csv');
  c.header('Content-Disposition', 'attachment; filename="fee-payments.csv"');
  return c.body(csv);
});

// GET /export/outstanding
app.get('/export/outstanding', async (c) => {
  const query = c.req.query();
  const where: any = { status: 'ACTIVE', dueAmount: { gt: 0 } };
  if (query.batchId) where.student = { batchId: query.batchId };

  const accounts = await db.studentFeeAccount.findMany({
    where,
    include: {
      student: {
        select: {
          rollNumber: true,
          enrollmentNumber: true,
          profile: { select: { fullName: true } },
          batch: { select: { name: true } },
        },
      },
      template: { select: { name: true } },
      installments: {
        where: { status: { in: ['PENDING', 'PARTIAL'] } },
        orderBy: { dueDate: 'asc' },
        take: 1,
        select: { dueDate: true },
      },
    },
    orderBy: { dueAmount: 'desc' },
  });

  const fmtDate = (d: any) => d ? new Date(d).toLocaleDateString('en-IN', { year: 'numeric', month: '2-digit', day: '2-digit' }) : '';
  const headers = ['Name', 'Roll No', 'Batch', 'Template', 'Total', 'Paid', 'Due', 'Next Due Date'];
  const rows = accounts.map(a => [
    a.student.profile?.fullName || '—',
    a.student.rollNumber || '',
    a.student.batch?.name || '—',
    a.template?.name || '—',
    String(a.totalAmount),
    String(a.totalAmount - a.dueAmount - a.concessionAmount),
    String(a.dueAmount),
    fmtDate(a.installments[0]?.dueDate),
  ]);

  const csv = toCsv(headers, rows);
  c.header('Content-Type', 'text/csv');
  c.header('Content-Disposition', 'attachment; filename="fee-outstanding.csv"');
  return c.body(csv);
});

// ── GET /:studentId — single student's fee detail ───────────────────────────────
app.get('/:studentId', async (c) => {
  const studentId = c.req.param('studentId');

  const student = await db.student.findUnique({
    where: { id: studentId },
    select: {
      id: true,
      rollNumber: true,
      enrollmentNumber: true,
      profile: { select: { fullName: true, phone: true, avatarUrl: true } },
      batch: { select: { id: true, name: true } },
    },
  });
  if (!student) return c.json({ success: false, error: 'Student not found' }, 404);

  const accounts = await db.studentFeeAccount.findMany({
    where: { studentId },
    include: {
      template: { select: { name: true } },
      items: {
        include: { feeHead: { select: { name: true, category: true } } },
      },
      installments: { orderBy: { dueDate: 'asc' } },
      payments: {
        where: { status: 'SUCCESS' },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          amount: true,
          paymentMode: true,
          paymentMethod: true,
          receiptNumber: true,
          offlineRef: true,
          razorpayPaymentId: true,
          createdAt: true,
        },
      },
      concessions: {
        include: { concession: { select: { name: true, type: true, value: true } } },
      },
    },
    orderBy: { semester: 'asc' },
  });

  const totals = accounts.reduce((t, a) => ({
    totalAssigned: t.totalAssigned + a.totalAmount,
    totalDue: t.totalDue + a.dueAmount,
    totalConcession: t.totalConcession + a.concessionAmount,
  }), { totalAssigned: 0, totalDue: 0, totalConcession: 0 });

  const totalPaid = totals.totalAssigned - totals.totalDue - totals.totalConcession;

  return c.json({
    success: true,
    data: {
      student,
      accounts,
      totals: { ...totals, totalPaid },
    },
  });
});

// ── POST /assign — assign a fee template to a single student ────────────────────
const assignSchema = z.object({
  studentId: z.string().min(1),
  templateId: z.string().min(1),
});

app.post('/assign', zValidator('json', assignSchema), async (c) => {
  const { studentId, templateId } = c.req.valid('json');

  const student = await db.student.findUnique({ where: { id: studentId } });
  if (!student) return c.json({ success: false, error: 'Student not found' }, 404);

  const template = await db.feeTemplate.findUnique({
    where: { id: templateId },
    include: { items: true },
  });
  if (!template) return c.json({ success: false, error: 'Fee template not found' }, 404);

  const result = await db.$transaction(async (tx) => {
    return assignTemplateToStudent(tx, studentId, template);
  });

  const semesterCount = new Set(template.items.map(i => i.semester)).size;
  return c.json({
    success: true,
    data: { ...result, totalSemesters: semesterCount },
    message: `Assigned ${result.created} semester fee accounts (${result.skipped} already existed)`,
  });
});

// ── POST /bulk-assign — assign a fee template to an entire batch ────────────────
const bulkAssignSchema = z.object({
  batchId: z.string().min(1),
  templateId: z.string().min(1),
});

app.post('/bulk-assign', zValidator('json', bulkAssignSchema), async (c) => {
  const { batchId, templateId } = c.req.valid('json');

  const template = await db.feeTemplate.findUnique({
    where: { id: templateId },
    include: { items: true },
  });
  if (!template) return c.json({ success: false, error: 'Fee template not found' }, 404);

  const students = await db.student.findMany({
    where: { batchId, status: 'ACTIVE' },
    select: { id: true },
  });
  if (students.length === 0) {
    return c.json({ success: false, error: 'No active students found in this batch.' }, 404);
  }

  let totalAssigned = 0;
  let totalSkipped = 0;

  // Process in chunks of 20 to avoid transaction timeout
  const CHUNK_SIZE = 20;
  for (let i = 0; i < students.length; i += CHUNK_SIZE) {
    const chunk = students.slice(i, i + CHUNK_SIZE);
    await db.$transaction(async (tx) => {
      for (const student of chunk) {
        const { created, skipped } = await assignTemplateToStudent(tx, student.id, template);
        totalAssigned += created;
        totalSkipped += skipped;
      }
    });
  }

  return c.json({
    success: true,
    data: { assigned: totalAssigned, skipped: totalSkipped, totalStudents: students.length },
    message: `Assigned fee accounts for ${students.length} students (${totalAssigned} created, ${totalSkipped} already existed)`,
  });
});

// ── POST /:accountId/installments — create ad-hoc installment ───────────────────
const createInstallmentSchema = z.object({
  name: z.string().min(2),
  dueDate: z.string().datetime(),
  amount: z.number().positive(),
});

app.post('/:accountId/installments', zValidator('json', createInstallmentSchema), async (c) => {
  const accountId = c.req.param('accountId');
  const body = c.req.valid('json');

  const account = await db.studentFeeAccount.findUnique({ where: { id: accountId } });
  if (!account) return c.json({ error: 'Fee account not found' }, 404);

  const installment = await db.installment.create({
    data: {
      accountId,
      name: body.name,
      dueDate: new Date(body.dueDate),
      amount: body.amount,
      paidAmount: 0,
      status: 'PENDING',
    } as any,
  });

  return c.json({ message: 'Installment created successfully', installment }, 201);
});

// ── POST /record-payment — record a single offline payment ──────────────────────
const recordPaymentSchema = z.object({
  accountId: z.string(),
  installmentId: z.string().optional(),
  amount: z.number().positive(),
  paymentMode: z.enum(['CASH', 'CHEQUE', 'UPI', 'BANK_TRANSFER']),
  offlineRef: z.string().optional(),
  paymentDate: z.string().optional(),
});

app.post('/record-payment', zValidator('json', recordPaymentSchema), async (c) => {
  const body = c.req.valid('json');
  const user = (c as any).get?.('user') || {};
  const adminId: string | undefined = user?.userId;

  const account = await db.studentFeeAccount.findUnique({
    where: { id: body.accountId },
    include: { student: { include: { profile: { include: { user: { select: { email: true } } } } } }, template: { select: { name: true } } },
  });
  if (!account) return c.json({ success: false, error: 'Fee account not found.' }, 404);
  if (account.dueAmount <= 0) return c.json({ success: false, error: 'No outstanding dues on this account.' }, 400);
  if (body.amount > account.dueAmount + 0.01) return c.json({ success: false, error: `Amount exceeds due amount of ₹${account.dueAmount}.` }, 400);

  try {
    const result = await db.$transaction(async (tx) => {
      return recordPaymentInTx(tx, account, body, adminId);
    });

    // Send email notification (fire-and-forget)
    const stu = account.student as any;
    const studentEmail = stu?.profile?.user?.email;
    const studentName = stu?.profile?.fullName || 'Student';
    const templateName = (account as any).template?.name || '—';
    if (studentEmail) {
      const emailContent = feePaymentReceiptEmail(
        studentName,
        result.receiptNumber,
        body.amount,
        body.paymentMode,
        templateName,
        body.paymentDate ? new Date(body.paymentDate) : new Date(),
      );
      sendEmail({ to: studentEmail, ...emailContent }).catch(err =>
        console.error('[record-payment] Email send failed:', err)
      );
    }

    return c.json({ success: true, data: { ...result.payment, receiptNumber: result.receiptNumber } }, 201);
  } catch (e: any) {
    if (e?.code === 'P2002') return c.json({ success: false, error: 'Receipt number collision — please retry.' }, 409);
    throw e;
  }
});

// ── POST /bulk-record-payment — record payments for multiple accounts at once ───
const bulkRecordPaymentSchema = z.object({
  payments: z.array(z.object({
    accountId: z.string(),
    installmentId: z.string().optional(),
    amount: z.number().positive(),
    paymentMode: z.enum(['CASH', 'CHEQUE', 'UPI', 'BANK_TRANSFER']),
    offlineRef: z.string().optional(),
    paymentDate: z.string().optional(),
  })).min(1).max(100),
});

app.post('/bulk-record-payment', zValidator('json', bulkRecordPaymentSchema), async (c) => {
  const { payments } = c.req.valid('json');
  const user = (c as any).get?.('user') || {};
  const adminId: string | undefined = user?.userId;

  // Pre-fetch all accounts
  const accountIds = [...new Set(payments.map(p => p.accountId))];
  const accounts = await db.studentFeeAccount.findMany({
    where: { id: { in: accountIds } },
  });
  const accountMap = new Map(accounts.map(a => [a.id, a]));

  const recorded: string[] = [];
  const failed: Array<{ index: number; error: string }> = [];

  // Validate first
  for (let i = 0; i < payments.length; i++) {
    const p = payments[i];
    const account = accountMap.get(p.accountId);
    if (!account) {
      failed.push({ index: i, error: 'Fee account not found.' });
      continue;
    }
    if (account.dueAmount <= 0) {
      failed.push({ index: i, error: 'No outstanding dues.' });
      continue;
    }
    if (p.amount > account.dueAmount + 0.01) {
      failed.push({ index: i, error: `Amount exceeds due of ₹${account.dueAmount}.` });
    }
  }

  // If any validation failed, only process valid ones
  const validIndices = new Set(
    payments.map((_, i) => i).filter(i => !failed.some(f => f.index === i))
  );

  if (validIndices.size > 0) {
    try {
      await db.$transaction(async (tx) => {
        for (const i of validIndices) {
          const p = payments[i];
          // Re-fetch account inside tx for fresh dueAmount
          const account = await tx.studentFeeAccount.findUnique({ where: { id: p.accountId } });
          if (!account || account.dueAmount <= 0) {
            failed.push({ index: i, error: 'Account unavailable or no dues.' });
            continue;
          }
          const clampedAmount = Math.min(p.amount, account.dueAmount);
          const { receiptNumber } = await recordPaymentInTx(tx, account, { ...p, amount: clampedAmount }, adminId);
          recorded.push(receiptNumber);
        }
      });
    } catch (e: any) {
      return c.json({ success: false, error: 'Transaction failed: ' + (e?.message || 'Unknown error') }, 500);
    }
  }

  return c.json({
    success: true,
    data: { recorded: recorded.length, failed, receiptNumbers: recorded },
  });
});

// ── POST /import-payments — CSV import for bulk payments ────────────────────────
app.post('/import-payments', async (c) => {
  const user = (c as any).get?.('user') || {};
  const adminId: string | undefined = user?.userId;
  const preview = c.req.query('preview') === 'true';

  const body = await c.req.parseBody();
  const file = body['file'];
  if (!file || typeof file === 'string') {
    return c.json({ success: false, error: 'CSV file is required.' }, 400);
  }

  const csvText = await (file as File).text();
  const lines = csvText.trim().split('\n').map(l => l.trim()).filter(l => l.length > 0);
  if (lines.length < 2) {
    return c.json({ success: false, error: 'CSV must have a header row and at least one data row.' }, 400);
  }

  // Parse CSV rows
  const parseRow = (line: string): string[] => {
    const result: string[] = [];
    let current = '';
    let inQuotes = false;
    for (const char of line) {
      if (char === '"') { inQuotes = !inQuotes; continue; }
      if (char === ',' && !inQuotes) { result.push(current.trim()); current = ''; continue; }
      current += char;
    }
    result.push(current.trim());
    return result;
  };

  const headerRow = parseRow(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  // Expected: rollnumber, amount, paymentmode, reference, paymentdate
  const rollIdx = headerRow.findIndex(h => h.includes('roll'));
  const amountIdx = headerRow.findIndex(h => h.includes('amount'));
  const modeIdx = headerRow.findIndex(h => h.includes('mode'));
  const refIdx = headerRow.findIndex(h => h.includes('ref'));
  const dateIdx = headerRow.findIndex(h => h.includes('date'));

  if (rollIdx === -1 || amountIdx === -1) {
    return c.json({ success: false, error: 'CSV must have "Roll Number" and "Amount" columns.' }, 400);
  }

  // Parse data rows
  const VALID_MODES = ['CASH', 'CHEQUE', 'UPI', 'BANK_TRANSFER'];
  const parsedRows: Array<{
    row: number;
    rollNumber: string;
    amount: number;
    paymentMode: string;
    reference: string;
    paymentDate: string;
    error?: string;
  }> = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = parseRow(lines[i]);
    const rollNumber = cols[rollIdx] || '';
    const amount = parseFloat(cols[amountIdx] || '0');
    const paymentMode = (cols[modeIdx] || 'CASH').toUpperCase().replace(/\s+/g, '_');
    const reference = refIdx >= 0 ? (cols[refIdx] || '') : '';
    const paymentDate = dateIdx >= 0 ? (cols[dateIdx] || '') : '';

    let error: string | undefined;
    if (!rollNumber) error = 'Missing roll number';
    else if (isNaN(amount) || amount <= 0) error = 'Invalid amount';
    else if (!VALID_MODES.includes(paymentMode)) error = `Invalid mode "${paymentMode}"`;

    parsedRows.push({ row: i + 1, rollNumber, amount, paymentMode, reference, paymentDate, error });
  }

  // Look up students by roll number
  const rollNumbers = [...new Set(parsedRows.filter(r => !r.error).map(r => r.rollNumber))];
  const students = await db.student.findMany({
    where: { rollNumber: { in: rollNumbers } },
    select: { id: true, rollNumber: true },
  });
  const rollToStudentId = new Map(students.map(s => [s.rollNumber, s.id]));

  // Look up active accounts for matched students
  const studentIds = [...rollToStudentId.values()];
  const accounts = await db.studentFeeAccount.findMany({
    where: { studentId: { in: studentIds }, status: 'ACTIVE', dueAmount: { gt: 0 } },
    orderBy: { semester: 'asc' },
  });
  const studentAccountMap = new Map<string, typeof accounts[0]>();
  for (const acc of accounts) {
    // Use first active account for each student
    if (!studentAccountMap.has(acc.studentId)) {
      studentAccountMap.set(acc.studentId, acc);
    }
  }

  // Build preview with validation
  const previewRows = parsedRows.map(r => {
    if (r.error) return { ...r, status: 'error' as const };
    const studentId = rollToStudentId.get(r.rollNumber);
    if (!studentId) return { ...r, error: 'Student not found', status: 'error' as const };
    const account = studentAccountMap.get(studentId);
    if (!account) return { ...r, error: 'No active account with dues', status: 'error' as const };
    if (r.amount > account.dueAmount + 0.01) return { ...r, error: `Exceeds due ₹${account.dueAmount}`, status: 'error' as const };
    return { ...r, studentId, accountId: account.id, status: 'valid' as const };
  });

  if (preview) {
    return c.json({
      success: true,
      data: {
        rows: previewRows,
        summary: {
          total: previewRows.length,
          valid: previewRows.filter(r => r.status === 'valid').length,
          errors: previewRows.filter(r => r.status === 'error').length,
        },
      },
    });
  }

  // Execute: record payments for valid rows
  const validRows = previewRows.filter((r): r is typeof r & { studentId: string; accountId: string; status: 'valid' } => r.status === 'valid');
  if (validRows.length === 0) {
    return c.json({ success: false, error: 'No valid rows to import.', data: { rows: previewRows } }, 400);
  }

  const recorded: string[] = [];
  const importFailed: Array<{ row: number; error: string }> = [];

  try {
    await db.$transaction(async (tx) => {
      for (const row of validRows) {
        const account = await tx.studentFeeAccount.findUnique({ where: { id: row.accountId } });
        if (!account || account.dueAmount <= 0) {
          importFailed.push({ row: row.row, error: 'Account unavailable' });
          continue;
        }
        const clampedAmount = Math.min(row.amount, account.dueAmount);
        const { receiptNumber } = await recordPaymentInTx(tx, account, {
          amount: clampedAmount,
          paymentMode: row.paymentMode,
          offlineRef: row.reference || undefined,
          paymentDate: row.paymentDate ? new Date(row.paymentDate).toISOString() : undefined,
        }, adminId);
        recorded.push(receiptNumber);
      }
    });
  } catch (e: any) {
    return c.json({ success: false, error: 'Import transaction failed: ' + (e?.message || 'Unknown') }, 500);
  }

  return c.json({
    success: true,
    data: { recorded: recorded.length, failed: importFailed, receiptNumbers: recorded },
    message: `Imported ${recorded.length} payments (${importFailed.length} failed)`,
  });
});

// ── Receipt — beautiful printable receipt ──────────────────────────────────────
app.get('/receipt/:paymentId', async (c) => {
  const paymentId = c.req.param('paymentId');

  const payment = await (db as any).payment.findUnique({
    where: { id: paymentId },
    include: {
      student: {
        include: {
          profile: true,
          batch: { select: { name: true } },
        },
      },
      studentFeeAccount: {
        include: {
          template: { select: { name: true } },
          items: {
            include: { feeHead: { select: { name: true, category: true } } },
          },
        },
      },
      installment: { select: { name: true, dueDate: true, amount: true } },
    },
  });

  if (!payment) return c.json({ success: false, error: 'Payment not found' }, 404);

  const p = payment;
  const stu = p.student as any;
  const acc = p.studentFeeAccount as any;
  const inst = p.installment as any;
  const fmtAmt = (n: number) => `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
  const fmtDate = (d: any) => new Date(d).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
  const fmtTime = (d: any) => new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const receiptNo = p.receiptNumber ?? `WMCH-${p.id.slice(0, 8).toUpperCase()}`;
  const modeLabel: Record<string, string> = {
    CASH: 'Cash', UPI: 'UPI Transfer', CHEQUE: 'Cheque',
    BANK_TRANSFER: 'Bank Transfer', razorpay: 'Online (Razorpay)',
  };
  const paymentModeText = modeLabel[p.paymentMode ?? p.paymentMethod ?? 'ONLINE'] || (p.paymentMode ?? 'Online');

  // Build fee breakdown rows
  const feeItems = acc?.items || [];
  const feeBreakdownRows = feeItems.map((item: any) =>
    `<tr><td>${item.feeHead.name}</td><td class="cat">${item.feeHead.category}</td><td class="amt">${fmtAmt(item.amount)}</td></tr>`
  ).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Receipt ${receiptNo}</title>
<style>
  @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500&display=swap');

  :root {
    --college-1: #0c2e1f;
    --college-2: #1a5c3a;
    --accent: #d4af37;
    --bg: #fafaf8;
    --card: #ffffff;
    --text: #1a1a1a;
    --muted: #6b7280;
    --border: #e5e7eb;
    --success: #059669;
  }

  * { margin: 0; padding: 0; box-sizing: border-box; }

  body {
    font-family: 'DM Sans', system-ui, sans-serif;
    background: var(--bg);
    color: var(--text);
    padding: 32px 16px;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .receipt {
    max-width: 600px;
    margin: 0 auto;
    background: var(--card);
    border-radius: 16px;
    overflow: hidden;
    box-shadow: 0 8px 40px rgba(0,0,0,0.06), 0 1px 3px rgba(0,0,0,0.04);
    border: 1px solid var(--border);
  }

  /* Header */
  .header {
    background: linear-gradient(135deg, var(--college-1) 0%, var(--college-2) 100%);
    padding: 20px 28px 18px;
    text-align: center;
    position: relative;
    overflow: hidden;
  }
  .header::before {
    content: '';
    position: absolute;
    top: -50%;
    right: -20%;
    width: 200px;
    height: 200px;
    background: radial-gradient(circle, rgba(212,175,55,0.08) 0%, transparent 70%);
    border-radius: 50%;
  }
  .header::after {
    content: '';
    position: absolute;
    bottom: -40%;
    left: -15%;
    width: 180px;
    height: 180px;
    background: radial-gradient(circle, rgba(255,255,255,0.04) 0%, transparent 70%);
    border-radius: 50%;
  }
  .header h1 {
    font-family: 'DM Serif Display', serif;
    font-size: 18px;
    color: #ffffff;
    margin-bottom: 2px;
    letter-spacing: 0.5px;
    position: relative;
  }
  .header .subtitle {
    font-size: 10px;
    color: rgba(255,255,255,0.65);
    letter-spacing: 2px;
    text-transform: uppercase;
    margin-bottom: 10px;
    position: relative;
  }
  .confirmed-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    background: rgba(5,150,105,0.2);
    border: 1px solid rgba(5,150,105,0.4);
    color: #6ee7b7;
    font-size: 11px;
    font-weight: 600;
    padding: 4px 14px;
    border-radius: 100px;
    letter-spacing: 0.5px;
    position: relative;
  }

  .receipt-no {
    background: linear-gradient(to right, #f8f6f0, #fffdf5, #f8f6f0);
    border-bottom: 1px solid var(--border);
    padding: 10px 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .receipt-no .label {
    font-size: 9px;
    color: var(--muted);
    letter-spacing: 3px;
    text-transform: uppercase;
  }
  .receipt-no .number {
    font-family: 'JetBrains Mono', monospace;
    font-size: 14px;
    font-weight: 500;
    color: var(--college-1);
    letter-spacing: 2px;
  }

  /* Body */
  .body { padding: 20px 28px; }

  /* Amount Hero */
  .amount-hero {
    text-align: center;
    padding: 16px 0 18px;
    border-bottom: 1px dashed var(--border);
    margin-bottom: 18px;
  }
  .amount-hero .label {
    font-size: 10px;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 2px;
    margin-bottom: 2px;
  }
  .amount-hero .amount {
    font-family: 'DM Serif Display', serif;
    font-size: 32px;
    color: var(--college-1);
    letter-spacing: -1px;
  }
  .amount-hero .mode {
    margin-top: 8px;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: 12px;
    color: var(--success);
    font-weight: 600;
    background: rgba(5,150,105,0.06);
    padding: 4px 12px;
    border-radius: 100px;
  }

  /* Section */
  .section {
    margin-bottom: 14px;
  }
  .section-title {
    font-size: 9px;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 2.5px;
    font-weight: 600;
    margin-bottom: 8px;
    padding-bottom: 4px;
    border-bottom: 1px solid var(--border);
  }

  /* Info grid */
  .info-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px 24px;
  }
  .info-item .label {
    font-size: 10px;
    color: var(--muted);
    margin-bottom: 1px;
  }
  .info-item .value {
    font-size: 13px;
    font-weight: 600;
    color: var(--text);
  }
  .info-item .value.mono {
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
  }

  /* Fee breakdown table */
  .fee-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 12px;
  }
  .fee-table th {
    text-align: left;
    font-size: 9px;
    color: var(--muted);
    text-transform: uppercase;
    letter-spacing: 1px;
    padding: 6px 0;
    border-bottom: 1px solid var(--border);
    font-weight: 600;
  }
  .fee-table th:last-child { text-align: right; }
  .fee-table td {
    padding: 5px 0;
    border-bottom: 1px solid #f5f5f5;
    color: var(--text);
  }
  .fee-table td.cat {
    color: var(--muted);
    font-size: 10px;
  }
  .fee-table td.amt {
    text-align: right;
    font-weight: 600;
    font-family: 'JetBrains Mono', monospace;
    font-size: 11px;
  }

  /* Footer */
  .footer {
    background: var(--college-1);
    padding: 12px 28px;
    text-align: center;
  }
  .footer p {
    color: rgba(255,255,255,0.45);
    font-size: 9px;
    letter-spacing: 0.5px;
    line-height: 1.5;
  }

  /* Watermark */
  .watermark {
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%) rotate(-35deg);
    font-family: 'DM Serif Display', serif;
    font-size: 60px;
    color: rgba(0,0,0,0.015);
    white-space: nowrap;
    pointer-events: none;
    user-select: none;
  }

  /* Print Button */
  .print-actions {
    text-align: center;
    margin-top: 20px;
  }
  .print-actions button {
    padding: 12px 32px;
    background: var(--college-1);
    color: #fff;
    border: none;
    border-radius: 10px;
    cursor: pointer;
    font-size: 14px;
    font-weight: 600;
    font-family: 'DM Sans', sans-serif;
    transition: background 0.2s;
  }
  .print-actions button:hover { background: var(--college-2); }

  @media print {
    @page { size: A5 landscape; margin: 8mm; }
    body { background: #fff; padding: 0; }
    .receipt { box-shadow: none; border: none; border-radius: 0; max-width: 100%; }
    .print-actions { display: none !important; }
  }
</style>
</head>
<body>

<div class="receipt" style="position:relative">
  <div class="watermark">WMCH</div>

  <!-- Header -->
  <div class="header">
    <h1>Wadeh Medical College &amp; Hospital</h1>
    <div class="subtitle">Fee Payment Receipt</div>
    <div class="confirmed-badge">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      Payment Confirmed
    </div>
  </div>

  <!-- Receipt Number -->
  <div class="receipt-no">
    <span class="label">Receipt Number</span>
    <span class="number">${receiptNo}</span>
  </div>

  <!-- Body -->
  <div class="body">
    <!-- Amount Hero -->
    <div class="amount-hero">
      <div class="label">Amount Paid</div>
      <div class="amount">${fmtAmt(p.amount)}</div>
      <div class="mode">${paymentModeText}</div>
    </div>

    <!-- Student Details -->
    <div class="section">
      <div class="section-title">Student Details</div>
      <div class="info-grid">
        <div class="info-item">
          <div class="label">Student Name</div>
          <div class="value">${stu?.profile?.fullName ?? '—'}</div>
        </div>
        <div class="info-item">
          <div class="label">Roll Number</div>
          <div class="value">${stu?.rollNumber ?? '—'}</div>
        </div>
        <div class="info-item">
          <div class="label">Batch</div>
          <div class="value">${stu?.batch?.name ?? '—'}</div>
        </div>
        <div class="info-item">
          <div class="label">Enrollment</div>
          <div class="value mono">${stu?.enrollmentNumber ?? '—'}</div>
        </div>
      </div>
    </div>

    <!-- Payment Details -->
    <div class="section">
      <div class="section-title">Payment Details</div>
      <div class="info-grid">
        <div class="info-item">
          <div class="label">Fee Account</div>
          <div class="value">${acc?.template?.name ?? '—'}${acc?.semester ? ` (Sem ${acc.semester})` : ''}</div>
        </div>
        <div class="info-item">
          <div class="label">${inst ? 'Installment' : 'Category'}</div>
          <div class="value">${inst?.name ?? 'General Payment'}</div>
        </div>
        <div class="info-item">
          <div class="label">Payment Date</div>
          <div class="value">${fmtDate(p.createdAt)}</div>
        </div>
        <div class="info-item">
          <div class="label">Time</div>
          <div class="value">${fmtTime(p.createdAt)}</div>
        </div>
        ${p.offlineRef ? `
        <div class="info-item">
          <div class="label">Reference</div>
          <div class="value mono">${p.offlineRef}</div>
        </div>` : ''}
        ${p.razorpayPaymentId ? `
        <div class="info-item">
          <div class="label">Transaction ID</div>
          <div class="value mono">${p.razorpayPaymentId}</div>
        </div>` : ''}
        ${p.recordedBy ? `
        <div class="info-item">
          <div class="label">Recorded By</div>
          <div class="value">Admin</div>
        </div>` : ''}
      </div>
    </div>

    ${feeItems.length > 0 ? `
    <!-- Fee Breakdown -->
    <div class="section">
      <div class="section-title">Fee Breakdown (${acc?.template?.name ?? 'Account'})</div>
      <table class="fee-table">
        <thead>
          <tr>
            <th>Component</th>
            <th>Category</th>
            <th style="text-align:right">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${feeBreakdownRows}
        </tbody>
      </table>
    </div>` : ''}
  </div>

  <!-- Footer -->
  <div class="footer">
    <p>Wadeh Medical College &amp; Hospital &bull; Budgam, Kashmir</p>
    <p style="margin-top:4px">Computer-generated receipt &bull; No signature required &bull; ${fmtDate(new Date())}</p>
  </div>
</div>

<div class="print-actions">
  <button onclick="window.print()">Print Receipt</button>
</div>

</body>
</html>`;

  return c.html(html);
});

export const adminFeeAssignmentsRoutes = app;
