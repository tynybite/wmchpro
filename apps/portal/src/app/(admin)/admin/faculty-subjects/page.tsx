import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { AssignmentManager } from './_components/AssignmentManager';

export const metadata: Metadata = {
  title: 'Faculty Assignments | WMCH Pro Admin',
  description: 'Assign faculty members to subjects and batches.',
};

export default async function FacultySubjectsPage() {
  const token = await getServerToken();

  const [assignmentsRes, facultyRes, subjectsRes, batchesRes] = await Promise.all([
    api.get<any[]>('/admin/faculty-subjects', { token }),
    api.getPaginated<any>('/admin/faculty?limit=200', { token }),
    api.getPaginated<any>('/admin/subjects?limit=200', { token }),
    api.getPaginated<any>('/admin/batches?limit=100', { token }),
  ]);

  const initialAssignments = assignmentsRes.success && assignmentsRes.data ? assignmentsRes.data : [];
  const faculty = facultyRes.success && facultyRes.data ? facultyRes.data : [];
  const subjects = subjectsRes.success && subjectsRes.data ? subjectsRes.data : [];
  const batches = batchesRes.success && batchesRes.data ? batchesRes.data : [];

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground">Faculty Assignments</h1>
        <p className="text-muted text-sm mt-2">Assign faculty members to subjects for specific batches.</p>
      </div>

      <AssignmentManager
        initialAssignments={initialAssignments}
        faculty={faculty}
        subjects={subjects}
        batches={batches}
      />
    </div>
  );
}
