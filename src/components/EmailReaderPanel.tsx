/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { EmailMessage, EmailAttachment } from '../types';
import { AttachmentList } from './AttachmentList';
import { generateAiDraftResponse } from '../services/aiDraft';
import { generateDraftResponse } from '../services/assistant';
import {
  getSenderInitials,
  getRowBadges,
  getCategoryBadgeMeta,
} from '../utils/emailVisuals';
import { SenderGroup } from '../services/senderAnalytics';
import { isHtmlEmail, buildSafeSrcDoc, countRemoteImages } from '../utils/emailHtml';
import {
  Archive,
  Trash2,
  Send,
  Sparkles,
  Copy,
  Check,
  Inbox,
  MailOpen,
  RotateCcw,
  AlertCircle,
  Reply,
  FileText,
  MailX,
  ShieldAlert,
  ImageOff,
  Tag,
  X,
  Loader2,
} from 'lucide-react';

interface EmailReaderPanelProps {
  email: EmailMessage | null;
  senderStats?: SenderGroup | null;
  onArchive: (id: string) => void;
  onTrash: (id: string) => void;
  onRestore?: (id: string) => void;
  onToggleUnread?: (id: string) => void;
  onUnsubscribeSender?: (group: SenderGroup) => void;
  onMarkSenderSpam?: (group: SenderGroup) => void;
  onSendReply: (emailId: string, replyText: string) => void;
  onSaveDraft: (emailId: string, replyText: string) => void;
  onDownloadAttachment?: (emailId: string, attachment: EmailAttachment) => Promise<void>;
  onClose?: () => void;
  isBodyLoading?: boolean;
  showToast: (msg: string) => void;
}

