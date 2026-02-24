import { Hono } from 'hono';
import { db } from '../../lib/db';
import { requireAuth } from '../../middleware/auth';
import { requirePermission } from '../../middleware/rbac';

const adminDashboard = new Hono();

// Note: Ensure users with standard roles admin/etc have dashboard:read or adjust RBAC appropriately
adminDashboard.use('*', requireAuth);

adminDashboard.get('/stats', async (c) => {
  try {
    const [totalLeads, totalApplications, totalStudents, revenueData] = await Promise.all([
      db.lead.count(),
      db.application.count(),
      db.student.count(),
      db.payment.aggregate({
        _sum: { amount: true },
        where: { status: 'SUCCESS' },
      }),
    ]);

    const revenue = revenueData._sum.amount ? Number(revenueData._sum.amount) : 0;
    
    // Format revenue as Lakhs (e.g., ₹24.5L)
    const formattedRevenue = revenue >= 100000 
      ? `₹${(revenue / 100000).toFixed(1)}L` 
      : `₹${revenue.toLocaleString('en-IN')}`;

    return c.json({
      success: true,
      data: {
        totalLeads,
        totalApplications,
        totalStudents,
        revenue: formattedRevenue,
      }
    });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch dashboard stats' }, 500);
  }
});

adminDashboard.get('/analytics/revenue', async (c) => {
  try {
    // Generate revenue grouped by month for the last 6 months
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    sixMonthsAgo.setDate(1);

    const payments = await db.payment.findMany({
      where: {
        status: 'SUCCESS',
        createdAt: { gte: sixMonthsAgo },
      },
      select: { amount: true, createdAt: true },
    });

    const monthlyData: Record<string, number> = {};
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

    // Initialize last 6 months to 0
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(d.getMonth() - i);
      monthlyData[`${months[d.getMonth()]} ${d.getFullYear().toString().slice(2)}`] = 0;
    }

    payments.forEach(p => {
      const key = `${months[p.createdAt.getMonth()]} ${p.createdAt.getFullYear().toString().slice(2)}`;
      if (monthlyData[key] !== undefined) {
        monthlyData[key] += Number(p.amount);
      }
    });

    const data = Object.entries(monthlyData).map(([month, revenue]) => ({ month, revenue }));
    
    return c.json({ success: true, data });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch revenue analytics' }, 500);
  }
});

adminDashboard.get('/analytics/applications', async (c) => {
  try {
    const apps = await db.application.groupBy({
      by: ['status'],
      _count: { id: true },
    });
    const data = apps.map(a => ({ status: a.status, count: a._count.id }));
    return c.json({ success: true, data });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch applications analytics' }, 500);
  }
});

adminDashboard.get('/analytics/leads', async (c) => {
  try {
    const leads = await db.lead.groupBy({
      by: ['status'],
      _count: { id: true },
    });
    const data = leads.map(l => ({ status: l.status, count: l._count.id }));
    return c.json({ success: true, data });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch leads analytics' }, 500);
  }
});

adminDashboard.get('/analytics/students', async (c) => {
  try {
    const studentsByProgram = await db.student.findMany({
      where: { status: 'ACTIVE' },
      select: {
        profileId: true,
        batch: {
          select: {
            program: {
              select: {
                shortName: true,
              }
            }
          }
        }
      }
    });

    const programCounts: Record<string, number> = {};
    studentsByProgram.forEach(s => {
      const progName = s.batch?.program?.shortName || 'Unknown';
      programCounts[progName] = (programCounts[progName] || 0) + 1;
    });

    const data = Object.entries(programCounts).map(([program, count]) => ({ program, count }));
    return c.json({ success: true, data });
  } catch (error: any) {
    return c.json({ success: false, error: 'Failed to fetch students analytics' }, 500);
  }
});

export default adminDashboard;
