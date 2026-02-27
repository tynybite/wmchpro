'use client';

import { useState } from 'react';
import { clientApi } from '@/lib/api-client';
import { ClipboardCheck, Users, BookOpen, Calendar, AlertTriangle, CheckCircle, XCircle, Clock } from 'lucide-react';

interface Batch { id: string; name: string; }
interface Subject { id: string; name: string; code: string; programId: string; }

interface AttendanceRecord {
  id: string;
  studentId: string;
  subjectId: string;
  date: string;
  status: string;
  markedBy: string;
  student?: { profile: { fullName: string }; batch?: { name: string } };
  subject?: { name: string; code: string };
}

interface AttendanceStats {
  totalRecords: number;
  present: number;
  absent: number;
  late: number;
  attendanceRate: number;
  lowAttendanceStudents: { studentId: string; name: string; totalClasses: number; attended: number; rate: number }[];
}

interface StudentForMarking {
  id: string;
  profileId: string;
  rollNumber: string;
  profile: { fullName: string };
}

const STATUS_STYLES: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
  PRESENT: { bg: 'bg-emerald-50', text: 'text-emerald-700', icon: <CheckCircle className="w-3.5 h-3.5" /> },
  ABSENT: { bg: 'bg-red-50', text: 'text-red-700', icon: <XCircle className="w-3.5 h-3.5" /> },
  LATE: { bg: 'bg-amber-50', text: 'text-amber-700', icon: <Clock className="w-3.5 h-3.5" /> },
};

