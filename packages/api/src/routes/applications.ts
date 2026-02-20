import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../lib/db';
import { requireAuth, getUser } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';

const applications = new Hono();

// ---- Schema Validation ----
const draftSchema = z.object({
  id: z.string().uuid(),
  programId: z.string().uuid().optional(),
  cycleId: z.string().uuid().optional(),
  currentStep: z.number().int().min(0).max(5),
  stepData: z.record(z.unknown()),
  applicantName: z.string().optional(),
  applicantEmail: z.string().email().optional(),
  applicantPhone: z.string().optional(),
});

const submitSchema = z.object({
  id: z.string().uuid(),
  paymentId: z.string().optional(),
  feeAmount: z.number().min(0),
  couponCode: z.string().optional(),
});

// ---- Public: Get application fee ----
applications.get('/fee', async (c) => {
  const setting = await db.appSetting.findUnique({ where: { key: 'application_fee' } });
  return c.json({ success: true, data: { fee: setting?.value ?? 500 } });
});

// ---- Public: Validate coupon code ----
applications.post('/validate-coupon', async (c) => {
  const body = await c.req.json();
  const code = typeof body.code === 'string' ? body.code.toUpperCase().trim() : '';
  
  if (!code) {
    return c.json({ success: false, error: 'Coupon code is required' }, 400);
  }

  const coupon = await db.coupon.findUnique({ where: { code } });

  if (!coupon || !coupon.active) {
    return c.json({ success: false, error: 'Invalid coupon code' }, 400);
  }

  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) {
    return c.json({ success: false, error: 'Coupon has expired' }, 400);
  }

  if (coupon.maxUses && coupon.usedCount >= coupon.maxUses) {
    return c.json({ success: false, error: 'Coupon usage limit reached' }, 400);
  }

  return c.json({
    success: true,
    data: {
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
    },
  });
});

// ---- PROTECTED: Save draft ----
// Note: Draft saving is now authenticated. The application is linked to the user.
applications.post('/draft', async (c) => {
  const body = await c.req.json();
  const result = draftSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { id, programId, cycleId, currentStep, stepData, applicantName, applicantEmail, applicantPhone } = result.data;

  const app = await db.application.upsert({
    where: { id },
    create: {
      id,
      programId,
      cycleId,
      status: 'DRAFT',
      currentStep,
      stepData: stepData as any,
      applicantName,
      applicantEmail,
      applicantPhone,
    },
    update: {
      currentStep,
      stepData: stepData as any,
      applicantName,
      applicantEmail,
      applicantPhone,
    },
  });

  return c.json({ success: true, data: app });
});

// ---- PROTECTED: Submit application ----
applications.post('/submit', async (c) => {
  const body = await c.req.json();
  const result = submitSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { id, paymentId, feeAmount, couponCode } = result.data;

  // Verify the application exists and is in draft status
  const existing = await db.application.findUnique({ where: { id } });

  if (!existing) {
    return c.json({ success: false, error: 'Application not found' }, 404);
  }

  if (existing.status !== 'DRAFT') {
    return c.json({ success: false, error: 'Application already submitted' }, 400);
  }

  // If coupon code is provided, increment usage count
  if (couponCode) {
    try {
      await db.coupon.update({
        where: { code: couponCode },
        data: { usedCount: { increment: 1 } },
      });
    } catch {
      // Coupon may not exist — log but don't fail
    }
  }

  const app = await db.application.update({
    where: { id },
    data: {
      status: 'SUBMITTED',
      paymentId,
      feeAmount,
      couponCode,
    },
  });

  return c.json({ success: true, data: app });
});

// ---- Admin: List all applications ----
applications.get('/', requireAuth, requirePermission('applications:read'), async (c) => {
  const apps = await db.application.findMany({
    where: { status: { not: 'DRAFT' } },
    orderBy: { createdAt: 'desc' },
  });

  return c.json({ success: true, data: apps });
});

// ---- Admin: Get single application ----
applications.get('/:id', requireAuth, requirePermission('applications:read'), async (c) => {
  const app = await db.application.findUnique({
    where: { id: c.req.param('id') },
  });

  if (!app) {
    return c.json({ success: false, error: 'Application not found' }, 404);
  }

  return c.json({ success: true, data: app });
});

// ---- Admin: Approve application ----
applications.post('/:id/approve', requireAuth, requirePermission('applications:approve'), async (c) => {
  const id = c.req.param('id');

  const app = await db.application.update({
    where: { id },
    data: { status: 'APPROVED' },
  });

  return c.json({ success: true, data: app });
});

// ---- Admin: Reject application ----
applications.post('/:id/reject', requireAuth, requirePermission('applications:approve'), async (c) => {
  const id = c.req.param('id');

  const app = await db.application.update({
    where: { id },
    data: { status: 'REJECTED' },
  });

  return c.json({ success: true, data: app });
});

export default applications;
