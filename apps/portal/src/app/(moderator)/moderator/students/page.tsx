'use client';

import { useEffect, useState } from 'react';
import { GraduationCap, Search } from 'lucide-react';

interface StudentRow {
  id: string;
  enrollmentNumber: string;
  rollNumber: string | null;
  admissionDate: string;
  profile: { fullName: string; phone: string | null };
  batch: { name: string } | null;
  program: { name: string; shortName: string } | null;
}

export default function ModeratorStudentsPage() {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetch('/api/v1/admin/students')
      .then((r) => r.json())
      .then((res) => { if (res.success) setStudents(res.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = students.filter((s) =>
    s.profile.fullName.toLowerCase().includes(search.toLowerCase()) ||
    s.enrollmentNumber.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-surface-2 rounded animate-pulse" />
        {[1, 2, 3, 4].map((i) => <div key={i} className="h-16 bg-surface-2 rounded-xl animate-pulse" />)}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground">Students</h1>
        <p className="text-muted text-sm mt-1">View enrolled students (read-only).</p>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by name or enrollment number..."
          className="w-full h-10 pl-10 pr-4 border border-border rounded-lg text-sm bg-surface focus:outline-none focus:ring-2 focus:ring-primary-300"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <GraduationCap className="h-12 w-12 text-muted mx-auto mb-4" />
          <p className="text-foreground font-medium">No Students Found</p>
          <p className="text-sm text-muted mt-1">{search ? 'Try a different search term.' : 'No students are enrolled yet.'}</p>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="grid grid-cols-[1fr_1fr_auto_auto] gap-4 px-4 py-2.5 bg-surface text-xs font-medium text-muted border-b border-border">
            <span>Student</span>
            <span>Enrollment</span>
            <span>Program</span>
            <span>Batch</span>
          </div>
          <div className="divide-y divide-border">
            {filtered.map((s) => (
              <div key={s.id} className="grid grid-cols-[1fr_1fr_auto_auto] gap-4 px-4 py-3 items-center hover:bg-surface/50 transition-colors">
                <div>
                  <p className="text-sm font-medium text-foreground">{s.profile.fullName}</p>
                  <p className="text-xs text-muted">{s.profile.phone || '—'}</p>
                </div>
                <span className="text-sm text-foreground font-mono">{s.enrollmentNumber}</span>
                <span className="text-xs font-medium bg-primary-50 text-primary-600 px-2 py-1 rounded-md">
                  {s.program?.shortName || '—'}
                </span>
                <span className="text-xs text-muted">{s.batch?.name || '—'}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
