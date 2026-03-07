import { api, getServerToken } from "@/lib/api-client";
import { Metadata } from "next";
import { ResultsView } from "./_components/ResultsView";

export const metadata: Metadata = {
  title: "My Results | WMCH Pro Student",
  description: "View your published exam results and download report cards.",
};

export default async function StudentResultsPage() {
  const token = await getServerToken();
  
  // Fetch the results
  const res = await api.get<any>(`/student/exams/results`, {
    token,
    next: { tags: ["student-results"] }
  });
  
  const initialResults = res.success && res.data ? res.data : [];
  const gpaData = res.success && (res as any).gpa ? (res as any).gpa : null;

  return (
    <div className="flex-1 w-full space-y-4 max-w-5xl mx-auto">
      <div className="mb-8 print:hidden">
        <h1 className="text-3xl font-display font-bold text-foreground">My Results</h1>
        <p className="text-muted text-sm mt-2">View your academic performance and download official report cards.</p>
      </div>

      <ResultsView initialResults={initialResults} gpaData={gpaData} />
    </div>
  );
}

