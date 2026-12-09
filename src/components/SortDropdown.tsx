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

const FR_SORT_LABELS: Record<SortOption, { label: string; shortLabel: string }> = {
  date_desc: { label: 'Date : plus récents', shortLabel: 'Récents' },
  date_asc: { label: 'Date : plus anciens', shortLabel: 'Anciens' },
  priority_desc: { label: 'Priorité : haute → basse', shortLabel: 'Priorité' },
  priority_asc: { label: 'Priorité : basse → haute', shortLabel: 'Secondaires' },
};

export const SortDropdown: React.FC<SortDropdownProps> = ({
  currentSort,
  onSortChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const activeMeta = FR_SORT_LABELS[currentSort] || FR_SORT_LABELS.date_desc;

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="true"
        aria-expanded={isOpen}
        aria-label={`Trier les e-mails (${activeMeta.shortLabel})`}
        className="inline-flex h-[38px] items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 text-[13px] font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 focus:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600/30 transition-colors whitespace-nowrap"
      >
        <ArrowUpDown className="h-3.5 w-3.5 text-neutral-500" />
        <span className="font-medium text-neutral-800">{activeMeta.shortLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-neutral-400 transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-orientation="vertical"
          className="absolute right-0 z-30 mt-1.5 w-56 origin-top-right rounded-xl border border-neutral-200 bg-white p-1.5 shadow-lg"
        >
          <div className="px-2.5 py-1.5 text-xs font-semibold text-neutral-500 border-b border-neutral-100">
            Trier par
          </div>

          <div className="py-1 space-y-0.5">
            {SORT_OPTIONS.map((option) => {
              const isSelected = option.id === currentSort;
              const isPriority = option.id.startsWith('priority');
              const frMeta = FR_SORT_LABELS[option.id];

              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onSortChange(option.id);
                    setIsOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] text-left transition-colors ${
                    isSelected
                      ? 'bg-blue-600/10 text-blue-700 font-semibold'
                      : 'text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {isPriority ? (
                      <AlertCircle className="h-4 w-4 text-amber-600" />
                    ) : (
                      <Calendar className="h-4 w-4 text-neutral-500" />
                    )}
                    <span>{frMeta.label}</span>
                  </div>
                  {isSelected && <Check className="h-4 w-4 text-blue-600 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
