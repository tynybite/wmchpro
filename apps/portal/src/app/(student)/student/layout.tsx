import type { Metadata } from 'next';
import StudentSidebar from './_components/student-sidebar';

export const metadata: Metadata = {
  title: 'Student Portal — WMCH Pro',
};

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-surface">
      <StudentSidebar />
      <main className="lg:ml-[260px]">
        <div className="p-6 lg:p-8 pt-16 lg:pt-8">
          {children}
        </div>
      </main>
    </div>
  );
}
