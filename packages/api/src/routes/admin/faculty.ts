import { Hono } from 'hono';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
const { hash } = bcrypt;
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import fs from 'node:fs';
import path from 'node:path';

const FACULTY_UPLOADS_DIR = path.resolve(process.cwd(), 'uploads', 'faculty');
const MAX_UPLOAD_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

if (!fs.existsSync(FACULTY_UPLOADS_DIR)) {
  fs.mkdirSync(FACULTY_UPLOADS_DIR, { recursive: true });
}

const adminFaculty = new Hono();
adminFaculty.use('*', requireAuth, requirePermission('faculty:read'));

// ---- GET /admin/faculty ----
adminFaculty.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const search = c.req.query('search');

  const where: any = {};
  if (search) {
    where.OR = [
      { department: { contains: search } },
      { designation: { contains: search } },
      { profile: { fullName: { contains: search } } },
      { profile: { user: { email: { contains: search } } } },
    ];
  }

  const [data, total] = await Promise.all([
    db.faculty.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        profile: {
          include: { user: { select: { email: true } } },
        },
      },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.faculty.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ---- GET /admin/faculty/:id ----
adminFaculty.get('/:id', async (c) => {
  const faculty = await db.faculty.findUnique({
    where: { id: c.req.param('id') },
    include: {
      profile: {
        include: { user: { select: { email: true } } },
      },
      facultySubjects: {
        include: {
          subject: {
            include: {
              program: { select: { name: true, shortName: true } },
              timetableEntries: {
                select: { id: true, date: true, startTime: true, endTime: true, room: true, batchId: true, batch: { select: { name: true } } },
              },
            },
          },
          batch: { select: { id: true, name: true } },
        },
      },
    },
  });

  if (!faculty) return c.json({ success: false, error: 'Faculty not found' }, 404);

  // Fetch recent attendance records marked by this faculty
  const recentAttendance = await db.attendance.findMany({
    where: { markedBy: faculty.id },
    orderBy: { date: 'desc' },
    take: 50,
    include: {
      subject: { select: { name: true, code: true } },
      student: { include: { profile: { select: { fullName: true } } } },
    },
  });

  return c.json({ success: true, data: { ...faculty, recentAttendance } });
});

import crypto from 'crypto';
import { sendEmail, facultyWelcomeEmail } from '../../services/email';

// ---- POST /admin/faculty ----
const createFacultySchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(1),
  phone: z.string().optional(),
  department: z.string(),
  designation: z.string(),
  qualifications: z.array(z.record(z.unknown())).default([]),
  bio: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  bloodGroup: z.string().optional(),
  joiningDate: z.string().optional(),
  specialization: z.string().optional(),
  experience: z.string().optional(),
  documents: z.array(z.record(z.unknown())).default([]),
});

adminFaculty.post('/', requirePermission('faculty:write'), async (c) => {
  const body = await c.req.json();
  const result = createFacultySchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const data = result.data;

  // Auto-generate a secure random password
  const tempPassword = crypto.randomBytes(6).toString('base64url'); // ~8 char alphanumeric
  const hashedPassword = await hash(tempPassword, 12);
  const slug = data.fullName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

  const faculty = await db.$transaction(async (tx) => {
    // Generate faculty ID: 26WMCHF001 format
    const year2d = new Date().getFullYear().toString().slice(-2);
    const seqKey = `FACULTY_${year2d}`;
    const seq = await tx.sequence.upsert({
      where: { name: seqKey },
      create: { name: seqKey, value: 1 },
      update: { value: { increment: 1 } },
    });
    const facultyId = `${year2d}WMCHF${String(seq.value).padStart(3, '0')}`;

    const user = await tx.user.create({
      data: { email: data.email, hashedPassword, role: 'TEACHER', emailVerified: true, twoFactorEmailEnabled: true },
    });
    // Set photo as avatar if uploaded
    const photoDoc = (data.documents as any[]).find((d: any) => d.fieldName === 'photo');
    const avatarUrl = photoDoc?.url || null;

    const profile = await tx.profile.create({
      data: {
        userId: user.id,
        fullName: data.fullName,
        phone: data.phone,
        avatarUrl,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        gender: data.gender || null,
        bloodGroup: data.bloodGroup || null,
      },
    });
    return tx.faculty.create({
      data: {
        facultyId,
        profileId: profile.id,
        department: data.department,
        designation: data.designation,
        qualifications: data.qualifications as any,
        bio: data.bio,
        slug,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
        gender: data.gender,
        bloodGroup: data.bloodGroup,
        joiningDate: data.joiningDate ? new Date(data.joiningDate) : new Date(),
        specialization: data.specialization,
        experience: data.experience,
        documents: data.documents as any,
      },
      include: {
        profile: { include: { user: { select: { email: true } } } },
      },
    });
  });

  // Send welcome email with credentials (fire and forget)
  sendEmail({
    to: data.email,
    ...facultyWelcomeEmail(data.fullName, faculty.facultyId!, data.email, tempPassword, data.department),
  }).catch((err) => console.error('[faculty:create] Email failed:', err));

  return c.json({ success: true, data: faculty }, 201);
});

