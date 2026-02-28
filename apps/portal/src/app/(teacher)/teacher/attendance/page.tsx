'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { Check, Save, Loader2, BookOpen, Users, Clock, MapPin, ChevronDown, CalendarDays, Search } from 'lucide-react';
import Image from 'next/image';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';
function resolveAvatarUrl(url: string) {
  if (url.startsWith('/api/') || url.startsWith('http')) return url;
  return `${API_URL}${url}`;
}

type Status = 'PRESENT' | 'ABSENT';

interface StudentRow {
  studentId: string;
  rollNumber: string | null;
  name: string;
  avatarUrl: string | null;
  enrollmentNumber: string;
  status: Status;
}

interface ClassInfo {
  timetableEntryId: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  batchId: string;
  batchName: string;
  programName?: string;
  programShort?: string;
  startTime: string;
  endTime: string;
  room: string | null;
}

interface SubjectOption {
  id: string;
  name: string;
  code: string;
  batches: { id: string; name: string }[];
}

export default function TeacherAttendancePage() {
  const [mode, setMode] = useState<'auto' | 'manual'>('auto');
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Auto state
  const [currentClass, setCurrentClass] = useState<ClassInfo | null>(null);
  const [todayClasses, setTodayClasses] = useState<ClassInfo[]>([]);

  // Manual state
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedBatch, setSelectedBatch] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);

  // Shared state
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Default all students to ABSENT on data load
  const setStudentsWithDefault = (data: any[]) => {
    const sorted = [...data]
      .sort((a, b) => {
        const ra = a.rollNumber || '';
        const rb = b.rollNumber || '';
        return ra.localeCompare(rb, undefined, { numeric: true });
      })
      .map((s) => ({ ...s, status: s.status || 'ABSENT' }));
    setStudents(sorted);
  };

  useEffect(() => {
    setLoading(true);
    fetch('/api/v1/teacher/attendance/current-class')
      .then((r) => r.json())
      .then((res) => {
        if (res.success && res.data) {
          setCurrentClass(res.data.currentClass);
          setTodayClasses(res.data.todayClasses || []);
          if (res.data.students) setStudentsWithDefault(res.data.students);
          if (!res.data.currentClass) setMode('manual');
        } else {
          setMode('manual');
        }
      })
      .catch(() => setMode('manual'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (mode === 'manual') {
      fetch('/api/v1/teacher/subjects')
        .then((r) => r.json())
        .then((res) => { if (res.success) setSubjects(res.data); })
        .catch(() => {});
    }
  }, [mode]);

  const batches = subjects.find((s) => s.id === selectedSubject)?.batches || [];

  const loadManualAttendance = useCallback(async () => {
    if (!selectedSubject || !selectedBatch) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/teacher/attendance?subjectId=${selectedSubject}&batchId=${selectedBatch}&date=${date}`);
      const data = await res.json();
      if (data.success) setStudentsWithDefault(data.data);
    } catch { /* ignore */ }
    setLoading(false);
  }, [selectedSubject, selectedBatch, date]);

  useEffect(() => {
    if (mode === 'manual') loadManualAttendance();
  }, [loadManualAttendance, mode]);

  const switchClass = (cls: ClassInfo) => {
    setCurrentClass(cls);
    setMode('auto');
    setLoading(true);
    fetch(`/api/v1/teacher/attendance?subjectId=${cls.subjectId}&batchId=${cls.batchId}&date=${new Date().toISOString().split('T')[0]}`)
      .then((r) => r.json())
      .then((res) => { if (res.success) setStudentsWithDefault(res.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  const togglePresent = (studentId: string) => {
    setStudents((prev) =>
      prev.map((s) => {
        if (s.studentId !== studentId) return s;
        return { ...s, status: s.status === 'PRESENT' ? 'ABSENT' : 'PRESENT' };
      })
    );
    setSaved(false);
  };

  const markAll = (status: Status) => {
    setStudents((prev) => prev.map((s) => ({ ...s, status })));
    setSaved(false);
  };

  const handleSave = async () => {
    const subjectId = mode === 'auto' ? currentClass?.subjectId : selectedSubject;
    const batchId = mode === 'auto' ? currentClass?.batchId : selectedBatch;
    const d = mode === 'auto' ? new Date().toISOString().split('T')[0] : date;
    if (!subjectId || !batchId) return;

    const records = students.map((s) => ({ studentId: s.studentId, status: s.status }));
    if (records.length === 0) return;

    setSaving(true);
    try {
      const res = await fetch('/api/v1/teacher/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subjectId, batchId, date: d, records }),
      });
      const data = await res.json();
      if (data.success) setSaved(true);
    } catch { /* ignore */ }
    setSaving(false);
  };

  const presentCount = students.filter((s) => s.status === 'PRESENT').length;
  const absentCount = students.filter((s) => s.status === 'ABSENT').length;

  // Filtered by search
  const filteredStudents = useMemo(() => {
    if (!searchQuery.trim()) return students;
    const q = searchQuery.toLowerCase();
    return students.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        (s.rollNumber && s.rollNumber.toLowerCase().includes(q)) ||
        s.enrollmentNumber.toLowerCase().includes(q)
    );
  }, [students, searchQuery]);

  if (loading && students.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-6 h-6 animate-spin text-muted" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">Attendance</h1>
          <p className="text-muted text-sm mt-1">Tap a student card to mark present.</p>
        </div>
        <div className="flex items-center gap-1 bg-surface-2/60 rounded-xl p-1 border border-border/40">
          <button onClick={() => setMode('auto')} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${mode === 'auto' ? 'bg-foreground text-background shadow-sm' : 'text-muted hover:text-foreground'}`}>Auto</button>
          <button onClick={() => setMode('manual')} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${mode === 'manual' ? 'bg-foreground text-background shadow-sm' : 'text-muted hover:text-foreground'}`}>Manual</button>
        </div>
      </div>

      {/* Today's classes strip */}
      {mode === 'auto' && todayClasses.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {todayClasses.map((cls) => {
            const isActive = currentClass?.timetableEntryId === cls.timetableEntryId;
            return (
              <button key={cls.timetableEntryId} onClick={() => switchClass(cls)} className={`shrink-0 flex items-center gap-2.5 px-4 py-2.5 rounded-xl border text-left transition-all ${isActive ? 'bg-foreground text-background border-foreground shadow-sm' : 'bg-surface border-border hover:bg-surface-2 text-foreground'}`}>
                <div>
                  <p className={`text-xs font-semibold ${isActive ? '' : 'text-foreground'}`}>{cls.subjectName}</p>
                  <p className={`text-[10px] ${isActive ? 'text-background/60' : 'text-muted'}`}>{cls.startTime} – {cls.endTime} · {cls.batchName}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Auto: no classes */}
      {mode === 'auto' && !currentClass && !loading && (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <CalendarDays className="w-10 h-10 mx-auto text-muted mb-3" />
          <p className="text-foreground font-medium">No classes scheduled today</p>
          <p className="text-sm text-muted mt-1">Switch to manual mode to mark attendance for any class.</p>
        </div>
      )}

      {/* Auto: class header */}
      {mode === 'auto' && currentClass && (
        <div className="bg-surface border border-border rounded-xl p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-11 h-11 rounded-xl bg-foreground/5 flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-foreground" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-foreground">{currentClass.subjectName}</h2>
                <div className="flex items-center gap-3 text-xs text-muted mt-0.5">
                  <span className="flex items-center gap-1"><Users className="w-3 h-3" />{currentClass.batchName}</span>
                  <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{currentClass.startTime} – {currentClass.endTime}</span>
                  {currentClass.room && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{currentClass.room}</span>}
                </div>
              </div>
            </div>
            <span className="text-xs font-mono px-2.5 py-1 rounded-md bg-foreground/5 text-muted">{currentClass.subjectCode}</span>
          </div>
        </div>
      )}

      {/* Manual filters */}
      {mode === 'manual' && (
        <div className="bg-surface border border-border rounded-xl p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Subject</label>
              <div className="relative">
                <select value={selectedSubject} onChange={(e) => { setSelectedSubject(e.target.value); setSelectedBatch(''); }} className="w-full h-10 pl-3 pr-8 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300 appearance-none">
                  <option value="">Select subject</option>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Batch</label>
              <div className="relative">
                <select value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)} className="w-full h-10 pl-3 pr-8 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300 appearance-none" disabled={!selectedSubject}>
                  <option value="">Select batch</option>
                  {batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
                <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted pointer-events-none" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-muted mb-1.5">Date</label>
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full h-10 px-3 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300" />
            </div>
          </div>
        </div>
      )}

      {/* Student Cards */}
      {students.length > 0 && (
        <div className="space-y-4">
          {/* Summary + search + bulk actions */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className="text-foreground">{students.length} students</span>
              <span className="text-emerald-600">✓ {presentCount}</span>
              <span className="text-rose-600">✗ {absentCount}</span>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              {/* Search */}
              <div className="relative flex-1 sm:flex-initial">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name or roll..."
                  className="w-full sm:w-48 h-8 pl-8 pr-3 border border-border rounded-lg text-xs bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300 placeholder:text-muted/60"
                />
              </div>
              <button onClick={() => markAll('PRESENT')} className="text-xs px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/50 transition-colors font-medium shrink-0">All Present</button>
              <button onClick={() => markAll('ABSENT')} className="text-xs px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200/50 transition-colors font-medium shrink-0">All Absent</button>
            </div>
          </div>

          {/* Tap-to-toggle card grid */}
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
            {filteredStudents.map((s) => {
              const isPresent = s.status === 'PRESENT';

              return (
                <button
                  key={s.studentId}
                  onClick={() => togglePresent(s.studentId)}
                  className={`group relative rounded-2xl overflow-hidden border transition-all duration-200 cursor-pointer hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.97] text-left ${
                    isPresent
                      ? 'border-emerald-400 shadow-md shadow-emerald-100/60'
                      : 'border-border/60 hover:border-border'
                  }`}
                >
                  {/* Photo — reduced height: ~aspect-[4/3.5] instead of 3/4 */}
                  <div className="aspect-[5/4] bg-surface-2 relative overflow-hidden">
                    {s.avatarUrl ? (
                      <Image
                        src={resolveAvatarUrl(s.avatarUrl)}
                        alt={s.name}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-surface-2 to-surface">
                        <span className="text-2xl font-bold text-muted/30">
                          {s.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()}
                        </span>
                      </div>
                    )}

                    {/* Green overlay when present */}
                    {isPresent && (
                      <div className="absolute inset-0 bg-emerald-500/20 flex items-center justify-center">
                        <div className="w-8 h-8 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg">
                          <Check className="w-5 h-5 text-white" strokeWidth={3} />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className={`px-2.5 py-2 transition-colors ${isPresent ? 'bg-emerald-50' : 'bg-surface'}`}>
                    <p className="text-[11px] font-semibold text-foreground truncate">{s.name}</p>
                    <p className="text-[10px] font-mono text-muted">{s.rollNumber || '—'}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {filteredStudents.length === 0 && searchQuery && (
            <div className="text-center py-8">
              <p className="text-sm text-muted">No students matching &quot;{searchQuery}&quot;</p>
            </div>
          )}

          {/* Save */}
          <div className="flex justify-end pt-2">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2.5 bg-foreground text-background rounded-xl text-sm font-semibold hover:bg-foreground/80 disabled:opacity-50 transition-all shadow-sm"
            >
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : saved ? 'Saved ✓' : 'Save Attendance'}
            </button>
          </div>
        </div>
      )}

      {!loading && mode === 'manual' && selectedSubject && selectedBatch && students.length === 0 && (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <p className="text-foreground font-medium">No Students Found</p>
          <p className="text-sm text-muted mt-1">This batch has no enrolled students.</p>
        </div>
      )}

      {mode === 'manual' && !selectedSubject && (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <p className="text-muted text-sm">Select a subject and batch to mark attendance.</p>
        </div>
      )}
    </div>
  );
}
