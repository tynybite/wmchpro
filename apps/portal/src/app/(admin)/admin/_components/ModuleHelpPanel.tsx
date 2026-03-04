'use client';

import { X } from 'lucide-react';
import { HelpConfig } from './help-configs';

interface ModuleHelpPanelProps {
  open: boolean;
  onClose: () => void;
  config: HelpConfig;
}

const COLOR_MAP: Record<string, { border: string; bg: string; text: string; iconBg: string }> = {
  primary: { border: 'border-primary-200', bg: 'bg-primary-50', text: 'text-primary-900', iconBg: 'bg-primary-100 text-primary-600' },
  amber:   { border: 'border-amber-200', bg: 'bg-amber-50', text: 'text-amber-900', iconBg: 'bg-amber-100 text-amber-600' },
  emerald: { border: 'border-emerald-200', bg: 'bg-emerald-50', text: 'text-emerald-900', iconBg: 'bg-emerald-100 text-emerald-600' },
  blue:    { border: 'border-blue-200', bg: 'bg-blue-50', text: 'text-blue-900', iconBg: 'bg-blue-100 text-blue-600' },
  violet:  { border: 'border-violet-200', bg: 'bg-violet-50', text: 'text-violet-900', iconBg: 'bg-violet-100 text-violet-600' },
  rose:    { border: 'border-rose-200', bg: 'bg-rose-50', text: 'text-rose-900', iconBg: 'bg-rose-100 text-rose-600' },
};

export function ModuleHelpPanel({ open, onClose, config }: ModuleHelpPanelProps) {
  if (!open) return null;
  const HeaderIcon = config.headerIcon;

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex justify-end" onClick={onClose}>
      <div
        className="bg-surface w-full max-w-2xl h-full shadow-2xl flex flex-col animate-slide-in-right overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-surface-2">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg bg-primary-100 text-primary-600`}>
              <HeaderIcon className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold text-foreground">{config.headerTitle}</h2>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-surface-3 rounded-xl text-muted hover:text-foreground transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-8 prose prose-slate max-w-none dark:prose-invert">
          <div className="bg-primary-50 border border-primary-100 rounded-xl p-5 mb-8 text-primary-900">
            <p className="m-0 font-medium leading-relaxed">{config.introText}</p>
            <div className="mt-3 p-3 bg-white/60 rounded border border-primary-200 text-sm">
              <span className="font-bold text-primary-800">How it works:</span> {config.introHighlight}
            </div>
          </div>

          {config.sections.map((section, idx) => {
            const SectionIcon = section.icon;
            const colors = COLOR_MAP[section.colorClass] || COLOR_MAP.primary;

            return (
              <div key={idx}>
                <h3 className="flex items-center gap-2 text-lg font-bold text-foreground mb-4 pb-2 border-b border-border">
                  <span className="bg-surface-2 p-1.5 rounded-md text-muted"><SectionIcon className="w-4 h-4" /></span>
                  {section.title}
                </h3>
                <div className="space-y-6">
                  {section.steps.map((step, stepIdx) => (
                    <div key={stepIdx} className={`ml-2 pl-4 border-l-2 ${colors.border}`}>
                      <h4 className="font-semibold text-foreground text-md mb-1">{step.title}</h4>
                      <p className="text-sm text-foreground mb-2">{step.description}</p>
                      {step.example && (
                        <p className="text-sm bg-surface-2 p-2 rounded text-muted"><strong>Example:</strong> {step.example}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-border bg-surface-2 text-center">
          <button onClick={onClose} className="px-6 py-2 bg-primary-500 text-white font-medium rounded-xl hover:bg-primary-600 transition-colors">
            Got it, close
          </button>
        </div>
      </div>
    </div>
  );
}
