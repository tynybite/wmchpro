'use client';

import { useState, useMemo } from 'react';
import { clientApi } from '@/lib/api-client';
import { Plus, Trash2, X, Loader2, ChevronDown, ChevronRight } from 'lucide-react';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  programs: any[];
  feeHeads: any[];
  initialData?: any;
  onSaved: (template: any, isEdit: boolean) => void;
}

interface SemItem {
  id: string;
  feeHeadId: string;
  amount: string;
  semester: number;
}

export function TemplateBuilderModal({ isOpen, onClose, programs, feeHeads, initialData, onSaved }: Props) {
  const isEdit = !!initialData;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [name, setName] = useState(initialData?.name || '');
  const [programId, setProgramId] = useState(initialData?.programId || '');
  const [academicYear, setAcademicYear] = useState<string>(initialData?.academicYear?.toString() || new Date().getFullYear().toString());
  const [installmentCount, setInstallmentCount] = useState<string>(initialData?.installmentCount?.toString() || '6');
  const [totalSemesters, setTotalSemesters] = useState<number>(
    initialData?.items?.length > 0
      ? Math.max(...initialData.items.map((i: any) => i.semester || 1))
      : 8
  );

  const [items, setItems] = useState<SemItem[]>(
    initialData?.items?.map((i: any) => ({
      id: Math.random().toString(),
      feeHeadId: i.feeHeadId,
      amount: i.amount.toString(),
      semester: i.semester || 1,
    })) || []
  );

  const [expandedSems, setExpandedSems] = useState<Set<number>>(new Set([1]));

  const toggleSem = (sem: number) => {
    setExpandedSems(prev => {
      const next = new Set(prev);
      next.has(sem) ? next.delete(sem) : next.add(sem);
      return next;
    });
  };

  // Group items by semester
  const itemsBySem = useMemo(() => {
    const map: Record<number, SemItem[]> = {};
    for (let s = 1; s <= totalSemesters; s++) map[s] = [];
    for (const item of items) {
      if (!map[item.semester]) map[item.semester] = [];
      map[item.semester].push(item);
    }
    return map;
  }, [items, totalSemesters]);

  const semTotals = useMemo(() => {
    const totals: Record<number, number> = {};
    for (let s = 1; s <= totalSemesters; s++) {
      totals[s] = (itemsBySem[s] || []).reduce((sum, i) => sum + (parseFloat(i.amount) || 0), 0);
    }
    return totals;
  }, [itemsBySem, totalSemesters]);

  const grandTotal = Object.values(semTotals).reduce((s, v) => s + v, 0);

  const addItem = (sem: number) => {
    setItems(p => [...p, { id: Math.random().toString(), feeHeadId: '', amount: '', semester: sem }]);
    setExpandedSems(prev => new Set(prev).add(sem));
  };

  const removeItem = (id: string) => setItems(p => p.filter(i => i.id !== id));

  const updateItem = (id: string, field: 'feeHeadId' | 'amount', value: string) => {
    setItems(p => p.map(i => i.id === id ? { ...i, [field]: value } : i));
  };

  // Copy semester 1 items to all other semesters
  const copySem1ToAll = () => {
    const sem1Items = itemsBySem[1] || [];
    if (sem1Items.length === 0) return;
    const newItems = [...items.filter(i => i.semester === 1)];
    for (let s = 2; s <= totalSemesters; s++) {
      for (const item of sem1Items) {
        newItems.push({
          id: Math.random().toString(),
          feeHeadId: item.feeHeadId,
          amount: item.amount,
          semester: s,
        });
      }
    }
    setItems(newItems);
  };

  const handleSave = async () => {
    setError('');
    if (!name.trim() || !programId || !academicYear) return setError('Fill all required fields');
    if (items.length === 0) return setError('Add at least one fee component');
    if (items.some(i => !i.feeHeadId || !i.amount || parseFloat(i.amount) < 0)) return setError('Fill all fee component amounts');

    // Check for duplicates within same semester
    for (let s = 1; s <= totalSemesters; s++) {
      const semItems = itemsBySem[s] || [];
      const headIds = semItems.map(i => i.feeHeadId);
      if (new Set(headIds).size !== headIds.length) {
        return setError(`Duplicate fee components in Semester ${s}`);
      }
    }

    setLoading(true);
    try {
      const payload = {
        name: name.trim(),
        programId,
        academicYear: parseInt(academicYear),
        installmentCount: parseInt(installmentCount) || 6,
        items: items.map(i => ({
          feeHeadId: i.feeHeadId,
          amount: parseFloat(i.amount),
          semester: i.semester,
        })),
      };
      const url = isEdit ? `/admin/finance/fee-templates/${initialData.id}` : '/admin/finance/fee-templates';
      const res = isEdit
        ? await clientApi.put<any>(url, payload)
        : await clientApi.post<any>(url, payload);

      if (res.success && res.data) {
        onSaved(res.data, isEdit);
      } else {
        setError((res as any).error || 'Failed to save package');
      }
    } catch { setError('An error occurred'); }
    finally { setLoading(false); }
  };

  const fmt = (n: number) => `₹${n.toLocaleString('en-IN')}`;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-surface rounded-xl border border-border w-full max-w-3xl shadow-xl flex flex-col max-h-[90vh]" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div>
            <h2 className="text-lg font-bold text-foreground">{isEdit ? 'Edit Fee Package' : 'Build Fee Package'}</h2>
            <p className="text-xs text-muted mt-0.5">Define fee components per semester for a program. All semesters are auto-assigned on student approval.</p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-surface-2 rounded-md text-muted"><X className="w-4 h-4" /></button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5">
          {error && <p className="text-sm text-error bg-error/10 px-3 py-2 rounded-md">{error}</p>}

          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-foreground mb-1">Package Name <span className="text-error">*</span></label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. BEMS Fee Structure 2026"
                className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Program <span className="text-error">*</span></label>
              <select value={programId} onChange={e => setProgramId(e.target.value)}
                className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500">
                <option value="">Select program</option>
                {programs.map(p => <option key={p.id} value={p.id}>{p.name} ({p.shortName})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Academic Year <span className="text-error">*</span></label>
              <select value={academicYear} onChange={e => setAcademicYear(e.target.value)}
                className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500">
                {[2024, 2025, 2026, 2027, 2028].map(y => <option key={y} value={y.toString()}>{y}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Semesters</label>
              <select value={totalSemesters.toString()} onChange={e => setTotalSemesters(parseInt(e.target.value))}
                className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500">
                {[2, 4, 6, 8, 10].map(s => <option key={s} value={s.toString()}>{s} Semesters</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Installments / Semester</label>
              <select value={installmentCount} onChange={e => setInstallmentCount(e.target.value)}
                className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500">
                {[1, 2, 3, 4, 6, 12].map(n => <option key={n} value={n.toString()}>{n}</option>)}
              </select>
            </div>
          </div>

          <div className="border-t border-border" />

          {/* Semester sections */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm font-semibold text-foreground">Fee Components by Semester</label>
              {(itemsBySem[1] || []).length > 0 && (
                <button onClick={copySem1ToAll} className="text-xs font-medium text-primary-500 hover:text-primary-600">
                  Copy Sem 1 to all →
                </button>
              )}
            </div>

            <div className="space-y-2">
              {Array.from({ length: totalSemesters }, (_, i) => i + 1).map(sem => {
                const semItems = itemsBySem[sem] || [];
                const isExpanded = expandedSems.has(sem);
                const semTotal = semTotals[sem] || 0;

                return (
                  <div key={sem} className="border border-border rounded-lg overflow-hidden">
                    <button
                      onClick={() => toggleSem(sem)}
                      className="w-full flex items-center justify-between px-4 py-2.5 bg-surface-2 hover:bg-surface-2/80 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        {isExpanded ? <ChevronDown className="w-3.5 h-3.5 text-muted" /> : <ChevronRight className="w-3.5 h-3.5 text-muted" />}
                        <span className="text-sm font-medium text-foreground">Semester {sem}</span>
                        <span className="text-xs text-muted">({semItems.length} component{semItems.length !== 1 ? 's' : ''})</span>
                      </div>
                      <span className={`text-sm font-bold ${semTotal > 0 ? 'text-foreground' : 'text-muted'}`}>
                        {fmt(semTotal)}
                      </span>
                    </button>

                    {isExpanded && (
                      <div className="px-4 py-3 space-y-2 bg-surface">
                        {semItems.map((item, idx) => (
                          <div key={item.id} className="flex items-center gap-2">
                            <span className="w-5 text-center text-xs text-muted shrink-0">{idx + 1}</span>
                            <select value={item.feeHeadId} onChange={e => updateItem(item.id, 'feeHeadId', e.target.value)}
                              className="flex-1 px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500">
                              <option value="">Select Fee Component</option>
                              {feeHeads.map(h => (
                                <option key={h.id} value={h.id}
                                  disabled={semItems.some(i => i.id !== item.id && i.feeHeadId === h.id)}>
                                  {h.name}{h.isRefundable ? ' (Refundable)' : ''}
                                </option>
                              ))}
                            </select>
                            <div className="relative w-32">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-sm">₹</span>
                              <input type="number" min={0} step={0.01} value={item.amount}
                                onChange={e => updateItem(item.id, 'amount', e.target.value)}
                                placeholder="Amount"
                                className="w-full pl-7 pr-3 py-2 bg-surface-2 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500" />
                            </div>
                            <button onClick={() => removeItem(item.id)} className="p-1.5 text-muted hover:text-error transition-colors shrink-0">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ))}
                        <button onClick={() => addItem(sem)}
                          className="flex items-center gap-1 text-xs font-medium text-primary-500 hover:text-primary-600 py-1">
                          <Plus className="w-3.5 h-3.5" /> Add Component
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border bg-surface-2 rounded-b-xl flex items-center justify-between">
          <div>
            <p className="text-xs text-muted">Course Total ({totalSemesters} semesters)</p>
            <p className="text-xl font-bold text-foreground">{fmt(grandTotal)}</p>
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
            <button onClick={handleSave} disabled={loading}
              className="px-5 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors flex items-center gap-2">
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {loading ? 'Saving...' : isEdit ? 'Update Package' : 'Create Package'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
