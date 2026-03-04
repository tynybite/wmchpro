import { api, getServerToken } from "@/lib/api-client";
import UsersList from './_components/UsersList';
import { ModuleHelpClient } from '../_components/ModuleHelpClient';

export default async function AdminUsersPage(props: { searchParams: Promise<{ page?: string }> }) {
  const token = await getServerToken();
  const searchParams = await props.searchParams;
  const page = searchParams.page ? parseInt(searchParams.page) : 1;
  const res = await api.getPaginated<any>(`/admin/users?page=${page}&limit=50`, { token });

  const initialUsers = res.success && res.data ? res.data : [];
  const initialTotalCount = res.success && res.pagination?.total ? res.pagination.total : 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">Admin Users</h1>
          <p className="text-muted text-sm mt-1">
            Manage administrators and moderators with configurable permissions.
          </p>
        </div>
        <ModuleHelpClient moduleId="users" />
      </div>

      <UsersList initialUsers={initialUsers} initialTotalCount={initialTotalCount} />
    </div>
  );
}
