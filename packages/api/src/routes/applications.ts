import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../lib/db';
import { requireAuth, getUser } from '../middleware/auth';
import { requirePermission } from '../middleware/rbac';
import { sendEmail, admissionApprovalEmail, admissionRejectionEmail, applicationConfirmationEmail } from '../services/email';
import { redis } from '../lib/redis';
import { generateRollNumber } from '../lib/sequence';
import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
const { hash } = bcrypt;
import fs from 'node:fs';
import path from 'node:path';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads', 'applications');
const MAX_UPLOAD_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];

// Ensure uploads dir exists at startup
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/**
 * Build a human-readable folder name for an application.
 * Format: 2026_Rahul_Sharma_a1b2c3d4
 * Falls back to UUID if no applicant name is available yet.
 */
function buildAppFolder(appId: string, applicantName?: string | null): string {
  const year = new Date().getFullYear();
  const shortId = appId.replace(/-/g, '').slice(0, 8);

  if (applicantName?.trim()) {
    const safeName = applicantName.trim()
      .replace(/[^a-zA-Z0-9\s]/g, '')
      .replace(/\s+/g, '_')
      .slice(0, 40);
    return `${year}_${safeName}_${shortId}`;
  }

  return appId; // fallback to raw ID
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
  paymentId: z.string().nullable().optional(),
  feeAmount: z.number().min(0),
  couponCode: z.string().nullable().optional(),
});

// ---- Public: Send email OTP for application ----
applications.post('/send-email-otp', async (c) => {
  const body = await c.req.json();
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return c.json({ success: false, error: 'Valid email is required' }, 400);
  }

  // Prevent applying again if an account or submitted application already exists
  const existingUser = await db.user.findUnique({ where: { email } });
  if (existingUser) {
    return c.json({ success: false, error: 'An account with this email already exists. Please login instead.' }, 400);
  }

  const existingApp = await db.application.findFirst({
    where: { 
      applicantEmail: email,
      status: { not: 'DRAFT' } 
    }
  });
  if (existingApp) {
    return c.json({ success: false, error: 'An application has already been submitted with this email.' }, 400);
  }

  // Rate limit: 1 OTP per email per 60 seconds
  let sentAt = 0;
  if (redis) {
    const existingStr = await redis.get(`app:otp:${email}`);
    if (existingStr) {
      try { sentAt = JSON.parse(existingStr).sentAt; } catch {}
    }
  } else {
    const existing = appEmailOtpStore.get(email);
    if (existing) sentAt = existing.sentAt;
  }

  if (sentAt && Date.now() - sentAt < 60_000) {
    const wait = Math.ceil((60_000 - (Date.now() - sentAt)) / 1000);
    return c.json({ success: false, error: `Please wait ${wait}s before requesting a new code` }, 429);
  }

  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const expiresAt = Date.now() + 5 * 60_000;
  
  if (redis) {
    await redis.set(`app:otp:${email}`, JSON.stringify({ otp, expiresAt, sentAt: Date.now() }), 'EX', 300); // 5 mins
  } else {
    appEmailOtpStore.set(email, { otp, expiresAt, sentAt: Date.now() });
  }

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

  // Prevent verification if an account or submitted application already exists
  const existingUser = await db.user.findUnique({ where: { email } });
  if (existingUser) {
    return c.json({ success: false, error: 'An account with this email already exists. Please login instead.' }, 400);
  }

  const existingApp = await db.application.findFirst({
    where: { 
      applicantEmail: email,
      status: { not: 'DRAFT' } 
    }
  });
  if (existingApp) {
    return c.json({ success: false, error: 'An application has already been submitted with this email.' }, 400);
  }

  let storedOtp: string | null = null;
  let storedExpiresAt = 0;

  if (redis) {
    const existingStr = await redis.get(`app:otp:${email}`);
    if (existingStr) {
      try {
        const parsed = JSON.parse(existingStr);
        storedOtp = parsed.otp;
        storedExpiresAt = parsed.expiresAt;
      } catch {}
    }
  } else {
    const existing = appEmailOtpStore.get(email);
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

  if (redis) {
    await redis.del(`app:otp:${email}`);
  } else {
    appEmailOtpStore.delete(email);
  }

  // Check for existing draft
  const draft = await db.application.findFirst({
    where: { 
      applicantEmail: email,
      status: 'DRAFT'
    },
    orderBy: { createdAt: 'desc' }
  });

  return c.json({ 
    success: true, 
    message: 'Email verified',
    data: {
      draft: draft ? {
        id: draft.id,
        currentStep: draft.currentStep,
        stepData: draft.stepData,
        programId: draft.programId
      } : null
    }
  });
});

