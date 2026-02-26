"use client";

import { useState } from 'react';
import { Button } from '@wmchpro/ui';
import AdminDataTable from '@/components/admin/AdminDataTable';
import DataForm, { FormField } from '@/components/admin/DataForm';
import { clientApi } from '@/lib/api-client';

export default function NoticesPage() {
  const [isAdding, setIsAdding] = useState(false);
  const [editingNotice, setEditingNotice] = useState<any>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Delete this notice?')) return;
    const res = await clientApi.delete(`/admin/notices/${id}`);
    if (res.success) {
      setRefreshKey((k) => k + 1);
    }
  };

  const handleEdit = (row: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingNotice(row);
  };

  const columns = [
    { key: 'title', label: 'Title', sortable: true, render: (row: any) => <span className="font-medium">{row.title}</span> },
    { key: 'targetRole', label: 'Audience', sortable: true, render: (row: any) => <span className="capitalize">{row.targetRole}</span> },
    { key: 'creator', label: 'Author', render: (row: any) => row.creator?.fullName || '—' },
    { key: 'createdAt', label: 'Published', sortable: true, render: (row: any) => new Date(row.createdAt).toLocaleDateString() },
    {
      key: 'actions',
      label: '',
      render: (row: any) => (
        <div className="flex items-center gap-3">
          <button
            className="text-primary-600 hover:text-primary-700 font-medium text-xs uppercase tracking-wide transition-colors"
            onClick={(e) => handleEdit(row, e)}
          >
            Edit
          </button>
          <button
            className="text-error-600 hover:text-error-700 font-medium text-xs uppercase tracking-wide transition-colors"
            onClick={(e) => handleDelete(row.id, e)}
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  const createFields: FormField[] = [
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
      defaultValue: 'all',
    },
    { name: 'content', label: 'Notice Content', type: 'textarea', required: true },
  ];

  const editFields: FormField[] = [
    { name: 'title', label: 'Title', type: 'text', defaultValue: editingNotice?.title },
    {
      name: 'targetRole',
      label: 'Target Audience',
      type: 'select',
      options: [
        { label: 'Everyone', value: 'all' },
        { label: 'Students', value: 'student' },
        { label: 'Faculty / Teachers', value: 'teacher' },
        { label: 'Administrators', value: 'admin' },
      ],
      defaultValue: editingNotice?.targetRole || 'all',
    },
    { name: 'content', label: 'Notice Content', type: 'textarea', defaultValue: editingNotice?.content },
  ];

  const showForm = isAdding || editingNotice;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">Notices</h1>
          <p className="text-muted text-sm">Manage college notices.</p>
        </div>
        {!showForm && (
          <Button onClick={() => setIsAdding(true)}>
            Add Notice
          </Button>
        )}
      </div>

      {isAdding ? (
        <DataForm
          title="Create Notice"
          endpoint="/admin/notices"
          fields={createFields}
          onCancel={() => setIsAdding(false)}
          onSuccess={() => {
            setIsAdding(false);
            setRefreshKey((k) => k + 1);
          }}
          submitLabel="Publish Notice"
        />
      ) : editingNotice ? (
        <DataForm
          key={editingNotice.id}
          title={`Edit Notice — ${editingNotice.title}`}
          endpoint={`/admin/notices/${editingNotice.id}`}
          method="PATCH"
          fields={editFields}
          onCancel={() => setEditingNotice(null)}
          onSuccess={() => {
            setEditingNotice(null);
            setRefreshKey((k) => k + 1);
          }}
          submitLabel="Save Changes"
        />
      ) : (
        <AdminDataTable
          key={refreshKey}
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
