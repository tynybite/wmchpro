"use client";

import React, { useState, useEffect, useMemo } from "react";
import { clientApi } from "@/lib/api-client";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  Loader2,
  FileText,
  BarChart3,
  Table2,
  Filter,
  X,
  Download,
  ChevronRight,
  TrendingUp,
  TrendingDown,
  Users,
  Award,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { Badge } from "@wmchpro/ui";

// ─── Types ───────────────────────────────────────────────────────

interface ResultRow {
  id: string;
  studentId: string;
  studentName: string;
  rollNumber: string | null;
  enrollmentNumber: string;
  subjectName: string;
  subjectCode: string;
  semester: number;
  credits: number;
  batchName: string;
  examType: string;
  examDate: string;
  maxMarks: number;
  marksObtained: number;
  percentage: number | null;
  grade: string | null;
  gradePoint: number | null;
  remarks: string | null;
}

interface Batch {
  id: string;
  name: string;
}

interface AnalyticsData {
  totalResults: number;
  gradeDistribution: { grade: string; count: number }[];
  subjectAverages: { subject: string; code: string; averagePercentage: number; totalStudents: number }[];
  passFailRate: { passed: number; failed: number; passRate: number };
  topPerformers: { studentId: string; name: string; rollNumber: string | null; averagePercentage: number; examsAttempted: number }[];
  bottomPerformers: { studentId: string; name: string; rollNumber: string | null; averagePercentage: number; examsAttempted: number }[];
}

interface Props {
  initialResults: ResultRow[];
  initialTotalCount: number;
}

const TYPE_LABELS: Record<string, string> = {
  INTERNAL: "Internal",
  EXTERNAL: "External",
  PRACTICAL: "Practical",
};

const GRADE_COLORS: Record<string, string> = {
  O: "text-emerald-600 bg-emerald-50",
  "A+": "text-teal-600 bg-teal-50",
  A: "text-sky-600 bg-sky-50",
  "B+": "text-blue-600 bg-blue-50",
  B: "text-indigo-600 bg-indigo-50",
  C: "text-amber-600 bg-amber-50",
  D: "text-orange-600 bg-orange-50",
  F: "text-red-600 bg-red-50",
};

// ─── Component ───────────────────────────────────────────────────

