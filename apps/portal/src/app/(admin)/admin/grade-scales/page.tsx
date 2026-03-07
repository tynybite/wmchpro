import { api, getServerToken } from "@/lib/api-client";
import { Metadata } from "next";
import { GradeScalesDashboard } from "./_components/GradeScalesDashboard";

export const metadata: Metadata = {
  title: "Grade Scales | WMCH Pro Admin",
  description: "Configure grading systems and GPA scales for exam results.",
};

export default async function AdminGradeScalesPage() {
  const token = await getServerToken();
  const res = await api.get<any>(`/admin/grade-scales`, { token });
  const initialScales = res.success && res.data ? res.data : [];

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="mb-8">
        <h1 className="text-3xl font-display font-bold text-foreground">Grade Scales</h1>
        <p className="text-muted text-sm mt-2">Configure grading systems with grade-to-percentage mappings for automatic GPA calculation.</p>
      </div>
      <GradeScalesDashboard initialScales={initialScales} />
    </div>
  );
}
