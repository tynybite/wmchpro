'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft, IndianRupee, ChevronDown, ChevronRight,
  Receipt, CreditCard, AlertTriangle, CheckCircle2, Clock,
  Banknote, Download,
} from 'lucide-react';
import { generateReceiptPdf } from '@/lib/receipt-pdf';
import { RecordPaymentModal } from '../../../_components/RecordPaymentModal';

interface Props {
  data: {
    student: {
      id: string;
      rollNumber: string | null;
      enrollmentNumber: string;
      profile: { fullName: string; phone: string | null; avatarUrl: string | null };
      batch: { id: string; name: string } | null;
    };
    accounts: Array<{
      id: string;
      semester: number | null;
      academicYear: number;
      totalAmount: number;
      dueAmount: number;
      concessionAmount: number;
      status: string;
      template: { name: string };
      items: Array<{
        id: string;
        amount: number;
        feeHead: { name: string; category: string };
      }>;
      installments: Array<{
        id: string;
        name: string;
        dueDate: string;
        amount: number;
        paidAmount: number;
        status: string;
      }>;
      payments: Array<{
        id: string;
        amount: number;
        paymentMode: string;
        paymentMethod: string | null;
        receiptNumber: string | null;
        offlineRef: string | null;
        razorpayPaymentId: string | null;
        createdAt: string;
      }>;
      concessions: Array<{
        id: string;
        appliedAmount: number;
        concession: { name: string; type: string; value: number };
      }>;
    }>;
    totals: {
      totalAssigned: number;
      totalDue: number;
      totalConcession: number;
      totalPaid: number;
    };
  };
}

const fmt = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const fmtDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

const INST_STYLES: Record<string, string> = {
  PAID: 'bg-emerald-50 text-emerald-700',
  PARTIAL: 'bg-amber-50 text-amber-700',
  PENDING: 'bg-slate-100 text-slate-600',
  OVERDUE: 'bg-red-50 text-red-700',
};

const MODE_LABELS: Record<string, string> = {
  ONLINE: 'Online',
  CASH: 'Cash',
  CHEQUE: 'Cheque',
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank Transfer',
};

