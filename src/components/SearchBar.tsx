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
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-neutral-400">
          <Search className="h-4 w-4" />
        </div>

        <input
          ref={ref}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Rechercher un expéditeur ou sujet..."
          className={`w-full rounded-lg border border-neutral-200 bg-neutral-50 py-2 pl-9 ${
            value ? 'pr-20' : 'pr-9'
          } text-[13px] text-neutral-900 placeholder:text-neutral-400 focus:border-blue-500 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600/15 transition-all`}
          aria-label="Rechercher des e-mails par expéditeur, sujet ou contenu"
        />

        <div className="absolute inset-y-0 right-0 flex items-center pr-2 gap-1.5">
          {value ? (
            <>
              <span className="hidden sm:inline-block font-mono text-[11px] tabular-nums text-neutral-500">
                {resultCount}/{totalCount}
              </span>
              <button
                type="button"
                onClick={onClear}
                className="rounded-md p-1 text-neutral-400 hover:bg-neutral-200 hover:text-neutral-800 transition-colors"
                title="Effacer la recherche (Esc)"
                aria-label="Effacer la recherche"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <kbd className="hidden sm:inline-flex items-center justify-center rounded border border-neutral-200 bg-white px-1.5 py-0.5 text-[11px] font-mono font-medium text-neutral-400">
              /
            </kbd>
          )}
        </div>
      </div>
    );
  }
);

SearchBar.displayName = 'SearchBar';
