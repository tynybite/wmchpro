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

export default adminDashboard;
