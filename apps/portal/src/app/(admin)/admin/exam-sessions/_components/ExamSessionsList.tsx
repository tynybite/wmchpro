"use client";

import React, { useState, useEffect } from "react";
import { clientApi } from "@/lib/api-client";
import { useRouter } from "next/navigation";
import {
  Plus, Loader2, Layers, Trash2, Send, CheckCircle, Clock,
  X, Calendar as CalendarIcon, ChevronRight
} from "lucide-react";
import { Badge } from "@wmchpro/ui";
import { toast } from "react-hot-toast";
import Link from "next/link";

interface Session {
  id: string;
  name: string;
  batchId: string;
  semester: number;
  startDate: string;
  endDate: string;
  isPublished: boolean;
  publishedAt?: string;
  createdAt: string;
  batch: { name: string; program?: { shortName: string } };
  _count: { exams: number };
}

interface Batch {
  id: string;
  name: string;
  currentSemester: number;
}

interface Props {
  initialSessions: Session[];
}

export function ExamSessionsList({ initialSessions }: Props) {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>(initialSessions);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    batchId: "",
    semester: 1,
    startDate: "",
    endDate: "",
  });

  useEffect(() => {
    clientApi.get<Batch[]>("/admin/batches").then((res) => {
      if (res.success && res.data) setBatches(res.data as Batch[]);
    });
  }, []);

  const fetchSessions = async () => {
    const res = await clientApi.get<Session[]>("/admin/exam-sessions");
    if (res.success && res.data) setSessions(res.data as Session[]);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name || !form.batchId || !form.startDate || !form.endDate) {
      toast.error("Please fill all fields");
      return;
    }
    setIsSubmitting(true);
    const res = await clientApi.post("/admin/exam-sessions", {
      ...form,
      semester: Number(form.semester),
    });
    if (res.success) {
      toast.success("Session created");
      setShowCreate(false);
      setForm({ name: "", batchId: "", semester: 1, startDate: "", endDate: "" });
      fetchSessions();
    } else {
      toast.error(res.error || "Failed to create session");
    }
    setIsSubmitting(false);
  };

  const publishSession = async (id: string) => {
    if (!confirm("Publish all exams in this session? This will auto-calculate grades and notify students.")) return;
    setPublishingId(id);
    const res = await clientApi.post(`/admin/exam-sessions/${id}/publish`, {});
    if (res.success) {
      toast.success((res as any).message || "Session published!");
      fetchSessions();
    } else {
      toast.error(res.error || "Failed to publish session");
    }
    setPublishingId(null);
  };

  const deleteSession = async (id: string) => {
    if (!confirm("Delete this session? This cannot be undone.")) return;
    setDeletingId(id);
    const res = await clientApi.delete(`/admin/exam-sessions/${id}`);
    if (res.success) {
      toast.success("Session deleted");
      fetchSessions();
    } else {
      toast.error(res.error || "Cannot delete — remove linked exams first");
    }
    setDeletingId(null);
  };

  return (
    <div className="space-y-6">
      {/* Action Bar */}
      <div className="flex justify-between items-center bg-surface p-4 rounded-xl border border-border shadow-sm">
        <p className="text-sm text-muted font-medium">{sessions.length} session{sessions.length !== 1 ? "s" : ""}</p>
        <button
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors"
        >
          <Plus className="w-4 h-4" /> Create Session
        </button>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowCreate(false)} />
          <div className="relative bg-surface rounded-2xl border border-border shadow-2xl w-full max-w-lg mx-4">
            <div className="flex items-center justify-between p-6 border-b border-border">
              <div>
                <h2 className="text-lg font-semibold text-foreground">Create Exam Session</h2>
                <p className="text-sm text-muted mt-0.5">Group related exams under a session for bulk management.</p>
              </div>
              <button onClick={() => setShowCreate(false)} className="p-1.5 rounded-lg hover:bg-surface-2 transition-colors">
                <X className="w-5 h-5 text-muted" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="p-6 space-y-5">
              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Session Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Semester 1 Final Exams — March 2026"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-muted mb-1.5">Batch *</label>
                  <select
                    value={form.batchId}
                    onChange={(e) => {
                      const batch = batches.find((b) => b.id === e.target.value);
                      setForm((p) => ({ ...p, batchId: e.target.value, semester: batch?.currentSemester || 1 }));
                    }}
                    className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                    required
                  >
                    <option value="">Select batch</option>
                    {batches.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}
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
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-muted mb-1.5">Start Date *</label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={(e) => setForm((p) => ({ ...p, startDate: e.target.value }))}
                    className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted mb-1.5">End Date *</label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={(e) => setForm((p) => ({ ...p, endDate: e.target.value }))}
                    className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm font-medium text-muted hover:text-foreground transition-colors">Cancel</button>
                <button type="submit" disabled={isSubmitting} className="flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors disabled:opacity-50">
                  {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create Session
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sessions List */}
      {sessions.length === 0 ? (
        <div className="bg-surface rounded-xl border border-border p-12 flex flex-col items-center justify-center text-center">
          <div className="w-16 h-16 bg-surface-2 rounded-full flex items-center justify-center mb-4">
            <Layers className="w-8 h-8 text-muted" />
          </div>
          <h2 className="text-xl font-semibold mb-2">No Exam Sessions</h2>
          <p className="text-muted text-sm max-w-sm">Create a session to group related exams together for organized management and bulk publishing.</p>
        </div>
      ) : (
        <div className="grid gap-4">
          {sessions.map((session) => (
            <div key={session.id} className="bg-surface rounded-xl border border-border shadow-sm p-5 hover:shadow-md transition-shadow">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1.5">
                    <h3 className="text-base font-semibold text-foreground">{session.name}</h3>
                    {session.isPublished ? (
                      <Badge variant="success">Published</Badge>
                    ) : (
                      <Badge variant="warning">Draft</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    <span>{session.batch.name}{session.batch.program ? ` (${session.batch.program.shortName})` : ""}</span>
                    <span>Semester {session.semester}</span>
                    <span className="flex items-center gap-1">
                      <CalendarIcon className="w-3.5 h-3.5" />
                      {new Date(session.startDate).toLocaleDateString()} — {new Date(session.endDate).toLocaleDateString()}
                    </span>
                    <span>{session._count.exams} exam{session._count.exams !== 1 ? "s" : ""}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!session.isPublished && session._count.exams > 0 && (
                    <button
                      onClick={() => publishSession(session.id)}
                      disabled={publishingId === session.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-white bg-primary-600 hover:bg-primary-700 transition-colors disabled:opacity-50"
                    >
                      {publishingId === session.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                      Publish All
                    </button>
                  )}
                  {!session.isPublished && session._count.exams === 0 && (
                    <button
                      onClick={() => deleteSession(session.id)}
                      disabled={deletingId === session.id}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium text-error border border-error/20 hover:bg-error/5 transition-colors disabled:opacity-50"
                    >
                      {deletingId === session.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      Delete
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
