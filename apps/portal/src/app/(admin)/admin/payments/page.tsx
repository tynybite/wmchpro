"use client";

import { useState, useEffect, useCallback } from 'react';
import { Button } from '@wmchpro/ui';
import { clientApi } from '@/lib/api-client';
import {
  IndianRupee,
  Download,
  Search,
  X,
  CheckCircle2,
  Clock,
  XCircle,
  ChevronRight,
  ArrowLeft,
  FileText,
  User,
  CreditCard,
  Calendar,
  Filter,
} from 'lucide-react';
import { ModuleHelpClient } from '../_components/ModuleHelpClient';

type PaymentStatus = 'ALL' | 'SUCCESS' | 'PENDING' | 'FAILED';

const STATUS_CONFIG: Record<string, { label: string; color: string; bgColor: string; icon: any }> = {
  SUCCESS: { label: 'Success', color: 'text-emerald-700', bgColor: 'bg-emerald-50 border-emerald-200', icon: CheckCircle2 },
  PENDING: { label: 'Pending', color: 'text-amber-700', bgColor: 'bg-amber-50 border-amber-200', icon: Clock },
  FAILED: { label: 'Failed', color: 'text-red-700', bgColor: 'bg-red-50 border-red-200', icon: XCircle },
};

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
}

function StatusBadge({ status }: { status: string }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.PENDING;
  const Icon = config.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${config.bgColor} ${config.color}`}>
      <Icon className="w-3 h-3" />
      {config.label}
    </span>
  );
}

// ────────────────────────────────────────────────────
// Payment Detail Panel
// ────────────────────────────────────────────────────

function PaymentDetail({ paymentId, onClose }: { paymentId: string; onClose: () => void }) {
  const [payment, setPayment] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    clientApi.get(`/admin/payments/${paymentId}`).then((res: any) => {
      if (res.success) setPayment(res.data);
      setLoading(false);
    });
  }, [paymentId]);

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
        <div className="ml-auto w-full max-w-lg bg-surface border-l border-border shadow-2xl p-8 overflow-y-auto relative animate-in slide-in-from-right">
          <div className="flex flex-col items-center justify-center h-64 text-muted">
            <div className="w-8 h-8 border-2 border-primary-400 border-t-transparent rounded-full animate-spin" />
            <p className="mt-4 text-sm">Loading payment details...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!payment) {
    return (
      <div className="fixed inset-0 z-50 flex">
        <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
        <div className="ml-auto w-full max-w-lg bg-surface border-l border-border shadow-2xl p-8 relative">
          <p className="text-muted text-center mt-20">Payment not found.</p>
        </div>
      </div>
    );
  }

  const name = payment.student?.profile?.fullName || payment.application?.applicantName || '—';

  return (
    <div className="fixed inset-0 z-50 flex">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="ml-auto w-full max-w-lg bg-surface border-l border-border shadow-2xl overflow-y-auto relative animate-in slide-in-from-right">

        {/* Header */}
        <div className="sticky top-0 bg-surface/95 backdrop-blur-md border-b border-border px-6 py-4 z-10">
          <div className="flex items-center justify-between">
            <button onClick={onClose} className="flex items-center gap-2 text-muted hover:text-foreground transition-colors text-sm font-medium cursor-pointer">
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            <StatusBadge status={payment.status} />
          </div>
        </div>

        <div className="p-6 space-y-6">
          {/* Amount Hero */}
          <div className="text-center py-4">
            <p className="text-muted text-sm mb-1">Amount</p>
            <p className="text-4xl font-display font-bold text-foreground tracking-tight">{formatCurrency(payment.amount)}</p>
            <p className="text-muted text-xs mt-2">
              {new Date(payment.createdAt).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>

          {/* Payer Info */}
          <div className="bg-surface-2/50 rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-2">
              <User className="w-3.5 h-3.5" /> Payer
            </h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted">Name</span>
                <span className="font-medium text-foreground">{name}</span>
              </div>
              {payment.application?.applicantEmail && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Email</span>
                  <span className="font-medium text-foreground">{payment.application.applicantEmail}</span>
                </div>
              )}
              {payment.student?.batch?.program && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Program</span>
                  <span className="font-medium text-foreground">{payment.student.batch.program.shortName}</span>
                </div>
              )}
              {payment.student?.batch && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Batch</span>
                  <span className="font-medium text-foreground">{payment.student.batch.name}</span>
                </div>
              )}
            </div>
          </div>

          {/* Payment Info */}
          <div className="bg-surface-2/50 rounded-xl border border-border p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-2">
              <CreditCard className="w-3.5 h-3.5" /> Payment Details
            </h3>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted">Method</span>
                <span className="font-medium text-foreground capitalize">{payment.paymentMethod || '—'}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted">Razorpay Order</span>
                <span className="font-mono text-xs text-foreground bg-surface-2 px-2 py-0.5 rounded">{payment.razorpayOrderId}</span>
              </div>
              {payment.razorpayPaymentId && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Razorpay Payment</span>
                  <span className="font-mono text-xs text-foreground bg-surface-2 px-2 py-0.5 rounded">{payment.razorpayPaymentId}</span>
                </div>
              )}
            </div>
          </div>

          {/* Fee Ledger */}
          {payment.ledger && (
            <div className="bg-surface-2/50 rounded-xl border border-border p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-2">
                <FileText className="w-3.5 h-3.5" /> Fee Ledger
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Amount Due</span>
                  <span className="font-medium text-foreground">{formatCurrency(payment.ledger.amountDue)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Amount Paid</span>
                  <span className="font-medium text-emerald-600">{formatCurrency(payment.ledger.amountPaid)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Due Date</span>
                  <span className="font-medium text-foreground">{new Date(payment.ledger.dueDate).toLocaleDateString()}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Fee Status</span>
                  <span className="font-medium text-foreground capitalize">{payment.ledger.status.toLowerCase()}</span>
                </div>
              </div>
            </div>
          )}

          {/* Application Info */}
          {payment.application && (
            <div className="bg-surface-2/50 rounded-xl border border-border p-4 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted flex items-center gap-2">
                <FileText className="w-3.5 h-3.5" /> Linked Application
              </h3>
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Applicant</span>
                  <span className="font-medium text-foreground">{payment.application.applicantName}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Status</span>
                  <span className="font-medium text-foreground capitalize">{payment.application.status?.toLowerCase()}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ────────────────────────────────────────────────────
// Payments List Page
// ────────────────────────────────────────────────────

export default function PaymentsPage() {
  const [payments, setPayments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [activeTab, setActiveTab] = useState<PaymentStatus>('ALL');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string | null>(null);

  const fetchPayments = useCallback(async (targetPage: number) => {
    setLoading(true);
    const params = new URLSearchParams();
    params.set('page', targetPage.toString());
    params.set('limit', '50');
    if (activeTab !== 'ALL') params.set('status', activeTab);
    if (search) params.set('search', search);
    if (fromDate) params.set('from', fromDate);
    if (toDate) params.set('to', toDate);

    const res = await clientApi.getPaginated<any>(`/admin/payments?${params.toString()}`);
    if (res.success && res.data) {
      setPayments(res.data);
      setPage(targetPage);
      setTotal(res.pagination?.total || 0);
    }
    setLoading(false);
  }, [activeTab, search, fromDate, toDate]);

  useEffect(() => {
    fetchPayments(1);
  }, [fetchPayments]);

  const handleExport = () => {
    const params = new URLSearchParams();
    if (activeTab !== 'ALL') params.set('status', activeTab);
    if (fromDate) params.set('from', fromDate);
    if (toDate) params.set('to', toDate);
    window.open(`/api/v1/admin/payments/export?${params.toString()}`, '_blank');
  };

  const totalPages = Math.ceil(total / 50);

  // Summary stats from loaded data
  const totalAmount = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const successCount = payments.filter((p) => p.status === 'SUCCESS').length;
  const pendingCount = payments.filter((p) => p.status === 'PENDING').length;
  const failedCount = payments.filter((p) => p.status === 'FAILED').length;

  const tabs: { key: PaymentStatus; label: string; count?: number }[] = [
    { key: 'ALL', label: 'All', count: total },
    { key: 'SUCCESS', label: 'Success', count: successCount },
    { key: 'PENDING', label: 'Pending', count: pendingCount },
    { key: 'FAILED', label: 'Failed', count: failedCount },
  ];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">Payments</h1>
          <p className="text-muted text-sm">View payment history, filter by status, and export records.</p>
        </div>
        <div className="flex items-center gap-3">
          <ModuleHelpClient moduleId="payments" />
          <Button onClick={handleExport} variant="outline" className="gap-2">
            <Download className="w-4 h-4" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex items-center gap-1 mb-4 bg-surface-2/50 p-1 rounded-lg border border-border w-fit">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 text-sm font-medium rounded-md transition-all cursor-pointer ${
              activeTab === tab.key
                ? 'bg-surface text-foreground shadow-sm border border-border'
                : 'text-muted hover:text-foreground'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or Razorpay ID..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-md border border-border bg-surface text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500 transition-all"
          />
          {search && (
            <button onClick={() => setSearch('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-md border transition-colors cursor-pointer ${
            showFilters || fromDate || toDate
              ? 'border-primary-500 text-primary-600 bg-primary-50'
              : 'border-border text-muted hover:text-foreground hover:bg-surface-2'
          }`}
        >
          <Filter className="w-4 h-4" />
          Date Filter
        </button>
      </div>

      {/* Date Range Filter */}
      {showFilters && (
        <div className="flex items-center gap-3 mb-4 p-3 bg-surface-2/50 rounded-lg border border-border">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-muted" />
            <label className="text-xs font-medium text-muted uppercase tracking-wide">From</label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-2 py-1.5 text-sm rounded-md border border-border bg-surface text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500/30"
            />
          </div>
          <div className="flex items-center gap-2">
            <label className="text-xs font-medium text-muted uppercase tracking-wide">To</label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-2 py-1.5 text-sm rounded-md border border-border bg-surface text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500/30"
            />
          </div>
          {(fromDate || toDate) && (
            <button
              onClick={() => { setFromDate(''); setToDate(''); }}
              className="text-xs text-muted hover:text-foreground font-medium transition-colors cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {/* Table */}
      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-2/30">
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-muted">Date</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-muted">Name</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-muted">Amount</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-muted">Status</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-muted">Method</th>
                <th className="text-left py-3 px-4 text-xs font-semibold uppercase tracking-wider text-muted">Razorpay ID</th>
                <th className="py-3 px-4"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading && payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-muted">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-6 h-6 border-2 border-primary-400 border-t-transparent rounded-full animate-spin" />
                      <span className="text-sm">Loading payments...</span>
                    </div>
                  </td>
                </tr>
              ) : payments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-16 text-center text-muted">
                    <IndianRupee className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="text-sm font-medium">No payments found</p>
                    <p className="text-xs mt-1">Try adjusting your filters</p>
                  </td>
                </tr>
              ) : (
                payments.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedPaymentId(p.id)}
                    className="hover:bg-surface-2/50 transition-colors cursor-pointer group"
                  >
                    <td className="py-3 px-4 text-muted tabular-nums">{new Date(p.createdAt).toLocaleDateString()}</td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-foreground">
                        {p.student?.profile?.fullName || p.application?.applicantName || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-foreground tabular-nums">{formatCurrency(p.amount)}</td>
                    <td className="py-3 px-4"><StatusBadge status={p.status} /></td>
                    <td className="py-3 px-4 text-muted capitalize">{p.paymentMethod || '—'}</td>
                    <td className="py-3 px-4">
                      <span className="font-mono text-xs text-muted">{p.razorpayOrderId?.slice(0, 20)}</span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <ChevronRight className="w-4 h-4 text-muted group-hover:text-foreground transition-colors" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-surface-2/30">
            <span className="text-xs text-muted font-medium">
              Showing {(page - 1) * 50 + 1} to {Math.min(page * 50, total)} of {total}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => fetchPayments(page - 1)}
                disabled={page === 1}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Prev
              </button>
              <button
                onClick={() => fetchPayments(page + 1)}
                disabled={page >= totalPages}
                className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Panel */}
      {selectedPaymentId && (
        <PaymentDetail paymentId={selectedPaymentId} onClose={() => setSelectedPaymentId(null)} />
      )}
    </div>
  );
}
