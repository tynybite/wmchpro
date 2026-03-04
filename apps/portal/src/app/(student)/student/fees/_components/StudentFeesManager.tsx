'use client';

import { useState } from 'react';
import { clientApi } from '@/lib/api-client';
import { FileText, AlertCircle, CheckCircle2, Clock, ExternalLink } from 'lucide-react';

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
}

interface Props {
  initialAccounts: FeeAccount[];
}

const fmt = (n: number) => `₹${Number(n).toLocaleString('en-IN')}`;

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

export function StudentFeesManager({ initialAccounts }: Props) {
  const [accounts] = useState<FeeAccount[]>(initialAccounts);
  const [creatingOrder, setCreatingOrder] = useState('');
  const [expanded, setExpanded] = useState<string | null>(accounts[0]?.id ?? null);

  const handlePay = async (accountId: string, installmentId: string, amount: number) => {
    setCreatingOrder(installmentId);
    try {
      const res = await clientApi.post<any>('/student/fees/create-order', { installmentId, amount });
      if (res.success && res.data?.orderId) {
        // Razorpay checkout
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

  if (accounts.length === 0) {
    return (
      <div className="py-16 text-center">
        <FileText className="w-16 h-16 mx-auto mb-4 text-muted opacity-30" />
        <h3 className="text-base font-semibold text-foreground mb-1">No Fee Accounts</h3>
        <p className="text-sm text-muted">Your fee accounts will appear here once assigned by the administration.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {accounts.map((acc) => {
        const isOpen = expanded === acc.id;
        const paidSoFar = acc.totalAmount - acc.dueAmount - (acc.concessionAmount ?? 0);
        const progressPct = acc.totalAmount > 0 ? Math.round(((paidSoFar + (acc.concessionAmount ?? 0)) / acc.totalAmount) * 100) : 0;

        return (
          <div key={acc.id} className="bg-surface border border-border rounded-xl overflow-hidden">
            {/* Account Header */}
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
                <span className={`text-muted transition-transform ${isOpen ? 'rotate-90' : ''}`}>›</span>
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
                    🎓 Concession applied: <strong>{fmt(acc.concessionAmount)}</strong>
                  </div>
                ) : null}

                {/* Installments */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">Installment Schedule</p>
                  {acc.installments.length === 0 ? (
                    <p className="text-sm text-muted text-center py-4">No installments defined.</p>
                  ) : acc.installments.map((inst) => {
                    const isOverdue = inst.status === 'OVERDUE' || (inst.status !== 'PAID' && new Date(inst.dueDate) < new Date());
                    return (
                      <div key={inst.id} className={`flex items-center justify-between p-3 rounded-lg border ${isOverdue ? 'border-red-200 bg-red-50' : 'border-border bg-surface-2'}`}>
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
                            <p className="text-xs text-muted">Due: {new Date(inst.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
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
                          {inst.status !== 'PAID' && (
                            <button
                              onClick={() => handlePay(acc.id, inst.id, inst.amount - inst.paidAmount)}
                              disabled={creatingOrder === inst.id}
                              className="px-3 py-1.5 bg-primary-500 text-white text-xs font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors whitespace-nowrap"
                            >
                              {creatingOrder === inst.id ? 'Loading...' : 'Pay Now'}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Receipts */}
                {acc.payments?.filter((p: any) => p.status === 'SUCCESS').length > 0 && (
                  <div className="mt-4 pt-4 border-t border-border">
                    <p className="text-xs font-semibold text-muted uppercase tracking-wider mb-2">Payment Receipts</p>
                    <div className="space-y-1">
                      {acc.payments.filter((p: any) => p.status === 'SUCCESS').map((p: any) => (
                        <a
                          key={p.id}
                          href={`${process.env.NEXT_PUBLIC_API_URL}/student/fees/receipt/${p.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between px-3 py-2 rounded-lg hover:bg-surface-2 transition-colors group"
                        >
                          <div className="flex items-center gap-2">
                            <FileText className="w-3.5 h-3.5 text-muted" />
                            <span className="text-sm text-foreground font-medium">{p.receiptNumber ?? `Receipt-${p.id.slice(0, 8)}`}</span>
                            <span className="text-xs text-muted">{fmt(p.amount)}</span>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-muted group-hover:text-foreground transition-colors" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
