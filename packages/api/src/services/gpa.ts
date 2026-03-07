import { db } from '../lib/db';

// ============================================================
// Standard 10-Point Indian Medical College Grade Scale
// ============================================================

interface GradeResult {
  grade: string;
  gradePoint: number;
  description: string;
}

interface SGPAResult {
  sgpa: number;
  totalCredits: number;
  totalGradePoints: number;
}

// Default 10-point grade scale
const DEFAULT_GRADE_SCALE: { grade: string; min: number; max: number; gp: number; desc: string }[] = [
  { grade: 'O',  min: 90, max: 100, gp: 10.0, desc: 'Outstanding' },
  { grade: 'A+', min: 80, max: 89.99, gp: 9.0, desc: 'Excellent' },
  { grade: 'A',  min: 70, max: 79.99, gp: 8.0, desc: 'Very Good' },
  { grade: 'B+', min: 60, max: 69.99, gp: 7.0, desc: 'Good' },
  { grade: 'B',  min: 55, max: 59.99, gp: 6.0, desc: 'Above Average' },
  { grade: 'C',  min: 50, max: 54.99, gp: 5.0, desc: 'Average' },
  { grade: 'D',  min: 40, max: 49.99, gp: 4.0, desc: 'Pass' },
  { grade: 'F',  min: 0,  max: 39.99, gp: 0.0, desc: 'Fail' },
];

/**
 * Get the active grade scale entries from DB, or fall back to the default.
 */
export async function getActiveGradeScale() {
  const scale = await db.gradeScale.findFirst({
    where: { isDefault: true, isActive: true },
    include: { entries: { orderBy: { minPercentage: 'desc' } } },
  });

  if (scale && scale.entries.length > 0) {
    return scale.entries.map((e) => ({
      grade: e.grade,
      min: e.minPercentage,
      max: e.maxPercentage,
      gp: e.gradePoint,
      desc: e.description || '',
    }));
  }

  return DEFAULT_GRADE_SCALE;
}

/**
 * Calculate a grade from percentage using the provided scale entries.
 */
export function calculateGrade(
  percentage: number,
  scaleEntries: typeof DEFAULT_GRADE_SCALE,
): GradeResult {
  for (const entry of scaleEntries) {
    if (percentage >= entry.min && percentage <= entry.max) {
      return { grade: entry.grade, gradePoint: entry.gp, description: entry.desc };
    }
  }
  // Fallback to Fail
  return { grade: 'F', gradePoint: 0, description: 'Fail' };
}

/**
 * Calculate percentage from marks.
 */
export function calculatePercentage(marksObtained: number, maxMarks: number): number {
  if (maxMarks <= 0) return 0;
  return Math.round((marksObtained / maxMarks) * 10000) / 100; // 2 decimal places
}

/**
 * Bulk-compute grades for all results of an exam.
 * Updates the ExamResult records in the database.
 */
export async function applyGradeScale(examId: string) {
  const exam = await db.exam.findUnique({
    where: { id: examId },
    include: { results: true },
  });

  if (!exam || exam.results.length === 0) return;

  const scaleEntries = await getActiveGradeScale();

  const updates = exam.results.map((result) => {
    const pct = calculatePercentage(result.marksObtained, exam.maxMarks);
    const gradeResult = calculateGrade(pct, scaleEntries);

    return db.examResult.update({
      where: { id: result.id },
      data: {
        percentage: pct,
        grade: gradeResult.grade,
        gradePoint: gradeResult.gradePoint,
      },
    });
  });

  await db.$transaction(updates);
}

/**
 * Calculate SGPA (Semester Grade Point Average) for a student in a specific semester.
 * SGPA = Σ(credit × gradePoint) / Σ(credit)
 */
export async function calculateSGPA(
  studentId: string,
  semester: number,
): Promise<SGPAResult | null> {
  const results = await db.examResult.findMany({
    where: {
      studentId,
      exam: {
        isPublished: true,
        subject: { semester },
      },
    },
    include: {
      exam: {
        include: { subject: { select: { credits: true } } },
      },
    },
  });

  if (results.length === 0) return null;

  let totalCredits = 0;
  let weightedGP = 0;

  for (const r of results) {
    const credits = r.exam.subject.credits;
    const gp = r.gradePoint ?? 0;
    totalCredits += credits;
    weightedGP += credits * gp;
  }

  if (totalCredits === 0) return null;

  return {
    sgpa: Math.round((weightedGP / totalCredits) * 100) / 100,
    totalCredits,
    totalGradePoints: weightedGP,
  };
}

/**
 * Calculate CGPA across all semesters for a student.
 * CGPA = Σ(all semester credits × gradePoints) / Σ(all credits)
 */
export async function calculateCGPA(studentId: string): Promise<{
  cgpa: number;
  totalCredits: number;
  semesterResults: { semester: number; sgpa: number; credits: number }[];
} | null> {
  const results = await db.examResult.findMany({
    where: {
      studentId,
      exam: { isPublished: true },
    },
    include: {
      exam: {
        include: { subject: { select: { credits: true, semester: true } } },
      },
    },
  });

  if (results.length === 0) return null;

  // Group by semester
  const semesterMap = new Map<number, { totalCredits: number; weightedGP: number }>();

  for (const r of results) {
    const sem = r.exam.subject.semester;
    const credits = r.exam.subject.credits;
    const gp = r.gradePoint ?? 0;

    if (!semesterMap.has(sem)) {
      semesterMap.set(sem, { totalCredits: 0, weightedGP: 0 });
    }
    const entry = semesterMap.get(sem)!;
    entry.totalCredits += credits;
    entry.weightedGP += credits * gp;
  }

  let grandTotalCredits = 0;
  let grandWeightedGP = 0;
  const semesterResults: { semester: number; sgpa: number; credits: number }[] = [];

  for (const [sem, data] of Array.from(semesterMap.entries()).sort((a, b) => a[0] - b[0])) {
    const sgpa = data.totalCredits > 0 ? Math.round((data.weightedGP / data.totalCredits) * 100) / 100 : 0;
    semesterResults.push({ semester: sem, sgpa, credits: data.totalCredits });
    grandTotalCredits += data.totalCredits;
    grandWeightedGP += data.weightedGP;
  }

  const cgpa = grandTotalCredits > 0
    ? Math.round((grandWeightedGP / grandTotalCredits) * 100) / 100
    : 0;

  return { cgpa, totalCredits: grandTotalCredits, semesterResults };
}

/**
 * Seed the default grade scale if none exists.
 */
export async function seedDefaultGradeScale() {
  const existing = await db.gradeScale.findFirst({ where: { isDefault: true } });
  if (existing) return existing;

  return db.gradeScale.create({
    data: {
      name: 'WMCH 10-Point Scale',
      isDefault: true,
      isActive: true,
      entries: {
        create: DEFAULT_GRADE_SCALE.map((e) => ({
          grade: e.grade,
          minPercentage: e.min,
          maxPercentage: e.max,
          gradePoint: e.gp,
          description: e.desc,
        })),
      },
    },
    include: { entries: true },
  });
}
