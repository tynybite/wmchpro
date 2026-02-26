"use client";

import { useState } from 'react';
import { Button } from '@wmchpro/ui';
import AdminDataTable from '@/components/admin/AdminDataTable';
import DataForm, { FormField } from '@/components/admin/DataForm';
import { clientApi } from '@/lib/api-client';

export default function NewsPage() {
  const [isAdding, setIsAdding] = useState(false);
  const [editingNews, setEditingNews] = useState<any>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Delete this news item?')) return;
    const res = await clientApi.delete(`/admin/news/${id}`);
    if (res.success) {
      setRefreshKey((k) => k + 1);
    }
  };

  const handleEdit = (row: any, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingNews(row);
  };

  const columns = [
    { key: 'title', label: 'Title', sortable: true, render: (row: any) => <span className="font-medium">{row.title}</span> },
    { key: 'excerpt', label: 'Excerpt', render: (row: any) => <span className="text-muted truncate max-w-[200px] block">{row.excerpt || '—'}</span> },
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
    { name: 'excerpt', label: 'Excerpt', type: 'textarea' },
    { name: 'content', label: 'Full Content', type: 'textarea', required: true },
    { name: 'imageUrl', label: 'Image URL', type: 'text' },
  ];

  const editFields: FormField[] = [
    { name: 'title', label: 'Title', type: 'text', defaultValue: editingNews?.title },
    { name: 'excerpt', label: 'Excerpt', type: 'textarea', defaultValue: editingNews?.excerpt || '' },
    { name: 'content', label: 'Full Content', type: 'textarea', defaultValue: editingNews?.content },
    { name: 'imageUrl', label: 'Image URL', type: 'text', defaultValue: editingNews?.imageUrl || '' },
  ];

  const showForm = isAdding || editingNews;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">News</h1>
          <p className="text-muted text-sm">Create and manage news articles.</p>
        </div>
        {!showForm && (
          <Button onClick={() => setIsAdding(true)}>
            Add News Item
          </Button>
        )}
      </div>

      {isAdding ? (
        <DataForm
          title="Create News Article"
          endpoint="/admin/news"
          fields={createFields}
          onCancel={() => setIsAdding(false)}
          onSuccess={() => {
            setIsAdding(false);
            setRefreshKey((k) => k + 1);
          }}
          submitLabel="Publish News"
        />
      ) : editingNews ? (
        <DataForm
          key={editingNews.id}
          title={`Edit — ${editingNews.title}`}
          endpoint={`/admin/news/${editingNews.id}`}
          method="PATCH"
          fields={editFields}
          onCancel={() => setEditingNews(null)}
          onSuccess={() => {
            setEditingNews(null);
            setRefreshKey((k) => k + 1);
          }}
          submitLabel="Save Changes"
        />
      ) : (
        <AdminDataTable
          key={refreshKey}
          title="All News"
          endpoint="/admin/news"
          columns={columns}
          searchFields={['title', 'excerpt']}
          searchPlaceholder="Search news..."
        />
      )}
    </div>
  );
}
