"use client";

import { useEffect, useState } from "react";
import { clientApi } from "@/lib/api-client";
import { Bell, Loader2, CheckCircle2 } from "lucide-react";

interface NoticeTarget {
  id: string;
  targetType: string;
  targetId: string | null;
}

interface NoticeFeedItem {
  id: string;
  title: string;
  content: string;
  publishedAt: string;
  creator: { fullName: string };
  targets: NoticeTarget[];
  isRead: boolean;
}

export function NoticesFeed() {
  const [notices, setNotices] = useState<NoticeFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const fetchNotices = async () => {
    setLoading(true);
    const res = await clientApi.get<NoticeFeedItem[]>("/notices");
    if (res.success && res.data) {
      setNotices(res.data);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchNotices();
  }, []);

  const handleExpand = async (notice: NoticeFeedItem) => {
    if (expandedId === notice.id) {
      setExpandedId(null);
      return;
    }
    
    setExpandedId(notice.id);

    // If unread, mark it as read
    if (!notice.isRead) {
      const res = await clientApi.post(`/notices/${notice.id}/read`, {});
      if (res.success) {
        setNotices(prev => prev.map(n => n.id === notice.id ? { ...n, isRead: true } : n));
        // Need to update global unread count if we have a context or event emitter for Topbar
        window.dispatchEvent(new CustomEvent('notice-read'));
      }
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-muted" />
      </div>
    );
  }

  if (notices.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-xl p-12 text-center text-muted">
        <Bell className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p className="text-lg font-medium text-foreground">No Notices</p>
        <p className="text-sm">You&apos;re all caught up!</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {notices.map((notice) => (
        <div 
          key={notice.id} 
          className={`bg-surface border transition-all rounded-xl overflow-hidden ${
            notice.isRead ? 'border-border' : 'border-primary-300 ring-1 ring-primary-100'
          }`}
        >
          <div 
            className="p-5 cursor-pointer hover:bg-surface-2 transition-colors flex items-start gap-4"
            onClick={() => handleExpand(notice)}
          >
            <div className={`mt-1 flex-shrink-0 w-2.5 h-2.5 rounded-full ${notice.isRead ? 'bg-transparent' : 'bg-primary-500'}`} />
            <div className="flex-1">
              <div className="flex items-center justify-between mb-1">
                <h3 className={`font-semibold ${notice.isRead ? 'text-foreground' : 'text-primary-950 font-bold'}`}>
                  {notice.title}
                </h3>
                <span className="text-xs text-muted whitespace-nowrap">
                  {new Date(notice.publishedAt).toLocaleDateString()}
                </span>
              </div>
              <div className="text-xs text-muted flex items-center gap-2">
                <span>By {notice.creator?.fullName}</span>
                {notice.isRead && (
                  <>
                    <span>•</span>
                    <span className="flex items-center gap-1 text-emerald-600"><CheckCircle2 className="w-3 h-3" /> Read</span>
                  </>
                )}
              </div>
            </div>
          </div>
          
          {expandedId === notice.id && (
            <div className="px-5 pb-5 pt-2 border-t border-border bg-surface/50">
              <div 
                className="prose prose-sm max-w-none text-foreground mt-3" 
                dangerouslySetInnerHTML={{ __html: notice.content }} 
              />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
