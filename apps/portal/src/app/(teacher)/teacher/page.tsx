'use client';

import { useEffect, useState } from 'react';
import { BookOpen, Users, ClipboardList, FileText, ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface DashboardStats {
  facultyName: string;
  totalSubjects: number;
  totalStudents: number;
  totalBatches: number;
  attendanceMarkedToday: number;
  pendingExams: number;
}

export default function TeacherDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetch('/api/v1/teacher/dashboard')
      .then((r) => r.json())
      .then((res) => { if (res.success) setStats(res.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cards = stats ? [
    { label: 'My Subjects', value: stats.totalSubjects, icon: BookOpen, color: 'bg-sky-50 text-sky-600', href: '/teacher/subjects' },
    { label: 'Total Students', value: stats.totalStudents, icon: Users, color: 'bg-amber-50 text-amber-600', href: '/teacher/subjects' },
    { label: 'Attendance Today', value: stats.attendanceMarkedToday, icon: ClipboardList, color: 'bg-emerald-50 text-emerald-600', href: '/teacher/attendance' },
    { label: 'Pending Exams', value: stats.pendingExams, icon: FileText, color: 'bg-rose-50 text-rose-600', href: '/teacher/exams' },
  ] : [];

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 bg-surface-2 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-surface-2 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-display font-bold text-foreground">
          Welcome, {stats?.facultyName || 'Teacher'}
        </h1>
        <p className="text-muted text-sm mt-1">Here&apos;s your teaching overview for today.</p>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => (
          <button
            key={card.label}
            onClick={() => router.push(card.href)}
            className="bg-surface border border-border rounded-xl p-5 text-left hover:shadow-md transition-all duration-200 group cursor-pointer"
          >
            <div className="flex items-center justify-between mb-3">
              <div className={`w-10 h-10 rounded-lg ${card.color} flex items-center justify-center`}>
                <card.icon className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-muted opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            <p className="text-2xl font-bold text-foreground">{card.value}</p>
            <p className="text-sm text-muted mt-0.5">{card.label}</p>
          </button>
        ))}
      </div>

      {/* Quick Actions */}
      <div>
        <h2 className="text-lg font-display font-semibold text-foreground mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={() => router.push('/teacher/attendance')}
            className="flex items-center gap-3 p-4 bg-surface border border-border rounded-xl hover:border-primary-300 hover:shadow-sm transition-all text-left cursor-pointer"
          >
            <ClipboardList className="h-5 w-5 text-emerald-500" />
            <div>
              <p className="text-sm font-medium text-foreground">Mark Attendance</p>
              <p className="text-xs text-muted">Record today&apos;s attendance</p>
            </div>
          </button>
          <button
            onClick={() => router.push('/teacher/exams')}
            className="flex items-center gap-3 p-4 bg-surface border border-border rounded-xl hover:border-primary-300 hover:shadow-sm transition-all text-left cursor-pointer"
          >
            <FileText className="h-5 w-5 text-sky-500" />
            <div>
              <p className="text-sm font-medium text-foreground">Enter Results</p>
              <p className="text-xs text-muted">Update exam scores</p>
            </div>
          </button>
          <button
            onClick={() => router.push('/teacher/notices')}
            className="flex items-center gap-3 p-4 bg-surface border border-border rounded-xl hover:border-primary-300 hover:shadow-sm transition-all text-left cursor-pointer"
          >
            <BookOpen className="h-5 w-5 text-amber-500" />
            <div>
              <p className="text-sm font-medium text-foreground">Create Notice</p>
              <p className="text-xs text-muted">Post announcement</p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
}