export function ResultsDashboard({ initialResults, initialTotalCount }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<"browser" | "analytics">("browser");
  const [results, setResults] = useState<ResultRow[]>(initialResults);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1"));
  const [isLoading, setIsLoading] = useState(false);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [filters, setFilters] = useState({
    batchId: "",
    semester: "",
    examType: "",
    search: "",
  });

  useEffect(() => {
    clientApi.get<Batch[]>("/admin/batches").then((res) => {
      if (res.success && res.data) setBatches(res.data as Batch[]);
    });
  }, []);

  const fetchResults = async (targetPage: number, currentFilters = filters) => {
    setIsLoading(true);
    const params = new URLSearchParams();
    params.set("page", targetPage.toString());
    params.set("limit", "50");
    if (currentFilters.batchId) params.set("batchId", currentFilters.batchId);
    if (currentFilters.semester) params.set("semester", currentFilters.semester);
    if (currentFilters.examType) params.set("examType", currentFilters.examType);
    if (currentFilters.search) params.set("search", currentFilters.search);

    const result = await clientApi.getPaginated<ResultRow>(`/admin/results?${params}`);
    if (result.success && result.data) {
      setResults(result.data);
      setPage(targetPage);
      if (result.pagination?.total !== undefined) setTotalCount(result.pagination.total);
    }
    setIsLoading(false);
  };

  const fetchAnalytics = async () => {
    setAnalyticsLoading(true);
    const params = new URLSearchParams();
    if (filters.batchId) params.set("batchId", filters.batchId);
    if (filters.semester) params.set("semester", filters.semester);

    const res = await clientApi.get<AnalyticsData>(`/admin/results/analytics?${params}`);
    if (res.success && res.data) setAnalyticsData(res.data as AnalyticsData);
    setAnalyticsLoading(false);
  };

  useEffect(() => {
    if (activeTab === "analytics" && !analyticsData) fetchAnalytics();
  }, [activeTab]);

  const handleFilterChange = (key: string, value: string) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    fetchResults(1, newFilters);
    if (activeTab === "analytics") {
      setAnalyticsData(null); // Reset to trigger refetch
    }
  };

  const clearFilters = () => {
    const cleared = { batchId: "", semester: "", examType: "", search: "" };
    setFilters(cleared);
    fetchResults(1, cleared);
    if (activeTab === "analytics") setAnalyticsData(null);
  };

  const hasActiveFilters = filters.batchId || filters.semester || filters.examType || filters.search;

  return (
    <div className="space-y-6">
      {/* Tab Switcher */}
      <div className="flex items-center gap-6 border-b border-border">
        <button
          onClick={() => setActiveTab("browser")}
          className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "browser"
              ? "border-primary-500 text-primary-600"
              : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          <Table2 className="w-4 h-4" /> Results Browser
        </button>
        <button
          onClick={() => { setActiveTab("analytics"); if (!analyticsData) fetchAnalytics(); }}
          className={`flex items-center gap-2 pb-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === "analytics"
              ? "border-primary-500 text-primary-600"
              : "border-transparent text-muted hover:text-foreground"
          }`}
        >
          <BarChart3 className="w-4 h-4" /> Analytics
        </button>
      </div>

      {/* Shared Filters */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface p-4 rounded-xl border border-border shadow-sm">
        <div className="flex items-center gap-2 w-full sm:w-auto">
          {activeTab === "browser" && (
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
              <input
                type="text"
                placeholder="Search students..."
                value={filters.search}
                onChange={(e) => handleFilterChange("search", e.target.value)}
                className="w-full h-9 pl-9 pr-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
              />
            </div>
          )}
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={`flex items-center gap-1.5 h-9 px-3 rounded-lg text-sm font-medium border transition-colors ${
              hasActiveFilters ? "border-primary-300 bg-primary-50 text-primary-600" : "border-border bg-surface-2 text-muted hover:text-foreground"
            }`}
          >
            <Filter className="w-3.5 h-3.5" /> Filters
            {hasActiveFilters && <span className="w-1.5 h-1.5 rounded-full bg-primary-500" />}
          </button>
        </div>
        <div className="text-xs text-muted font-medium">
          {totalCount} result{totalCount !== 1 ? "s" : ""} total
        </div>
      </div>

      {showFilters && (
        <div className="flex flex-wrap items-center gap-3 bg-surface-2/50 p-4 rounded-xl border border-border">
          <select
            value={filters.batchId}
            onChange={(e) => handleFilterChange("batchId", e.target.value)}
            className="h-9 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
          >
            <option value="">All Batches</option>
            {batches.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}
          </select>
          <select
            value={filters.semester}
            onChange={(e) => handleFilterChange("semester", e.target.value)}
            className="h-9 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
          >
            <option value="">All Semesters</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s) => (<option key={s} value={s}>Semester {s}</option>))}
          </select>
          <select
            value={filters.examType}
            onChange={(e) => handleFilterChange("examType", e.target.value)}
            className="h-9 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
          >
            <option value="">All Types</option>
            <option value="INTERNAL">Internal</option>
            <option value="EXTERNAL">External</option>
            <option value="PRACTICAL">Practical</option>
          </select>
          {hasActiveFilters && (
            <button onClick={clearFilters} className="flex items-center gap-1 h-9 px-3 rounded-lg text-sm font-medium text-error hover:bg-error/5 transition-colors">
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>
      )}

      {/* Tab Content */}
      {activeTab === "browser" ? (
        <ResultsBrowserTab
          results={results}
          totalCount={totalCount}
          page={page}
          isLoading={isLoading}
          onPageChange={(p) => fetchResults(p)}
          hasActiveFilters={!!hasActiveFilters}
        />
      ) : (
        <AnalyticsTab data={analyticsData} isLoading={analyticsLoading} />
      )}
    </div>
  );
}

// ─── Results Browser Tab ─────────────────────────────────────────

