import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { TimetableManager } from './_components/TimetableManager';
import { ModuleHelpClient } from '../_components/ModuleHelpClient';

export const metadata: Metadata = {
  title: 'Timetable | WMCH Pro Admin',
  description: 'Manage class timetables for batches.',
};

export default async function TimetablePage() {
  const token = await getServerToken();
  const [batchesRes, subjectsRes, facultyRes] = await Promise.all([
    api.getPaginated<any>('/admin/batches?limit=1000', { token }),
    api.getPaginated<any>('/admin/subjects?limit=1000', { token }),
    api.getPaginated<any>('/admin/faculty?limit=1000', { token }),
  ]);

  const batches = batchesRes.success && batchesRes.data ? batchesRes.data : [];
  const subjects = subjectsRes.success && subjectsRes.data ? subjectsRes.data : [];
  const faculty = facultyRes.success && facultyRes.data ? facultyRes.data : [];

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Timetable</h1>
          <p className="text-muted text-sm mt-2">Manage weekly class schedules for each batch.</p>
        </div>
        <ModuleHelpClient moduleId="timetable" />
      </div>

      <TimetableManager batches={batches} subjects={subjects} faculty={faculty} />
    </div>
  );
}

