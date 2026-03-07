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
  Clock,
  Trash2,
  Filter,
  X,
  Upload,
  ChevronDown,
  ChevronRight,
  Layers,
  Send,
  FileSpreadsheet,
  Calendar,
  BookOpen,
  Eraser,
  MoreHorizontal,
  Pencil,
} from "lucide-react";
import { Badge } from "@wmchpro/ui";
import Link from "next/link";
import { toast } from "react-hot-toast";
import { ExamCreateModal } from "./ExamCreateModal";
import { BulkUploadModal } from "./BulkUploadModal";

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
  session?: { id: string; name: string } | null;
  _count: { results: number };
}

interface Batch {
  id: string;
  name: string;
}

interface ExamSession {
  id: string;
  name: string;
  batchId: string;
  semester: number;
  startDate: string;
  endDate: string;
  isPublished: boolean;
  publishedAt?: string;
  batch: { name: string; program?: { shortName: string } };
  _count: { exams: number };
}

interface Props {
  initialExams: Exam[];
  initialTotalCount: number;
}

const EXAM_TYPES = [
  { value: "", label: "All Types" },
  { value: "INTERNAL", label: "Internal" },
  { value: "EXTERNAL", label: "External" },
  { value: "PRACTICAL", label: "Practical" },
];

const STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "false", label: "Draft" },
  { value: "true", label: "Published" },
];

const TYPE_LABELS: Record<string, string> = {
  INTERNAL: "Internal",
  EXTERNAL: "External",
  PRACTICAL: "Practical",
};

