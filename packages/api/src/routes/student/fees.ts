import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { Prisma, AccountStatus, InstallmentStatus } from '../../../prisma/generated/prisma/client.js';

const studentFees = new Hono();
studentFees.use('*', requireAuth, requirePermission('fees:own'));

// ---- GET /student/fees ----
studentFees.get('/', async (c) => {
  const user = getUser(c);

  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return c.json({ success: false, error: 'Profile not found' }, 404);

  const student = await db.student.findUnique({ where: { profileId: profile.id } });
  if (!student) return c.json({ success: false, error: 'Student record not found' }, 404);

  // Phase 2: Fetch assigned accounts and their installments
  const feeAccounts = await db.studentFeeAccount.findMany({
    where: { studentId: student.id },
    include: { 
      template: { select: { name: true, totalAmount: true } }, 
      installments: { orderBy: { dueDate: 'asc' } },
      items: { include: { feeHead: { select: { name: true } } } }
    },
    orderBy: { createdAt: 'desc' },
  });

  return c.json({ success: true, data: feeAccounts });
});

// ---- POST /student/fees/create-order (Razorpay) ----
studentFees.post('/create-order', async (c) => {
  const { installmentId, amount } = await c.req.json();

  if (!installmentId || !amount) {
    return c.json({ success: false, error: 'Missing installmentId or amount' }, 400);
  }

  // 1. Verify Installment
  const installment = await db.installment.findUnique({ where: { id: installmentId } });
  if (!installment) return c.json({ success: false, error: 'Installment not found' }, 404);

  // In production, integrate Razorpay SDK to create the official physical order:
  // const order = await razorpay.orders.create({ amount: amount * 100, currency: "INR" });
  // For now, return a mock order
  const orderId = `order_${Date.now()}_${Math.random().toString(36).substring(7)}`;

  // 2. Spool physical Payment Tracker row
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

// ---- POST /student/fees/verify ----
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
    // Signature mismatch — possible tampering
    await db.payment.updateMany({
      where: { razorpayOrderId: razorpayOrderId },
      data: { status: 'FAILED', razorpayPaymentId },
    });
    return c.json({ success: false, error: 'Payment verification failed. Signature mismatch.' }, 400);
  }

  // Signature verified — mark payment as success
  const payments = await db.payment.findMany({ where: { razorpayOrderId } });
  if (payments.length === 0) return c.json({ success: false, error: 'Payment tracking entry not found' }, 404);
  const payment = payments[0] as any; // Assume 1-to-1 order mapping

  await db.payment.update({
    where: { id: payment.id },
    data: {
      razorpayPaymentId,
      status: 'SUCCESS',
      paymentMethod: 'razorpay',
    },
  });

  // Roll Up the physical payment to Installments and Account Level Defaults
  if (payment.installmentId) {
    const installment = await db.installment.findUnique({ where: { id: payment.installmentId }, include: { account: true } });
    
    if (installment) {
      const newPaidInst = installment.paidAmount + payment.amount;
      const isInstFullyPaid = newPaidInst >= installment.amount;
      
      // Upgrade Installment 
      await db.installment.update({
        where: { id: installment.id },
        data: {
          paidAmount: newPaidInst,
          status: isInstFullyPaid ? InstallmentStatus.PAID : InstallmentStatus.PARTIAL,
        },
      });

      // Upgrade Master Account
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
      studentFeeAccount: { include: { template: { select: { name: true } } } },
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

  const fmt = (n: number) => `\u20B9${Number(n).toLocaleString('en-IN')}`;
  const p = payment;
  const stu = p.student as any;
  const acc = p.studentFeeAccount as any;

  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>Receipt ${p.receiptNumber ?? p.id}</title>
<style>body{font-family:'Segoe UI',Arial,sans-serif;background:#f3f4f6;margin:0;padding:32px 16px}.card{max-width:600px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.08)}.header{background:linear-gradient(135deg,#1a3a2a,#2d6a4f);padding:32px 40px;text-align:center;color:#fff}.header h1{margin:0 0 4px;font-size:22px}.header p{margin:0;opacity:.75;font-size:13px}.badge{display:inline-block;background:rgba(110,231,183,.2);border:1px solid #6ee7b7;border-radius:50px;padding:4px 16px;font-size:13px;margin-top:12px}.body{padding:32px 40px}.rno{text-align:center;margin-bottom:24px}.rno span{font-size:11px;letter-spacing:3px;color:#94a3b8;text-transform:uppercase;display:block;margin-bottom:4px}.rno b{font-size:20px;font-weight:900;font-family:monospace;color:#1a3a2a;letter-spacing:2px}table{width:100%;border-collapse:collapse}td{padding:9px 0;font-size:13px;border-bottom:1px solid #f0f0f0}td:first-child{color:#6b7280;width:45%}td:last-child{font-weight:600;color:#111}.ar td{font-size:18px;font-weight:900;color:#1a3a2a;border-bottom:none;padding-top:16px}.footer{background:#1a3a2a;padding:16px 40px;text-align:center;color:#4d8a65;font-size:11px}@media print{body{background:#fff;padding:0}.card{box-shadow:none;border-radius:0}}</style>
</head><body>
<div class="card">
  <div class="header"><h1>Wadeh Medical College &amp; Hospital</h1><p>Fee Payment Receipt</p><div class="badge">&#10003; Payment Confirmed</div></div>
  <div class="body">
    <div class="rno"><span>Receipt Number</span><b>${p.receiptNumber ?? ('WMCH-' + p.id.slice(0, 8).toUpperCase())}</b></div>
    <table>
      <tr><td>Student Name</td><td>${stu?.profile?.fullName ?? '—'}</td></tr>
      <tr><td>Roll Number</td><td>${stu?.rollNumber ?? '—'}</td></tr>
      <tr><td>Batch</td><td>${stu?.batch?.name ?? '—'}</td></tr>
      <tr><td>Fee Account</td><td>${acc?.template?.name ?? '—'}</td></tr>
      ${p.installment ? `<tr><td>Installment</td><td>${(p.installment as any).name}</td></tr>` : ''}
      <tr><td>Payment Mode</td><td>${(p.paymentMode ?? 'ONLINE').replace('_', ' ')}</td></tr>
      ${p.offlineRef ? `<tr><td>Reference No.</td><td>${p.offlineRef}</td></tr>` : ''}
      ${p.razorpayPaymentId ? `<tr><td>Transaction ID</td><td style="font-family:monospace;font-size:11px">${p.razorpayPaymentId}</td></tr>` : ''}
      <tr><td>Date</td><td>${new Date(p.createdAt).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })}</td></tr>
      <tr class="ar"><td>Amount Paid</td><td>${fmt(p.amount)}</td></tr>
    </table>
  </div>
  <div class="footer">Wadeh Medical College &amp; Hospital &bull; Computer-generated receipt, no signature required</div>
</div>
<div style="text-align:center;margin-top:16px"><button onclick="window.print()" style="padding:10px 24px;background:#1a3a2a;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:14px">Print Receipt</button></div>
</body></html>`;

  return c.html(html);
});

export { studentFees as studentFeesRoutes };

