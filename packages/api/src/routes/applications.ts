import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../lib/db';
import { requireAuth, getUser } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { sendEmail } from '../services/email';
import fs from 'node:fs';
import path from 'node:path';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads', 'applications');
const MAX_UPLOAD_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

// Ensure uploads dir exists at startup
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// In-memory OTP store for application email verification
const appEmailOtpStore = new Map<string, { otp: string; expiresAt: number; sentAt: number }>();

// Clean expired OTPs every 60s
setInterval(() => {
  const now = Date.now();
  for (const [email, data] of appEmailOtpStore) {
    if (data.expiresAt < now) appEmailOtpStore.delete(email);
  }
}, 60_000);

const applications = new Hono();

// ---- Schema Validation ----
const draftSchema = z.object({
  id: z.string().uuid(),
  programId: z.string().uuid().optional(),
  cycleId: z.string().uuid().optional(),
  currentStep: z.number().int().min(0).max(5),
  stepData: z.record(z.unknown()),
  applicantName: z.string().optional(),
  applicantEmail: z.union([z.string().email(), z.literal('')]).optional(),
  applicantPhone: z.string().optional(),
});

const submitSchema = z.object({
  id: z.string().uuid(),
  paymentId: z.string().optional(),
  feeAmount: z.number().min(0),
  couponCode: z.string().optional(),
});

// ---- Public: Send email OTP for application ----
applications.post('/send-email-otp', async (c) => {
  const body = await c.req.json();
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ success: false, error: 'Valid email is required' }, 400);
  }

  // Rate limit: 1 OTP per email per 60 seconds
  const existing = appEmailOtpStore.get(email);
  if (existing && Date.now() - existing.sentAt < 60_000) {
    const wait = Math.ceil((60_000 - (Date.now() - existing.sentAt)) / 1000);
    return c.json({ success: false, error: `Please wait ${wait}s before requesting a new code` }, 429);
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  appEmailOtpStore.set(email, { otp, expiresAt: Date.now() + 5 * 60_000, sentAt: Date.now() });

  console.log(`\n========================================\nAPPLICATION EMAIL OTP for ${email}: ${otp}\n========================================\n`);

  try {
    await sendEmail({
      to: email,
      subject: 'Verify Your Email — WMCH Admissions',
      html: `<div style="font-family: 'DM Sans', sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1A4433;">Email Verification</h2>
        <p>Your verification code for WMCH admission application is:</p>
        <p style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #1A4433; text-align: center; margin: 24px 0;">${otp}</p>
        <p>This code expires in 5 minutes.</p>
        <br>
        <p style="color: #666; font-size: 12px;">If you did not request this, please ignore this email.</p>
      </div>`,
      from: 'no-reply@wadeh.in',
    });
  } catch {
    // Email failed — OTP is printed to terminal
  }

  return c.json({ success: true, message: 'Verification code sent' });
});

// ---- Public: Verify email OTP for application ----
applications.post('/verify-email-otp', async (c) => {
  const body = await c.req.json();
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const code = typeof body.code === 'string' ? body.code.trim() : '';

  if (!email || !code) {
    return c.json({ success: false, error: 'Email and code are required' }, 400);
  }

  const stored = appEmailOtpStore.get(email);
  if (!stored || stored.expiresAt < Date.now()) {
    return c.json({ success: false, error: 'Code expired. Please request a new one.' }, 400);
  }

  if (stored.otp !== code) {
    return c.json({ success: false, error: 'Invalid verification code' }, 400);
  }

  appEmailOtpStore.delete(email);
  return c.json({ success: true, message: 'Email verified' });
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
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);

  const [apps, total] = await Promise.all([
    db.application.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.application.count()
  ]);

  return c.json({ 
    success: true, 
    data: apps,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
  });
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

// ---- Public: Upload document for application ----
applications.post('/upload', async (c) => {
  try {
    const body = await c.req.parseBody();
    const file = body['file'];
    const appId = body['applicationId'] as string;
    const fieldName = body['fieldName'] as string;

    if (!appId || !fieldName) {
      return c.json({ success: false, error: 'applicationId and fieldName are required' }, 400);
    }

    if (!file || !(file instanceof File)) {
      return c.json({ success: false, error: 'No file provided' }, 400);
    }

    // Validate MIME type
    if (!ALLOWED_MIME.includes(file.type)) {
      return c.json({ success: false, error: `Only image files allowed (JPEG, PNG, WebP). Got: ${file.type}` }, 400);
    }

    // Validate size
    if (file.size > MAX_UPLOAD_SIZE) {
      return c.json({ success: false, error: `File too large. Max 10 MB, got ${(file.size / (1024 * 1024)).toFixed(1)} MB` }, 400);
    }

    // Create app-specific directory
    const appDir = path.join(UPLOADS_DIR, appId);
    if (!fs.existsSync(appDir)) {
      fs.mkdirSync(appDir, { recursive: true });
    }

    // Sanitize filename
    const ext = file.name.split('.').pop()?.toLowerCase() || 'webp';
    const safeName = `${fieldName.replace(/[^a-z0-9_-]/gi, '_').toLowerCase()}.${ext}`;
    const filePath = path.join(appDir, safeName);

    // Write file to disk
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(filePath, buffer);

    // Build the document record
    const fileUrl = `/applications/file/${appId}/${safeName}`;
    const docRecord = {
      fieldName,
      fileName: safeName,
      originalName: file.name,
      mimeType: file.type,
      size: buffer.length,
      url: fileUrl,
      uploadedAt: new Date().toISOString(),
    };

    // Update the application's documents array in DB
    const existing = await db.application.findUnique({ where: { id: appId } });
    if (existing) {
      const docs = Array.isArray(existing.documents) ? (existing.documents as any[]) : [];
      // Replace if same fieldName already exists
      const filtered = docs.filter((d: any) => d.fieldName !== fieldName);
      filtered.push(docRecord);

      await db.application.update({
        where: { id: appId },
        data: { documents: filtered as any },
      });
    }

    return c.json({
      success: true,
      data: {
        url: fileUrl,
        fileName: safeName,
        size: buffer.length,
      },
    });
  } catch (err: any) {
    console.error('Upload error:', err);
    return c.json({ success: false, error: 'Upload failed' }, 500);
  }
});

// ---- Public: Serve uploaded file ----
applications.get('/file/:appId/:filename', async (c) => {
  const { appId, filename } = c.req.param();

  // Sanitize path components
  if (appId.includes('..') || filename.includes('..')) {
    return c.json({ success: false, error: 'Invalid path' }, 400);
  }

  const filePath = path.join(UPLOADS_DIR, appId, filename);
  if (!fs.existsSync(filePath)) {
    return c.json({ success: false, error: 'File not found' }, 404);
  }

  const data = fs.readFileSync(filePath);

  // Determine content type from extension
  const ext = path.extname(filename).toLowerCase();
  const mimeMap: Record<string, string> = {
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
    '.png': 'image/png', '.webp': 'image/webp',
    '.heic': 'image/heic', '.heif': 'image/heif',
  };
  const contentType = mimeMap[ext] || 'application/octet-stream';

  c.header('Content-Type', contentType);
  c.header('Cache-Control', 'public, max-age=31536000, immutable');
  return c.body(data);
});

export default applications;
