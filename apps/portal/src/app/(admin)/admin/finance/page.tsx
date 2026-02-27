import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { FinanceManager } from './_components/FinanceManager';

export const metadata: Metadata = {
  title: 'Finance | WMCH Pro Admin',
  description: 'Manage fee structures and student fee ledgers.',
};

export default async function FinancePage() {
  const token = await getServerToken();

  const [structuresRes, programsRes] = await Promise.all([
    api.getPaginated<any>('/admin/finance/structures?limit=100', { token }),
    api.get<any[]>('/public/programs', { token }),
  ]);

  const initialStructures = structuresRes.success && structuresRes.data ? structuresRes.data : [];
  const programs = programsRes.success && programsRes.data ? programsRes.data : [];

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground">Finance</h1>
        <p className="text-muted text-sm mt-2">Manage fee structures and track student fee ledgers.</p>
      </div>

      <FinanceManager initialStructures={initialStructures} programs={programs} />
    </div>
  );
}