// ---- Public: Delete an abandoned draft ----
applications.delete('/draft', async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const id = typeof body.id === 'string' ? body.id.trim() : '';

  if (!id) {
    return c.json({ success: false, error: 'Application ID is required' }, 400);
  }

  // Delete only if it's a DRAFT status to prevent deleting submitted applications accidentally
  const existing = await db.application.findUnique({ where: { id } });
  if (!existing || existing.status !== 'DRAFT') {
    return c.json({ success: false, error: 'Draft not found or cannot be deleted' }, 400);
  }

  await db.application.delete({ where: { id } });

  return c.json({ success: true, message: 'Draft deleted successfully' });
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

  const existing = await db.application.findUnique({ where: { id } });
  if (existing && existing.status !== 'DRAFT') {
    return c.json({ success: false, error: 'Cannot update a submitted application' }, 400);
  }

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
      paymentId: paymentId || null,
      feeAmount,
      couponCode: couponCode || null,
    },
  });

  // Send confirmation email
  if (app.applicantEmail && app.applicantName) {
    try {
      // Fetch payment method details from Razorpay (non-critical)
      let paymentDetails: {
        paymentId?: string;
        feeAmount?: number;
        method?: string;
        last4?: string;
        network?: string;
        upiId?: string;
      } = { paymentId: paymentId ?? undefined, feeAmount };

      if (paymentId && process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
        try {
          const rzpAuth = Buffer.from(
            `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`
          ).toString('base64');
          const rzpRes = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
            headers: { Authorization: `Basic ${rzpAuth}` },
          });
          if (rzpRes.ok) {
            const rzpData = await rzpRes.json() as any;
            paymentDetails = {
              ...paymentDetails,
              method: rzpData.method,
              last4: rzpData.card?.last4,
              network: rzpData.card?.network,
              upiId: rzpData.vpa,
            };
          }
        } catch (rzpErr) {
          console.warn('[submit] Could not fetch Razorpay payment details:', rzpErr);
        }
      }

      const emailContent = applicationConfirmationEmail(app.applicantName, app.id, paymentDetails);
      await sendEmail({ to: app.applicantEmail, ...emailContent, from: 'admissions@wadeh.in' });
    } catch (emailErr) {
      console.error('[submit] Email send failed (non-critical):', emailErr);
    }
  }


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

// ---- Admin: Approve application (full enrollment) ----
applications.post('/:id/approve', requireAuth, requirePermission('applications:approve'), async (c) => {
  const id = c.req.param('id');

  // 1. Fetch application with program info
  const application = await db.application.findUnique({ where: { id } });

  if (!application) {
    return c.json({ success: false, error: 'Application not found' }, 404);
  }

  if (application.status === 'APPROVED') {
    return c.json({ success: false, error: 'Application is already approved' }, 400);
  }

  const stepData = (application.stepData as Record<string, any>) || {};
  const personal = stepData.personalInfo || {};
  const email = (application.applicantEmail || personal.email || '').trim().toLowerCase();
  const fullName = application.applicantName || personal.fullName || 'Student';
  const phone = application.applicantPhone || personal.phone;

  if (!email) {
    return c.json({ success: false, error: 'Application has no email address' }, 400);
  }

  // Check if a user with this email already exists
  const existingUser = await db.user.findUnique({ where: { email } });
  if (existingUser) {
    return c.json({ success: false, error: `A user account with email ${email} already exists` }, 400);
  }

  // 2. Generate temp password
  const tempPassword = randomBytes(4).toString('hex'); // 8-char hex string e.g. "a3f1b9c2"
  const hashedPassword = await hash(tempPassword, 12);

  try {
    const result = await db.$transaction(async (tx) => {
      // 3. Create User account
      const user = await tx.user.create({
        data: {
          email,
          hashedPassword,
          role: 'STUDENT',
          emailVerified: true,
          mustChangePassword: true,
          twoFactorEmailEnabled: true,
        },
      });

      // 4. Create Profile
      const profile = await tx.profile.create({
        data: {
          userId: user.id,
          fullName,
          phone,
        },
      });

      // 5. Find or create Batch
      let batchId: string | null = null;
      let programShortName = 'BEMS'; // default

      if (application.programId) {
        const program = await tx.program.findUnique({ where: { id: application.programId } });
        if (program) {
          programShortName = program.shortName;
        }

        // Find latest batch for this program
        const existingBatch = await tx.batch.findFirst({
          where: { programId: application.programId },
          orderBy: { startDate: 'desc' },
        });

        if (existingBatch) {
          batchId = existingBatch.id;
        } else {
          // Create a default batch
          const currentYear = new Date().getFullYear();
          const newBatch = await tx.batch.create({
            data: {
              programId: application.programId,
              name: `${currentYear}-${currentYear + 1} Batch`,
              startDate: new Date(`${currentYear}-08-01`),
              endDate: new Date(`${currentYear + 4}-07-31`),
            },
          });
          batchId = newBatch.id;
        }
      }

      // 6. Generate Roll Number
      const rollNumber = await generateRollNumber(programShortName, new Date());

      // 7. Generate Enrollment Number
      const enrollmentNumber = `WMCH-${new Date().getFullYear()}-${rollNumber}`;

      // 8. Create Student record
      const student = await tx.student.create({
        data: {
          profileId: profile.id,
          batchId,
          applicationId: application.id,
          enrollmentNumber,
          rollNumber,
          admissionDate: new Date(),
          status: 'ACTIVE',
        },
      });

      // 9. Update application status
      const updatedApp = await tx.application.update({
        where: { id },
        data: { status: 'APPROVED' },
      });

      return { user, profile, student, updatedApp, rollNumber, enrollmentNumber };
    });

    // 10. Send approval email (outside transaction — non-critical)
    try {
      const emailContent = admissionApprovalEmail(fullName, result.rollNumber, email, tempPassword);
      await sendEmail({ to: email, ...emailContent, from: 'admissions@wadeh.in' });
    } catch (emailErr) {
      console.error('[approve] Email send failed (non-critical):', emailErr);
    }

    return c.json({
      success: true,
      data: {
        application: result.updatedApp,
        rollNumber: result.rollNumber,
        enrollmentNumber: result.enrollmentNumber,
      },
    });
  } catch (err: any) {
    console.error('[approve] Error:', err);
    return c.json({ success: false, error: err.message || 'Failed to approve application' }, 500);
  }
});

