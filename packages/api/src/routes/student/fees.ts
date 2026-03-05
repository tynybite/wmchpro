import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { Prisma, AccountStatus, InstallmentStatus } from '../../lib/generated-prisma/index.js';

const studentFees = new Hono();
studentFees.use('*', requireAuth, requirePermission('fees:own'));

// Helper: resolve student from auth user
async function resolveStudent(c: any) {
  const user = getUser(c);
  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return null;
  const student = await db.student.findUnique({ where: { profileId: profile.id } });
  return student;
}

// ── GET /student/fees/summary — aggregated dashboard stats ──────────────────────
studentFees.get('/summary', async (c) => {
  const student = await resolveStudent(c);
  if (!student) return c.json({ success: false, error: 'Student record not found' }, 404);

  const accounts = await db.studentFeeAccount.findMany({
    where: { studentId: student.id, status: { not: 'CANCELLED' } },
    select: {
      totalAmount: true,
      dueAmount: true,
      concessionAmount: true,
      installments: {
        where: { status: { in: ['PENDING', 'PARTIAL'] } },
        orderBy: { dueDate: 'asc' },
        take: 1,
        select: { dueDate: true, amount: true, paidAmount: true },
      },
    },
  });

  const totalFees = accounts.reduce((s, a) => s + a.totalAmount, 0);
  const totalDue = accounts.reduce((s, a) => s + a.dueAmount, 0);
  const totalConcessions = accounts.reduce((s, a) => s + a.concessionAmount, 0);
  const totalPaid = totalFees - totalDue - totalConcessions;

  // Find earliest next due installment
  let nextDueDate: Date | null = null;
  let nextDueAmount = 0;
  for (const acc of accounts) {
    const inst = acc.installments[0];
    if (inst) {
      const d = new Date(inst.dueDate);
      if (!nextDueDate || d < nextDueDate) {
        nextDueDate = d;
        nextDueAmount = inst.amount - inst.paidAmount;
      }
    }
  }

  const overallProgress = totalFees > 0 ? Math.round(((totalPaid + totalConcessions) / totalFees) * 100) : 0;

  return c.json({
    success: true,
    data: {
      totalFees,
      totalPaid,
      totalDue,
      totalConcessions,
      nextDueDate,
      nextDueAmount,
      overallProgress,
    },
  });
});

