import type { Metadata } from 'next';
import AdminSidebar from './_components/admin-sidebar';
import { SidebarProvider } from './_components/sidebar-context';
import { AdminMainContent } from './_components/admin-main-content';

export const metadata: Metadata = {
  title: 'Admin — WMCH Pro',
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <div className="min-h-dvh bg-surface">
        <AdminSidebar />
        <AdminMainContent>{children}</AdminMainContent>
      </div>
    </SidebarProvider>
  );
}
