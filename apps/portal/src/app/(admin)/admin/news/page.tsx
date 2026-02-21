"use client";

import { useState } from 'react';
import { Button } from '@wmchpro/ui';
import AdminDataTable from '@/components/admin/AdminDataTable';
import DataForm, { FormField } from '@/components/admin/DataForm';

export default function NewsPage() {
  const [isAdding, setIsAdding] = useState(false);

  const columns = [
    { key: 'title', label: 'Title', sortable: true, render: (row: any) => <span className="font-medium">{row.title}</span> },
    { key: 'excerpt', label: 'Excerpt', render: (row: any) => <span className="text-muted truncate max-w-[200px] block">{row.excerpt || '—'}</span> },
    { key: 'createdAt', label: 'Published', sortable: true, render: (row: any) => new Date(row.createdAt).toLocaleDateString() },
    { 
      key: 'actions', 
      label: '', 
      render: (row: any) => (
        <button 
          className="text-error-600 hover:text-error-700 font-medium text-xs uppercase"
          onClick={(e) => {
            e.stopPropagation();
            if (confirm('Delete this news item?')) {
              fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/admin/news/${row.id}`, { 
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` } // Approximate, token handling might vary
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
    { name: 'excerpt', label: 'Excerpt', type: 'textarea' },
    { name: 'content', label: 'Full Content', type: 'textarea', required: true },
    { name: 'imageUrl', label: 'Image URL', type: 'text' },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">News</h1>
          <p className="text-muted text-sm">Create and manage news articles.</p>
        </div>
        {!isAdding && (
          <Button onClick={() => setIsAdding(true)}>
            Add News Item
          </Button>
        )}
      </div>

      {isAdding ? (
        <DataForm
          title="Create News Article"
          endpoint="/admin/news"
          fields={formFields}
          onCancel={() => setIsAdding(false)}
          onSuccess={() => {
            setIsAdding(false);
            window.location.reload();
          }}
          submitLabel="Publish News"
        />
      ) : (
        <AdminDataTable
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
