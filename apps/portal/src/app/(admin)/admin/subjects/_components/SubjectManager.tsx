'use client';

import { useState } from 'react';
import { clientApi } from '@/lib/api-client';
import { Plus, Pencil, Trash2, BookOpen, Hash } from 'lucide-react';

interface Subject {
  id: string;
  name: string;
  code: string;
  programId: string;
  semester: number;
  credits: number;
  program: { name: string; shortName: string };
}

interface Program {
  id: string;
  name: string;
  shortName: string;
}

export function SubjectManager({ initialSubjects, programs }: { initialSubjects: Subject[]; programs: Program[] }) {
  const [subjects, setSubjects] = useState<Subject[]>(initialSubjects);
  const [showModal, setShowModal] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [form, setForm] = useState({ name: '', code: '', programId: '', semester: 1, credits: 3 });
  const [loading, setLoading] = useState(false);
  const [filterProgram, setFilterProgram] = useState('');

  const resetForm = () => {
    setForm({ name: '', code: '', programId: '', semester: 1, credits: 3 });
    setEditingSubject(null);
    setShowModal(false);
  };

  const openCreate = () => { resetForm(); setShowModal(true); };

  const openEdit = (subject: Subject) => {
    setEditingSubject(subject);
    setForm({ name: subject.name, code: subject.code, programId: subject.programId, semester: subject.semester, credits: subject.credits });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (editingSubject) {
        const res = await clientApi.patch<Subject>(`/admin/subjects/${editingSubject.id}`, {
          name: form.name, code: form.code, semester: form.semester, credits: form.credits,
        });
        if (res.success && res.data) {
          setSubjects(prev => prev.map(s => s.id === editingSubject.id ? { ...s, ...res.data! } : s));
        }
      } else {
        const res = await clientApi.post<Subject>('/admin/subjects', form);
        if (res.success && res.data) {
          setSubjects(prev => [res.data!, ...prev]);
        }
      }
      resetForm();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this subject? This will remove all related data.')) return;
    const res = await clientApi.delete(`/admin/subjects/${id}`);
    if (res.success) setSubjects(prev => prev.filter(s => s.id !== id));
  };

  const filtered = filterProgram ? subjects.filter(s => s.programId === filterProgram) : subjects;

  return (
    <>
      {/* Filters + actions */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <select
            value={filterProgram}
            onChange={e => setFilterProgram(e.target.value)}
            className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All Programs</option>
            {programs.map(p => <option key={p.id} value={p.id}>{p.shortName}</option>)}
          </select>
          <p className="text-sm text-muted">{filtered.length} subject{filtered.length !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-4 h-4" /> New Subject
        </button>
      </div>

      {/* Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Code</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Subject</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Program</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Semester</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Credits</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">No subjects yet. Create one to get started.</td></tr>
            ) : filtered.map((subject) => (
              <tr key={subject.id} className="hover:bg-surface-2/50 transition-colors">
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-1 text-sm font-mono font-medium text-foreground">
                    <Hash className="w-3.5 h-3.5 text-muted" />{subject.code}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-primary-500" />
                    <span className="font-medium text-foreground">{subject.name}</span>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary-50 text-primary-700">
                    {subject.program?.shortName}
                  </span>
                </td>
                <td className="px-4 py-3 text-center text-sm text-muted">Sem {subject.semester}</td>
                <td className="px-4 py-3 text-center text-sm text-muted">{subject.credits}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => openEdit(subject)} className="p-1.5 rounded-md hover:bg-surface-2 text-muted hover:text-foreground transition-colors">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(subject.id)} className="p-1.5 rounded-md hover:bg-error/10 text-muted hover:text-error transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => resetForm()}>
          <div className="bg-surface rounded-xl border border-border p-6 w-full max-w-md shadow-xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-foreground mb-4">{editingSubject ? 'Edit Subject' : 'Create Subject'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!editingSubject && (
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Program</label>
                  <select
                    value={form.programId}
                    onChange={e => setForm(prev => ({ ...prev, programId: e.target.value }))}
                    required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">Select program</option>
                    {programs.map(p => <option key={p.id} value={p.id}>{p.name} ({p.shortName})</option>)}
                  </select>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Subject Name</label>
                  <input
                    type="text" value={form.name}
                    onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))} required
                    placeholder="e.g. Anatomy I"
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Subject Code</label>
                  <input
                    type="text" value={form.code}
                    onChange={e => setForm(prev => ({ ...prev, code: e.target.value.toUpperCase() }))} required
                    placeholder="e.g. ANAT101"
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Semester</label>
                  <input
                    type="number" min={1} max={12} value={form.semester}
                    onChange={e => setForm(prev => ({ ...prev, semester: Number(e.target.value) }))} required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Credits</label>
                  <input
                    type="number" min={1} max={10} value={form.credits}
                    onChange={e => setForm(prev => ({ ...prev, credits: Number(e.target.value) }))} required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={resetForm} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
                <button type="submit" disabled={loading} className="px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors">
                  {loading ? 'Saving...' : editingSubject ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
