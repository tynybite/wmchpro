'use client';

import { useState } from 'react';
import { clientApi } from '@/lib/api-client';
import { Plus, Trash2, UserCheck, BookOpen, Users, X } from 'lucide-react';

interface Assignment {
  facultyId: string;
  subjectId: string;
  batchId: string;
  faculty: { id: string; profile: { fullName: string; avatarUrl?: string | null } };
  subject: { id: string; name: string; code: string; semester?: number };
  batch: { id: string; name: string };
}

interface Faculty { id: string; profile: { fullName: string }; department: string; }
interface Subject { id: string; name: string; code: string; programId: string; semester: number; }
interface Batch { id: string; name: string; programId: string; }

export function AssignmentManager({
  initialAssignments, faculty, subjects, batches,
}: {
  initialAssignments: Assignment[];
  faculty: Faculty[];
  subjects: Subject[];
  batches: Batch[];
}) {
  const [assignments, setAssignments] = useState<Assignment[]>(initialAssignments);
  const [showModal, setShowModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [filterBatch, setFilterBatch] = useState('');

  const [form, setForm] = useState({ facultyId: '', subjectId: '', batchId: '' });

  const resetForm = () => {
    setForm({ facultyId: '', subjectId: '', batchId: '' });
    setShowModal(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await clientApi.post<Assignment>('/admin/faculty-subjects', form);
      if (res.success && res.data) {
        setAssignments(prev => [res.data!, ...prev]);
        resetForm();
      }
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const handleDelete = async (a: Assignment) => {
    if (!confirm(`Remove ${a.faculty.profile.fullName} from ${a.subject.name}?`)) return;
    const res = await clientApi.delete('/admin/faculty-subjects', {
      body: JSON.stringify({ facultyId: a.facultyId, subjectId: a.subjectId, batchId: a.batchId }),
      headers: { 'Content-Type': 'application/json' },
    });
    if (res.success) {
      setAssignments(prev => prev.filter(x =>
        !(x.facultyId === a.facultyId && x.subjectId === a.subjectId && x.batchId === a.batchId)
      ));
    }
  };

  const filtered = filterBatch ? assignments.filter(a => a.batchId === filterBatch) : assignments;

  // Group by faculty
  const grouped: Record<string, { faculty: Assignment['faculty']; items: Assignment[] }> = {};
  for (const a of filtered) {
    if (!grouped[a.facultyId]) grouped[a.facultyId] = { faculty: a.faculty, items: [] };
    grouped[a.facultyId].items.push(a);
  }

  // Filter subjects based on selected batch's program
  const selectedBatch = batches.find(b => b.id === form.batchId);
  const filteredSubjects = selectedBatch
    ? subjects.filter(s => s.programId === selectedBatch.programId)
    : subjects;

  return (
    <>
      {/* Filters + actions */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <select value={filterBatch} onChange={e => setFilterBatch(e.target.value)}
            className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
            <option value="">All Batches</option>
            {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <p className="text-sm text-muted">{filtered.length} assignment{filtered.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => { resetForm(); setShowModal(true); }}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors">
          <Plus className="w-4 h-4" /> New Assignment
        </button>
      </div>

      {/* Grouped by Faculty */}
      {Object.keys(grouped).length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-12 text-center text-muted">
          No assignments yet. Create one to get started.
        </div>
      ) : (
        <div className="space-y-3">
          {Object.values(grouped).map(({ faculty: f, items }) => (
            <div key={f.id} className="bg-surface border border-border rounded-xl overflow-hidden">
              <div className="flex items-center gap-3 px-5 py-3 bg-surface-2/50 border-b border-border">
                <div className="w-8 h-8 rounded-full bg-primary-500/10 flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4 text-primary-500" />
                </div>
                <div>
                  <h3 className="font-semibold text-foreground text-sm">{f.profile.fullName}</h3>
                  <p className="text-xs text-muted">{items.length} subject(s) assigned</p>
                </div>
              </div>
              <div className="divide-y divide-border">
                {items.map((a) => (
                  <div key={`${a.subjectId}-${a.batchId}`} className="flex items-center justify-between px-5 py-3 hover:bg-surface-2/30 transition-colors">
                    <div className="flex items-center gap-3">
                      <BookOpen className="w-4 h-4 text-muted" />
                      <div>
                        <span className="text-sm font-medium text-foreground">{a.subject.name}</span>
                        <span className="text-xs text-muted ml-2 font-mono">{a.subject.code}</span>
                      </div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs bg-surface-2 text-muted">
                        <Users className="w-3 h-3" /> {a.batch.name}
                      </span>
                    </div>
                    <button onClick={() => handleDelete(a)} className="p-1.5 rounded-md hover:bg-error/10 text-muted hover:text-error transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Assignment Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => resetForm()}>
          <div className="bg-surface rounded-xl border border-border p-6 w-full max-w-md shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-foreground">Assign Faculty to Subject</h2>
              <button onClick={resetForm} className="p-1 hover:bg-surface-2 rounded-md text-muted"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Batch</label>
                <select value={form.batchId} onChange={e => setForm(prev => ({ ...prev, batchId: e.target.value, subjectId: '' }))} required
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="">Select batch</option>
                  {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Faculty</label>
                <select value={form.facultyId} onChange={e => setForm(prev => ({ ...prev, facultyId: e.target.value }))} required
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="">Select faculty</option>
                  {faculty.map(f => <option key={f.id} value={f.id}>{f.profile.fullName} — {f.department}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Subject</label>
                <select value={form.subjectId} onChange={e => setForm(prev => ({ ...prev, subjectId: e.target.value }))} required
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="">Select subject</option>
                  {filteredSubjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code}) — Sem {s.semester}</option>)}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={resetForm} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
                <button type="submit" disabled={loading} className="px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors">
                  {loading ? 'Assigning...' : 'Assign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
