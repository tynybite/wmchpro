import { api, getServerToken } from "@/lib/api-client";
import { FacultyProfile } from "./_components/FacultyProfile";
import { Metadata } from "next";
import { notFound } from "next/navigation";

export const metadata: Metadata = {
  title: "Faculty Profile | WMCH Pro Admin",
  description: "View detailed faculty record, subjects, and timetable",
};

export default async function FacultyProfilePage(props: { params: Promise<{ id: string }> }) {
  const token = await getServerToken();
  const params = await props.params;
  const res = await api.get<any>(`/admin/faculty/${params.id}`, { token });

  if (!res.success || !res.data) {
    notFound();
  }

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto space-y-4">
      <FacultyProfile initialFaculty={res.data} />
    </div>
  );
}
