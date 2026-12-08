/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AssistantActionRecord } from '../types';
import { History, RotateCcw, Check, Trash2, Send, FileEdit, X, ShieldAlert } from 'lucide-react';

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
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-stone-900/40 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="activity-log-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200 border-l border-stone-200/90"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-stone-900 text-stone-100">
              <History className="h-4 w-4" />
            </div>
            <div>
              <h2 id="activity-log-title" className="text-sm font-bold text-stone-900">
                Assistant Activity Log
              </h2>
              <span className="text-[11px] text-stone-400">Full audit trail & 1-tap Undo</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition-colors"
            aria-label="Close activity log"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Subhead explanation */}
        <div className="bg-stone-50 border-b border-stone-100 px-5 py-2.5 text-xs text-stone-600">
          Review operations executed automatically in Act Mode or manually in Suggest Mode.
        </div>

        {/* Action List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {actions.length === 0 ? (
            <div className="text-center py-12 text-stone-400 text-xs">
              No actions logged yet in this session.
            </div>
          ) : (
            actions.map((act) => (
              <div
                key={act.id}
                className={`rounded-xl border p-3.5 text-xs transition-colors ${
                  act.isUndone
                    ? 'border-stone-200 bg-stone-50/50 opacity-60'
                    : 'border-stone-200/80 bg-white shadow-2xs'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {act.type === 'trash_spam' ? (
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-100 text-rose-800">
                        <Trash2 className="h-3.5 w-3.5" />
                      </span>
                    ) : act.type === 'send_reply' ? (
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-stone-900 text-stone-100">
                        <Send className="h-3.5 w-3.5" />
                      </span>
                    ) : (
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-stone-100 text-stone-700">
                        <FileEdit className="h-3.5 w-3.5" />
                      </span>
                    )}
                    <div>
                      <h4 className="font-semibold text-stone-900">{act.title}</h4>
                      <span className="text-[10px] text-stone-400">{act.timestamp}</span>
                    </div>
                  </div>

                  {act.canUndo && !act.isUndone && (
                    <button
                      onClick={() => onUndoAction(act.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-50 hover:text-stone-900 transition-colors"
                    >
                      <RotateCcw className="h-3 w-3 text-stone-500" />
                      Undo
                    </button>
                  )}

                  {act.isUndone && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-stone-400 italic">
                      <Check className="h-3 w-3 text-emerald-600" />
                      Undone
                    </span>
                  )}
                </div>

                <p className="mt-2 text-stone-600 leading-relaxed">{act.details}</p>
                <div className="mt-2 text-[10px] text-stone-400">
                  Target items: {act.targetEmailIds.length} message(s)
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-stone-200 p-4 bg-stone-50 flex justify-between items-center text-xs text-stone-500">
          <span>{actions.filter((a) => !a.isUndone).length} active action(s)</span>
          <button
            onClick={onClose}
            className="rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 font-medium text-stone-700 hover:bg-stone-100 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
