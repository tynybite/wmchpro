import { Hono } from 'hono';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
const { hash } = bcrypt;
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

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
      include: {
        profile: { select: { fullName: true, phone: true, avatarUrl: true } },
        batch: { select: { name: true, program: { select: { shortName: true } } } },
      },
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
      profile: true,
      batch: { include: { program: true } },
      attendance: { take: 30, orderBy: { date: 'desc' } },
      feeLedger: { include: { feeStructure: true } },
      examResults: { include: { exam: { include: { subject: true } } } },
    },
  });

  if (!student) {
    return c.json({ success: false, error: 'Student not found' }, 404);
  }

  return c.json({ success: true, data: student });
});

// ---- POST /admin/students (create student + user) ----
const createStudentSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(1),
  phone: z.string().optional(),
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
      },
    });

    // Create profile
    const profile = await tx.profile.create({
      data: {
        userId: user.id,
        fullName: data.fullName,
        phone: data.phone,
      },
    });

    // Create student record
    const student = await tx.student.create({
      data: {
        profileId: profile.id,
        batchId: data.batchId,
        enrollmentNumber: data.enrollmentNumber,
        rollNumber: data.rollNumber,
        admissionDate: new Date(data.admissionDate),
        applicationId: data.applicationId,
      },
    });

    return { ...student, profile, user: { id: user.id, email: user.email } };
  });

  return c.json({ success: true, data: student }, 201);
});

export default adminStudents;
