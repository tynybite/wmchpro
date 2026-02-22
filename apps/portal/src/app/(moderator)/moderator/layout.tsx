import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import ModeratorSidebar from './_components/moderator-sidebar';
import SessionManager from '@/components/SessionManager';
import { DashboardHeader } from '@/components/dashboard-header';

export const metadata: Metadata = {
  title: 'Moderator Panel — WMCH Pro',
};

export default async function ModeratorLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get('access_token')?.value;

  if (!token) {
    redirect('/login');
  }

  // Verify user has moderator role
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    const role = payload.role as string;

    if (role === 'ADMIN') redirect('/admin');
    if (role === 'STUDENT') redirect('/student');
    if (role === 'TEACHER') redirect('/teacher');
    // Only MODERATOR continues
  } catch {
    redirect('/login');
  }

  return (
    <div className="min-h-dvh bg-surface">
      <ModeratorSidebar />
      <main className="lg:ml-[260px] flex flex-col min-h-dvh">
        <DashboardHeader />
        <div className="flex-1 p-6 lg:p-8 pt-16 lg:pt-8">
          {children}
        </div>
      </main>
      <SessionManager />
    </div>
  );
}
