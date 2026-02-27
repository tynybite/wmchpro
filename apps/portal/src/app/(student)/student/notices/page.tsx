import { NoticesFeed } from "@/components/ui/notices-feed";

export default function NoticesStudentPage() {
  return (
    <div className="max-w-4xl mx-auto pb-12">
      <h1 className="text-2xl font-display font-bold text-foreground mb-2">Notices</h1>
      <p className="text-muted text-sm mb-6">College announcements and updates.</p>
      
      <NoticesFeed />
    </div>
  );
}
