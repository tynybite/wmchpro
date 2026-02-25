import { Calendar, CreditCard, FileText, Bell } from 'lucide-react';

function QuickCard({ title, description, icon, href }: { title: string; description: string; icon: React.ReactNode; href: string }) {
  return (
    <a
      href={href}
      className="bg-surface rounded-xl border border-border p-5 hover:shadow-card transition-shadow duration-300 group"
    >
      <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center text-primary-500 mb-3 group-hover:bg-primary-500 group-hover:text-white transition-colors">
        {icon}
      </div>
      <h3 className="font-semibold text-sm text-foreground">{title}</h3>
      <p className="text-xs text-muted mt-1">{description}</p>
    </a>
  );
}

export default function StudentDashboard() {
  return (
    <div>
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-foreground">Student Dashboard</h1>
        <p className="text-muted text-sm mt-1">Welcome back! Here&apos;s your overview.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-surface rounded-xl border border-border p-5">
          <p className="text-sm text-muted">Attendance</p>
          <p className="text-2xl font-display font-bold text-foreground mt-1">85%</p>
          <p className="text-xs text-success mt-1">Above minimum</p>
        </div>
        <div className="bg-surface rounded-xl border border-border p-5">
          <p className="text-sm text-muted">Pending Fees</p>
          <p className="text-2xl font-display font-bold text-foreground mt-1">₹0</p>
          <p className="text-xs text-success mt-1">All clear</p>
        </div>
        <div className="bg-surface rounded-xl border border-border p-5">
          <p className="text-sm text-muted">Last Exam</p>
          <p className="text-2xl font-display font-bold text-foreground mt-1">A+</p>
          <p className="text-xs text-muted mt-1">Internal Assessment</p>
        </div>
        <div className="bg-surface rounded-xl border border-border p-5">
          <p className="text-sm text-muted">Notices</p>
          <p className="text-2xl font-display font-bold text-foreground mt-1">3</p>
          <p className="text-xs text-warning mt-1">Unread</p>
        </div>
      </div>

      <h2 className="font-display font-semibold text-lg mb-4">Quick Access</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <QuickCard title="Attendance" description="View your attendance records" icon={<Calendar className="h-5 w-5" />} href="/student/attendance" />
        <QuickCard title="Pay Fees" description="View and pay pending fees" icon={<CreditCard className="h-5 w-5" />} href="/student/fees" />
        <QuickCard title="Results" description="Check exam results" icon={<FileText className="h-5 w-5" />} href="/student/results" />
        <QuickCard title="Notices" description="View college notices" icon={<Bell className="h-5 w-5" />} href="/student/notices" />
      </div>
    </div>
  );
}
