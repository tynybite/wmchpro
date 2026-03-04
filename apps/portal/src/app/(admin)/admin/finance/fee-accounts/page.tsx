import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { FinanceDashboardClient } from '../_components/FinanceDashboardClient';

export const metadata: Metadata = {
  title: 'Fee Accounts | Finance',
  description: 'View all student fee accounts and their payment status.',
};

const fmt = (n: number) => `₹${n.toLocaleString('en-IN')}`;

const STATUS_STYLES: Record<string, string> = {
  ACTIVE:    'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
  DRAFT:     'bg-amber-50 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400',
  SETTLED:   'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
  CANCELLED: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400',
};

export default async function FeeAccountsPage() {
  const token = await getServerToken();
  const res = await api.getPaginated<any>('/admin/finance/fee-assignments?limit=200', { token });
  const accounts = (res.success && res.data) ? (res.data as any[]) : [];

  return (
    <div className="flex-1 w-full space-y-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Fee Accounts</h1>
          <p className="text-sm text-muted mt-1">Student fee accounts are auto-created on admission approval. View accounts and their payment status below.</p>
        </div>
        <FinanceDashboardClient />
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Student</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Package</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Year / Sem</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Total</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Due</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {accounts.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center text-muted text-sm">
                  No fee accounts found. Accounts are automatically created when students are approved.
                </td>
              </tr>
            ) : accounts.map((a: any) => (
              <tr key={a.id} className="hover:bg-surface-2/50 transition-colors">
                <td className="px-4 py-3">
                  <div className="font-medium text-foreground text-sm">{a.student?.profile?.fullName || '—'}</div>
                  <div className="text-xs text-muted">{a.student?.rollNumber || ''}</div>
                </td>
                <td className="px-4 py-3 text-sm text-foreground">{a.template?.name || '—'}</td>
                <td className="px-4 py-3 text-center text-sm text-muted">
                  {a.academicYear}{a.semester ? ` / Sem ${a.semester}` : ''}
                </td>
                <td className="px-4 py-3 text-right text-sm font-medium text-foreground">{fmt(a.totalAmount)}</td>
                <td className="px-4 py-3 text-right text-sm font-medium text-foreground">{fmt(a.dueAmount)}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${STATUS_STYLES[a.status] || 'bg-surface-2 text-muted'}`}>
                    {a.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
