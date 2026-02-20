'use client';
import { useState } from 'react';
import type { FAQ } from '@wmchpro/data';

interface Props {
  faqs: FAQ[];
  categories: { id: string; label: string }[];
}

export function FAQAccordion({ faqs, categories }: Props) {
  const [active, setActive] = useState<string | null>(null);
  const [filter, setFilter] = useState('all');

  const filtered = filter === 'all' ? faqs : faqs.filter(f => f.category === filter);

  return (
    <div>
      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 mb-8 justify-center">
        <button
          onClick={() => setFilter('all')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${
            filter === 'all'
              ? 'bg-[var(--color-primary-500)] text-white'
              : 'bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:bg-[var(--color-primary-50)]'
          }`}
        >
          All ({faqs.length})
        </button>
        {categories.map(c => {
          const count = faqs.filter(f => f.category === c.id).length;
          if (count === 0) return null;
          return (
            <button
              key={c.id}
              onClick={() => setFilter(c.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${
                filter === c.id
                  ? 'bg-[var(--color-primary-500)] text-white'
                  : 'bg-[var(--color-surface-2)] text-[var(--color-muted)] hover:bg-[var(--color-primary-50)]'
              }`}
            >
              {c.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Accordion */}
      <div className="space-y-3 max-w-3xl mx-auto">
        {filtered.map(faq => (
          <div key={faq.id} className="border border-[var(--color-border)] rounded-xl overflow-hidden bg-white">
            <button
              onClick={() => setActive(active === faq.id ? null : faq.id)}
              className="w-full flex items-center justify-between px-5 py-4 text-left cursor-pointer"
            >
              <span className="font-medium text-[var(--color-foreground)] pr-4">{faq.question}</span>
              <svg
                className={`w-5 h-5 text-[var(--color-muted)] shrink-0 transition-transform duration-200 ${active === faq.id ? 'rotate-180' : ''}`}
                fill="none" viewBox="0 0 24 24" stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {active === faq.id && (
              <div className="px-5 pb-4 text-sm text-[var(--color-muted)] leading-relaxed border-t border-[var(--color-border)] pt-3">
                {faq.answer}
              </div>
            )}
          </div>
        ))}
        {filtered.length === 0 && (
          <p className="text-center text-[var(--color-muted)] py-8">No FAQs in this category yet.</p>
        )}
      </div>
    </div>
  );
}
