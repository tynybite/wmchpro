'use client';

import { useState } from 'react';
import { clientApi } from '@/lib/api-client';
import { Plus, Edit2, Trash2, ChevronDown, ChevronRight } from 'lucide-react';
import { TemplateBuilderModal } from './TemplateBuilderModal';

interface Template {
  id: string;
  name: string;
  academicYear: number;
  totalAmount: number;
  installmentCount?: number;
  semesterCount?: number;
  semesterTotals?: Record<number, number>;
  program?: { name: string; shortName: string };
  items?: any[];
}

interface Props {
  initialTemplates: Template[];
  programs: any[];
  feeHeads: any[];
}

const fmt = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function FeeTemplatesTab({ initialTemplates, programs, feeHeads }: Props) {
  const [templates, setTemplates] = useState<Template[]>(initialTemplates);
  const [isBuilderOpen, setIsBuilderOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [loadingId, setLoadingId] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const openAdd = () => { setEditingTemplate(null); setIsBuilderOpen(true); };

  const openEdit = async (id: string) => {
    setLoadingId(id);
    const res = await clientApi.get<any>(`/admin/finance/fee-templates/${id}`);
    setLoadingId('');
    if (res.success && res.data) { setEditingTemplate(res.data); setIsBuilderOpen(true); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this package? This cannot be undone.')) return;
    const res = await clientApi.delete(`/admin/finance/fee-templates/${id}`);
    if (res.success) setTemplates(p => p.filter(t => t.id !== id));
  };

  const handleSaved = (saved: Template, isEdit: boolean) => {
    if (isEdit) setTemplates(p => p.map(t => t.id === saved.id ? saved : t));
    else setTemplates(p => [saved, ...p]);
    setIsBuilderOpen(false);
  };

  const toggleExpand = (id: string) => {
    setExpandedId(prev => prev === id ? null : id);
  };

  // Group items by semester for a given template
  const getSemesterBreakdown = (t: Template) => {
    if (!t.items || t.items.length === 0) return [];
    const map = new Map<number, { total: number; heads: { name: string; amount: number }[] }>();
    for (const item of t.items) {
      const sem = item.semester;
      if (!map.has(sem)) map.set(sem, { total: 0, heads: [] });
      const entry = map.get(sem)!;
      entry.total += item.amount;
      entry.heads.push({ name: item.feeHead?.name || 'Unknown', amount: item.amount });
    }
    return Array.from(map.entries()).sort(([a], [b]) => a - b);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-base font-semibold text-foreground">Fee Packages</h2>
          <p className="text-sm text-muted">Course-wide fee structures with per-semester breakdown. Click a row to expand.</p>
        </div>
        <button onClick={openAdd} className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors">
          <Plus className="w-4 h-4" /> Build Package
        </button>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              <th className="px-3 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider w-8"></th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Package Name</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Program</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Year</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Semesters</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Per Semester</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Course Total</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {templates.length === 0 ? (
              <tr><td colSpan={8} className="px-4 py-12 text-center text-muted text-sm">No fee packages yet. Build your first package.</td></tr>
            ) : templates.map(t => {
              const semCount = t.semesterCount || (t.items ? new Set(t.items.map((i: any) => i.semester)).size : 0);
              const perSem = semCount > 0 ? t.totalAmount / semCount : t.totalAmount;
              const isExpanded = expandedId === t.id;
              const breakdown = isExpanded ? getSemesterBreakdown(t) : [];

              return (
                <tr key={t.id}>
                  <td colSpan={8} className="p-0">
                    {/* Main row */}
                    <div
                      className="flex items-center cursor-pointer hover:bg-surface-2/50 transition-colors"
                      onClick={() => toggleExpand(t.id)}
                    >
                      <div className="px-3 py-3 w-8 flex-shrink-0">
                        {isExpanded
                          ? <ChevronDown className="w-4 h-4 text-muted" />
                          : <ChevronRight className="w-4 h-4 text-muted" />
                        }
                      </div>
                      <div className="px-4 py-3 flex-1 font-medium text-foreground text-sm">{t.name}</div>
                      <div className="px-4 py-3 w-28">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary-50 text-primary-700">
                          {t.program?.shortName || '—'}
                        </span>
                      </div>
                      <div className="px-4 py-3 w-20 text-center text-sm text-muted">{t.academicYear}</div>
                      <div className="px-4 py-3 w-24 text-center text-sm text-foreground">{semCount}</div>
                      <div className="px-4 py-3 w-32 text-right text-sm text-muted">{fmt(Math.round(perSem))}</div>
                      <div className="px-4 py-3 w-32 text-right text-sm font-semibold text-foreground">{fmt(t.totalAmount)}</div>
                      <div className="px-4 py-3 w-24 text-right" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEdit(t.id)}
                            disabled={loadingId === t.id}
                            className="p-1.5 rounded-md hover:bg-surface-2 text-muted hover:text-foreground transition-colors disabled:opacity-50"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleDelete(t.id)} className="p-1.5 rounded-md hover:bg-error/10 text-muted hover:text-error transition-colors">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expanded semester breakdown */}
                    {isExpanded && (
                      <div className="px-6 pb-4 pt-1 bg-surface-2/30 border-t border-border/50">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                          {breakdown.map(([sem, data]) => (
                            <div key={sem} className="bg-surface border border-border rounded-lg p-3">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-xs font-semibold text-muted uppercase tracking-wider">Semester {sem}</span>
                                <span className="text-sm font-bold text-foreground">{fmt(data.total)}</span>
                              </div>
                              <div className="space-y-1">
                                {data.heads.map((h, i) => (
                                  <div key={i} className="flex items-center justify-between text-xs">
                                    <span className="text-muted">{h.name}</span>
                                    <span className="text-foreground font-medium">{fmt(h.amount)}</span>
                                  </div>
                                ))}
                              </div>
                              {t.installmentCount && (
                                <div className="mt-2 pt-2 border-t border-border/50 flex items-center justify-between text-xs">
                                  <span className="text-muted">{t.installmentCount} installments</span>
                                  <span className="text-primary-600 font-medium">{fmt(Math.round(data.total / t.installmentCount))}/mo</span>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <TemplateBuilderModal
        isOpen={isBuilderOpen}
        onClose={() => setIsBuilderOpen(false)}
        programs={programs}
        feeHeads={feeHeads.filter(h => h.isActive || (editingTemplate?.items?.some((i: any) => i.feeHeadId === h.id)))}
        initialData={editingTemplate}
        onSaved={handleSaved}
      />
    </div>
  );
}
