import React, { useState } from 'react';
import { Loader2, Search, CheckCircle, XCircle, User, Calendar, GraduationCap, ShieldCheck, Hash, ArrowLeft } from 'lucide-react';

const getEnvValue = (key: string, fallback: string) => {
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return process.env[key];
  }
  // @ts-ignore
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    // @ts-ignore
    return import.meta.env[key] || fallback;
  }
  return fallback;
};

const API_URL = getEnvValue('PUBLIC_API_URL', 'http://localhost:3000/api');
const COLLEGE_NAME = getEnvValue('PUBLIC_COLLEGE_NAME', 'WMCH Medical College');

interface StudentData {
  name: string;
  avatarUrl: string | null;
  rollNumber: string;
  enrollmentNumber: string;
  program: string;
  batch: string;
  status: string;
  admissionDate: string;
}

export default function VerifyStudentForm() {
  const [rollNumber, setRollNumber] = useState('');
  const [dob, setDob] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [student, setStudent] = useState<StudentData | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rollNumber || !dob) {
      setError('Please provide both Roll Number and Date of Birth.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setStudent(null);

    try {
      const res = await fetch(`${API_URL}/public/verify-student`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rollNumber, dob }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Verification failed. Student not found or incorrect details.');
      }

      setStudent(data.data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const resetForm = () => {
    setRollNumber('');
    setDob('');
    setStudent(null);
    setError(null);
  };

  // ─── Search Form ─────────────────────────────────────────────
  if (!student) {
    return (
      <div className="w-full">
        {/* Form Card */}
        <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-lg p-7 sm:p-10">
          <div className="mb-8">
            <div className="w-12 h-12 rounded-xl bg-[var(--color-primary-50)] flex items-center justify-center mb-5">
              <Search className="w-6 h-6 text-[var(--color-primary-500)]" />
            </div>
            <h2 className="text-xl font-bold text-[var(--color-foreground)] mb-1.5" style={{ fontFamily: 'var(--font-display)' }}>
              Verify Enrollment
            </h2>
            <p className="text-sm text-[var(--color-muted)]">
              Enter the student's credentials to verify their enrollment status.
            </p>
          </div>

          <form onSubmit={handleVerify} className="space-y-5">
            <div>
              <label htmlFor="rollNumber" className="block text-xs font-semibold text-[var(--color-foreground)] uppercase tracking-wider mb-2">
                Roll Number
              </label>
              <div className="relative">
                <Hash className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-muted)] opacity-50" />
                <input
                  id="rollNumber"
                  type="text"
                  required
                  placeholder="e.g. 26WMCH1001"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-xl text-sm focus:ring-2 focus:ring-[var(--color-primary-500)] focus:border-[var(--color-primary-500)] outline-none transition-all placeholder:text-[var(--color-muted)]/50"
                />
              </div>
            </div>

            <div>
              <label htmlFor="dob" className="block text-xs font-semibold text-[var(--color-foreground)] uppercase tracking-wider mb-2">
                Date of Birth
              </label>
              <div className="relative">
                <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-muted)] opacity-50" />
                <input
                  id="dob"
                  type="date"
                  required
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded-xl text-sm focus:ring-2 focus:ring-[var(--color-primary-500)] focus:border-[var(--color-primary-500)] outline-none transition-all"
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 p-3.5 rounded-xl flex items-start gap-2.5 text-sm border border-red-100">
                <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <p>{error}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={isLoading}
              className="w-full flex justify-center items-center py-3 px-4 rounded-xl text-sm font-bold text-white bg-[var(--color-primary-500)] hover:bg-[var(--color-primary-600)] focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-[var(--color-primary-500)] transition-all disabled:opacity-60 shadow-sm hover:shadow-md active:scale-[0.99]"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                  Verifying...
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 mr-2" />
                  Verify Record
                </>
              )}
            </button>
          </form>
        </div>

        {/* Footer note */}
        <p className="text-center text-xs text-[var(--color-muted)] mt-6 opacity-60">
          This verification is powered by {COLLEGE_NAME} records.
        </p>
      </div>
    );
  }

  // ─── Result Card ─────────────────────────────────────────────
  return (
    <div className="w-full">
      <div className="bg-white rounded-2xl border border-[var(--color-border)] shadow-lg overflow-hidden">
        
        {/* Success Header */}
        <div className="bg-gradient-to-r from-emerald-500 to-emerald-600 px-6 py-6 relative overflow-hidden">
          <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '20px 20px' }}></div>
          <div className="relative flex items-center gap-4">
            <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm shrink-0">
              <CheckCircle className="w-7 h-7 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>Enrollment Verified</h2>
              <p className="text-emerald-100 text-xs">Official record confirmed by {COLLEGE_NAME}</p>
            </div>
          </div>
        </div>

        {/* Student Info */}
        <div className="p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row gap-5 items-center sm:items-start">
            
            {/* Avatar */}
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-[var(--color-surface-2)] border-2 border-[var(--color-border)] overflow-hidden shrink-0 shadow-sm">
              {student.avatarUrl ? (
                <img src={`${API_URL}${student.avatarUrl}`} alt={student.name} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[var(--color-muted)]">
                  <User className="w-10 h-10" />
                </div>
              )}
            </div>

            {/* Name & Status */}
            <div className="text-center sm:text-left flex-1">
              <h3 className="text-xl font-bold text-[var(--color-foreground)]" style={{ fontFamily: 'var(--font-display)' }}>{student.name}</h3>
              <div className="flex items-center justify-center sm:justify-start gap-2 mt-2">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-700 border border-emerald-200">
                  {student.status}
                </span>
                <span className="text-xs font-mono font-semibold text-[var(--color-primary-600)] bg-[var(--color-primary-50)] px-2 py-0.5 rounded-md border border-[var(--color-primary-100)]">
                  {student.rollNumber}
                </span>
              </div>
            </div>
          </div>

          {/* Details Grid */}
          <div className="grid grid-cols-2 gap-4 mt-6 pt-6 border-t border-[var(--color-border)]">
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-muted)] mb-1">Enrollment No.</p>
              <p className="text-sm font-mono font-semibold text-[var(--color-foreground)]">{student.enrollmentNumber}</p>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-muted)] mb-1">Admission Date</p>
              <p className="text-sm font-medium text-[var(--color-foreground)]">{new Date(student.admissionDate).toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-muted)] mb-1">Program</p>
              <p className="text-sm font-medium text-[var(--color-foreground)]">{student.program}</p>
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--color-muted)] mb-1">Batch</p>
              <p className="text-sm font-medium text-[var(--color-foreground)]">{student.batch}</p>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 sm:px-8 py-4 bg-[var(--color-surface-2)] border-t border-[var(--color-border)] flex items-center justify-between">
          <button
            onClick={resetForm}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-primary-500)] hover:text-[var(--color-primary-600)] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Verify Another
          </button>
          <p className="text-[10px] text-[var(--color-muted)] font-medium">
            Verified by {COLLEGE_NAME}
          </p>
        </div>
      </div>
    </div>
  );
}
