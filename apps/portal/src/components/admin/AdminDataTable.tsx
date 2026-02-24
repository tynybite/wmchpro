"use client";

import { useState, useEffect } from 'react';
import { DataTable } from '@wmchpro/ui';
import { clientApi as api } from '@/lib/api-client';

interface AdminDataTableProps {
  endpoint: string;
  columns: any[];
  searchFields?: string[];
  searchPlaceholder?: string;
  onRowClick?: (row: any) => void;
  title: string;
  description?: string;
}

export default function AdminDataTable({
  endpoint,
  columns,
  searchFields,
  searchPlaceholder = 'Search...',
  onRowClick,
  title,
  description
}: AdminDataTableProps) {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  useEffect(() => {
    fetchData(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endpoint]);

  async function fetchData(targetPage: number) {
    try {
      setLoading(true);
      // Determine if endpoint already gives query parameters
      const hasQuery = endpoint.includes('?');
      const fetchUrl = `${endpoint}${hasQuery ? '&' : '?'}page=${targetPage}&limit=50`;
      
      const res = await api.getPaginated<any>(fetchUrl);
      if (res.success && res.data) {
        setData(res.data);
        setPage(targetPage);
        setTotalCount(res.pagination?.total || 0);
      } else {
        setError(res.error || 'Failed to fetch data');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-display font-semibold text-foreground">{title}</h2>
          {description && <p className="text-muted text-sm">{description}</p>}
        </div>
        {/* We can add a create button here if needed via children props */}
      </div>

      {loading && data.length === 0 ? (
        <div className="p-8 text-center text-muted animate-pulse">
          Loading {title.toLowerCase()}...
        </div>
      ) : error ? (
        <div className="p-4 bg-error-50 text-error-600 rounded-md border border-error-200">
          {error}
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={data}
            searchFields={searchFields || []}
            searchPlaceholder={searchPlaceholder}
            onRowClick={onRowClick}
            emptyMessage={`No ${title.toLowerCase()} found.`}
          />
          
          {totalCount > 50 && (
            <div className="px-6 py-4 border-t border-border flex items-center justify-between bg-surface-2/50 mt-4 rounded-xl shadow-sm border">
              <span className="text-xs text-muted font-medium">
                Showing {(page - 1) * 50 + 1} to {Math.min(page * 50, totalCount)} of {totalCount}
              </span>
              <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => fetchData(page - 1)}
                    disabled={page === 1}
                    className="px-3 py-1.5 text-xs font-medium rounded-md border border-border bg-surface text-foreground hover:bg-surface-2 disabled:opacity-50 transition-colors"
                  >
                    Prev
                  </button>
                  <button
                    onClick={() => fetchData(page + 1)}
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
