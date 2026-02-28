'use client';

import { useEffect, useState } from 'react';
import { Bell, Plus, Send, Eye, Trash2, ArrowLeft, Calendar, User, Loader2, Users, MessageSquare } from 'lucide-react';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { AsyncSearchSelect, type SearchOption } from '@/components/ui/async-search-select';
import Link from 'next/link';

interface Notice {
  id: string;
  title: string;
  content: string;
  targetRole: string;
  publishedAt: string;
  creator: { fullName: string };
  targets?: { targetType: string; targetId: string | null }[];
  _count?: { reads: number };
}

type Mode = 'list' | 'create';

export default function TeacherNoticesPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<Mode>('list');

  // Create form state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [targetMode, setTargetMode] = useState<'ROLE' | 'BATCH' | 'SPECIFIC'>('ROLE');
  const [selectedBatches, setSelectedBatches] = useState<SearchOption[]>([]);
  const [selectedStudents, setSelectedStudents] = useState<SearchOption[]>([]);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  const loadNotices = async () => {
    try {
      const res = await fetch('/api/v1/teacher/notices');
      const data = await res.json();
      if (data.success) setNotices(data.data);
    } catch { /* ignore */ }
    setLoading(false);
  };

  useEffect(() => { loadNotices(); }, []);

  const resetForm = () => {
    setTitle('');
    setContent('');
    setTargetMode('ROLE');
    setSelectedBatches([]);
    setSelectedStudents([]);
    setError('');
  };

  const fetchBatches = async (query: string): Promise<SearchOption[]> => {
    if (!query) return [];
    try {
      const res = await fetch(`/api/v1/teacher/batches?search=${encodeURIComponent(query)}`);
      const data = await res.json();
      return (data.data || []).map((b: any) => ({
        id: b.id,
        label: b.name,
        subLabel: b.program?.shortName,
      }));
    } catch { return []; }
  };

  const fetchStudents = async (query: string): Promise<SearchOption[]> => {
    if (!query) return [];
    try {
      const res = await fetch(`/api/v1/teacher/students?search=${encodeURIComponent(query)}`);
      const data = await res.json();
      return (data.data || []).map((s: any) => ({
        id: s.id,
        label: s.profile?.fullName || s.rollNumber,
        subLabel: `${s.rollNumber} • ${s.batch?.name || ''}`,
        imageUrl: s.profile?.avatarUrl,
        link: `/teacher/students/${s.id}`
      }));
    } catch { return []; }
  };

  const handleCreate = async () => {
    if (!title || !content) return;
    setCreating(true);
    setError('');

    const targets: { type: string, id: string | null }[] = [];
    if (targetMode === "ROLE") {
      targets.push({ type: "ROLE", id: "student" });
    } else if (targetMode === "BATCH") {
      if (selectedBatches.length === 0) { setError('Please select at least one Batch'); setCreating(false); return; }
      selectedBatches.forEach(b => targets.push({ type: "BATCH", id: b.id }));
    } else if (targetMode === "SPECIFIC") {
      if (selectedStudents.length === 0) { setError('Please select at least one Student'); setCreating(false); return; }
      selectedStudents.forEach(s => targets.push({ type: "SPECIFIC", id: s.id }));
    }

    try {
      const res = await fetch('/api/v1/teacher/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, targets }),
      });
      const data = await res.json();
      if (data.success) {
        resetForm();
        setMode('list');
        loadNotices();
      } else {
        setError(data.error || 'Failed to create notice');
      }
    } catch {
      setError('An error occurred');
    }
    setCreating(false);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this notice?')) return;
    try {
      const res = await fetch(`/api/v1/teacher/notices/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) loadNotices();
    } catch { /* ignore */ }
  };

  const stripHtml = (html: string) => {
    if (typeof document === 'undefined') return html;
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
  };

  const getTargetLabel = (notice: Notice) => {
    if (notice.targets && notice.targets.length > 0) {
      const first = notice.targets[0];
      if (first.targetType === 'ALL') return 'Everyone';
      if (first.targetType === 'ROLE') return first.targetId === 'student' ? 'Students' : first.targetId === 'teacher' ? 'Teachers' : 'All';
      if (first.targetType === 'BATCH') return `${notice.targets.length} Batch${notice.targets.length > 1 ? 'es' : ''}`;
      return `${notice.targets.length} Specific`;
    }
    return notice.targetRole || 'All';
  };

  // ── CREATE MODE: Side-by-side editor + preview ──
  if (mode === 'create') {
    return (
      <div className="space-y-6">
        <button onClick={() => { resetForm(); setMode('list'); }} className="flex items-center gap-2 text-sm text-muted hover:text-foreground cursor-pointer">
          <ArrowLeft className="w-4 h-4" /> Back to Notices
        </button>

        {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm border border-red-200">{error}</div>}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Editor */}
          <div className="bg-surface border border-border rounded-2xl shadow-sm overflow-hidden p-6">
            <h2 className="text-xl font-display font-bold text-foreground mb-6">Compose</h2>
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Title *</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Notice title..."
                  className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
                />
              </div>

              <div className="bg-surface-2 p-4 rounded-xl border border-border">
                <label className="block text-xs font-medium text-muted mb-3">Target Audience *</label>
                <div className="flex flex-wrap gap-3 mb-3 text-sm">
                  <label className="flex items-center gap-2 cursor-pointer"><input type="radio" checked={targetMode === "ROLE"} onChange={() => setTargetMode("ROLE")} name="target" /> All Students</label>
                  <label className="flex items-center gap-2 cursor-pointer"><input type="radio" checked={targetMode === "BATCH"} onChange={() => setTargetMode("BATCH")} name="target" /> Specific Batches</label>
                  <label className="flex items-center gap-2 cursor-pointer"><input type="radio" checked={targetMode === "SPECIFIC"} onChange={() => setTargetMode("SPECIFIC")} name="target" /> Specific Students</label>
                </div>
                {targetMode === "BATCH" && (
                  <AsyncSearchSelect placeholder="Search and select batches..." fetchOptions={fetchBatches} selected={selectedBatches} onChange={setSelectedBatches} multiple={true} />
                )}
                {targetMode === "SPECIFIC" && (
                  <AsyncSearchSelect placeholder="Search and select students..." fetchOptions={fetchStudents} selected={selectedStudents} onChange={setSelectedStudents} multiple={true} />
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-muted mb-1.5">Content *</label>
                <RichTextEditor value={content} onChange={setContent} height={300} />
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button onClick={() => { resetForm(); setMode('list'); }} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
                <button
                  onClick={handleCreate}
                  disabled={creating || !title || !content}
                  className="flex items-center gap-2 px-5 py-2.5 bg-foreground text-background rounded-xl text-sm font-semibold hover:bg-foreground/80 disabled:opacity-50 transition-all cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  {creating ? 'Posting...' : 'Post Notice'}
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
                <span className="flex items-center gap-1"><Users className="w-3 h-3" />{targetMode === 'ROLE' ? 'All Students' : targetMode === 'BATCH' ? `${selectedBatches.length} Batches` : `${selectedStudents.length} Students`}</span>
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

  // ── LIST MODE ──
  if (loading) {
    return (
      <div className="flex justify-center py-20"><Loader2 className="w-6 h-6 animate-spin text-muted" /></div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">Notices</h1>
          <p className="text-muted text-sm mt-1">View and create notices for your students.</p>
        </div>
        <button
          onClick={() => { resetForm(); setMode('create'); }}
          className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-xl bg-foreground text-background hover:bg-foreground/80 transition-all cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New Notice
        </button>
      </div>

      {notices.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <Bell className="h-12 w-12 text-muted mx-auto mb-4 opacity-50" />
          <p className="text-foreground font-medium">No Notices</p>
          <p className="text-sm text-muted mt-1">There are no notices to display.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {notices.map((notice) => {
            const preview = stripHtml(notice.content).slice(0, 120);
            return (
              <div key={notice.id} className="bg-surface border border-border rounded-2xl p-5 flex flex-col justify-between hover:shadow-md transition-all group">
                {/* Card header */}
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <h3 className="font-semibold text-foreground text-base leading-snug line-clamp-2 flex-1">{notice.title}</h3>
                    <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-primary-700 bg-primary-50 px-2 py-0.5 rounded-md border border-primary-100">
                      {getTargetLabel(notice)}
                    </span>
                  </div>
                  <p className="text-sm text-muted leading-relaxed line-clamp-2 mb-4">{preview}{preview.length >= 120 ? '...' : ''}</p>
                </div>

                {/* Card footer */}
                <div className="flex items-center justify-between pt-3 border-t border-border/50">
                  <div className="flex items-center gap-3 text-xs text-muted">
                    <span className="flex items-center gap-1"><User className="w-3 h-3" />{notice.creator.fullName}</span>
                    <span className="flex items-center gap-1"><Calendar className="w-3 h-3" />{new Date(notice.publishedAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <Link href={`/teacher/notices/${notice.id}`} className="p-2 text-muted hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors" title="View Notice">
                      <Eye className="w-4 h-4" />
                    </Link>
                    <button onClick={() => handleDelete(notice.id)} className="p-2 text-muted hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer" title="Delete Notice">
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
