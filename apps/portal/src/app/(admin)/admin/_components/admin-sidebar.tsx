'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import {
  LayoutDashboard, Users, FileText, GraduationCap,
  BookUser, Newspaper, Bell, Tag, CreditCard,
  Settings, LogOut, Menu, X, Target, ChevronLeft, ChevronRight,
  ChevronDown, Calendar, BookOpen, Award, Inbox,
  Library, Wallet, ClipboardCheck, Trophy, IndianRupee, PercentSquare, BarChart3,
  Layers, Scale
} from 'lucide-react';
import Image from 'next/image';
import { cn } from '@wmchpro/ui';
import { useSidebar } from './sidebar-context';

interface SubItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

interface NavItem {
  label: string;
  href?: string;
  icon: React.ReactNode;
  permission?: string;
  subItems?: SubItem[];
}

interface NavGroup {
  category: string;
  items: NavItem[];
}

const navGroups: NavGroup[] = [
  {
    category: 'Overview',
    items: [
      { label: 'Dashboard', href: '/admin/dashboard', icon: <LayoutDashboard className="h-5 w-5" /> },
    ]
  },
  {
    category: 'Admissions',
    items: [
      { label: 'Leads', href: '/admin/leads', icon: <Inbox className="h-5 w-5" />, permission: 'leads:read' },
      { label: 'Applications', href: '/admin/applications', icon: <FileText className="h-5 w-5" />, permission: 'applications:read' },
      { label: 'Programs', href: '/admin/programs', icon: <Library className="h-5 w-5" />, permission: 'programs:read' },
      { label: 'Coupons', href: '/admin/coupons', icon: <Tag className="h-5 w-5" />, permission: 'coupons:read' },
    ]
  },
  {
    category: 'Academics',
    items: [
      {
        label: 'Academics',
        icon: <GraduationCap className="h-5 w-5" />,
        permission: 'students:read',
        subItems: [
          { label: 'Students', href: '/admin/students', icon: <Users className="h-4 w-4" /> },
          { label: 'Batches', href: '/admin/batches', icon: <Target className="h-4 w-4" /> },
          { label: 'Subjects', href: '/admin/subjects', icon: <BookOpen className="h-4 w-4" /> },
          { label: 'Exams', href: '/admin/exams', icon: <Award className="h-4 w-4" /> },
          { label: 'Results', href: '/admin/results', icon: <Trophy className="h-4 w-4" /> },
          { label: 'Exam Sessions', href: '/admin/exam-sessions', icon: <Layers className="h-4 w-4" /> },
          { label: 'Grade Scales', href: '/admin/grade-scales', icon: <Scale className="h-4 w-4" /> },
        ]
      },
      { label: 'Faculty', href: '/admin/faculty', icon: <BookUser className="h-5 w-5" />, permission: 'faculty:read' },
      { label: 'Attendance', href: '/admin/attendance', icon: <ClipboardCheck className="h-5 w-5" />, permission: 'attendance:read' },
      { label: 'Timetable', href: '/admin/timetable', icon: <Calendar className="h-5 w-5" />, permission: 'timetable:read' },
    ]
  },
  {
    category: 'Finance',
    items: [
      {
        label: 'Finance',
        icon: <Wallet className="h-5 w-5" />,
        permission: 'fees:read',
        subItems: [
          { label: 'Overview', href: '/admin/finance', icon: <IndianRupee className="h-4 w-4" /> },
          { label: 'Fee Accounts', href: '/admin/finance/fee-accounts', icon: <CreditCard className="h-4 w-4" /> },
          { label: 'Concessions', href: '/admin/finance/concessions', icon: <PercentSquare className="h-4 w-4" /> },
          { label: 'Reports', href: '/admin/finance/reports', icon: <BarChart3 className="h-4 w-4" /> },
          { label: 'Settings', href: '/admin/finance/settings', icon: <Settings className="h-4 w-4" /> },
        ]
      },
      { label: 'Payments', href: '/admin/payments', icon: <CreditCard className="h-5 w-5" />, permission: 'payments:read' },
    ]
  },
  {
    category: 'Administration',
    items: [
      { label: 'Users', href: '/admin/users', icon: <Users className="h-5 w-5" />, permission: 'users:read' },
      {
        label: 'Communication',
        icon: <Bell className="h-5 w-5" />,
        permission: 'notices:write',
        subItems: [
          { label: 'News', href: '/admin/news', icon: <Newspaper className="h-4 w-4" /> },
          { label: 'Notices', href: '/admin/notices', icon: <Bell className="h-4 w-4" /> },
        ]
      },
    ]
  },
  {
    category: 'System',
    items: [
      {
        label: 'Settings',
        icon: <Settings className="h-5 w-5" />,
        permission: 'settings:read',
        subItems: [
          { label: 'Branding', href: '/admin/settings/branding', icon: <Target className="h-4 w-4" /> },
        ]
      },
    ]
  }
];

