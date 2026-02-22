import React from "react";
import { Inbox, User, Phone, Mail, Clock, CalendarDays, Zap, Loader2 } from "lucide-react";
import { Badge } from "@wmchpro/ui";
import type { Lead } from "@wmchpro/types";

function getShortProgramName(program: string): string {
  if (!program) return "";
  const p = program.toLowerCase();
  if (p.includes("bachelor")) return "B.E.M.S.";
  if (p.includes("master")) return "M.D.";
  if (p.includes("philosophy")) return "Ph.D.";
  if (p.includes("diploma")) return "D.E.M.S.";
  if (p.includes("certificate")) return "C.E.M.S.";
  if (program.length <= 10) return program;
  const match = program.match(/\(([^)]+)\)/);
  if (match) return match[1];
  return program;
}

interface Props {
  leads: Lead[];
  onSelectLead: (lead: Lead) => void;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
}

export function SmartInboxView({ leads, onSelectLead, hasMore, isLoadingMore, onLoadMore }: Props) {
  // Sort by newest first
  const sortedLeads = [...leads].sort((a, b) => {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });

  return (
    <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden flex flex-col h-[600px]">
      <div className="p-4 border-b border-border bg-surface-2 flex items-center justify-between">
        <h3 className="font-semibold text-foreground flex items-center gap-2">
          <Zap className="w-4 h-4 text-primary-500" />
          Smart Inbox
        </h3>
        <span className="text-xs font-medium text-muted bg-gray-200 px-2 py-1 rounded-full">
          {sortedLeads.length} Leads
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-2">
        {sortedLeads.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-muted">
            <Inbox className="w-12 h-12 mb-3 text-muted" />
            <p>No leads in your inbox.</p>
          </div>
        ) : (
          sortedLeads.map((lead) => (
            <div
              key={lead.id}
              onClick={() => onSelectLead(lead)}
              className="group p-4 rounded-lg border border-transparent hover:border-primary-100 hover:bg-primary-50 transition-all cursor-pointer bg-surface shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-full bg-surface-2 flex items-center justify-center flex-shrink-0 text-muted">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h4 className="font-semibold text-foreground group-hover:text-primary-700 transition-colors">
                      {lead.name}
                    </h4>

                  </div>
                  <div className="flex items-center gap-4 text-xs text-muted">
                    <span className="flex items-center gap-1">
                      <Mail className="w-3 h-3" /> {lead.email}
                    </span>
                    <span className="flex items-center gap-1">
                      <Phone className="w-3 h-3" /> {lead.phone}
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2">
                <Badge variant={lead.status as any}>{lead.status.toUpperCase()}</Badge>
                <div className="flex flex-col text-right">
                    <span className="text-xs font-medium text-foreground">Program: {lead.degreeType || getShortProgramName(lead.program)}</span>
                    <span className="text-[10px] text-muted flex items-center gap-1 justify-end mt-1">
                    <Clock className="w-3 h-3" /> 
                    {new Date(lead.createdAt).toLocaleDateString()}
                    </span>
                </div>
              </div>
            </div>
          ))
        )}

        {hasMore && (
          <div className="flex justify-center pt-4 pb-2">
            <button
              onClick={onLoadMore}
              disabled={isLoadingMore}
              className="flex items-center gap-2 px-4 py-2 bg-surface-2 hover:bg-surface-2 text-foreground text-sm font-medium rounded-lg border border-border transition-colors disabled:opacity-50"
            >
              {isLoadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
              {isLoadingMore ? "Loading..." : "Load More Leads"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
