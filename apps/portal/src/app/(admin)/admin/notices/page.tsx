"use client";

import { useState, useEffect } from "react";
import { clientApi } from "@/lib/api-client";
import { Plus, Trash2, Loader2, ArrowLeft, Eye, MessageSquare, CheckCircle2, Calendar, User, Users } from "lucide-react";
import { RichTextEditor } from "@/components/ui/rich-text-editor";
import { ModuleHelpClient } from "../_components/ModuleHelpClient";

interface NoticeTarget {
  id: string;
  targetType: "ALL" | "ROLE" | "BATCH" | "SPECIFIC";
  targetId: string | null;
}

interface Notice {
  id: string;
  title: string;
  content: string;
  isActive: boolean;
  publishedAt: string;
  createdAt: string;
  creator: { fullName: string };
  targets: NoticeTarget[];
  _count?: { reads: number };
}

interface NoticeRead {
  id: string;
  readAt: string;
  profile: {
    id: string;
    fullName: string;
    user: { role: string; email: string };
  };
}

type Mode = "list" | "create" | "preview" | "receipts";

export default function NoticesPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<Mode>("list");
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);
  const [receipts, setReceipts] = useState<NoticeRead[]>([]);

  // Form State
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [targetMode, setTargetMode] = useState<"ALL" | "ROLE" | "BATCH" | "SPECIFIC">("ALL");
  const [roleInput, setRoleInput] = useState("student");
  const [idsInput, setIdsInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const fetchNotices = async () => {
    setLoading(true);
    const res = await clientApi.get<Notice[]>("/admin/notices");
    if (res.success && res.data) setNotices(res.data);
    setLoading(false);
  };

  useEffect(() => { fetchNotices(); }, []);

  const resetForm = () => {
    setTitle("");
    setContent("");
    setTargetMode("ALL");
    setRoleInput("student");
    setIdsInput("");
    setError("");
  };

  const handleCreate = async () => {
    if (!title.trim() || !content.trim()) {
      setError("Title and content are required.");
      return;
    }

    setSaving(true);
    setError("");

    const targets = [];
    if (targetMode === "ALL") {
      targets.push({ type: "ALL", id: null });
    } else if (targetMode === "ROLE") {
      targets.push({ type: "ROLE", id: roleInput });
    } else {
      const ids = idsInput.split(",").map(i => i.trim()).filter(Boolean);
      if (ids.length === 0) {
        setError(`Please provide at least one ${targetMode.toLowerCase()} ID`);
        setSaving(false);
        return;
      }
      ids.forEach(id => targets.push({ type: targetMode, id }));
    }

    const res = await clientApi.post("/admin/notices", { title, content, targets });
    setSaving(false);

    if (res.success) {
      resetForm();
      setMode("list");
      fetchNotices();
    } else {
      setError((res as any).error || "Failed to create notice.");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this notice?")) return;
    const res = await clientApi.delete(`/admin/notices/${id}`);
    if (res.success) fetchNotices();
  };

  const openPreview = (notice: Notice) => {
    setSelectedNotice(notice);
    setMode("preview");
  };

  const openReceipts = async (notice: Notice) => {
    setSelectedNotice(notice);
    setMode("receipts");
    setReceipts([]);
    const res = await clientApi.get<NoticeRead[]>(`/admin/notices/${notice.id}/receipts`);
    if (res.success && res.data) setReceipts(res.data);
  };

  const inputClass = "w-full px-3 py-2 text-sm border border-border rounded-lg bg-surface-2 focus:outline-none focus:ring-2 focus:ring-primary-500 text-foreground";

  const getTargetLabel = (targets: NoticeTarget[]) => {
    if (!targets.length) return "Unknown";
    const first = targets[0];
    if (first.targetType === "ALL") return "Everyone";
    if (first.targetType === "ROLE") return first.targetId === "student" ? "Students" : first.targetId === "teacher" ? "Teachers" : "Admins";
    if (first.targetType === "BATCH") return `${targets.length} Batch${targets.length > 1 ? "es" : ""}`;
    return `${targets.length} Specific`;
  };

  const stripHtml = (html: string) => {
    const tmp = typeof document !== "undefined" ? document.createElement("div") : null;
    if (!tmp) return html;
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || "";
  };

  // ── CREATE MODE: Side-by-side editor + preview ──
  if (mode === "create") {
    return (
      <div>
        <button onClick={() => setMode("list")} className="flex items-center gap-2 text-sm text-muted hover:text-foreground mb-6 cursor-pointer">
          <ArrowLeft className="w-4 h-4" /> Back to Notices
        </button>

        {error && <div className="p-3 mb-5 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Editor */}
          <div className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden p-6">
            <h2 className="text-xl font-display font-bold text-foreground mb-6">Compose</h2>
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Title *</label>
                <input value={title} onChange={e => setTitle(e.target.value)} className={inputClass} placeholder="Important Update..." />
              </div>

              <div className="bg-surface-2 p-4 rounded-xl border border-border">
                <label className="block text-sm font-medium text-foreground mb-3">Target Audience *</label>
                <div className="flex flex-wrap gap-3 mb-4 text-sm">
                  {(["ALL", "ROLE", "BATCH", "SPECIFIC"] as const).map((t) => (
                    <label key={t} className="flex items-center gap-2 cursor-pointer">
                      <input type="radio" checked={targetMode === t} onChange={() => setTargetMode(t)} name="target" />
                      {t === "ALL" ? "Everyone" : t === "ROLE" ? "By Role" : t === "BATCH" ? "Batches" : "Specific"}
                    </label>
                  ))}
                </div>
                {targetMode === "ROLE" && (
                  <select value={roleInput} onChange={e => setRoleInput(e.target.value)} className={inputClass}>
                    <option value="student">Students</option>
                    <option value="teacher">Teachers</option>
                    <option value="admin">Administrators</option>
                  </select>
                )}
                {(targetMode === "BATCH" || targetMode === "SPECIFIC") && (
                  <div>
                    <input value={idsInput} onChange={e => setIdsInput(e.target.value)} className={inputClass} placeholder={`Comma-separated ${targetMode === "BATCH" ? "Batch IDs" : "Profile IDs"}...`} />
                    <p className="text-xs text-muted mt-1.5">Paste exact IDs separated by commas.</p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Content *</label>
                <RichTextEditor value={content} onChange={setContent} height={350} />
              </div>

              <div className="flex justify-end pt-2">
                <button onClick={handleCreate} disabled={saving} className="flex items-center gap-2 px-6 py-2.5 text-sm font-semibold rounded-xl bg-foreground text-background hover:bg-foreground/80 disabled:opacity-50 transition-all cursor-pointer">
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquare className="w-4 h-4" />}
                  Publish Notice
                </button>
              </div>
            </div>
          </div>

          {/* Live Preview */}
          <div className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden p-6 lg:sticky lg:top-6 self-start">
            <h2 className="text-sm font-bold uppercase tracking-wider text-muted mb-4">Live Preview</h2>
            <div className="border border-border rounded-xl p-6 bg-surface-2/30 min-h-[400px]">
              {title ? (
                <h1 className="text-2xl font-display font-bold text-foreground mb-3">{title}</h1>
              ) : (
                <div className="h-8 w-2/3 rounded-lg bg-border/30 mb-3" />
              )}
              <div className="flex items-center gap-3 text-xs text-muted mb-6 pb-3 border-b border-border">
                <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date().toLocaleDateString()}</span>
                <span>•</span>
                <span className="flex items-center gap-1"><Users className="w-3 h-3" />{getTargetLabel([{ id: "", targetType: targetMode, targetId: targetMode === "ROLE" ? roleInput : null }])}</span>
              </div>
              {content ? (
                <div className="prose prose-sm max-w-none text-foreground" dangerouslySetInnerHTML={{ __html: content }} />
              ) : (
                <div className="space-y-2">
                  <div className="h-4 w-full rounded bg-border/20" />
                  <div className="h-4 w-5/6 rounded bg-border/20" />
                  <div className="h-4 w-3/4 rounded bg-border/20" />
                  <div className="h-4 w-2/3 rounded bg-border/20" />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── PREVIEW MODE ──
  if (mode === "preview" && selectedNotice) {
    return (
      <div>
        <button onClick={() => setMode("list")} className="flex items-center gap-2 text-sm text-muted hover:text-foreground mb-6 cursor-pointer">
          <ArrowLeft className="w-4 h-4" /> Back to Notices
        </button>
        <div className="bg-surface p-8 border border-border rounded-2xl max-w-3xl">
          <h1 className="text-3xl font-display font-bold text-foreground mb-3">{selectedNotice.title}</h1>
          <div className="flex items-center gap-3 text-sm text-muted mb-8 pb-4 border-b border-border">
            <span>By <span className="font-medium text-foreground">{selectedNotice.creator.fullName}</span></span>
            <span>•</span>
            <span>{new Date(selectedNotice.publishedAt).toLocaleString()}</span>
            <span>•</span>
            <span className="text-emerald-600 font-medium">{selectedNotice._count?.reads ?? 0} reads</span>
          </div>
          <div className="prose max-w-none text-foreground" dangerouslySetInnerHTML={{ __html: selectedNotice.content }} />

          <div className="mt-8 pt-4 border-t border-border flex items-center gap-3">
            <button
              onClick={() => openReceipts(selectedNotice)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/50 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" /> View Read Receipts
            </button>
            <button
              onClick={() => handleDelete(selectedNotice.id)}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/50 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" /> Delete
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── RECEIPTS MODE ──
  if (mode === "receipts" && selectedNotice) {
    return (
      <div>
        <button onClick={() => setMode("list")} className="flex items-center gap-2 text-sm text-muted hover:text-foreground mb-6 cursor-pointer">
          <ArrowLeft className="w-4 h-4" /> Back to Notices
        </button>
        <div className="bg-surface border border-border rounded-xl p-6">
          <h2 className="text-xl font-bold mb-1">Read Receipts</h2>
          <p className="text-sm text-muted mb-6">&quot;{selectedNotice.title}&quot; has been read {receipts.length} times.</p>
          <div className="space-y-2">
            {receipts.map(r => (
              <div key={r.id} className="flex items-center justify-between p-3 bg-surface-2 rounded-lg border border-border">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                  <div>
                    <p className="font-medium text-sm">{r.profile.fullName}</p>
                    <p className="text-xs text-muted uppercase">{r.profile.user.role} • {r.profile.user.email}</p>
                  </div>
                </div>
                <div className="text-xs text-muted font-medium">{new Date(r.readAt).toLocaleString()}</div>
              </div>
            ))}
            {receipts.length === 0 && (
              <div className="text-center py-10 text-muted text-sm">No one has read this notice yet.</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ── LIST MODE: 2-column card grid ──
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-1">Notices</h1>
          <p className="text-muted text-sm">Send rich-text announcements with specific targeting.</p>
        </div>
        <div className="flex items-center gap-3">
          <ModuleHelpClient moduleId="notices" />
          <button onClick={() => { resetForm(); setMode("create"); }} className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-foreground text-background hover:bg-foreground/80 transition-all cursor-pointer">
            <Plus className="w-4 h-4" /> New Notice
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-muted" /></div>
      ) : notices.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-12 text-center text-muted">
          <MessageSquare className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p className="text-lg font-medium">No notices sent</p>
          <p className="text-sm">Click the button above to create one.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {notices.map(n => {
            const preview = stripHtml(n.content).slice(0, 120);
            return (
              <div key={n.id} className="bg-surface border border-border rounded-2xl p-5 flex flex-col justify-between hover:shadow-md transition-all group">
                {/* Card header */}
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <h3 className="font-semibold text-foreground text-base leading-snug line-clamp-2 flex-1">{n.title}</h3>
                    <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-primary-700 bg-primary-50 px-2 py-0.5 rounded-md border border-primary-100">
                      {getTargetLabel(n.targets)}
                    </span>
                  </div>
                  <p className="text-sm text-muted leading-relaxed line-clamp-2 mb-4">{preview}{preview.length >= 120 ? "..." : ""}</p>
                </div>

                {/* Card footer */}
                <div className="flex items-center justify-between pt-3 border-t border-border/50">
                  <div className="flex items-center gap-3 text-xs text-muted">
                    <span className="flex items-center gap-1"><User className="w-3 h-3" />{n.creator.fullName}</span>
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(n.publishedAt).toLocaleDateString()}</span>
                    <span className="font-medium text-emerald-600">{n._count?.reads ?? 0} reads</span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button onClick={() => openReceipts(n)} className="p-2 text-muted hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer" title="Read Receipts">
                      <CheckCircle2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => openPreview(n)} className="p-2 text-muted hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors cursor-pointer" title="View Notice">
                      <Eye className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(n.id)} className="p-2 text-muted hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer" title="Delete Notice">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
