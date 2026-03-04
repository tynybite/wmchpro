import { Hono } from 'hono';
import { db } from '../../lib/db';
import { redis } from '../../lib/redis';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminDashboard = new Hono();

adminDashboard.use('*', requireAuth);

// ── Helper ──────────────────────────────────────────────────────
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function startOfWeek() {
  const d = new Date();
  d.setDate(d.getDate() - 7);
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfMonth() {
  const d = new Date();
  d.setDate(1);
  d.setHours(0, 0, 0, 0);
  return d;
}

function formatRevenue(amount: number) {
  return amount >= 100000
    ? `₹${(amount / 100000).toFixed(1)}L`
    : `₹${amount.toLocaleString('en-IN')}`;
}

// ── /stats (enhanced with real deltas) ──────────────────────────
adminDashboard.get('/stats', async (c) => {
  try {
    // Serve from cache if available (5-min TTL)
    if (redis) {
      const cached = await redis.get('cache:dashboard:stats');
      if (cached) return c.json(JSON.parse(cached));
    }

    const now = new Date();
    const weekAgo = startOfWeek();
    const monthStart = startOfMonth();

    const [
      totalLeads,
      totalApplications,
      totalStudents,
      revenueAll,
      leadsThisWeek,
      pendingApplications,
      revenueThisMonth,
    ] = await Promise.all([
      db.lead.count(),
      db.application.count(),
      db.student.count(),
      db.payment.aggregate({ _sum: { amount: true }, where: { status: 'SUCCESS' } }),
      db.lead.count({ where: { createdAt: { gte: weekAgo } } }),
      db.application.count({ where: { status: { in: ['SUBMITTED', 'REVIEWING'] } } }),
      db.payment.aggregate({
        _sum: { amount: true },
        where: { status: 'SUCCESS', createdAt: { gte: monthStart } },
      }),
    ]);

    const revenue = revenueAll._sum.amount ? Number(revenueAll._sum.amount) : 0;
    const monthlyRev = revenueThisMonth._sum.amount ? Number(revenueThisMonth._sum.amount) : 0;

    const payload = {
      success: true,
      data: {
        totalLeads,
        totalApplications,
        totalStudents,
        revenue: formatRevenue(revenue),
        leadsThisWeek,
        pendingApplications,
        revenueThisMonth: formatRevenue(monthlyRev),
      },
    };

    if (redis) await redis.set('cache:dashboard:stats', JSON.stringify(payload), 'EX', 300); // 5 min

    return c.json(payload);
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch dashboard stats' }, 500);
  }
});

// ── 1. Revenue (Area) ───────────────────────────────────────────
adminDashboard.get('/analytics/revenue', async (c) => {
  try {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    sixMonthsAgo.setDate(1);

    const payments = await db.payment.findMany({
      where: { status: 'SUCCESS', createdAt: { gte: sixMonthsAgo } },
      select: { amount: true, createdAt: true },
    });

    const monthlyData: Record<string, number> = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      monthlyData[`${MONTHS[d.getMonth()]} ${d.getFullYear().toString().slice(2)}`] = 0;
    }

    payments.forEach((p) => {
      const key = `${MONTHS[p.createdAt.getMonth()]} ${p.createdAt.getFullYear().toString().slice(2)}`;
      if (monthlyData[key] !== undefined) monthlyData[key] += Number(p.amount);
    });

    return c.json({ success: true, data: Object.entries(monthlyData).map(([month, revenue]) => ({ month, revenue })) });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch revenue analytics' }, 500);
  }
});

// ── 2. Applications (Horizontal Bar) ───────────────────────────
adminDashboard.get('/analytics/applications', async (c) => {
  try {
    const apps = await db.application.groupBy({ by: ['status'], _count: { id: true } });
    return c.json({ success: true, data: apps.map((a) => ({ status: a.status, count: a._count.id })) });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch applications analytics' }, 500);
  }
});

// ── 3. Leads (Donut) ───────────────────────────────────────────
adminDashboard.get('/analytics/leads', async (c) => {
  try {
    const leads = await db.lead.groupBy({ by: ['status'], _count: { id: true } });
    return c.json({ success: true, data: leads.map((l) => ({ status: l.status, count: l._count.id })) });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch leads analytics' }, 500);
  }
});

// ── 4. Students by Program (Vertical Bar) ──────────────────────
adminDashboard.get('/analytics/students', async (c) => {
  try {
    const students = await db.student.findMany({
      where: { status: 'ACTIVE', batchId: { not: null } },
      select: { profileId: true, batch: { select: { program: { select: { shortName: true } } } } },
    });

    const counts: Record<string, number> = {};
    students.forEach((s) => {
      const name = s.batch?.program?.shortName;
      if (name) counts[name] = (counts[name] || 0) + 1;
    });

    return c.json({ success: true, data: Object.entries(counts).map(([program, count]) => ({ program, count })) });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch students analytics' }, 500);
  }
});

