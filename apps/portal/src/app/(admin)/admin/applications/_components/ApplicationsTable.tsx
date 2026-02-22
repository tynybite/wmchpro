"use client";
import { useState, useMemo } from 'react';
import { DataTable } from '@wmchpro/ui';
import type { Application } from '@wmchpro/types';

// Omitted the local Application interface because we are importing from types

interface Props {
  applications: Application[];
}

const tabs = ['ALL', 'SUBMITTED', 'APPROVED', 'REJECTED', 'DRAFT'] as const;

const statusColors: Record<string, string> = {
  DRAFT: 'badge-neutral',
  SUBMITTED: 'badge-info',
  APPROVED: 'badge-success',
  REJECTED: 'badge-error',
};

export default function ApplicationsTable({ applications }: Props) {
  const [activeTab, setActiveTab] = useState<string>('ALL');

  const filtered = useMemo(() => {
    if (activeTab === 'ALL') return applications;
    return applications.filter((a) => a.status === activeTab);
  }, [applications, activeTab]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { ALL: applications.length };
    for (const a of applications) {
      c[a.status] = (c[a.status] || 0) + 1;
    }
    return c;
  }, [applications]);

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

      <DataTable
        columns={columns as any}
        data={filtered as any[]}
        searchFields={['applicantName', 'applicantEmail', 'applicantPhone']}
        searchPlaceholder="Search by name, email, or phone…"
        onRowClick={(row: unknown) => {
          const appRow = row as unknown as Application;
          window.location.href = `/admin/applications/${appRow.id}`;
        }}
        emptyMessage="No applications found"
      />
    </div>
  );
}
