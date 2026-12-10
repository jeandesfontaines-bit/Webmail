/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { EmailMessage, EmailAttachment } from '../types';
import { AttachmentList } from './AttachmentList';
import { getSenderInitials, getRowBadges } from '../utils/emailVisuals';
import { isHtmlEmail, buildSafeSrcDoc, countRemoteImages } from '../utils/emailHtml';
import { X, Trash2, Archive, Reply, AlertCircle, ImageOff, Tag } from 'lucide-react';

interface EmailDetailModalProps {
  email: EmailMessage | null;
  isOpen: boolean;
  onClose: () => void;
  onReply: (emailId: string) => void;
  onTrash: (emailId: string) => void;
  onArchive: (emailId: string) => void;
  onDownloadAttachment?: (emailId: string, attachment: EmailAttachment) => Promise<void>;
}

export const EmailDetailModal: React.FC<EmailDetailModalProps> = ({
  email,
  isOpen,
  onClose,
  onReply,
  onTrash,
  onArchive,
  onDownloadAttachment,
}) => {
  const [showRemoteImages, setShowRemoteImages] = useState(false);

  useEffect(() => {
    setShowRemoteImages(false);
  }, [email?.id, isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen || !email) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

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

  const initials = getSenderInitials(email.senderName, email.senderEmail);
  const badges = getRowBadges(email);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-detail-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] rounded-2xl border border-neutral-200 bg-white shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-start justify-between border-b border-neutral-200 px-5 py-4 bg-white">
          <div className="flex-1 pr-4 min-w-0">
            {badges.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 mb-1">
                {badges.map((badge) => (
                  <span
                    key={badge.label}
                    className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500"
                  >
                    {badge.kind === 'urgent' ? (
                      <AlertCircle className="h-3 w-3 shrink-0" />
                    ) : badge.kind === 'action' ? (
                      <Reply className="h-3 w-3 shrink-0" />
                    ) : (
                      <Tag className="h-3 w-3 shrink-0 text-neutral-400" />
                    )}
                    {badge.label}
                  </span>
                ))}
              </div>
            )}
            <h2
              id="email-detail-title"
              className="text-base font-bold text-neutral-900 break-words leading-snug"
            >
              {email.subject || '(Sans objet)'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors shrink-0"
            aria-label="Fermer le message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Sender & Date Bar */}
        <div className="px-5 py-3 border-b border-neutral-200 bg-white flex flex-wrap items-center justify-between gap-2 text-[13px]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              aria-hidden="true"
              className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[10px] font-semibold text-neutral-600"
            >
              {initials}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-neutral-900 truncate">{email.senderName}</div>
              {email.senderEmail && (
                <div className="text-xs text-neutral-500 truncate">&lt;{email.senderEmail}&gt;</div>
              )}
            </div>
          </div>

          <div className="text-neutral-500 text-right shrink-0 tabular-nums text-xs">
            <div>
              {new Date(email.date).toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </div>
            <div className="text-neutral-400">
              {new Date(email.date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
            </div>
          </div>
        </div>

        {email.actionReason && (
          <div className="mx-5 mt-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 text-[13px] text-neutral-700">
            <span className="font-semibold text-neutral-900">Analyse Sift : </span>
            <span>{email.actionReason}</span>
          </div>
        )}

        {/* Email Body Content (14px) */}
        {email.body && isHtmlEmail(email.body) ? (
          (() => {
            const remoteImageCount = countRemoteImages(email.body);
            return (
              <div className="flex-1 flex flex-col min-h-0">
                {remoteImageCount > 0 && !showRemoteImages && (
                  <div className="mx-5 mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs text-neutral-700">
                    <div className="flex items-center gap-2 min-w-0">
                      <ImageOff className="h-3.5 w-3.5 text-neutral-500 shrink-0" />
                      <span>
                        Images distantes bloquées ({remoteImageCount}) pour votre confidentialité.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowRemoteImages(true)}
                      className="rounded-md border border-neutral-200 bg-white hover:bg-neutral-100 px-2.5 py-1 text-xs font-semibold text-blue-600 transition-colors shrink-0"
                    >
                      Afficher les images
                    </button>
                  </div>
                )}
                <iframe
                  title={`Contenu de ${email.subject}`}
                  sandbox="allow-popups allow-popups-to-escape-sandbox"
                  srcDoc={buildSafeSrcDoc(email.body, {
                    padding: '16px 18px',
                    blockRemoteImages: !showRemoteImages,
                  })}
                  className="w-full flex-1 min-h-[280px] border-0 bg-white"
                />
              </div>
            );
          })()
        ) : (
          <div className="flex-1 overflow-y-auto px-5 py-4 font-sans text-sm text-neutral-800 leading-relaxed whitespace-pre-wrap break-words">
            {email.body || email.snippet || '(Message vide)'}
          </div>
        )}

        {/* Attachments strip (mobile/modal reader) */}
        {onDownloadAttachment && email.attachments && email.attachments.length > 0 && (
          <div className="pb-3">
            <AttachmentList
              emailId={email.id}
              attachments={email.attachments}
              onDownload={onDownloadAttachment}
              compact
            />
          </div>
        )}

        {/* Modal Action Footer: Ghost icons + single cobalt primary CTA */}
        <div className="flex items-center justify-between gap-2 border-t border-neutral-200 px-5 py-3.5 bg-neutral-50">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onArchive(email.id);
                onClose();
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 transition-colors"
              aria-label="Archiver ce message"
              title="Archiver"
            >
              <Archive className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                onTrash(email.id);
                onClose();
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
              aria-label="Supprimer ce message"
              title="Supprimer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onReply(email.id);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition-colors"
          >
            <Reply className="h-4 w-4" />
            <span>Répondre</span>
          </button>
        </div>
      </div>
    </div>
  );
};
