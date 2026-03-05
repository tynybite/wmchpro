import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StudentFeeDetailClient } from './_components/StudentFeeDetailClient';

export const metadata: Metadata = {
  title: 'Student Fee Detail | Finance',
  description: 'View fee breakdown, installments, and record payments for a student.',
};

export default async function StudentFeeDetailPage({ params }: { params: Promise<{ studentId: string }> }) {
  const { studentId } = await params;
  const token = await getServerToken();

  const res = await api.get<any>(`/admin/finance/fee-assignments/${studentId}`, { token });

  if (!res.success || !res.data) {
    notFound();
  }

  return (
    <div className="flex-1 w-full space-y-6">
      <StudentFeeDetailClient data={res.data} />
    </div>
  );
}
