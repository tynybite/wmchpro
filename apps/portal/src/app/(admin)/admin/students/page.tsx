import { api, getServerToken } from "@/lib/api-client";
import { StudentManager } from "./_components/StudentManager";
import { Metadata } from "next";
import type { Student } from "@wmchpro/types";
import { ModuleHelpClient } from "../_components/ModuleHelpClient";

export const metadata: Metadata = {
  title: "Students | WMCH Pro Admin",
  description: "Manage enrolled students, attendance, and finances",
};

export default async function StudentsPage(props: { searchParams: Promise<{ page?: string, search?: string }> }) {
  const token = await getServerToken();
  const searchParams = await props.searchParams;
  const page = searchParams.page ? parseInt(searchParams.page) : 1;
  const search = searchParams.search || "";
  
  const res = await api.getPaginated<Student>(`/admin/students?page=${page}&limit=50${search ? `&search=${encodeURIComponent(search)}` : ''}`, { token });
  
  const initialStudents = res.success && res.data ? res.data : [];
  const initialTotalCount = res.success && res.pagination?.total ? res.pagination.total : 0;

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Students</h1>
          <p className="text-muted text-sm mt-2">Manage enrolled students across all batches and functional modules.</p>
        </div>
        <ModuleHelpClient moduleId="students" />
      </div>

      <StudentManager 
        initialStudents={initialStudents} 
        initialTotalCount={initialTotalCount} 
      />
    </div>
  );
}
