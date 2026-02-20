import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const studentFees = new Hono();
studentFees.use('*', requireAuth, requirePermission('fees:own'));

// ---- GET /student/fees ----
studentFees.get('/', async (c) => {
  const user = getUser(c);

  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return c.json({ success: false, error: 'Profile not found' }, 404);

  const student = await db.student.findUnique({ where: { profileId: profile.id } });
  if (!student) return c.json({ success: false, error: 'Student record not found' }, 404);

  const ledger = await db.feeLedger.findMany({
    where: { studentId: student.id },
    include: { feeStructure: true, payments: true },
    orderBy: { dueDate: 'desc' },
  });

  return c.json({ success: true, data: ledger });
});

// ---- POST /student/fees/create-order (Razorpay) ----
studentFees.post('/create-order', async (c) => {
  const { ledgerId, amount } = await c.req.json();

  // In production, create Razorpay order here
  // For now, return a mock order
  const orderId = `order_${Date.now()}`;

  const payment = await db.payment.create({
    data: {
      razorpayOrderId: orderId,
      amount,
      ledgerId,
      status: 'PENDING',
    },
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
    return c.json({ success: false, error: 'Payment verification is not configured' }, 500);
  }

  const crypto = await import('crypto');
  const expectedSignature = crypto
    .createHmac('sha256', razorpaySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  if (expectedSignature !== razorpaySignature) {
    // Signature mismatch — possible tampering
    await db.payment.update({
      where: { id: razorpayOrderId },
      data: { status: 'FAILED', razorpayPaymentId },
    });
    return c.json({ success: false, error: 'Payment verification failed' }, 400);
  }

  // Signature verified — mark payment as success
  const payment = await db.payment.update({
    where: { id: razorpayOrderId },
    data: {
      razorpayPaymentId,
      status: 'SUCCESS',
      paymentMethod: 'razorpay',
    },
  });

  // Update fee ledger
  if (payment.ledgerId) {
    const ledger = await db.feeLedger.findUnique({ where: { id: payment.ledgerId } });
    if (ledger) {
      const newPaid = ledger.amountPaid + payment.amount;
      await db.feeLedger.update({
        where: { id: ledger.id },
        data: {
          amountPaid: newPaid,
          status: newPaid >= ledger.amountDue ? 'PAID' : 'PARTIAL',
        },
      });
    }
  }

  return c.json({ success: true, data: payment });
});

export default studentFees;
