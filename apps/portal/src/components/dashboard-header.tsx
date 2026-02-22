'use client';

import { useTheme } from 'next-themes';
import { usePathname } from 'next/navigation';
import { Sun, Moon, User } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { cn } from '@wmchpro/ui';

export function DashboardHeader() {
  const { theme, setTheme } = useTheme();
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [userName, setUserName] = useState<string>('Profile');
  const [userInitials, setUserInitials] = useState<string>('');

  useEffect(() => {
    setMounted(true);
    // Read JWT from cookie to get user's full name
    const token = document.cookie.match(/access_token=([^;]+)/)?.[1];
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        if (payload.fullName) {
          setUserName(payload.fullName);
          const initials = payload.fullName
            .split(' ')
            .map((n: string) => n[0])
            .join('')
            .substring(0, 2)
            .toUpperCase();
          setUserInitials(initials);
        }
      } catch { /* ignore */ }
    }
  }, []);

  // Determine role from pathname, e.g., /admin/... -> admin
  const segments = pathname.split('/').filter(Boolean);
  const rolePath = segments[0] || 'admin';
  const profileHref = `/${rolePath}/profile`;

  return (
    <header className="sticky top-0 z-30 flex h-16 w-full items-center justify-between border-b border-border bg-surface/80 px-4 backdrop-blur lg:px-8 transition-colors">
      <div className="flex items-center gap-4 hidden lg:flex">
        {/* Placeholder for left content if needed */}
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

        <Link
          href={profileHref}
          className={cn(
            "flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-1.5",
            "hover:bg-surface-2 transition-colors cursor-pointer"
          )}
        >
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-100 dark:bg-primary-900/30 overflow-hidden">
            {userInitials ? (
              <span className="text-[10px] font-bold text-primary-600 dark:text-primary-400">{userInitials}</span>
            ) : (
              <User className="h-3.5 w-3.5 text-primary-600 dark:text-primary-400" />
            )}
          </div>
          <span className="text-sm font-medium hidden sm:inline-block">{userName}</span>
        </Link>
      </div>
    </header>
  );
}
