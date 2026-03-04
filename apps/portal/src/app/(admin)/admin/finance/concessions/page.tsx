import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { ConcessionsManager } from './_components/ConcessionsManager';
import { FinanceDashboardClient } from '../_components/FinanceDashboardClient';

export const metadata: Metadata = {
  title: 'Fee Concessions | WMCH Pro Admin',
  description: 'Create and apply fee concessions and scholarships to students.',
};

export default async function ConcessionsPage() {
  const token = await getServerToken();

  const [concessionsRes, studentsRes, accountsRes] = await Promise.all([
    api.get<any[]>('/admin/finance/concessions', { token }),
    api.getPaginated<any>('/admin/students?limit=500', { token }),
    api.getPaginated<any>('/admin/finance/fee-assignments?limit=1000', { token }),
  ]);

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Concessions & Scholarships</h1>
          <p className="text-muted text-sm mt-2">
            Define concession types and apply them to individual student fee accounts.
          </p>
        </div>
        <FinanceDashboardClient />
      </div>
      <ConcessionsManager
        initialConcessions={concessionsRes.success && concessionsRes.data ? concessionsRes.data : []}
        students={studentsRes.success && studentsRes.data ? studentsRes.data : []}
        feeAccounts={accountsRes.success && accountsRes.data ? accountsRes.data : []}
      />
    </div>
  );
}