// ── 5. Attendance Rates by Subject (Radar) ─────────────────────
adminDashboard.get('/analytics/attendance', async (c) => {
  try {
    const subjects = await db.subject.findMany({ select: { id: true, name: true, code: true } });

    const data = await Promise.all(
      subjects.slice(0, 8).map(async (subj) => {
        const total = await db.attendance.count({ where: { subjectId: subj.id } });
        const present = await db.attendance.count({ where: { subjectId: subj.id, status: 'PRESENT' } });
        return {
          subject: subj.code || subj.name.slice(0, 12),
          rate: total > 0 ? Math.round((present / total) * 100) : 0,
          fullMark: 100,
        };
      }),
    );

    return c.json({ success: true, data });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch attendance analytics' }, 500);
  }
});

// ── 6. Fee Collection (Stacked Bar) ────────────────────────────
adminDashboard.get('/analytics/fees', async (c) => {
  try {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    sixMonthsAgo.setDate(1);

    // Use successful payments for "paid" and installments for "pending"
    const payments = await db.payment.findMany({
      where: { status: 'SUCCESS', createdAt: { gte: sixMonthsAgo } },
      select: { amount: true, createdAt: true },
    });

    const monthly: Record<string, { paid: number; pending: number }> = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      monthly[`${MONTHS[d.getMonth()]} ${d.getFullYear().toString().slice(2)}`] = { paid: 0, pending: 0 };
    }

    payments.forEach((p) => {
      const key = `${MONTHS[p.createdAt.getMonth()]} ${p.createdAt.getFullYear().toString().slice(2)}`;
      if (monthly[key]) {
        monthly[key].paid += Number(p.amount);
      }
    });

    // Get pending amounts from active installments
    const pendingInstallments = await db.installment.findMany({
      where: { status: { in: ['PENDING', 'OVERDUE'] as any }, dueDate: { gte: sixMonthsAgo } },
      select: { amount: true, paidAmount: true, dueDate: true },
    });

    pendingInstallments.forEach((inst) => {
      const key = `${MONTHS[inst.dueDate.getMonth()]} ${inst.dueDate.getFullYear().toString().slice(2)}`;
      if (monthly[key]) {
        monthly[key].pending += Math.max(0, Number(inst.amount) - Number(inst.paidAmount));
      }
    });

    return c.json({
      success: true,
      data: Object.entries(monthly).map(([month, vals]) => ({ month, ...vals })),
    });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch fee analytics' }, 500);
  }
});

// ── 7. Enrollment Trend (Line) ─────────────────────────────────
adminDashboard.get('/analytics/enrollments', async (c) => {
  try {
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    sixMonthsAgo.setDate(1);

    const students = await db.student.findMany({
      where: { createdAt: { gte: sixMonthsAgo } },
      select: { createdAt: true },
    });

    const monthly: Record<string, number> = {};
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      monthly[`${MONTHS[d.getMonth()]} ${d.getFullYear().toString().slice(2)}`] = 0;
    }

    students.forEach((s) => {
      const key = `${MONTHS[s.createdAt.getMonth()]} ${s.createdAt.getFullYear().toString().slice(2)}`;
      if (monthly[key] !== undefined) monthly[key]++;
    });

    return c.json({
      success: true,
      data: Object.entries(monthly).map(([month, enrolled]) => ({ month, enrolled })),
    });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch enrollment analytics' }, 500);
  }
});

// ── 8. Exam Performance (Radial Bar) ───────────────────────────
adminDashboard.get('/analytics/exams', async (c) => {
  try {
    const examTypes = ['INTERNAL', 'EXTERNAL', 'PRACTICAL'] as const;
    const data = await Promise.all(
      examTypes.map(async (type) => {
        const exams = await db.exam.findMany({
          where: { examType: type },
          select: { id: true, maxMarks: true },
        });

        if (exams.length === 0) return { type, average: 0, fullMark: 100 };

        const results = await db.examResult.findMany({
          where: { examId: { in: exams.map((e) => e.id) } },
          select: { marksObtained: true, examId: true },
        });

        if (results.length === 0) return { type, average: 0, fullMark: 100 };

        const examMaxMap = new Map(exams.map((e) => [e.id, e.maxMarks]));
        let totalPct = 0;
        results.forEach((r) => {
          const max = examMaxMap.get(r.examId) || 100;
          totalPct += (Number(r.marksObtained) / max) * 100;
        });

        return { type, average: Math.round(totalPct / results.length), fullMark: 100 };
      }),
    );

    return c.json({ success: true, data });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch exam analytics' }, 500);
  }
});

export default adminDashboard;