// ── GET /student/fees/payment-history — unified payment timeline ────────────────
studentFees.get('/payment-history', async (c) => {
  const student = await resolveStudent(c);
  if (!student) return c.json({ success: false, error: 'Student record not found' }, 404);

  const payments = await (db as any).payment.findMany({
    where: { studentId: student.id, status: 'SUCCESS' },
    include: {
      studentFeeAccount: {
        select: {
          semester: true,
          template: { select: { name: true } },
        },
      },
      installment: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const timeline = payments.map((p: any) => ({
    id: p.id,
    amount: p.amount,
    paymentMode: p.paymentMode,
    paymentMethod: p.paymentMethod,
    receiptNumber: p.receiptNumber,
    offlineRef: p.offlineRef,
    razorpayPaymentId: p.razorpayPaymentId,
    status: p.status,
    date: p.createdAt,
    accountName: p.studentFeeAccount?.template?.name || '—',
    semester: p.studentFeeAccount?.semester,
    installmentName: p.installment?.name || null,
  }));

  return c.json({ success: true, data: timeline });
});

// ── GET /student/fees — list all fee accounts ───────────────────────────────────
studentFees.get('/', async (c) => {
  const student = await resolveStudent(c);
  if (!student) return c.json({ success: false, error: 'Student record not found' }, 404);

  const feeAccounts = await db.studentFeeAccount.findMany({
    where: { studentId: student.id },
    include: {
      template: { select: { name: true, totalAmount: true } },
      installments: { orderBy: { dueDate: 'asc' } },
      items: { include: { feeHead: { select: { name: true } } } },
      concessions: {
        include: { concession: { select: { name: true, type: true, value: true } } },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return c.json({ success: true, data: feeAccounts });
});

// ── POST /student/fees/create-order (Razorpay) ─────────────────────────────────
studentFees.post('/create-order', async (c) => {
  const { installmentId, amount } = await c.req.json();

  if (!installmentId || !amount) {
    return c.json({ success: false, error: 'Missing installmentId or amount' }, 400);
  }

  // Verify Installment
  const installment = await db.installment.findUnique({ where: { id: installmentId } });
  if (!installment) return c.json({ success: false, error: 'Installment not found' }, 404);

  // Partial payment validation
  const remaining = installment.amount - installment.paidAmount;
  if (amount <= 0) {
    return c.json({ success: false, error: 'Amount must be greater than zero.' }, 400);
  }
  if (amount > remaining + 0.01) {
    return c.json({ success: false, error: `Amount exceeds remaining balance of ₹${remaining}.` }, 400);
  }

  // In production, integrate Razorpay SDK to create the official physical order:
  // const order = await razorpay.orders.create({ amount: amount * 100, currency: "INR" });
  // For now, return a mock order
  const orderId = `order_${Date.now()}_${Math.random().toString(36).substring(7)}`;

  // Spool physical Payment Tracker row
  const payment = await db.payment.create({
    data: {
      razorpayOrderId: orderId,
      amount,
      installmentId,
      status: 'PENDING',
    } as any,
  });

  return c.json({
    success: true,
    data: {
      orderId,
      amount,
      paymentId: payment.id,
    },
  });
});

// ── POST /student/fees/verify ───────────────────────────────────────────────────
studentFees.post('/verify', async (c) => {
  const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = await c.req.json();

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    return c.json({ success: false, error: 'Missing payment verification fields' }, 400);
  }

  // SECURITY: Verify Razorpay signature using HMAC-SHA256
  const razorpaySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!razorpaySecret) {
    console.error('[fees/verify] RAZORPAY_KEY_SECRET is not configured');
    return c.json({ success: false, error: 'Payment verification is not configured on server.' }, 500);
  }

  const crypto = await import('crypto');
  const expectedSignature = crypto
    .createHmac('sha256', razorpaySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  // Verify Signature
  if (expectedSignature !== razorpaySignature) {
    await db.payment.updateMany({
      where: { razorpayOrderId: razorpayOrderId },
      data: { status: 'FAILED', razorpayPaymentId },
    });
    return c.json({ success: false, error: 'Payment verification failed. Signature mismatch.' }, 400);
  }

  // Signature verified — mark payment as success
  const payments = await db.payment.findMany({ where: { razorpayOrderId } });
  if (payments.length === 0) return c.json({ success: false, error: 'Payment tracking entry not found' }, 404);
  const payment = payments[0] as any;

  await db.payment.update({
    where: { id: payment.id },
    data: {
      razorpayPaymentId,
      status: 'SUCCESS',
      paymentMethod: 'razorpay',
    },
  });

  // Roll up to Installments and Account
  if (payment.installmentId) {
    const installment = await db.installment.findUnique({ where: { id: payment.installmentId }, include: { account: true } });

    if (installment) {
      const newPaidInst = installment.paidAmount + payment.amount;
      const isInstFullyPaid = newPaidInst >= installment.amount;

      await db.installment.update({
        where: { id: installment.id },
        data: {
          paidAmount: newPaidInst,
          status: isInstFullyPaid ? InstallmentStatus.PAID : InstallmentStatus.PARTIAL,
        },
      });

      if (installment.account) {
          const newDueAccount = installment.account.dueAmount - payment.amount;
          const isAccountFullySettled = newDueAccount <= 0;

          await db.studentFeeAccount.update({
            where: { id: installment.account.id },
            data: {
              dueAmount: newDueAccount,
              status: isAccountFullySettled ? AccountStatus.SETTLED : AccountStatus.ACTIVE,
            }
          });
      }
    }
  }

  return c.json({ success: true, data: payment });
});

// ── Receipt HTML ──────────────────────────────────────────────────────────────
studentFees.get('/receipt/:paymentId', async (c) => {
  const user = getUser(c);
  const paymentId = c.req.param('paymentId');

  const payment = await (db as any).payment.findUnique({
    where: { id: paymentId },
    include: {
      student: { include: { profile: true, batch: { select: { name: true } } } },
      studentFeeAccount: { include: { template: { select: { name: true } }, items: { include: { feeHead: { select: { name: true, category: true } } } } } },
      installment: { select: { name: true } },
    },
  });

  if (!payment) return c.json({ success: false, error: 'Payment not found.' }, 404);

  // Security: student can only view their own receipt
  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  const student = profile ? await db.student.findUnique({ where: { profileId: profile.id } }) : null;
  if (student && payment.studentId !== student.id) {
    return c.json({ success: false, error: 'Access denied.' }, 403);
  }

  const fmtAmt = (n: number) => `₹${Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
  const fmtDate = (d: any) => new Date(d).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });
  const fmtTime = (d: any) => new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const p = payment;
  const stu = p.student as any;
  const acc = p.studentFeeAccount as any;
  const inst = p.installment as any;
  const receiptNo = p.receiptNumber ?? `WMCH-${p.id.slice(0, 8).toUpperCase()}`;
  const modeMap: Record<string, string> = { CASH: 'Cash', UPI: 'UPI Transfer', CHEQUE: 'Cheque', BANK_TRANSFER: 'Bank Transfer', razorpay: 'Online (Razorpay)' };
  const paymentModeText = modeMap[p.paymentMode ?? p.paymentMethod ?? 'ONLINE'] || (p.paymentMode ?? 'Online');

  const feeItems = acc?.items || [];
  const feeBreakdownRows = feeItems.map((item: any) =>
    `<tr><td>${item.feeHead.name}</td><td class="cat">${item.feeHead.category}</td><td class="amt">${fmtAmt(item.amount)}</td></tr>`
  ).join('');

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"><title>Receipt ${receiptNo}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=DM+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500&display=swap');
:root{--c1:#0c2e1f;--c2:#1a5c3a;--bg:#fafaf8;--card:#fff;--text:#1a1a1a;--muted:#6b7280;--border:#e5e7eb;--ok:#059669}
*{margin:0;padding:0;box-sizing:border-box}
body{font-family:'DM Sans',system-ui,sans-serif;background:var(--bg);color:var(--text);padding:32px 16px;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.r{max-width:680px;margin:0 auto;background:var(--card);border-radius:20px;overflow:hidden;box-shadow:0 8px 40px rgba(0,0,0,.06);border:1px solid var(--border);position:relative}
.wm{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-35deg);font-family:'DM Serif Display',serif;font-size:80px;color:rgba(0,0,0,.015);pointer-events:none;user-select:none}
.hd{background:linear-gradient(135deg,var(--c1),var(--c2));padding:36px 44px 32px;text-align:center;position:relative;overflow:hidden}
.hd::before{content:'';position:absolute;top:-50%;right:-20%;width:200px;height:200px;background:radial-gradient(circle,rgba(212,175,55,.08),transparent 70%);border-radius:50%}
.hd h1{font-family:'DM Serif Display',serif;font-size:22px;color:#fff;margin-bottom:3px;letter-spacing:.5px;position:relative}
.hd .sub{font-size:12px;color:rgba(255,255,255,.65);letter-spacing:2px;text-transform:uppercase;margin-bottom:16px;position:relative}
.badge{display:inline-flex;align-items:center;gap:6px;background:rgba(5,150,105,.2);border:1px solid rgba(5,150,105,.4);color:#6ee7b7;font-size:12px;font-weight:600;padding:6px 18px;border-radius:100px;position:relative}
.rno{background:linear-gradient(to right,#f8f6f0,#fffdf5,#f8f6f0);border-bottom:1px solid var(--border);padding:16px 44px;display:flex;align-items:center;justify-content:space-between}
.rno .l{font-size:10px;color:var(--muted);letter-spacing:3px;text-transform:uppercase}
.rno .n{font-family:'JetBrains Mono',monospace;font-size:16px;font-weight:500;color:var(--c1);letter-spacing:2px}
.bd{padding:32px 44px}
.ah{text-align:center;padding:28px 0 32px;border-bottom:1px dashed var(--border);margin-bottom:28px}
.ah .l{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:2px;margin-bottom:4px}
.ah .a{font-family:'DM Serif Display',serif;font-size:42px;color:var(--c1);letter-spacing:-1px}
.ah .m{margin-top:8px;display:inline-flex;align-items:center;gap:4px;font-size:12px;color:var(--ok);font-weight:600;background:rgba(5,150,105,.06);padding:4px 12px;border-radius:100px}
.sec{margin-bottom:24px}
.sec-t{font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:2.5px;font-weight:600;margin-bottom:12px;padding-bottom:6px;border-bottom:1px solid var(--border)}
.ig{display:grid;grid-template-columns:1fr 1fr;gap:12px 32px}
.ii .l{font-size:11px;color:var(--muted);margin-bottom:2px}
.ii .v{font-size:14px;font-weight:600;color:var(--text)}
.ii .v.mono{font-family:'JetBrains Mono',monospace;font-size:12px}
.ft{width:100%;border-collapse:collapse;font-size:13px}
.ft th{text-align:left;font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:1px;padding:8px 0;border-bottom:1px solid var(--border);font-weight:600}
.ft th:last-child{text-align:right}
.ft td{padding:8px 0;border-bottom:1px solid #f5f5f5}
.ft td.cat{color:var(--muted);font-size:11px}
.ft td.amt{text-align:right;font-weight:600;font-family:'JetBrains Mono',monospace;font-size:12px}
.ftr{background:var(--c1);padding:20px 44px;text-align:center}
.ftr p{color:rgba(255,255,255,.45);font-size:10px;letter-spacing:.5px;line-height:1.6}
.pa{text-align:center;margin-top:20px}
.pa button{padding:12px 32px;background:var(--c1);color:#fff;border:none;border-radius:10px;cursor:pointer;font-size:14px;font-weight:600;font-family:'DM Sans',sans-serif}
.pa button:hover{background:var(--c2)}
@media print{body{background:#fff;padding:0}.r{box-shadow:none;border:none;border-radius:0}.pa{display:none!important}}
</style></head><body>
<div class="r"><div class="wm">WMCH</div>
<div class="hd"><h1>Wadeh Medical College &amp; Hospital</h1><div class="sub">Fee Payment Receipt</div>
<div class="badge"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><polyline points="20 6 9 17 4 12"></polyline></svg>Payment Confirmed</div></div>
<div class="rno"><span class="l">Receipt Number</span><span class="n">${receiptNo}</span></div>
<div class="bd">
<div class="ah"><div class="l">Amount Paid</div><div class="a">${fmtAmt(p.amount)}</div><div class="m">${paymentModeText}</div></div>
<div class="sec"><div class="sec-t">Student Details</div><div class="ig">
<div class="ii"><div class="l">Student Name</div><div class="v">${stu?.profile?.fullName ?? '—'}</div></div>
<div class="ii"><div class="l">Roll Number</div><div class="v">${stu?.rollNumber ?? '—'}</div></div>
<div class="ii"><div class="l">Batch</div><div class="v">${stu?.batch?.name ?? '—'}</div></div>
<div class="ii"><div class="l">Enrollment</div><div class="v mono">${stu?.enrollmentNumber ?? '—'}</div></div>
</div></div>
<div class="sec"><div class="sec-t">Payment Details</div><div class="ig">
<div class="ii"><div class="l">Fee Account</div><div class="v">${acc?.template?.name ?? '—'}${acc?.semester ? ` (Sem ${acc.semester})` : ''}</div></div>
<div class="ii"><div class="l">${inst ? 'Installment' : 'Category'}</div><div class="v">${inst?.name ?? 'General Payment'}</div></div>
<div class="ii"><div class="l">Payment Date</div><div class="v">${fmtDate(p.createdAt)}</div></div>
<div class="ii"><div class="l">Time</div><div class="v">${fmtTime(p.createdAt)}</div></div>
${p.offlineRef ? `<div class="ii"><div class="l">Reference</div><div class="v mono">${p.offlineRef}</div></div>` : ''}
${p.razorpayPaymentId ? `<div class="ii"><div class="l">Transaction ID</div><div class="v mono">${p.razorpayPaymentId}</div></div>` : ''}
</div></div>
${feeItems.length > 0 ? `<div class="sec"><div class="sec-t">Fee Breakdown</div>
<table class="ft"><thead><tr><th>Component</th><th>Category</th><th style="text-align:right">Amount</th></tr></thead>
<tbody>${feeBreakdownRows}</tbody></table></div>` : ''}
</div>
<div class="ftr"><p>Wadeh Medical College &amp; Hospital &bull; Budgam, Kashmir</p><p style="margin-top:4px">Computer-generated receipt &bull; No signature required &bull; ${fmtDate(new Date())}</p></div>
</div>
<div class="pa"><button onclick="window.print()">Print Receipt</button></div>
</body></html>`;

  return c.html(html);
});

export { studentFees as studentFeesRoutes };
