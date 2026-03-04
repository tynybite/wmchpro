import { useEffect, useState, useRef } from "react";
import { Bell, Loader2, CheckCircle2 } from "lucide-react";
import { clientApi } from "@/lib/api-client";
import { cn } from "@wmchpro/ui";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface NoticeFeedItem {
  id: string;
  title: string;
  publishedAt: string;
  creator: { fullName: string };
  isRead: boolean;
}

interface NotificationsDropdownProps {
  rolePath: string;
}

export function NotificationsDropdown({ rolePath }: NotificationsDropdownProps) {
  const [notices, setNotices] = useState<NoticeFeedItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const router = useRouter();

  // Load Unread Count on Mount
  useEffect(() => {
    fetch('/api/v1/notices/unread-count')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.data) {
          setUnreadCount(data.data.count);
        }
      })
      .catch(() => { /* ignore */ });

    const handleNoticeRead = () => setUnreadCount(prev => Math.max(0, prev - 1));
    window.addEventListener('notice-read', handleNoticeRead);

    return () => window.removeEventListener('notice-read', handleNoticeRead);
  }, []);

  // Handle click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch notices when dropdown opens
  useEffect(() => {
    if (isOpen) {
      const fetchLatestNotices = async () => {
        setLoading(true);
        const res = await clientApi.get<NoticeFeedItem[]>("/notices");
        if (res.success && res.data) {
          // Take top 5
          setNotices(res.data.slice(0, 5));
        }
        setLoading(false);
      };
      fetchLatestNotices();
    }
  }, [isOpen]);

  const handleNoticeClick = async (notice: NoticeFeedItem) => {
    // If unread, mark it as read
    if (!notice.isRead) {
      const res = await clientApi.post(`/notices/${notice.id}/read`, {});
      if (res.success) {
        setNotices(prev => prev.map(n => n.id === notice.id ? { ...n, isRead: true } : n));
        window.dispatchEvent(new CustomEvent('notice-read'));
      }
    }
    setIsOpen(false);
    router.push(`/${rolePath}/notices/${notice.id}`);
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "relative flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface",
          "hover:bg-surface-2 transition-colors cursor-pointer",
          isOpen && "bg-surface-2 ring-2 ring-primary-500 border-primary-500"
        )}
        title="Notifications"
      >
        <Bell className="h-4 w-4 text-muted hover:text-foreground transition-colors" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white shadow-sm ring-2 ring-surface">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-2 w-80 max-w-[calc(100vw-2rem)] bg-surface border border-border rounded-xl shadow-xl z-50 overflow-hidden flex flex-col">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface-2/50">
            <h3 className="font-semibold text-sm text-foreground">Notifications</h3>
            {unreadCount > 0 && (
              <span className="text-xs bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-400 px-2 py-0.5 rounded-full font-medium">
                {unreadCount} new
              </span>
            )}
          </div>

          <div className="max-h-[320px] overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-muted" />
              </div>
            ) : notices.length === 0 ? (
              <div className="py-8 text-center px-4">
                <Bell className="w-8 h-8 text-muted mx-auto mb-2 opacity-20" />
                <p className="text-sm text-foreground font-medium">No notifications yet</p>
                <p className="text-xs text-muted mt-1">When you get updates, they&apos;ll appear here.</p>
              </div>
            ) : (
              <div className="flex flex-col divide-y divide-border">
                {notices.map((notice) => (
                  <button
                    key={notice.id}
                    onClick={() => handleNoticeClick(notice)}
                    className={cn(
                      "flex flex-col text-left px-4 py-3 hover:bg-surface-2 transition-colors focus:outline-none focus:bg-surface-2",
                      !notice.isRead && "bg-primary-50/50 dark:bg-primary-900/10"
                    )}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <span className={cn(
                        "text-sm line-clamp-2 leading-snug",
                        !notice.isRead ? "font-semibold text-foreground" : "font-medium text-muted-foreground"
                      )}>
                        {notice.title}
                      </span>
                      {!notice.isRead && (
                        <span className="flex-shrink-0 w-2 h-2 rounded-full bg-primary-500 mt-1.5" />
                      )}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-muted w-full mt-1">
                      <span className="truncate">From {notice.creator.fullName}</span>
                      <span className="flex-shrink-0 ml-2">
                        {new Date(notice.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="p-2 border-t border-border bg-surface-2/30">
            <Link
              href={`/${rolePath}/notices`}
              onClick={() => setIsOpen(false)}
              className="block w-full py-2 text-center text-xs font-medium text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 hover:bg-surface rounded-lg transition-colors"
            >
              View all notices
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
