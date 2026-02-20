'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  LayoutDashboard, Calendar, CreditCard, FileText,
  Bell, User, IdCard, LogOut, Menu, X,
} from 'lucide-react';
import { cn } from '@wmchpro/ui';

const navItems = [
  { label: 'Dashboard', href: '/student', icon: <LayoutDashboard className="h-5 w-5" /> },
  { label: 'Attendance', href: '/student/attendance', icon: <Calendar className="h-5 w-5" /> },
  { label: 'Fees', href: '/student/fees', icon: <CreditCard className="h-5 w-5" /> },
  { label: 'Results', href: '/student/results', icon: <FileText className="h-5 w-5" /> },
  { label: 'Notices', href: '/student/notices', icon: <Bell className="h-5 w-5" /> },
  { label: 'Profile', href: '/student/profile', icon: <User className="h-5 w-5" /> },
  { label: 'ID Card', href: '/student/id-card', icon: <IdCard className="h-5 w-5" /> },
];

export default function StudentSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    document.cookie = 'access_token=; path=/; max-age=0';
    document.cookie = 'refresh_token=; path=/; max-age=0';
    const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL || 'http://localhost:4321';
    window.location.href = `${landingUrl}/login`;
  };

  const isActive = (href: string) => {
    if (href === '/student') return pathname === '/student';
    return pathname.startsWith(href);
  };

  return (
    <>
      <button
        className="lg:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-white shadow-md border border-border"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 bg-black/40 z-40" onClick={() => setMobileOpen(false)} />
      )}

      <aside className={cn(
        'fixed top-0 left-0 h-dvh w-[260px] bg-white border-r border-border flex flex-col z-40 transition-transform duration-300',
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      )}>
        {/* Logo */}
        <div className="flex items-center gap-3 px-4 py-5 border-b border-border">
          <div className="w-9 h-9 rounded-lg bg-primary-500 flex items-center justify-center">
            <span className="text-white font-display font-bold text-sm">W</span>
          </div>
          <div>
            <p className="font-display font-bold text-sm text-foreground">WMCH Pro</p>
            <p className="text-xs text-muted">Student Portal</p>
          </div>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-1">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={(e) => { e.preventDefault(); router.push(item.href); setMobileOpen(false); }}
              className={cn(
                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                isActive(item.href)
                  ? 'bg-primary-500 text-white shadow-sm'
                  : 'text-muted hover:text-foreground hover:bg-surface-2',
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </a>
          ))}
        </nav>

        <div className="border-t border-border p-3">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium w-full text-error/80 hover:text-error hover:bg-error/5 transition-colors"
          >
            <LogOut className="h-5 w-5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
