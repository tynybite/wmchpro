import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { FinanceDashboardClient } from '../_components/FinanceDashboardClient';
import { FeeAccountsListClient } from './_components/FeeAccountsListClient';

export const metadata: Metadata = {
  title: 'Fee Accounts | Finance',
  description: 'View all student fee accounts and their payment status.',
};

export default async function FeeAccountsPage() {
  const token = await getServerToken();

  const [feeRes, batchRes] = await Promise.all([
    api.getPaginated<any>('/admin/finance/fee-assignments?limit=500', { token }),
    api.get<any>('/admin/batches', { token }),
  ]);

  const accounts = feeRes.success && feeRes.data ? (feeRes.data as any[]) : [];
  const batches = batchRes.success && batchRes.data
    ? (Array.isArray(batchRes.data) ? batchRes.data : (batchRes.data as any)?.batches || [])
        .map((b: any) => ({ id: b.id, name: b.name }))
    : [];

  return (
    <div className="flex-1 w-full space-y-6">
      <div className="flex items-center justify-between mb-2">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Fee Accounts</h1>
          <p className="text-sm text-muted mt-1">One row per student — click to view semester breakdown, installments, and record payments.</p>
        </div>
        <FinanceDashboardClient />
      </div>

      <FeeAccountsListClient initialData={accounts} batches={batches} />
    </div>
  );
}
