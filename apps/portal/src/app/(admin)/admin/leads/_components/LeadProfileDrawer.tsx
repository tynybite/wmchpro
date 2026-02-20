"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  X,
  Mail,
  Phone,
  Clock,
  Send,
  GraduationCap,
  MessageSquare,
  ArrowRight,
  StickyNote,
  Zap,
  Loader2,
  ExternalLink,
  Copy,
  Check,
} from "lucide-react";
import { Badge } from "@wmchpro/ui";
import { clientApi } from "@/lib/api-client";
import type { Lead, LeadActivity } from "@wmchpro/types";

// ── Helpers ──────────────────────────────────────────────────────────

const STATUS_META: Record<string, { bg: string; text: string; dot: string; label: string }> = {
  NEW:       { bg: "bg-sky-50",    text: "text-sky-700",    dot: "bg-sky-500",    label: "New Lead" },
  CONTACTED: { bg: "bg-amber-50",  text: "text-amber-700",  dot: "bg-amber-500",  label: "Contacted" },
  ADMITTED:  { bg: "bg-emerald-50",text: "text-emerald-700",dot: "bg-emerald-500",label: "Admitted" },
  REJECTED:  { bg: "bg-rose-50",   text: "text-rose-700",   dot: "bg-rose-500",   label: "Rejected" },
};

const ACTIVITY_ICON: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  note:          { icon: StickyNote,    color: "text-amber-600",   bg: "bg-amber-50" },
  status_change: { icon: ArrowRight,    color: "text-blue-600",    bg: "bg-blue-50" },
  email:         { icon: Mail,          color: "text-violet-600",  bg: "bg-violet-50" },
  call:          { icon: Phone,         color: "text-teal-600",    bg: "bg-teal-50" },
};

function relativeTime(dateStr: string): string {
  const now = Date.now();
  const then = new Date(dateStr).getTime();
  const diff = now - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}



// ── Copy Button ──────────────────────────────────────────────────────

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <button
      onClick={copy}
      className="opacity-0 group-hover/field:opacity-100 ml-auto p-1 rounded hover:bg-gray-100 transition-all"
      aria-label="Copy"
    >
      {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 text-gray-400" />}
    </button>
  );
}

// ── Main Component ───────────────────────────────────────────────────

interface Props {
  lead: Lead | null;
  onClose: () => void;
}