// ---- POST /admin/faculty/upload ----
adminFaculty.post('/upload', requirePermission('faculty:write'), async (c) => {
  try {
    const body = await c.req.parseBody();
    const file = body['file'];
    const folderSlug = (body['slug'] as string) || 'temp';
    const fieldName = body['fieldName'] as string;

    if (!fieldName) {
      return c.json({ success: false, error: 'fieldName is required' }, 400);
    }
    if (!file || !(file instanceof File)) {
      return c.json({ success: false, error: 'No file provided' }, 400);
    }
    if (!ALLOWED_MIME.includes(file.type)) {
      return c.json({ success: false, error: `Only images and PDFs allowed. Got: ${file.type}` }, 400);
    }
    if (file.size > MAX_UPLOAD_SIZE) {
      return c.json({ success: false, error: `File too large. Max 10 MB` }, 400);
    }

    const dir = path.join(FACULTY_UPLOADS_DIR, folderSlug);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const safeName = `${fieldName.replace(/[^a-z0-9_-]/gi, '_').toLowerCase()}.${ext}`;
    const filePath = path.join(dir, safeName);

    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(filePath, buffer);

    const fileUrl = `/uploads/faculty/${folderSlug}/${safeName}`;

    return c.json({
      success: true,
      data: {
        fieldName,
        fileName: safeName,
        originalName: file.name,
        mimeType: file.type,
        size: buffer.length,
        url: fileUrl,
        uploadedAt: new Date().toISOString(),
      },
    });
  } catch (err: any) {
    console.error('Faculty upload error:', err);
    return c.json({ success: false, error: 'Upload failed' }, 500);
  }
});

// ---- PATCH /admin/faculty/:id ----
const updateFacultySchema = z.object({
  fullName: z.string().min(1).optional(),
  phone: z.string().optional(),
  department: z.string().optional(),
  designation: z.string().optional(),
  bio: z.string().optional(),
  qualifications: z.array(z.record(z.unknown())).optional(),
  isActive: z.boolean().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  bloodGroup: z.string().optional(),
  joiningDate: z.string().optional(),
  specialization: z.string().optional(),
  experience: z.string().optional(),
});

adminFaculty.patch('/:id', requirePermission('faculty:write'), async (c) => {
  const body = await c.req.json();
  const result = updateFacultySchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const paramId = c.req.param('id');
  const existing = await db.faculty.findUnique({
    where: { id: paramId },
    select: { profileId: true },
  });
  if (!existing) return c.json({ success: false, error: 'Faculty not found' }, 404);

  const { fullName, phone, department, designation, bio, qualifications, isActive, dateOfBirth, gender, bloodGroup, joiningDate, specialization, experience } = result.data;

  const updated = await db.$transaction(async (tx) => {
    if (fullName !== undefined || phone !== undefined || dateOfBirth !== undefined || gender !== undefined || bloodGroup !== undefined) {
      await tx.profile.update({
        where: { id: existing.profileId },
        data: {
          ...(fullName !== undefined && { fullName }),
          ...(phone !== undefined && { phone }),
          ...(dateOfBirth !== undefined && { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null }),
          ...(gender !== undefined && { gender }),
          ...(bloodGroup !== undefined && { bloodGroup }),
        },
      });
    }

    return tx.faculty.update({
      where: { id: paramId },
      data: {
        ...(department !== undefined && { department }),
        ...(designation !== undefined && { designation }),
        ...(bio !== undefined && { bio }),
        ...(qualifications !== undefined && { qualifications: qualifications as any }),
        ...(isActive !== undefined && { isActive }),
        ...(dateOfBirth !== undefined && { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null }),
        ...(gender !== undefined && { gender }),
        ...(bloodGroup !== undefined && { bloodGroup }),
        ...(joiningDate !== undefined && { joiningDate: joiningDate ? new Date(joiningDate) : null }),
        ...(specialization !== undefined && { specialization }),
        ...(experience !== undefined && { experience }),
      },
      include: {
        profile: { include: { user: { select: { email: true } } } },
        facultySubjects: { include: { subject: true, batch: true } },
      },
    });
  });

  return c.json({ success: true, data: updated });
});

// ---- DELETE /admin/faculty/:id ----
adminFaculty.delete('/:id', requirePermission('faculty:write'), async (c) => {
  const facultyId = c.req.param('id');

  const faculty = await db.faculty.findUnique({
    where: { id: facultyId },
    select: { profileId: true, profile: { select: { userId: true } } },
  });

  if (!faculty) return c.json({ success: false, error: 'Faculty not found' }, 404);

  await db.$transaction(async (tx) => {
    await tx.faculty.delete({ where: { id: facultyId } });
    await tx.profile.delete({ where: { id: faculty.profileId } });
    await tx.user.delete({ where: { id: faculty.profile.userId } });
  });

  return c.json({ success: true, message: 'Faculty deleted successfully' });
});

export default adminFaculty;
