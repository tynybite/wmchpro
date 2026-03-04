'use client';

import { useState } from 'react';
import { clientApi } from '@/lib/api-client';
import { TrendingUp, Users, AlertTriangle, BarChart3, Loader2, Send } from 'lucide-react';

interface Summary {
  totalAssigned: number;
  totalCollected: number;
  totalDue: number;
  totalConcessions: number;
  accountCount: number;
  settledCount: number;
  defaulterCount: number;
}

interface BatchRow { batchId: string; batchName: string; count: number; totalAssigned: number; totalDue: number; totalConcession: number; defaulters: number }
interface HeadRow { headId: string; headName: string; category: string; totalBilled: number }
interface Defaulter {
  id: string;
  dueAmount: number;
  totalAmount: number;
  student: { id: string; rollNumber: string; profile: { fullName: string }; batch: { name: string } | null };
  template: { name: string };
  installments: { dueDate: string; name: string }[];
}

interface Props {
  initialSummary: Summary;
  initialBatchWise: BatchRow[];
  initialHeadWise: HeadRow[];
  initialDefaulters: Defaulter[];
}

const fmt = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;

function StatCard({ label, value, sub, color }: { label: string; value: string; sub?: string; color: string }) {
  return (
    <div className="bg-surface border border-border rounded-xl p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={`text-2xl font-bold mt-0.5 ${color}`}>{value}</p>
      {sub && <p className="text-xs text-muted mt-0.5">{sub}</p>}
    </div>
  );
}

