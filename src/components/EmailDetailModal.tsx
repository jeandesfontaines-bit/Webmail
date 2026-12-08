/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { EmailMessage } from '../types';
import {
  X,
  Trash2,
  Archive,
  Reply,
  ShieldCheck,
  AlertTriangle,
  Tag,
  Calendar,
  User,
  CheckCircle,
} from 'lucide-react';

interface EmailDetailModalProps {
  email: EmailMessage | null;
  isOpen: boolean;
  onClose: () => void;
  onReply: (emailId: string) => void;
  onTrash: (emailId: string) => void;
  onArchive: (emailId: string) => void;
}

function isHtmlEmail(body: string): boolean {
  return /<(html|head|body|div|p|table|tr|td|br|span|a|img|style)\b[^>]*>/i.test(body);
}

function buildSafeSrcDoc(html: string): string {
  const baseStyles = `<style>
    html, body {
      margin: 0;
      padding: 14px 18px;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 13px;
      line-height: 1.55;
      color: #292524;
      background: #ffffff;
      word-break: break-word;
    }
    img { max-width: 100%; height: auto; }
    table { max-width: 100% !important; }
    a { color: #2563eb; }
  </style>`;
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}${baseStyles}`);
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8" />${baseStyles}</head><body>${html}</body></html>`;
}

export const EmailDetailModal: React.FC<EmailDetailModalProps> = ({
  email,
  isOpen,
  onClose,
  onReply,
  onTrash,
  onArchive,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen || !email) return;

      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'e') {
        onArchive(email.id);
        onClose();
      } else if (e.key === 'd') {
        onTrash(email.id);
        onClose();
      } else if (e.key === 'r') {
        onClose();
        onReply(email.id);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, email, onClose, onArchive, onTrash, onReply]);

  if (!isOpen || !email) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] rounded-2xl border border-stone-200/90 bg-white shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between border-b border-stone-100 px-4 sm:px-6 py-3.5 sm:py-4 bg-stone-50/70">
          <div className="flex-1 pr-4 min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-stone-500">
                {email.category.replace('_', ' ')}
              </span>
              {email.priority === 'urgent' && (
                <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                  Urgent
                </span>
              )}
            </div>
            <h2
              id="email-detail-title"
              className="mt-1 text-sm sm:text-base font-semibold text-stone-900 break-words"
            >
              {email.subject}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-200/70 hover:text-stone-700 transition-colors shrink-0"
            aria-label="Close email details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sender & Date Bar */}
        <div className="px-4 sm:px-6 py-3 border-b border-stone-100 bg-white flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-stone-100 text-stone-800 font-semibold">
              {(email.senderName || email.senderEmail)[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-stone-900 truncate">{email.senderName}</div>
              <div className="text-stone-400 truncate">&lt;{email.senderEmail}&gt;</div>
            </div>
          </div>

          <div className="text-stone-400 text-right shrink-0">
            <div>
              {new Date(email.date).toLocaleDateString([], {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })}
            </div>
            <div className="text-[11px]">
              {new Date(email.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>

        {/* Reason / Analysis Card if flagged */}
        {email.actionReason && (
          <div className="mx-4 sm:mx-6 mt-3 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs text-stone-800 flex items-center gap-2">
            <span className="font-semibold text-stone-900">Assistant note:</span>
            <span>{email.actionReason}</span>
          </div>
        )}

        {/* Email Body Content */}
        {email.body && isHtmlEmail(email.body) ? (
          <iframe
            title={`Contenu de ${email.subject}`}
            sandbox=""
            srcDoc={buildSafeSrcDoc(email.body)}
            className="w-full flex-1 min-h-[280px] sm:min-h-[340px] border-0 bg-white"
          />
        ) : (
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 font-sans text-xs sm:text-[13px] text-stone-800 leading-relaxed whitespace-pre-wrap break-words">
            {email.body || email.snippet || '(Message vide)'}
          </div>
        )}

        {/* Tags */}
        {email.tags && email.tags.length > 0 && (
          <div className="px-4 sm:px-6 py-2.5 border-t border-stone-100 bg-stone-50/50 flex items-center gap-2 text-xs">
            <Tag className="h-3 w-3 text-stone-400 shrink-0" />
            <div className="flex flex-wrap gap-1">
              {email.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md bg-white border border-stone-200/80 px-2 py-0.5 text-[10px] font-medium text-stone-600"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Modal Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 px-4 sm:px-6 py-3 sm:py-4 bg-stone-50/80">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onTrash(email.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Supprimer</span>
              <kbd className="hidden sm:inline font-mono text-[9px] text-stone-400">d</kbd>
            </button>
            <button
              onClick={() => {
                onArchive(email.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-2.5 sm:px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 transition-colors"
            >
              <Archive className="h-3.5 w-3.5" />
              <span>Archiver</span>
              <kbd className="hidden sm:inline font-mono text-[9px] text-stone-400">e</kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100 transition-colors"
            >
              Fermer <kbd className="hidden sm:inline font-mono text-[9px] text-stone-400">Esc</kbd>
            </button>
            <button
              onClick={() => {
                onClose();
                onReply(email.id);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3 sm:px-4 py-1.5 text-xs font-semibold text-stone-100 shadow-2xs hover:bg-stone-800 transition-colors"
            >
              <Reply className="h-3.5 w-3.5" />
              <span>Répondre</span>
              <kbd className="hidden sm:inline font-mono text-[9px] text-stone-400">r</kbd>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
