/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { X, Command, Keyboard, ArrowUpDown, Archive, Trash2, Reply, Search, CornerDownLeft } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shortcutGroups = [
    {
      title: 'Navigation',
      shortcuts: [
        { keys: ['↓', 'or', 'j'], description: 'Move selection to next email' },
        { keys: ['↑', 'or', 'k'], description: 'Move selection to previous email' },
        { keys: ['Enter', 'or', 'o'], description: 'Open selected email details' },
        { keys: ['Esc'], description: 'Close modals / clear search / deselect' },
      ],
    },
    {
      title: 'Primary Actions',
      shortcuts: [
        { keys: ['e'], description: 'Archive selected email immediately' },
        { keys: ['d'], description: 'Delete / Trash selected email' },
        { keys: ['r'], description: 'Open selected email in Reply Desk' },
      ],
    },
    {
      title: 'Workflow & Search',
      shortcuts: [
        { keys: ['/'], description: 'Focus search bar to filter emails' },
        { keys: ['?'], description: 'Open this keyboard shortcuts cheatsheet' },
        { keys: ['←', '→'], description: 'Navigate drafts when inside Reply Desk' },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-stone-200/90 bg-white p-6 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-stone-900 text-stone-100">
              <Keyboard className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="shortcuts-modal-title"
                className="text-base font-semibold tracking-tight text-stone-900"
              >
                Keyboard Shortcuts
              </h2>
              <p className="text-xs text-stone-500">
                Speed up your email triage without touching your mouse
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition-colors"
            aria-label="Close shortcuts modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Shortcuts list grouped */}
        <div className="mt-5 space-y-5 max-h-[60vh] overflow-y-auto pr-1">
          {shortcutGroups.map((group) => (
            <div key={group.title}>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500 mb-2.5">
                {group.title}
              </h3>
              <div className="rounded-xl border border-stone-200/70 bg-stone-50/50 divide-y divide-stone-200/60 overflow-hidden text-xs">
                {group.shortcuts.map((sc, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-3.5 py-2.5 hover:bg-white/80 transition-colors"
                  >
                    <span className="text-stone-700 font-medium">
                      {sc.description}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {sc.keys.map((k, kIdx) =>
                        k === 'or' ? (
                          <span key={kIdx} className="text-[11px] text-stone-400 px-1">
                            or
                          </span>
                        ) : (
                          <kbd
                            key={kIdx}
                            className="inline-flex min-w-[24px] items-center justify-center rounded-md border border-stone-300/80 bg-white px-2 py-0.5 text-xs font-mono font-medium text-stone-800 shadow-2xs"
                          >
                            {k}
                          </kbd>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Footer tip */}
        <div className="mt-5 pt-3 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
            Shortcuts are disabled while actively typing inside inputs
          </span>
          <button
            onClick={onClose}
            className="rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-medium text-stone-100 hover:bg-stone-800 transition-colors"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
};
