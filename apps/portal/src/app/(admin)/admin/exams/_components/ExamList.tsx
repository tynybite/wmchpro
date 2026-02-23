"use client";

import React, { useState, useEffect } from "react";
import { clientApi } from "@/lib/api-client";
import { useRouter, useSearchParams } from "next/navigation";
import { 
  Search, 
  Plus, 
  Loader2, 
  FileText,
  Eye,
  CheckCircle,
  Clock
} from "lucide-react";
import { Badge } from "@wmchpro/ui";
import Link from "next/link";

interface Exam {
  id: string;
  subjectId: string;
  batchId: string;
  examType: string;
  date: string;
  maxMarks: number;
  isPublished: boolean;
  publishedAt?: string;
  createdAt: string;
  subject: { name: string; code: string; semester: number };
  batch: { name: string };
  _count: { results: number };
}

interface Props {
  initialExams: Exam[];
  initialTotalCount: number;
}

export function ExamList({ initialExams, initialTotalCount }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [exams, setExams] = useState<Exam[]>(initialExams || []);
  const [totalCount, setTotalCount] = useState(initialTotalCount || 0);
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1"));
  const [isLoading, setIsLoading] = useState(false);

  // Simplified fetch without search for now, just pagination
  const fetchExams = async (targetPage: number) => {
    setIsLoading(true);
    const params = new URLSearchParams();
    params.set("page", targetPage.toString());
    params.set("limit", "50");

    router.replace(`?${params.toString()}`, { scroll: false });

    const result = await clientApi.getPaginated<Exam>(`/admin/exams?${params}`);

    if (result.success && result.data) {
      setExams(result.data);
      setPage(targetPage);
      if (result.pagination?.total !== undefined) {
        setTotalCount(result.pagination.total);
      }
    }
    setIsLoading(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface p-4 rounded-xl border border-border shadow-sm">
        <div className="flex gap-2 w-full sm:w-auto ml-auto">
           {/* Add Exam feature can be connected to a modal later, sticking to standard flow now */}
           <button className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors">
              <Plus className="w-4 h-4" /> Create Exam
           </button>
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden min-h-[500px] flex flex-col">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-2/50 border-b border-border">
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Subject</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Batch</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Date</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Status</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                 <tr>
                    <td colSpan={5} className="py-20 text-center">
                        <div className="flex flex-col items-center justify-center">
                           <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-4" />
                           <p className="text-sm text-muted">Loading exams...</p>
                        </div>
                    </td>
                 </tr>
              ) : exams.length === 0 ? (
                 <tr>
                    <td colSpan={5} className="py-20 text-center">
                        <div className="flex flex-col items-center justify-center">
                           <div className="w-12 h-12 bg-surface-2 rounded-full flex items-center justify-center mb-3">
                              <FileText className="w-6 h-6 text-muted" />
                           </div>
                           <p className="text-sm font-medium text-foreground">No exams found</p>
                        </div>
                    </td>
                 </tr>
              ) : (
                exams.map((exam) => (
                  <tr key={exam.id} className="hover:bg-surface-2/50 transition-colors group">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <p className="text-sm font-medium text-foreground">{exam.subject.name}</p>
                      <p className="text-xs text-muted">{exam.subject.code} • Sem {exam.subject.semester}</p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-foreground">{exam.batch.name}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <p className="text-sm text-foreground">{new Date(exam.date).toLocaleDateString()}</p>
                      <p className="text-xs text-muted">Records: {exam._count.results}</p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {exam.isPublished ? (
                        <div className="flex items-center gap-1.5 text-success-600 text-sm font-medium">
                          <CheckCircle className="w-4 h-4" /> Published
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 text-warning-600 text-sm font-medium">
                          <Clock className="w-4 h-4" /> Draft
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                       <Link 
                         href={`/admin/exams/${exam.id}`}
                         className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors"
                         title="Manage Results"
                       >
                          <Eye className="w-4 h-4" />
                       </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!isLoading && totalCount > 50 && (
          <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-surface-2/50 mt-auto">
            <span className="text-xs text-muted font-medium">
              Showing {(page - 1) * 50 + 1} to {Math.min(page * 50, totalCount)} of {totalCount} exams
            </span>
            <div className="flex items-center gap-1.5">
               <button
                 onClick={() => fetchExams(page - 1)}
                 disabled={page === 1}
                 className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors"
               >
                 Prev
               </button>
               <button
                 onClick={() => fetchExams(page + 1)}
                 disabled={page >= Math.ceil(totalCount / 50)}
                 className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors"
               >
                 Next
               </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