export const EmailReaderPanel: React.FC<EmailReaderPanelProps> = ({
  email,
  senderStats,
  onArchive,
  onTrash,
  onRestore,
  onToggleUnread,
  onUnsubscribeSender,
  onMarkSenderSpam,
  onSendReply,
  onSaveDraft,
  onDownloadAttachment,
  onClose,
  isBodyLoading = false,
  showToast,
}) => {
  const [tone, setTone] = useState<'concise' | 'professional' | 'friendly' | 'custom'>('concise');
  const [draftText, setDraftText] = useState<string>('');
  const [isAiGenerating, setIsAiGenerating] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [showRemoteImages, setShowRemoteImages] = useState<boolean>(false);

  // Reset remote image allowance whenever switching to a different email
  useEffect(() => {
    setShowRemoteImages(false);
  }, [email?.id]);

  const canReply = Boolean(
    email && email.status !== 'trashed' && email.status !== 'sent' && email.status !== 'draft'
  );

  // Generate or reset draft when email changes
  useEffect(() => {
    if (!email || !canReply) {
      setDraftText('');
      return;
    }

    let isMounted = true;
    const fetchDraft = async () => {
      setIsAiGenerating(true);
      try {
        const res = await generateAiDraftResponse(
          email,
          tone === 'custom' ? 'concise' : tone
        );
        if (isMounted) setDraftText(res.draft);
      } catch {
        if (isMounted) {
          setDraftText(
            generateDraftResponse(email, tone === 'custom' ? 'concise' : tone)
          );
        }
      } finally {
        if (isMounted) setIsAiGenerating(false);
      }
    };

    fetchDraft();
    return () => {
      isMounted = false;
    };
  }, [email?.id, tone, canReply]);

  const handleToneChange = (newTone: 'concise' | 'professional' | 'friendly') => {
    setTone(newTone);
  };

  const handleCopy = () => {
    if (!draftText) return;
    navigator.clipboard.writeText(draftText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    showToast('Brouillon copié dans le presse-papier.');
  };

  if (!email) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-white text-center select-none">
        <div className="h-11 w-11 rounded-xl bg-neutral-100 flex items-center justify-center text-neutral-500 mb-3">
          <Inbox className="h-5 w-5" />
        </div>
        <p className="text-sm font-semibold text-neutral-800">
          Sélectionnez un message pour le lire
        </p>
        <p className="text-[13px] text-neutral-500 mt-1 max-w-sm leading-relaxed">
          Utilisez les flèches du clavier (↑/↓) ou cliquez sur un e-mail dans la liste pour afficher son contenu.
        </p>
      </div>
    );
  }

  const initials = getSenderInitials(email.senderName, email.senderEmail);
  const badges = getRowBadges(email);
  const fallbackCategory = getCategoryBadgeMeta(email.category);

  return (
    <article
      aria-label={`Lecture : ${email.subject || '(Sans objet)'}`}
      className="flex-1 min-w-0 w-full flex flex-col h-full bg-white overflow-y-auto"
    >
      {/* Top Sticky Toolbar: Neutral text+icon category cues + clean icon actions */}
      <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-neutral-200 bg-white/95 px-4 lg:px-6 py-2.5 backdrop-blur-md">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          {email.status === 'inbox' && badges.length > 0 ? (
            badges.map((badge) => (
              <span
                key={badge.label}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500"
              >
                {badge.kind === 'urgent' ? (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                ) : badge.kind === 'action' ? (
                  <Reply className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                ) : (
                  <Tag className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
                )}
                <span>{badge.label}</span>
              </span>
            ))
          ) : email.status === 'inbox' ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-500">
              <Tag className="h-3.5 w-3.5 shrink-0 text-neutral-400" />
              <span>{fallbackCategory.label}</span>
            </span>
          ) : null}

          {email.status === 'trashed' && (
            <span className="text-xs font-medium text-neutral-500">
              Dans la corbeille
            </span>
          )}
          {email.status === 'sent' && (
            <span className="text-xs font-medium text-neutral-500">
              Envoyé
            </span>
          )}
          {email.status === 'draft' && (
            <span className="text-xs font-medium text-neutral-500">
              Brouillon
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {email.status === 'trashed' && onRestore ? (
            <button
              type="button"
              onClick={() => onRestore(email.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-[13px] font-semibold text-white transition-colors"
              title="Restaurer dans la boîte de réception"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Restaurer</span>
            </button>
          ) : (
            <>
              {onToggleUnread && (
                <button
                  type="button"
                  onClick={() => onToggleUnread(email.id)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
                  title="Marquer comme non lu"
                  aria-label="Marquer comme non lu"
                >
                  <MailOpen className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={() => onArchive(email.id)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
                title="Archiver (e)"
                aria-label="Archiver ce message"
              >
                <Archive className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => onTrash(email.id)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                title="Supprimer (d)"
                aria-label="Supprimer ce message"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}

          {onClose && (
            <>
              <div className="h-4 w-px bg-neutral-200 mx-1" />
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
                title="Fermer (Échap)"
                aria-label="Fermer le panneau de lecture"
              >
                <X className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Single-Column Full-Width Reader Surface (no max-w auto-centering, no nested card box) */}
      <div className="w-full px-4 lg:px-6 py-5 flex-1 flex flex-col">
        {/* Subject */}
        <h2 className="text-lg font-bold text-neutral-900 tracking-tight leading-snug">
          {email.subject || '(Sans objet)'}
        </h2>

        {/* Sender & Recipient Bar */}
        <div className="mt-3 flex items-start justify-between gap-4 border-b border-neutral-200 pb-3.5">
          <div className="flex items-start gap-2.5 min-w-0">
            <div
              aria-hidden="true"
              className="mt-0.5 h-[22px] w-[22px] rounded-full bg-neutral-100 text-neutral-600 flex items-center justify-center font-semibold text-[10px] shrink-0"
            >
              {initials}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-[13.5px] font-semibold text-neutral-900 truncate">
                  {email.senderName || email.senderEmail}
                </span>
                {email.senderEmail && (
                  <span className="text-xs text-neutral-500 truncate">
                    &lt;{email.senderEmail}&gt;
                  </span>
                )}
              </div>
              <div className="text-xs text-neutral-500 mt-0.5 truncate">
                À : {email.recipientEmail || 'moi'}
              </div>
            </div>
          </div>

          <div className="text-neutral-500 text-right shrink-0 tabular-nums">
            <div className="text-xs font-medium text-neutral-700">
              {new Date(email.date).toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
              })}
            </div>
            <div className="text-[11px] text-neutral-400">
              {new Date(email.date).toLocaleTimeString('fr-FR', {
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          </div>
        </div>

        {/* Sender Intelligence Bar (newsletters / spam / mailing lists) */}
        {senderStats &&
          email.status === 'inbox' &&
          (senderStats.kind === 'newsletter' ||
            senderStats.kind === 'spam' ||
            senderStats.canUnsubscribe) && (
            <div className="mt-3 border-b border-neutral-200 pb-3 flex flex-wrap items-center justify-between gap-3 text-[13px]">
              <div className="min-w-0">
                <p className="font-medium text-neutral-800">
                  {senderStats.senderName} —{' '}
                  <span className="tabular-nums font-semibold text-neutral-900">
                    {senderStats.windowCount} message{senderStats.windowCount > 1 ? 's' : ''}
                  </span>{' '}
                  ces 30 derniers jours
                </p>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {senderStats.kind === 'spam'
                    ? 'Expéditeur identifié comme spam ou indésirable.'
                    : 'Liste de diffusion détectée — vous pouvez vous désabonner ou bloquer cet expéditeur.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {senderStats.canUnsubscribe && onUnsubscribeSender && (
                  <button
                    type="button"
                    onClick={() => onUnsubscribeSender(senderStats)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
                  >
                    <MailX className="h-3.5 w-3.5" />
                    Se désabonner
                  </button>
                )}
                {onMarkSenderSpam && (
                  <button
                    type="button"
                    onClick={() => onMarkSenderSpam(senderStats)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 px-3 py-1.5 text-xs font-medium text-neutral-600 transition-colors"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    {senderStats.kind === 'spam' ? 'Bloquer spam' : 'Spam'}
                  </button>
                )}
              </div>
            </div>
          )}

        {/* Discreet Assistant Note */}
        {email.actionReason && (
          <div className="mt-3 flex items-start gap-2 text-xs text-neutral-500 border-b border-neutral-100 pb-3">
            <Sparkles className="h-3.5 w-3.5 text-neutral-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-medium text-neutral-700">Analyse Sift : </span>
              <span>{email.actionReason}</span>
            </div>
          </div>
        )}

        {/* Full-Width Message Body (primary reading area) */}
        <div className="mt-5 flex-1 min-h-[280px] w-full flex flex-col">
          {isBodyLoading && (
            <div
              role="status"
              aria-live="polite"
              className="mb-3 inline-flex items-center gap-2 text-xs text-neutral-500"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600 shrink-0" />
              <span>Chargement du contenu complet...</span>
            </div>
          )}
          {email.body && isHtmlEmail(email.body) ? (
            (() => {
              const remoteImageCount = countRemoteImages(email.body);
              return (
                <div className="flex-1 flex flex-col space-y-3 w-full">
                  {remoteImageCount > 0 && !showRemoteImages && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
                      <div className="flex items-center gap-2 min-w-0">
                        <ImageOff className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                        <span>
                          Images distantes bloquées ({remoteImageCount} image
                          {remoteImageCount > 1 ? 's' : ''}) pour votre confidentialité.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowRemoteImages(true)}
                        className="text-xs font-semibold text-blue-600 hover:underline shrink-0"
                      >
                        Afficher les images
                      </button>
                    </div>
                  )}
                  <iframe
                    title={`Contenu de ${email.subject}`}
                    sandbox="allow-popups allow-popups-to-escape-sandbox"
                    srcDoc={buildSafeSrcDoc(email.body, {
                      padding: '4px 0',
                      blockRemoteImages: !showRemoteImages,
                    })}
                    className="w-full flex-1 min-h-[420px] border-0 bg-white"
                  />
                </div>
              );
            })()
          ) : (
            <div className="w-full whitespace-pre-wrap font-sans text-sm text-neutral-800 leading-[1.68]">
              {email.body || email.snippet || '(Message vide)'}
            </div>
          )}

          {/* Attachments strip */}
          {onDownloadAttachment && email.attachments && email.attachments.length > 0 && (
            <AttachmentList
              emailId={email.id}
              attachments={email.attachments}
              onDownload={onDownloadAttachment}
            />
          )}
        </div>

        {/* Integrated Full-Width Reply Composer (horizontal bottom section, compact so email body dominates) */}
        {canReply && (
          <div className="mt-6 pt-5 border-t border-neutral-200 w-full">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-1.5">
                <Reply className="h-3.5 w-3.5 text-neutral-500" />
                <span className="text-[13px] font-semibold text-neutral-800">
                  Réponse suggérée
                </span>
              </div>

              <div
                role="group"
                aria-label="Ton de la réponse"
                className="flex items-center rounded-lg bg-neutral-100 p-0.5 text-xs"
              >
                {(
                  [
                    { id: 'concise', label: 'Concis' },
                    { id: 'friendly', label: 'Chaleureux' },
                    { id: 'professional', label: 'Formel' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleToneChange(item.id)}
                    className={`rounded-md px-2.5 py-1 font-medium transition-colors whitespace-nowrap ${
                      tone === item.id
                        ? 'bg-white text-neutral-900 font-semibold shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative w-full">
              <textarea
                value={draftText}
                onChange={(e) => {
                  setDraftText(e.target.value);
                  setTone('custom');
                }}
                rows={3}
                disabled={isAiGenerating}
                className={`w-full rounded-lg border border-neutral-200 bg-neutral-50/70 p-3 pr-10 font-sans text-[13.5px] text-neutral-900 leading-relaxed focus:border-blue-500 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600/15 transition-all ${
                  isAiGenerating ? 'opacity-60 cursor-wait' : ''
                }`}
                placeholder={
                  isAiGenerating
                    ? 'Rédaction de la suggestion...'
                    : 'Rédiger ou ajuster votre réponse...'
                }
                aria-label="Zone de rédaction de la réponse"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="absolute top-2.5 right-2.5 rounded-md p-1.5 text-neutral-400 hover:bg-neutral-200/70 hover:text-neutral-800 transition-colors"
                title="Copier le brouillon"
                aria-label="Copier le brouillon"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-neutral-500">
                {isAiGenerating
                  ? 'Génération en cours...'
                  : 'Prêt à envoyer ou enregistrer en brouillon.'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSaveDraft(email.id, draftText)}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5 text-neutral-500" />
                  <span>Enregistrer brouillon</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!draftText.trim()) return;
                    onSendReply(email.id, draftText);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-1.5 text-[13px] font-semibold text-white shadow-xs focus:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 transition-colors whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Envoyer</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </article>
  );
};
