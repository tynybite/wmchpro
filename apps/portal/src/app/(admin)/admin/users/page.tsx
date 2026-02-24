import { api, getServerToken } from "@/lib/api-client";
import UsersList from './_components/UsersList';

export default async function AdminUsersPage(props: { searchParams: Promise<{ page?: string }> }) {
  const token = await getServerToken();
  const searchParams = await props.searchParams;
  const page = searchParams.page ? parseInt(searchParams.page) : 1;
  const res = await api.getPaginated<any>(`/admin/users?page=${page}&limit=50`, { token });

  const initialUsers = res.success && res.data ? res.data : [];
  const initialTotalCount = res.success && res.pagination?.total ? res.pagination.total : 0;

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-foreground">Admin Users</h1>
        <p className="text-muted text-sm mt-1">
          Manage administrators and moderators with configurable permissions.
        </p>
      </div>

      <UsersList initialUsers={initialUsers} initialTotalCount={initialTotalCount} />
    </div>
  );
}