export function LeadProfileDrawer({ lead, onClose }: Props) {
  const [activities, setActivities] = useState<LeadActivity[]>([]);
  const [newNote, setNewNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!lead) return;
    const fetchActivities = async () => {
      const result = await clientApi.get<Lead & { activities: LeadActivity[] }>(`/leads/${lead.id}`);
      if (result.success && result.data) {
        setActivities(result.data.activities || []);
      }
    };
    fetchActivities();
  }, [lead]);

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim() || !lead) return;

    setIsSubmitting(true);
    const result = await clientApi.post<{ data: LeadActivity }>(`/leads/${lead.id}/activities`, {
      activityType: "note",
      content: newNote.trim(),
    });

    if (result.success && result.data) {
      setNewNote("");
      setActivities((prev) => [result.data!.data, ...prev]);
    }
    setIsSubmitting(false);
  };

  // Cmd+Enter to submit
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && newNote.trim()) {
      e.preventDefault();
      handleAddNote(e as any);
    }
  };

  if (!lead) return null;

  const statusMeta = STATUS_META[lead.status] || STATUS_META.NEW;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-gray-900/30 backdrop-blur-[2px] z-40 animate-in fade-in duration-200"
        onClick={onClose}
        aria-label="Close drawer"
      />

      {/* Drawer Panel */}
      <aside className="fixed inset-y-0 right-0 w-full md:w-[640px] lg:w-[700px] z-50 flex flex-col bg-white shadow-2xl shadow-gray-900/10 border-l border-gray-200/80 animate-in slide-in-from-right duration-300">

        {/* ── Top Bar ───────────────────────────────── */}
        <header className="flex items-center gap-4 px-6 py-4 border-b border-gray-100 bg-white/80 backdrop-blur-xl sticky top-0 z-10">
          {/* Avatar */}
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-gray-800 to-gray-600 text-white flex items-center justify-center font-semibold text-base shadow-sm shrink-0">
            {lead.name.charAt(0).toUpperCase()}
          </div>

          {/* Name + Status */}
          <div className="min-w-0 flex-1">
            <h2 className="text-[15px] font-semibold text-gray-900 truncate leading-tight">{lead.name}</h2>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md ${statusMeta.bg} ${statusMeta.text}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                {statusMeta.label}
              </span>
            </div>
          </div>

          {/* Close */}
          <button
            onClick={onClose}
            className="p-2 -mr-2 rounded-lg text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* ── Scrollable Body ───────────────────────── */}
        <div className="flex-1 overflow-y-auto">

          {/* Contact Card */}
          <div className="px-6 pt-5 pb-4">
            <div className="rounded-xl border border-gray-200/80 bg-gray-50/60 divide-y divide-gray-100">
              {/* Email */}
              <div className="group/field flex items-center gap-3 px-4 py-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center shrink-0">
                  <Mail className="w-4 h-4 text-blue-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-gray-400 leading-none mb-1">Email</p>
                  <a href={`mailto:${lead.email}`} className="text-sm text-gray-800 hover:text-blue-600 transition-colors truncate block">
                    {lead.email}
                  </a>
                </div>
                <CopyButton text={lead.email} />
              </div>

              {/* Phone */}
              <div className="group/field flex items-center gap-3 px-4 py-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center shrink-0">
                  <Phone className="w-4 h-4 text-emerald-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-gray-400 leading-none mb-1">Phone</p>
                  <a href={`tel:${lead.phone}`} className="text-sm text-gray-800 hover:text-emerald-600 transition-colors">
                    {lead.phone}
                  </a>
                </div>
                <CopyButton text={lead.phone} />
              </div>

              {/* Program Interest */}
              <div className="flex items-center gap-3 px-4 py-3">
                <div className="w-8 h-8 rounded-lg bg-violet-50 flex items-center justify-center shrink-0">
                  <GraduationCap className="w-4 h-4 text-violet-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-gray-400 leading-none mb-1">Program Interest</p>
                  <p className="text-sm font-medium text-gray-800">{lead.program}</p>
                </div>
              </div>

              {/* Captured */}
              <div className="flex items-center gap-3 px-4 py-3">
                <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4 text-gray-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-gray-400 leading-none mb-1">Captured</p>
                  <p className="text-sm text-gray-700">
                    {new Date(lead.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
                    <span className="text-gray-400 ml-1.5 text-xs">
                      {relativeTime(lead.createdAt)}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Divider */}
          <div className="px-6">
            <div className="flex items-center gap-3">
              <div className="flex-1 h-px bg-gray-200/70" />
              <span className="text-[10px] font-semibold uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
                <Zap className="w-3 h-3" /> Activity
              </span>
              <div className="flex-1 h-px bg-gray-200/70" />
            </div>
          </div>

          {/* Note Input */}
          <div className="px-6 pt-4 pb-2">
            <form onSubmit={handleAddNote} className="group">
              <div className="rounded-xl border border-gray-200 bg-white shadow-sm focus-within:border-gray-300 focus-within:shadow-md transition-all duration-200">
                <textarea
                  ref={textareaRef}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  onKeyDown={onKeyDown}
                  placeholder="Write a note, log a call…"
                  className="w-full text-sm border-none focus:ring-0 resize-none p-4 pb-2 bg-transparent placeholder-gray-400 text-gray-800 leading-relaxed"
                  rows={2}
                  aria-label="Add note"
                />
                <div className="flex items-center justify-between px-4 pb-3">
                  <span className="text-[10px] text-gray-400 select-none">
                    ⌘+Enter to submit
                  </span>
                  <button
                    type="submit"
                    disabled={isSubmitting || !newNote.trim()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-gray-900 text-white hover:bg-gray-800 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  >
                    {isSubmitting ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Send className="w-3 h-3" />
                    )}
                    Save
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Timeline */}
          <div className="px-6 pt-3 pb-8">
            {activities.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center mb-3">
                  <MessageSquare className="w-5 h-5 text-gray-400" />
                </div>
                <p className="text-sm font-medium text-gray-500">No activity yet</p>
                <p className="text-xs text-gray-400 mt-1">Notes and status changes will appear here.</p>
              </div>
            ) : (
              <div className="relative">
                {/* Vertical line */}
                <div className="absolute left-[15px] top-2 bottom-2 w-px bg-gradient-to-b from-gray-200 via-gray-100 to-transparent" />

                <div className="space-y-1">
                  {activities.map((activity) => {
                    const meta = ACTIVITY_ICON[activity.activityType] || ACTIVITY_ICON.note;
                    const Icon = meta.icon;
                    return (
                      <div key={activity.id} className="relative flex gap-3 py-2.5 group/item">
                        {/* Dot */}
                        <div className={`relative z-10 w-8 h-8 rounded-lg ${meta.bg} flex items-center justify-center shrink-0 ring-2 ring-white`}>
                          <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
                        </div>
                        {/* Card */}
                        <div className="flex-1 min-w-0 bg-white rounded-xl px-4 py-3 group-hover/item:shadow-sm transition-all duration-150">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                              {activity.activityType.replace("_", " ")}
                            </span>
                            <time className="text-[10px] text-gray-400 tabular-nums whitespace-nowrap">{relativeTime(activity.createdAt)}</time>
                          </div>
                          <p className="text-[13px] text-gray-700 leading-relaxed break-words whitespace-pre-wrap">
                            {activity.content}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
