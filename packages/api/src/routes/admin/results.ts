import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';
import { calculateSGPA, calculateCGPA } from '../../services/gpa';

const adminResults = new Hono();
adminResults.use('*', requireAuth, requirePermission('exams:read'));

// GET /admin/results — Browse all results with filters
adminResults.get('/', async (c) => {
  const page = Number(c.req.query('page') ?? 1);
  const limit = Number(c.req.query('limit') ?? 50);
  const batchId = c.req.query('batchId');
  const semester = c.req.query('semester');
  const subjectId = c.req.query('subjectId');
  const studentId = c.req.query('studentId');
  const examType = c.req.query('examType');
  const search = c.req.query('search');

  const where: any = {
    exam: { isPublished: true },
  };

  if (batchId) where.exam.batchId = batchId;
  if (subjectId) where.exam.subjectId = subjectId;
  if (examType) where.exam.examType = examType;
  if (semester) where.exam = { ...where.exam, subject: { semester: parseInt(semester) } };
  if (studentId) where.studentId = studentId;
  if (search) {
    where.student = {
      OR: [
        { profile: { fullName: { contains: search } } },
        { rollNumber: { contains: search } },
        { enrollmentNumber: { contains: search } },
      ],
    };
  }

  const [data, total] = await Promise.all([
    db.examResult.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      include: {
        student: {
          include: {
            profile: { select: { fullName: true } },
          },
        },
        exam: {
          include: {
            subject: { select: { name: true, code: true, semester: true, credits: true } },
            batch: { select: { name: true } },
          },
        },
      },
      orderBy: [
        { exam: { subject: { semester: 'asc' } } },
        { exam: { date: 'desc' } },
      ],
    }),
    db.examResult.count({ where }),
  ]);

  const results = data.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    studentName: r.student.profile.fullName,
    rollNumber: r.student.rollNumber,
    enrollmentNumber: r.student.enrollmentNumber,
    subjectName: r.exam.subject.name,
    subjectCode: r.exam.subject.code,
    semester: r.exam.subject.semester,
    credits: r.exam.subject.credits,
    batchName: r.exam.batch.name,
    examType: r.exam.examType,
    examDate: r.exam.date,
    maxMarks: r.exam.maxMarks,
    marksObtained: r.marksObtained,
    percentage: r.percentage,
    grade: r.grade,
    gradePoint: r.gradePoint,
    remarks: r.remarks,
  }));

  return c.json({
    success: true,
    data: results,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

// GET /admin/results/analytics — Aggregate analytics
adminResults.get('/analytics', async (c) => {
  const batchId = c.req.query('batchId');
  const semester = c.req.query('semester');

  const examWhere: any = { isPublished: true };
  if (batchId) examWhere.batchId = batchId;
  if (semester) examWhere.subject = { semester: parseInt(semester) };

  const resultWhere: any = { exam: examWhere };

  const allResults = await db.examResult.findMany({
    where: resultWhere,
    include: {
      exam: {
        include: {
          subject: { select: { name: true, code: true, semester: true, credits: true } },
          batch: { select: { name: true } },
        },
      },
    },
  });

  if (allResults.length === 0) {
    return c.json({
      success: true,
      data: {
        totalResults: 0,
        gradeDistribution: [],
        subjectAverages: [],
        passFailRate: { passed: 0, failed: 0, passRate: 0 },
        topPerformers: [],
        bottomPerformers: [],
      },
    });
  }

  // Grade distribution
  const gradeCountMap: Record<string, number> = {};
  let passCount = 0;
  let failCount = 0;

  for (const r of allResults) {
    const grade = r.grade || 'N/A';
    gradeCountMap[grade] = (gradeCountMap[grade] || 0) + 1;
    if (grade === 'F') failCount++;
    else if (grade !== 'N/A') passCount++;
  }

  const gradeDistribution = Object.entries(gradeCountMap)
    .map(([grade, count]) => ({ grade, count }))
    .sort((a, b) => b.count - a.count);

  // Subject-wise averages
  const subjectMap = new Map<string, { name: string; code: string; totalPct: number; count: number }>();
  for (const r of allResults) {
    const key = r.exam.subjectId;
    if (!subjectMap.has(key)) {
      subjectMap.set(key, { name: r.exam.subject.name, code: r.exam.subject.code, totalPct: 0, count: 0 });
    }
    const entry = subjectMap.get(key)!;
    entry.totalPct += r.percentage ?? 0;
    entry.count++;
  }

  const subjectAverages = Array.from(subjectMap.values())
    .map((s) => ({
      subject: s.name,
      code: s.code,
      averagePercentage: Math.round((s.totalPct / s.count) * 100) / 100,
      totalStudents: s.count,
    }))
    .sort((a, b) => b.averagePercentage - a.averagePercentage);

  // Top & bottom performers (by average percentage across all subjects)
  const studentMap = new Map<string, { name: string; rollNumber: string | null; totalPct: number; count: number }>();
  for (const r of allResults) {
    const key = r.studentId;
    if (!studentMap.has(key)) {
      const student = await db.student.findUnique({
        where: { id: key },
        include: { profile: { select: { fullName: true } } },
      });
      studentMap.set(key, {
        name: student?.profile.fullName || 'Unknown',
        rollNumber: student?.rollNumber || null,
        totalPct: 0,
        count: 0,
      });
    }
    const entry = studentMap.get(key)!;
    entry.totalPct += r.percentage ?? 0;
    entry.count++;
  }

  const studentPerformances = Array.from(studentMap.entries())
    .map(([id, s]) => ({
      studentId: id,
      name: s.name,
      rollNumber: s.rollNumber,
      averagePercentage: Math.round((s.totalPct / s.count) * 100) / 100,
      examsAttempted: s.count,
    }))
    .sort((a, b) => b.averagePercentage - a.averagePercentage);

  return c.json({
    success: true,
    data: {
      totalResults: allResults.length,
      gradeDistribution,
      subjectAverages,
      passFailRate: {
        passed: passCount,
        failed: failCount,
        passRate: passCount + failCount > 0 ? Math.round((passCount / (passCount + failCount)) * 10000) / 100 : 0,
      },
      topPerformers: studentPerformances.slice(0, 5),
      bottomPerformers: studentPerformances.slice(-5).reverse(),
    },
  });
});

// GET /admin/results/student/:studentId — Full academic profile
adminResults.get('/student/:studentId', async (c) => {
  const studentId = c.req.param('studentId');

  const student = await db.student.findUnique({
    where: { id: studentId },
    include: {
      profile: { select: { fullName: true, avatarUrl: true } },
      batch: { select: { name: true, program: { select: { name: true, shortName: true } } } },
    },
  });

  if (!student) return c.json({ success: false, error: 'Student not found' }, 404);

  const results = await db.examResult.findMany({
    where: { studentId, exam: { isPublished: true } },
    include: {
      exam: {
        include: {
          subject: { select: { name: true, code: true, semester: true, credits: true } },
        },
      },
    },
    orderBy: [
      { exam: { subject: { semester: 'asc' } } },
      { exam: { date: 'asc' } },
    ],
  });

  // Group by semester
  const semesterMap = new Map<number, any[]>();
  for (const r of results) {
    const sem = r.exam.subject.semester;
    if (!semesterMap.has(sem)) semesterMap.set(sem, []);
    semesterMap.get(sem)!.push({
      subjectName: r.exam.subject.name,
      subjectCode: r.exam.subject.code,
      credits: r.exam.subject.credits,
      examType: r.exam.examType,
      maxMarks: r.exam.maxMarks,
      marksObtained: r.marksObtained,
      percentage: r.percentage,
      grade: r.grade,
      gradePoint: r.gradePoint,
    });
  }

  // Compute SGPA per semester and CGPA
  const cgpaResult = await calculateCGPA(studentId);

  const semesters = Array.from(semesterMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([sem, results]) => {
      const sgpaInfo = cgpaResult?.semesterResults.find((s) => s.semester === sem);
      return {
        semester: sem,
        results,
        sgpa: sgpaInfo?.sgpa ?? null,
        totalCredits: sgpaInfo?.credits ?? null,
      };
    });

  return c.json({
    success: true,
    data: {
      student: {
        id: student.id,
        name: student.profile.fullName,
        rollNumber: student.rollNumber,
        enrollmentNumber: student.enrollmentNumber,
        batchName: student.batch?.name,
        programName: student.batch?.program?.name,
        avatarUrl: student.profile.avatarUrl,
      },
      semesters,
      cgpa: cgpaResult?.cgpa ?? null,
      totalCredits: cgpaResult?.totalCredits ?? null,
    },
  });
});

export default adminResults;
