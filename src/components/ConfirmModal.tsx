/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { AlertTriangle, Trash2, Send, CheckCircle2, X } from 'lucide-react';

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  type?: 'danger' | 'primary' | 'warning';
  affectedItems?: string[];
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  type = 'danger',
  affectedItems,
  onConfirm,
  onCancel,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onCancel]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-stone-200/90 bg-white p-6 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              type === 'danger'
                ? 'bg-rose-100 text-rose-800'
                : type === 'warning'
                ? 'bg-amber-100 text-amber-800'
                : 'bg-stone-900 text-stone-100'
            }`}
          >
            {type === 'danger' ? (
              <Trash2 className="h-5 w-5" />
            ) : type === 'primary' ? (
              <Send className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 id="confirm-modal-title" className="text-base font-semibold text-stone-900">
              {title}
            </h3>
            <p className="mt-1 text-xs text-stone-600 leading-relaxed">{message}</p>

            {affectedItems && affectedItems.length > 0 && (
              <div className="mt-3 max-h-36 overflow-y-auto rounded-xl border border-stone-200/80 bg-stone-50 p-3 text-xs text-stone-700">
                <span className="font-semibold text-stone-800">
                  Target items ({affectedItems.length}):
                </span>
                <ul className="mt-1 space-y-1">
                  {affectedItems.map((item, idx) => (
                    <li key={idx} className="truncate text-stone-600">
                      • {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <button
            onClick={onCancel}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition-colors"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-xl px-4 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors ${
              type === 'danger'
                ? 'bg-rose-700 hover:bg-rose-800'
                : 'bg-stone-900 hover:bg-stone-800'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
