'use client';

import { useState } from 'react';
import { FeeHeadsTab } from './FeeHeadsTab';
import { FeeTemplatesTab } from './FeeTemplatesTab';

interface Props {
  initialHeads: any[];
  initialTemplates: any[];
  programs: any[];
}

export function FinanceSettingsManager({ initialHeads, initialTemplates, programs }: Props) {
  const [tab, setTab] = useState<'heads' | 'templates'>('heads');

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex gap-1 bg-surface-2 rounded-lg p-1 w-fit">
        <button
          onClick={() => setTab('heads')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${tab === 'heads' ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'}`}
        >
          Fee Components
        </button>
        <button
          onClick={() => setTab('templates')}
          className={`px-4 py-2 text-sm font-medium rounded-md transition-colors ${tab === 'templates' ? 'bg-surface text-foreground shadow-sm' : 'text-muted hover:text-foreground'}`}
        >
          Fee Packages
        </button>
      </div>

      {tab === 'heads' && <FeeHeadsTab initialHeads={initialHeads} />}
      {tab === 'templates' && <FeeTemplatesTab initialTemplates={initialTemplates} feeHeads={initialHeads} programs={programs} />}
    </div>
  );
}
