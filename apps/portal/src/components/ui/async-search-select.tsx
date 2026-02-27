'use client';

import { useState, useEffect, useRef } from 'react';
import { Search, X, Loader2, ExternalLink } from 'lucide-react';
import Link from 'next/link';

export type SearchOption = {
  id: string;
  label: string;
  subLabel?: string;
  link?: string;
  imageUrl?: string;
};

interface AsyncSearchSelectProps {
  placeholder?: string;
  fetchOptions: (query: string) => Promise<SearchOption[]>;
  selected: SearchOption[];
  onChange: (selected: SearchOption[]) => void;
  multiple?: boolean;
}

export function AsyncSearchSelect({
  placeholder = 'Search...',
  fetchOptions,
  selected,
  onChange,
  multiple = true,
}: AsyncSearchSelectProps) {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [options, setOptions] = useState<SearchOption[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  // Debounce search
  useEffect(() => {
    if (!isOpen) return;
    
    setLoading(true);
    const timeout = setTimeout(async () => {
      try {
        const results = await fetchOptions(query);
        setOptions(results);
      } catch (error) {
        setOptions([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timeout);
  }, [query, isOpen, fetchOptions]);

  // Close when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (option: SearchOption) => {
    if (multiple) {
      if (!selected.find((s) => s.id === option.id)) {
        onChange([...selected, option]);
      }
    } else {
      onChange([option]);
      setIsOpen(false);
    }
  };

  const handleRemove = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    onChange(selected.filter((s) => s.id !== id));
  };

  return (
    <div className="relative w-full" ref={containerRef}>
      <div 
        className="min-h-[40px] px-3 py-1.5 border border-border rounded-lg bg-surface flex flex-wrap gap-2 items-center cursor-text focus-within:ring-2 focus-within:ring-primary-300"
        onClick={() => setIsOpen(true)}
      >
        {selected.map((item) => (
          <div key={item.id} className="flex items-center gap-1.5 px-2.5 py-1 bg-surface-2 rounded-md text-sm border border-border">
            {item.imageUrl && (
              <img src={item.imageUrl} alt="" className="w-4 h-4 rounded-full object-cover" />
            )}
            <span className="text-foreground max-w-[150px] truncate">{item.label}</span>
            <button 
              type="button" 
              onClick={(e) => handleRemove(item.id, e)}
              className="text-muted hover:text-red-500 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}

        <div className="flex-1 min-w-[120px] flex items-center relative">
          <Search className="w-4 h-4 text-muted absolute left-2" />
          <input
            type="text"
            className="w-full bg-transparent border-none outline-none text-sm text-foreground pl-8 h-8 placeholder:text-muted"
            placeholder={selected.length === 0 ? placeholder : ''}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
          />
        </div>
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 max-h-[300px] overflow-y-auto bg-surface border border-border rounded-lg shadow-xl z-50 py-2">
          {loading ? (
            <div className="flex items-center justify-center py-6 text-muted">
              <Loader2 className="w-5 h-5 animate-spin" />
            </div>
          ) : options.length > 0 ? (
            <div className="px-1">
              {options.map((option) => {
                const isSelected = selected.some(s => s.id === option.id);
                return (
                  <div
                    key={option.id}
                    className={`group flex items-center justify-between px-3 py-2 rounded-md text-sm cursor-pointer transition-colors ${
                      isSelected ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/20 dark:text-primary-300' : 'hover:bg-surface-2 text-foreground'
                    }`}
                    onClick={(e) => { e.stopPropagation(); handleSelect(option); }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {option.imageUrl && (
                        <div className="w-8 h-8 rounded-full overflow-hidden shrink-0 border border-border">
                          <img src={option.imageUrl} alt="" className="w-full h-full object-cover" />
                        </div>
                      )}
                      <div className="flex flex-col truncate">
                        <span className="font-medium truncate">{option.label}</span>
                        {option.subLabel && <span className="text-xs text-muted truncate">{option.subLabel}</span>}
                      </div>
                    </div>
                    {option.link && (
                      <Link 
                        href={option.link}
                        target="_blank"
                        onClick={(e) => e.stopPropagation()}
                        className="p-1.5 text-muted hover:text-primary-600 hover:bg-white dark:hover:bg-black rounded-md transition-colors shrink-0"
                        title="View Profile in new tab"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="py-6 text-center focus:outline-none">
              <p className="text-sm text-muted">
                {query.length > 0 ? "No results found" : "Type to search"}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
