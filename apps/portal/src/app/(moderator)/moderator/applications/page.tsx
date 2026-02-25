import { api, getServerToken } from '@/lib/api-client';
import ApplicationsTable from '@/app/(admin)/admin/applications/_components/ApplicationsTable';
import type { Application } from '@wmchpro/types';

export const metadata = { title: 'Applications | Moderator Panel' };

export default async function ModeratorApplicationsPage() {
  const token = await getServerToken();
  const result = await api.get<Application[]>('/applications', { token });
  const applications = result.data || [];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center pb-4 border-b border-border">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Applications</h2>
          <p className="text-sm text-muted mt-1">Review and manage student applications.</p>
        </div>
      </div>
      <ApplicationsTable initialApplications={applications} initialTotalCount={applications.length} />
    </div>
  );
}
