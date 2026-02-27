"use client";

import { useState, useEffect } from "react";
import { clientApi } from "@/lib/api-client";
import { Plus, Trash2, Loader2, ArrowLeft, Eye, MessageSquare, CheckCircle2 } from "lucide-react";
import { RichTextEditor } from "@/components/ui/rich-text-editor";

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

  if (mode === "create") {
    return (
      <div>
        <button onClick={() => setMode("list")} className="flex items-center gap-2 text-sm text-muted hover:text-foreground mb-6 cursor-pointer">
          <ArrowLeft className="w-4 h-4" /> Back to Notices
        </button>

        <div className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden p-6 max-w-4xl">
          <h2 className="text-xl font-display font-bold text-foreground mb-6">Create Notice</h2>
          
          {error && <div className="p-3 mb-5 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>}

          <div className="space-y-5">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Title *</label>
              <input value={title} onChange={e => setTitle(e.target.value)} className={inputClass} placeholder="Important Update..." />
            </div>

            <div className="bg-surface-2 p-4 rounded-xl border border-border">
              <label className="block text-sm font-medium text-foreground mb-3">Target Audience *</label>
              <div className="flex gap-4 mb-4 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={targetMode === "ALL"} onChange={() => setTargetMode("ALL")} name="target" /> Everyone
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={targetMode === "ROLE"} onChange={() => setTargetMode("ROLE")} name="target" /> By Role
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={targetMode === "BATCH"} onChange={() => setTargetMode("BATCH")} name="target" /> Specific Batches
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={targetMode === "SPECIFIC"} onChange={() => setTargetMode("SPECIFIC")} name="target" /> Specific Students/Users
                </label>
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
                  <input 
                    value={idsInput} 
                    onChange={e => setIdsInput(e.target.value)} 
                    className={inputClass} 
                    placeholder={`Comma-separated ${targetMode === "BATCH" ? "Batch IDs" : "Profile IDs"}...`} 
                  />
                  <p className="text-xs text-muted mt-1.5">Paste exact IDs separated by commas.</p>
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Content *</label>
              <RichTextEditor value={content} onChange={setContent} height={400} />
            </div>

            <div className="flex justify-end pt-2">
              <button 
                onClick={handleCreate} disabled={saving}
                className="flex items-center gap-2 px-6 py-2.5 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 disabled:opacity-50 transition-colors cursor-pointer"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageSquare className="w-4 h-4" />}
                Publish Notice
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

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
          </div>
          <div className="prose max-w-none text-foreground" dangerouslySetInnerHTML={{ __html: selectedNotice.content }} />
        </div>
      </div>
    );
  }

  if (mode === "receipts" && selectedNotice) {
    return (
      <div>
        <button onClick={() => setMode("list")} className="flex items-center gap-2 text-sm text-muted hover:text-foreground mb-6 cursor-pointer">
          <ArrowLeft className="w-4 h-4" /> Back to Notices
        </button>
        <div className="bg-surface border border-border rounded-xl p-6">
          <h2 className="text-xl font-bold mb-1">Read Receipts</h2>
          <p className="text-sm text-muted mb-6">"{selectedNotice.title}" has been read {receipts.length} times.</p>
          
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
                <div className="text-xs text-muted font-medium">
                  {new Date(r.readAt).toLocaleString()}
                </div>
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

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-1">Notices</h1>
          <p className="text-muted text-sm">Send rich-text announcements with specific targeting.</p>
        </div>
        <button onClick={() => { resetForm(); setMode("create"); }} className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-primary-600 text-white hover:bg-primary-700 transition-colors cursor-pointer">
          <Plus className="w-4 h-4" /> New Notice
        </button>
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
        <div className="grid gap-3">
          {notices.map(n => (
            <div key={n.id} className="bg-surface border border-border rounded-xl p-4 flex items-center justify-between hover:shadow-sm transition-shadow">
              <div>
                <h3 className="font-semibold text-foreground">{n.title}</h3>
                <div className="text-xs text-muted flex items-center gap-3 mt-1">
                  <span>{new Date(n.publishedAt).toLocaleDateString()}</span>
                  <span>•</span>
                  <span>By {n.creator.fullName}</span>
                  <span>•</span>
                  <span className="font-medium text-emerald-600">
                    {n._count?.reads ?? 0} reads
                  </span>
                </div>
                <div className="mt-2 text-[10px] font-bold uppercase tracking-wider text-primary-700 bg-primary-50 inline-block px-2 py-0.5 rounded-md">
                  {n.targets.map(t => `${t.targetType} ${t.targetId || ""}`).join(" | ")}
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button onClick={() => openReceipts(n)} className="p-2 text-muted hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer" title="View Receipts">
                  <CheckCircle2 className="w-4 h-4" />
                </button>
                <button onClick={() => openPreview(n)} className="p-2 text-muted hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors cursor-pointer" title="Preview">
                  <Eye className="w-4 h-4" />
                </button>
                <button onClick={() => handleDelete(n.id)} className="p-2 text-muted hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer" title="Delete">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
