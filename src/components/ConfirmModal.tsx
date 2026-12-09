/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { AlertTriangle, Trash2, Send, X, ShieldAlert, MailX, Check } from 'lucide-react';
import { getSenderAvatarStyle } from '../utils/emailVisuals';

export interface ConfirmSenderSummary {
  senderName: string;
  senderEmail: string;
  countLabel: string;
  unreadLabel?: string;
  badgeLabel?: string;
  badgeTone?: 'spam' | 'newsletter' | 'neutral';
  effects: string[];
}

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  type?: 'danger' | 'primary' | 'warning' | 'unsubscribe';
  affectedItems?: string[];
  senderSummary?: ConfirmSenderSummary;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Annuler',
  type = 'danger',
  affectedItems,
  senderSummary,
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

  const senderAvatar = senderSummary
    ? getSenderAvatarStyle(senderSummary.senderName, senderSummary.senderEmail)
    : null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-neutral-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={onCancel}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              type === 'danger'
                ? 'bg-rose-50 text-rose-600'
                : type === 'warning'
                ? 'bg-amber-50 text-amber-600'
                : type === 'unsubscribe'
                ? 'bg-blue-50 text-blue-600'
                : 'bg-blue-600 text-white'
            }`}
          >
            {type === 'danger' ? (
              senderSummary?.badgeTone === 'spam' ? (
                <ShieldAlert className="h-5 w-5" />
              ) : (
                <Trash2 className="h-5 w-5" />
              )
            ) : type === 'unsubscribe' ? (
              <MailX className="h-5 w-5" />
            ) : type === 'primary' ? (
              <Send className="h-5 w-5" />
            ) : (
              <AlertTriangle className="h-5 w-5" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h3 id="confirm-modal-title" className="text-base font-bold text-neutral-900">
              {title}
            </h3>
            <p className="mt-1 text-[13px] text-neutral-600 leading-relaxed">{message}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-800 transition-colors"
            aria-label="Fermer la fenêtre de confirmation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Rich Apple-style Sender Context Card */}
        {senderSummary && senderAvatar && (
          <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-3.5 space-y-3">
            <div className="flex items-center gap-3">
              <div
                aria-hidden="true"
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-1 ${senderAvatar.bgClass} ${senderAvatar.textClass} ${senderAvatar.ringClass}`}
              >
                {senderAvatar.initials}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[13px] font-bold text-neutral-900 truncate">
                    {senderSummary.senderName}
                  </span>
                  {senderSummary.badgeLabel && (
                    <span
                      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${
                        senderSummary.badgeTone === 'spam'
                          ? 'border-rose-200 bg-rose-50 text-rose-700'
                          : senderSummary.badgeTone === 'newsletter'
                          ? 'border-orange-200 bg-orange-50 text-orange-700'
                          : 'border-neutral-200 bg-white text-neutral-700'
                      }`}
                    >
                      {senderSummary.badgeLabel}
                    </span>
                  )}
                </div>
                <p className="text-xs text-neutral-500 truncate">{senderSummary.senderEmail}</p>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[13px] font-bold text-neutral-900 tabular-nums">
                  {senderSummary.countLabel}
                </div>
                {senderSummary.unreadLabel && (
                  <div className="text-[11px] text-neutral-500 tabular-nums">
                    {senderSummary.unreadLabel}
                  </div>
                )}
              </div>
            </div>

            {senderSummary.effects.length > 0 && (
              <ul className="border-t border-neutral-200/80 pt-2.5 space-y-1.5">
                {senderSummary.effects.map((effect, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs text-neutral-700">
                    <Check className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                    <span>{effect}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {affectedItems && affectedItems.length > 0 && (
          <div className="mt-3 max-h-36 overflow-y-auto rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-xs text-neutral-700">
            <span className="font-semibold text-neutral-800">
              Messages concernés ({affectedItems.length}) :
            </span>
            <ul className="mt-1.5 space-y-1">
              {affectedItems.map((item, idx) => (
                <li key={idx} className="truncate text-neutral-600">
                  • {item}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-4 py-2 text-[13px] font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition-colors ${
              type === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-blue-600 hover:bg-blue-700'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