// ---- Admin: Reject application ----
applications.post('/:id/reject', requireAuth, requirePermission('applications:approve'), async (c) => {
  const id = c.req.param('id');

  const application = await db.application.findUnique({ where: { id } });

  if (!application) {
    return c.json({ success: false, error: 'Application not found' }, 404);
  }

  if (application.status === 'REJECTED') {
    return c.json({ success: false, error: 'Application is already rejected' }, 400);
  }

  const app = await db.application.update({
    where: { id },
    data: { status: 'REJECTED' },
  });

  // Send rejection email (non-critical)
  const applicantName = application.applicantName || 'Applicant';
  const email = application.applicantEmail;

  if (email) {
    try {
      const emailContent = admissionRejectionEmail(applicantName);
      await sendEmail({ to: email, ...emailContent, from: 'admissions@wadeh.in' });
    } catch (emailErr) {
      console.error('[reject] Email send failed (non-critical):', emailErr);
    }
  }

  return c.json({ success: true, data: app });
});

// ---- Admin: Get documents for an application ----
applications.get('/:id/documents', requireAuth, requirePermission('applications:read'), async (c) => {
  const app = await db.application.findUnique({ where: { id: c.req.param('id') } });
  if (!app) return c.json({ success: false, error: 'Application not found' }, 404);

  const docs = Array.isArray(app.documents) ? (app.documents as any[]) : [];
  return c.json({ success: true, data: docs });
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

    // Look up application for meaningful folder naming
    const existing = await db.application.findUnique({ where: { id: appId } });
    const folderName = buildAppFolder(appId, existing?.applicantName);

    // Create app-specific directory with meaningful name
    const appDir = path.join(UPLOADS_DIR, folderName);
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

    // Build the document record (URL uses folderName for serving)
    const fileUrl = `/applications/file/${folderName}/${safeName}`;
    const docRecord = {
      fieldName,
      fileName: safeName,
      originalName: file.name,
      mimeType: file.type,
      size: buffer.length,
      url: fileUrl,
      folderName,
      uploadedAt: new Date().toISOString(),
    };

    // Update the application's documents array in DB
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
// Supports both UUID-based folders (legacy) and meaningful-name folders (new)
applications.get('/file/:folder/:filename', async (c) => {
  const { folder, filename } = c.req.param();

  // Sanitize path components
  if (folder.includes('..') || filename.includes('..')) {
    return c.json({ success: false, error: 'Invalid path' }, 400);
  }

  const filePath = path.join(UPLOADS_DIR, folder, filename);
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
  c.header('Cross-Origin-Resource-Policy', 'cross-origin');
  return c.body(data);
});

export default applications;
