/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { AssistantActionRecord } from '../types';
import { History, RotateCcw, Check, Trash2, Send, FileEdit, X } from 'lucide-react';

interface ActivityLogDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  actions: AssistantActionRecord[];
  onUndoAction: (actionId: string) => void;
}

export const ActivityLogDrawer: React.FC<ActivityLogDrawerProps> = ({
  isOpen,
  onClose,
  actions,
  onUndoAction,
}) => {
  const [shouldRender, setShouldRender] = useState<boolean>(isOpen);
  const [isVisible, setIsVisible] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setIsVisible(true));
      });
      return () => window.cancelAnimationFrame(raf);
    } else {
      setIsVisible(false);
      const timer = window.setTimeout(() => setShouldRender(false), 200);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const active = document.activeElement;
        if (
          active instanceof HTMLInputElement ||
          active instanceof HTMLTextAreaElement ||
          active instanceof HTMLSelectElement ||
          (active instanceof HTMLElement && active.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  return (
    <>
      <div
        className={`fixed inset-0 z-40 transition-opacity duration-200 ${
          isVisible
            ? 'bg-neutral-950/20 opacity-100'
            : 'bg-neutral-950/0 opacity-0 pointer-events-none'
        }`}
        aria-hidden="true"
        onClick={onClose}
      />
      <aside
        role="dialog"
        aria-modal="false"
        aria-labelledby="activity-log-title"
        className={`fixed inset-y-0 right-0 z-40 w-[420px] max-w-[92vw] h-full bg-white border-l border-neutral-200 shadow-xl flex flex-col transform transition-transform duration-200 ease-out ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Sticky Drawer Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 shrink-0">
              <History className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="activity-log-title"
                className="text-[15px] font-bold text-neutral-900 truncate"
              >
                Journal d&apos;activité
              </h2>
              <span className="text-xs text-neutral-500">Historique et annulation rapide</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors shrink-0"
            aria-label="Fermer le journal d'activité"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Action List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {actions.length === 0 ? (
            <div className="text-center py-12 text-neutral-500 text-[13px]">
              Aucune action enregistrée pendant cette session.
            </div>
          ) : (
            actions.map((act) => (
              <div
                key={act.id}
                className={`rounded-xl border p-4 text-[13px] transition-colors ${
                  act.isUndone
                    ? 'border-neutral-200 bg-neutral-50 opacity-60'
                    : 'border-neutral-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {act.type === 'trash_spam' ? (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                        <Trash2 className="h-4 w-4" />
                      </span>
                    ) : act.type === 'send_reply' ? (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <Send className="h-4 w-4" />
                      </span>
                    ) : (
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-700">
                        <FileEdit className="h-4 w-4" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <h4 className="font-semibold text-neutral-900 truncate">{act.title}</h4>
                      <span className="text-xs tabular-nums text-neutral-400">
                        {act.timestamp}
                      </span>
                    </div>
                  </div>

                  {act.canUndo && !act.isUndone && (
                    <button
                      type="button"
                      onClick={() => onUndoAction(act.id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-blue-50 transition-colors shrink-0"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Annuler
                    </button>
                  )}

                  {act.isUndone && (
                    <span className="inline-flex items-center gap-1 text-xs text-neutral-500 shrink-0">
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Annulé
                    </span>
                  )}
                </div>

                <p className="mt-2 text-neutral-600 leading-relaxed">{act.details}</p>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-neutral-200 px-5 py-3.5 bg-neutral-50 flex justify-between items-center text-[13px] text-neutral-600 shrink-0">
          <span className="text-xs tabular-nums">
            {actions.filter((a) => !a.isUndone).length} action(s) active(s)
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-1.5 text-[13px] font-semibold text-white transition-colors"
          >
            Fermer
          </button>
        </div>
      </aside>
    </>
  );
};