export function FinanceReportsManager({ initialSummary, initialBatchWise, initialHeadWise, initialDefaulters }: Props) {
  const [tab, setTab] = useState<'batch' | 'head' | 'defaulters'>('batch');
  const s = initialSummary;
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [sentMsg, setSentMsg] = useState('');

  const toggleSelect = (id: string) => {
    setSelected(p => {
      const n = new Set(p);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  };
  const toggleAll = () => {
    if (selected.size === initialDefaulters.length) setSelected(new Set());
    else setSelected(new Set(initialDefaulters.map(d => d.id)));
  };

  const sendReminders = async () => {
    if (selected.size === 0) return;
    setSending(true); setSentMsg('');
    try {
      const res = await clientApi.post<any>('/admin/finance/reports/reminders', { accountIds: Array.from(selected) });
      if (res.success) {
        setSentMsg(`✓ Sent ${res.data?.sent ?? 0} reminders, ${res.data?.failed ?? 0} failed.`);
        setSelected(new Set());
      }
    } catch { setSentMsg('Failed to send reminders.'); }
    finally { setSending(false); }
  };

  return (
    <div className="space-y-6">
      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="Total Billed" value={fmt(s.totalAssigned)} sub={`${s.accountCount} accounts`} color="text-foreground" />
        <StatCard label="Collected" value={fmt(s.totalCollected)} color="text-emerald-600" />
        <StatCard label="Outstanding" value={fmt(s.totalDue)} color={s.totalDue > 0 ? 'text-red-600' : 'text-foreground'} />
        <StatCard label="Defaulters" value={String(s.defaulterCount)} sub={`${s.settledCount} fully settled`} color={s.defaulterCount > 0 ? 'text-amber-600' : 'text-emerald-600'} />
      </div>
      {s.totalConcessions > 0 && (
        <div className="px-4 py-2.5 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
          🎓 Total concessions granted: <strong>{fmt(s.totalConcessions)}</strong>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-surface-2 rounded-lg p-1 w-fit">
        {([['batch', 'Batch-wise'], ['head', 'Component-wise'], ['defaulters', 'Defaulters']] as const).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key as any)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${tab === key ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'}`}>
            {label}
          </button>
        ))}
      </div>

      {/* Batch-wise */}
      {tab === 'batch' && (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-surface-2">
                {['Batch', 'Students', 'Total Billed', 'Outstanding', 'Concessions', 'Defaulters'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {initialBatchWise.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-muted text-sm">No data yet.</td></tr>
              ) : initialBatchWise.map(b => (
                <tr key={b.batchId} className="hover:bg-surface-2/50 transition-colors">
                  <td className="px-4 py-3 font-medium text-sm text-foreground">{b.batchName}</td>
                  <td className="px-4 py-3 text-sm text-muted">{b.count}</td>
                  <td className="px-4 py-3 text-sm font-medium text-foreground">{fmt(b.totalAssigned)}</td>
                  <td className="px-4 py-3 text-sm font-semibold text-red-600">{fmt(b.totalDue)}</td>
                  <td className="px-4 py-3 text-sm text-blue-600">{fmt(b.totalConcession)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-sm font-semibold ${b.defaulters > 0 ? 'text-amber-600' : 'text-emerald-600'}`}>{b.defaulters}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Head-wise */}
      {tab === 'head' && (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-border bg-surface-2">
                {['Fee Component', 'Category', 'Total Billed'].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {initialHeadWise.length === 0 ? (
                <tr><td colSpan={3} className="px-4 py-10 text-center text-muted text-sm">No data yet.</td></tr>
              ) : initialHeadWise.map(h => (
                <tr key={h.headId} className="hover:bg-surface-2/50 transition-colors">
                  <td className="px-4 py-3 font-medium text-sm text-foreground">{h.headName}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs bg-surface-2 text-muted px-2 py-0.5 rounded">{h.category}</span>
                  </td>
                  <td className="px-4 py-3 text-sm font-semibold text-foreground">{fmt(h.totalBilled)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Defaulters */}
      {tab === 'defaulters' && (
        <div className="space-y-3">
          {sentMsg && (
            <p className={`text-sm px-3 py-2 rounded-lg ${sentMsg.startsWith('✓') ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700'}`}>{sentMsg}</p>
          )}
          {initialDefaulters.length > 0 && (
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-sm text-muted cursor-pointer">
                <input type="checkbox" checked={selected.size === initialDefaulters.length} onChange={toggleAll} className="rounded" />
                Select all {initialDefaulters.length} defaulters
              </label>
              {selected.size > 0 && (
                <button onClick={sendReminders} disabled={sending}
                  className="px-3 py-1.5 bg-amber-500 text-white text-xs font-medium rounded-lg hover:bg-amber-600 disabled:opacity-50 transition-colors flex items-center gap-1.5">
                  {sending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                  Send Reminder ({selected.size})
                </button>
              )}
            </div>
          )}
          <div className="bg-surface border border-border rounded-xl overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th className="px-4 py-3 w-8"></th>
                  {['Student', 'Batch', 'Fee Account', 'Total', 'Outstanding', 'Next Due'].map(h => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {initialDefaulters.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-10 text-center text-emerald-600 text-sm font-medium">🎉 No defaulters! All students are up to date.</td></tr>
                ) : initialDefaulters.map(d => {
                  const nextInst = d.installments[0];
                  const isOverdue = nextInst && new Date(nextInst.dueDate) < new Date();
                  return (
                    <tr key={d.id} className={`hover:bg-surface-2/50 transition-colors ${selected.has(d.id) ? 'bg-amber-50' : ''}`}>
                      <td className="pl-4">
                        <input type="checkbox" checked={selected.has(d.id)} onChange={() => toggleSelect(d.id)} className="rounded" />
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-sm font-medium text-foreground">{d.student.profile.fullName}</p>
                        <p className="text-xs text-muted">{d.student.rollNumber}</p>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted">{d.student.batch?.name ?? '—'}</td>
                      <td className="px-4 py-3 text-sm text-muted">{d.template.name}</td>
                      <td className="px-4 py-3 text-sm text-foreground">{fmt(d.totalAmount)}</td>
                      <td className="px-4 py-3 text-sm font-semibold text-red-600">{fmt(d.dueAmount)}</td>
                      <td className="px-4 py-3 text-sm">
                        {nextInst
                          ? <span className={isOverdue ? 'text-red-600 font-medium' : 'text-muted'}>
                              {new Date(nextInst.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                              {isOverdue ? ' ⚠' : ''}
                            </span>
                          : <span className="text-muted">—</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
