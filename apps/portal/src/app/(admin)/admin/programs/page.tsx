import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { ProgramManager } from './_components/ProgramManager';
import { ModuleHelpClient } from '../_components/ModuleHelpClient';

export const metadata: Metadata = {
  title: 'Programs | WMCH Pro Admin',
  description: 'Manage academic programs and admission cycles.',
};

export default async function ProgramsPage() {
  const token = await getServerToken();
  const res = await api.getPaginated<any>('/admin/programs?limit=100', { token });

  const initialPrograms = res.success && res.data ? res.data : [];

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Programs</h1>
          <p className="text-muted text-sm mt-2">Manage degree programs and their admission cycles.</p>
        </div>
        <ModuleHelpClient moduleId="programs" />
      </div>

      <ProgramManager initialPrograms={initialPrograms} />
    </div>
  );
}
