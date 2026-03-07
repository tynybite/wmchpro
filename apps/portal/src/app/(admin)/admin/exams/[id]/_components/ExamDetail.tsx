"use client";

import React, { useState, useMemo } from "react";
import { clientApi } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import { Upload, CheckCircle, Loader2, Send, Trash2, BarChart2, Award, TrendingUp, TrendingDown, Users, Download, X } from "lucide-react";
import { toast } from "react-hot-toast";
import { Badge } from "@wmchpro/ui";
import * as XLSX from "xlsx";

interface ResultRow {
  marksObtained: number;
  grade?: string;
  gradePoint?: number;
  percentage?: number;
  remarks?: string;
  student: {
    rollNumber: string;
    profile: { fullName: string };
  };
}

interface ParsedRow {
  rollNumber: string;
  marksObtained: number;
  grade?: string;
  remarks?: string;
}

interface Exam {
  id: string;
  maxMarks: number;
  isPublished: boolean;
  publishedAt?: string;
  examType?: string;
  date?: string;
  subject?: { id: string; name: string; code: string; semester: number };
  batch?: { id: string; name: string };
  session?: { id: string; name: string } | null;
  results: ResultRow[];
}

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

export function ExamDetail({ initialExam }: { initialExam: Exam }) {
  const router = useRouter();
  const [exam, setExam] = useState<Exam>(initialExam);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Preview Modal State
  const [previewData, setPreviewData] = useState<ParsedRow[]>([]);
  const [showPreview, setShowPreview] = useState(false);

  // ─── Stats ──────────────────────────────────────────
  const stats = useMemo(() => {
    if (exam.results.length === 0) return null;
    const marks = exam.results.map((r) => r.marksObtained);
    const total = marks.reduce((a, b) => a + b, 0);
    const avg = total / marks.length;
    const highest = Math.max(...marks);
    const lowest = Math.min(...marks);
    const passed = exam.results.filter((r) => r.grade && r.grade !== "F").length;
    const passRate = Math.round((passed / exam.results.length) * 100);

    return { avg: Math.round(avg * 100) / 100, highest, lowest, passed, failed: exam.results.length - passed, passRate };
  }, [exam.results]);

  const downloadTemplate = async () => {
    try {
      if (!exam.batch?.id) {
        toast.error("Batch ID not found, unable to generate template.");
        return;
      }
      
      const res = await clientApi.get<{ rollNumber: string }[]>(`/admin/exams/batch/${exam.batch.id}/students`);
      if (!res.success || !res.data) {
        throw new Error(res.error || "Failed to fetch students");
      }

      const wb = XLSX.utils.book_new();
      const headers = ["rollNumber", "marksObtained", "remarks"];
      const subHeaders = ["", `Max: ${exam.maxMarks}`, "Optional"];
      const dataRows = (res.data as { rollNumber: string }[]).length > 0
        ? (res.data as { rollNumber: string }[]).map(s => [s.rollNumber, null, null])
        : [["STU001", 85, "Excellent"], ["STU002", 42, ""]];

      const wsData = [headers, subHeaders, ...dataRows];
      const ws = XLSX.utils.aoa_to_sheet(wsData);
      ws["!cols"] = [{ wch: 14 }, { wch: 16 }, { wch: 24 }];
      XLSX.utils.book_append_sheet(wb, ws, "Results");
      XLSX.writeFile(wb, `${exam.subject?.code}_results_template.xlsx`);
    } catch (error) {
       toast.error("Failed to generate template");
       console.error(error);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isExcel = file.name.match(/\.xlsx?$/i);
    const isCsv = file.name.endsWith(".csv");

    if (!isExcel && !isCsv) {
      toast.error("Please upload an Excel (.xlsx) or CSV file");
      return;
    }

    try {
      if (isExcel) {
        // Parse Excel
        const data = new Uint8Array(await file.arrayBuffer());
        const workbook = XLSX.read(data, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });

        if (rows.length < 3) throw new Error("File appears empty");
        const headers = rows[0] as string[];
        const rollIdx = headers.indexOf("rollNumber");
        const marksIdx = headers.indexOf("marksObtained");
        const remarksIdx = headers.indexOf("remarks");

        if (rollIdx === -1 || marksIdx === -1) {
          throw new Error("Excel must contain 'rollNumber' and 'marksObtained' headers");
        }

        const parsedResults: ParsedRow[] = [];
        for (let i = 2; i < rows.length; i++) {
          const row = rows[i];
          if (!row || !row[rollIdx]) continue;
          parsedResults.push({
            rollNumber: String(row[rollIdx]).trim(),
            marksObtained: parseFloat(String(row[marksIdx] ?? 0)),
            remarks: remarksIdx !== -1 && row[remarksIdx] ? String(row[remarksIdx]) : undefined,
          });
        }
        setPreviewData(parsedResults);
        setShowPreview(true);
      } else {
        // Parse CSV (existing logic)
        const text = await file.text();
        const lines = text.split("\n").filter((l) => l.trim().length > 0);
        if (lines.length < 2) throw new Error("File is empty or missing headers");
        
        const headers = lines[0].split(",").map(h => h.trim());
        const rollIdx = headers.indexOf("rollNumber");
        const marksIdx = headers.indexOf("marksObtained");
        const gradeIdx = headers.indexOf("grade");
        const remarksIdx = headers.indexOf("remarks");

        if (rollIdx === -1 || marksIdx === -1) {
          throw new Error("CSV must contain 'rollNumber' and 'marksObtained' headers");
        }

        const parsedResults: ParsedRow[] = [];
        for (let i = 1; i < lines.length; i++) {
          const row = lines[i].split(",").map(cell => cell.trim());
          if (row.length < 2) continue;
          parsedResults.push({
            rollNumber: row[rollIdx],
            marksObtained: parseFloat(row[marksIdx]),
            grade: gradeIdx !== -1 ? row[gradeIdx] : undefined,
            remarks: remarksIdx !== -1 && row[remarksIdx] ? row[remarksIdx] : undefined,
          });
        }
        setPreviewData(parsedResults);
        setShowPreview(true);
      }
    } catch (err: any) {
      toast.error(err.message || "Could not parse file");
    } finally {
      e.target.value = "";
    }
  };

  const updatePreviewRow = (index: number, field: keyof ParsedRow, value: any) => {
    setPreviewData(prev => {
      const copy = [...prev];
      copy[index] = { ...copy[index], [field]: value };
      return copy;
    });
  };

  const submitPreviewUpload = async () => {
    setIsUploading(true);
    try {
      const res = await clientApi.post(`/admin/exams/${exam.id}/results/csv`, { results: previewData });
      if (res.success) {
        toast.success("Successfully uploaded marks!");
        setShowPreview(false);
        setPreviewData([]);
        router.refresh();
      } else {
        toast.error(res.error || "Failed to upload marks");
      }
    } catch (err: any) {
      toast.error(err.message || "An error occurred");
    } finally {
      setIsUploading(false);
    }
  };

  const publishResults = async () => {
    if (!confirm("Are you sure? This will auto-calculate grades and send emails to all students with results.")) return;
    
    setIsPublishing(true);
    const res = await clientApi.post(`/admin/exams/${exam.id}/publish`, {});
    
    if (res.success) {
      toast.success("Results published — grades calculated and students notified!");
      setExam(prev => ({ ...prev, isPublished: true, publishedAt: new Date().toISOString() }));
      router.refresh();
    } else {
      toast.error(res.error || "Failed to publish");
    }
    setIsPublishing(false);
  };

  const deleteExam = async () => {
    if (!confirm("Delete this exam and all its results? This cannot be undone.")) return;
    setIsDeleting(true);
    const res = await clientApi.delete(`/admin/exams/${exam.id}`);
    if (res.success) {
      toast.success("Exam deleted");
      router.push("/admin/exams");
    } else {
      toast.error(res.error || "Cannot delete this exam");
    }
    setIsDeleting(false);
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="bg-surface p-6 rounded-xl border border-border shadow-sm">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h2 className="font-semibold text-xl text-foreground">
                {exam.subject?.name || "Exam Details"}
              </h2>
              {exam.isPublished ? (
                <Badge variant="success">Published</Badge>
              ) : (
                <Badge variant="warning">Draft</Badge>
              )}
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
              {exam.subject && <span>{exam.subject.code} • Sem {exam.subject.semester}</span>}
              {exam.batch && <span>{exam.batch.name}</span>}
              {exam.examType && <span>{exam.examType}</span>}
              {exam.date && <span>{new Date(exam.date).toLocaleDateString()}</span>}
              <span>Max Marks: {exam.maxMarks}</span>
            </div>
            {exam.session && (
              <p className="text-xs text-primary-600 mt-1">Session: {exam.session.name}</p>
            )}
          </div>
          
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            {!exam.isPublished && (
              <>
                <button 
                  onClick={downloadTemplate}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border border-border bg-surface-2 hover:bg-surface-3 transition-colors"
                  title="Download Excel Template"
                >
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Template</span>
                </button>
                <div className="relative overflow-hidden">
                  <input 
                    type="file" accept=".xlsx,.xls,.csv"
                    onChange={handleFileUpload}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                  />
                  <button className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-border bg-surface-2 hover:bg-surface-3 transition-colors">
                    <Upload className="w-4 h-4" />
                    Upload Excel
                  </button>
                </div>
                <button
                  onClick={deleteExam}
                  disabled={isDeleting}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-error border border-error/20 hover:bg-error/5 transition-colors disabled:opacity-50"
                  title="Delete Exam"
                >
                  {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                </button>
              </>
            )}
            
            <button 
              disabled={exam.isPublished || exam.results.length === 0 || isPublishing}
              onClick={publishResults}
              className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isPublishing ? <Loader2 className="w-4 h-4 animate-spin" /> : (exam.isPublished ? <CheckCircle className="w-4 h-4" /> : <Send className="w-4 h-4" />)}
              {exam.isPublished ? "Published" : "Publish Results"}
            </button>
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => !isUploading && setShowPreview(false)} />
          <div className="relative bg-surface rounded-2xl border border-border shadow-2xl w-full max-w-4xl mx-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Preview & Edit Uploaded Results</h2>
                <p className="text-sm text-muted mt-0.5">Please review the parsed data and make any adjustments before saving.</p>
              </div>
              <button 
                onClick={() => !isUploading && setShowPreview(false)} 
                disabled={isUploading}
                className="p-1.5 rounded-lg hover:bg-surface-2 transition-colors disabled:opacity-50"
              >
                <X className="w-5 h-5 text-muted" />
              </button>
            </div>
            
            <div className="flex-1 overflow-auto p-6">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-2/50 border-y border-border">
                    <th className="px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Roll No.</th>
                    <th className="px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Marks (Max: {exam.maxMarks})</th>
                    <th className="px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Remarks (Opt)</th>
                    <th className="px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider w-16 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {previewData.map((row, i) => (
                    <tr key={i} className="hover:bg-surface-2/50 transition-colors">
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={row.rollNumber}
                          onChange={(e) => updatePreviewRow(i, "rollNumber", e.target.value)}
                          className="h-9 w-full px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300 font-medium"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="number"
                          step="0.01"
                          value={row.marksObtained}
                          onChange={(e) => updatePreviewRow(i, "marksObtained", parseFloat(e.target.value))}
                          className="h-9 w-full px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                        />
                      </td>
                      <td className="px-4 py-2">
                        <input
                          type="text"
                          value={row.remarks || ""}
                          placeholder="Optional remark"
                          onChange={(e) => updatePreviewRow(i, "remarks", e.target.value)}
                          className="h-9 w-full px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                        />
                      </td>
                      <td className="px-4 py-2 text-center">
                        <button 
                          onClick={() => setPreviewData(prev => prev.filter((_, idx) => idx !== i))}
                          className="p-2 w-9 h-9 inline-flex items-center justify-center rounded-lg text-muted hover:text-error hover:bg-error/5 transition-colors"
                          title="Remove Row"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {previewData.length === 0 && (
                     <tr>
                        <td colSpan={4} className="py-8 text-center text-sm text-muted">
                            No data found in CSV or all rows removed.
                        </td>
                     </tr>
                  )}
                </tbody>
              </table>
              <div className="mt-4">
                 <button 
                    onClick={() => setPreviewData(prev => [...prev, { rollNumber: "", marksObtained: 0 }])}
                    className="text-sm font-medium text-primary-600 hover:text-primary-700 flex items-center gap-1"
                 >
                   <span className="text-xl leading-none">+</span> Add Row
                 </button>
              </div>
            </div>

            <div className="p-6 border-t border-border flex justify-end gap-3 bg-surface-2/30">
              <button 
                type="button" 
                onClick={() => setShowPreview(false)} 
                disabled={isUploading}
                className="px-4 py-2 text-sm font-medium text-muted hover:text-foreground transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button 
                onClick={submitPreviewUpload} 
                disabled={isUploading || previewData.length === 0} 
                className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors disabled:opacity-50"
              >
                {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                Save Results
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Statistics Cards */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-surface rounded-xl border border-border p-4 shadow-sm text-center">
            <Users className="w-5 h-5 mx-auto mb-2 text-sky-600" />
            <p className="text-xl font-bold text-foreground">{exam.results.length}</p>
            <p className="text-xs text-muted">Total Students</p>
          </div>
          <div className="bg-surface rounded-xl border border-border p-4 shadow-sm text-center">
            <BarChart2 className="w-5 h-5 mx-auto mb-2 text-indigo-600" />
            <p className="text-xl font-bold text-foreground">{stats.avg}</p>
            <p className="text-xs text-muted">Average</p>
          </div>
          <div className="bg-surface rounded-xl border border-border p-4 shadow-sm text-center">
            <TrendingUp className="w-5 h-5 mx-auto mb-2 text-emerald-600" />
            <p className="text-xl font-bold text-foreground">{stats.highest}</p>
            <p className="text-xs text-muted">Highest</p>
          </div>
          <div className="bg-surface rounded-xl border border-border p-4 shadow-sm text-center">
            <TrendingDown className="w-5 h-5 mx-auto mb-2 text-amber-600" />
            <p className="text-xl font-bold text-foreground">{stats.lowest}</p>
            <p className="text-xs text-muted">Lowest</p>
          </div>
          <div className="bg-surface rounded-xl border border-border p-4 shadow-sm text-center">
            <CheckCircle className="w-5 h-5 mx-auto mb-2 text-emerald-600" />
            <p className="text-xl font-bold text-foreground">{stats.passRate}%</p>
            <p className="text-xs text-muted">Pass Rate</p>
          </div>
          <div className="bg-surface rounded-xl border border-border p-4 shadow-sm text-center">
            <Award className="w-5 h-5 mx-auto mb-2 text-rose-600" />
            <p className="text-xl font-bold text-foreground">{stats.failed}</p>
            <p className="text-xs text-muted">Failed</p>
          </div>
        </div>
      )}

      {/* Results Table */}
      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="p-4 border-b border-border bg-surface-2/50 flex justify-between items-center">
            <h4 className="font-medium text-sm">Results ({exam.results.length})</h4>
            {exam.isPublished && <Badge variant="success">Published on {new Date(exam.publishedAt!).toLocaleDateString()}</Badge>}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-2/50 border-b border-border">
                <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider">Roll No.</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider">Student Name</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider text-right">Marks</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider text-center">Grade</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider text-right">GP</th>
                <th className="px-5 py-3.5 text-xs font-semibold text-muted uppercase tracking-wider">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {exam.results.length === 0 ? (
                 <tr>
                    <td colSpan={6} className="py-12 text-center text-sm text-muted">
                        No results uploaded yet. Use the Upload Excel button to bulk import marks.
                    </td>
                 </tr>
              ) : (
                exam.results.map((res, i) => (
                  <tr key={res.student.rollNumber || i} className="hover:bg-surface-2/50 transition-colors">
                    <td className="px-5 py-3.5 text-sm font-medium">{res.student.rollNumber}</td>
                    <td className="px-5 py-3.5 text-sm">{res.student.profile.fullName}</td>
                    <td className="px-5 py-3.5 text-sm font-medium text-right">
                      {res.marksObtained} / {exam.maxMarks}
                      {res.percentage != null && (
                        <span className="text-xs text-muted ml-1">({res.percentage}%)</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      {res.grade ? (
                        <span className={`inline-flex items-center justify-center w-9 h-7 rounded-md text-xs font-bold ${GRADE_COLORS[res.grade] || "text-muted bg-surface-2"}`}>
                          {res.grade}
                        </span>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-right">
                      {res.gradePoint != null ? res.gradePoint.toFixed(1) : "—"}
                    </td>
                    <td className="px-5 py-3.5 text-sm text-muted">{res.remarks || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
