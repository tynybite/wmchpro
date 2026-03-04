import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminPayments = new Hono();
adminPayments.use('*', requireAuth, requirePermission('payments:read'));

// ---- GET /admin/payments ----
adminPayments.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const status = c.req.query('status');
  const from = c.req.query('from');
  const to = c.req.query('to');
  const search = c.req.query('search');

  const where: any = {};
  if (status) where.status = status;
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = new Date(from);
    if (to) where.createdAt.lte = new Date(to + 'T23:59:59.999Z');
  }
  if (search) {
    where.OR = [
      { razorpayOrderId: { contains: search } },
      { razorpayPaymentId: { contains: search } },
      { student: { profile: { fullName: { contains: search } } } },
      { application: { applicantName: { contains: search } } },
    ];
  }

  const [data, total] = await Promise.all([
    db.payment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        student: { include: { profile: { select: { fullName: true } } } },
        application: { select: { applicantName: true, applicantEmail: true } },
      },
    }),
    db.payment.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ---- GET /admin/payments/export ----
adminPayments.get('/export', async (c) => {
  const status = c.req.query('status');
  const from = c.req.query('from');
  const to = c.req.query('to');

  const where: any = {};
  if (status) where.status = status;
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = new Date(from);
    if (to) where.createdAt.lte = new Date(to + 'T23:59:59.999Z');
  }

  const payments = await db.payment.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    include: {
      student: { include: { profile: { select: { fullName: true } } } },
      application: { select: { applicantName: true } },
    },
  });

  // Build CSV
  const headers = ['Date', 'Name', 'Amount (INR)', 'Status', 'Method', 'Razorpay Order ID', 'Razorpay Payment ID'];
  const rows = payments.map((p) => [
    new Date(p.createdAt).toISOString().split('T')[0],
    p.student?.profile?.fullName || p.application?.applicantName || '—',
    p.amount.toFixed(2),
    p.status,
    p.paymentMethod || '—',
    p.razorpayOrderId,
    p.razorpayPaymentId || '—',
  ]);

  const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${v}"`).join(','))].join('\n');

  c.header('Content-Type', 'text/csv');
  c.header('Content-Disposition', `attachment; filename="payments-export-${new Date().toISOString().split('T')[0]}.csv"`);
  return c.body(csv);
});

// ---- GET /admin/payments/:id ----
adminPayments.get('/:id', async (c) => {
  const payment = await db.payment.findUnique({
    where: { id: c.req.param('id') },
    include: {
      student: {
        include: {
          profile: { select: { fullName: true, phone: true, avatarUrl: true } },
          batch: { include: { program: true } },
        },
      },
      studentFeeAccount: {
        include: {
          template: { select: { name: true } },
        },
      },
      application: {
        select: {
          id: true,
          applicantName: true,
          applicantEmail: true,
          applicantPhone: true,
          status: true,
        },
      },
    },
  });

  if (!payment) {
    return c.json({ success: false, error: 'Payment not found' }, 404);
  }

  return c.json({ success: true, data: payment });
});

export default adminPayments;
