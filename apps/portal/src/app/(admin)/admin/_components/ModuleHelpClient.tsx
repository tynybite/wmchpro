'use client';

import { useState } from 'react';
import { Info } from 'lucide-react';
import { ModuleHelpPanel } from './ModuleHelpPanel';
import { HELP_CONFIGS, HelpConfig } from './help-configs';

interface ModuleHelpClientProps {
  moduleId: string;
}

export function ModuleHelpClient({ moduleId }: ModuleHelpClientProps) {
  const [open, setOpen] = useState(false);
  const config = HELP_CONFIGS[moduleId];
  
  console.log("ModuleHelpClient render", { moduleId, hasConfig: !!config, availableKeys: Object.keys(HELP_CONFIGS || {}) });

  if (!config) return null;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 px-4 py-2 bg-primary-50 text-primary-700 text-sm font-medium rounded-lg hover:bg-primary-100 transition-colors border border-primary-200 shrink-0"
      >
        <Info className="w-4 h-4" /> {config.triggerLabel || `How ${config.moduleName} Works`}
      </button>
      <ModuleHelpPanel open={open} onClose={() => setOpen(false)} config={config} />
    </>
  );
}
