'use client';

import { useState } from 'react';
import { clientApi } from '@/lib/api-client';
import { Plus, Edit2, Trash2, X, Loader2 } from 'lucide-react';

interface FeeHead {
  id: string;
  name: string;
  category: string;
  isRefundable: boolean;
  isActive: boolean;
}

interface Props {
  initialHeads: FeeHead[];
}

const CATEGORY_OPTIONS = ['ACADEMIC', 'HOSTEL', 'EXAM', 'TRANSPORT', 'OTHER'];

const CATEGORY_STYLES: Record<string, string> = {
  ACADEMIC:  'bg-blue-50 text-blue-700',
  HOSTEL:    'bg-purple-50 text-purple-700',
  EXAM:      'bg-amber-50 text-amber-700',
  TRANSPORT: 'bg-teal-50 text-teal-700',
  OTHER:     'bg-surface-2 text-muted',
};

export function FeeHeadsTab({ initialHeads }: Props) {
  const [heads, setHeads] = useState<FeeHead[]>(initialHeads);
  const [isOpen, setIsOpen] = useState(false);
  const [editing, setEditing] = useState<FeeHead | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState('ACADEMIC');
  const [formRefundable, setFormRefundable] = useState(false);
  const [formActive, setFormActive] = useState(true);

  const openAdd = () => {
    setEditing(null);
    setFormName(''); setFormCategory('ACADEMIC');
    setFormRefundable(false); setFormActive(true);
    setError(''); setIsOpen(true);
  };

  const openEdit = (h: FeeHead) => {
    setEditing(h);
    setFormName(h.name); setFormCategory(h.category);
    setFormRefundable(h.isRefundable); setFormActive(h.isActive);
    setError(''); setIsOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return setError('Name is required');
    setLoading(true); setError('');
    try {
      if (editing) {
        const res = await clientApi.patch<any>(`/admin/finance/fee-heads/${editing.id}`, {
          name: formName, category: formCategory, isRefundable: formRefundable, isActive: formActive,
        });
        if (res.success && res.data) {
          setHeads(p => p.map(h => h.id === editing.id ? res.data! : h));
          setIsOpen(false);
        } else setError((res as any).error || 'Failed');
      } else {
        const res = await clientApi.post<any>('/admin/finance/fee-heads', {
          name: formName, category: formCategory, isRefundable: formRefundable, isActive: formActive,
        });
        if (res.success && res.data) {
          setHeads(p => [res.data!, ...p]);
          setIsOpen(false);
        } else setError((res as any).error || 'Failed');
      }
    } catch { setError('An error occurred'); }
    finally { setLoading(false); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this fee component? This may fail if used in active packages.')) return;
    const res = await clientApi.delete(`/admin/finance/fee-heads/${id}`);
    if (res.success) setHeads(p => p.filter(h => h.id !== id));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Fee Components</h2>
          <p className="text-sm text-muted">Line-item charges that make up fee packages (e.g. Tuition, Lab Fee).</p>
        </div>
        <button onClick={openAdd} className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors">
          <Plus className="w-4 h-4" /> Add Fee Component
        </button>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Name</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Category</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Refundable</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Status</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {heads.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-muted text-sm">No fee components yet. Add one to get started.</td></tr>
            ) : heads.map(h => (
              <tr key={h.id} className="hover:bg-surface-2/50 transition-colors">
                <td className="px-4 py-3 font-medium text-foreground text-sm">{h.name}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${CATEGORY_STYLES[h.category] || 'bg-surface-2 text-muted'}`}>
                    {h.category}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  {h.isRefundable
                    ? <span className="text-xs font-medium text-emerald-600">Yes</span>
                    : <span className="text-xs text-muted">No</span>}
                </td>
                <td className="px-4 py-3 text-center">
                  {h.isActive
                    ? <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700">Active</span>
                    : <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-surface-2 text-muted">Inactive</span>}
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-1">
                    <button onClick={() => openEdit(h)} className="p-1.5 rounded-md hover:bg-surface-2 text-muted hover:text-foreground transition-colors"><Edit2 className="w-4 h-4" /></button>
                    <button onClick={() => handleDelete(h.id)} className="p-1.5 rounded-md hover:bg-error/10 text-muted hover:text-error transition-colors"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Modal */}
      {isOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setIsOpen(false)}>
          <div className="bg-surface rounded-xl border border-border p-6 w-full max-w-md shadow-xl" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-foreground">{editing ? 'Edit Fee Component' : 'Add Fee Component'}</h2>
              <button onClick={() => setIsOpen(false)} className="p-1 hover:bg-surface-2 rounded-md text-muted"><X className="w-4 h-4" /></button>
            </div>
            {error && <p className="mb-3 text-sm text-error bg-error/10 px-3 py-2 rounded-md">{error}</p>}
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Name <span className="text-error">*</span></label>
                <input value={formName} onChange={e => setFormName(e.target.value)} placeholder="e.g. Tuition Fee" required
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">Category</label>
                <select value={formCategory} onChange={e => setFormCategory(e.target.value)}
                  className="w-full px-3 py-2 bg-surface-2 border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500">
                  {CATEGORY_OPTIONS.map(c => <option key={c} value={c}>{c.charAt(0) + c.slice(1).toLowerCase()}</option>)}
                </select>
              </div>
              <label className="flex items-center gap-3 p-3 bg-surface-2 rounded-lg cursor-pointer">
                <input type="checkbox" checked={formRefundable} onChange={e => setFormRefundable(e.target.checked)} className="w-4 h-4 rounded" />
                <div>
                  <span className="text-sm font-medium text-foreground">Refundable</span>
                  <p className="text-xs text-muted">Eligible for refund upon withdrawal</p>
                </div>
              </label>
              <label className="flex items-center gap-3 p-3 bg-surface-2 rounded-lg cursor-pointer">
                <input type="checkbox" checked={formActive} onChange={e => setFormActive(e.target.checked)} className="w-4 h-4 rounded" />
                <div>
                  <span className="text-sm font-medium text-foreground">Active</span>
                  <p className="text-xs text-muted">Can be used in new packages</p>
                </div>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsOpen(false)} className="px-4 py-2 text-sm text-muted hover:text-foreground transition-colors">Cancel</button>
                <button type="submit" disabled={loading} className="px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors flex items-center gap-2">
                  {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {loading ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
