import { api, getServerToken } from "@/lib/api-client";
import { Metadata } from "next";
import { ExamSessionsList } from "./_components/ExamSessionsList";

export const metadata: Metadata = {
  title: "Exam Sessions | WMCH Pro Admin",
  description: "Manage exam sessions to group exams together for bulk publishing.",
};

export default async function AdminExamSessionsPage() {
  const token = await getServerToken();
  const res = await api.get<any>(`/admin/exam-sessions`, { token });
  const initialSessions = res.success && res.data ? res.data : [];

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground">Exam Sessions</h1>
        <p className="text-muted text-sm mt-2">Group exams into sessions for organized management and bulk publishing.</p>
      </div>
      <ExamSessionsList initialSessions={initialSessions} />
    </div>
  );
}
