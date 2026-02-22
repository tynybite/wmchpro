"use client";

import React, { useState, useEffect } from "react";
import { clientApi } from "@/lib/api-client";
import { useRouter, useSearchParams } from "next/navigation";
import { 
  Search, 
  MoreVertical, 
  Download, 
  Filter, 
  Loader2, 
  GraduationCap,
  Eye,
  UserCheck
} from "lucide-react";
import { Badge } from "@wmchpro/ui";
import Link from "next/link";
import Image from "next/image";
import type { Student } from "@wmchpro/types";

interface Props {
  initialStudents: Student[];
  initialTotalCount: number;
}

export function StudentManager({ initialStudents, initialTotalCount }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [students, setStudents] = useState<Student[]>(initialStudents || []);
  const [totalCount, setTotalCount] = useState(initialTotalCount || 0);
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1"));
  const [isLoading, setIsLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
  const [isFirstRender, setIsFirstRender] = useState(true);

  useEffect(() => {
    if (isFirstRender) {
      setIsFirstRender(false);
      return;
    }
    const timer = setTimeout(() => {
      fetchStudents(1);
    }, 400);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  const fetchStudents = async (targetPage: number) => {
    setIsSearching(true);
    const params = new URLSearchParams();
    params.set("page", targetPage.toString());
    params.set("limit", "50");
    if (searchQuery) params.set("search", searchQuery);

    // Update URL shallowly
    router.replace(`?${params.toString()}`, { scroll: false });

    const result = await clientApi.getPaginated<Student>(`/admin/students?${params}`);

    if (result.success && result.data) {
      setStudents(result.data);
      setPage(targetPage);
      if (result.pagination?.total !== undefined) {
        setTotalCount(result.pagination.total);
      }
    }
    setIsSearching(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface p-4 rounded-xl border border-border shadow-sm">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            placeholder="Search by name or enrollment no..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-4 py-2 w-full text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-surface-2 hover:bg-surface-2 transition-colors"
          />
        </div>

        <div className="flex gap-2 w-full sm:w-auto">
           <button className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-foreground bg-surface-2 border border-border hover:bg-surface-2 transition-colors">
              <Filter className="w-4 h-4" /> Filter
           </button>
           <button className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-foreground bg-surface-2 border border-border hover:bg-surface-2 transition-colors">
              <Download className="w-4 h-4" /> Export
           </button>
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden min-h-[500px] flex flex-col">
        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-2/50 border-b border-border">
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Student</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Enrollment No.</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Program / Batch</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Status</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isSearching ? (
                 <tr>
                    <td colSpan={5} className="py-20 text-center">
                        <div className="flex flex-col items-center justify-center">
                           <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-4" />
                           <p className="text-sm text-muted">Searching students...</p>
                        </div>
                    </td>
                 </tr>
              ) : students.length === 0 ? (
                 <tr>
                    <td colSpan={5} className="py-20 text-center">
                        <div className="flex flex-col items-center justify-center">
                           <div className="w-12 h-12 bg-surface-2 rounded-full flex items-center justify-center mb-3">
                              <GraduationCap className="w-6 h-6 text-muted" />
                           </div>
                           <p className="text-sm font-medium text-foreground">No students found</p>
                           <p className="text-xs text-muted mt-1">Try changing your search query or filters.</p>
                        </div>
                    </td>
                 </tr>
              ) : (
                students.map((student: any) => (
                  <tr key={student.id} className="hover:bg-surface-2/50 transition-colors group">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary-50 flex flex-shrink-0 items-center justify-center text-primary-700 font-bold overflow-hidden relative">
                           {student.profile?.avatarUrl ? (
                              <Image src={student.profile.avatarUrl} alt={student.profile.fullName} fill className="object-cover" />
                           ) : (
                              student.profile?.fullName.charAt(0) || <UserCheck className="w-4 h-4"/>
                           )}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground group-hover:text-primary-700 transition-colors">{student.profile?.fullName || "Unknown"}</p>
                          <p className="text-xs text-muted">{student.profile?.phone || "No phone"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-foreground">{student.enrollmentNumber}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <p className="text-sm text-foreground">{student.batch?.program?.shortName || "No Program"}</p>
                      <p className="text-xs text-muted">{student.batch?.name || "No Batch"}</p>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant={student.status === "ACTIVE" ? "success" : student.status === "GRADUATED" ? "default" : "secondary"}>
                        {student.status.charAt(0) + student.status.slice(1).toLowerCase()}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                       <Link 
                         href={`/admin/students/${student.id}`}
                         className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors"
                         title="View Profile"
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
        {!isSearching && totalCount > 50 && (
          <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-surface-2/50 mt-auto">
            <span className="text-xs text-muted font-medium">
              Showing {(page - 1) * 50 + 1} to {Math.min(page * 50, totalCount)} of {totalCount} students
            </span>
            <div className="flex items-center gap-1.5">
               <button
                 onClick={() => fetchStudents(page - 1)}
                 disabled={page === 1}
                 className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors"
               >
                 Prev
               </button>
               <button
                 onClick={() => fetchStudents(page + 1)}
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
