import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { FinanceReportsManager } from './_components/FinanceReportsManager';
import { FinanceDashboardClient } from '../_components/FinanceDashboardClient';

export const metadata: Metadata = {
  title: 'Finance Reports | WMCH Pro Admin',
  description: 'View fee collection reports, defaulter lists, and send payment reminders.',
};

export default async function FinanceReportsPage() {
  const token = await getServerToken();

  const [summaryRes, batchRes, headRes, defaultersRes] = await Promise.all([
    api.get<any>('/admin/finance/reports/summary', { token }),
    api.get<any[]>('/admin/finance/reports/batch-wise', { token }),
    api.get<any[]>('/admin/finance/reports/head-wise', { token }),
    api.get<any[]>('/admin/finance/reports/defaulters', { token }),
  ]);

  const defaultSummary = { totalAssigned: 0, totalCollected: 0, totalDue: 0, totalConcessions: 0, accountCount: 0, settledCount: 0, defaulterCount: 0 };

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Finance Reports</h1>
          <p className="text-muted text-sm mt-2">Batch-wise and head-wise collection reports, defaulter tracking, and email reminders.</p>
        </div>
        <FinanceDashboardClient />
      </div>
      <FinanceReportsManager
        initialSummary={summaryRes.success && summaryRes.data ? summaryRes.data : defaultSummary}
        initialBatchWise={batchRes.success && batchRes.data ? batchRes.data : []}
        initialHeadWise={headRes.success && headRes.data ? headRes.data : []}
        initialDefaulters={defaultersRes.success && defaultersRes.data ? defaultersRes.data : []}
      />
    </div>
  );
}