export function StudentFeeDetailClient({ data }: Props) {
  const { student, accounts, totals } = data;
  const [expandedSem, setExpandedSem] = useState<string | null>(accounts[0]?.id || null);
  const [paymentModal, setPaymentModal] = useState<{
    accountId: string;
    installmentId?: string;
    suggestedAmount: number;
    studentId: string;
  } | null>(null);

  const paidPct = totals.totalAssigned > 0
    ? Math.round((totals.totalPaid / totals.totalAssigned) * 100)
    : 0;

  const toggleSem = (id: string) => {
    setExpandedSem(prev => prev === id ? null : id);
  };

  const handleDownloadPdf = async (p: Props['data']['accounts'][0]['payments'][0], acc: Props['data']['accounts'][0]) => {
    try {
      const blob = await generateReceiptPdf({
        receiptNumber: p.receiptNumber || `WMCH-${p.id.slice(0, 8).toUpperCase()}`,
        amount: p.amount,
        paymentMode: MODE_LABELS[p.paymentMode] || p.paymentMethod || 'Online',
        date: new Date(p.createdAt),
        studentName: student.profile.fullName,
        rollNumber: student.rollNumber || '',
        batchName: student.batch?.name || '',
        enrollmentNumber: student.enrollmentNumber || '',
        accountName: acc.template.name,
        semester: acc.semester,
        installmentName: null,
        reference: p.offlineRef || p.razorpayPaymentId || undefined,
        feeItems: acc.items.map(i => ({ name: i.feeHead.name, category: i.feeHead.category, amount: i.amount })),
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `receipt-${p.receiptNumber || p.id.slice(0, 8)}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      window.open(`${process.env.NEXT_PUBLIC_API_URL}/admin/finance/fee-assignments/receipt/${p.id}`, '_blank');
    }
  };

  return (
    <div className="space-y-6">
      {/* Back link + Header */}
      <div>
        <Link
          href="/admin/finance/fee-accounts"
          className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground transition-colors mb-3"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Fee Accounts
        </Link>

        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-foreground">{student.profile.fullName}</h1>
            <div className="flex items-center gap-3 mt-1 text-sm text-muted">
              <span>{student.rollNumber || student.enrollmentNumber}</span>
              {student.batch && <span>• {student.batch.name}</span>}
              {student.profile.phone && <span>• {student.profile.phone}</span>}
            </div>
          </div>
        </div>
      </div>

      {/* Progress Overview */}
      <div className="bg-surface border border-border rounded-xl p-5">
        <div className="grid grid-cols-4 gap-6 mb-4">
          <div>
            <p className="text-xs text-muted font-medium">Total Fees</p>
            <p className="text-xl font-bold text-foreground mt-0.5">{fmt(totals.totalAssigned)}</p>
          </div>
          <div>
            <p className="text-xs text-muted font-medium">Paid</p>
            <p className="text-xl font-bold text-emerald-600 mt-0.5">{fmt(totals.totalPaid)}</p>
          </div>
          <div>
            <p className="text-xs text-muted font-medium">Concessions</p>
            <p className="text-xl font-bold text-blue-600 mt-0.5">{fmt(totals.totalConcession)}</p>
          </div>
          <div>
            <p className="text-xs text-muted font-medium">Outstanding</p>
            <p className={`text-xl font-bold mt-0.5 ${totals.totalDue > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
              {fmt(totals.totalDue)}
            </p>
          </div>
        </div>

        {/* Progress bar */}
        <div className="relative">
          <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(paidPct, 100)}%` }}
            />
          </div>
          <p className="text-xs text-muted mt-1.5">{paidPct}% paid</p>
        </div>
      </div>

      {/* Semester Accounts */}
      <div className="space-y-3">
        <h2 className="font-semibold text-foreground text-base">Semester Accounts</h2>
        {accounts.map(acc => {
          const isExpanded = expandedSem === acc.id;
          const now = new Date();

          return (
            <div key={acc.id} className="bg-surface border border-border rounded-xl overflow-hidden">
              {/* Semester header */}
              <button
                onClick={() => toggleSem(acc.id)}
                className="w-full flex items-center justify-between px-5 py-4 hover:bg-surface-2/30 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {isExpanded ? <ChevronDown className="w-4 h-4 text-muted" /> : <ChevronRight className="w-4 h-4 text-muted" />}
                  <div className="text-left">
                    <span className="font-semibold text-foreground text-sm">
                      {acc.semester ? `Semester ${acc.semester}` : 'Full Course'}
                    </span>
                    <span className="text-xs text-muted ml-2">({acc.academicYear})</span>
                  </div>
                </div>
                <div className="flex items-center gap-6">
                  <div className="text-right">
                    <p className="text-sm font-medium text-foreground">{fmt(acc.totalAmount)}</p>
                    <p className="text-xs text-muted">
                      {acc.dueAmount > 0 ? <span className="text-red-600">{fmt(acc.dueAmount)} due</span> : <span className="text-emerald-600">Settled</span>}
                    </p>
                  </div>
                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                    acc.status === 'SETTLED' ? 'bg-blue-50 text-blue-700' :
                    acc.status === 'CANCELLED' ? 'bg-red-50 text-red-700' :
                    'bg-emerald-50 text-emerald-700'
                  }`}>
                    {acc.status}
                  </span>
                </div>
              </button>

              {/* Expanded content */}
              {isExpanded && (
                <div className="border-t border-border px-5 py-4 space-y-5">
                  {/* Fee Components */}
                  <div>
                    <h3 className="text-xs font-medium text-muted uppercase tracking-wider mb-2">Fee Components</h3>
                    <div className="space-y-1">
                      {acc.items.map(item => (
                        <div key={item.id} className="flex items-center justify-between py-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-foreground">{item.feeHead.name}</span>
                            <span className="text-[10px] bg-surface-2 text-muted px-1.5 py-0.5 rounded">{item.feeHead.category}</span>
                          </div>
                          <span className="text-sm font-medium text-foreground">{fmt(item.amount)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Concessions */}
                  {acc.concessions.length > 0 && (
                    <div>
                      <h3 className="text-xs font-medium text-muted uppercase tracking-wider mb-2">Concessions</h3>
                      {acc.concessions.map(con => (
                        <div key={con.id} className="flex items-center justify-between py-1.5">
                          <span className="text-sm text-blue-700">{con.concession.name}</span>
                          <span className="text-sm font-medium text-blue-700">-{fmt(con.appliedAmount)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Installments */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-xs font-medium text-muted uppercase tracking-wider">Installment Schedule</h3>
                      {acc.status !== 'SETTLED' && acc.status !== 'CANCELLED' && (
                        <button
                          onClick={() => {
                            const nextInst = acc.installments.find(i => i.status === 'PENDING' || i.status === 'PARTIAL');
                            setPaymentModal({
                              accountId: acc.id,
                              installmentId: nextInst?.id,
                              suggestedAmount: nextInst ? nextInst.amount - nextInst.paidAmount : acc.dueAmount,
                              studentId: student.id,
                            });
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-500 text-white text-xs font-medium rounded-lg hover:bg-primary-600 transition-colors"
                        >
                          <Banknote className="w-3.5 h-3.5" /> Record Payment
                        </button>
                      )}
                    </div>
                    <div className="space-y-1">
                      {acc.installments.map(inst => {
                        const isOverdue = inst.status !== 'PAID' && new Date(inst.dueDate) < now;
                        const displayStatus = isOverdue && inst.status === 'PENDING' ? 'OVERDUE' : inst.status;
                        return (
                          <div key={inst.id} className="flex items-center justify-between py-1.5 group/inst">
                            <div className="flex items-center gap-2">
                              <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium ${INST_STYLES[displayStatus] || INST_STYLES.PENDING}`}>
                                {displayStatus}
                              </span>
                              <span className="text-sm text-foreground">{inst.name}</span>
                              <span className="text-xs text-muted">Due {fmtDate(inst.dueDate)}</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-medium text-foreground">
                                {fmt(inst.amount)}
                                {inst.paidAmount > 0 && inst.status !== 'PAID' && (
                                  <span className="text-xs text-emerald-600 ml-1">({fmt(inst.paidAmount)} paid)</span>
                                )}
                              </span>
                              {(inst.status === 'PENDING' || inst.status === 'PARTIAL') && (
                                <button
                                  onClick={() => setPaymentModal({
                                    accountId: acc.id,
                                    installmentId: inst.id,
                                    suggestedAmount: inst.amount - inst.paidAmount,
                                    studentId: student.id,
                                  })}
                                  className="opacity-0 group-hover/inst:opacity-100 text-xs text-primary-600 hover:text-primary-700 font-medium transition-opacity"
                                >
                                  Pay
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Payment History */}
                  {acc.payments.length > 0 && (
                    <div>
                      <h3 className="text-xs font-medium text-muted uppercase tracking-wider mb-2">Payment History</h3>
                      <div className="space-y-1">
                        {acc.payments.map(p => (
                          <div key={p.id} className="flex items-center justify-between py-1.5 group/pay">
                            <div className="flex items-center gap-2">
                              <Receipt className="w-3.5 h-3.5 text-muted" />
                              <span className="text-sm text-foreground">{fmtDate(p.createdAt)}</span>
                              <span className="text-[10px] bg-surface-2 text-muted px-1.5 py-0.5 rounded">
                                {MODE_LABELS[p.paymentMode] || p.paymentMethod || 'Online'}
                              </span>
                              {p.receiptNumber && (
                                <span className="text-xs text-muted">#{p.receiptNumber}</span>
                              )}
                              {p.offlineRef && (
                                <span className="text-xs text-muted">Ref: {p.offlineRef}</span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-emerald-600">+{fmt(p.amount)}</span>
                              <button
                                onClick={() => handleDownloadPdf(p, acc)}
                                className="opacity-0 group-hover/pay:opacity-100 text-xs text-primary-600 hover:text-primary-700 font-medium transition-opacity inline-flex items-center gap-1"
                              >
                                <Download className="w-3 h-3" /> PDF
                              </button>
                              <a
                                href={`${process.env.NEXT_PUBLIC_API_URL}/admin/finance/fee-assignments/receipt/${p.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="opacity-0 group-hover/pay:opacity-100 text-xs text-primary-600 hover:text-primary-700 font-medium transition-opacity"
                              >
                                Receipt
                              </a>
                            </div>
                          </div>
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

      {/* Record Payment Modal */}
      {paymentModal && (
        <RecordPaymentModal
          accountId={paymentModal.accountId}
          installmentId={paymentModal.installmentId}
          suggestedAmount={paymentModal.suggestedAmount}
          studentName={student.profile.fullName}
          onClose={() => setPaymentModal(null)}
          onSuccess={() => window.location.reload()}
        />
      )}
    </div>
  );
}
