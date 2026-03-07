'use client';

import { useState } from 'react';
import { clientApi } from '@/lib/api-client';
import { Plus, Edit2, Trash2, Tag, Loader2, X, PercentIcon } from 'lucide-react';

interface Concession {
  id: string;
  name: string;
  type: 'PERCENTAGE' | 'FIXED';
  value: number;
  isActive: boolean;
  _count?: { assignments: number };
}

interface Props {
  initialConcessions: Concession[];
  students: { id: string; rollNumber: string; profile: { fullName: string } }[];
  feeAccounts: { id: string; studentId: string; academicYear: number; semester: number | null; totalAmount: number; dueAmount: number; template?: { name: string }; templateName?: string }[];
}

const fmt = (n: number) => `₹${(n ?? 0).toLocaleString('en-IN')}`;

function ConcessionFormModal({ initial, onClose, onSaved }: { initial?: Concession; onClose: () => void; onSaved: (c: Concession, isEdit: boolean) => void }) {
  const isEdit = !!initial;
  const [name, setName] = useState(initial?.name ?? '');
  const [type, setType] = useState<'PERCENTAGE' | 'FIXED'>(initial?.type ?? 'PERCENTAGE');
  const [value, setValue] = useState(initial?.value?.toString() ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    setError('');
    if (!name.trim() || !value || parseFloat(value) <= 0) return setError('Name and a positive value are required.');
    if (type === 'PERCENTAGE' && parseFloat(value) > 100) return setError('Percentage must be ≤ 100.');

    setLoading(true);
    try {
      const payload = { name: name.trim(), type, value: parseFloat(value) };
      const res = isEdit
        ? await clientApi.patch<any>(`/admin/finance/concessions/${initial!.id}`, payload)
        : await clientApi.post<any>('/admin/finance/concessions', payload);

      if (res.success && res.data) onSaved(res.data, isEdit);
      else setError((res as any).error || 'Failed to save.');
    } catch { setError('An error occurred.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-surface rounded-xl border border-border w-full max-w-md shadow-xl p-6" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-base font-bold text-foreground">{isEdit ? 'Edit Concession' : 'New Concession'}</h2>
          <button onClick={onClose}><X className="w-4 h-4 text-muted" /></button>
        </div>
        {error && <p className="text-sm text-error bg-error/10 px-3 py-2 rounded-lg mb-4">{error}</p>}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Name <span className="text-error">*</span></label>
            <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Merit Scholarship, EBC, Staff Ward"
              className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Type</label>
              <select value={type} onChange={e => setType(e.target.value as any)}
                className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed Amount (₹)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Value <span className="text-error">*</span></label>
              <input type="number" min={0} step={0.01} value={value} onChange={e => setValue(e.target.value)}
                placeholder={type === 'PERCENTAGE' ? '0-100' : 'Amount'}
                className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
            </div>
          </div>
          <div className="flex gap-2 pt-2">
            <button onClick={onClose} className="flex-1 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
            <button onClick={handleSave} disabled={loading}
              className="flex-1 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors flex items-center justify-center gap-2">
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {loading ? 'Saving...' : isEdit ? 'Update' : 'Create'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AssignConcessionModal({ concessions, students, feeAccounts, onClose }: { concessions: Concession[]; students: Props['students']; feeAccounts: Props['feeAccounts']; onClose: () => void; }) {
  const [studentId, setStudentId] = useState('');
  const [accountId, setAccountId] = useState('');
  const [concessionId, setConcessionId] = useState('');
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const studentAccounts = feeAccounts.filter(a => a.studentId === studentId);
  const selectedAccount = feeAccounts.find(a => a.id === accountId);
  const selectedConcession = concessions.find(c => c.id === concessionId);

  const previewAmount = selectedConcession && selectedAccount
    ? selectedConcession.type === 'PERCENTAGE'
      ? Math.round((selectedAccount.totalAmount * selectedConcession.value) / 100 * 100) / 100
      : selectedConcession.value
    : 0;

  const handleAssign = async () => {
    setError(''); setSuccess('');
    if (!studentId || !accountId || !concessionId) return setError('All fields are required.');
    setLoading(true);
    try {
      const res = await clientApi.post<any>('/admin/finance/concessions/assign', { studentId, accountId, concessionId, remarks: remarks || undefined });
      if (res.success) {
        setSuccess(`Concession of ${fmt(previewAmount)} applied successfully!`);
        setStudentId(''); setAccountId(''); setConcessionId(''); setRemarks('');
      } else setError((res as any).error || 'Failed to assign.');
    } catch { setError('An error occurred.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-surface rounded-xl border border-border w-full max-w-lg shadow-xl p-6" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-base font-bold text-foreground">Apply Concession to Student</h2>
          <button onClick={onClose}><X className="w-4 h-4 text-muted" /></button>
        </div>
        {error && <p className="text-sm text-error bg-error/10 px-3 py-2 rounded-lg mb-4">{error}</p>}
        {success && <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded-lg mb-4">{success}</p>}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Student</label>
            <select value={studentId} onChange={e => { setStudentId(e.target.value); setAccountId(''); }}
              className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
              <option value="">Select student</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.profile.fullName} ({s.rollNumber})</option>)}
            </select>
          </div>
          {studentId && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Fee Account</label>
              <select value={accountId} onChange={e => setAccountId(e.target.value)}
                className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                <option value="">Select semester account</option>
                {studentAccounts.map((a, i) => (
                  <option key={a.id || `${a.studentId}-${i}`} value={a.id || i}>{a.template?.name || (a as any).templateName || 'Account'} • Due: {fmt(a.dueAmount)}</option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Concession Type</label>
            <select value={concessionId} onChange={e => setConcessionId(e.target.value)}
              className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
              <option value="">Select concession</option>
              {concessions.filter(c => c.isActive).map(c => (
                <option key={c.id} value={c.id}>{c.name} ({c.type === 'PERCENTAGE' ? `${c.value}%` : fmt(c.value)})</option>
              ))}
            </select>
          </div>
          {previewAmount > 0 && (
            <div className="px-4 py-3 bg-blue-50 border border-blue-200 rounded-lg">
              <p className="text-sm text-blue-700">Applies <strong>{fmt(previewAmount)}</strong> concession — new due: <strong>{fmt(Math.max(0, (selectedAccount?.dueAmount ?? 0) - previewAmount))}</strong></p>
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Remarks (optional)</label>
            <input value={remarks} onChange={e => setRemarks(e.target.value)} placeholder="e.g. Merit rank 1"
              className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
          </div>
          <div className="flex gap-2 pt-2">
            <button onClick={onClose} className="flex-1 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
            <button onClick={handleAssign} disabled={loading}
              className="flex-1 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors flex items-center justify-center gap-2">
              {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {loading ? 'Applying...' : 'Apply Concession'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ConcessionsManager({ initialConcessions, students, feeAccounts }: Props) {
  const [concessions, setConcessions] = useState<Concession[]>(initialConcessions);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Concession | undefined>();
  const [showAssign, setShowAssign] = useState(false);

  const handleSaved = (c: Concession, isEdit: boolean) => {
    if (isEdit) setConcessions(p => p.map(x => x.id === c.id ? c : x));
    else setConcessions(p => [c, ...p]);
    setShowForm(false);
    setEditing(undefined);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Deactivate "${name}"? It won't be assignable to new students.`)) return;
    const res = await clientApi.patch<any>(`/admin/finance/concessions/${id}`, { isActive: false });
    if (res.success) setConcessions(p => p.map(c => c.id === id ? { ...c, isActive: false } : c));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Concessions & Scholarships</h2>
          <p className="text-sm text-muted">Define and apply fee concessions to individual students.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowAssign(true)} className="px-3 py-2 text-sm font-medium text-primary-600 border border-primary-200 rounded-lg hover:bg-primary-50 transition-colors flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5" /> Apply
          </button>
          <button onClick={() => { setEditing(undefined); setShowForm(true); }} className="px-3 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {concessions.length === 0 ? (
          <div className="col-span-full py-12 text-center text-muted text-sm border border-dashed border-border rounded-xl">No concessions yet. Create one to get started.</div>
        ) : concessions.map(c => (
          <div key={c.id} className={`bg-surface border rounded-xl p-4 ${c.isActive ? 'border-border' : 'border-border opacity-50'}`}>
            <div className="flex items-start justify-between mb-3">
              <div className="w-9 h-9 bg-blue-100 rounded-lg flex items-center justify-center">
                <PercentIcon className="w-4 h-4 text-blue-600" />
              </div>
              <div className="flex gap-1">
                <button onClick={() => { setEditing(c); setShowForm(true); }} className="p-1.5 text-muted hover:text-foreground hover:bg-surface-2 rounded-md transition-colors">
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => handleDelete(c.id, c.name)} className="p-1.5 text-muted hover:text-error hover:bg-error/10 rounded-md transition-colors">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <p className="text-sm font-semibold text-foreground">{c.name}</p>
            <p className="text-lg font-bold text-primary-600 mt-0.5">
              {c.type === 'PERCENTAGE' ? `${c.value}%` : fmt(c.value)}
            </p>
            <div className="flex items-center justify-between mt-2">
              <span className="text-xs text-muted">{c.type === 'PERCENTAGE' ? 'Percentage off' : 'Flat discount'}</span>
              {!c.isActive && <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded">Inactive</span>}
              {c._count && <span className="text-xs text-muted">{c._count.assignments} assigned</span>}
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <ConcessionFormModal
          initial={editing}
          onClose={() => { setShowForm(false); setEditing(undefined); }}
          onSaved={handleSaved}
        />
      )}
      {showAssign && (
        <AssignConcessionModal
          concessions={concessions}
          students={students}
          feeAccounts={feeAccounts}
          onClose={() => setShowAssign(false)}
        />
      )}
    </div>
  );
}
