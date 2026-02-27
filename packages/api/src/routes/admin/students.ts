import { Hono } from 'hono';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
const { hash } = bcrypt;
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { generateRollNumber } from '../../lib/sequence';

const adminStudents = new Hono();

// Use auth + admin permission on all routes
adminStudents.use('*', requireAuth, requirePermission('students:read'));

// ---- GET /admin/students ----
adminStudents.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const search = c.req.query('search');

  const where: any = {};
  if (search) {
    where.OR = [
      { enrollmentNumber: { contains: search } },
      { profile: { fullName: { contains: search } } },
    ];
  }

  const [data, total] = await Promise.all([
    db.student.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      select: {
        id: true,
        enrollmentNumber: true,
        rollNumber: true,
        admissionDate: true,
        status: true,
        profile: { select: { fullName: true, phone: true, avatarUrl: true } },
        batch: { select: { name: true, program: { select: { shortName: true } } } },
      }
    }),
    db.student.count({ where }),
  ]);

  return c.json({
    success: true,
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// ---- GET /admin/students/:id ----
adminStudents.get('/:id', async (c) => {
  const student = await db.student.findUnique({
    where: { id: c.req.param('id') },
    include: {
      profile: { include: { user: { select: { email: true } } } },
      batch: { include: { program: true } },
      application: { select: { stepData: true, documents: true } },
      attendance: { take: 30, orderBy: { date: 'desc' } },
      feeLedger: { include: { feeStructure: true } },
      examResults: { include: { exam: { include: { subject: true } } } },
    },
  });

  if (!student) {
    return c.json({ success: false, error: 'Student not found' }, 404);
  }

  // Self-healing: backfill profile data from application if missing
  const backfillData: Record<string, any> = {};
  if (!student.profile.avatarUrl && student.application?.documents) {
    const docs = Array.isArray(student.application.documents) ? (student.application.documents as any[]) : [];
    const photoDoc = docs.find((d: any) => {
      const fn = (d.fieldName || '').toLowerCase();
      return fn === 'passport size photo' || fn === 'passport_size_photo' || fn === 'photo';
    });
    if (photoDoc?.url) backfillData.avatarUrl = photoDoc.url;
  }
  if (!student.profile.dateOfBirth && student.application?.stepData) {
    const appStepData = student.application.stepData as Record<string, any>;
    const dob = appStepData.personalInfo?.dob;
    if (dob) backfillData.dateOfBirth = new Date(dob);
  }
  if (Object.keys(backfillData).length > 0) {
    try {
      await db.profile.update({ where: { id: student.profile.id }, data: backfillData });
      // Merge into response
      Object.assign(student.profile, backfillData);
    } catch (e) {
      console.warn('[admin/students] backfill failed:', e);
    }
  }

  return c.json({ success: true, data: student });
});

// ---- POST /admin/students (create student + user) ----
const createStudentSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(1),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  bloodGroup: z.string().optional(),
  religion: z.string().optional(),
  batchId: z.string(),
  enrollmentNumber: z.string(),
  rollNumber: z.string().optional(),
  admissionDate: z.string(),
  applicationId: z.string().optional(),
});

adminStudents.post('/', requirePermission('students:write'), async (c) => {
  const body = await c.req.json();
  const result = createStudentSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const data = result.data;
  const hashedPassword = await hash(data.password, 12);

  const student = await db.$transaction(async (tx) => {
    // Create user
    const user = await tx.user.create({
      data: {
        email: data.email,
        hashedPassword,
        role: 'STUDENT',
        emailVerified: true,
        twoFactorEmailEnabled: true,
      },
    });

    // Create profile
    const profile = await tx.profile.create({
      data: {
        userId: user.id,
        fullName: data.fullName,
        phone: data.phone,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
        gender: data.gender || null,
        bloodGroup: data.bloodGroup || null,
        religion: data.religion || null,
      },
    });

    // Check for explicit roll number, otherwise generated via utility
    let finalRollNumber = data.rollNumber;
    
    // In order to auto-generate, we need the Batch & Program info
    if (!finalRollNumber) {
      const batch = await tx.batch.findUnique({
        where: { id: data.batchId },
        include: { program: true }
      });
      if (batch?.program) {
        finalRollNumber = await generateRollNumber(
          batch.program.shortName, 
          new Date(data.admissionDate)
        );
      }
    }

    // Create student record
    const student = await tx.student.create({
      data: {
        profileId: profile.id,
        batchId: data.batchId,
        enrollmentNumber: data.enrollmentNumber,
        rollNumber: finalRollNumber,
        admissionDate: new Date(data.admissionDate),
        applicationId: data.applicationId,
      },
    });

    return { ...student, profile, user: { id: user.id, email: user.email } };
  });

  return c.json({ success: true, data: student }, 201);
});

