'use client';

import { useState, useEffect } from 'react';
import { clientApi } from '@/lib/api-client';
import {
  FileText, AlertCircle, CheckCircle2, Clock, ExternalLink,
  TrendingUp, IndianRupee, Award, Calendar, Download,
} from 'lucide-react';
import { generateReceiptPdf } from '@/lib/receipt-pdf';

interface Installment {
  id: string;
  name: string;
  dueDate: string;
  amount: number;
  paidAmount: number;
  status: 'PENDING' | 'PARTIAL' | 'PAID' | 'OVERDUE';
}

interface FeeAccount {
  id: string;
  academicYear: number;
  semester: number | null;
  totalAmount: number;
  concessionAmount?: number;
  dueAmount: number;
  status: 'ACTIVE' | 'SETTLED' | 'CANCELLED' | 'DRAFT';
  template: { name: string; totalAmount: number };
  installments: Installment[];
  payments: any[];
  concessions?: Array<{
    id: string;
    appliedAmount: number;
    concession: { name: string; type: string; value: number };
  }>;
}

interface SummaryData {
  totalFees: number;
  totalPaid: number;
  totalDue: number;
  totalConcessions: number;
  nextDueDate: string | null;
  nextDueAmount: number;
  overallProgress: number;
}

interface PaymentHistoryItem {
  id: string;
  amount: number;
  paymentMode: string;
  paymentMethod: string | null;
  receiptNumber: string | null;
  offlineRef: string | null;
  razorpayPaymentId: string | null;
  status: string;
  date: string;
  accountName: string;
  semester: number | null;
  installmentName: string | null;
}

interface Props {
  initialAccounts: FeeAccount[];
}

