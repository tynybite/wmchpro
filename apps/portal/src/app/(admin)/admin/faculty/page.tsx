import { api, getServerToken } from "@/lib/api-client";
import { FacultyManager } from "./_components/FacultyManager";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Faculty | WMCH Pro Admin",
  description: "Manage teaching staff, assignments, and timetables",
};

export default async function FacultyPage(props: { searchParams: Promise<{ page?: string; search?: string }> }) {
  const token = await getServerToken();
  const searchParams = await props.searchParams;
  const page = searchParams.page ? parseInt(searchParams.page) : 1;
  const search = searchParams.search || "";

  const res = await api.getPaginated<any>(
    `/admin/faculty?page=${page}&limit=50${search ? `&search=${encodeURIComponent(search)}` : ''}`,
    { token }
  );

  const initialFaculty = res.success && res.data ? res.data : [];
  const initialTotalCount = res.success && res.pagination?.total ? res.pagination.total : 0;

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground">Faculty</h1>
        <p className="text-muted text-sm mt-2">Manage teaching staff, subject assignments, and schedules.</p>
      </div>

      <FacultyManager
        initialFaculty={initialFaculty}
        initialTotalCount={initialTotalCount}
      />
    </div>
  );
}
