import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { AttendanceManager } from './_components/AttendanceManager';
import { ModuleHelpClient } from '../_components/ModuleHelpClient';

export const metadata: Metadata = {
  title: 'Attendance | WMCH Pro Admin',
  description: 'View and manage student attendance records.',
};

export default async function AttendancePage() {
  const token = await getServerToken();

  const [batchesRes, subjectsRes] = await Promise.all([
    api.getPaginated<any>('/admin/batches?limit=100', { token }),
    api.getPaginated<any>('/admin/subjects?limit=200', { token }),
  ]);

  const batches = batchesRes.success && batchesRes.data ? batchesRes.data : [];
  const subjects = subjectsRes.success && subjectsRes.data ? subjectsRes.data : [];

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Attendance</h1>
          <p className="text-muted text-sm mt-2">View attendance records, mark attendance, and monitor low-attendance students.</p>
        </div>
        <ModuleHelpClient moduleId="attendance" />
      </div>

      <AttendanceManager batches={batches} subjects={subjects} />
    </div>
  );
}
