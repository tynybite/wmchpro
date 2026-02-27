'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2, ArrowLeft, Calendar, User, CheckCircle2 } from 'lucide-react';
import { clientApi } from '@/lib/api-client';
import Link from 'next/link';

interface NoticeDetail {
  id: string;
  title: string;
  content: string;
  publishedAt: string;
  creator: { fullName: string };
  isRead: boolean;
}

export default function NoticeDetailPage() {
  const params = useParams();
  const router = useRouter();
  const noticeId = params.id as string;
  
  const [notice, setNotice] = useState<NoticeDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadNotice() {
      try {
        const res = await clientApi.get<NoticeDetail>(`/notices/${noticeId}`);
        if (res.success && res.data) {
          setNotice(res.data);
          // Mark as read if not already read
          if (!res.data.isRead) {
            clientApi.post(`/notices/${noticeId}/read`, {}).then(() => {
              window.dispatchEvent(new CustomEvent('notice-read'));
            });
          }
        } else {
          setError(res.error || 'Notice not found');
        }
      } catch {
        setError('Network error');
      } finally {
        setLoading(false);
      }
    }
    if (noticeId) loadNotice();
  }, [noticeId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
      </div>
    );
  }

  if (error || !notice) {
    return (
      <div className="max-w-3xl mx-auto mt-8">
        <Link href="/student/notices" className="inline-flex items-center text-sm font-medium text-muted hover:text-foreground mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Notices
        </Link>
        <div className="bg-red-50 text-red-600 p-6 border border-red-200 rounded-xl text-center shadow-sm">
          {error || 'Notice not found or you do not have permission to view it.'}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-300">
      <Link href="/student/notices" className="inline-flex items-center text-sm font-medium text-muted hover:text-foreground transition-colors group">
        <ArrowLeft className="w-4 h-4 mr-2 group-hover:-translate-x-1 transition-transform" /> 
        Back to Notices
      </Link>

      <article className="bg-surface border border-border rounded-2xl p-6 sm:p-10 shadow-sm">
        <header className="border-b border-border pb-6 mb-6">
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-foreground leading-snug mb-4">
            {notice.title}
          </h1>
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted">
            <div className="flex items-center gap-1.5 bg-surface-2 px-2.5 py-1 rounded-md border border-border">
              <User className="w-4 h-4" />
              <span className="font-medium text-foreground">{notice.creator.fullName}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4" />
              <span>{new Date(notice.publishedAt).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</span>
            </div>
            {notice.isRead && (
              <div className="flex items-center gap-1.5 text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20 px-2 py-0.5 rounded text-xs font-semibold ml-auto sm:ml-0">
                <CheckCircle2 className="w-3.5 h-3.5" /> Read
              </div>
            )}
          </div>
        </header>

        <div 
          className="prose prose-sm sm:prose-base max-w-none text-foreground prose-a:text-primary-600 hover:prose-a:text-primary-700 prose-img:rounded-xl"
          dangerouslySetInnerHTML={{ __html: notice.content }} 
        />
      </article>
    </div>
  );
}
