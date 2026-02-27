import { api, getServerToken } from "@/lib/api-client";
import { StudentManager } from "@/app/(admin)/admin/students/_components/StudentManager";
import { Metadata } from "next";
import type { Student } from "@wmchpro/types";

export const metadata: Metadata = {
  title: "Students Directory | WMCH Pro",
  description: "View enrolled students and their profiles",
};

export default async function TeacherStudentsPage(props: { searchParams: Promise<{ page?: string, search?: string }> }) {
  const token = await getServerToken();
  const searchParams = await props.searchParams;
  const page = searchParams.page ? parseInt(searchParams.page) : 1;
  const search = searchParams.search || "";
  
  const res = await api.getPaginated<Student>(`/teacher/students?page=${page}&limit=50${search ? `&search=${encodeURIComponent(search)}` : ''}`, { token });
  
  const initialStudents = res.success && res.data ? res.data : [];
  const initialTotalCount = res.success && res.pagination?.total ? res.pagination.total : 0;

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground">Students Directory</h1>
        <p className="text-muted text-sm mt-2">View the list of all currently enrolled students across batches.</p>
      </div>

      <StudentManager 
        initialStudents={initialStudents} 
        initialTotalCount={initialTotalCount} 
        apiPrefix="/teacher/students"
        isReadOnly={true}
      />
    </div>
  );
}
