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
      <div
        style={{
          display: 'flex',
          gap: '0.25rem',
          marginBottom: '1rem',
          borderBottom: '1px solid hsl(220 13% 91%)',
          paddingBottom: '0',
        }}
      >
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            style={{
              padding: '0.5rem 0.875rem',
              fontSize: '0.8125rem',
              fontWeight: activeTab === tab ? 600 : 400,
              color: activeTab === tab ? 'var(--color-primary-600)' : 'hsl(215 16% 47%)',
              background: 'none',
              border: 'none',
              borderBottom: activeTab === tab ? '2px solid var(--color-primary-500)' : '2px solid transparent',
              cursor: 'pointer',
              textTransform: 'capitalize',
              fontFamily: 'var(--font-body)',
              transition: 'color 0.12s, border-color 0.12s',
              marginBottom: '-1px',
            }}
          >
            {tab}
            <span
              style={{
                marginLeft: '0.375rem',
                fontSize: '0.6875rem',
                background: activeTab === tab ? 'hsl(167 90% 42% / 0.1)' : 'hsl(220 14% 96%)',
                padding: '0.0625rem 0.375rem',
                borderRadius: '9999px',
                fontWeight: 600,
              }}
            >
              {counts[tab] ?? 0}
            </span>
          </button>
        ))}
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
