'use client';

import { useState } from 'react';
import { Info, UserPlus } from 'lucide-react';
import { FinanceHelpPanel } from './FinanceHelpPanel';
import { AssignFeeModal } from './AssignFeeModal';

export function FinanceDashboardClient() {
  const [showHelp, setShowHelp] = useState(false);
  const [showAssign, setShowAssign] = useState(false);

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          onClick={() => setShowAssign(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors"
        >
          <UserPlus className="w-4 h-4" /> Assign Package
        </button>
        <button
          onClick={() => setShowHelp(true)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary-50 text-primary-700 text-sm font-medium rounded-lg hover:bg-primary-100 transition-colors border border-primary-200"
        >
          <Info className="w-4 h-4" /> How Finance Works
        </button>
      </div>
      <FinanceHelpPanel open={showHelp} onClose={() => setShowHelp(false)} />
      <AssignFeeModal
        open={showAssign}
        onClose={() => setShowAssign(false)}
        onAssigned={() => window.location.reload()}
      />
    </>
  );
}