export default function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { collapsed, toggle: toggleCollapse } = useSidebar();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [userRole, setUserRole] = useState<string>('ADMIN');
  const [expandedMenus, setExpandedMenus] = useState<Record<string, boolean>>({});
  const [tagline, setTagline] = useState<string>('');

  const toggleSubmenu = (label: string) => {
    setExpandedMenus((prev) => {
      const isCurrentlyOpen = prev[label] ?? false;
      return { ...prev, [label]: !isCurrentlyOpen };
    });
  };

  useEffect(() => {
    // Read role from JWT cookie
    const token = document.cookie.match(/access_token=([^;]+)/)?.[1];
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUserRole(payload.role);
      } catch { /* ignore */ }
    }

    // Fetch tagline from global settings
    fetch('/api/v1/public/settings')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data && data.data.tagline) {
          setTagline(data.data.tagline);
        }
      })
      .catch(() => { /* ignore */ });
  }, []);

  const handleLogout = () => {
    document.cookie = 'access_token=; path=/; max-age=0';
    document.cookie = 'refresh_token=; path=/; max-age=0';
    const landingUrl = process.env.NEXT_PUBLIC_LANDING_URL ?? '';
    window.location.href = `${landingUrl}/login`;
  };

  const isActive = (href: string) => {
    if (href === '/admin') return pathname === '/admin';
    return pathname.startsWith(href);
  };

  const sidebarContent = (
    <>
      {/* Logo */}
      <div className="flex items-center gap-3 px-4 h-16 shrink-0 border-b border-border">
        <div className="w-8 h-8 shrink-0 flex items-center justify-center">
          <Image src="/college.webp" alt="Logo" width={32} height={32} className="object-contain" />
        </div>
        {!collapsed && (
          <div className="overflow-hidden flex flex-col justify-center">
            <p className="font-display font-bold text-sm text-foreground truncate">WMCH</p>
            <p 
              className="text-[10px] text-muted capitalize leading-tight truncate pr-2" 
              title={tagline || `${userRole.toLowerCase()} Panel`}
            >
              {tagline || `${userRole.toLowerCase()} Panel`}
            </p>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 py-4 px-3 space-y-4 overflow-y-auto custom-scrollbar">
        {navGroups.map((group) => {
          // Filter out items user doesn't have permission for
          const visibleGroupItems = group.items.filter((item) => {
            if (!item.permission) return true;
            if (userRole === 'ADMIN') return true;
            if (userRole === 'MODERATOR') {
              return ['leads:read', 'applications:read', 'students:read'].includes(item.permission);
            }
            return false;
          });

          // Don't render empty groups
          if (visibleGroupItems.length === 0) return null;

          return (
            <div key={group.category} className="space-y-1">
              {/* Category Header */}
              {!collapsed && (
                <div className="px-3 py-1 mt-2 mb-1">
                  <p className="text-[0.6875rem] font-bold tracking-widest text-muted/60 uppercase">
                    {group.category}
                  </p>
                </div>
              )}
              {collapsed && (
                <div className="flex justify-center my-2">
                   <div className="w-4 h-[1px] bg-border rounded-full" />
                </div>
              )}

              {/* Items in Category */}
              {visibleGroupItems.map((item) => {
                const hasActiveSubItem = item.subItems?.some(sub => isActive(sub.href));
                const isExpanded = expandedMenus[item.label] !== undefined
                  ? expandedMenus[item.label]
                  : !!hasActiveSubItem;
                
                return (
                  <div key={item.label} className="space-y-1">
                    <a
                      href={item.href || '#'}
                      onClick={(e) => { 
                        e.preventDefault(); 
                        if (item.subItems) {
                          toggleSubmenu(item.label);
                        } else if (item.href) {
                          router.push(item.href); 
                          setMobileOpen(false); 
                        }
                      }}
                      className={cn(
                        'flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200',
                        (item.href && isActive(item.href)) || hasActiveSubItem
                          ? 'bg-primary-500 text-white shadow-sm'
                          : 'text-muted hover:text-foreground hover:bg-surface-2',
                        collapsed && 'justify-center px-2',
                      )}
                      title={collapsed ? item.label : undefined}
                    >
                      <div className="flex items-center gap-3">
                        {item.icon}
                        {!collapsed && <span>{item.label}</span>}
                      </div>
                      {!collapsed && item.subItems && (
                        <ChevronDown className={cn("h-4 w-4 transition-transform text-current opacity-70", isExpanded && "rotate-180")} />
                      )}
                    </a>
                    {!collapsed && item.subItems && isExpanded && (
                      <div className="pl-5 pr-3 space-y-0.5 mt-1 relative before:absolute before:left-5 before:top-2 before:bottom-2 before:w-[1px] before:bg-border/60">
                        {item.subItems.map((sub) => (
                          <a
                            key={sub.href}
                            href={sub.href}
                            onClick={(e) => {
                              e.preventDefault();
                              router.push(sub.href);
                              setMobileOpen(false);
                            }}
                            className={cn(
                              'flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors relative',
                              isActive(sub.href)
                                ? 'text-primary-600 font-medium bg-primary-50 before:absolute before:-left-0.5 before:top-1/2 before:-translate-y-1/2 before:w-1 before:h-4 before:bg-primary-500 before:rounded-r-md'
                                : 'text-muted hover:text-foreground hover:bg-surface-2'
                            )}
                          >
                            <span className={cn("shrink-0", isActive(sub.href) ? "text-primary-600" : "text-muted")}>
                               {sub.icon}
                            </span>
                            {sub.label}
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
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
        className="lg:hidden fixed top-4 left-4 z-50 p-2 rounded-lg bg-surface shadow-md border border-border"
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
          'fixed top-0 left-0 h-dvh bg-surface border-r border-border flex flex-col z-40 transition-all duration-300',
          collapsed ? 'w-[68px]' : 'w-[260px]',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        {sidebarContent}

        {/* Collapse toggle (desktop) */}
        <button
          className="hidden lg:flex absolute -right-3 top-20 w-6 h-6 rounded-full bg-surface border border-border shadow-sm items-center justify-center hover:bg-surface-2 transition-colors"
          onClick={toggleCollapse}
        >
          {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
        </button>
      </aside>
    </>
  );
}
