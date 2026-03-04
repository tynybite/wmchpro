import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth, getUser } from '../../middleware/auth';
import { requireRole } from '../../middleware/rbac';

const teacherSubjects = new Hono();
teacherSubjects.use('*', requireAuth, requireRole('TEACHER', 'ADMIN'));

// GET /teacher/subjects — subjects assigned to this faculty
teacherSubjects.get('/', async (c) => {
  const user = getUser(c);

  const profile = await db.profile.findUnique({ where: { userId: user.userId } });
  if (!profile) return c.json({ success: false, error: 'Profile not found' }, 404);

  const faculty = await db.faculty.findUnique({ where: { profileId: profile.id } });
  if (!faculty) return c.json({ success: false, error: 'Faculty record not found' }, 404);

  const assignments = await db.facultySubject.findMany({
    where: { facultyId: faculty.id },
    include: {
      subject: {
        include: { program: { select: { name: true, shortName: true } } },
      },
      batch: {
        include: { _count: { select: { students: true } } },
      },
    },
  });

  // Group by subject
  const subjectMap = new Map<string, {
    id: string;
    name: string;
    code: string;
    semester: number;
    credits: number;
    program: string;
    programShort: string;
    batches: { id: string; name: string; studentCount: number }[];
  }>();

  for (const a of assignments) {
    const existing = subjectMap.get(a.subjectId);
    const batchInfo = { id: a.batchId, name: a.batch.name, studentCount: a.batch._count.students };

    if (existing) {
      existing.batches.push(batchInfo);
    } else {
      subjectMap.set(a.subjectId, {
        id: a.subject.id,
        name: a.subject.name,
        code: a.subject.code,
        semester: a.subject.semester,
        credits: a.subject.credits,
        program: a.subject.program.name,
        programShort: a.subject.program.shortName,
        batches: [batchInfo],
      });
    }
  }

  return c.json({
    success: true,
    data: Array.from(subjectMap.values()),
  });
});

export default teacherSubjects;
