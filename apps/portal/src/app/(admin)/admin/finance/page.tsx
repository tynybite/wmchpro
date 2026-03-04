import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import Link from 'next/link';
import {
  IndianRupee, TrendingUp, AlertTriangle, ArrowUpRight,
  FileText, CreditCard, PercentSquare, BarChart3, Settings,
} from 'lucide-react';
import { FinanceDashboardClient } from './_components/FinanceDashboardClient';

export const metadata: Metadata = {
  title: 'Finance | WMCH Pro Admin',
  description: 'Finance overview — track collections, outstanding dues, and navigate to all finance modules.',
};

function StatCard({ label, value, sub, icon, color }: { label: string; value: string; sub?: string; icon: React.ReactNode; color: string }) {
  return (
    <div className="bg-surface rounded-xl border border-border p-5 hover:shadow-card transition-shadow duration-300">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-muted font-medium">{label}</p>
          <p className="text-2xl font-display font-bold text-foreground mt-1">{value}</p>
          {sub && <p className="text-xs text-muted mt-2">{sub}</p>}
        </div>
        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${color}`}>
          {icon}
        </div>
      </div>
    </div>
  );
}

const fmt = (n: number) => `₹${n.toLocaleString('en-IN')}`;

const quickActions = [
  { label: 'Fee Packages', desc: 'Create and manage fee structures per program', href: '/admin/finance/settings', icon: <FileText className="h-5 w-5 text-primary-500" /> },
  { label: 'Fee Accounts', desc: 'View student fee accounts and dues', href: '/admin/finance/fee-accounts', icon: <CreditCard className="h-5 w-5 text-primary-500" /> },
  { label: 'Concessions', desc: 'Manage scholarships and discounts', href: '/admin/finance/concessions', icon: <PercentSquare className="h-5 w-5 text-primary-500" /> },
  { label: 'Reports', desc: 'Collection reports and defaulter tracking', href: '/admin/finance/reports', icon: <BarChart3 className="h-5 w-5 text-primary-500" /> },
  { label: 'Settings', desc: 'Fee components and package configuration', href: '/admin/finance/settings', icon: <Settings className="h-5 w-5 text-primary-500" /> },
];

export default async function FinancePage() {
  const token = await getServerToken();

  const summaryRes = await api.get<any>('/admin/finance/reports/summary', { token });

  const summary = summaryRes.success && summaryRes.data ? summaryRes.data : {
    totalAssigned: 0, totalCollected: 0, totalDue: 0,
    accountCount: 0, settledCount: 0, defaulterCount: 0,
  };

  return (
    <div className="flex-1 w-full space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Finance</h1>
          <p className="text-muted text-sm mt-2">Overview of fee collection, outstanding dues, and quick access to all finance modules.</p>
        </div>
        <FinanceDashboardClient />
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Assigned"
          value={fmt(summary.totalAssigned)}
          sub={`${summary.accountCount} fee accounts`}
          icon={<IndianRupee className="h-5 w-5" />}
          color="bg-amber-50 text-amber-600"
        />
        <StatCard
          label="Collected"
          value={fmt(summary.totalCollected)}
          sub={`${summary.settledCount} fully settled`}
          icon={<TrendingUp className="h-5 w-5" />}
          color="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          label="Outstanding"
          value={fmt(summary.totalDue)}
          sub={`${summary.defaulterCount} defaulters`}
          icon={<AlertTriangle className="h-5 w-5" />}
          color="bg-red-50 text-red-600"
        />
        <StatCard
          label="Fee Accounts"
          value={summary.accountCount?.toLocaleString() ?? '0'}
          sub={`${summary.settledCount ?? 0} settled`}
          icon={<CreditCard className="h-5 w-5" />}
          color="bg-blue-50 text-blue-600"
        />
      </div>

      {/* Quick Actions */}
      <div className="bg-surface rounded-xl border border-border p-6">
        <h2 className="font-display font-semibold text-lg mb-4">Finance Modules</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {quickActions.map(action => (
            <Link
              key={action.label}
              href={action.href}
              className="flex items-center gap-3 p-4 rounded-lg border border-border hover:border-primary-300 hover:bg-primary-50/50 transition-all group"
            >
              {action.icon}
              <div>
                <p className="font-medium text-sm">{action.label}</p>
                <p className="text-xs text-muted">{action.desc}</p>
              </div>
              <ArrowUpRight className="h-4 w-4 ml-auto text-muted group-hover:text-primary-500 transition-colors" />
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
