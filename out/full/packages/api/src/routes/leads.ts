import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../lib/db';
import { requireAuth, getUser } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { sendEmail, applicationOtpEmail } from '../services/email';
import { redis } from '../lib/redis';

const leads = new Hono();

// In-memory OTP store for lead email verification
const leadOtpStore = new Map<string, { otp: string; expiresAt: number; sentAt: number }>();

// Cleanup expired OTPs every 60s
setInterval(() => {
  const now = Date.now();
  for (const [email, data] of leadOtpStore) {
    if (data.expiresAt < now) leadOtpStore.delete(email);
  }
}, 60_000);

// ---- POST /leads/send-otp (public — send verification code) ----
leads.post('/send-otp', async (c) => {
  const body = await c.req.json();
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ success: false, error: 'Valid email is required' }, 400);
  }

  // Rate limit: 1 OTP per email per 60 seconds
  let sentAt = 0;
  if (redis) {
    const existingStr = await redis.get(`lead:otp:${email}`);
    if (existingStr) {
      try { sentAt = JSON.parse(existingStr).sentAt; } catch {}
    }
  } else {
    const existing = leadOtpStore.get(email);
    if (existing) sentAt = existing.sentAt;
  }

  if (sentAt && Date.now() - sentAt < 60_000) {
    const wait = Math.ceil((60_000 - (Date.now() - sentAt)) / 1000);
    return c.json({ success: false, error: `Please wait ${wait}s before requesting a new code` }, 429);
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 5 * 60_000;

  if (redis) {
    await redis.set(`lead:otp:${email}`, JSON.stringify({ otp, expiresAt, sentAt: Date.now() }), 'EX', 300);
  } else {
    leadOtpStore.set(email, { otp, expiresAt, sentAt: Date.now() });
  }

  console.log(`\n========================================\nLEAD EMAIL OTP for ${email}: ${otp}\n========================================\n`);

  try {
    const emailContent = applicationOtpEmail(otp);
    await sendEmail({ to: email, ...emailContent, from: 'no-reply@wadeh.in' });
  } catch {
    // OTP is printed to terminal as fallback
  }

  return c.json({ success: true, message: 'Verification code sent' });
});

// ---- POST /leads/verify-otp (public — verify code) ----
leads.post('/verify-otp', async (c) => {
  const body = await c.req.json();
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const code = typeof body.code === 'string' ? body.code.trim() : '';

  if (!email || !code) {
    return c.json({ success: false, error: 'Email and code are required' }, 400);
  }

  let storedOtp: string | null = null;
  let storedExpiresAt = 0;

  if (redis) {
    const existingStr = await redis.get(`lead:otp:${email}`);
    if (existingStr) {
      try {
        const parsed = JSON.parse(existingStr);
        storedOtp = parsed.otp;
        storedExpiresAt = parsed.expiresAt;
      } catch {}
    }
  } else {
    const existing = leadOtpStore.get(email);
    if (existing) {
      storedOtp = existing.otp;
      storedExpiresAt = existing.expiresAt;
    }
  }

  if (!storedOtp || storedExpiresAt < Date.now()) {
    return c.json({ success: false, error: 'Code expired. Please request a new one.' }, 400);
  }

  if (storedOtp !== code) {
    return c.json({ success: false, error: 'Invalid verification code' }, 400);
  }

  // Clear used OTP
  if (redis) {
    await redis.del(`lead:otp:${email}`);
  } else {
    leadOtpStore.delete(email);
  }

  return c.json({ success: true, message: 'Email verified' });
});

// ---- POST /leads (public — lead capture from website) ----
const createLeadSchema = z.object({
  fullName: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email'),
  mobile: z.string().min(10, 'Mobile number must be at least 10 digits'),
  course: z.string().min(1, 'Course is required'),
  degreeType: z.string().optional(),
  source: z.string().optional(),
});

leads.post('/', async (c) => {
  const body = await c.req.json();
  const result = createLeadSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { fullName, email, mobile, course, degreeType, source } = result.data;

  const lead = await db.lead.create({
    data: {
      name: fullName,
      email,
      phone: mobile,
      program: course,
      degreeType,
      source: source ?? 'website',
      status: 'NEW',
    },
  });

  return c.json({ success: true, data: lead }, 201);
});

// ---- GET /leads (admin + moderator) ----
leads.get('/', requireAuth, requirePermission('leads:read'), async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const status = c.req.query('status');
  const search = c.req.query('search');

  const where: any = {};
  if (status) where.status = status;
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { email: { contains: search } },
      { phone: { contains: search } },
    ];
  }

  const [data, total] = await Promise.all([
    db.lead.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { _count: { select: { activities: true } } },
    }),
    db.lead.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ---- GET /leads/:id ----
leads.get('/:id', requireAuth, requirePermission('leads:read'), async (c) => {
  const lead = await db.lead.findUnique({
    where: { id: c.req.param('id') },
    include: {
      activities: { orderBy: { createdAt: 'desc' } },
      applications: true,
    },
  });

  if (!lead) {
    return c.json({ success: false, error: 'Lead not found' }, 404);
  }

  return c.json({ success: true, data: lead });
});

// ---- PATCH /leads/:id ----
const leadUpdateSchema = z.object({
  status: z.enum(['NEW', 'CONTACTED', 'ADMITTED', 'REJECTED']).optional(),
  notes: z.string().nullable().optional(),
  assignedTo: z.string().nullable().optional(),
  source: z.string().nullable().optional(),
});

leads.patch('/:id', requireAuth, requirePermission('leads:write'), async (c) => {
  const body = await c.req.json();
  const parsed = leadUpdateSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ success: false, errors: parsed.error.flatten() }, 400);
  }

  const user = getUser(c);

  const lead = await db.lead.update({
    where: { id: c.req.param('id') },
    data: parsed.data,
  });

  // Log status change activity
  if (body.status) {
    await db.leadActivity.create({
      data: {
        leadId: lead.id,
        activityType: 'status_change',
        content: `Status changed to ${body.status}`,
        createdBy: user.userId,
      },
    });
  }

  return c.json({ success: true, data: lead });
});

// ---- DELETE /leads/:id ----
leads.delete('/:id', requireAuth, requirePermission('leads:delete'), async (c) => {
  await db.lead.delete({ where: { id: c.req.param('id') } });
  return c.json({ success: true });
});

// ---- POST /leads/:id/activities ----
leads.post('/:id/activities', requireAuth, requirePermission('leads:write'), async (c) => {
  const body = await c.req.json();
  const user = getUser(c);

  const activity = await db.leadActivity.create({
    data: {
      leadId: c.req.param('id')!,
      activityType: body.activityType ?? 'note',
      content: body.content,
      createdBy: user.userId,
    },
  });

  return c.json({ success: true, data: activity }, 201);
});

export default leads;
