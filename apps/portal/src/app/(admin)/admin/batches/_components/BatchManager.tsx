'use client';

import { useState } from 'react';
import { clientApi } from '@/lib/api-client';
import { Plus, Pencil, Trash2, Users, Calendar, ArrowUpCircle } from 'lucide-react';

interface Batch {
  id: string;
  name: string;
  programId: string;
  currentSemester: number;
  startDate: string;
  endDate: string;
  program: { name: string; shortName: string };
  _count: { students: number };
}

interface Program {
  id: string;
  name: string;
  shortName: string;
  durationMonths: number;
}

function calcEndDate(startDate: string, durationMonths: number): string {
  if (!startDate || !durationMonths) return '';
  const d = new Date(startDate);
  d.setMonth(d.getMonth() + durationMonths);
  return d.toISOString().split('T')[0];
}

export function BatchManager({ initialBatches, programs }: { initialBatches: Batch[]; programs: Program[] }) {
  const [batches, setBatches] = useState<Batch[]>(initialBatches);
  const [showModal, setShowModal] = useState(false);
  const [editingBatch, setEditingBatch] = useState<Batch | null>(null);
  const [form, setForm] = useState({ name: '', programId: '', startDate: '', endDate: '', currentSemester: 1 });
  const [loading, setLoading] = useState(false);

  const selectedProgram = programs.find(p => p.id === form.programId);

  const updateEndDate = (programId: string, startDate: string) => {
    const prog = programs.find(p => p.id === programId);
    if (prog && startDate) {
      return calcEndDate(startDate, prog.durationMonths);
    }
    return '';
  };

  const handleProgramChange = (programId: string) => {
    const endDate = updateEndDate(programId, form.startDate);
    setForm(prev => ({ ...prev, programId, endDate }));
  };

  const handleStartDateChange = (startDate: string) => {
    const endDate = updateEndDate(form.programId, startDate);
    setForm(prev => ({ ...prev, startDate, endDate }));
  };

  const resetForm = () => {
    setForm({ name: '', programId: '', startDate: '', endDate: '', currentSemester: 1 });
    setEditingBatch(null);
    setShowModal(false);
  };

  const openCreate = () => {
    resetForm();
    setShowModal(true);
  };

  const openEdit = (batch: Batch) => {
    setEditingBatch(batch);
    setForm({
      name: batch.name,
      programId: batch.programId,
      startDate: batch.startDate.split('T')[0],
      endDate: batch.endDate.split('T')[0],
      currentSemester: batch.currentSemester,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (editingBatch) {
        const res = await clientApi.patch<Batch>(`/admin/batches/${editingBatch.id}`, {
          name: form.name,
          startDate: form.startDate,
          endDate: form.endDate,
          currentSemester: form.currentSemester,
        });
        if (res.success && res.data) {
          setBatches(prev => prev.map(b => b.id === editingBatch.id ? { ...b, ...res.data!, name: form.name } : b));
        }
      } else {
        const res = await clientApi.post<Batch>('/admin/batches', form);
        if (res.success && res.data) {
          setBatches(prev => [{ ...res.data!, _count: { students: 0 } }, ...prev]);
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
    if (!confirm('Delete this batch? All related data will be removed.')) return;
    const res = await clientApi.delete(`/admin/batches/${id}`);
    if (res.success) setBatches(prev => prev.filter(b => b.id !== id));
  };

  const handlePromote = async (batch: Batch) => {
    const next = batch.currentSemester + 1;
    if (!confirm(`Promote "${batch.name}" from Semester ${batch.currentSemester} → Semester ${next}?\n\nThis will update ALL active students in this batch.`)) return;
    const res = await clientApi.post<Batch>(`/admin/batches/${batch.id}/promote`, {});
    if (res.success && res.data) {
      setBatches(prev => prev.map(b => b.id === batch.id ? { ...b, ...res.data!, currentSemester: next } : b));
    }
  };

  const formatDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <>
      {/* Header */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">{batches.length} batch{batches.length !== 1 ? 'es' : ''}</p>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors"
        >
          <Plus className="w-4 h-4" /> New Batch
        </button>
      </div>

      {/* Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Name</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Program</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Semester</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Duration</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Students</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {batches.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-muted">No batches yet. Create one to get started.</td></tr>
            ) : batches.map((batch) => (
              <tr key={batch.id} className="hover:bg-surface-2/50 transition-colors">
                <td className="px-4 py-3 font-medium text-foreground">{batch.name}</td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary-50 text-primary-700">
                    {batch.program?.shortName}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="font-semibold text-foreground text-sm">Sem {batch.currentSemester}</span>
                </td>
                <td className="px-4 py-3 text-sm text-muted">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatDate(batch.startDate)} — {formatDate(batch.endDate)}
                  </div>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="inline-flex items-center gap-1 text-sm text-muted">
                    <Users className="w-3.5 h-3.5" /> {batch._count?.students ?? 0}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => handlePromote(batch)} title={`Promote to Sem ${batch.currentSemester + 1}`} className="p-1.5 rounded-md hover:bg-emerald-50 text-muted hover:text-emerald-600 transition-colors">
                      <ArrowUpCircle className="w-4 h-4" />
                    </button>
                    <button onClick={() => openEdit(batch)} className="p-1.5 rounded-md hover:bg-surface-2 text-muted hover:text-foreground transition-colors">
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(batch.id)} className="p-1.5 rounded-md hover:bg-error/10 text-muted hover:text-error transition-colors">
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
            <h2 className="text-lg font-bold text-foreground mb-4">{editingBatch ? 'Edit Batch' : 'Create Batch'}</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!editingBatch && (
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Program</label>
                  <select
                    value={form.programId}
                    onChange={e => handleProgramChange(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  >
                    <option value="">Select program</option>
                    {programs.map(p => <option key={p.id} value={p.id}>{p.name} ({p.shortName})</option>)}
                  </select>
                  {selectedProgram && (
                    <p className="text-xs text-muted mt-1">Duration: {selectedProgram.durationMonths} months</p>
                  )}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Batch Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))}
                  required
                  placeholder="e.g. 26BEMS"
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Current Semester</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={form.currentSemester}
                  onChange={e => setForm(prev => ({ ...prev, currentSemester: Number(e.target.value) }))}
                  required
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Start Date</label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={e => handleStartDateChange(e.target.value)}
                    required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">End Date <span className="text-xs text-muted font-normal">(auto)</span></label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={e => setForm(prev => ({ ...prev, endDate: e.target.value }))}
                    required
                    readOnly={!editingBatch && !!selectedProgram}
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 read-only:opacity-70"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={resetForm} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">
                  Cancel
                </button>
                <button type="submit" disabled={loading} className="px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors">
                  {loading ? 'Saving...' : editingBatch ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
