'use client';

import { useState, useEffect } from 'react';
import { clientApi } from '@/lib/api-client';
import { Plus, Pencil, Trash2, Wallet, BookOpen, X, IndianRupee, AlertCircle, CheckCircle, Clock } from 'lucide-react';

interface FeeComponent { label: string; amount: number; }

interface FeeStructure {
  id: string;
  programId: string;
  year: number;
  components: FeeComponent[];
  totalAmount: number;
  program?: { name: string; shortName: string };
  _count?: { ledgers: number };
}

interface FeeLedger {
  id: string;
  studentId: string;
  feeStructureId: string | null;
  amountDue: number;
  amountPaid: number;
  dueDate: string;
  status: string;
  student?: { profile: { fullName: string }; batch?: { name: string } };
  feeStructure?: { program?: { name: string; shortName: string } };
}

interface Program { id: string; name: string; shortName: string; }

const STATUS_STYLES: Record<string, string> = {
  PENDING: 'bg-amber-50 text-amber-700',
  PARTIAL: 'bg-blue-50 text-blue-700',
  PAID: 'bg-emerald-50 text-emerald-700',
  OVERDUE: 'bg-red-50 text-red-700',
};

export function FinanceManager({ initialStructures, programs }: { initialStructures: FeeStructure[]; programs: Program[] }) {
  const [tab, setTab] = useState<'structures' | 'ledgers'>('structures');
  const [structures, setStructures] = useState<FeeStructure[]>(initialStructures);
  const [ledgers, setLedgers] = useState<FeeLedger[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingStructure, setEditingStructure] = useState<FeeStructure | null>(null);
  const [loading, setLoading] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState('');
  const [filterProgram, setFilterProgram] = useState('');

  const [form, setForm] = useState({ programId: '', year: new Date().getFullYear(), components: [{ label: '', amount: 0 }] as FeeComponent[] });

  const totalAmount = form.components.reduce((sum, c) => sum + c.amount, 0);

  // Load ledgers when switching to ledger tab
  useEffect(() => {
    if (tab === 'ledgers' && ledgers.length === 0) {
      loadLedgers();
    }
  }, [tab]);

  const loadLedgers = async () => {
    setLoading(true);
    const params = new URLSearchParams({ limit: '100' });
    if (ledgerFilter) params.set('status', ledgerFilter);
    const res = await clientApi.getPaginated<FeeLedger>(`/admin/finance/ledgers?${params.toString()}`);
    if (res.success && res.data) setLedgers(res.data as any);
    setLoading(false);
  };

  const resetForm = () => {
    setForm({ programId: '', year: new Date().getFullYear(), components: [{ label: '', amount: 0 }] });
    setEditingStructure(null);
    setShowModal(false);
  };

  const openCreate = () => { resetForm(); setShowModal(true); };

  const openEdit = (s: FeeStructure) => {
    setEditingStructure(s);
    setForm({ programId: s.programId, year: s.year, components: s.components.length > 0 ? s.components : [{ label: '', amount: 0 }] });
    setShowModal(true);
  };

  const addComponent = () => setForm(prev => ({ ...prev, components: [...prev.components, { label: '', amount: 0 }] }));

  const removeComponent = (idx: number) => {
    setForm(prev => ({ ...prev, components: prev.components.filter((_, i) => i !== idx) }));
  };

  const updateComponent = (idx: number, field: keyof FeeComponent, value: string | number) => {
    setForm(prev => ({
      ...prev,
      components: prev.components.map((c, i) =>
        i === idx ? { ...c, [field]: field === 'amount' ? Number(value) : value } : c
      ),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, totalAmount };
      if (editingStructure) {
        const res = await clientApi.patch<FeeStructure>(`/admin/finance/structures/${editingStructure.id}`, {
          year: form.year, components: form.components, totalAmount,
        });
        if (res.success && res.data) {
          setStructures(prev => prev.map(s => s.id === editingStructure.id ? { ...s, ...res.data! } : s));
        }
      } else {
        const res = await clientApi.post<FeeStructure>('/admin/finance/structures', payload);
        if (res.success && res.data) setStructures(prev => [res.data!, ...prev]);
      }
      resetForm();
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this fee structure?')) return;
    const res = await clientApi.delete(`/admin/finance/structures/${id}`);
    if (res.success) setStructures(prev => prev.filter(s => s.id !== id));
  };

  const filteredStructures = filterProgram ? structures.filter(s => s.programId === filterProgram) : structures;

  return (
    <>
      {/* Tabs */}
      <div className="flex gap-1 bg-surface-2 rounded-lg p-1 w-fit">
        <button onClick={() => setTab('structures')} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${tab === 'structures' ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'}`}>
          Fee Structures
        </button>
        <button onClick={() => setTab('ledgers')} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${tab === 'ledgers' ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'}`}>
          Student Ledgers
        </button>
      </div>

      {/* Fee Structures Tab */}
      {tab === 'structures' && (
        <>
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <select value={filterProgram} onChange={e => setFilterProgram(e.target.value)}
                className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                <option value="">All Programs</option>
                {programs.map(p => <option key={p.id} value={p.id}>{p.shortName}</option>)}
              </select>
              <p className="text-sm text-muted">{filteredStructures.length} structure(s)</p>
            </div>
            <button onClick={openCreate} className="inline-flex items-center gap-2 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors">
              <Plus className="w-4 h-4" /> New Fee Structure
            </button>
          </div>

          <div className="bg-surface border border-border rounded-xl overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Program</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Year</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Components</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Total</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Ledgers</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredStructures.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">No fee structures yet.</td></tr>
                ) : filteredStructures.map(s => (
                  <tr key={s.id} className="hover:bg-surface-2/50 transition-colors">
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary-50 text-primary-700">
                        {s.program?.shortName || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-sm text-foreground font-medium">{s.year}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {(s.components as FeeComponent[]).slice(0, 3).map((c, i) => (
                          <span key={i} className="text-xs bg-surface-2 px-2 py-0.5 rounded text-muted">{c.label}: ₹{c.amount.toLocaleString()}</span>
                        ))}
                        {(s.components as FeeComponent[]).length > 3 && (
                          <span className="text-xs text-muted">+{(s.components as FeeComponent[]).length - 3} more</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right text-sm font-semibold text-foreground">₹{s.totalAmount.toLocaleString()}</td>
                    <td className="px-4 py-3 text-center text-sm text-muted">{s._count?.ledgers ?? 0}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(s)} className="p-1.5 rounded-md hover:bg-surface-2 text-muted hover:text-foreground transition-colors">
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button onClick={() => handleDelete(s.id)} className="p-1.5 rounded-md hover:bg-error/10 text-muted hover:text-error transition-colors">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Ledgers Tab */}
      {tab === 'ledgers' && (
        <>
          <div className="flex items-center gap-3 flex-wrap">
            <select value={ledgerFilter} onChange={e => { setLedgerFilter(e.target.value); setTimeout(loadLedgers, 0); }}
              className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
              <option value="">All Status</option>
              <option value="PENDING">Pending</option>
              <option value="PARTIAL">Partial</option>
              <option value="PAID">Paid</option>
              <option value="OVERDUE">Overdue</option>
            </select>
            <p className="text-sm text-muted">{ledgers.length} ledger(s)</p>
          </div>

          <div className="bg-surface border border-border rounded-xl overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Student</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Program</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Due</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Paid</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Due Date</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">Loading...</td></tr>
                ) : ledgers.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-12 text-center text-muted">No fee ledger entries found.</td></tr>
                ) : ledgers.map(l => (
                  <tr key={l.id} className="hover:bg-surface-2/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground text-sm">{l.student?.profile?.fullName || '—'}</div>
                      <div className="text-xs text-muted">{l.student?.batch?.name || ''}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs bg-primary-50 text-primary-700 px-2 py-0.5 rounded font-medium">
                        {l.feeStructure?.program?.shortName || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-sm text-foreground">₹{l.amountDue.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right text-sm text-foreground">₹{l.amountPaid.toLocaleString()}</td>
                    <td className="px-4 py-3 text-center text-sm text-muted">{new Date(l.dueDate).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${STATUS_STYLES[l.status] || 'bg-surface-2 text-muted'}`}>
                        {l.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Create/Edit Structure Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => resetForm()}>
          <div className="bg-surface rounded-xl border border-border p-6 w-full max-w-lg shadow-xl max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-foreground">{editingStructure ? 'Edit Fee Structure' : 'Create Fee Structure'}</h2>
              <button onClick={resetForm} className="p-1 hover:bg-surface-2 rounded-md text-muted"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              {!editingStructure && (
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Program</label>
                  <select value={form.programId} onChange={e => setForm(prev => ({ ...prev, programId: e.target.value }))} required
                    className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                    <option value="">Select program</option>
                    {programs.map(p => <option key={p.id} value={p.id}>{p.name} ({p.shortName})</option>)}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Year</label>
                <input type="number" min={2000} value={form.year} onChange={e => setForm(prev => ({ ...prev, year: Number(e.target.value) }))} required
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm font-medium text-foreground">Fee Components</label>
                  <button type="button" onClick={addComponent} className="text-xs text-primary-500 hover:text-primary-600 font-medium">+ Add Component</button>
                </div>
                <div className="space-y-2">
                  {form.components.map((comp, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input type="text" value={comp.label} onChange={e => updateComponent(idx, 'label', e.target.value)} required placeholder="e.g. Tuition Fee"
                        className="flex-1 px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                      <input type="number" min={0} value={comp.amount} onChange={e => updateComponent(idx, 'amount', e.target.value)} required placeholder="Amount"
                        className="w-32 px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
                      {form.components.length > 1 && (
                        <button type="button" onClick={() => removeComponent(idx)} className="p-1.5 text-muted hover:text-error transition-colors">
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="pt-2 border-t border-border">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-foreground">Total Amount</span>
                  <span className="text-lg font-bold text-foreground">₹{totalAmount.toLocaleString()}</span>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={resetForm} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
                <button type="submit" disabled={loading} className="px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors">
                  {loading ? 'Saving...' : editingStructure ? 'Update' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
