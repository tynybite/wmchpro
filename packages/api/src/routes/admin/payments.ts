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

  const where: any = {};
  if (status) where.status = status;

  const [data, total] = await Promise.all([
    db.payment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        student: { include: { profile: { select: { fullName: true } } } },
        application: { select: { applicantName: true } },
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

export default adminPayments;
