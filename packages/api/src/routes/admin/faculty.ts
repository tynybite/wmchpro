import { Hono } from 'hono';
import { z } from 'zod';
import bcrypt from 'bcryptjs';
const { hash } = bcrypt;
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminFaculty = new Hono();
adminFaculty.use('*', requireAuth, requirePermission('faculty:read'));

// ---- GET /admin/faculty ----
adminFaculty.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);

  const [data, total] = await Promise.all([
    db.faculty.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        profile: { select: { fullName: true, phone: true, avatarUrl: true } },
      },
      skip: (page - 1) * limit,
      take: limit,
    }),
    db.faculty.count()
  ]);

  return c.json({ 
    success: true, 
    data,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
  });
});

// ---- GET /admin/faculty/:id ----
adminFaculty.get('/:id', async (c) => {
  const faculty = await db.faculty.findUnique({
    where: { id: c.req.param('id') },
    include: { profile: true, facultySubjects: { include: { subject: true, batch: true } } },
  });

  if (!faculty) return c.json({ success: false, error: 'Faculty not found' }, 404);
  return c.json({ success: true, data: faculty });
});

// ---- POST /admin/faculty ----
const createFacultySchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  fullName: z.string().min(1),
  phone: z.string().optional(),
  department: z.string(),
  designation: z.string(),
  qualifications: z.array(z.record(z.unknown())).default([]),
  bio: z.string().optional(),
});

adminFaculty.post('/', requirePermission('faculty:write'), async (c) => {
  const body = await c.req.json();
  const result = createFacultySchema.safeParse(body);
  if (!result.success) return c.json({ success: false, errors: result.error.flatten() }, 400);

  const data = result.data;
  const hashedPassword = await hash(data.password, 12);
  const slug = data.fullName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

  const faculty = await db.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { email: data.email, hashedPassword, role: 'TEACHER', emailVerified: true, twoFactorEmailEnabled: true },
    });
    const profile = await tx.profile.create({
      data: { userId: user.id, fullName: data.fullName, phone: data.phone },
    });
    return tx.faculty.create({
      data: {
        profileId: profile.id,
        department: data.department,
        designation: data.designation,
        qualifications: data.qualifications as any,
        bio: data.bio,
        slug,
      },
    });
  });

  return c.json({ success: true, data: faculty }, 201);
});

export default adminFaculty;
