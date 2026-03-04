import { api, getServerToken } from '@/lib/api-client';
import { Metadata } from 'next';
import { FinanceSettingsManager } from './_components/FinanceSettingsManager';
import { FinanceDashboardClient } from '../_components/FinanceDashboardClient';

export const metadata: Metadata = {
  title: 'Finance Settings | WMCH Pro Admin',
  description: 'Manage fee components, categories, and program fee packages.',
};

export default async function FinanceSettingsPage() {
  const token = await getServerToken();

  const [headsRes, templatesRes, programsRes] = await Promise.all([
    api.get<any[]>('/admin/finance/fee-heads', { token }),
    api.get<any[]>('/admin/finance/fee-templates', { token }),
    api.get<any[]>('/public/programs', { token }), // Needed for template builder
  ]);

  const heads = headsRes.success && headsRes.data ? headsRes.data : [];
  const templates = templatesRes.success && templatesRes.data ? templatesRes.data : [];
  const programs = programsRes.success && programsRes.data ? programsRes.data : [];

  return (
    <div className="flex-1 w-full space-y-4">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Finance Settings</h1>
          <p className="text-muted text-sm mt-2">Configure fee components and build semester-wise fee packages.</p>
        </div>
        <FinanceDashboardClient />
      </div>

      <FinanceSettingsManager 
        initialHeads={heads} 
        initialTemplates={templates} 
        programs={programs} 
      />
    </div>
  );
}
