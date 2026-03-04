import { api, getServerToken } from '@/lib/api-client';
import { LeadManager } from './_components/LeadManager';
import type { Lead } from '@wmchpro/types';
import { ModuleHelpClient } from '../_components/ModuleHelpClient';

export default async function LeadsPage() {
  const token = await getServerToken();
  const res = await api.getPaginated<Lead>('/leads?page=1&limit=50', { token });

  const initialLeads = res.success && res.data ? res.data : [];
  const initialTotalCount = res.success && res.pagination?.total ? res.pagination.total : 0;

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-display font-bold text-foreground">Lead Management</h1>
          <p className="text-muted text-sm mt-1">Manage all incoming leads and inquiries</p>
        </div>
        <ModuleHelpClient moduleId="leads" />
      </div>

      <LeadManager initialLeads={initialLeads} initialTotalCount={initialTotalCount} />
    </div>
  );
}
