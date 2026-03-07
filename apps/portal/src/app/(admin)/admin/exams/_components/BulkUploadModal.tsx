"use client";

import React, { useState, useEffect, useCallback } from "react";
import { clientApi } from "@/lib/api-client";
import {
  X,
  Loader2,
  Download,
  Upload,
  FileSpreadsheet,
  CheckCircle,
  AlertTriangle,
  Send,
  ArrowRight,
  ArrowLeft,
} from "lucide-react";
import { toast } from "react-hot-toast";
import * as XLSX from "xlsx";

interface TemplateData {
  session: { id: string; name: string; batchName: string };
  subjects: { examId: string; code: string; name: string; maxMarks: number }[];
  students: { rollNumber: string; name: string }[];
}

interface ParsedRow {
  rollNumber: string;
  studentName?: string;
  subjects: Record<string, number | null>;
}

interface Props {
  open: boolean;
  sessionId: string;
  sessionName: string;
  onClose: () => void;
  onUploaded: () => void;
}

type Step = "download" | "upload" | "preview" | "result";

export function BulkUploadModal({
  open,
  sessionId,
  sessionName,
  onClose,
  onUploaded,
}: Props) {
  const [step, setStep] = useState<Step>("download");
  const [templateData, setTemplateData] = useState<TemplateData | null>(null);
  const [isLoadingTemplate, setIsLoadingTemplate] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedRow[]>([]);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadResult, setUploadResult] = useState<any>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Fetch template data on open
  useEffect(() => {
    if (!open || !sessionId) return;
    setIsLoadingTemplate(true);
    setStep("download");
    setParsedData([]);
    setValidationErrors([]);
    setUploadResult(null);

    clientApi
      .get<TemplateData>(`/admin/exams/session/${sessionId}/template`)
      .then((res) => {
        if (res.success && res.data) {
          setTemplateData(res.data as TemplateData);
        } else {
          toast.error("Failed to load template data");
        }
      })
      .finally(() => setIsLoadingTemplate(false));
  }, [open, sessionId]);

  const downloadTemplate = useCallback(() => {
    if (!templateData) return;

    const wb = XLSX.utils.book_new();

    // Build header row: rollNumber | Student Name | Subject1 | Subject2 | ...
    const headers = [
      "rollNumber",
      "studentName",
      ...templateData.subjects.map((s) => s.code),
    ];

    // Build secondary header with subject names + max marks
    const subHeaders = [
      "",
      "",
      ...templateData.subjects.map((s) => `${s.name} (Max: ${s.maxMarks})`),
    ];

    // Build student rows
    const dataRows = templateData.students.map((s) => {
      const row: (string | number | null)[] = [s.rollNumber, s.name];
      templateData.subjects.forEach(() => row.push(null));
      return row;
    });

    const wsData = [headers, subHeaders, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // Set column widths
    ws["!cols"] = [
      { wch: 14 },
      { wch: 24 },
      ...templateData.subjects.map(() => ({ wch: 16 })),
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Results");
    XLSX.writeFile(
      wb,
      `${sessionName.replace(/[^a-zA-Z0-9]/g, "_")}_results_template.xlsx`
    );
    toast.success("Template downloaded!");
  }, [templateData, sessionName]);

  const parseExcel = useCallback(
    (file: File) => {
      if (!templateData) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = new Uint8Array(e.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: "array" });
          const sheet = workbook.Sheets[workbook.SheetNames[0]];
          const rows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });

          if (rows.length < 3) {
            toast.error("File appears empty or missing headers");
            return;
          }

          const headerRow = rows[0] as string[];
          // Skip row 1 (sub-headers), data starts at row 2
          const errors: string[] = [];
          const parsed: ParsedRow[] = [];

          // Map column indices to subject codes
          const subjectCols: { index: number; code: string; maxMarks: number }[] = [];
          templateData.subjects.forEach((s) => {
            const idx = headerRow.indexOf(s.code);
            if (idx === -1) {
              errors.push(`Subject column "${s.code}" not found in Excel`);
            } else {
              subjectCols.push({ index: idx, code: s.code, maxMarks: s.maxMarks });
            }
          });

          const rollIdx = headerRow.indexOf("rollNumber");
          if (rollIdx === -1) {
            toast.error('Missing "rollNumber" column in Excel');
            return;
          }

          for (let i = 2; i < rows.length; i++) {
            const row = rows[i];
            if (!row || !row[rollIdx]) continue;

            const rollNumber = String(row[rollIdx]).trim();
            const subjects: Record<string, number | null> = {};

            subjectCols.forEach(({ index, code, maxMarks }) => {
              const val = row[index];
              if (val === null || val === undefined || val === "") {
                subjects[code] = null;
              } else {
                const marks = parseFloat(String(val));
                if (isNaN(marks)) {
                  errors.push(`Row ${i + 1} (${rollNumber}): Invalid marks for ${code}`);
                  subjects[code] = null;
                } else if (marks > maxMarks) {
                  errors.push(
                    `Row ${i + 1} (${rollNumber}): ${code} marks (${marks}) exceed max (${maxMarks})`
                  );
                  subjects[code] = marks;
                } else {
                  subjects[code] = marks;
                }
              }
            });

            parsed.push({
              rollNumber,
              studentName: row[rollIdx + 1] ? String(row[rollIdx + 1]).trim() : undefined,
              subjects,
            });
          }

          setParsedData(parsed);
          setValidationErrors(errors);
          setStep("preview");
        } catch (err: any) {
          toast.error(err.message || "Failed to parse Excel file");
        }
      };
      reader.readAsArrayBuffer(file);
    },
    [templateData]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.match(/\.xlsx?$/i)) {
      toast.error("Please upload an Excel file (.xlsx)");
      return;
    }
    parseExcel(file);
    e.target.value = "";
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (!file) return;
      if (!file.name.match(/\.xlsx?$/i)) {
        toast.error("Please upload an Excel file (.xlsx)");
        return;
      }
      parseExcel(file);
    },
    [parseExcel]
  );

  const submitResults = async () => {
    if (!templateData || parsedData.length === 0) return;
    setIsUploading(true);

    const payload = {
      results: parsedData.map((row) => ({
        rollNumber: row.rollNumber,
        subjects: row.subjects,
      })),
    };

    try {
      const res = await clientApi.post(
        `/admin/exams/session/${sessionId}/results/bulk`,
        payload
      );
      if (res.success) {
        setUploadResult(res);
        setStep("result");
        onUploaded();
      } else {
        toast.error(res.error || "Upload failed");
      }
    } catch (err: any) {
      toast.error(err.message || "An error occurred");
    } finally {
      setIsUploading(false);
    }
  };

  if (!open) return null;

  const filledCount = parsedData.reduce((total, row) => {
    return (
      total +
      Object.values(row.subjects).filter(
        (v) => v !== null && v !== undefined
      ).length
    );
  }, 0);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => !isUploading && onClose()}
      />
      <div className="relative bg-surface rounded-2xl border border-border shadow-2xl w-full max-w-5xl mx-4 max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-border bg-gradient-to-r from-surface to-surface-2/50">
          <div className="flex-1 min-w-0">
            <h2 className="text-lg font-semibold text-foreground truncate">
              Bulk Upload Results
            </h2>
            <p className="text-sm text-muted mt-0.5 truncate">{sessionName}</p>
          </div>

          {/* Step Indicator */}
          <div className="hidden sm:flex items-center gap-1 mx-6">
            {(["download", "upload", "preview", "result"] as Step[]).map(
              (s, i) => (
                <React.Fragment key={s}>
                  <div
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-all ${
                      step === s
                        ? "bg-primary-100 text-primary-700 ring-1 ring-primary-200"
                        : (["download", "upload", "preview", "result"] as Step[]).indexOf(step) > i
                        ? "bg-emerald-50 text-emerald-600"
                        : "text-muted"
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                        step === s
                          ? "bg-primary-600 text-white"
                          : (["download", "upload", "preview", "result"] as Step[]).indexOf(step) > i
                          ? "bg-emerald-500 text-white"
                          : "bg-surface-2 text-muted"
                      }`}
                    >
                      {(["download", "upload", "preview", "result"] as Step[]).indexOf(step) > i ? "✓" : i + 1}
                    </span>
                    <span className="hidden lg:inline">
                      {s === "download"
                        ? "Template"
                        : s === "upload"
                        ? "Upload"
                        : s === "preview"
                        ? "Preview"
                        : "Done"}
                    </span>
                  </div>
                  {i < 3 && (
                    <div
                      className={`w-4 h-px ${
                        (["download", "upload", "preview", "result"] as Step[]).indexOf(step) > i
                          ? "bg-emerald-300"
                          : "bg-border"
                      }`}
                    />
                  )}
                </React.Fragment>
              )
            )}
          </div>

          <button
            onClick={() => !isUploading && onClose()}
            disabled={isUploading}
            className="p-2 rounded-lg hover:bg-surface-2 transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5 text-muted" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto">
          {isLoadingTemplate ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-3" />
              <p className="text-sm text-muted">Loading template data...</p>
            </div>
          ) : step === "download" ? (
            /* ── Step 1: Download Template ── */
            <div className="p-8">
              <div className="max-w-lg mx-auto text-center">
                <div className="w-16 h-16 mx-auto mb-5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 border border-emerald-100 flex items-center justify-center">
                  <FileSpreadsheet className="w-8 h-8 text-emerald-600" />
                </div>
                <h3 className="text-xl font-semibold text-foreground mb-2">
                  Download the Excel Template
                </h3>
                <p className="text-sm text-muted mb-6 leading-relaxed">
                  The template includes all{" "}
                  <strong>{templateData?.students.length || 0} students</strong>{" "}
                  and{" "}
                  <strong>{templateData?.subjects.length || 0} subjects</strong>.
                  Fill in the marks and upload it back.
                </p>

                {templateData && templateData.subjects.length > 0 && (
                  <div className="mb-6 text-left bg-surface-2/50 rounded-xl border border-border p-4">
                    <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">
                      Subjects in Template
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {templateData.subjects.map((s) => (
                        <span
                          key={s.code}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface border border-border text-xs font-medium"
                        >
                          <span className="text-foreground">{s.code}</span>
                          <span className="text-muted">
                            (Max: {s.maxMarks})
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  onClick={downloadTemplate}
                  className="inline-flex items-center gap-2.5 px-6 py-3 rounded-xl text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  Download Template (.xlsx)
                </button>

                <div className="mt-6 flex items-center justify-center">
                  <button
                    onClick={() => setStep("upload")}
                    className="flex items-center gap-1.5 text-sm font-medium text-primary-600 hover:text-primary-700 transition-colors"
                  >
                    I already have a filled file
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ) : step === "upload" ? (
            /* ── Step 2: Upload Excel ── */
            <div className="p-8">
              <div className="max-w-lg mx-auto">
                <div
                  onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`relative border-2 border-dashed rounded-2xl p-12 text-center transition-all cursor-pointer ${
                    isDragging
                      ? "border-primary-400 bg-primary-50/50 scale-[1.01]"
                      : "border-border hover:border-primary-300 hover:bg-surface-2/30"
                  }`}
                >
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleFileChange}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                  <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-primary-50 border border-primary-100 flex items-center justify-center">
                    <Upload className="w-7 h-7 text-primary-600" />
                  </div>
                  <p className="text-base font-medium text-foreground mb-1">
                    {isDragging ? "Drop it here!" : "Drop your Excel file here"}
                  </p>
                  <p className="text-sm text-muted">
                    or click to browse • Accepts .xlsx files
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between">
                  <button
                    onClick={() => setStep("download")}
                    className="flex items-center gap-1.5 text-sm font-medium text-muted hover:text-foreground transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back to template
                  </button>
                </div>
              </div>
            </div>
          ) : step === "preview" ? (
            /* ── Step 3: Preview & Validate ── */
            <div className="p-6">
              {/* Validation Warnings */}
              {validationErrors.length > 0 && (
                <div className="mb-4 p-4 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-amber-800 mb-1">
                        {validationErrors.length} warning
                        {validationErrors.length !== 1 ? "s" : ""}
                      </p>
                      <ul className="text-xs text-amber-700 space-y-0.5 max-h-24 overflow-auto">
                        {validationErrors.map((err, i) => (
                          <li key={i}>• {err}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              {/* Summary bar */}
              <div className="mb-4 flex flex-wrap gap-3 items-center text-sm">
                <span className="px-3 py-1.5 rounded-lg bg-surface-2 font-medium">
                  {parsedData.length} students
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-surface-2 font-medium">
                  {templateData?.subjects.length || 0} subjects
                </span>
                <span className="px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-medium">
                  {filledCount} marks entries
                </span>
              </div>

              {/* Data Table */}
              <div className="rounded-xl border border-border overflow-hidden">
                <div className="overflow-x-auto max-h-[50vh]">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 z-10">
                      <tr className="bg-surface-2/80 backdrop-blur-sm border-b border-border">
                        <th className="px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap sticky left-0 bg-surface-2/80 backdrop-blur-sm z-20">
                          Roll No.
                        </th>
                        <th className="px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">
                          Name
                        </th>
                        {templateData?.subjects.map((s) => (
                          <th
                            key={s.code}
                            className="px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider text-center whitespace-nowrap"
                          >
                            <div>{s.code}</div>
                            <div className="font-normal text-[10px] text-muted/70 normal-case">
                              Max: {s.maxMarks}
                            </div>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {parsedData.map((row, i) => (
                        <tr
                          key={i}
                          className="hover:bg-surface-2/30 transition-colors"
                        >
                          <td className="px-4 py-2.5 text-sm font-medium whitespace-nowrap sticky left-0 bg-surface z-10">
                            {row.rollNumber}
                          </td>
                          <td className="px-4 py-2.5 text-sm text-muted whitespace-nowrap">
                            {row.studentName || "—"}
                          </td>
                          {templateData?.subjects.map((s) => {
                            const val = row.subjects[s.code];
                            const isOverMax =
                              val !== null && val !== undefined && val > s.maxMarks;
                            return (
                              <td
                                key={s.code}
                                className={`px-4 py-2.5 text-sm text-center font-medium ${
                                  val === null || val === undefined
                                    ? "text-muted/40"
                                    : isOverMax
                                    ? "text-red-600 bg-red-50/50"
                                    : "text-foreground"
                                }`}
                              >
                                {val !== null && val !== undefined ? val : "—"}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            /* ── Step 4: Result ── */
            <div className="p-8">
              <div className="max-w-lg mx-auto text-center">
                <div className="w-16 h-16 mx-auto mb-5 rounded-full bg-emerald-50 border-2 border-emerald-200 flex items-center justify-center">
                  <CheckCircle className="w-8 h-8 text-emerald-600" />
                </div>
                <h3 className="text-xl font-semibold text-foreground mb-2">
                  Upload Complete!
                </h3>
                <p className="text-sm text-muted mb-6">
                  {uploadResult?.message || "Results have been saved."}
                </p>

                {uploadResult?.subjectSummary && (
                  <div className="text-left bg-surface-2/50 rounded-xl border border-border p-4 mb-6">
                    <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-3">
                      Per-Subject Summary
                    </p>
                    <div className="space-y-2">
                      {Object.entries(
                        uploadResult.subjectSummary as Record<
                          string,
                          { success: number; errors: number }
                        >
                      ).map(([code, summary]) => (
                        <div
                          key={code}
                          className="flex items-center justify-between px-3 py-2 rounded-lg bg-surface border border-border"
                        >
                          <span className="text-sm font-medium">{code}</span>
                          <div className="flex items-center gap-3 text-xs">
                            <span className="text-emerald-600 font-medium">
                              {summary.success} saved
                            </span>
                            {summary.errors > 0 && (
                              <span className="text-red-500 font-medium">
                                {summary.errors} errors
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {uploadResult?.errors?.length > 0 && (
                  <div className="text-left bg-red-50 rounded-xl border border-red-200 p-4 mb-6">
                    <p className="text-xs font-semibold text-red-800 mb-2">
                      Errors
                    </p>
                    <ul className="text-xs text-red-700 space-y-0.5 max-h-32 overflow-auto">
                      {uploadResult.errors.map((err: string, i: number) => (
                        <li key={i}>• {err}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border bg-surface-2/30 flex justify-between items-center">
          <div>
            {step === "preview" && (
              <button
                onClick={() => {
                  setStep("upload");
                  setParsedData([]);
                  setValidationErrors([]);
                }}
                disabled={isUploading}
                className="flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-muted hover:text-foreground transition-colors disabled:opacity-50"
              >
                <ArrowLeft className="w-4 h-4" />
                Re-upload
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            {step === "result" ? (
              <button
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 transition-colors"
              >
                Done
              </button>
            ) : step === "preview" ? (
              <button
                onClick={submitResults}
                disabled={isUploading || parsedData.length === 0}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 transition-colors disabled:opacity-50"
              >
                {isUploading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                {isUploading
                  ? "Uploading..."
                  : `Save ${filledCount} Results`}
              </button>
            ) : (
              <button
                onClick={() => !isUploading && onClose()}
                disabled={isUploading}
                className="px-4 py-2 text-sm font-medium text-muted hover:text-foreground transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
