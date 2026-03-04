"use client";

import React, { useState, useEffect, useCallback } from "react";
import { clientApi } from "@/lib/api-client";
import { useRouter, useSearchParams } from "next/navigation";
import { 
  Search, 
  Download, 
  Filter, 
  Loader2, 
  Eye,
  FileText,
} from "lucide-react";
import Link from "next/link";
import { Badge } from "@wmchpro/ui";
import type { Application } from "@wmchpro/types";

interface Props {
  initialApplications: Application[];
  initialTotalCount: number;
}

const tabs = ['all', 'submitted', 'approved', 'rejected', 'draft'] as const;

export default function ApplicationsTable({ 
  initialApplications, 
  initialTotalCount 
}: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  
  const [activeTab, setActiveTab] = useState<string>('all');
  const [applications, setApplications] = useState<Application[]>(initialApplications || []);
  const [totalCount, setTotalCount] = useState(initialTotalCount || 0);
  const [page, setPage] = useState(parseInt(searchParams.get("page") || "1"));
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState(searchParams.get("search") || "");
  const [isFirstRender, setIsFirstRender] = useState(true);

  useEffect(() => {
    if (isFirstRender) {
      setIsFirstRender(false);
      return;
    }
    const timer = setTimeout(() => {
      fetchApplications(1, activeTab);
    }, 400);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, activeTab]);

  const fetchApplications = useCallback(async (targetPage: number, currentTab: string) => {
    setIsSearching(true);
    const params = new URLSearchParams();
    params.set("page", targetPage.toString());
    params.set("limit", "50");
    if (searchQuery) params.set("search", searchQuery);

    router.replace(`?${params.toString()}`, { scroll: false });

    try {
      const result = await clientApi.getPaginated<Application>(`/applications?${params.toString()}`);
      if (result.success && result.data) {
        setApplications(result.data);
        setPage(targetPage);
        setTotalCount(result.pagination?.total || 0);
      }
    } finally {
      setIsSearching(false);
    }
  }, [searchQuery, router]);

  const filtered = activeTab === 'all' ? applications : applications.filter((a) => a.status === activeTab);

  const counts: Record<string, number> = { all: applications.length };
  for (const a of applications) {
    counts[a.status] = (counts[a.status] || 0) + 1;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-surface p-4 rounded-xl border border-border shadow-sm">
        <div className="relative w-full sm:w-96">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
          <input
            type="text"
            placeholder="Search by name, email, or phone..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-4 py-2 w-full text-sm border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-surface-2 hover:bg-surface-2 transition-colors"
          />
        </div>

        <div className="flex gap-2 w-full sm:w-auto">
            <button className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-foreground bg-surface-2 border border-border hover:bg-surface-2 transition-colors">
              <Filter className="w-4 h-4" /> Filter
            </button>
            <button className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-foreground bg-surface-2 border border-border hover:bg-surface-2 transition-colors">
              <Download className="w-4 h-4" /> Export
            </button>
        </div>
      </div>

      <div className="bg-surface rounded-xl border border-border shadow-sm overflow-hidden min-h-[500px] flex flex-col">
        {/* Tabs */}
        <div className="flex gap-1 px-4 pt-2 border-b border-border bg-surface-2/30">
          {tabs.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-3.5 py-2.5 text-[0.8125rem] capitalize transition-colors cursor-pointer border-b-2 -mb-[1px] flex items-center gap-2 ${
                  isActive 
                    ? 'font-semibold text-foreground border-foreground' 
                    : 'font-normal text-muted border-transparent hover:text-foreground hover:bg-surface-2'
                }`}
              >
                <span>{tab}</span>
                <span
                  className={`text-[0.6875rem] px-1.5 py-[0.0625rem] rounded-full font-semibold ${
                    isActive ? 'bg-foreground text-background' : 'bg-surface-3 text-muted border border-border'
                  }`}
                >
                  {counts[tab] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto flex-1">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-2/50 border-b border-border">
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Applicant</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Course</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Applied On</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Fee Amount</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">Status</th>
                <th className="px-6 py-4 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {isSearching ? (
                  <tr>
                    <td colSpan={6} className="py-20 text-center">
                        <div className="flex flex-col items-center justify-center">
                            <Loader2 className="w-8 h-8 animate-spin text-primary-600 mb-4" />
                            <p className="text-sm text-muted">Searching applications...</p>
                        </div>
                    </td>
                  </tr>
              ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-20 text-center">
                        <div className="flex flex-col items-center justify-center">
                            <div className="w-12 h-12 bg-surface-2 rounded-full flex items-center justify-center mb-3">
                              <FileText className="w-6 h-6 text-muted" />
                            </div>
                            <p className="text-sm font-medium text-foreground">No applications found</p>
                            <p className="text-xs text-muted mt-1">Try changing your search query or tabs.</p>
                        </div>
                    </td>
                  </tr>
              ) : (
                filtered.map((app: Application) => (
                  <tr key={app.id} className="hover:bg-surface-2/50 transition-colors group">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary-50 border border-primary-100 flex flex-shrink-0 items-center justify-center text-primary-700 font-bold overflow-hidden relative">
                            {app.applicantName?.charAt(0) || <FileText className="w-4 h-4"/>}
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground group-hover:text-primary-700 transition-colors">{app.applicantName || "Unknown"}</p>
                          <p className="text-xs text-muted">{app.applicantEmail || "No email"}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-foreground bg-surface-2 px-2.5 py-1 rounded-md border border-border/50">
                        {((app as any).programName) || "Unknown"}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm font-medium text-foreground">
                        {new Date(app.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric', month: 'short', year: 'numeric'
                        })}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-foreground">₹{app.feeAmount?.toLocaleString('en-IN') ?? '0'}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant={app.status === "approved" ? "success" : app.status === "rejected" ? "destructive" : app.status === "submitted" ? "default" : "secondary"}>
                        {app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-1">
                          <Link 
                            href={`/admin/applications/${app.id}`}
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-muted hover:text-primary-600 hover:bg-primary-50 transition-colors"
                            title="View Application"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!isSearching && totalCount > 50 && (
          <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-surface-2/50 mt-auto">
            <span className="text-xs text-muted font-medium">
              Showing {(page - 1) * 50 + 1} to {Math.min(page * 50, totalCount)} of {totalCount} applications
            </span>
            <div className="flex items-center gap-1.5">
                <button
                  onClick={() => fetchApplications(page - 1, activeTab)}
                  disabled={page === 1}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors"
                >
                  Prev
                </button>
                <button
                  onClick={() => fetchApplications(page + 1, activeTab)}
                  disabled={page >= Math.ceil(totalCount / 50)}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors"
                >
                  Next
                </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
