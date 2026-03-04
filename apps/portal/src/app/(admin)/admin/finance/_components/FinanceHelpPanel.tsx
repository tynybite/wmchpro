'use client';

import { BookOpen, X, FileText, IndianRupee, Wallet } from 'lucide-react';

interface FinanceHelpPanelProps {
  open: boolean;
  onClose: () => void;
}

export function FinanceHelpPanel({ open, onClose }: FinanceHelpPanelProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex justify-end" onClick={onClose}>
      <div
        className="bg-surface w-full max-w-2xl h-full shadow-2xl flex flex-col animate-slide-in-right overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-surface-2">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary-100 text-primary-600 rounded-lg">
              <BookOpen className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-foreground">Complete Finance Flow</h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-surface-3 rounded-xl text-muted hover:text-foreground transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8 prose prose-slate max-w-none dark:prose-invert">
          <div className="bg-primary-50 border border-primary-100 rounded-xl p-5 mb-8 text-primary-900">
            <p className="m-0 font-medium leading-relaxed">The finance module follows a direct hierarchy: <strong className="font-bold">Components → Packages → Auto-enrolled on Approval → Payments.</strong></p>
            <div className="mt-3 p-3 bg-white/60 rounded border border-primary-200 text-sm">
              <span className="font-bold text-primary-800">How it works:</span> Create fee components (Tuition, Admission, etc). Bundle them into a Package for a program with semester-wise breakdown. When you approve a student&apos;s application, all semester fee accounts are automatically created for them.
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4 pb-2 border-b border-border">
              <span className="bg-surface-2 p-1.5 rounded-md text-muted"><FileText className="w-4 h-4" /></span>
              Phase 1: Setup & Definition
            </h3>
            <div className="space-y-6">
              <div className="ml-2 pl-4 border-l-2 border-primary-200">
                <h4 className="font-semibold text-foreground text-md mb-1">Step 1: Create Fee Components</h4>
                <p className="text-sm text-foreground mb-2">The individual building blocks (like Tuition Fee, Library Fee). These are reused across packages.</p>
                <p className="text-sm bg-surface-2 p-2 rounded text-muted"><strong>Example:</strong> Create components like &quot;Tuition Fee&quot;, &quot;Admission Fee&quot;, &quot;Exam Fee&quot;, &quot;Library Fee&quot;.</p>
              </div>
              <div className="ml-2 pl-4 border-l-2 border-primary-200">
                <h4 className="font-semibold text-foreground text-md mb-1">Step 2: Create Fee Package</h4>
                <p className="text-sm text-foreground mb-2">One package per program, containing semester-wise fee components with amounts. This defines the entire course fee structure.</p>
                <p className="text-sm bg-surface-2 p-2 rounded text-muted"><strong>Example:</strong> Create &quot;BEMS Fee Structure 2026&quot; → Sem 1: Tuition ₹1.5L + Admission ₹50K = ₹2L. Sem 2: Tuition ₹1.5L + Exam ₹10K = ₹1.6L. And so on for all 8 semesters.</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4 pb-2 border-b border-border">
              <span className="bg-surface-2 p-1.5 rounded-md text-muted"><IndianRupee className="w-4 h-4" /></span>
              Phase 2: Automatic Enrollment & Adjustments
            </h3>
            <div className="space-y-6">
              <div className="ml-2 pl-4 border-l-2 border-amber-200">
                <h4 className="font-semibold text-foreground text-md mb-1">Step 3: Approve Student → Fees Auto-Assigned</h4>
                <p className="text-sm text-foreground mb-2">When you approve a student, the system automatically creates fee accounts for <strong>all semesters</strong>. No manual assignment needed — the student can immediately see their entire fee structure.</p>
                <p className="text-sm bg-surface-2 p-2 rounded text-muted"><strong>Example:</strong> You approve Rahul for BEMS. The system automatically creates 8 fee accounts (one per semester) with installments. Rahul logs in and sees his full course fee of ₹14L broken down by semester.</p>
              </div>
              <div className="ml-2 pl-4 border-l-2 border-amber-200">
                <h4 className="font-semibold text-foreground text-md mb-1">Step 4 (Optional): Apply Concessions</h4>
                <p className="text-sm text-foreground mb-2">Discounts applied per-student or per-batch. Automatically reduces the due amount across all affected accounts.</p>
                <p className="text-sm bg-surface-2 p-2 rounded text-muted"><strong>Example:</strong> Apply a &quot;Merit Scholarship 10%&quot; to the entire 26BEMS batch — instantly reduces every student&apos;s dues. Or apply a one-off ₹20K concession to Rahul specifically.</p>
              </div>
            </div>
          </div>

          <div>
            <h3 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4 pb-2 border-b border-border">
              <span className="bg-surface-2 p-1.5 rounded-md text-muted"><Wallet className="w-4 h-4" /></span>
              Phase 3: Collection & Receipts
            </h3>
            <div className="space-y-6">
              <div className="ml-2 pl-4 border-l-2 border-emerald-200">
                <h4 className="font-semibold text-foreground text-md mb-1">Step 5: Online & Offline Payments</h4>
                <p className="text-sm text-foreground mb-2">Students can pay online via Razorpay, or admins can manually record Cash/Cheque payments at the counter.</p>
                <p className="text-sm bg-surface-2 p-2 rounded text-muted"><strong>Example:</strong> Rahul sees he owes ₹2L for Sem 1 and pays ₹50,000 online via UPI. His remaining due for Sem 1 drops to ₹1,50,000.</p>
              </div>
              <div className="ml-2 pl-4 border-l-2 border-emerald-200">
                <h4 className="font-semibold text-foreground text-md mb-1">Step 6: Receipts</h4>
                <p className="text-sm text-foreground mb-2">Every successful payment generates a unique Receipt Number and a downloadable PDF receipt.</p>
                <p className="text-sm bg-surface-2 p-2 rounded text-muted"><strong>Example:</strong> The moment Rahul&apos;s ₹50,000 payment succeeds, receipt number `WMCH/25-26/0001` is generated. He can immediately download the official PDF from his portal.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-border bg-surface-2 text-center">
          <button onClick={onClose} className="px-6 py-2 bg-primary-500 text-white font-medium rounded-xl hover:bg-primary-600 transition-colors">
            Got it, close
          </button>
        </div>
      </div>
    </div>
  );
}
