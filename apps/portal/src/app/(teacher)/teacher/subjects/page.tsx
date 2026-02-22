'use client';

import { useEffect, useState } from 'react';
import { BookOpen, Users } from 'lucide-react';

interface SubjectInfo {
  id: string;
  name: string;
  code: string;
  semester: number;
  credits: number;
  program: string;
  programShort: string;
  batches: { id: string; name: string; studentCount: number }[];
}

export default function TeacherSubjectsPage() {
  const [subjects, setSubjects] = useState<SubjectInfo[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/v1/teacher/subjects')
      .then((r) => r.json())
      .then((res) => { if (res.success) setSubjects(res.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-surface-2 rounded animate-pulse" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => <div key={i} className="h-44 bg-surface-2 rounded-xl animate-pulse" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground">My Subjects</h1>
        <p className="text-muted text-sm mt-1">{subjects.length} subject{subjects.length !== 1 ? 's' : ''} assigned to you.</p>
      </div>

      {subjects.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-12 text-center">
          <BookOpen className="h-12 w-12 text-muted mx-auto mb-4" />
          <p className="text-foreground font-medium">No Subjects Assigned</p>
          <p className="text-sm text-muted mt-1">Contact administration to get subjects assigned.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {subjects.map((subject) => (
            <div key={subject.id} className="bg-surface border border-border rounded-xl p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <h3 className="font-semibold text-foreground">{subject.name}</h3>
                  <p className="text-xs text-muted mt-0.5">{subject.code} · Sem {subject.semester} · {subject.credits} credits</p>
                </div>
                <span className="text-xs font-medium bg-primary-50 text-primary-600 px-2 py-1 rounded-md">
                  {subject.programShort}
                </span>
              </div>

              <div className="space-y-2 mt-4">
                {subject.batches.map((batch) => (
                  <div key={batch.id} className="flex items-center justify-between py-2 px-3 bg-surface rounded-lg">
                    <span className="text-sm text-foreground">{batch.name}</span>
                    <span className="flex items-center gap-1 text-xs text-muted">
                      <Users className="h-3.5 w-3.5" />
                      {batch.studentCount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