const fmt = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;
const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const statusBadge = (status: string) => {
  const map: Record<string, string> = {
    PAID: 'bg-emerald-100 text-emerald-700',
    SETTLED: 'bg-emerald-100 text-emerald-700',
    ACTIVE: 'bg-blue-100 text-blue-700',
    PARTIAL: 'bg-amber-100 text-amber-700',
    PENDING: 'bg-gray-100 text-gray-600',
    OVERDUE: 'bg-red-100 text-red-700',
    CANCELLED: 'bg-gray-100 text-gray-500',
    DRAFT: 'bg-gray-100 text-gray-500',
  };
  return <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${map[status] ?? 'bg-gray-100 text-gray-500'}`}>{status}</span>;
};

const modeLabels: Record<string, string> = {
  CASH: 'Cash', UPI: 'UPI Transfer', CHEQUE: 'Cheque',
  BANK_TRANSFER: 'Bank Transfer', razorpay: 'Online (Razorpay)',
};

export function StudentFeesManager({ initialAccounts }: Props) {
  const [accounts] = useState<FeeAccount[]>(initialAccounts);
  const [tab, setTab] = useState<'accounts' | 'history' | 'concessions'>('accounts');
  const [creatingOrder, setCreatingOrder] = useState('');
  const [expanded, setExpanded] = useState<string | null>(accounts[0]?.id ?? null);

  // Summary data
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [paymentHistory, setPaymentHistory] = useState<PaymentHistoryItem[]>([]);

  // Partial payment state
  const [partialAmounts, setPartialAmounts] = useState<Record<string, number>>({});

  useEffect(() => {
    clientApi.get<any>('/student/fees/summary').then(res => {
      if (res.success && res.data) setSummary(res.data as any);
    });
    clientApi.get<any>('/student/fees/payment-history').then(res => {
      if (res.success && res.data) setPaymentHistory(res.data as any);
    });
  }, []);

  const handlePay = async (accountId: string, installmentId: string, amount: number) => {
    if (amount <= 0) return;
    setCreatingOrder(installmentId);
    try {
      const res = await clientApi.post<any>('/student/fees/create-order', { installmentId, amount });
      if (res.success && res.data?.orderId) {
        const rp = (window as any).Razorpay;
        if (!rp) { alert('Payment gateway not loaded. Please refresh.'); return; }
        const options = {
          key: res.data.key,
          amount: res.data.amount,
          currency: 'INR',
          order_id: res.data.orderId,
          name: 'WMCH Fee Payment',
          description: res.data.description,
          handler: async (response: any) => {
            await clientApi.post('/student/fees/verify', {
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              installmentId,
            });
            window.location.reload();
          },
        };
        new rp(options).open();
      } else {
        alert((res as any).error || 'Failed to create payment order');
      }
    } catch { alert('An error occurred. Please try again.'); }
    finally { setCreatingOrder(''); }
  };

  const handleDownloadPdf = async (payment: PaymentHistoryItem) => {
    try {
      const blob = await generateReceiptPdf({
        receiptNumber: payment.receiptNumber || `WMCH-${payment.id.slice(0, 8).toUpperCase()}`,
        amount: payment.amount,
        paymentMode: modeLabels[payment.paymentMode] || payment.paymentMethod || 'Online',
        date: new Date(payment.date),
        studentName: '', // Will be filled from context if needed
        rollNumber: '',
        batchName: '',
        enrollmentNumber: '',
        accountName: payment.accountName,
        semester: payment.semester,
        installmentName: payment.installmentName,
        reference: payment.offlineRef || payment.razorpayPaymentId || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt-${payment.receiptNumber || payment.id.slice(0, 8)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // Fallback to HTML receipt
      window.open(`${process.env.NEXT_PUBLIC_API_URL}/student/fees/receipt/${payment.id}`, '_blank');
    }
  };

  // Compute aggregate concessions from accounts
  const allConcessions = accounts.flatMap(acc =>
    (acc.concessions || []).map(c => ({
      ...c,
      accountName: acc.template.name,
      semester: acc.semester,
    }))
  );

  if (accounts.length === 0) {
    return (
      <div className="py-16 text-center">
        <FileText className="w-16 h-16 mx-auto mb-4 text-muted opacity-30" />
        <h3 className="text-base font-semibold text-foreground mb-1">No Fee Accounts</h3>
        <p className="text-sm text-muted">Your fee accounts will appear here once assigned by the administration.</p>
      </div>
    );
  }

  const s = summary || {
    totalFees: accounts.reduce((s, a) => s + a.totalAmount, 0),
    totalPaid: accounts.reduce((s, a) => s + (a.totalAmount - a.dueAmount - (a.concessionAmount ?? 0)), 0),
    totalDue: accounts.reduce((s, a) => s + a.dueAmount, 0),
    totalConcessions: accounts.reduce((s, a) => s + (a.concessionAmount ?? 0), 0),
    overallProgress: 0,
    nextDueDate: null,
    nextDueAmount: 0,
  };
  const progress = s.totalFees > 0 ? Math.round(((s.totalPaid + s.totalConcessions) / s.totalFees) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Summary Dashboard */}
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-surface border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <IndianRupee className="w-4 h-4 text-muted" />
              <p className="text-xs text-muted font-medium">Total Fees</p>
            </div>
            <p className="text-xl font-bold text-foreground">{fmt(s.totalFees)}</p>
          </div>
          <div className="bg-surface border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              <p className="text-xs text-muted font-medium">Paid</p>
            </div>
            <p className="text-xl font-bold text-emerald-600">{fmt(s.totalPaid)}</p>
          </div>
          <div className="bg-surface border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <AlertCircle className="w-4 h-4 text-red-500" />
              <p className="text-xs text-muted font-medium">Due</p>
            </div>
            <p className={`text-xl font-bold ${s.totalDue > 0 ? 'text-red-600' : 'text-foreground'}`}>{fmt(s.totalDue)}</p>
          </div>
          <div className="bg-surface border border-border rounded-xl p-4">
            <div className="flex items-center gap-2 mb-1">
              <Award className="w-4 h-4 text-blue-500" />
              <p className="text-xs text-muted font-medium">Concessions</p>
            </div>
            <p className="text-xl font-bold text-blue-600">{fmt(s.totalConcessions)}</p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="flex justify-between items-center mb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-muted" />
              <span className="text-sm font-medium text-foreground">Payment Progress</span>
            </div>
            <span className="text-sm font-bold text-foreground">{progress}%</span>
          </div>
          <div className="h-3 bg-surface-2 rounded-full overflow-hidden">
            <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
          </div>
          {s.nextDueDate && s.nextDueAmount > 0 && (
            <div className="mt-3 flex items-center gap-2 px-3 py-2 bg-amber-50 border border-amber-200 rounded-lg">
              <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-xs text-amber-700">
                Next due: <strong>{fmt(s.nextDueAmount)}</strong> on {fmtDate(s.nextDueDate)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex bg-surface-2 rounded-lg p-0.5">
        {(['accounts', 'history', 'concessions'] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`flex-1 px-3 py-2 text-xs font-medium rounded-md transition-colors capitalize ${
              tab === t ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'
            }`}
          >
            {t === 'history' ? 'Payment History' : t}
          </button>
        ))}
      </div>

      {/* Accounts Tab */}
      {tab === 'accounts' && (
        <div className="space-y-4">
          {accounts.map((acc) => {
            const isOpen = expanded === acc.id;
            const paidSoFar = acc.totalAmount - acc.dueAmount - (acc.concessionAmount ?? 0);
            const progressPct = acc.totalAmount > 0 ? Math.round(((paidSoFar + (acc.concessionAmount ?? 0)) / acc.totalAmount) * 100) : 0;

            return (
              <div key={acc.id} className="bg-surface border border-border rounded-xl overflow-hidden">
                <button
                  onClick={() => setExpanded(isOpen ? null : acc.id)}
                  className="w-full flex items-center justify-between px-5 py-4 hover:bg-surface-2/50 transition-colors"
                >
                  <div className="flex items-center gap-3 text-left">
                    <div className="w-9 h-9 bg-primary-100 rounded-lg flex items-center justify-center">
                      <FileText className="w-4 h-4 text-primary-600" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-foreground">{acc.template.name}</p>
                      <p className="text-xs text-muted">
                        AY {acc.academicYear}{acc.semester ? ` • Semester ${acc.semester}` : ' • Annual'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {statusBadge(acc.status)}
                    <div className="text-right hidden sm:block">
                      <p className="text-xs text-muted">Due</p>
                      <p className="text-base font-bold text-foreground">{fmt(acc.dueAmount)}</p>
                    </div>
                    <span className={`text-muted transition-transform ${isOpen ? 'rotate-90' : ''}`}>&#8250;</span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-t border-border px-5 pb-5">
                    {/* Summary cards */}
                    <div className="grid grid-cols-3 gap-3 py-4">
                      <div className="bg-surface-2 rounded-lg p-3 text-center">
                        <p className="text-xs text-muted mb-0.5">Total Fees</p>
                        <p className="text-base font-bold text-foreground">{fmt(acc.totalAmount)}</p>
                      </div>
                      <div className="bg-emerald-50 rounded-lg p-3 text-center">
                        <p className="text-xs text-emerald-600 mb-0.5">Paid</p>
                        <p className="text-base font-bold text-emerald-700">{fmt(Math.max(0, paidSoFar))}</p>
                      </div>
                      <div className={`rounded-lg p-3 text-center ${acc.dueAmount > 0 ? 'bg-red-50' : 'bg-surface-2'}`}>
                        <p className={`text-xs mb-0.5 ${acc.dueAmount > 0 ? 'text-red-600' : 'text-muted'}`}>Remaining</p>
                        <p className={`text-base font-bold ${acc.dueAmount > 0 ? 'text-red-700' : 'text-foreground'}`}>{fmt(acc.dueAmount)}</p>
                      </div>
                    </div>

                    {/* Progress bar */}
                    <div className="mb-4">
                      <div className="flex justify-between text-xs text-muted mb-1">
                        <span>Payment Progress</span><span>{progressPct}%</span>
                      </div>
                      <div className="h-2 bg-surface-2 rounded-full overflow-hidden">
                        <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${progressPct}%` }} />
                      </div>
                    </div>

                    {/* Concession badge */}
                    {acc.concessionAmount && acc.concessionAmount > 0 ? (
                      <div className="mb-4 px-3 py-2 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
                        Concession applied: <strong>{fmt(acc.concessionAmount)}</strong>
                      </div>
                    ) : null}

                    {/* Installments */}
                    <div className="space-y-2">
                      <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">Installment Schedule</p>
                      {acc.installments.length === 0 ? (
                        <p className="text-sm text-muted text-center py-4">No installments defined.</p>
                      ) : acc.installments.map((inst) => {
                        const isOverdue = inst.status === 'OVERDUE' || (inst.status !== 'PAID' && new Date(inst.dueDate) < new Date());
                        const remaining = inst.amount - inst.paidAmount;
                        const partialKey = inst.id;
                        const partialVal = partialAmounts[partialKey];
                        return (
                          <div key={inst.id} className={`p-3 rounded-lg border ${isOverdue ? 'border-red-200 bg-red-50' : 'border-border bg-surface-2'}`}>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5">
                                {inst.status === 'PAID' ? (
                                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                                ) : isOverdue ? (
                                  <AlertCircle className="w-4 h-4 text-red-500 shrink-0" />
                                ) : (
                                  <Clock className="w-4 h-4 text-muted shrink-0" />
                                )}
                                <div>
                                  <p className="text-sm font-medium text-foreground">{inst.name}</p>
                                  <p className="text-xs text-muted">Due: {fmtDate(inst.dueDate)}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <div className="text-right">
                                  {statusBadge(inst.status)}
                                  <p className="text-sm font-semibold text-foreground mt-0.5">{fmt(inst.amount)}</p>
                                  {inst.paidAmount > 0 && inst.status !== 'PAID' && (
                                    <p className="text-xs text-emerald-600">Paid: {fmt(inst.paidAmount)}</p>
                                  )}
                                </div>
                              </div>
                            </div>
                            {/* Partial payment input */}
                            {inst.status !== 'PAID' && (
                              <div className="mt-2 flex items-center gap-2">
                                <div className="relative flex-1">
                                  <span className="absolute left-2 top-1/2 -translate-y-1/2 text-muted text-xs">&#8377;</span>
                                  <input
                                    type="number"
                                    placeholder={`${remaining}`}
                                    value={partialVal ?? ''}
                                    onChange={e => setPartialAmounts(prev => ({ ...prev, [partialKey]: Number(e.target.value) }))}
                                    className="w-full pl-5 pr-2 py-1.5 bg-surface border border-border rounded-md text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary-500/30"
                                    min={1}
                                    max={remaining}
                                  />
                                </div>
                                <button
                                  onClick={() => handlePay(acc.id, inst.id, partialVal || remaining)}
                                  disabled={creatingOrder === inst.id}
                                  className="px-3 py-1.5 bg-primary-500 text-white text-xs font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors whitespace-nowrap"
                                >
                                  {creatingOrder === inst.id ? 'Loading...' : 'Pay Now'}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Payment History Tab */}
      {tab === 'history' && (
        <div className="space-y-3">
          {paymentHistory.length === 0 ? (
            <div className="py-12 text-center">
              <FileText className="w-12 h-12 mx-auto mb-3 text-muted opacity-30" />
              <p className="text-sm text-muted">No payment history yet.</p>
            </div>
          ) : (
            <div className="relative">
              {/* Vertical timeline line */}
              <div className="absolute left-5 top-0 bottom-0 w-px bg-border" />

              {paymentHistory.map((p, idx) => (
                <div key={p.id} className="relative flex gap-4 pb-4">
                  {/* Timeline dot */}
                  <div className="relative z-10 w-10 flex items-center justify-center">
                    <div className="w-3 h-3 rounded-full bg-emerald-500 border-2 border-surface" />
                  </div>

                  {/* Card */}
                  <div className="flex-1 bg-surface border border-border rounded-xl p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div>
                        <p className="text-sm font-semibold text-foreground">{fmt(p.amount)}</p>
                        <p className="text-xs text-muted">{fmtDate(p.date)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] bg-surface-2 text-muted px-1.5 py-0.5 rounded">
                          {modeLabels[p.paymentMode] || p.paymentMethod || 'Online'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs text-muted">
                      <p>{p.accountName}{p.semester ? ` (Sem ${p.semester})` : ''}</p>
                      {p.installmentName && <p>Installment: {p.installmentName}</p>}
                      {p.receiptNumber && <p>Receipt: {p.receiptNumber}</p>}
                      {p.offlineRef && <p>Ref: {p.offlineRef}</p>}
                    </div>

                    <div className="flex items-center gap-2 mt-3">
                      <a
                        href={`${process.env.NEXT_PUBLIC_API_URL}/student/fees/receipt/${p.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary-600 hover:text-primary-700 font-medium"
                      >
                        <ExternalLink className="w-3 h-3" /> View Receipt
                      </a>
                      <button
                        onClick={() => handleDownloadPdf(p)}
                        className="inline-flex items-center gap-1 text-xs text-primary-600 hover:text-primary-700 font-medium"
                      >
                        <Download className="w-3 h-3" /> Download PDF
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Concessions Tab */}
      {tab === 'concessions' && (
        <div>
          {allConcessions.length === 0 ? (
            <div className="py-12 text-center">
              <Award className="w-12 h-12 mx-auto mb-3 text-muted opacity-30" />
              <p className="text-sm text-muted">No concessions applied.</p>
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-xl overflow-hidden">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-surface-2">
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase">Concession</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase">Type</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase">Account</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase">Value</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-muted uppercase">Applied</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {allConcessions.map(c => (
                    <tr key={c.id}>
                      <td className="px-4 py-3 text-sm font-medium text-foreground">{c.concession.name}</td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {c.concession.type === 'PERCENTAGE' ? `${c.concession.value}%` : fmt(c.concession.value)}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">
                        {c.accountName}{c.semester ? ` (Sem ${c.semester})` : ''}
                      </td>
                      <td className="px-4 py-3 text-sm text-right text-muted">
                        {c.concession.type === 'PERCENTAGE' ? `${c.concession.value}%` : fmt(c.concession.value)}
                      </td>
                      <td className="px-4 py-3 text-sm text-right font-medium text-blue-600">
                        -{fmt(c.appliedAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
