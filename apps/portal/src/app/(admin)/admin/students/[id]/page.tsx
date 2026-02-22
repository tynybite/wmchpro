import { api, getServerToken } from "@/lib/api-client";
import { StudentProfile } from "./_components/StudentProfile";
import { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Student Profile | WMCH Pro Admin",
  description: "View detailed student record and academic information",
};

export default async function StudentProfilePage(props: { params: Promise<{ id: string }> }) {
  const token = await getServerToken();
  const params = await props.params;
  const res = await api.get<any>(`/admin/students/${params.id}`, { token });
  
  if (!res.success || !res.data) {
    notFound();
  }

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto space-y-4">
      <StudentProfile initialStudent={res.data} />
    </div>
  );
}