export function AttendanceManager({ batches, subjects }: { batches: Batch[]; subjects: Subject[] }) {
  const [tab, setTab] = useState<'records' | 'mark' | 'stats'>('records');

  // Records state
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [filterBatch, setFilterBatch] = useState('');
  const [filterSubject, setFilterSubject] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [recordsLoaded, setRecordsLoaded] = useState(false);

  // Mark attendance state
  const [markBatch, setMarkBatch] = useState('');
  const [markSubject, setMarkSubject] = useState('');
  const [markDate, setMarkDate] = useState(new Date().toISOString().split('T')[0]);
  const [studentsForMark, setStudentsForMark] = useState<StudentForMarking[]>([]);
  const [markStatuses, setMarkStatuses] = useState<Record<string, string>>({});
  const [markLoading, setMarkLoading] = useState(false);

  // Stats state
  const [stats, setStats] = useState<AttendanceStats | null>(null);
  const [statsBatch, setStatsBatch] = useState('');
  const [statsLoading, setStatsLoading] = useState(false);

  const loadRecords = async () => {
    setRecordsLoading(true);
    const params = new URLSearchParams({ limit: '100' });
    if (filterBatch) params.set('batchId', filterBatch);
    if (filterSubject) params.set('subjectId', filterSubject);
    if (filterDate) {
      params.set('dateFrom', filterDate);
      params.set('dateTo', filterDate);
    }
    const res = await clientApi.getPaginated<AttendanceRecord>(`/admin/attendance?${params.toString()}`);
    if (res.success && res.data) setRecords(res.data as any);
    setRecordsLoading(false);
    setRecordsLoaded(true);
  };

  const loadStudents = async (batchId: string) => {
    if (!batchId) return;
    const res = await clientApi.getPaginated<any>(`/admin/students?batchId=${batchId}&limit=200`);
    if (res.success && res.data) {
      const students = (res.data as any[]).map((s: any) => ({
        id: s.id,
        profileId: s.profileId,
        rollNumber: s.rollNumber,
        profile: s.profile,
      }));
      setStudentsForMark(students);
      const statuses: Record<string, string> = {};
      students.forEach((s: any) => { statuses[s.id] = 'PRESENT'; });
      setMarkStatuses(statuses);
    }
  };

  const handleBatchChange = (batchId: string) => {
    setMarkBatch(batchId);
    setMarkSubject('');
    if (batchId) loadStudents(batchId);
    else { setStudentsForMark([]); setMarkStatuses({}); }
  };

  const setAllStatus = (status: string) => {
    const updated: Record<string, string> = {};
    studentsForMark.forEach(s => { updated[s.id] = status; });
    setMarkStatuses(updated);
  };

  const handleMarkSubmit = async () => {
    if (!markBatch || !markSubject || !markDate) return;
    setMarkLoading(true);
    try {
      const studentRecords = Object.entries(markStatuses).map(([studentId, status]) => ({ studentId, status }));
      const res = await clientApi.post('/admin/attendance/bulk', {
        subjectId: markSubject,
        date: markDate,
        markedBy: 'admin',
        records: studentRecords,
      });
      if (res.success) alert(`Attendance marked for ${studentRecords.length} students.`);
    } catch (err) { console.error(err); }
    finally { setMarkLoading(false); }
  };

  const loadStats = async (batchId: string) => {
    setStatsLoading(true);
    const params = new URLSearchParams();
    if (batchId) params.set('batchId', batchId);
    const res = await clientApi.get<AttendanceStats>(`/admin/attendance/stats?${params.toString()}`);
    if (res.success && res.data) setStats(res.data);
    setStatsLoading(false);
  };

  return (
    <>
      {/* Tabs */}
      <div className="flex gap-1 bg-surface-2 rounded-lg p-1 w-fit">
        <button onClick={() => setTab('records')} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${tab === 'records' ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'}`}>
          Records
        </button>
        <button onClick={() => setTab('mark')} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${tab === 'mark' ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'}`}>
          Mark Attendance
        </button>
        <button onClick={() => { setTab('stats'); if (!stats) loadStats(''); }} className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${tab === 'stats' ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'}`}>
          Statistics
        </button>
      </div>

      {/* Records Tab */}
      {tab === 'records' && (
        <>
          <div className="flex items-center gap-3 flex-wrap">
            <select value={filterBatch} onChange={e => setFilterBatch(e.target.value)}
              className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
              <option value="">All Batches</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <select value={filterSubject} onChange={e => setFilterSubject(e.target.value)}
              className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
              <option value="">All Subjects</option>
              {subjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
            </select>
            <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)}
              className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
            <button onClick={loadRecords} className="px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors">
              Search
            </button>
          </div>

          <div className="bg-surface border border-border rounded-xl overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-surface-2">
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Student</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Subject</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Date</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-muted uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted uppercase tracking-wider">Batch</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recordsLoading ? (
                  <tr><td colSpan={5} className="px-4 py-12 text-center text-muted">Loading...</td></tr>
                ) : !recordsLoaded ? (
                  <tr><td colSpan={5} className="px-4 py-12 text-center text-muted">Select filters and click Search to load records.</td></tr>
                ) : records.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-12 text-center text-muted">No records found.</td></tr>
                ) : records.map(r => {
                  const style = STATUS_STYLES[r.status] || STATUS_STYLES.ABSENT;
                  return (
                    <tr key={r.id} className="hover:bg-surface-2/50 transition-colors">
                      <td className="px-4 py-3 text-sm font-medium text-foreground">{r.student?.profile?.fullName || '—'}</td>
                      <td className="px-4 py-3">
                        <span className="text-sm text-foreground">{r.subject?.name}</span>
                        <span className="text-xs text-muted ml-1.5 font-mono">{r.subject?.code}</span>
                      </td>
                      <td className="px-4 py-3 text-center text-sm text-muted">{new Date(r.date).toLocaleDateString()}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${style.bg} ${style.text}`}>
                          {style.icon} {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted">{r.student?.batch?.name || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Mark Attendance Tab */}
      {tab === 'mark' && (
        <>
          <div className="bg-surface border border-border rounded-xl p-5">
            <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4" /> Select Class
            </h3>
            <div className="flex items-end gap-3 flex-wrap">
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Batch</label>
                <select value={markBatch} onChange={e => handleBatchChange(e.target.value)}
                  className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="">Select batch</option>
                  {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Subject</label>
                <select value={markSubject} onChange={e => setMarkSubject(e.target.value)}
                  className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
                  <option value="">Select subject</option>
                  {subjects.map(s => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted mb-1">Date</label>
                <input type="date" value={markDate} onChange={e => setMarkDate(e.target.value)}
                  className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500" />
              </div>
            </div>
          </div>

          {studentsForMark.length > 0 && markSubject && (
            <div className="bg-surface border border-border rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-5 py-3 bg-surface-2/50 border-b border-border">
                <p className="text-sm text-muted">{studentsForMark.length} student(s)</p>
                <div className="flex items-center gap-2">
                  <button onClick={() => setAllStatus('PRESENT')} className="px-3 py-1.5 text-xs font-medium rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors">
                    All Present
                  </button>
                  <button onClick={() => setAllStatus('ABSENT')} className="px-3 py-1.5 text-xs font-medium rounded-md bg-red-50 text-red-700 hover:bg-red-100 transition-colors">
                    All Absent
                  </button>
                </div>
              </div>
              <div className="divide-y divide-border">
                {studentsForMark.map(s => (
                  <div key={s.id} className="flex items-center justify-between px-5 py-3 hover:bg-surface-2/30 transition-colors">
                    <div>
                      <span className="text-sm font-medium text-foreground">{s.profile.fullName}</span>
                      <span className="text-xs text-muted ml-2 font-mono">{s.rollNumber || 'No Roll No'}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {(['PRESENT', 'ABSENT', 'LATE'] as const).map(status => {
                        const style = STATUS_STYLES[status];
                        const isSelected = markStatuses[s.id] === status;
                        return (
                          <button key={status}
                            onClick={() => setMarkStatuses(prev => ({ ...prev, [s.id]: status }))}
                            className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                              isSelected ? `${style.bg} ${style.text} ring-2 ring-offset-1 ring-current` : 'bg-surface-2 text-muted hover:text-foreground'
                            }`}>
                            {style.icon} {status}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="px-5 py-4 bg-surface-2/50 border-t border-border flex justify-end">
                <button onClick={handleMarkSubmit} disabled={markLoading}
                  className="px-6 py-2.5 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 disabled:opacity-50 transition-colors">
                  {markLoading ? 'Submitting...' : 'Submit Attendance'}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Stats Tab */}
      {tab === 'stats' && (
        <>
          <div className="flex items-center gap-3">
            <select value={statsBatch} onChange={e => { setStatsBatch(e.target.value); loadStats(e.target.value); }}
              className="px-3 py-2 bg-surface-2 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary-500">
              <option value="">All Batches</option>
              {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </div>

          {statsLoading ? (
            <div className="text-center py-12 text-muted">Loading stats...</div>
          ) : stats ? (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-surface border border-border rounded-xl p-4">
                  <p className="text-xs text-muted font-medium uppercase tracking-wider">Total Records</p>
                  <p className="text-2xl font-bold text-foreground mt-1">{stats.totalRecords}</p>
                </div>
                <div className="bg-surface border border-border rounded-xl p-4">
                  <p className="text-xs text-muted font-medium uppercase tracking-wider">Attendance Rate</p>
                  <p className="text-2xl font-bold text-emerald-600 mt-1">{stats.attendanceRate}%</p>
                </div>
                <div className="bg-surface border border-border rounded-xl p-4">
                  <p className="text-xs text-muted font-medium uppercase tracking-wider">Present</p>
                  <p className="text-2xl font-bold text-emerald-600 mt-1">{stats.present}</p>
                </div>
                <div className="bg-surface border border-border rounded-xl p-4">
                  <p className="text-xs text-muted font-medium uppercase tracking-wider">Absent</p>
                  <p className="text-2xl font-bold text-red-600 mt-1">{stats.absent}</p>
                </div>
              </div>

              {/* Low Attendance Students */}
              {stats.lowAttendanceStudents.length > 0 && (
                <div className="bg-surface border border-border rounded-xl overflow-hidden">
                  <div className="px-5 py-3 bg-amber-50 border-b border-amber-200">
                    <h3 className="text-sm font-semibold text-amber-800 flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4" /> Low Attendance Students (Below 75%)
                    </h3>
                  </div>
                  <div className="divide-y divide-border">
                    {stats.lowAttendanceStudents.map(s => (
                      <div key={s.studentId} className="flex items-center justify-between px-5 py-3">
                        <span className="text-sm font-medium text-foreground">{s.name}</span>
                        <div className="flex items-center gap-4">
                          <span className="text-xs text-muted">{s.attended}/{s.totalClasses} classes</span>
                          <span className={`text-sm font-bold ${s.rate < 50 ? 'text-red-600' : 'text-amber-600'}`}>{s.rate}%</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-12 text-muted">Select a batch to view stats.</div>
          )}
        </>
      )}
    </>
  );
}
