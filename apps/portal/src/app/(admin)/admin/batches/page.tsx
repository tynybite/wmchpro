import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { BatchManager } from './_components/BatchManager';
import { ModuleHelpClient } from '../_components/ModuleHelpClient';

export const metadata: Metadata = {
  title: 'Batches | WMCH Pro Admin',
  description: 'Manage student batches across programs.',
};


export default async function BatchesPage() {
  const token = await getServerToken();
  const res = await api.getPaginated<any>('/admin/batches?limit=100', { token });
  const programsRes = await api.get<any[]>('/public/programs', { token });

  const initialBatches = res.success && res.data ? res.data : [];
  const programs = programsRes.success && programsRes.data ? programsRes.data : [];

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Batches</h1>
          <p className="text-muted text-sm mt-2">Create and manage student batches for each program.</p>
        </div>
        <ModuleHelpClient moduleId="batches" />
      </div>

      <BatchManager initialBatches={initialBatches} programs={programs} />
    </div>
  );
}
