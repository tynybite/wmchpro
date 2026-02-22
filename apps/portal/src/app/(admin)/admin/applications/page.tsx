import { api, getServerToken } from '@/lib/api-client';
import ApplicationsTable from './_components/ApplicationsTable';
import type { Application } from '@wmchpro/types';

export const metadata = {
  title: 'Applications | WMCH Portal',
};

export default async function ApplicationsPage() {
  const token = await getServerToken();
  const result = await api.get<Application[]>('/applications', { token });
  const applications = result.data || [];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center pb-4 border-b border-border">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">Applications</h2>
          <p className="text-sm text-muted mt-1">
            Manage incoming student applications and reviews.
          </p>
        </div>
      </div>

      <ApplicationsTable applications={applications} />
    </div>
  );
}
