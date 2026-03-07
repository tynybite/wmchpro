"use client";

import React, { useState, useEffect } from "react";
import { clientApi } from "@/lib/api-client";
import { X, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";

interface Batch {
  id: string;
  name: string;
}

interface ExamSession {
  id: string;
  name: string;
  batchId: string;
}

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}

export function ExamCreateModal({ open, onClose, onCreated }: Props) {
  const [batches, setBatches] = useState<Batch[]>([]);
  const [sessions, setSessions] = useState<ExamSession[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [form, setForm] = useState({
    batchId: "",
    semester: 1,
    sessionId: "",
    examType: "INTERNAL",
    date: "",
    maxMarks: 100,
  });

  useEffect(() => {
    if (!open) return;
    setIsLoading(true);
    Promise.all([
      clientApi.get<Batch[]>("/admin/batches"),
      clientApi.get<ExamSession[]>("/admin/exam-sessions"),
    ]).then(([batchRes, sessRes]) => {
      if (batchRes.success && batchRes.data) setBatches(batchRes.data as Batch[]);
      if (sessRes.success && sessRes.data) setSessions(sessRes.data as ExamSession[]);
    }).finally(() => setIsLoading(false));
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.batchId || !form.semester || !form.date) {
      toast.error("Please fill all required fields");
      return;
    }

    setIsSubmitting(true);
    const payload: any = {
      batchId: form.batchId,
      semester: Number(form.semester),
      examType: form.examType,
      date: form.date,
      maxMarks: form.maxMarks,
    };
    if (form.sessionId) payload.sessionId = form.sessionId;

    const res = await clientApi.post("/admin/exams", payload);
    if (res.success) {
      toast.success((res as any).message || "Exams created successfully");
      setForm({ batchId: "", semester: 1, sessionId: "", examType: "INTERNAL", date: "", maxMarks: 100 });
      onCreated();
      onClose();
    } else {
      toast.error(res.error || "Failed to create exams");
    }
    setIsSubmitting(false);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surface rounded-2xl border border-border shadow-2xl w-full max-w-lg mx-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-border">
          <div>
            <h2 className="text-lg font-semibold text-foreground">Create Exams (Semester-wise)</h2>
            <p className="text-sm text-muted mt-0.5">This will automatically create exams for all subjects in the selected semester.</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-surface-2 transition-colors">
            <X className="w-5 h-5 text-muted" />
          </button>
        </div>

        {isLoading ? (
          <div className="p-12 flex items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-primary-600" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Batch *</label>
                <select
                  value={form.batchId}
                  onChange={(e) => setForm((p) => ({ ...p, batchId: e.target.value, sessionId: "" }))}
                  className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                  required
                >
                  <option value="">Select batch</option>
                  {batches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Semester *</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={form.semester}
                  onChange={(e) => setForm((p) => ({ ...p, semester: Number(e.target.value) }))}
                  className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Exam Type *</label>
                <select
                  value={form.examType}
                  onChange={(e) => setForm((p) => ({ ...p, examType: e.target.value }))}
                  className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                >
                  <option value="INTERNAL">Internal</option>
                  <option value="EXTERNAL">External</option>
                  <option value="PRACTICAL">Practical</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Date *</label>
                <input
                  type="date"
                  value={form.date}
                  onChange={(e) => setForm((p) => ({ ...p, date: e.target.value }))}
                  className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Max Marks *</label>
                <input
                  type="number"
                  min={1}
                  value={form.maxMarks}
                  onChange={(e) => setForm((p) => ({ ...p, maxMarks: Number(e.target.value) }))}
                  className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-muted mb-1.5">
                  Exam Session <span className="text-muted/60">(optional)</span>
                </label>
                <select
                  value={form.sessionId}
                  onChange={(e) => setForm((p) => ({ ...p, sessionId: e.target.value }))}
                  className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                >
                  <option value="">No session (standalone exam)</option>
                  {sessions
                    .filter((s) => s.batchId === form.batchId)
                    .map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-muted hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors disabled:opacity-50"
              >
                {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                Create Exams
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
