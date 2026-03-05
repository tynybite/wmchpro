'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Search, ChevronRight, AlertTriangle, CheckCircle2, Clock, Download, Banknote, X } from 'lucide-react';
import { BulkPaymentModal } from '../../_components/BulkPaymentModal';

interface FeeRow {
  studentId: string;
  studentName: string;
  rollNumber: string;
  enrollmentNumber: string;
  batchName: string;
  batchId: string | null;
  templateName: string;
  totalAssigned: number;
  totalPaid: number;
  totalDue: number;
  totalConcession: number;
  accountCount: number;
  status: string;
}

interface Props {
  initialData: FeeRow[];
  batches: Array<{ id: string; name: string }>;
}

const fmt = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

const STATUS_CONFIG: Record<string, { label: string; bg: string; icon: React.ReactNode }> = {
  OVERDUE: {
    label: 'Overdue',
    bg: 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    icon: <AlertTriangle className="w-3 h-3" />,
  },
  ACTIVE: {
    label: 'Active',
    bg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400',
    icon: <Clock className="w-3 h-3" />,
  },
  SETTLED: {
    label: 'Settled',
    bg: 'bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400',
    icon: <CheckCircle2 className="w-3 h-3" />,
  },
};

export function FeeAccountsListClient({ initialData, batches }: Props) {
  const [search, setSearch] = useState('');
  const [batchFilter, setBatchFilter] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [exportOpen, setExportOpen] = useState(false);
  const [bulkPaymentOpen, setBulkPaymentOpen] = useState(false);

  const filtered = useMemo(() => {
    let rows = initialData;
    if (batchFilter) {
      rows = rows.filter(r => r.batchId === batchFilter);
    }
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter(r =>
        r.studentName.toLowerCase().includes(q) ||
        r.rollNumber.toLowerCase().includes(q) ||
        r.enrollmentNumber.toLowerCase().includes(q)
      );
    }
    return rows;
  }, [initialData, search, batchFilter]);

  const totals = useMemo(() => {
    return filtered.reduce((t, r) => ({
      assigned: t.assigned + r.totalAssigned,
      paid: t.paid + r.totalPaid,
      due: t.due + r.totalDue,
    }), { assigned: 0, paid: 0, due: 0 });
  }, [filtered]);

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filtered.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filtered.map(r => r.studentId)));
    }
  };

  const handleExport = async (type: 'accounts' | 'payments' | 'outstanding') => {
    setExportOpen(false);
    const params = new URLSearchParams();
    if (batchFilter) params.set('batchId', batchFilter);
    const url = `/api/v1/admin/finance/fee-assignments/export/${type}?${params}`;
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const blob = await res.blob();
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `fee-${type}.csv`;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch { /* ignore */ }
  };

  const selectedAccounts = filtered
    .filter(r => selectedIds.has(r.studentId))
    .map(r => ({
      studentId: r.studentId,
      studentName: r.studentName,
      rollNumber: r.rollNumber,
      totalDue: r.totalDue,
    }));

  return (
    <div className="space-y-4">
      {/* Summary Cards */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-xs text-muted font-medium">Total Assigned</p>
          <p className="text-xl font-bold text-foreground mt-0.5">{fmt(totals.assigned)}</p>
          <p className="text-xs text-muted mt-1">{filtered.length} students</p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-xs text-muted font-medium">Collected</p>
          <p className="text-xl font-bold text-emerald-600 mt-0.5">{fmt(totals.paid)}</p>
          <p className="text-xs text-muted mt-1">
            {totals.assigned > 0 ? Math.round((totals.paid / totals.assigned) * 100) : 0}% of total
          </p>
        </div>
        <div className="bg-surface border border-border rounded-xl p-4">
          <p className="text-xs text-muted font-medium">Outstanding</p>
          <p className={`text-xl font-bold mt-0.5 ${totals.due > 0 ? 'text-red-600' : 'text-foreground'}`}>{fmt(totals.due)}</p>
          <p className="text-xs text-muted mt-1">
            {filtered.filter(r => r.status === 'OVERDUE').length} overdue
          </p>
        </div>
      </div>

      {/* Filters + Export */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            placeholder="Search by name or roll number..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 bg-surface border border-border rounded-lg text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
          />
        </div>
        <select
          value={batchFilter}
          onChange={e => setBatchFilter(e.target.value)}
          className="px-3 py-2 bg-surface border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
        >
          <option value="">All Batches</option>
          {batches.map(b => (
            <option key={b.id} value={b.id}>{b.name}</option>
          ))}
        </select>

        {/* Export dropdown */}
        <div className="relative">
          <button
            onClick={() => setExportOpen(!exportOpen)}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-surface border border-border rounded-lg text-sm text-foreground hover:bg-surface-2 transition-colors"
          >
            <Download className="w-4 h-4" /> Export
          </button>
          {exportOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setExportOpen(false)} />
              <div className="absolute right-0 mt-1 z-20 w-48 bg-surface border border-border rounded-lg shadow-lg py-1">
                <button
                  onClick={() => handleExport('accounts')}
                  className="w-full px-3 py-2 text-left text-sm text-foreground hover:bg-surface-2 transition-colors"
                >
                  Export Accounts
                </button>
                <button
                  onClick={() => handleExport('payments')}
                  className="w-full px-3 py-2 text-left text-sm text-foreground hover:bg-surface-2 transition-colors"
                >
                  Export Payments
                </button>
                <button
                  onClick={() => handleExport('outstanding')}
                  className="w-full px-3 py-2 text-left text-sm text-foreground hover:bg-surface-2 transition-colors"
                >
                  Export Outstanding
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-border bg-surface-2">
              <th className="px-4 py-3 text-left w-10">
                <input
                  type="checkbox"
                  checked={filtered.length > 0 && selectedIds.size === filtered.length}
                  onChange={toggleSelectAll}
                  className="rounded border-border text-primary-500 focus:ring-primary-500/30"
                />
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Student</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Batch</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Package</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Total</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Paid</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase tracking-wider">Due</th>
              <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Status</th>
              <th className="px-4 py-3 w-8"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-12 text-center text-muted text-sm">
                  {search || batchFilter ? 'No students match your filters.' : 'No fee accounts found. Accounts are automatically created when students are approved.'}
                </td>
              </tr>
            ) : filtered.map(row => {
              const cfg = STATUS_CONFIG[row.status] || STATUS_CONFIG.ACTIVE;
              const paidPct = row.totalAssigned > 0 ? Math.round((row.totalPaid / row.totalAssigned) * 100) : 0;
              const isSelected = selectedIds.has(row.studentId);
              return (
                <tr key={row.studentId} className={`hover:bg-surface-2/50 transition-colors group ${isSelected ? 'bg-primary-50/30' : ''}`}>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={isSelected}
                      onChange={() => toggleSelect(row.studentId)}
                      className="rounded border-border text-primary-500 focus:ring-primary-500/30"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-sm text-foreground">{row.studentName}</div>
                    <div className="text-xs text-muted">{row.rollNumber}</div>
                  </td>
                  <td className="px-4 py-3 text-sm text-muted">{row.batchName}</td>
                  <td className="px-4 py-3">
                    <div className="text-sm text-foreground">{row.templateName}</div>
                    <div className="text-xs text-muted">{row.accountCount} sem</div>
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-medium text-foreground">{fmt(row.totalAssigned)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="text-sm font-medium text-emerald-600">{fmt(row.totalPaid)}</div>
                    <div className="text-xs text-muted">{paidPct}%</div>
                  </td>
                  <td className="px-4 py-3 text-right text-sm font-semibold text-red-600">
                    {row.totalDue > 0 ? fmt(row.totalDue) : <span className="text-emerald-600">&#10003;</span>}
                  </td>
                  <td className="px-4 py-3 text-center">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${cfg.bg}`}>
                      {cfg.icon} {cfg.label}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/finance/fee-accounts/${row.studentId}`}
                      className="p-1.5 rounded-md text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors opacity-0 group-hover:opacity-100"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Bulk actions toolbar */}
      {selectedIds.size > 0 && (
        <div className="sticky bottom-4 z-10">
          <div className="mx-auto max-w-2xl bg-foreground text-surface rounded-xl shadow-lg px-5 py-3 flex items-center justify-between">
            <span className="text-sm font-medium">{selectedIds.size} selected</span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setBulkPaymentOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white text-xs font-medium rounded-lg hover:bg-emerald-700 transition-colors"
              >
                <Banknote className="w-3.5 h-3.5" /> Record Payment
              </button>
              <button
                onClick={() => {
                  const params = new URLSearchParams();
                  if (batchFilter) params.set('batchId', batchFilter);
                  handleExport('accounts');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface/20 text-surface text-xs font-medium rounded-lg hover:bg-surface/30 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Export Selected
              </button>
              <button
                onClick={() => setSelectedIds(new Set())}
                className="p-1.5 text-surface/60 hover:text-surface transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Payment Modal */}
      <BulkPaymentModal
        open={bulkPaymentOpen}
        selectedAccounts={selectedAccounts}
        onClose={() => setBulkPaymentOpen(false)}
        onSuccess={() => window.location.reload()}
      />
    </div>
  );
}
