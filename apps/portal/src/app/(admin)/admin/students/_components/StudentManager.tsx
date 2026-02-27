"use client";

import React, { useState, useEffect, useCallback } from "react";
import { clientApi } from "@/lib/api-client";
import { useRouter, useSearchParams } from "next/navigation";
import { 
  Search, 
  Download, 
  Filter, 
  Loader2, 
  GraduationCap,
  Eye,
  UserCheck,
  Pencil,
  Trash2,
  X,
  Check,
  AlertTriangle,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@wmchpro/ui";
import Image from "next/image";
import type { Student } from "@wmchpro/types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";

interface Props {
  initialStudents: Student[];
  initialTotalCount: number;
  isReadOnly?: boolean;
  apiPrefix?: string;
}

// ── Edit Modal ──────────────────────────────────────────────────
interface EditModalProps {
  student: any;
  onClose: () => void;
  onSaved: () => void;
}

function EditStudentModal({ student, onClose, onSaved }: EditModalProps) {
  const [fullName, setFullName] = useState(student.profile?.fullName || "");
  const [phone, setPhone] = useState(student.profile?.phone || "");
  const [status, setStatus] = useState(student.status || "ACTIVE");
  const [rollNumber, setRollNumber] = useState(student.rollNumber || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async () => {
    setSaving(true);
    setError("");
    const res = await clientApi.patch(`/admin/students/${student.id}`, {
      fullName: fullName.trim(),
      phone: phone.trim() || undefined,
      status,
      rollNumber: rollNumber.trim() || undefined,
    });
    setSaving(false);

    if (res.success) {
      onSaved();
    } else {
      setError((res as any).error || "Failed to update student");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surface rounded-2xl border border-border shadow-xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-display font-bold text-foreground">Edit Student</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-2 text-muted transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Phone</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Roll Number</label>
            <input
              type="text"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="GRADUATED">Graduated</option>
              <option value="DROPPED">Dropped</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 text-sm font-medium rounded-lg border border-border text-foreground hover:bg-surface-2 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !fullName.trim()}
            className="flex-1 px-4 py-2.5 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Delete Confirm ──────────────────────────────────────────────
interface DeleteModalProps {
  student: any;
  onClose: () => void;
  onDeleted: () => void;
}

function DeleteConfirmModal({ student, onClose, onDeleted }: DeleteModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const handleDelete = async () => {
    setDeleting(true);
    setError("");
    const res = await clientApi.delete(`/admin/students/${student.id}`);
    setDeleting(false);

    if (res.success) {
      onDeleted();
    } else {
      setError((res as any).error || "Failed to delete student");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surface rounded-2xl border border-border shadow-xl w-full max-w-sm p-6 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex flex-col items-center text-center">
          <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6 text-red-500" />
          </div>
          <h3 className="text-lg font-display font-bold text-foreground mb-1">Delete Student</h3>
          <p className="text-sm text-muted mb-1">
            Are you sure you want to delete <strong>{student.profile?.fullName}</strong>?
          </p>
          <p className="text-xs text-red-500 font-medium">
            This will permanently remove the student, their profile, and user account.
          </p>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2.5 text-sm font-medium rounded-lg border border-border text-foreground hover:bg-surface-2 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex-1 px-4 py-2.5 text-sm font-medium rounded-lg bg-red-600 text-white hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
          >
            {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Manager ────────────────────────────────────────────────
export function StudentManager({ 
  initialStudents, 
  initialTotalCount, 
  isReadOnly = false, 
  apiPrefix = "/admin/students" 
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [students, setStudents] = useState<Student[]>(initialStudents || []);
  const [totalCount, setTotalCount] = useState(initialTotalCount || 0);
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1"));
  const [isLoading, setIsLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
  const [isFirstRender, setIsFirstRender] = useState(true);

  // Modal state
  const [editingStudent, setEditingStudent] = useState<any>(null);
  const [deletingStudent, setDeletingStudent] = useState<any>(null);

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

  const fetchStudents = useCallback(async (targetPage: number) => {
    setIsSearching(true);
    const params = new URLSearchParams();
    params.set("page", targetPage.toString());
    params.set("limit", "50");
    if (searchQuery) params.set("search", searchQuery);

    router.replace(`?${params.toString()}`, { scroll: false });

    const result = await clientApi.getPaginated<Student>(`${apiPrefix}?${params}`);

    if (result.success && result.data) {
      setStudents(result.data);
      setPage(targetPage);
      if (result.pagination?.total !== undefined) {
        setTotalCount(result.pagination.total);
      }
    }
    setIsSearching(false);
  }, [searchQuery, router]);

  const handleEditSaved = () => {
    setEditingStudent(null);
    fetchStudents(page);
  };

  const handleDeleted = () => {
    setDeletingStudent(null);
    fetchStudents(page);
  };

  return (
    <>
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
                  <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Roll No.</th>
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
                                <Image src={`${API_URL}${student.profile.avatarUrl}`} alt={student.profile.fullName} fill className="object-cover" />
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
                        <span className="text-sm font-medium text-foreground">{student.rollNumber || 'Not Assigned'}</span>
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
                        <div className="flex items-center justify-end gap-1">
                           <Link 
                             href={`${apiPrefix}/${student.id}`}
                             className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors"
                             title="View Profile"
                           >
                              <Eye className="w-4 h-4" />
                           </Link>
                           {!isReadOnly && (
                             <>
                               <button
                                 onClick={() => setEditingStudent(student)}
                                 className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-amber-600 hover:bg-amber-50 transition-colors"
                                 title="Edit Student"
                               >
                                  <Pencil className="w-4 h-4" />
                               </button>
                               <button
                                 onClick={() => setDeletingStudent(student)}
                                 className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-red-600 hover:bg-red-50 transition-colors"
                                 title="Delete Student"
                               >
                                  <Trash2 className="w-4 h-4" />
                               </button>
                             </>
                           )}
                        </div>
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

      {/* Modals */}
      {editingStudent && (
        <EditStudentModal
          student={editingStudent}
          onClose={() => setEditingStudent(null)}
          onSaved={handleEditSaved}
        />
      )}
      {deletingStudent && (
        <DeleteConfirmModal
          student={deletingStudent}
          onClose={() => setDeletingStudent(null)}
          onDeleted={handleDeleted}
        />
      )}
    </>
  );
}
