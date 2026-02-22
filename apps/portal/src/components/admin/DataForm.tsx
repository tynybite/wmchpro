"use client";

import { useState } from 'react';
import { Button, Input, Label, Checkbox } from '@wmchpro/ui';
import { clientApi } from '@/lib/api-client';

export type FieldType = 'text' | 'email' | 'password' | 'textarea' | 'select' | 'checkbox' | 'number';

export interface FormField {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: { label: string; value: string | number }[]; // For select
  defaultValue?: any;
}

interface DataFormProps {
  fields: FormField[];
  endpoint: string;
  method?: 'POST' | 'PATCH' | 'PUT';
  onSuccess?: (data: any) => void;
  onCancel?: () => void;
  submitLabel?: string;
  title?: string;
}

export default function DataForm({
  fields,
  endpoint,
  method = 'POST',
  onSuccess,
  onCancel,
  submitLabel = 'Save',
  title
}: DataFormProps) {
  const [formData, setFormData] = useState<Record<string, any>>(() => {
    const init: Record<string, any> = {};
    fields.forEach((f) => {
      init[f.name] = f.defaultValue ?? (f.type === 'checkbox' ? false : '');
    });
    return init;
  });
  
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleChange = (name: string, value: any) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const res = await (method === 'POST' ? clientApi.post(endpoint, formData) : 
                        method === 'PATCH' ? clientApi.patch(endpoint, formData) : 
                        clientApi.put(endpoint, formData));
      
      if (res.success) {
        onSuccess?.(res.data);
      } else {
        setError(res.error || 'Failed to submit form');
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred during submission');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-surface shadow rounded-xl p-6 border border-border">
      {title && <h3 className="text-lg font-display font-semibold mb-4">{title}</h3>}
      {error && (
        <div className="mb-4 p-3 bg-error-50 text-error-600 rounded-md text-sm border border-error-200">
          {error}
        </div>
      )}
      
      <form onSubmit={handleSubmit} className="space-y-4">
        {fields.map((field) => (
          <div key={field.name} className="space-y-1.5 flex flex-col">
            {field.type !== 'checkbox' && (
              <Label htmlFor={field.name}>
                {field.label} {field.required && <span className="text-error-500">*</span>}
              </Label>
            )}
            
            {(field.type === 'text' || field.type === 'email' || field.type === 'password' || field.type === 'number') && (
              <Input
                id={field.name}
                type={field.type}
                required={field.required}
                value={formData[field.name]}
                onChange={(e) => handleChange(field.name, field.type === 'number' ? Number(e.target.value) : e.target.value)}
              />
            )}
            
            {field.type === 'textarea' && (
              <textarea
                id={field.name}
                required={field.required}
                value={formData[field.name]}
                onChange={(e) => handleChange(field.name, e.target.value)}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              />
            )}
            
            {field.type === 'select' && (
              <select
                id={field.name}
                required={field.required}
                value={formData[field.name]}
                onChange={(e) => handleChange(field.name, e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="" disabled>Select {field.label}</option>
                {field.options?.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            )}
            
            {field.type === 'checkbox' && (
              <div className="flex items-center space-x-2">
                <Checkbox
                  id={field.name}
                  checked={formData[field.name]}
                  onCheckedChange={(checked) => handleChange(field.name, checked)}
                />
                <Label htmlFor={field.name} className="cursor-pointer">
                  {field.label} {field.required && <span className="text-error-500">*</span>}
                </Label>
              </div>
            )}
          </div>
        ))}

        <div className="pt-4 flex items-center justify-end gap-3 border-t border-border mt-6">
          {onCancel && (
            <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
              Cancel
            </Button>
          )}
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving...' : submitLabel}
          </Button>
        </div>
      </form>
    </div>
  );
}
