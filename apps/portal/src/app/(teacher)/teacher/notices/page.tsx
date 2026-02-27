'use client';

import { useEffect, useState } from 'react';
import { Bell, Plus, Send } from 'lucide-react';
import { RichTextEditor } from '@/components/ui/rich-text-editor';
import { AsyncSearchSelect, type SearchOption } from '@/components/ui/async-search-select';

interface Notice {
  id: string;
  title: string;
  content: string;
  targetRole: string;
  publishedAt: string;
  creator: { fullName: string };
}

export default function TeacherNoticesPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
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
      // Hardcode to all students
      targets.push({ type: "ROLE", id: "student" });
    } else if (targetMode === "BATCH") {
      if (selectedBatches.length === 0) {
        setError(`Please select at least one Batch`);
        setCreating(false);
        return;
      }
      selectedBatches.forEach(b => targets.push({ type: "BATCH", id: b.id }));
    } else if (targetMode === "SPECIFIC") {
      if (selectedStudents.length === 0) {
        setError(`Please select at least one Student`);
        setCreating(false);
        return;
      }
      selectedStudents.forEach(s => targets.push({ type: "SPECIFIC", id: s.id }));
    }

    try {
      const res = await fetch('/api/v1/teacher/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, targets }), // Assuming API parses Targets correctly
      });
      const data = await res.json();
      if (data.success) {
        setShowCreate(false);
        setTitle('');
        setContent('');
        setSelectedBatches([]);
        setSelectedStudents([]);
        loadNotices();
      } else {
        setError(data.error || 'Failed to create notice');
      }
    } catch { 
      setError('An error occurred');
    }
    setCreating(false);
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-surface-2 rounded animate-pulse" />
        {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-surface-2 rounded-xl animate-pulse" />)}
      </div>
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
          onClick={() => setShowCreate(true)}
          className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-primary-600 transition-all"
        >
          <Plus className="h-4 w-4" />
          New Notice
        </button>
      </div>

      {/* Create Form */}
      {showCreate && (
        <div className="bg-surface border border-border rounded-xl p-5 space-y-4">
          <h3 className="font-semibold text-foreground">Create Notice</h3>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Notice title"
              className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Target Audience</label>
            <div className="flex gap-4 mb-3 text-sm">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={targetMode === "ROLE"} onChange={() => setTargetMode("ROLE")} name="target" /> All Students
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={targetMode === "BATCH"} onChange={() => setTargetMode("BATCH")} name="target" /> Specific Batches
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="radio" checked={targetMode === "SPECIFIC"} onChange={() => setTargetMode("SPECIFIC")} name="target" /> Specific Students
                </label>
            </div>

            {targetMode === "BATCH" && (
              <AsyncSearchSelect
                placeholder="Search and select batches..."
                fetchOptions={fetchBatches}
                selected={selectedBatches}
                onChange={setSelectedBatches}
                multiple={true}
              />
            )}

            {targetMode === "SPECIFIC" && (
              <AsyncSearchSelect
                placeholder="Search and select students..."
                fetchOptions={fetchStudents}
                selected={selectedStudents}
                onChange={setSelectedStudents}
                multiple={true}
              />
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Content</label>
            <RichTextEditor value={content} onChange={setContent} height={300} />
          </div>
          {error && <div className="text-red-500 text-sm mt-2">{error}</div>}
          <div className="flex gap-2 justify-end">
            <button onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
            <button
              onClick={handleCreate}
              disabled={creating || !title || !content}
              className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-primary-600 disabled:opacity-50 transition-all"
            >
              <Send className="h-4 w-4" />
              {creating ? 'Posting...' : 'Post Notice'}
            </button>
          </div>
        </div>
      )}

      {/* Notice List */}
      {notices.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <Bell className="h-12 w-12 text-muted mx-auto mb-4" />
          <p className="text-foreground font-medium">No Notices</p>
          <p className="text-sm text-muted mt-1">There are no notices to display.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {notices.map((notice) => (
            <div key={notice.id} className="bg-surface border border-border rounded-xl p-5">
              <div className="flex items-start justify-between mb-2">
                <h3 className="font-semibold text-foreground">{notice.title}</h3>
                {/* Omitted target role badge for now since it's an array of targets */}
              </div>
              <div className="prose prose-sm max-w-none text-foreground leading-relaxed whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: notice.content }} />
              <div className="flex items-center gap-2 mt-3 text-xs text-muted">
                <span>{notice.creator.fullName}</span>
                <span>·</span>
                <span>{new Date(notice.publishedAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
