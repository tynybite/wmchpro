"use client";

import { useState } from 'react';
import { Button } from '@wmchpro/ui';
import AdminDataTable from '@/components/admin/AdminDataTable';
import DataForm, { FormField } from '@/components/admin/DataForm';

export default function FacultyPage() {
  const [isAdding, setIsAdding] = useState(false);

  const columns = [
    { key: 'fullName', label: 'Name', sortable: true, render: (row: any) => row.profile?.fullName || '—' },
    { key: 'email', label: 'Email', render: (row: any) => row.profile?.user?.email || '—' },
    { key: 'department', label: 'Department', sortable: true },
    { key: 'designation', label: 'Designation', sortable: true },
    { key: 'phone', label: 'Phone', render: (row: any) => row.profile?.phone || '—' },
  ];

  const formFields: FormField[] = [
    { name: 'fullName', label: 'Full Name', type: 'text', required: true },
    { name: 'email', label: 'Email', type: 'email', required: true },
    { name: 'password', label: 'Initial Password', type: 'password', required: true },
    { name: 'phone', label: 'Phone Number', type: 'text' },
    { name: 'department', label: 'Department', type: 'text', required: true },
    { name: 'designation', label: 'Designation', type: 'text', required: true },
    { name: 'bio', label: 'Biography', type: 'textarea' },
  ];

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground mb-2">Faculty</h1>
          <p className="text-muted text-sm">Manage teaching staff.</p>
        </div>
        {!isAdding && (
          <Button onClick={() => setIsAdding(true)}>
            Add Faculty
          </Button>
        )}
      </div>

      {isAdding ? (
        <DataForm
          title="Add New Faculty Member"
          endpoint="/admin/faculty"
          fields={formFields}
          onCancel={() => setIsAdding(false)}
          onSuccess={() => {
            setIsAdding(false);
            // Optionally could trigger a re-fetch, but forcing a mount achieves similar here if needed
            // For now, window reload is a quick Admin pattern 
            window.location.reload();
          }}
          submitLabel="Create Faculty"
        />
      ) : (
        <AdminDataTable
          title="Faculty Members"
          endpoint="/admin/faculty"
          columns={columns}
          searchFields={['department', 'designation', 'fullName']}
          searchPlaceholder="Search faculty..."
        />
      )}
    </div>
  );
}
