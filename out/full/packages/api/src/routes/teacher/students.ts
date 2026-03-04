import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';

const teacherStudents = new Hono();
teacherStudents.use('*', requireAuth, requireRole('TEACHER', 'ADMIN'));

// GET /teacher/students - Search students by name or roll number (Paginated)
teacherStudents.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Math.min(Number(c.req.query('limit') || 50), 50);
  const search = c.req.query('search') || '';

  const where: any = {};
  if (search) {
    where.OR = [
      { rollNumber: { contains: search } },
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

// GET /teacher/students/:id - View profile
teacherStudents.get('/:id', async (c) => {
  const studentId = c.req.param('id');
  
  const student = await db.student.findUnique({
    where: { id: studentId },
    include: {
      profile: {
        include: { user: { select: { email: true } } }
      },
      batch: {
        include: { program: true }
      },
      application: true,
      attendance: {
        orderBy: { date: 'desc' },
        take: 30
      },
      bookIssues: true,
      examResults: {
        include: { exam: { include: { subject: true } } }
      }
    }
  });

  if (!student) {
    return c.json({ success: false, error: 'Student not found' }, 404);
  }

  return c.json({ success: true, data: student });
});

export default teacherStudents;
