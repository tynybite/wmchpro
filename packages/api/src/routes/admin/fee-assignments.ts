import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { Prisma } from '../../../prisma/generated/prisma/client.js';

const app = new Hono();

app.use('*', requireAuth);
app.use('*', requirePermission('fees:write'));

// Helper to calculate term total
const calcTotal = (items: Array<{ amount: number }>) => 
  items.reduce((sum, item) => sum + item.amount, 0);

// Get Fee Accounts (with search/filter pagination)
app.get('/', async (c) => {
  const query = c.req.query();
  const page = parseInt(query.page || '1');
  const limit = parseInt(query.limit || '50');
  const skip = (page - 1) * limit;

  // Filters
  const where: any = {};
  if (query.batchId) {
    where.student = { batchId: query.batchId };
  }
  if (query.academicYear) {
    where.academicYear = parseInt(query.academicYear);
  }
  if (query.status) {
    // ACTIVE, SETTLED, CANCELLED, etc.
    where.status = query.status as any; 
  }

  const [accounts, total] = await Promise.all([
    db.studentFeeAccount.findMany({
      where,
      include: {
        student: { select: { id: true, profileId: true, rollNumber: true, profile: { select: { fullName: true } } } },
        template: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    db.studentFeeAccount.count({ where }),
  ]);

  return c.json({ accounts, total, page, limit });
});

// ---- POST /assign — Manually assign a fee template to a student ----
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

  // Group items by semester
  const semesterMap = new Map<number, Array<{ feeHeadId: string; amount: number }>>();
  for (const item of template.items) {
    if (!semesterMap.has(item.semester)) semesterMap.set(item.semester, []);
    semesterMap.get(item.semester)!.push({ feeHeadId: item.feeHeadId, amount: item.amount });
  }

  const currentYear = new Date().getFullYear();
  const installmentCount = (template as any).installmentCount || 6;
  let created = 0;
  let skipped = 0;

  for (const [semester, semItems] of semesterMap) {
    const semTotal = semItems.reduce((sum, item) => sum + item.amount, 0);

    // Idempotent: skip if account already exists for this semester
    const existing = await db.studentFeeAccount.findUnique({
      where: {
        studentId_templateId_semester: {
          studentId,
          templateId,
          semester,
        }
      }
    });
    if (existing) { skipped++; continue; }

    const feeAccount = await db.studentFeeAccount.create({
      data: {
        studentId,
        templateId,
        academicYear: currentYear,
        semester,
        totalAmount: semTotal,
        dueAmount: semTotal,
        status: 'ACTIVE',
      },
    });

    // Clone fee items for this semester
    if (semItems.length > 0) {
      await db.studentFeeAccountItem.createMany({
        data: semItems.map(item => ({
          accountId: feeAccount.id,
          feeHeadId: item.feeHeadId,
          amount: item.amount,
        })),
      });
    }

    // Create installments (one per month in the semester)
    const installmentAmount = Math.round((semTotal / installmentCount) * 100) / 100;
    const semStartMonth = 7 + ((semester - 1) * 6) % 12;
    const semStartYear = currentYear + Math.floor((7 + (semester - 1) * 6) / 12);
    const startDate = new Date(semStartYear, semStartMonth % 12, 1);

    await db.installment.createMany({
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

  return c.json({
    success: true,
    data: { created, skipped, totalSemesters: semesterMap.size },
    message: `Assigned ${created} semester fee accounts (${skipped} already existed)`,
  });
});


// Create Manual Ad-hoc Installment for Account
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

// ── Record Offline Payment ────────────────────────────────────────────────────
const recordPaymentSchema = z.object({
  accountId: z.string(),
  installmentId: z.string().optional(),
  amount: z.number().positive(),
  paymentMode: z.enum(['CASH', 'CHEQUE', 'UPI', 'BANK_TRANSFER']),
  offlineRef: z.string().optional(),  // Cheque / DD number / UPI ref
  paymentDate: z.string().optional(), // ISO string, defaults to now
});

app.post('/record-payment', zValidator('json', recordPaymentSchema), async (c) => {
  const body = c.req.valid('json');
  const user = (c as any).get?.('user') || {};
  const adminId: string | undefined = user?.userId;

  const account = await db.studentFeeAccount.findUnique({
    where: { id: body.accountId },
    include: { student: { include: { profile: true } } },
  });
  if (!account) return c.json({ success: false, error: 'Fee account not found.' }, 404);
  if (account.dueAmount <= 0) return c.json({ success: false, error: 'No outstanding dues on this account.' }, 400);
  if (body.amount > account.dueAmount + 0.01) return c.json({ success: false, error: `Amount exceeds due amount of ₹${account.dueAmount}.` }, 400);

  // Generate unique sequential receipt number: WMCH-YYYY-NNNNN
  const year = new Date().getFullYear();
  const prefix = `WMCH-${year}-`;
  const lastReceipt = await (db as any).payment.findFirst({
    where: { receiptNumber: { startsWith: prefix } },
    orderBy: { createdAt: 'desc' },
  });
  let nextSeq = 1;
  if ((lastReceipt as any)?.receiptNumber) {
    const parts = (lastReceipt as any).receiptNumber.split('-');
    nextSeq = parseInt(parts[parts.length - 1]) + 1;
  }
  const receiptNumber = `${prefix}${String(nextSeq).padStart(5, '0')}`;

  try {
    const result = await db.$transaction(async (tx) => {
      // Create payment record
      const payment = await tx.payment.create({
        data: {
          studentId: account.studentId,
          studentFeeAccountId: body.accountId,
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

      // Update account due amount and status
      const newDue = Math.max(0, account.dueAmount - body.amount);
      await tx.studentFeeAccount.update({
        where: { id: body.accountId },
        data: {
          dueAmount: newDue,
          status: newDue <= 0 ? 'SETTLED' : 'ACTIVE',
        } as any,
      });

      // Update installment if linked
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

      return payment;
    });

    return c.json({ success: true, data: { ...result, receiptNumber } }, 201);
  } catch (e: any) {
    if (e?.code === 'P2002') return c.json({ success: false, error: 'Receipt number collision — please retry.' }, 409);
    throw e;
  }
});

export const adminFeeAssignmentsRoutes = app;

