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

  useEffect(() => {
    async function fetchData() {
      try {
        setLoading(true);
        const res = await api.get<any[]>(endpoint);
        if (res.success && res.data) {
          setData(res.data);
        } else {
          setError(res.error || 'Failed to fetch data');
        }
      } catch (err: any) {
        setError(err.message || 'An error occurred');
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [endpoint]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-display font-semibold text-foreground">{title}</h2>
          {description && <p className="text-muted text-sm">{description}</p>}
        </div>
        {/* We can add a create button here if needed via children props */}
      </div>

      {loading ? (
        <div className="p-8 text-center text-muted animate-pulse">
          Loading {title.toLowerCase()}...
        </div>
      ) : error ? (
        <div className="p-4 bg-error-50 text-error-600 rounded-md border border-error-200">
          {error}
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={data}
          searchFields={searchFields || []}
          searchPlaceholder={searchPlaceholder}
          onRowClick={onRowClick}
          emptyMessage={`No ${title.toLowerCase()} found.`}
        />
      )}
    </div>
  );
}
