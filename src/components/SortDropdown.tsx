/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect } from 'react';
import { ArrowUpDown, Check, ChevronDown, Calendar, AlertCircle } from 'lucide-react';
import { SortOption, SORT_OPTIONS } from '../services/emailSearchSort';

interface SortDropdownProps {
  currentSort: SortOption;
  onSortChange: (newSort: SortOption) => void;
}

export const SortDropdown: React.FC<SortDropdownProps> = ({
  currentSort,
  onSortChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Close on Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const activeOption =
    SORT_OPTIONS.find((opt) => opt.id === currentSort) || SORT_OPTIONS[0];

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="true"
        aria-expanded={isOpen}
        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200/90 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 shadow-2xs hover:bg-stone-50 hover:text-stone-900 focus:outline-hidden focus:ring-2 focus:ring-stone-400 transition-colors"
      >
        <ArrowUpDown className="h-3.5 w-3.5 text-stone-500" />
        <span className="hidden sm:inline text-stone-500">Sort:</span>
        <span className="font-semibold text-stone-800">{activeOption.shortLabel}</span>
        <ChevronDown
          className={`h-3 w-3 text-stone-400 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-orientation="vertical"
          className="absolute right-0 z-30 mt-1.5 w-56 origin-top-right rounded-xl border border-stone-200 bg-white p-1 shadow-lg ring-1 ring-black/5 animate-in fade-in zoom-in-95 duration-100"
        >
          <div className="px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-stone-400 border-b border-stone-100">
            Sort inbox by
          </div>

          <div className="py-1">
            {SORT_OPTIONS.map((option) => {
              const isSelected = option.id === currentSort;
              const isPriority = option.id.startsWith('priority');

              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSortChange(option.id);
                    setIsOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-xs text-left transition-colors ${
                    isSelected
                      ? 'bg-stone-100 text-stone-900 font-semibold'
                      : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {isPriority ? (
                      <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                    ) : (
                      <Calendar className="h-3.5 w-3.5 text-stone-500" />
                    )}
                    <span>{option.label}</span>
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 text-stone-900 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
