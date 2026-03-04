import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { StudentFeesManager } from './_components/StudentFeesManager';

export const metadata: Metadata = {
  title: 'My Fees | WMCH Portal',
  description: 'View your fee accounts, installment schedule, and make payments.',
};

export default async function StudentFeesPage() {
  const token = await getServerToken();

  const feesRes = await api.get<any[]>('/student/fees', { token });

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="mb-6">
        <h1 className="text-3xl font-display font-bold text-foreground">My Fees</h1>
        <p className="text-muted text-sm mt-2">View your fee accounts, installment schedule, and download receipts.</p>
      </div>
      <StudentFeesManager
        initialAccounts={feesRes.success && feesRes.data ? feesRes.data : []}
      />
    </div>
  );
}
