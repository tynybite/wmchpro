import { api, getServerToken } from '@/lib/api-client';
import ApplicationsTable from './_components/ApplicationsTable';
import type { Application } from '@wmchpro/types';
import { ModuleHelpClient } from '../_components/ModuleHelpClient';

export const metadata = {
  title: 'Applications | WMCH Portal',
};

export default async function ApplicationsPage(props: { searchParams: Promise<{ page?: string, search?: string }> }) {
  const token = await getServerToken();
  const searchParams = await props.searchParams;
  const page = searchParams.page ? parseInt(searchParams.page) : 1;
  const search = searchParams.search || "";
  
  const result = await api.getPaginated<Application>(`/applications?page=${page}&limit=50${search ? `&search=${encodeURIComponent(search)}` : ''}`, { token });
  
  const initialApplications = result.success && result.data ? result.data : [];
  const initialTotalCount = result.success && result.pagination?.total ? result.pagination.total : 0;

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Applications</h1>
          <p className="text-muted text-sm mt-2">Manage incoming student applications and reviews.</p>
        </div>
        <ModuleHelpClient moduleId="applications" />
      </div>

      <ApplicationsTable initialApplications={initialApplications} initialTotalCount={initialTotalCount} />
    </div>
  );
}
