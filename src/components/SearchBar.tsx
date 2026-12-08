/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { forwardRef } from 'react';
import { Search, X } from 'lucide-react';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onClear: () => void;
  resultCount: number;
  totalCount: number;
}

export const SearchBar = forwardRef<HTMLInputElement, SearchBarProps>(
  ({ value, onChange, onClear, resultCount, totalCount }, ref) => {
    return (
      <div className="relative flex-1 min-w-0">
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-stone-400">
          <Search className="h-4 w-4" />
        </div>

        <input
          ref={ref}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Rechercher par expéditeur ou sujet..."
          className={`w-full rounded-xl border border-stone-200/90 bg-stone-50/70 py-2 pl-9 ${
            value ? 'pr-9 sm:pr-20' : 'pr-3 sm:pr-10'
          } text-xs text-stone-900 placeholder:text-stone-400 focus:border-stone-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-stone-200 transition-all`}
          aria-label="Filter emails by sender, subject, or content keywords"
        />

        <div className="absolute inset-y-0 right-0 flex items-center pr-2 gap-1.5">
          {value ? (
            <>
              <span className="hidden sm:inline-block rounded-md bg-stone-200/70 px-1.5 py-0.5 text-[10px] font-medium text-stone-600">
                {resultCount} / {totalCount}
              </span>
              <button
                type="button"
                onClick={onClear}
                className="rounded-md p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-700 transition-colors"
                title="Clear search query (Esc)"
                aria-label="Clear search query"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <kbd className="hidden sm:inline-flex items-center justify-center rounded border border-stone-200 bg-white px-1.5 py-0.5 text-[10px] font-mono font-medium text-stone-400 shadow-2xs">
              /
            </kbd>
          )}
        </div>
      </div>
    );
  }
);

SearchBar.displayName = 'SearchBar';
