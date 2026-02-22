"use client";

import React, { useState, useEffect } from "react";
import { clientApi } from "@/lib/api-client";
import type { Lead } from "@wmchpro/types";

// UI Components
import { SmartInboxView } from "./SmartInboxView";
import { KanbanBoardView } from "./KanbanBoardView";
import { LeadProfileDrawer } from "./LeadProfileDrawer";
import { LeadAnalyticsView } from "./LeadAnalyticsView";
import { LayoutGrid, Inbox, Search, Download, Loader2, PieChart } from "lucide-react";

interface Props {
  initialLeads: Lead[];
  initialTotalCount: number;
}

export function LeadManager({ initialLeads, initialTotalCount }: Props) {
  const [leads, setLeads] = useState<Lead[]>(initialLeads || []);
  const [totalCount, setTotalCount] = useState(initialTotalCount || 0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [viewMode, setViewMode] = useState<"inbox" | "kanban" | "reports">("inbox");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

  // Flag to skip the initial dummy fetch triggered by empty searchQuery
  const [isFirstRender, setIsFirstRender] = useState(true);

  useEffect(() => {
    if (isFirstRender) {
      setIsFirstRender(false);
      return;
    }
    const timer = setTimeout(() => {
      fetchLeads(true);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Realtime subscriptions removed for now (Hono API doesn't use Supabase realtime)
  // Status changes and notes will rely on optimistic UI and manual refreshes.

  const fetchLeads = async (reset = false) => {
    if (reset) {
      setIsSearching(true);
    } else {
      setIsLoadingMore(true);
    }

    const currentPage = reset ? 1 : page + 1;
    
    // Construct search query string
    const params = new URLSearchParams();
    params.set("page", currentPage.toString());
    params.set("limit", "50");
    if (searchQuery) params.set("search", searchQuery);

    const result = await clientApi.getPaginated<Lead>(`/leads?${params}`);

    if (!result.success) {
      console.error("Error fetching leads:", result.error);
    } else if (result.data) {
      if (reset) {
        setLeads(result.data);
        setPage(1);
      } else {
        setLeads((prev) => [...prev, ...(result.data || [])]);
        setPage(currentPage);
      }
      if (result.pagination?.total !== undefined) {
        setTotalCount(result.pagination.total);
      }
    }
    
    setIsSearching(false);
    setIsLoadingMore(false);
  };

  const exportToCsv = async () => {
    setIsExporting(true);
    
    const params = new URLSearchParams();
    params.set("limit", "10000");
    if (searchQuery) params.set("search", searchQuery);

    const result = await clientApi.getPaginated<Lead>(`/leads?${params}`);
    setIsExporting(false);

    if (!result.success || !result.data || result.data.length === 0) return;
    const data = result.data;

    const headers = Object.keys(data[0]).join(",");
    const rows = data.map((row: any) => 
      Object.values(row).map(value => {
        if (value === null || value === undefined) return '""';
        return `"${String(value).replace(/"/g, '""')}"`;
      }).join(",")
    ).join("\n");

    const blob = new Blob([headers + "\n" + rows], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `leads_export_${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const updateLeadStatus = async (leadId: string, newStatus: Lead["status"]) => {
    // Optimistic update
    setLeads((prev) =>
      prev.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l))
    );

    const result = await clientApi.patch(`/leads/${leadId}`, { status: newStatus });

    if (!result.success) {
      console.error("Error updating lead status:", result.error);
      // Revert on failure
      fetchLeads(true);
    }
  };

  const hasMore = leads.length < totalCount;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Top Controls */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface p-4 rounded-xl border border-border shadow-sm">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            placeholder="Search leads (Cmd+K)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-4 py-2 w-full text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-surface-2 hover:bg-surface-2 transition-colors"
          />
        </div>

        <div className="flex gap-2 w-full sm:w-auto p-1 bg-surface-2 rounded-lg">
          <button
            onClick={exportToCsv}
            disabled={isExporting}
            className="flex items-center justify-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium text-muted hover:text-foreground transition-colors disabled:opacity-50"
            title="Export to Excel / CSV"
          >
            {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span className="hidden sm:inline">Export</span>
          </button>
          <div className="w-px h-6 bg-gray-300 self-center mx-1"></div>
          <button
            onClick={() => setViewMode("inbox")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
              viewMode === "inbox"
                ? "bg-surface text-foreground shadow-sm border border-border"
                : "text-muted hover:text-foreground"
            }`}
          >
            <Inbox className="w-4 h-4" />
            Smart Inbox
          </button>
          <button
            onClick={() => setViewMode("kanban")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
              viewMode === "kanban"
                ? "bg-surface text-foreground shadow-sm border border-border"
                : "text-muted hover:text-foreground"
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            Kanban Board
          </button>
          <button
            onClick={() => setViewMode("reports")}
            className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-1.5 rounded-md text-sm font-medium transition-all ${
              viewMode === "reports"
                ? "bg-surface text-foreground shadow-sm border border-border"
                : "text-muted hover:text-foreground"
            }`}
          >
            <PieChart className="w-4 h-4" />
            <span className="hidden sm:inline">Reports</span>
          </button>
        </div>
      </div>

      {/* Main View Area */}
      {isLoading || isSearching ? (
        <div className="flex justify-center items-center h-64">
           <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
        </div>
      ) : viewMode === "reports" ? (
        <LeadAnalyticsView leads={leads} />
      ) : viewMode === "inbox" ? (
        <SmartInboxView 
          leads={leads} 
          onSelectLead={setSelectedLead} 
          hasMore={hasMore}
          isLoadingMore={isLoadingMore}
          onLoadMore={() => fetchLeads(false)}
        />
      ) : (
        <KanbanBoardView
          leads={leads}
          onSelectLead={setSelectedLead}
          onUpdateStatus={updateLeadStatus}
          hasMore={hasMore}
          isLoadingMore={isLoadingMore}
          onLoadMore={() => fetchLeads(false)}
        />
      )}

      {/* Slide-out Drawer Panel */}
      <LeadProfileDrawer
        lead={selectedLead}
        onClose={() => setSelectedLead(null)}
      />
    </div>
  );
}
