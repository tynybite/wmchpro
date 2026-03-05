import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import AdminSidebar from './_components/admin-sidebar';
import { SidebarProvider } from './_components/sidebar-context';
import { AdminMainContent } from './_components/admin-main-content';
import SessionManager from '@/components/SessionManager';

export const metadata: Metadata = {
  title: 'Admin — WMCH Pro',
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const token = cookieStore.get('access_token')?.value;

  if (!token) {
    redirect('/login');
  }

  // Verify user has admin-level role
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    const role = payload.role as string;

    if (role === 'STUDENT') redirect('/student');
    if (role === 'TEACHER') redirect('/teacher');
    // ADMIN and MODERATOR can access /admin/* routes
    // (Middleware restricts MODERATOR to specific admin pages)
  } catch {
    redirect('/login');
  }

  return (
    <SidebarProvider>
      <div className="min-h-dvh bg-surface">
        <AdminSidebar />
        <AdminMainContent>{children}</AdminMainContent>
        <SessionManager />
      </div>
    </SidebarProvider>
  );
}
