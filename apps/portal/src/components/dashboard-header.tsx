'use client';

import { useTheme } from 'next-themes';
import { usePathname } from 'next/navigation';
import { Sun, Moon, User, ChevronRight, Bell } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { cn } from '@wmchpro/ui';
import { NotificationsDropdown } from './notifications-dropdown';
import { useBreadcrumb } from './breadcrumb-provider';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '';

// Avatar URLs have two patterns:
// - Admin: /api/v1/auth/avatar/... (portal-relative, use as-is)
// - Faculty/Student: /uploads/... (API-relative, needs API_URL prefix)
function resolveAvatarUrl(url: string) {
  if (url.startsWith('/api/') || url.startsWith('http')) return url;
  return `${API_URL}${url}`;
}

export function DashboardHeader() {
  const { theme, setTheme } = useTheme();
  const pathname = usePathname();
  const { customTitles } = useBreadcrumb();
  const [mounted, setMounted] = useState(false);
  const [userName, setUserName] = useState<string>('Profile');
  const [userInitials, setUserInitials] = useState<string>('');
  const [userAvatar, setUserAvatar] = useState<string | null>(null);

  useEffect(() => {
    setMounted(true);
    // Fetch profile to get real-time avatar and name
    fetch('/api/v1/auth/me')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data && data.data.profile) {
          setUserName(data.data.profile.fullName || 'User');
          setUserAvatar(data.data.profile.avatarUrl);
          const initials = (data.data.profile.fullName || 'User')
            .split(' ')
            .map((n: string) => n[0])
            .join('')
            .substring(0, 2)
            .toUpperCase();
          setUserInitials(initials);
        } else {
          // Fallback to token decoded extraction if fetch fails
          const token = document.cookie.match(/access_token=([^;]+)/)?.[1];
          if (token) {
            try {
              const payload = JSON.parse(atob(token.split('.')[1]));
              if (payload.fullName) {
                setUserName(payload.fullName);
                setUserInitials(payload.fullName.charAt(0).toUpperCase());
              }
            } catch { /* ignore */ }
          }
        }
      })
      .catch(() => { /* fallback to token logic */ });
  }, []);

  // Determine role from pathname, e.g., /admin/... -> admin
  const segments = pathname.split('/').filter(Boolean);
  const rolePath = segments[0] || 'admin';
  const profileHref = `/${rolePath}/profile`;

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-border bg-surface/80 px-6 backdrop-blur lg:px-8 transition-colors">
      <div className="flex items-center gap-2 hidden lg:flex">
        <nav className="flex items-center text-sm font-medium text-muted">
          {segments.map((segment, index) => {
            const isLast = index === segments.length - 1;
            const href = '/' + segments.slice(0, index + 1).join('/');
            
            // Check if segment is a UUID (v4)
            const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(segment);
            
            // Resolve Title: 1. Custom string from context, 2. "Details" if UUID, 3. Capitalized path Segment
            const title = customTitles[segment] 
              ? customTitles[segment] 
              : isUUID 
                ? "Details" 
                : (segment.charAt(0).toUpperCase() + segment.slice(1).replace(/-/g, ' '));

            return (
              <div key={href} className="flex items-center">
                {index > 0 && <ChevronRight className="h-4 w-4 mx-1.5 opacity-50" />}
                {isLast ? (
                  <span className="text-foreground">{title}</span>
                ) : (
                  <Link href={href} className="hover:text-foreground transition-colors">
                    {title}
                  </Link>
                )}
              </div>
            );
          })}
        </nav>
      </div>
      
      {/* Mobile placeholder to push right content correctly */}
      <div className="flex lg:hidden"></div>

      <div className="flex items-center gap-3">
        {mounted && (
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className={cn(
              "flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface",
              "hover:bg-surface-2 transition-colors cursor-pointer"
            )}
            title="Toggle Theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        )}

        {mounted && (
          <NotificationsDropdown rolePath={rolePath} />
        )}

        <Link
          href={profileHref}
          className={cn(
            "flex items-center gap-2 rounded-lg border border-border bg-surface p-1 pr-3",
            "hover:bg-surface-2 transition-colors cursor-pointer"
          )}
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary-100 dark:bg-primary-900/30 overflow-hidden">
            {userAvatar ? (
              <Image src={resolveAvatarUrl(userAvatar)} alt={userName} width={32} height={32} className="w-full h-full object-cover" unoptimized />
            ) : userInitials ? (
              <span className="text-xs font-bold text-primary-600 dark:text-primary-400">{userInitials}</span>
            ) : (
              <User className="h-4 w-4 text-primary-600 dark:text-primary-400" />
            )}
          </div>
          <span className="text-sm font-semibold hidden sm:inline-block text-foreground">{userName}</span>
        </Link>
      </div>
    </header>
  );
}
