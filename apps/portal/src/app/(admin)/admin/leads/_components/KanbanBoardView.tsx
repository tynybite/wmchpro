import React from "react";
import { User, Mail, Phone, Clock, Loader2 } from "lucide-react";
import { Badge } from "@wmchpro/ui";
import type { Lead } from "@wmchpro/types";
type LeadStatus = Lead["status"];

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
  onUpdateStatus: (leadId: string, newStatus: LeadStatus) => void;
  hasMore: boolean;
  isLoadingMore: boolean;
  onLoadMore: () => void;
}

const STAGES: { id: LeadStatus; label: string; colorClass: string }[] = [
  { id: "NEW", label: "New", colorClass: "border-border bg-surface-2" },
  { id: "CONTACTED", label: "Contacted", colorClass: "border-yellow-200 bg-yellow-50/50" },
  { id: "ADMITTED", label: "Admitted", colorClass: "border-green-200 bg-green-50/50" },
  { id: "REJECTED", label: "Rejected", colorClass: "border-border bg-surface-2/50" },
];

export function KanbanBoardView({ leads, onSelectLead, onUpdateStatus, hasMore, isLoadingMore, onLoadMore }: Props) {
  
  const handleDragStart = (e: React.DragEvent, leadId: string) => {
    e.dataTransfer.setData("leadId", leadId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent, status: LeadStatus) => {
    e.preventDefault();
    const leadId = e.dataTransfer.getData("leadId");
    if (leadId) {
      onUpdateStatus(leadId, status);
    }
  };

  return (
    <div className="flex flex-col gap-4 h-[600px]">
      <div className="flex gap-4 overflow-x-auto pb-4 flex-1 items-start">
      {STAGES.map((stage) => {
        const stageLeads = leads.filter((l) => l.status === stage.id);
        
        return (
          <div
            key={stage.id}
            onDragOver={handleDragOver}
            onDrop={(e) => handleDrop(e, stage.id)}
            className={`flex-1 min-w-[300px] rounded-xl border ${stage.colorClass} flex flex-col h-full`}
          >
            <div className="p-3 border-b border-black/5 flex items-center justify-between sticky top-0 bg-inherit z-10 rounded-t-xl backdrop-blur-sm">
              <h3 className="font-semibold text-foreground text-sm uppercase tracking-wider">{stage.label}</h3>
              <span className="text-xs font-bold text-muted bg-surface shadow-sm px-2 py-0.5 rounded-full">
                {stageLeads.length}
              </span>
            </div>
            
            <div className="flex-1 p-2 space-y-3 overflow-y-auto">
              {stageLeads.map((lead) => (
                <div
                  key={lead.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, lead.id)}
                  onClick={() => onSelectLead(lead)}
                  className="bg-surface p-3 rounded-lg shadow-sm border border-border cursor-grab active:cursor-grabbing hover:shadow-md transition-shadow relative group"
                >
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-medium text-foreground text-sm truncate pr-2">{lead.name}</h4>

                  </div>
                  
                  <div className="text-xs text-muted space-y-1 mb-3">
                    <div className="flex items-center gap-1.5 truncate">
                       <Mail className="w-3 h-3 flex-shrink-0"/> <span className="truncate">{lead.email}</span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate">
                       <Phone className="w-3 h-3 flex-shrink-0"/> <span>{lead.phone}</span>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-gray-50">
                    <Badge variant="outline" className="text-[9px] px-1.5 py-0 font-normal">
                      {lead.degreeType || getShortProgramName(lead.program)}
                    </Badge>
                    <span className="text-[10px] text-muted flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(lead.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric'})}
                    </span>
                  </div>
                </div>
              ))}
              {stageLeads.length === 0 && (
                  <div className="flex items-center justify-center p-4 border-2 border-dashed border-border rounded-lg text-muted text-xs text-center">
                      Drop leads here
                  </div>
              )}
            </div>
          </div>
        );
      })}
      </div>

      {hasMore && (
        <div className="flex justify-center pb-2">
          <button
            onClick={onLoadMore}
            disabled={isLoadingMore}
            className="flex items-center gap-2 px-4 py-2 bg-surface hover:bg-surface-2 text-foreground text-sm font-medium rounded-lg border border-border shadow-sm transition-colors disabled:opacity-50"
          >
            {isLoadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
            {isLoadingMore ? "Loading..." : "Load More Leads"}
          </button>
        </div>
      )}
    </div>
  );
}