// ---- PATCH /admin/students/:id ----
const updateStudentSchema = z.object({
  status: z.enum(['ACTIVE', 'INACTIVE', 'GRADUATED', 'DROPPED']).optional(),
  rollNumber: z.string().optional(),
  fullName: z.string().optional(),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  bloodGroup: z.string().optional(),
  religion: z.string().optional(),
  generate_roll: z.boolean().optional(),
});

adminStudents.patch('/:id', requirePermission('students:write'), async (c) => {
  const body = await c.req.json();
  const result = updateStudentSchema.safeParse(body);

  if (!result.success) {
    return c.json({ success: false, errors: result.error.flatten() }, 400);
  }

  const { status, rollNumber, fullName, phone, dateOfBirth, gender, bloodGroup, religion, generate_roll } = result.data;
  const studentId = c.req.param('id');

  const existingStudent = await db.student.findUnique({
    where: { id: studentId },
    select: { profileId: true, admissionDate: true, batch: { include: { program: true } } },
  });

  if (!existingStudent) {
    return c.json({ success: false, error: 'Student not found' }, 404);
  }
  
  let finalRollNumber = rollNumber;
  if (generate_roll && existingStudent.batch?.program) {
    finalRollNumber = await generateRollNumber(
       existingStudent.batch.program.shortName,
       new Date(existingStudent.admissionDate)
    );
  }

  const updatedStudent = await db.$transaction(async (tx) => {
    if (fullName !== undefined || phone !== undefined || dateOfBirth !== undefined || gender !== undefined || bloodGroup !== undefined || religion !== undefined) {
       await tx.profile.update({
         where: { id: existingStudent.profileId },
         data: {
           ...(fullName !== undefined && { fullName }),
           ...(phone !== undefined && { phone }),
           ...(dateOfBirth !== undefined && { dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null }),
           ...(gender !== undefined && { gender }),
           ...(bloodGroup !== undefined && { bloodGroup }),
           ...(religion !== undefined && { religion }),
         }
       });
    }

    return await tx.student.update({
      where: { id: studentId },
      data: {
        ...(status !== undefined && { status }),
        ...(finalRollNumber !== undefined && { rollNumber: finalRollNumber }),
      },
      include: {
        profile: true,
        batch: { include: { program: true } },
      }
    });
  });

  return c.json({ success: true, data: updatedStudent });
});

// ---- DELETE /admin/students/:id ----
adminStudents.delete('/:id', requirePermission('students:write'), async (c) => {
  const studentId = c.req.param('id');

  const student = await db.student.findUnique({
    where: { id: studentId },
    select: { profileId: true, profile: { select: { userId: true } } },
  });

  if (!student) {
    return c.json({ success: false, error: 'Student not found' }, 404);
  }

  await db.$transaction(async (tx) => {
    // Delete student record first (references profile)
    await tx.student.delete({ where: { id: studentId } });
    // Delete profile (references user)
    await tx.profile.delete({ where: { id: student.profileId } });
    // Delete user account
    await tx.user.delete({ where: { id: student.profile.userId } });
  });

  return c.json({ success: true, message: 'Student deleted successfully' });
});

export default adminStudents;
