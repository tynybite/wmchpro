'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import {
  LayoutDashboard, BookOpen, ClipboardList, FileText,
  Bell, LogOut, Menu, X, Users,
} from 'lucide-react';
import Image from 'next/image';
import { cn } from '@wmchpro/ui';

const navItems = [
  { label: 'Dashboard', href: '/teacher', icon: <LayoutDashboard className="h-5 w-5" /> },
  { label: 'My Subjects', href: '/teacher/subjects', icon: <BookOpen className="h-5 w-5" /> },
  { label: 'Students', href: '/teacher/students', icon: <Users className="h-5 w-5" /> },
  { label: 'Attendance', href: '/teacher/attendance', icon: <ClipboardList className="h-5 w-5" /> },
  { label: 'Exams & Results', href: '/teacher/exams', icon: <FileText className="h-5 w-5" /> },
  { label: 'Notices', href: '/teacher/notices', icon: <Bell className="h-5 w-5" /> },
];

export default function TeacherSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tagline, setTagline] = useState<string>('');

  useEffect(() => {
    fetch('/api/v1/public/settings')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data && data.data.tagline) {
          setTagline(data.data.tagline);
        }
      })
      .catch(() => { /* ignore */ });
  }, []);

  const handleLogout = async () => {
    try { await fetch('/api/auth/logout', { method: 'POST' }); } catch { /* best effort */ }
    const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL ?? '';
    window.location.href = `${landingUrl}/login`;
  };

  const isActive = (href: string) => {
    if (href === '/teacher') return pathname === '/teacher';
    return pathname.startsWith(href);
  };

  return (
    <>
      <button
        className="lg:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-surface shadow-md border border-border"
        onClick={() => setMobileOpen(!mobileOpen)}
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {mobileOpen && (
        <div className="lg:hidden fixed inset-0 bg-black/40 z-40" onClick={() => setMobileOpen(false)} />
      )}

      <aside className={cn(
        'fixed top-0 left-0 h-dvh w-[260px] bg-surface border-r border-border flex flex-col z-40 transition-transform duration-300',
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
      )}>
        {/* Header */}
        <div className="flex items-center gap-3 px-4 h-16 shrink-0 border-b border-border">
          <div className="w-8 h-8 shrink-0 flex items-center justify-center">
            <Image src="/college.webp" alt="Logo" width={32} height={32} className="object-contain" />
          </div>
          <div className="overflow-hidden flex flex-col justify-center">
            <p className="font-display font-bold text-sm text-foreground truncate">WMCH</p>
            <p 
              className="text-[10px] text-muted capitalize leading-tight truncate pr-2" 
              title={tagline || `Teacher Portal`}
            >
              {tagline || `Teacher Portal`}
            </p>
          </div>
        </div>

        {/* Nav */}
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

        {/* Logout */}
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
