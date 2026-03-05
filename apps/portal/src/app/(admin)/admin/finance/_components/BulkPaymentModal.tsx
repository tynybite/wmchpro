'use client';

import { useState, useRef } from 'react';
import { clientApi } from '@/lib/api-client';
import { X, Banknote, Upload, Loader2, CheckCircle2, AlertTriangle, FileSpreadsheet } from 'lucide-react';

interface Props {
  open: boolean;
  selectedAccounts?: Array<{
    studentId: string;
    studentName: string;
    rollNumber: string;
    totalDue: number;
    accountId?: string;
  }>;
  onClose: () => void;
  onSuccess: () => void;
}

const PAYMENT_MODES = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
];

const fmt = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export function BulkPaymentModal({ open, selectedAccounts = [], onClose, onSuccess }: Props) {
  const [tab, setTab] = useState<'manual' | 'csv'>('manual');

  // Manual mode state
  const [commonAmount, setCommonAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [offlineRef, setOfflineRef] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);

  // CSV mode state
  const fileRef = useRef<HTMLInputElement>(null);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<any>(null);
  const [previewing, setPreviewing] = useState(false);

  // Shared state
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string; details?: any } | null>(null);

  if (!open) return null;

  const handleManualSubmit = async () => {
    if (selectedAccounts.length === 0 || commonAmount <= 0) return;
    setLoading(true);
    setResult(null);

    // We need to fetch account IDs for each student first
    const payments = selectedAccounts.map(acc => ({
      accountId: acc.accountId || acc.studentId, // Will be resolved server-side
      amount: commonAmount,
      paymentMode,
      offlineRef: offlineRef.trim() || undefined,
      paymentDate: paymentDate ? new Date(paymentDate).toISOString() : undefined,
    }));

    const res = await clientApi.post<any>('/admin/finance/fee-assignments/bulk-record-payment', { payments });
    setLoading(false);

    if (res.success) {
      const d = (res as any).data || {};
      setResult({
        success: true,
        message: `${d.recorded || 0} payments recorded successfully`,
        details: d,
      });
      setTimeout(() => { onSuccess(); onClose(); }, 2000);
    } else {
      setResult({ success: false, message: (res as any).error || 'Failed to record payments' });
    }
  };

  const handleCsvPreview = async () => {
    if (!csvFile) return;
    setPreviewing(true);
    setPreviewData(null);
    setResult(null);

    const formData = new FormData();
    formData.append('file', csvFile);

    try {
      const response = await fetch('/api/v1/admin/finance/fee-assignments/import-payments?preview=true', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      if (data.success) {
        setPreviewData(data.data);
      } else {
        setResult({ success: false, message: data.error || 'Failed to preview CSV' });
      }
    } catch {
      setResult({ success: false, message: 'Failed to upload CSV file' });
    }
    setPreviewing(false);
  };

  const handleCsvImport = async () => {
    if (!csvFile) return;
    setLoading(true);
    setResult(null);

    const formData = new FormData();
    formData.append('file', csvFile);

    try {
      const response = await fetch('/api/v1/admin/finance/fee-assignments/import-payments', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      setLoading(false);

      if (data.success) {
        const d = data.data || {};
        setResult({
          success: true,
          message: data.message || `${d.recorded || 0} payments imported`,
          details: d,
        });
        setTimeout(() => { onSuccess(); onClose(); }, 2000);
      } else {
        setResult({ success: false, message: data.error || 'Import failed' });
      }
    } catch {
      setLoading(false);
      setResult({ success: false, message: 'Failed to import CSV' });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surface border border-border rounded-2xl shadow-xl w-full max-w-xl mx-4 overflow-hidden max-h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-emerald-50">
              <Banknote className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">Bulk Record Payments</h2>
              <p className="text-xs text-muted">Record payments for multiple students at once</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-surface-2 text-muted transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab toggle */}
        <div className="px-6 pt-4 shrink-0">
          <div className="flex bg-surface-2 rounded-lg p-0.5">
            <button
              onClick={() => { setTab('manual'); setResult(null); }}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors ${
                tab === 'manual' ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'
              }`}
            >
              <Banknote className="w-3.5 h-3.5" /> Manual Entry
            </button>
            <button
              onClick={() => { setTab('csv'); setResult(null); }}
              className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors ${
                tab === 'csv' ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5" /> CSV Import
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="px-6 py-4 space-y-4 overflow-y-auto flex-1">
          {tab === 'manual' ? (
            <>
              {/* Selected students summary */}
              {selectedAccounts.length > 0 && (
                <div className="bg-surface-2/50 border border-border rounded-lg p-3">
                  <p className="text-xs font-medium text-muted mb-2">{selectedAccounts.length} student{selectedAccounts.length !== 1 ? 's' : ''} selected</p>
                  <div className="max-h-28 overflow-y-auto space-y-1">
                    {selectedAccounts.map(acc => (
                      <div key={acc.studentId} className="flex items-center justify-between text-xs">
                        <span className="text-foreground">{acc.studentName}</span>
                        <span className="text-muted">Due: {fmt(acc.totalDue)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Amount */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Amount per Student</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted text-sm">&#8377;</span>
                  <input
                    type="number"
                    value={commonAmount || ''}
                    onChange={e => setCommonAmount(Number(e.target.value))}
                    className="w-full pl-7 pr-3 py-2.5 bg-surface border border-border rounded-lg text-sm text-foreground font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    min={1}
                    placeholder="Enter amount"
                  />
                </div>
                {commonAmount > 0 && selectedAccounts.length > 0 && (
                  <p className="text-xs text-muted mt-1">
                    Total: {fmt(commonAmount * selectedAccounts.length)} for {selectedAccounts.length} students
                  </p>
                )}
              </div>

              {/* Payment Mode */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Payment Mode</label>
                <div className="grid grid-cols-4 gap-2">
                  {PAYMENT_MODES.map(mode => (
                    <button
                      key={mode.value}
                      onClick={() => setPaymentMode(mode.value)}
                      className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                        paymentMode === mode.value
                          ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                          : 'border-border bg-surface text-muted hover:text-foreground hover:border-border-hover'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Reference */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Reference (optional)</label>
                <input
                  type="text"
                  value={offlineRef}
                  onChange={e => setOfflineRef(e.target.value)}
                  placeholder="e.g. cheque #, UPI ref..."
                  className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg text-sm text-foreground placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>

              {/* Date */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Payment Date</label>
                <input
                  type="date"
                  value={paymentDate}
                  onChange={e => setPaymentDate(e.target.value)}
                  className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                />
              </div>
            </>
          ) : (
            <>
              {/* CSV Upload */}
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Upload CSV File</label>
                <p className="text-xs text-muted mb-2">
                  Required columns: Roll Number, Amount. Optional: Payment Mode, Reference, Payment Date
                </p>
                <div
                  onClick={() => fileRef.current?.click()}
                  className="border-2 border-dashed border-border rounded-lg p-6 text-center cursor-pointer hover:border-primary-500/50 transition-colors"
                >
                  <Upload className="w-8 h-8 mx-auto text-muted mb-2" />
                  <p className="text-sm text-foreground font-medium">
                    {csvFile ? csvFile.name : 'Click to select a CSV file'}
                  </p>
                  {csvFile && <p className="text-xs text-muted mt-1">{(csvFile.size / 1024).toFixed(1)} KB</p>}
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".csv"
                  className="hidden"
                  onChange={e => {
                    setCsvFile(e.target.files?.[0] || null);
                    setPreviewData(null);
                    setResult(null);
                  }}
                />
              </div>

              {/* Preview button */}
              {csvFile && !previewData && (
                <button
                  onClick={handleCsvPreview}
                  disabled={previewing}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors"
                >
                  {previewing ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                  Preview & Validate
                </button>
              )}

              {/* Preview table */}
              {previewData && (
                <div>
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-xs font-medium text-foreground">
                      {previewData.summary.valid} valid, {previewData.summary.errors} errors of {previewData.summary.total} rows
                    </span>
                  </div>
                  <div className="bg-surface-2 rounded-lg border border-border overflow-hidden max-h-48 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead>
                        <tr className="border-b border-border">
                          <th className="px-3 py-2 text-left text-muted font-medium">Row</th>
                          <th className="px-3 py-2 text-left text-muted font-medium">Roll No</th>
                          <th className="px-3 py-2 text-right text-muted font-medium">Amount</th>
                          <th className="px-3 py-2 text-center text-muted font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {previewData.rows.slice(0, 50).map((row: any, i: number) => (
                          <tr key={i}>
                            <td className="px-3 py-1.5 text-muted">{row.row}</td>
                            <td className="px-3 py-1.5 text-foreground">{row.rollNumber}</td>
                            <td className="px-3 py-1.5 text-right text-foreground">{fmt(row.amount)}</td>
                            <td className="px-3 py-1.5 text-center">
                              {row.status === 'valid' ? (
                                <span className="inline-flex items-center gap-1 text-emerald-600"><CheckCircle2 className="w-3 h-3" /> OK</span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-red-600" title={row.error}><AlertTriangle className="w-3 h-3" /> {row.error}</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {/* Result message */}
          {result && (
            <div className={`flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm ${
              result.success ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-red-50 text-red-700 border border-red-200'
            }`}>
              {result.success ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertTriangle className="w-4 h-4 flex-shrink-0" />}
              <span>{result.message}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3 shrink-0">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-muted hover:text-foreground transition-colors">
            Cancel
          </button>
          {tab === 'manual' ? (
            <button
              onClick={handleManualSubmit}
              disabled={selectedAccounts.length === 0 || commonAmount <= 0 || loading}
              className="inline-flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Banknote className="w-4 h-4" />}
              Record {selectedAccounts.length} Payment{selectedAccounts.length !== 1 ? 's' : ''}
            </button>
          ) : (
            <button
              onClick={handleCsvImport}
              disabled={!previewData || previewData.summary.valid === 0 || loading}
              className="inline-flex items-center gap-2 px-5 py-2 bg-emerald-600 text-white text-sm font-medium rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              Import {previewData?.summary?.valid || 0} Payments
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
