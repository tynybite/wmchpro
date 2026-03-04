import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const coupons = new Hono();

// Apply auth and permission middleware to all routes in this router
coupons.use('*', requireAuth, requirePermission('coupons:read'));

// Schema for creating/updating coupons
const couponSchema = z.object({
  code: z.string().min(1, 'Coupon code is required').toUpperCase(),
  discountType: z.enum(['FIXED', 'PERCENTAGE']),
  discountValue: z.number().min(1, 'Discount value must be at least 1'),
  active: z.boolean().default(true),
  maxUses: z.number().nullable().optional(),
  expiresAt: z.string().nullable().optional().transform(val => val ? new Date(val).toISOString() : null),
});

// GET /admin/coupons - List all coupons
coupons.get('/', async (c) => {
  const [couponsList, feeSetting] = await Promise.all([
    db.coupon.findMany({
      orderBy: { createdAt: 'desc' }
    }),
    db.appSetting.findUnique({
      where: { key: 'application_fee' }
    })
  ]);

  return c.json({
    success: true,
    data: {
      coupons: couponsList,
      applicationFee: Number(feeSetting?.value) || 500
    }
  });
});

// POST /admin/coupons - Create new coupon
coupons.post('/', requirePermission('coupons:write'), async (c) => {
  const body = await c.req.json();
  const result = couponSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const data = result.data;

  // Check if code already exists
  const existing = await db.coupon.findUnique({ where: { code: data.code } });
  if (existing) {
    return c.json({ success: false, error: 'Coupon code already exists' }, 400);
  }

  const coupon = await db.coupon.create({
    data: {
      code: data.code,
      discountType: data.discountType,
      discountValue: data.discountValue,
      active: data.active,
      maxUses: data.maxUses ?? null,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    }
  });

  return c.json({ success: true, data: coupon }, 201);
});

// PUT /admin/coupons/:code - Update existing coupon
coupons.put('/:code', requirePermission('coupons:write'), async (c) => {
  const code = c.req.param('code');
  const body = await c.req.json();
  const result = couponSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const data = result.data;

  // Verify coupon exists
  const existing = await db.coupon.findUnique({ where: { code } });
  if (!existing) {
    return c.json({ success: false, error: 'Coupon not found' }, 404);
  }

  const coupon = await db.coupon.update({
    where: { code },
    data: {
      discountType: data.discountType,
      discountValue: data.discountValue,
      active: data.active,
      maxUses: data.maxUses ?? null,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    }
  });

  return c.json({ success: true, data: coupon });
});

// DELETE /admin/coupons/:code
coupons.delete('/:code', requirePermission('coupons:write'), async (c) => {
  const code = c.req.param('code');

  try {
    await db.coupon.delete({ where: { code } });
    return c.json({ success: true, message: 'Coupon deleted successfully' });
  } catch (error) {
    return c.json({ success: false, error: 'Failed to delete coupon (might not exist)' }, 404);
  }
});

// POST /admin/coupons/fee - Update application fee
const feeSchema = z.object({
  fee: z.number().min(0, 'Fee cannot be negative')
});

coupons.post('/fee', requirePermission('settings:write'), async (c) => {
  const body = await c.req.json();
  const result = feeSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const feeSetting = await db.appSetting.upsert({
    where: { key: 'application_fee' },
    update: { value: result.data.fee.toString() },
    create: { key: 'application_fee', value: result.data.fee.toString() }
  });

  return c.json({ success: true, data: { fee: Number(feeSetting.value) } });
});

export default coupons;
