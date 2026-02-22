'use client';

import { useEffect, useState, useCallback } from 'react';
import { Check, X, Clock, Save } from 'lucide-react';

type Status = 'PRESENT' | 'ABSENT' | 'LATE' | null;

interface StudentRow {
  studentId: string;
  rollNumber: string | null;
  name: string;
  enrollmentNumber: string;
  status: Status;
}

interface SubjectOption {
  id: string;
  name: string;
  code: string;
  batches: { id: string; name: string }[];
}

export default function TeacherAttendancePage() {
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Load subjects on mount
  useEffect(() => {
    fetch('/api/v1/teacher/subjects')
      .then((r) => r.json())
      .then((res) => { if (res.success) setSubjects(res.data); })
      .catch(() => {});
  }, []);

  const batches = subjects.find((s) => s.id === selectedSubject)?.batches || [];

  const loadAttendance = useCallback(async () => {
    if (!selectedSubject || !selectedBatch) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/teacher/attendance?subjectId=${selectedSubject}&batchId=${selectedBatch}&date=${date}`);
      const data = await res.json();
      if (data.success) setStudents(data.data);
    } catch { /* ignore */ }
    setLoading(false);
  }, [selectedSubject, selectedBatch, date]);

  useEffect(() => { loadAttendance(); }, [loadAttendance]);

  const toggleStatus = (studentId: string, status: Status) => {
    setStudents((prev) =>
      prev.map((s) => s.studentId === studentId ? { ...s, status: s.status === status ? null : status } : s)
    );
    setSaved(false);
  };

  const markAll = (status: Status) => {
    setStudents((prev) => prev.map((s) => ({ ...s, status })));
    setSaved(false);
  };

  const handleSave = async () => {
    const records = students
      .filter((s) => s.status !== null)
      .map((s) => ({ studentId: s.studentId, status: s.status! }));

    if (records.length === 0) return;

    setSaving(true);
    try {
      const res = await fetch('/api/v1/teacher/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjectId: selectedSubject, batchId: selectedBatch, date, records }),
      });
      const data = await res.json();
      if (data.success) setSaved(true);
    } catch { /* ignore */ }
    setSaving(false);
  };

  const presentCount = students.filter((s) => s.status === 'PRESENT').length;
  const absentCount = students.filter((s) => s.status === 'ABSENT').length;
  const lateCount = students.filter((s) => s.status === 'LATE').length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground">Attendance</h1>
        <p className="text-muted text-sm mt-1">Mark attendance for your classes.</p>
      </div>

      {/* Filters */}
      <div className="bg-surface border border-border rounded-xl p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Subject</label>
            <select
              value={selectedSubject}
              onChange={(e) => { setSelectedSubject(e.target.value); setSelectedBatch(''); }}
              className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
            >
              <option value="">Select subject</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Batch</label>
            <select
              value={selectedBatch}
              onChange={(e) => setSelectedBatch(e.target.value)}
              className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
              disabled={!selectedSubject}
            >
              <option value="">Select batch</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-muted mb-1.5">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
            />
          </div>
        </div>
      </div>

      {/* Student List */}
      {students.length > 0 && (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          {/* Summary bar */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface">
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="text-foreground">{students.length} students</span>
              <span className="text-emerald-600">✓ {presentCount}</span>
              <span className="text-rose-600">✗ {absentCount}</span>
              <span className="text-amber-600">◑ {lateCount}</span>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => markAll('PRESENT')} className="text-xs px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors">All Present</button>
              <button onClick={() => markAll('ABSENT')} className="text-xs px-2.5 py-1 rounded-md bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors">All Absent</button>
            </div>
          </div>

          {/* Table */}
          <div className="divide-y divide-border">
            {students.map((s) => (
              <div key={s.studentId} className="flex items-center justify-between px-4 py-3 hover:bg-surface/50 transition-colors">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono text-muted w-16">{s.rollNumber || '—'}</span>
                  <span className="text-sm text-foreground">{s.name}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => toggleStatus(s.studentId, 'PRESENT')}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                      s.status === 'PRESENT' ? 'bg-emerald-500 text-white shadow-sm' : 'bg-surface text-muted hover:bg-emerald-50'
                    }`}
                    title="Present"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => toggleStatus(s.studentId, 'ABSENT')}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                      s.status === 'ABSENT' ? 'bg-rose-500 text-white shadow-sm' : 'bg-surface text-muted hover:bg-rose-50'
                    }`}
                    title="Absent"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => toggleStatus(s.studentId, 'LATE')}
                    className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                      s.status === 'LATE' ? 'bg-amber-500 text-white shadow-sm' : 'bg-surface text-muted hover:bg-amber-50'
                    }`}
                    title="Late"
                  >
                    <Clock className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Save */}
          <div className="px-4 py-3 border-t border-border bg-surface flex justify-end">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-primary-500 text-white rounded-lg text-sm font-medium hover:bg-primary-600 disabled:opacity-50 transition-all"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : saved ? 'Saved ✓' : 'Save Attendance'}
            </button>
          </div>
        </div>
      )}

      {!loading && selectedSubject && selectedBatch && students.length === 0 && (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <p className="text-foreground font-medium">No Students Found</p>
          <p className="text-sm text-muted mt-1">This batch has no enrolled students.</p>
        </div>
      )}

      {!selectedSubject && (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <p className="text-muted text-sm">Select a subject and batch to mark attendance.</p>
        </div>
      )}
    </div>
  );
}
