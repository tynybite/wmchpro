import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { SubjectManager } from './_components/SubjectManager';

export const metadata: Metadata = {
  title: 'Subjects | WMCH Pro Admin',
  description: 'Manage academic subjects across programs.',
};

export default async function SubjectsPage() {
  const token = await getServerToken();
  const res = await api.getPaginated<any>('/admin/subjects?limit=100', { token });
  const programsRes = await api.get<any[]>('/public/programs', { token });

  const initialSubjects = res.success && res.data ? res.data : [];
  const programs = programsRes.success && programsRes.data ? programsRes.data : [];

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground">Subjects</h1>
        <p className="text-muted text-sm mt-2">Manage academic subjects, codes, and semester assignments.</p>
      </div>

      <SubjectManager initialSubjects={initialSubjects} programs={programs} />
    </div>
  );
}
