'use client';

import { useEffect, useState } from 'react';
import { Bell, Plus, Send } from 'lucide-react';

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
  const [targetRole, setTargetRole] = useState('student');
  const [creating, setCreating] = useState(false);

  const loadNotices = async () => {
    try {
      const res = await fetch('/api/v1/teacher/notices');
      const data = await res.json();
      if (data.success) setNotices(data.data);
    } catch { /* ignore */ }
    setLoading(false);
  };

  useEffect(() => { loadNotices(); }, []);

  const handleCreate = async () => {
    if (!title || !content) return;
    setCreating(true);
    try {
      const res = await fetch('/api/v1/teacher/notices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, targetRole }),
      });
      const data = await res.json();
      if (data.success) {
        setShowCreate(false);
        setTitle('');
        setContent('');
        loadNotices();
      }
    } catch { /* ignore */ }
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
            <label className="block text-xs font-medium text-muted mb-1.5">Content</label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write your notice..."
              rows={4}
              className="w-full px-3 py-2.5 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300 resize-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Target Audience</label>
            <select
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
            >
              <option value="student">Students Only</option>
              <option value="all">Everyone</option>
            </select>
          </div>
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
                <span className="text-xs font-medium bg-surface px-2 py-1 rounded-md text-muted capitalize">{notice.targetRole}</span>
              </div>
              <p className="text-sm text-muted leading-relaxed whitespace-pre-wrap">{notice.content}</p>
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
