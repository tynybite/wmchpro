import { headers } from 'next/headers';
import dynamic from 'next/dynamic';
import { api, getServerToken } from '@/lib/api-client';
import Link from 'next/link';
import {
  Users, FileText, GraduationCap, Target,
  TrendingUp, CreditCard, ArrowUpRight,
} from 'lucide-react';

const ChartSkeleton = () => (
  <div className="bg-surface rounded-xl border border-border p-5 h-[300px] animate-pulse" />
);

const RevenueChart = dynamic(() => import('./_components/RevenueChart').then(m => m.RevenueChart), { loading: ChartSkeleton });
const ApplicationsChart = dynamic(() => import('./_components/ApplicationsChart').then(m => m.ApplicationsChart), { loading: ChartSkeleton });
const LeadsPieChart = dynamic(() => import('./_components/LeadsPieChart').then(m => m.LeadsPieChart), { loading: ChartSkeleton });
const StudentsChart = dynamic(() => import('./_components/StudentsChart').then(m => m.StudentsChart), { loading: ChartSkeleton });
const AttendanceRadarChart = dynamic(() => import('./_components/AttendanceRadarChart').then(m => m.AttendanceRadarChart), { loading: ChartSkeleton });
const FeeCollectionChart = dynamic(() => import('./_components/FeeCollectionChart').then(m => m.FeeCollectionChart), { loading: ChartSkeleton });
const EnrollmentTrendChart = dynamic(() => import('./_components/EnrollmentTrendChart').then(m => m.EnrollmentTrendChart), { loading: ChartSkeleton });
const ExamPerformanceChart = dynamic(() => import('./_components/ExamPerformanceChart').then(m => m.ExamPerformanceChart), { loading: ChartSkeleton });

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  icon: React.ReactNode;
  trend?: 'up' | 'down';
}

function StatCard({ title, value, change, icon, trend }: StatCardProps) {
  return (
    <div className="bg-surface rounded-xl border border-border p-5 hover:shadow-card transition-shadow duration-300">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted font-medium">{title}</p>
          <p className="text-2xl font-display font-bold text-foreground mt-1">{value}</p>
          {change && (
            <p className={`text-xs mt-2 flex items-center gap-1 ${trend === 'up' ? 'text-success' : 'text-error'}`}>
              <TrendingUp className={`h-3 w-3 ${trend === 'down' ? 'rotate-180' : ''}`} />
              {change}
            </p>
          )}
        </div>
        <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center text-primary-500">
          {icon}
        </div>
      </div>
    </div>
  );
}


export default async function AdminDashboard() {
  const headersList = await headers();
  const userRole = headersList.get('x-user-role') ?? 'ADMIN';
  const token = await getServerToken();

  const res = await api.get('/admin/dashboard/stats', token ? {
    headers: { Authorization: `Bearer ${token}` }
  } : undefined);
  
  const stats = (res.success && res.data ? res.data : {
    totalLeads: 0,
    totalApplications: 0,
    totalStudents: 0,
    revenue: '₹0',
    leadsThisWeek: 0,
    pendingApplications: 0,
    revenueThisMonth: '₹0',
  }) as {
    totalLeads: number;
    totalApplications: number;
    totalStudents: number;
    revenue: string;
    leadsThisWeek: number;
    pendingApplications: number;
    revenueThisMonth: string;
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-foreground">
          {userRole === 'MODERATOR' ? 'Admissions Dashboard' : 'Admin Dashboard'}
        </h1>
        <p className="text-muted text-sm mt-1">
          Welcome back. Here&apos;s what&apos;s happening today.
        </p>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          title="Total Leads"
          value={stats.totalLeads}
          change={stats.leadsThisWeek > 0 ? `+${stats.leadsThisWeek} this week` : undefined}
          icon={<Target className="h-5 w-5" />}
          trend="up"
        />
        <StatCard
          title="Applications"
          value={stats.totalApplications}
          change={stats.pendingApplications > 0 ? `${stats.pendingApplications} pending` : undefined}
          icon={<FileText className="h-5 w-5" />}
          trend="up"
        />
        {userRole === 'ADMIN' && (
          <>
            <StatCard
              title="Enrolled Students"
              value={stats.totalStudents}
              icon={<GraduationCap className="h-5 w-5" />}
            />
            <StatCard
              title="Revenue"
              value={stats.revenue}
              change={stats.revenueThisMonth !== '₹0' ? `+${stats.revenueThisMonth} this month` : undefined}
              icon={<CreditCard className="h-5 w-5" />}
              trend="up"
            />
          </>
        )}
      </div>

      {/* Analytics Charts — Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-6 mb-6">
        <div className="xl:col-span-1">
          <RevenueChart />
        </div>
        <div className="xl:col-span-1">
          <ApplicationsChart />
        </div>
        <div className="xl:col-span-1">
          <LeadsPieChart />
        </div>
        <div className="xl:col-span-1">
          <StudentsChart />
        </div>
      </div>

      {/* Analytics Charts — Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-4 gap-6 mb-8">
        <div className="xl:col-span-1">
          <AttendanceRadarChart />
        </div>
        <div className="xl:col-span-1">
          <FeeCollectionChart />
        </div>
        <div className="xl:col-span-1">
          <EnrollmentTrendChart />
        </div>
        <div className="xl:col-span-1">
          <ExamPerformanceChart />
        </div>
      </div>

      {/* Quick Actions */}
      <div className="bg-surface rounded-xl border border-border p-6">
        <h2 className="font-display font-semibold text-lg mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <Link
            href="/admin/leads"
            className="flex items-center gap-3 p-4 rounded-lg border border-border hover:border-primary-300 hover:bg-primary-50/50 transition-all group"
          >
            <Target className="h-5 w-5 text-primary-500" />
            <div>
              <p className="font-medium text-sm">Manage Leads</p>
              <p className="text-xs text-muted">View and manage incoming leads</p>
            </div>
            <ArrowUpRight className="h-4 w-4 ml-auto text-muted group-hover:text-primary-500 transition-colors" />
          </Link>
          <Link
            href="/admin/applications"
            className="flex items-center gap-3 p-4 rounded-lg border border-border hover:border-primary-300 hover:bg-primary-50/50 transition-all group"
          >
            <FileText className="h-5 w-5 text-primary-500" />
            <div>
              <p className="font-medium text-sm">Review Applications</p>
              <p className="text-xs text-muted">Process pending applications</p>
            </div>
            <ArrowUpRight className="h-4 w-4 ml-auto text-muted group-hover:text-primary-500 transition-colors" />
          </Link>
          {userRole === 'ADMIN' && (
            <Link
              href="/admin/students"
              className="flex items-center gap-3 p-4 rounded-lg border border-border hover:border-primary-300 hover:bg-primary-50/50 transition-all group"
            >
              <GraduationCap className="h-5 w-5 text-primary-500" />
              <div>
                <p className="font-medium text-sm">Student Records</p>
                <p className="text-xs text-muted">View all enrolled students</p>
              </div>
              <ArrowUpRight className="h-4 w-4 ml-auto text-muted group-hover:text-primary-500 transition-colors" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
