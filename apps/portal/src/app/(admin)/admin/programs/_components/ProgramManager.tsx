'use client';

import { useState } from 'react';
import { clientApi } from '@/lib/api-client';
import {
  Plus, Pencil, Trash2, Library, GraduationCap,
  Calendar, ChevronDown, ChevronRight, ToggleLeft, ToggleRight,
  X
} from 'lucide-react';

interface Program {
  id: string;
  name: string;
  shortName: string;
  degreeType: string;
  durationMonths: number;
  durationDisplay: string;
  tuitionInr: number;
  tuitionDisplay: string;
  description: string;
  eligibility: any[];
  outcomes: any[];
  tags: string[];
  isActive: boolean;
  _count?: { admissionCycles: number; batches: number; subjects: number; feeStructures: number };
}

interface AdmissionCycle {
  id: string;
  programId: string;
  year: number;
  startDate: string;
  endDate: string;
  isOpen: boolean;
  _count?: { applications: number };
}

const DEGREE_TYPES = ['BEMS', 'MD', 'PHD', 'DEMS', 'CEMS'];

export function ProgramManager({ initialPrograms }: { initialPrograms: Program[] }) {
  const [programs, setPrograms] = useState<Program[]>(initialPrograms);
  const [showModal, setShowModal] = useState(false);
  const [editingProgram, setEditingProgram] = useState<Program | null>(null);
  const [loading, setLoading] = useState(false);
  const [expandedProgram, setExpandedProgram] = useState<string | null>(null);
  const [cycles, setCycles] = useState<Record<string, AdmissionCycle[]>>({});
  const [showCycleModal, setShowCycleModal] = useState(false);
  const [cycleForProgram, setCycleForProgram] = useState<string | null>(null);
  const [filterDegree, setFilterDegree] = useState('');

  const [form, setForm] = useState({
    name: '', shortName: '', degreeType: 'BEMS',
    durationMonths: 48, durationDisplay: '4 Years',
    tuitionInr: 0, tuitionDisplay: '',
    description: '', isActive: true,
  });

  const [cycleForm, setCycleForm] = useState({
    year: new Date().getFullYear(), startDate: '', endDate: '', isOpen: true,
  });

  const resetForm = () => {
    setForm({
      name: '', shortName: '', degreeType: 'BEMS',
      durationMonths: 48, durationDisplay: '4 Years',
      tuitionInr: 0, tuitionDisplay: '', description: '', isActive: true,
    });
    setEditingProgram(null);
    setShowModal(false);
  };

  const openCreate = () => { resetForm(); setShowModal(true); };

  const openEdit = (program: Program) => {
    setEditingProgram(program);
    setForm({
      name: program.name, shortName: program.shortName, degreeType: program.degreeType,
      durationMonths: program.durationMonths, durationDisplay: program.durationDisplay,
      tuitionInr: program.tuitionInr, tuitionDisplay: program.tuitionDisplay,
      description: program.description, isActive: program.isActive,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingProgram) {
        const res = await clientApi.patch<Program>(`/admin/programs/${editingProgram.id}`, form);
        if (res.success && res.data) {
          setPrograms(prev => prev.map(p => p.id === editingProgram.id ? { ...p, ...res.data! } : p));
        }
      } else {
        const res = await clientApi.post<Program>('/admin/programs', form);
        if (res.success && res.data) {
          setPrograms(prev => [res.data!, ...prev]);
        }
      }
      resetForm();
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this program? This will remove all related batches, subjects, cycles, and fee structures.')) return;
    const res = await clientApi.delete(`/admin/programs/${id}`);
    if (res.success) setPrograms(prev => prev.filter(p => p.id !== id));
  };

  const toggleExpand = async (programId: string) => {
    if (expandedProgram === programId) {
      setExpandedProgram(null);
      return;
    }
    setExpandedProgram(programId);
    if (!cycles[programId]) {
      const res = await clientApi.get<AdmissionCycle[]>(`/admin/programs/${programId}/cycles`);
      if (res.success && res.data) {
        setCycles(prev => ({ ...prev, [programId]: res.data! }));
      }
    }
  };

  const openCycleModal = (programId: string) => {
    setCycleForProgram(programId);
    setCycleForm({ year: new Date().getFullYear(), startDate: '', endDate: '', isOpen: true });
    setShowCycleModal(true);
  };

  const handleCycleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cycleForProgram) return;
    setLoading(true);
    try {
      const res = await clientApi.post<AdmissionCycle>(`/admin/programs/${cycleForProgram}/cycles`, cycleForm);
      if (res.success && res.data) {
        setCycles(prev => ({
          ...prev,
          [cycleForProgram]: [res.data!, ...(prev[cycleForProgram] || [])],
        }));
      }
      setShowCycleModal(false);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const toggleCycleOpen = async (cycleId: string, programId: string, currentOpen: boolean) => {
    const res = await clientApi.patch<AdmissionCycle>(`/admin/programs/cycles/${cycleId}`, { isOpen: !currentOpen });
    if (res.success && res.data) {
      setCycles(prev => ({
        ...prev,
        [programId]: (prev[programId] || []).map(c => c.id === cycleId ? { ...c, isOpen: !currentOpen } : c),
      }));
    }
  };

  const deleteCycle = async (cycleId: string, programId: string) => {
    if (!confirm('Delete this admission cycle?')) return;
    const res = await clientApi.delete(`/admin/programs/cycles/${cycleId}`);
    if (res.success) {
      setCycles(prev => ({
        ...prev,
        [programId]: (prev[programId] || []).filter(c => c.id !== cycleId),
      }));
    }
  };

  const filtered = filterDegree ? programs.filter(p => p.degreeType === filterDegree) : programs;

  return (
    <>
      {/* Filters + actions */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <select
            value={filterDegree}
            onChange={e => setFilterDegree(e.target.value)}
            className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
          >
            <option value="">All Degree Types</option>
            {DEGREE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <p className="text-sm text-muted">{filtered.length} program{filtered.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={openCreate} className="inline-flex items-center gap-2 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors">
          <Plus className="w-4 h-4" /> New Program
        </button>
      </div>

      {/* Programs List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-surface border border-border rounded-xl p-12 text-center text-muted">
            No programs yet. Create one to get started.
          </div>
        ) : filtered.map((program) => (
          <div key={program.id} className="bg-surface border border-border rounded-xl overflow-hidden">
            {/* Program Row */}
            <div className="flex items-center gap-4 px-5 py-4">
              <button onClick={() => toggleExpand(program.id)} className="shrink-0 text-muted hover:text-foreground transition-colors">
                {expandedProgram === program.id ? <ChevronDown className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <Library className="w-4 h-4 text-primary-500 shrink-0" />
                  <h3 className="font-semibold text-foreground truncate">{program.name}</h3>
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary-50 text-primary-700">{program.shortName}</span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-surface-2 text-muted">{program.degreeType}</span>
                  {!program.isActive && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-error/10 text-error">Inactive</span>
                  )}
                </div>
                <p className="text-sm text-muted">
                  {program.durationDisplay} · {program.tuitionDisplay || `₹${program.tuitionInr.toLocaleString()}`}
                  {program._count && (
                    <> · {program._count.batches} batch(es) · {program._count.subjects} subject(s) · {program._count.admissionCycles} cycle(s)</>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button onClick={() => openEdit(program)} className="p-1.5 rounded-md hover:bg-surface-2 text-muted hover:text-foreground transition-colors">
                  <Pencil className="w-4 h-4" />
                </button>
                <button onClick={() => handleDelete(program.id)} className="p-1.5 rounded-md hover:bg-error/10 text-muted hover:text-error transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Expanded: Admission Cycles */}
            {expandedProgram === program.id && (
              <div className="border-t border-border bg-surface-2/30 px-5 py-4">
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                    <Calendar className="w-4 h-4" /> Admission Cycles
                  </h4>
                  <button onClick={() => openCycleModal(program.id)} className="inline-flex items-center gap-1 px-3 py-1.5 bg-primary-500 text-white text-xs font-medium rounded-lg hover:bg-primary-600 transition-colors">
                    <Plus className="w-3 h-3" /> Add Cycle
                  </button>
                </div>
                {(cycles[program.id] || []).length === 0 ? (
                  <p className="text-sm text-muted">No admission cycles for this program.</p>
                ) : (
                  <div className="space-y-2">
                    {(cycles[program.id] || []).map(cycle => (
                      <div key={cycle.id} className="flex items-center justify-between px-4 py-3 bg-surface border border-border rounded-lg">
                        <div>
                          <span className="font-medium text-foreground">{cycle.year}</span>
                          <span className="text-sm text-muted ml-3">
                            {new Date(cycle.startDate).toLocaleDateString()} – {new Date(cycle.endDate).toLocaleDateString()}
                          </span>
                          {cycle._count && <span className="text-sm text-muted ml-2">· {cycle._count.applications} app(s)</span>}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => toggleCycleOpen(cycle.id, program.id, cycle.isOpen)}
                            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-colors ${
                              cycle.isOpen ? 'bg-success/10 text-success' : 'bg-surface-2 text-muted'
                            }`}
                          >
                            {cycle.isOpen ? <ToggleRight className="w-3.5 h-3.5" /> : <ToggleLeft className="w-3.5 h-3.5" />}
                            {cycle.isOpen ? 'Open' : 'Closed'}
                          </button>
                          <button onClick={() => deleteCycle(cycle.id, program.id)} className="p-1 rounded hover:bg-error/10 text-muted hover:text-error transition-colors">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Create/Edit Program Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => resetForm()}>
          <div className="bg-surface rounded-xl border border-border p-6 w-full max-w-lg shadow-xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-foreground">{editingProgram ? 'Edit Program' : 'Create Program'}</h2>
              <button onClick={resetForm} className="p-1 hover:bg-surface-2 rounded-md text-muted"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-foreground mb-1">Program Name</label>
                  <input type="text" value={form.name} onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))} required placeholder="e.g. Bachelor of Electro Medicine Science"
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Short Name</label>
                  <input type="text" value={form.shortName} onChange={e => setForm(prev => ({ ...prev, shortName: e.target.value.toUpperCase() }))} required placeholder="BEMS"
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Degree Type</label>
                  <select value={form.degreeType} onChange={e => setForm(prev => ({ ...prev, degreeType: e.target.value }))} required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                    {DEGREE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Duration (Months)</label>
                  <input type="number" min={1} value={form.durationMonths} onChange={e => setForm(prev => ({ ...prev, durationMonths: Number(e.target.value) }))} required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Duration Label</label>
                  <input type="text" value={form.durationDisplay} onChange={e => setForm(prev => ({ ...prev, durationDisplay: e.target.value }))} required placeholder="4 Years"
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Tuition (₹)</label>
                  <input type="number" min={0} value={form.tuitionInr} onChange={e => setForm(prev => ({ ...prev, tuitionInr: Number(e.target.value) }))}
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Tuition Label</label>
                  <input type="text" value={form.tuitionDisplay} onChange={e => setForm(prev => ({ ...prev, tuitionDisplay: e.target.value }))} placeholder="₹5,00,000/year"
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div className="col-span-2">
                  <label className="block text-sm font-medium text-foreground mb-1">Description</label>
                  <textarea rows={3} value={form.description} onChange={e => setForm(prev => ({ ...prev, description: e.target.value }))} required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 resize-none" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={form.isActive} onChange={e => setForm(prev => ({ ...prev, isActive: e.target.checked }))} id="isActive" className="rounded" />
                <label htmlFor="isActive" className="text-sm text-foreground">Active Program</label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={resetForm} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
                <button type="submit" disabled={loading} className="px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors">
                  {loading ? 'Saving...' : editingProgram ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Cycle Modal */}
      {showCycleModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setShowCycleModal(false)}>
          <div className="bg-surface rounded-xl border border-border p-6 w-full max-w-md shadow-xl" onClick={e => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-foreground mb-4">Add Admission Cycle</h2>
            <form onSubmit={handleCycleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Year</label>
                <input type="number" min={2000} value={cycleForm.year} onChange={e => setCycleForm(prev => ({ ...prev, year: Number(e.target.value) }))} required
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Start Date</label>
                  <input type="date" value={cycleForm.startDate} onChange={e => setCycleForm(prev => ({ ...prev, startDate: e.target.value }))} required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">End Date</label>
                  <input type="date" value={cycleForm.endDate} onChange={e => setCycleForm(prev => ({ ...prev, endDate: e.target.value }))} required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={cycleForm.isOpen} onChange={e => setCycleForm(prev => ({ ...prev, isOpen: e.target.checked }))} id="cycleOpen" className="rounded" />
                <label htmlFor="cycleOpen" className="text-sm text-foreground">Open for applications</label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCycleModal(false)} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
                <button type="submit" disabled={loading} className="px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors">
                  {loading ? 'Creating...' : 'Create Cycle'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
