'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import {
  LayoutDashboard, Users, FileText, GraduationCap,
  BookUser, Newspaper, Bell, Tag, CreditCard,
  Settings, LogOut, Menu, X, Target, ChevronLeft, ChevronRight,
  Calendar, BookOpen,
} from 'lucide-react';
import Image from 'next/image';
import { cn } from '@wmchpro/ui';
import { useSidebar } from './sidebar-context';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  permission?: string;
}

const navItems: NavItem[] = [
  { label: 'Dashboard', href: '/admin', icon: <LayoutDashboard className="h-5 w-5" /> },
  { label: 'Leads', href: '/admin/leads', icon: <Target className="h-5 w-5" />, permission: 'leads:read' },
  { label: 'Applications', href: '/admin/applications', icon: <FileText className="h-5 w-5" />, permission: 'applications:read' },
  { label: 'Students', href: '/admin/students', icon: <GraduationCap className="h-5 w-5" />, permission: 'students:read' },
  { label: 'Faculty', href: '/admin/faculty', icon: <BookUser className="h-5 w-5" />, permission: 'faculty:read' },
  { label: 'News', href: '/admin/news', icon: <Newspaper className="h-5 w-5" />, permission: 'news:write' },
  { label: 'Notices', href: '/admin/notices', icon: <Bell className="h-5 w-5" />, permission: 'notices:write' },
  { label: 'Timetable', href: '/admin/timetable', icon: <Calendar className="h-5 w-5" />, permission: 'timetable:read' },
  { label: 'Batches', href: '/admin/batches', icon: <Users className="h-5 w-5" />, permission: 'batches:read' },
  { label: 'Subjects', href: '/admin/subjects', icon: <BookOpen className="h-5 w-5" />, permission: 'subjects:read' },
  { label: 'Coupons', href: '/admin/coupons', icon: <Tag className="h-5 w-5" />, permission: 'coupons:read' },
  { label: 'Payments', href: '/admin/payments', icon: <CreditCard className="h-5 w-5" />, permission: 'payments:read' },
  { label: 'Settings', href: '/admin/settings', icon: <Settings className="h-5 w-5" />, permission: 'settings:read' },
  { label: 'Profile', href: '/admin/profile', icon: <Users className="h-5 w-5" /> },
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { collapsed, toggle: toggleCollapse } = useSidebar();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userRole, setUserRole] = useState<string>('ADMIN');

  useEffect(() => {
    // Read role from JWT cookie
    const token = document.cookie.match(/access_token=([^;]+)/)?.[1];
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUserRole(payload.role);
      } catch { /* ignore */ }
    }
  }, []);

  // Filter nav items based on role permissions
  const visibleItems = navItems.filter((item) => {
    if (!item.permission) return true;
    if (userRole === 'ADMIN') return true;
    if (userRole === 'MODERATOR') {
      return ['leads:read', 'applications:read', 'students:read'].includes(item.permission);
    }
    return false;
  });

  const handleLogout = () => {
    document.cookie = 'access_token=; path=/; max-age=0';
    document.cookie = 'refresh_token=; path=/; max-age=0';
    const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL || 'http://localhost:4321';
    window.location.href = `${landingUrl}/login`;
  };

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin';
    return pathname.startsWith(href);
  };

  const sidebarContent = (
    <>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 py-5 border-b border-border">
        <div className="w-10 h-10 shrink-0 flex items-center justify-center">
          <Image src="/logo.png" alt="Logo" width={40} height={40} className="object-contain" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden">
            <p className="font-display font-bold text-sm text-foreground truncate">WMCH Pro</p>
            <p className="text-xs text-muted capitalize">{userRole.toLowerCase()} panel</p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto custom-scrollbar">
        {visibleItems.map((item) => (
          <a
            key={item.href}
            href={item.href}
            onClick={(e) => { e.preventDefault(); router.push(item.href); setMobileOpen(false); }}
            className={cn(
              'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
              isActive(item.href)
                ? 'bg-primary-500 text-white shadow-sm'
                : 'text-muted hover:text-foreground hover:bg-surface-2',
              collapsed && 'justify-center px-2',
            )}
            title={collapsed ? item.label : undefined}
          >
            {item.icon}
            {!collapsed && <span>{item.label}</span>}
          </a>
        ))}
      </nav>

      {/* Bottom */}
      <div className="border-t border-border p-3 space-y-1">
        <button
          onClick={handleLogout}
          className={cn(
            'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium w-full text-error/80 hover:text-error hover:bg-error/5 transition-colors',
            collapsed && 'justify-center px-2',
          )}
        >
          <LogOut className="h-5 w-5" />
          {!collapsed && <span>Sign Out</span>}
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile toggle */}
      <button
        className="lg:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-white shadow-md border border-border"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/40 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed top-0 left-0 h-dvh bg-white border-r border-border flex flex-col z-40 transition-all duration-300',
          collapsed ? 'w-[68px]' : 'w-[260px]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        {sidebarContent}

        {/* Collapse toggle (desktop) */}
        <button
          className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 rounded-full bg-white border border-border shadow-sm items-center justify-center hover:bg-surface-2 transition-colors"
          onClick={toggleCollapse}
        >
          {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
        </button>
      </aside>
    </>
  );
}
