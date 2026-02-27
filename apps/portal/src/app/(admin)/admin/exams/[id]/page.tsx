import { api, getServerToken } from "@/lib/api-client";
import { Metadata } from "next";
import { ExamDetail } from "./_components/ExamDetail";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Exam Details | WMCH Pro Admin",
  description: "View details, upload results, and publish exam marks.",
};

export const dynamic = 'force-dynamic';

export default async function ExamDetailsPage(props: { params: Promise<{ id: string }> }) {
  const token = await getServerToken();
  const params = await props.params;
  
  const res = await api.get<any>(`/admin/exams/${params.id}`, { 
    token, 
    next: { tags: [`exam-${params.id}`] } 
  });
  
  if (!res.success || !res.data) {
    notFound();
  }

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground">
          {res.data.subject.name} Results
        </h1>
        <p className="text-muted text-sm mt-2">
          {res.data.batch.name} • Sem {res.data.subject.semester} • Max Marks: {res.data.maxMarks}
        </p>
      </div>

      <ExamDetail initialExam={res.data} />
    </div>
  );
}