const TYPE_COLORS: Record<string, string> = {
  INTERNAL: "bg-sky-50 text-sky-700 border-sky-200",
  EXTERNAL: "bg-amber-50 text-amber-700 border-amber-200",
  PRACTICAL: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export function ExamList({ initialExams, initialTotalCount }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [exams, setExams] = useState<Exam[]>(initialExams || []);
  const [totalCount, setTotalCount] = useState(initialTotalCount || 0);
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1"));
  const [isLoading, setIsLoading] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [expandedSessions, setExpandedSessions] = useState<Set<string>>(new Set());
  const [publishingSession, setPublishingSession] = useState<string | null>(null);
  const [actionMenuSession, setActionMenuSession] = useState<string | null>(null);

  // Bulk upload state
  const [bulkUploadSession, setBulkUploadSession] = useState<{
    id: string;
    name: string;
  } | null>(null);

  // Filter state
  const [filters, setFilters] = useState({
    batchId: "",
    examType: "",
    isPublished: "",
    search: "",
  });

  useEffect(() => {
    Promise.all([
      clientApi.get<Batch[]>("/admin/batches"),
      clientApi.get<ExamSession[]>("/admin/exam-sessions"),
    ]).then(([batchRes, sessionRes]) => {
      if (batchRes.success && batchRes.data) setBatches(batchRes.data as Batch[]);
      if (sessionRes.success && sessionRes.data)
        setSessions(sessionRes.data as ExamSession[]);
    });
  }, []);

  const fetchExams = async (targetPage: number, currentFilters = filters) => {
    setIsLoading(true);
    const params = new URLSearchParams();
    params.set("page", targetPage.toString());
    params.set("limit", "50");
    if (currentFilters.batchId) params.set("batchId", currentFilters.batchId);
    if (currentFilters.examType)
      params.set("examType", currentFilters.examType);
    if (currentFilters.isPublished)
      params.set("isPublished", currentFilters.isPublished);
    if (currentFilters.search) params.set("search", currentFilters.search);

    router.replace(`?${params.toString()}`, { scroll: false });

    const result = await clientApi.getPaginated<Exam>(
      `/admin/exams?${params}`
    );

    if (result.success && result.data) {
      setExams(result.data);
      setPage(targetPage);
      if (result.pagination?.total !== undefined) {
        setTotalCount(result.pagination.total);
      }
    }
    setIsLoading(false);
  };

  const refreshAll = () => {
    fetchExams(page);
    clientApi
      .get<ExamSession[]>("/admin/exam-sessions")
      .then((res) => {
        if (res.success && res.data) setSessions(res.data as ExamSession[]);
      });
  };

  const handleFilterChange = (key: string, value: string) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    fetchExams(1, newFilters);
  };

  const clearFilters = () => {
    const cleared = { batchId: "", examType: "", isPublished: "", search: "" };
    setFilters(cleared);
    fetchExams(1, cleared);
  };

  const deleteExam = async (examId: string) => {
    if (
      !confirm(
        "Delete this exam? This will also remove all uploaded results."
      )
    )
      return;
    const res = await clientApi.delete(`/admin/exams/${examId}`);
    if (res.success) {
      toast.success("Exam deleted");
      refreshAll();
    } else {
      toast.error(res.error || "Cannot delete this exam");
    }
  };

  const publishSession = async (sessionId: string) => {
    if (
      !confirm(
        "Publish all exams in this session? This will auto-calculate grades and notify students."
      )
    )
      return;
    setPublishingSession(sessionId);
    const res = await clientApi.post(
      `/admin/exam-sessions/${sessionId}/publish`,
      {}
    );
    if (res.success) {
      toast.success((res as any).message || "Session published!");
      refreshAll();
    } else {
      toast.error(res.error || "Failed to publish session");
    }
    setPublishingSession(null);
  };

  const toggleSession = (id: string) => {
    setExpandedSessions((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const deleteSession = async (sessionId: string) => {
    if (!confirm("Delete this entire session, all its exams, and all results? This cannot be undone.")) return;
    const res = await clientApi.delete(`/admin/exams/session/${sessionId}/cascade`);
    if (res.success) {
      toast.success((res as any).message || "Session deleted");
      refreshAll();
    } else {
      toast.error(res.error || "Cannot delete session");
    }
  };

  const clearSessionResults = async (sessionId: string) => {
    if (!confirm("Clear all uploaded results for this session? Exams will be kept but all marks will be removed.")) return;
    const res = await clientApi.delete(`/admin/exams/session/${sessionId}/results`);
    if (res.success) {
      toast.success((res as any).message || "Results cleared");
      refreshAll();
    } else {
      toast.error(res.error || "Cannot clear results");
    }
  };

  const hasActiveFilters =
    filters.batchId || filters.examType || filters.isPublished || filters.search;

  // Filter sessions by batch when batch filter is active
  const filteredSessions = filters.batchId
    ? sessions.filter((s) => s.batchId === filters.batchId)
    : sessions;

  // Group exams by session
  const sessionExams = new Map<string, Exam[]>();
  const standaloneExams: Exam[] = [];
  exams.forEach((exam) => {
    if (exam.session?.id) {
      if (!sessionExams.has(exam.session.id)) sessionExams.set(exam.session.id, []);
      sessionExams.get(exam.session.id)!.push(exam);
    } else {
      standaloneExams.push(exam);
    }
  });

  return (
    <div className="space-y-5">
      <ExamCreateModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={refreshAll}
      />

      {bulkUploadSession && (
        <BulkUploadModal
          open={true}
          sessionId={bulkUploadSession.id}
          sessionName={bulkUploadSession.name}
          onClose={() => setBulkUploadSession(null)}
          onUploaded={refreshAll}
        />
      )}

      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface p-4 rounded-xl border border-border shadow-sm">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
            <input
              type="text"
              placeholder="Search subjects..."
              value={filters.search}
              onChange={(e) => handleFilterChange("search", e.target.value)}
              className="w-full h-9 pl-9 pr-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
            />
          </div>
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium border transition-colors ${
              hasActiveFilters
                ? "border-primary-300 bg-primary-50 text-primary-600"
                : "border-border bg-surface-2 text-muted hover:text-foreground"
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            Filters
            {hasActiveFilters && (
              <span className="w-1.5 h-1.5 rounded-full bg-primary-500" />
            )}
          </button>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors"
        >
          <Plus className="w-4 h-4" /> Create Exam
        </button>
      </div>

      {/* Filter Bar */}
      {showFilters && (
        <div className="flex flex-wrap items-center gap-3 bg-surface-2/50 p-4 rounded-xl border border-border">
          <select
            value={filters.batchId}
            onChange={(e) => handleFilterChange("batchId", e.target.value)}
            className="h-9 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
          >
            <option value="">All Batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <select
            value={filters.examType}
            onChange={(e) => handleFilterChange("examType", e.target.value)}
            className="h-9 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
          >
            {EXAM_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
          <select
            value={filters.isPublished}
            onChange={(e) => handleFilterChange("isPublished", e.target.value)}
            className="h-9 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
          >
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1 h-9 px-3 rounded-lg text-sm font-medium text-error hover:bg-error/5 transition-colors"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="bg-surface rounded-xl border border-border p-20 flex flex-col items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-4" />
          <p className="text-sm text-muted">Loading exams...</p>
        </div>
      ) : exams.length === 0 ? (
        <div className="bg-surface rounded-xl border border-border p-20 flex flex-col items-center justify-center">
          <div className="w-14 h-14 bg-surface-2 rounded-full flex items-center justify-center mb-4">
            <FileText className="w-7 h-7 text-muted" />
          </div>
          <p className="text-base font-medium text-foreground mb-1">
            No exams found
          </p>
          {hasActiveFilters && (
            <p className="text-xs text-muted">Try adjusting your filters</p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Session-Grouped Exams */}
          {filteredSessions.map((session) => {
            const sessionExamList = sessionExams.get(session.id) || [];
            if (sessionExamList.length === 0) return null;

            const isExpanded = expandedSessions.has(session.id);
            const totalResults = sessionExamList.reduce(
              (sum, e) => sum + e._count.results,
              0
            );
            const allPublished = sessionExamList.every((e) => e.isPublished);
            const anyPublished = sessionExamList.some((e) => e.isPublished);

            return (
              <div
                key={session.id}
                className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden"
              >
                {/* Session Header */}
                <div
                  className="flex items-center gap-4 px-5 py-4 cursor-pointer hover:bg-surface-2/30 transition-colors"
                  onClick={() => toggleSession(session.id)}
                >
                  <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-primary-50 to-primary-100 border border-primary-200 flex-shrink-0">
                    <Layers className="w-5 h-5 text-primary-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 mb-0.5">
                      <h3 className="text-sm font-semibold text-foreground truncate">
                        {session.name}
                      </h3>
                      {allPublished ? (
                        <Badge variant="success">Published</Badge>
                      ) : anyPublished ? (
                        <Badge variant="warning">Partial</Badge>
                      ) : (
                        <Badge variant="warning">Draft</Badge>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted">
                      <span>{session.batch.name}</span>
                      <span>Sem {session.semester}</span>
                      <span>
                        {sessionExamList.length} subject
                        {sessionExamList.length !== 1 ? "s" : ""}
                      </span>
                      <span>{totalResults} results</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    {!allPublished && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setBulkUploadSession({
                              id: session.id,
                              name: session.name,
                            });
                          }}
                          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition-colors"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          Bulk Upload
                        </button>
                        {totalResults > 0 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              publishSession(session.id);
                            }}
                            disabled={publishingSession === session.id}
                            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors disabled:opacity-50"
                          >
                            {publishingSession === session.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Send className="w-3.5 h-3.5" />
                            )}
                            Publish All
                          </button>
                        )}
                      </>
                    )}

                    {/* More actions dropdown */}
                    <div className="relative">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setActionMenuSession(actionMenuSession === session.id ? null : session.id);
                        }}
                        className="hidden sm:inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-foreground hover:bg-surface-2 transition-colors"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                      {actionMenuSession === session.id && (
                        <>
                          <div className="fixed inset-0 z-30" onClick={() => setActionMenuSession(null)} />
                          <div className="absolute right-0 top-full mt-1 z-40 w-48 bg-surface rounded-xl border border-border shadow-lg overflow-hidden py-1">
                            {totalResults > 0 && !allPublished && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActionMenuSession(null);
                                  clearSessionResults(session.id);
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-amber-700 hover:bg-amber-50 transition-colors"
                              >
                                <Eraser className="w-4 h-4" />
                                Clear All Results
                              </button>
                            )}
                            {!allPublished && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setActionMenuSession(null);
                                  deleteSession(session.id);
                                }}
                                className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-error hover:bg-error/5 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                                Delete Session
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>

                    {isExpanded ? (
                      <ChevronDown className="w-5 h-5 text-muted" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-muted" />
                    )}
                  </div>
                </div>

                {/* Mobile action buttons */}
                {!allPublished && (
                  <div className="flex sm:hidden items-center gap-2 px-5 pb-3">
                    <button
                      onClick={() =>
                        setBulkUploadSession({
                          id: session.id,
                          name: session.name,
                        })
                      }
                      className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Upload
                    </button>
                    {totalResults > 0 && (
                      <button
                        onClick={() => publishSession(session.id)}
                        disabled={publishingSession === session.id}
                        className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-white bg-primary-600 disabled:opacity-50"
                      >
                        {publishingSession === session.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        Publish
                      </button>
                    )}
                    {totalResults > 0 && (
                      <button
                        onClick={() => clearSessionResults(session.id)}
                        className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-amber-700 border border-amber-200 bg-amber-50"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      onClick={() => deleteSession(session.id)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-error border border-error/20 bg-error/5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {/* Expanded exam list */}
                {isExpanded && (
                  <div className="border-t border-border">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-surface-2/40">
                          <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                            Subject
                          </th>
                          <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider">
                            Type
                          </th>
                          <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider text-center">
                            Results
                          </th>
                          <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider text-center">
                            Status
                          </th>
                          <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider text-right">
                            Actions
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {sessionExamList.map((exam) => (
                          <tr
                            key={exam.id}
                            className="hover:bg-surface-2/30 transition-colors group"
                          >
                            <td className="px-5 py-3">
                              <p className="text-sm font-medium text-foreground">
                                {exam.subject.name}
                              </p>
                              <p className="text-xs text-muted">
                                {exam.subject.code} • Max: {exam.maxMarks}
                              </p>
                            </td>
                            <td className="px-5 py-3">
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${
                                  TYPE_COLORS[exam.examType] || "bg-surface-2 text-muted border-border"
                                }`}
                              >
                                {TYPE_LABELS[exam.examType] || exam.examType}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-center">
                              <span
                                className={`text-sm font-medium ${
                                  exam._count.results > 0
                                    ? "text-foreground"
                                    : "text-muted/40"
                                }`}
                              >
                                {exam._count.results}
                              </span>
                            </td>
                            <td className="px-5 py-3 text-center">
                              {exam.isPublished ? (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                                  <CheckCircle className="w-3.5 h-3.5" />
                                  Published
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                                  <Clock className="w-3.5 h-3.5" />
                                  Draft
                                </span>
                              )}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <div className="flex items-center gap-1 justify-end">
                                <Link
                                  href={`/admin/exams/${exam.id}`}
                                  className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors"
                                  title="View Details"
                                >
                                  <Eye className="w-4 h-4" />
                                </Link>
                                {!exam.isPublished && (
                                  <button
                                    onClick={() => deleteExam(exam.id)}
                                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-error hover:bg-error/5 transition-colors opacity-0 group-hover:opacity-100"
                                    title="Delete"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}

          {/* Standalone Exams (not in any session) */}
          {standaloneExams.length > 0 && (
            <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
              <div className="px-5 py-3.5 border-b border-border bg-surface-2/40 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-muted" />
                <h3 className="text-sm font-semibold text-foreground">
                  Standalone Exams
                </h3>
                <span className="text-xs text-muted ml-1">
                  ({standaloneExams.length})
                </span>
              </div>
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-2/30 border-b border-border">
                    <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">
                      Subject
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">
                      Batch
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">
                      Type
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">
                      Date
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap text-center">
                      Status
                    </th>
                    <th className="px-5 py-3 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {standaloneExams.map((exam) => (
                    <tr
                      key={exam.id}
                      className="hover:bg-surface-2/30 transition-colors group"
                    >
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="text-sm font-medium text-foreground">
                          {exam.subject.name}
                        </p>
                        <p className="text-xs text-muted">
                          {exam.subject.code} • Sem {exam.subject.semester}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className="text-sm text-foreground">
                          {exam.batch.name}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${
                            TYPE_COLORS[exam.examType] || "bg-surface-2 text-muted border-border"
                          }`}
                        >
                          {TYPE_LABELS[exam.examType] || exam.examType}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="text-sm text-foreground">
                          {new Date(exam.date).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-muted">
                          {exam._count.results} results
                        </p>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-center">
                        {exam.isPublished ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                            <CheckCircle className="w-3.5 h-3.5" />
                            Published
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                            <Clock className="w-3.5 h-3.5" />
                            Draft
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap text-right">
                        <div className="flex items-center gap-1 justify-end">
                          <Link
                            href={`/admin/exams/${exam.id}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors"
                            title="Manage Results"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          {!exam.isPublished && (
                            <button
                              onClick={() => deleteExam(exam.id)}
                              className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-error hover:bg-error/5 transition-colors opacity-0 group-hover:opacity-100"
                              title="Delete Exam"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Pagination */}
      {!isLoading && totalCount > 50 && (
        <div className="bg-surface rounded-xl border border-border px-5 py-3.5 flex items-center justify-between shadow-sm">
          <span className="text-xs text-muted font-medium">
            Showing {(page - 1) * 50 + 1} to {Math.min(page * 50, totalCount)}{" "}
            of {totalCount} exams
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
  );
}
