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
  _count?: { admissionCycles: number; batches: number; subjects: number; feeTemplates: number; applications?: number };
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

  const [searchQuery, setSearchQuery] = useState('');

  const filtered = programs.filter(p => {
    const matchesDegree = filterDegree ? p.degreeType === filterDegree : true;
    const searchLower = searchQuery.toLowerCase();
    const matchesSearch = 
      p.name.toLowerCase().includes(searchLower) || 
      p.shortName.toLowerCase().includes(searchLower) ||
      p.degreeType.toLowerCase().includes(searchLower);
    return matchesDegree && matchesSearch;
  });

  return (
    <div className="space-y-6">
      {/* Top Bar: Search, Filter, Action */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface p-4 rounded-xl border border-border shadow-sm">
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative w-full sm:w-72">
            <input
              type="text"
              placeholder="Search programs..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-4 pr-10 py-2 w-full text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-surface-2 hover:bg-surface-2 transition-colors"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-muted">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
            </div>
          </div>
          <select
            value={filterDegree}
            onChange={e => setFilterDegree(e.target.value)}
            className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 shrink-0"
          >
            <option value="">All Degrees</option>
            {DEGREE_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
          <p className="text-sm text-muted font-medium bg-surface-2 px-3 py-1.5 rounded-md">
            {filtered.length} Program{filtered.length !== 1 ? 's' : ''}
          </p>
          <button onClick={openCreate} className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-primary-600 text-white text-sm font-semibold rounded-lg hover:bg-primary-700 shadow-sm transition-all focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 shrink-0">
            <Plus className="w-4 h-4" /> Add Program
          </button>
        </div>
      </div>

      {/* Programs Grid */}
      {filtered.length === 0 ? (
        <div className="bg-surface border border-dashed border-border rounded-2xl p-16 text-center shadow-sm flex flex-col items-center justify-center">
          <div className="w-16 h-16 bg-surface-2 rounded-full flex items-center justify-center mb-4 text-muted">
            <Library className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-1">No programs found</h3>
          <p className="text-sm text-muted max-w-sm mx-auto">
            {searchQuery || filterDegree 
              ? "We couldn't find any programs matching your current filters. Try adjusting your search query."
              : "You haven't added any programs yet. Create your first academic program to get started."}
          </p>
          {!searchQuery && !filterDegree && (
            <button onClick={openCreate} className="mt-6 inline-flex items-center gap-2 px-4 py-2 bg-surface-2 text-foreground font-medium rounded-lg hover:bg-surface-3 transition-colors border border-border">
              <Plus className="w-4 h-4" /> Create Program
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 items-start">
          {filtered.map((program) => {
            const isExpanded = expandedProgram === program.id;
            
            return (
              <div 
                key={program.id} 
                className={`bg-surface border rounded-2xl overflow-hidden transition-all duration-200 group flex flex-col h-full ${
                  isExpanded 
                    ? 'border-primary-500 shadow-md ring-1 ring-primary-500/20' 
                    : 'border-border shadow-sm hover:shadow-md hover:border-primary-300'
                }`}
              >
                {/* Card Header & Content */}
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex justify-between items-start mb-4">
                    <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center border border-primary-100/50 shadow-inner group-hover:scale-105 transition-transform">
                      <GraduationCap className="w-6 h-6" />
                    </div>
                    <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity focus-within:opacity-100 -mr-2 -mt-2">
                       <button onClick={(e) => { e.stopPropagation(); openEdit(program); }} className="p-2 rounded-lg text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors" title="Edit Program">
                         <Pencil className="w-4 h-4" />
                       </button>
                       <button onClick={(e) => { e.stopPropagation(); handleDelete(program.id); }} className="p-2 rounded-lg text-muted hover:text-destructive hover:bg-destructive/10 transition-colors" title="Delete Program">
                         <Trash2 className="w-4 h-4" />
                       </button>
                    </div>
                  </div>
                  
                  <div className="mb-4">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-surface-3 text-muted border border-border">
                        {program.shortName}
                      </span>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-primary-50 text-primary-700 border border-primary-100">
                        {program.degreeType}
                      </span>
                      {!program.isActive && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase bg-destructive/10 text-destructive border border-destructive/20">
                          Inactive
                        </span>
                      )}
                    </div>
                    <h3 className="font-display font-semibold text-lg text-foreground leading-tight hover:text-primary-600 transition-colors line-clamp-2">
                      {program.name}
                    </h3>
                  </div>

                  <p className="text-sm text-muted line-clamp-2 mb-6 flex-1">
                    {program.description || "No description provided."}
                  </p>

                  <div className="grid grid-cols-2 gap-3 mb-6 mt-auto">
                    <div className="bg-surface-2/60 rounded-lg p-3 border border-border/50">
                      <p className="text-[10px] uppercase tracking-wider text-muted font-semibold mb-1">Duration</p>
                      <p className="text-sm font-medium text-foreground">{program.durationDisplay}</p>
                    </div>
                    <div className="bg-surface-2/60 rounded-lg p-3 border border-border/50">
                      <p className="text-[10px] uppercase tracking-wider text-muted font-semibold mb-1">Tuition Fee</p>
                      <p className="text-sm font-medium text-foreground">{program.tuitionDisplay || `₹${program.tuitionInr.toLocaleString('en-IN')}`}</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-border mt-auto">
                    <div className="flex gap-4">
                      <div className="text-center">
                        <p className="text-lg font-semibold text-foreground leading-none">{program._count?.applications || 0}</p>
                        <p className="text-[10px] text-muted tracking-wide uppercase mt-1">Apps</p>
                      </div>
                      <div className="w-[1px] h-8 bg-border"></div>
                      <div className="text-center">
                        <p className="text-lg font-semibold text-foreground leading-none">{program._count?.batches || 0}</p>
                        <p className="text-[10px] text-muted tracking-wide uppercase mt-1">Batches</p>
                      </div>
                      <div className="w-[1px] h-8 bg-border"></div>
                      <div className="text-center">
                        <p className="text-lg font-semibold text-foreground leading-none">{program._count?.subjects || 0}</p>
                        <p className="text-[10px] text-muted tracking-wide uppercase mt-1">Subjects</p>
                      </div>
                    </div>
                    
                    <button 
                      onClick={() => toggleExpand(program.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                        isExpanded ? 'bg-primary-100 text-primary-700' : 'bg-surface-3 text-foreground hover:bg-surface-2 border border-border hover:border-border/80'
                      }`}
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      {program._count?.admissionCycles || 0} Cycles
                    </button>
                  </div>
                </div>

                {/* Expanded Section: Admission Cycles */}
                {isExpanded && (
                  <div className="border-t border-primary-200 bg-primary-50/50 p-5 mt-auto">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        Admission Cycles
                      </h4>
                      <button onClick={() => openCycleModal(program.id)} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-white text-primary-700 border border-primary-200 shadow-sm text-xs font-semibold rounded hover:bg-primary-50 transition-colors">
                        <Plus className="w-3.5 h-3.5" /> New
                      </button>
                    </div>

                    {(cycles[program.id] || []).length === 0 ? (
                      <div className="text-center py-6 px-4 border border-dashed border-primary-200 rounded-lg bg-white/50">
                        <p className="text-xs text-muted font-medium">No admission cycles configured.</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {(cycles[program.id] || []).map(cycle => (
                          <div key={cycle.id} className="group/cycle flex flex-col gap-2 p-3 bg-white border border-primary-100 rounded-lg shadow-sm hover:border-primary-300 transition-colors relative">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-base text-primary-900">{cycle.year}</span>
                                {cycle.isOpen && (
                                  <span className="flex items-center gap-1 text-[10px] uppercase tracking-wider font-bold text-success bg-success/10 px-1.5 py-0.5 rounded">
                                    <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse"></span> Active
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1 opacity-0 group-hover/cycle:opacity-100 transition-opacity">
                                <button
                                  onClick={() => toggleCycleOpen(cycle.id, program.id, cycle.isOpen)}
                                  className="p-1.5 rounded text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors"
                                  title={cycle.isOpen ? "Close Cycle" : "Open Cycle"}
                                >
                                  {cycle.isOpen ? <ToggleRight className="w-4 h-4 text-success" /> : <ToggleLeft className="w-4 h-4" />}
                                </button>
                                <button 
                                  onClick={() => deleteCycle(cycle.id, program.id)} 
                                  className="p-1.5 rounded text-muted hover:text-destructive hover:bg-destructive/10 transition-colors"
                                  title="Delete Cycle"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                            
                            <div className="flex items-center justify-between text-xs text-muted">
                              <span>
                                {new Date(cycle.startDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} — {new Date(cycle.endDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year:'numeric' })}
                              </span>
                              <span className="font-medium bg-surface-2 px-1.5 py-0.5 rounded border border-border">
                                {cycle._count?.applications || 0} Apps
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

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
    </div>
  );
}
