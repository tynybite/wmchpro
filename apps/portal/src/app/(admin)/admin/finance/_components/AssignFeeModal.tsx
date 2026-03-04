'use client';

import { useState, useEffect } from 'react';
import { clientApi } from '@/lib/api-client';
import { X, UserPlus, Loader2, CheckCircle } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  onAssigned: () => void;
}

const fmt = (n: number) => `₹${n.toLocaleString('en-IN')}`;

export function AssignFeeModal({ open, onClose, onAssigned }: Props) {
  const [students, setStudents] = useState<any[]>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState('');
  const [selectedTemplate, setSelectedTemplate] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [result, setResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setResult(null);
    setSelectedStudent('');
    setSelectedTemplate('');
    fetchData();
  }, [open]);

  const fetchData = async () => {
    setFetching(true);
    const [studRes, tmplRes] = await Promise.all([
      clientApi.get<any>('/admin/students?limit=500'),
      clientApi.get<any>('/admin/finance/fee-templates'),
    ]);
    if (studRes.success && studRes.data) {
      setStudents(Array.isArray(studRes.data) ? studRes.data : (studRes.data as any)?.students || []);
    }
    if (tmplRes.success && tmplRes.data) {
      setTemplates(Array.isArray(tmplRes.data) ? tmplRes.data : []);
    }
    setFetching(false);
  };

  const handleAssign = async () => {
    if (!selectedStudent || !selectedTemplate) return;
    setLoading(true);
    setResult(null);

    const res = await clientApi.post<any>('/admin/finance/fee-assignments/assign', {
      studentId: selectedStudent,
      templateId: selectedTemplate,
    });

    setLoading(false);

    if (res.success) {
      setResult({ success: true, message: (res as any).message || `Assigned successfully` });
      setTimeout(() => { onAssigned(); onClose(); }, 1500);
    } else {
      setResult({ success: false, message: (res as any).error || 'Failed to assign' });
    }
  };

  if (!open) return null;

  const selectedTmpl = templates.find((t: any) => t.id === selectedTemplate);
  const semCount = selectedTmpl?.semesterCount || (selectedTmpl?.items ? new Set(selectedTmpl.items.map((i: any) => i.semester)).size : 0);
  const perSem = semCount > 0 ? selectedTmpl?.totalAmount / semCount : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-surface border border-border rounded-2xl shadow-xl w-full max-w-lg mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary-50">
              <UserPlus className="w-5 h-5 text-primary-600" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-foreground">Assign Fee Package</h2>
              <p className="text-xs text-muted">Create semester-wise fee accounts for a student</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-surface-2 text-muted transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-4">
          {fetching ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-muted" />
            </div>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Student</label>
                <select
                  value={selectedStudent}
                  onChange={e => setSelectedStudent(e.target.value)}
                  className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                >
                  <option value="">Select a student...</option>
                  {students.map((s: any) => (
                    <option key={s.id} value={s.id}>
                      {s.profile?.fullName || s.enrollmentNumber} — {s.rollNumber || 'No Roll'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Fee Package</label>
                <select
                  value={selectedTemplate}
                  onChange={e => setSelectedTemplate(e.target.value)}
                  className="w-full px-3 py-2.5 bg-surface border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-500"
                >
                  <option value="">Select a fee package...</option>
                  {templates.map((t: any) => (
                    <option key={t.id} value={t.id}>
                      {t.name} — {fmt(t.totalAmount)}
                    </option>
                  ))}
                </select>
              </div>

              {/* Preview */}
              {selectedTmpl && (
                <div className="bg-surface-2/50 border border-border rounded-lg p-3 space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Program</span>
                    <span className="font-medium text-foreground">{selectedTmpl.program?.shortName || '—'}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Total Semesters</span>
                    <span className="font-medium text-foreground">{semCount}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Per Semester</span>
                    <span className="font-medium text-foreground">{fmt(Math.round(perSem))}</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-muted">Monthly Installment</span>
                    <span className="font-medium text-primary-600">{fmt(Math.round(perSem / (selectedTmpl.installmentCount || 6)))}/mo</span>
                  </div>
                  <div className="flex justify-between text-xs pt-1 border-t border-border/50">
                    <span className="text-muted font-semibold">Course Total</span>
                    <span className="font-bold text-foreground">{fmt(selectedTmpl.totalAmount)}</span>
                  </div>
                </div>
              )}

              {/* Result message */}
              {result && (
                <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${result.success ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'}`}>
                  {result.success && <CheckCircle className="w-4 h-4" />}
                  {result.message}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-border flex items-center justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-sm font-medium text-muted hover:text-foreground transition-colors">
            Cancel
          </button>
          <button
            onClick={handleAssign}
            disabled={!selectedStudent || !selectedTemplate || loading}
            className="inline-flex items-center gap-2 px-5 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            Assign Package
          </button>
        </div>
      </div>
    </div>
  );
}
