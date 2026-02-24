import { api, getServerToken } from '@/lib/api-client';
import ApplicationsTable from './_components/ApplicationsTable';
import type { Application } from '@wmchpro/types';

export const metadata = {
  title: 'Applications | WMCH Portal',
};

export default async function ApplicationsPage(props: { searchParams: Promise<{ page?: string }> }) {
  const token = await getServerToken();
  const searchParams = await props.searchParams;
  const page = searchParams.page ? parseInt(searchParams.page) : 1;
  const result = await api.getPaginated<Application>(`/applications?page=${page}&limit=50`, { token });
  
  const initialApplications = result.success && result.data ? result.data : [];
  const initialTotalCount = result.success && result.pagination?.total ? result.pagination.total : 0;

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

      <ApplicationsTable initialApplications={initialApplications} initialTotalCount={initialTotalCount} />
    </div>
  );
}
