import { api, getServerToken } from "@/lib/api-client";
import { Metadata } from "next";
import { ExamList } from "./_components/ExamList";

export const metadata: Metadata = {
  title: "Exams | WMCH Pro Admin",
  description: "Manage student exams and publish results.",
};

export default async function ExamsPage(props: { searchParams: Promise<{ page?: string }> }) {
  const token = await getServerToken();
  const searchParams = await props.searchParams;
  const page = searchParams.page ? parseInt(searchParams.page) : 1;
  const limit = 50;
  
  const res = await api.getPaginated<any>(`/admin/exams?page=${page}&limit=${limit}`, { token });
  
  const initialExams = res.success && res.data ? res.data : [];
  const initialTotalCount = res.success && res.pagination?.total ? res.pagination.total : 0;

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground">Exam Results</h1>
        <p className="text-muted text-sm mt-2">Create exams, upload marks via CSV, and publish results.</p>
      </div>

      <ExamList 
        initialExams={initialExams} 
        initialTotalCount={initialTotalCount} 
      />
    </div>
  );
}
