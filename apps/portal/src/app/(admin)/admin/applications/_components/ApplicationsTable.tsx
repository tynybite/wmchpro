"use client";
import { useState, useEffect } from 'react';
import { DataTable } from '@wmchpro/ui';
import type { Application } from '@wmchpro/types';
import { clientApi } from '@/lib/api-client';
import { Loader2 } from 'lucide-react';

interface Props {
  initialApplications: Application[];
  initialTotalCount: number;
}

const tabs = ['ALL', 'SUBMITTED', 'APPROVED', 'REJECTED', 'DRAFT'] as const;

const statusColors: Record<string, string> = {
  DRAFT: 'badge-neutral',
  SUBMITTED: 'badge-info',
  APPROVED: 'badge-success',
  REJECTED: 'badge-error',
};

export default function ApplicationsTable({ initialApplications, initialTotalCount }: Props) {
  const [activeTab, setActiveTab] = useState<string>('ALL');
  
  const [applications, setApplications] = useState<Application[]>(initialApplications || []);
  const [totalCount, setTotalCount] = useState(initialTotalCount || 0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchApplications(1, activeTab);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const fetchApplications = async (targetPage: number = 1, currentTab: string = activeTab) => {
    setLoading(true);
    try {
      // For now we don't have a backend status filter, but we added pagination. 
      // If we need status filtering on backend we would add `&status=${currentTab}` 
      // but since the backend doesn't support it yet, we just refetch and client-side filter
      // (in a real app, the backend MUST support ?status= filter for accurate totals.)
      const result = await clientApi.getPaginated<Application>(`/applications?page=${targetPage}&limit=50`);
      
      if (result.success && result.data) {
        setApplications(result.data);
        setPage(targetPage);
        setTotalCount(result.pagination?.total || 0);
      } else {
        setError(result.error || "Failed to fetch applications");
      }
    } catch {
      setError("Failed to fetch applications");
    } finally {
      setLoading(false);
    }
  };

  const filtered = activeTab === 'ALL' ? applications : applications.filter((a) => a.status === activeTab);

  // Note: counts are based on current page data. For global counts, backend aggregation is needed
  // which is outside the scope of adding simple pagination to the lists.
  const counts: Record<string, number> = { ALL: applications.length };
  for (const a of applications) {
    counts[a.status] = (counts[a.status] || 0) + 1;
  }

  const columns = [
    {
      key: 'applicantName',
      label: 'Applicant',
      sortable: true,
      render: (row: Application) => (
        <span style={{ fontWeight: 500 }}>{row.applicantName || '—'}</span>
      ),
    },
    {
      key: 'applicantEmail',
      label: 'Email',
      render: (row: Application) => (
        <span style={{ color: 'hsl(215 16% 47%)' }}>{row.applicantEmail || '—'}</span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      render: (row: Application) => (
        <span className={`badge ${statusColors[row.status] || 'badge-neutral'}`}>
          {row.status}
        </span>
      ),
    },
    {
      key: 'feeAmount',
      label: 'Fee',
      sortable: true,
      render: (row: Application) => (
        <span>₹{row.feeAmount?.toLocaleString('en-IN') ?? '0'}</span>
      ),
    },
    {
      key: 'createdAt',
      label: 'Applied',
      sortable: true,
      render: (row: Application) => (
        <span style={{ color: 'hsl(215 16% 47%)', fontSize: '0.8125rem' }}>
          {new Date(row.createdAt).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
  ];

  return (
    <div>
      {/* Status Tabs */}
      <div className="flex gap-1 mb-4 border-b border-border pb-0">
        {tabs.map((tab) => {
          const isActive = activeTab === tab;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3.5 py-2 text-[0.8125rem] capitalize font-body transition-colors cursor-pointer border-b-2 -mb-[1px] ${
                isActive 
                  ? 'font-semibold text-foreground border-foreground' 
                  : 'font-normal text-muted border-transparent hover:text-foreground hover:bg-surface-2/50'
              }`}
            >
              {tab}
              <span
                className={`ml-1.5 text-[0.6875rem] px-1.5 py-[0.0625rem] rounded-full font-semibold ${
                  isActive ? 'bg-foreground text-background' : 'bg-surface-2 text-muted'
                }`}
              >
                {counts[tab] ?? 0}
              </span>
            </button>
          );
        })}
      </div>

      {error ? (
        <div className="p-4 bg-red-50 text-red-600 rounded-md border border-red-200">{error}</div>
      ) : loading && applications.length === 0 ? (
        <div className="flex justify-center items-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
        </div>
      ) : (
        <>
          <DataTable
            columns={columns as any}
            data={filtered as any[]}
            searchFields={['applicantName', 'applicantEmail', 'applicantPhone']}
            searchPlaceholder="Search by name, email, or phone…"
            onRowClick={(row: unknown) => {
              const appRow = row as unknown as Application;
              window.location.href = `/admin/applications/${appRow.id}`;
            }}
            emptyMessage={activeTab === 'ALL' ? "No applications found" : `No ${activeTab.toLowerCase()} applications found`}
          />

          {/* Pagination */}
          {totalCount > 50 && (
            <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-surface-2/50 mt-4 rounded-xl shadow-sm border">
              <span className="text-xs text-muted font-medium">
                Showing {Math.min((page - 1) * 50 + 1, totalCount)} to {Math.min(page * 50, totalCount)} of {totalCount} applications
              </span>
              <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => fetchApplications(page - 1)}
                    disabled={page === 1}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors"
                  >
                    Prev
                  </button>
                  <button
                    onClick={() => fetchApplications(page + 1)}
                    disabled={page >= Math.ceil(totalCount / 50)}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors"
                  >
                    Next
                  </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