function ResultsBrowserTab({
  results,
  totalCount,
  page,
  isLoading,
  onPageChange,
  hasActiveFilters,
}: {
  results: ResultRow[];
  totalCount: number;
  page: number;
  isLoading: boolean;
  onPageChange: (page: number) => void;
  hasActiveFilters: boolean;
}) {
  return (
    <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden min-h-[500px] flex flex-col">
      <div className="overflow-x-auto flex-1">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-2/50 border-b border-border">
              <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Student</th>
              <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Subject</th>
              <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Type</th>
              <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap text-right">Marks</th>
              <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap text-center">Grade</th>
              <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap text-right">GP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="py-20 text-center">
                  <Loader2 className="w-8 h-8 animate-spin text-primary-600 mx-auto mb-4" />
                  <p className="text-sm text-muted">Loading results...</p>
                </td>
              </tr>
            ) : results.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-20 text-center">
                  <div className="w-12 h-12 bg-surface-2 rounded-full flex items-center justify-center mx-auto mb-3">
                    <FileText className="w-6 h-6 text-muted" />
                  </div>
                  <p className="text-sm font-medium text-foreground">No results found</p>
                  {hasActiveFilters && <p className="text-xs text-muted mt-1">Try adjusting your filters</p>}
                </td>
              </tr>
            ) : (
              results.map((r) => (
                <tr key={r.id} className="hover:bg-surface-2/50 transition-colors">
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <p className="text-sm font-medium text-foreground">{r.studentName}</p>
                    <p className="text-xs text-muted">{r.rollNumber || r.enrollmentNumber} • {r.batchName}</p>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <p className="text-sm text-foreground">{r.subjectName}</p>
                    <p className="text-xs text-muted">{r.subjectCode} • Sem {r.semester}</p>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap">
                    <span className="text-xs font-medium text-muted">{TYPE_LABELS[r.examType] || r.examType}</span>
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-right">
                    <span className="text-sm font-semibold text-foreground">{r.marksObtained}</span>
                    <span className="text-xs text-muted"> / {r.maxMarks}</span>
                    {r.percentage != null && (
                      <p className="text-xs text-muted">{r.percentage}%</p>
                    )}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-center">
                    {r.grade ? (
                      <span className={`inline-flex items-center justify-center w-9 h-7 rounded-md text-xs font-bold ${GRADE_COLORS[r.grade] || "text-muted bg-surface-2"}`}>
                        {r.grade}
                      </span>
                    ) : (
                      <span className="text-xs text-muted">—</span>
                    )}
                  </td>
                  <td className="px-5 py-3.5 whitespace-nowrap text-right">
                    <span className="text-sm font-medium text-foreground">{r.gradePoint != null ? r.gradePoint.toFixed(1) : "—"}</span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {!isLoading && totalCount > 50 && (
        <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-surface-2/50 mt-auto">
          <span className="text-xs text-muted font-medium">
            Showing {(page - 1) * 50 + 1} to {Math.min(page * 50, totalCount)} of {totalCount}
          </span>
          <div className="flex items-center gap-1.5">
            <button onClick={() => onPageChange(page - 1)} disabled={page === 1} className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors">Prev</button>
            <button onClick={() => onPageChange(page + 1)} disabled={page >= Math.ceil(totalCount / 50)} className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Analytics Tab ───────────────────────────────────────────────

function AnalyticsTab({ data, isLoading }: { data: AnalyticsData | null; isLoading: boolean }) {
  if (isLoading || !data) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (data.totalResults === 0) {
    return (
      <div className="bg-surface rounded-xl border border-border p-12 flex flex-col items-center justify-center text-center">
        <div className="w-16 h-16 bg-surface-2 rounded-full flex items-center justify-center mb-4">
          <BarChart3 className="w-8 h-8 text-muted" />
        </div>
        <h2 className="text-xl font-semibold mb-2">No Analytics Data</h2>
        <p className="text-muted text-sm max-w-sm">Publish exam results to see analytics and performance trends.</p>
      </div>
    );
  }

  const maxGradeCount = Math.max(...data.gradeDistribution.map((g) => g.count), 1);
  const maxSubjectAvg = Math.max(...data.subjectAverages.map((s) => s.averagePercentage), 1);

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface rounded-xl border border-border p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-muted uppercase tracking-wider">Total Results</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{data.totalResults.toLocaleString()}</p>
        </div>
        <div className="bg-surface rounded-xl border border-border p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-muted uppercase tracking-wider">Pass Rate</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{data.passFailRate.passRate}%</p>
          <p className="text-xs text-muted mt-1">{data.passFailRate.passed} passed, {data.passFailRate.failed} failed</p>
        </div>
        <div className="bg-surface rounded-xl border border-border p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-muted uppercase tracking-wider">Top Scorer</span>
          </div>
          {data.topPerformers[0] ? (
            <>
              <p className="text-lg font-bold text-foreground truncate">{data.topPerformers[0].name}</p>
              <p className="text-xs text-muted">{data.topPerformers[0].averagePercentage}% avg</p>
            </>
          ) : (
            <p className="text-sm text-muted">—</p>
          )}
        </div>
        <div className="bg-surface rounded-xl border border-border p-5 shadow-sm">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-xs font-medium text-muted uppercase tracking-wider">Subjects</span>
          </div>
          <p className="text-2xl font-bold text-foreground">{data.subjectAverages.length}</p>
        </div>
      </div>

      {/* Grade Distribution */}
      <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
        <h3 className="font-semibold text-lg text-foreground mb-1">Grade Distribution</h3>
        <p className="text-sm text-muted mb-6">Number of students achieving each grade</p>
        <div className="space-y-3">
          {data.gradeDistribution.map((g) => (
            <div key={g.grade} className="flex items-center gap-3">
              <span className={`inline-flex items-center justify-center w-10 h-7 rounded-md text-xs font-bold ${GRADE_COLORS[g.grade] || "text-muted bg-surface-2"}`}>
                {g.grade}
              </span>
              <div className="flex-1 h-7 bg-surface-2 rounded-lg overflow-hidden">
                <div
                  className="h-full bg-primary-500/20 rounded-lg flex items-center pl-3 transition-all"
                  style={{ width: `${Math.max((g.count / maxGradeCount) * 100, 4)}%` }}
                >
                  <span className="text-xs font-medium text-primary-700">{g.count}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Subject Averages */}
      <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
        <h3 className="font-semibold text-lg text-foreground mb-1">Subject-wise Averages</h3>
        <p className="text-sm text-muted mb-6">Average percentage scored across subjects</p>
        <div className="space-y-3">
          {data.subjectAverages.map((s) => (
            <div key={s.code} className="flex items-center gap-3">
              <div className="w-28 shrink-0">
                <p className="text-sm font-medium text-foreground truncate" title={s.subject}>{s.subject}</p>
                <p className="text-xs text-muted">{s.code} • {s.totalStudents} students</p>
              </div>
              <div className="flex-1 h-7 bg-surface-2 rounded-lg overflow-hidden">
                <div
                  className={`h-full rounded-lg flex items-center justify-end pr-3 transition-all ${
                    s.averagePercentage >= 60 ? "bg-emerald-500/20" : s.averagePercentage >= 40 ? "bg-amber-500/20" : "bg-red-500/20"
                  }`}
                  style={{ width: `${Math.max(s.averagePercentage, 4)}%` }}
                >
                  <span className="text-xs font-medium text-foreground">{s.averagePercentage}%</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top & Bottom Performers */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
            <h3 className="font-semibold text-foreground">Top 5 Performers</h3>
          </div>
          <div className="space-y-3">
            {data.topPerformers.map((p, i) => (
              <div key={p.studentId} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center text-xs font-bold">{i + 1}</span>
                  <div>
                    <p className="text-sm font-medium text-foreground">{p.name}</p>
                    <p className="text-xs text-muted">{p.rollNumber || "—"} • {p.examsAttempted} exams</p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-emerald-600">{p.averagePercentage}%</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-surface rounded-xl border border-border p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-4">
            <TrendingDown className="w-5 h-5 text-amber-600" />
            <h3 className="font-semibold text-foreground">Needs Improvement</h3>
          </div>
          <div className="space-y-3">
            {data.bottomPerformers.map((p, i) => (
              <div key={p.studentId} className="flex items-center justify-between py-2 border-b border-border last:border-0">
                <div className="flex items-center gap-3">
                  <span className="w-6 h-6 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center text-xs font-bold">{i + 1}</span>
                  <div>
                    <p className="text-sm font-medium text-foreground">{p.name}</p>
                    <p className="text-xs text-muted">{p.rollNumber || "—"} • {p.examsAttempted} exams</p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-amber-600">{p.averagePercentage}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
