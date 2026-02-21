"use client";

import { useState } from 'react';
import { Button } from '@wmchpro/ui';
import AdminDataTable from '@/components/admin/AdminDataTable';
import DataForm, { FormField } from '@/components/admin/DataForm';

export default function NoticesPage() {
  const [isAdding, setIsAdding] = useState(false);

  const columns = [
    { key: 'title', label: 'Title', sortable: true, render: (row: any) => <span className="font-medium">{row.title}</span> },
    { key: 'targetRole', label: 'Audience', sortable: true, render: (row: any) => <span className="capitalize">{row.targetRole}</span> },
    { key: 'creator', label: 'Author', render: (row: any) => row.creator?.fullName || '—' },
    { key: 'createdAt', label: 'Published', sortable: true, render: (row: any) => new Date(row.createdAt).toLocaleDateString() },
    { 
      key: 'actions', 
      label: '', 
      render: (row: any) => (
        <button 
          className="text-error-600 hover:text-error-700 font-medium text-xs uppercase"
          onClick={(e) => {
            e.stopPropagation();
            if (confirm('Delete this notice?')) {
              fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/admin/notices/${row.id}`, { 
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
              }).then(() => window.location.reload());
            }
          }}
        >
          Delete
        </button>
      )
    }
  ];

  const formFields: FormField[] = [
    { name: 'title', label: 'Title', type: 'text', required: true },
    { 
      name: 'targetRole', 
      label: 'Target Audience', 
      type: 'select', 
      required: true,
      options: [
        { label: 'Everyone', value: 'all' },
        { label: 'Students', value: 'student' },
        { label: 'Faculty / Teachers', value: 'teacher' },
        { label: 'Administrators', value: 'admin' },
      ],
      defaultValue: 'all'
    },
    { name: 'content', label: 'Notice Content', type: 'textarea', required: true },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">Notices</h1>
          <p className="text-muted text-sm">Manage college notices.</p>
        </div>
        {!isAdding && (
          <Button onClick={() => setIsAdding(true)}>
            Add Notice
          </Button>
        )}
      </div>

      {isAdding ? (
        <DataForm
          title="Create Notice"
          endpoint="/admin/notices"
          fields={formFields}
          onCancel={() => setIsAdding(false)}
          onSuccess={() => {
            setIsAdding(false);
            window.location.reload();
          }}
          submitLabel="Publish Notice"
        />
      ) : (
        <AdminDataTable
          title="All Notices"
          endpoint="/admin/notices"
          columns={columns}
          searchFields={['title', 'targetRole']}
          searchPlaceholder="Search notices..."
        />
      )}
    </div>
  );
}
