/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ComposeMessagePayload } from '../types';
import { parseAndValidateRecipients } from '../utils/emailValidation';
import { ConfirmModal } from './ConfirmModal';
import {
  X,
  Send,
  Trash2,
  FileText,
  AlertCircle,
  Check,
  Minus,
  ChevronUp,
} from 'lucide-react';

const COMPOSE_AUTOSAVE_KEY = 'sift_mail_compose_autosave_v1';

interface SavedComposeDraft {
  to: string;
  subject: string;
  body: string;
  updatedAt: number;
}

function loadAutosavedDraft(): SavedComposeDraft | null {
  try {
    const raw = localStorage.getItem(COMPOSE_AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedComposeDraft>;
    const to = typeof parsed.to === 'string' ? parsed.to : '';
    const subject = typeof parsed.subject === 'string' ? parsed.subject : '';
    const body = typeof parsed.body === 'string' ? parsed.body : '';
    if (!to.trim() && !subject.trim() && !body.trim()) return null;
    return {
      to,
      subject,
      body,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function clearAutosavedDraft() {
  try {
    localStorage.removeItem(COMPOSE_AUTOSAVE_KEY);
  } catch {}
}

export function formatComposeHeaderTitle(to: string, subject: string, isMinimized: boolean): string {
  const trimmedTo = to.trim();
  const trimmedSubject = subject.trim();
  if (!isMinimized) {
    return 'Nouveau message';
  }
  if (trimmedTo) {
    return `Nouveau message — ${trimmedTo}`;
  }
  if (trimmedSubject) {
    return `Nouveau message — ${trimmedSubject}`;
  }
  return 'Nouveau message';
}

interface ComposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSend: (payload: ComposeMessagePayload) => void;
  onSaveDraft: (payload: ComposeMessagePayload) => void;
  senderEmail?: string;
}

export const ComposeModal: React.FC<ComposeModalProps> = ({
  isOpen,
  onClose,
  onSend,
  onSaveDraft,
  senderEmail,
}) => {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saved' | 'restored'>('idle');
  const [discardConfirmMode, setDiscardConfirmMode] = useState<'none' | 'close' | 'trash'>('none');
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const toInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const hasUnsavedContent = Boolean(to.trim() || subject.trim() || body.trim());

  // Restore any auto-saved draft when opening the composer if fields are currently empty
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setDiscardConfirmMode('none');
    setIsMinimized(false);

    if (!to.trim() && !subject.trim() && !body.trim()) {
      const saved = loadAutosavedDraft();
      if (saved) {
        setTo(saved.to);
        setSubject(saved.subject);
        setBody(saved.body);
        setAutosaveStatus('restored');
      } else {
        setAutosaveStatus('idle');
      }
    }

    const timer = window.setTimeout(() => toInputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
    // Intentionally triggered when opening composer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Debounced localStorage auto-save every 1.5s while composing
  useEffect(() => {
    if (!isOpen) return;

    if (!hasUnsavedContent) {
      clearAutosavedDraft();
      setAutosaveStatus('idle');
      return;
    }

    const timer = window.setTimeout(() => {
      try {
        const payload: SavedComposeDraft = {
          to,
          subject,
          body,
          updatedAt: Date.now(),
        };
        localStorage.setItem(COMPOSE_AUTOSAVE_KEY, JSON.stringify(payload));
        setAutosaveStatus('saved');
      } catch {}
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [isOpen, to, subject, body, hasUnsavedContent]);

  const resetForm = useCallback(() => {
    setTo('');
    setSubject('');
    setBody('');
    setError(null);
    setAutosaveStatus('idle');
    setDiscardConfirmMode('none');
    setIsMinimized(false);
    clearAutosavedDraft();
  }, []);

  const requestClose = useCallback(() => {
    if (hasUnsavedContent) {
      setIsMinimized(false);
      setDiscardConfirmMode('close');
      return;
    }
    resetForm();
    onClose();
  }, [hasUnsavedContent, resetForm, onClose]);

  const requestTrashDiscard = useCallback(() => {
    if (hasUnsavedContent) {
      setDiscardConfirmMode('trash');
      return;
    }
    resetForm();
    onClose();
  }, [hasUnsavedContent, resetForm, onClose]);

  const handleConfirmDiscard = useCallback(() => {
    resetForm();
    onClose();
  }, [resetForm, onClose]);

  // Handle Escape only when focus is inside the docked composer (so background reader Escape still works)
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || discardConfirmMode !== 'none') return;
      const target = e.target as Node | null;
      if (target && containerRef.current?.contains(target)) {
        e.preventDefault();
        e.stopPropagation();
        requestClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, discardConfirmMode, requestClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = parseAndValidateRecipients(to);
    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();

    if (!validation.valid) {
      setError(validation.error || 'Veuillez saisir une adresse e-mail valide.');
      toInputRef.current?.focus();
      return;
    }

    if (!trimmedBody) {
      setError('Le corps du message ne peut pas être vide.');
      return;
    }

    onSend({
      to: validation.recipients.join(', '),
      subject: trimmedSubject || '(Sans objet)',
      body: trimmedBody,
    });
    resetForm();
    onClose();
  };

  const handleSaveAsDraft = () => {
    if (!hasUnsavedContent) {
      setError("Saisissez au moins un champ avant d'enregistrer un brouillon.");
      return;
    }

    const trimmedTo = to.trim();
    if (trimmedTo) {
      const validation = parseAndValidateRecipients(trimmedTo);
      if (!validation.valid) {
        setError(validation.error || 'Veuillez corriger les adresses destinataires.');
        toInputRef.current?.focus();
        return;
      }
    }

    onSaveDraft({
      to: trimmedTo ? parseAndValidateRecipients(trimmedTo).recipients.join(', ') : '',
      subject: subject.trim() || '(Sans objet)',
      body: body.trim(),
    });
    resetForm();
    onClose();
  };

  const headerTitle = formatComposeHeaderTitle(to, subject, isMinimized);

  const handleToggleMinimize = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
    setIsMinimized((prev) => !prev);
  };

  return (
    <>
      {/* Non-blocking Gmail-style docked composer on desktop; full-screen on mobile (< md) */}
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="compose-modal-title"
        className={
          isMinimized
            ? 'fixed bottom-0 right-4 lg:right-8 z-40 w-[480px] max-w-[calc(100vw-2rem)] rounded-t-xl border border-b-0 border-neutral-200 bg-white shadow-2xl flex flex-col overflow-hidden'
            : 'fixed inset-0 z-50 md:inset-auto md:bottom-0 md:right-4 lg:right-8 md:z-40 md:w-[480px] md:max-w-[calc(100vw-2rem)] md:max-h-[min(600px,calc(100vh-4.5rem))] md:rounded-t-xl md:border md:border-b-0 md:border-neutral-200 bg-white md:shadow-2xl flex flex-col overflow-hidden'
        }
      >
        {/* Docked Header Bar (clickable on desktop to collapse/expand) */}
        <div
          className={`flex items-center justify-between gap-2 bg-neutral-50 px-4 py-2.5 shrink-0 ${
            isMinimized ? '' : 'border-b border-neutral-200'
          }`}
        >
          <button
            type="button"
            onClick={handleToggleMinimize}
            className="flex-1 min-w-0 text-left flex flex-col focus:outline-hidden group md:cursor-pointer cursor-default"
            aria-expanded={!isMinimized}
            title={isMinimized ? 'Ouvrir la fenêtre de rédaction' : 'Réduire la fenêtre de rédaction'}
          >
            <div className="flex items-center gap-2 min-w-0">
              <h2
                id="compose-modal-title"
                className="text-[13.5px] font-semibold text-neutral-900 tracking-tight truncate"
              >
                {headerTitle}
              </h2>
              {autosaveStatus !== 'idle' && !isMinimized && (
                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 shrink-0">
                  <Check className="h-3 w-3 shrink-0" />
                  {autosaveStatus === 'restored' ? 'Restauré' : 'Sauvegardé'}
                </span>
              )}
            </div>
            {!isMinimized && senderEmail && (
              <p className="text-[11.5px] text-neutral-500 truncate">De : {senderEmail}</p>
            )}
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsMinimized((prev) => !prev)}
              className="hidden md:inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 transition-colors"
              aria-label={
                isMinimized
                  ? 'Agrandir la fenêtre de rédaction'
                  : 'Réduire la fenêtre de rédaction'
              }
              title={isMinimized ? 'Agrandir' : 'Réduire'}
            >
              {isMinimized ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <Minus className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={requestClose}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 transition-colors"
              aria-label="Fermer la fenêtre de rédaction"
              title="Fermer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Form Body (hidden when minimized, kept mounted? No, React state persists in parent!) */}
        {!isMinimized && (
          <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0" noValidate>
            <div className="divide-y divide-neutral-200 px-4 shrink-0">
              {/* Recipient (supports comma-separated multi-recipients) */}
              <div className="flex items-center gap-3 py-2">
                <label
                  htmlFor="compose-to"
                  className="w-12 shrink-0 text-[13px] font-medium text-neutral-500"
                >
                  À
                </label>
                <input
                  ref={toInputRef}
                  id="compose-to"
                  type="text"
                  inputMode="email"
                  autoComplete="email"
                  value={to}
                  onChange={(e) => {
                    setTo(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="destinataire@exemple.ch, autre@domaine.fr"
                  className="flex-1 bg-transparent text-[13.5px] text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden"
                />
              </div>

              {/* Subject */}
              <div className="flex items-center gap-3 py-2">
                <label
                  htmlFor="compose-subject"
                  className="w-12 shrink-0 text-[13px] font-medium text-neutral-500"
                >
                  Objet
                </label>
                <input
                  id="compose-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Sujet du message"
                  className="flex-1 bg-transparent text-[13.5px] font-medium text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden"
                />
              </div>
            </div>

            {/* Body */}
            <div className="px-4 py-3 flex-1 min-h-[200px] border-t border-neutral-200 flex flex-col overflow-y-auto">
              <label htmlFor="compose-body" className="sr-only">
                Corps du message
              </label>
              <textarea
                id="compose-body"
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    handleSubmit(e);
                  }
                }}
                rows={9}
                placeholder="Rédigez votre message..."
                className="w-full flex-1 resize-none bg-transparent text-sm text-neutral-900 leading-relaxed placeholder:text-neutral-400 focus:outline-hidden"
              />
            </div>

            {/* Validation error */}
            {error && (
              <div
                role="alert"
                className="mx-4 mb-2.5 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] font-medium text-rose-700 shrink-0"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Footer: single primary CTA + ghost secondary actions */}
            <div className="flex items-center justify-between gap-2 border-t border-neutral-200 bg-neutral-50 px-4 py-2.5 shrink-0">
              <button
                type="button"
                onClick={requestTrashDiscard}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                title="Abandonner le message"
                aria-label="Abandonner le message"
              >
                <Trash2 className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveAsDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-900 transition-colors whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5 text-neutral-500" />
                  <span>Brouillon</span>
                </button>

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-1.5 text-[13px] font-semibold text-white shadow-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 transition-colors whitespace-nowrap"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Envoyer</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Discard Confirmation Guard (destructive confirmation modal) */}
      <ConfirmModal
        isOpen={discardConfirmMode !== 'none'}
        title={
          discardConfirmMode === 'trash'
            ? 'Abandonner ce brouillon ?'
            : 'Fermer sans envoyer ?'
        }
        message={
          discardConfirmMode === 'trash'
            ? 'Le message en cours de rédaction sera définitivement supprimé.'
            : 'Vous avez un message en cours de rédaction. Voulez-vous abandonner ce brouillon et fermer la fenêtre ?'
        }
        confirmLabel={
          discardConfirmMode === 'trash'
            ? 'Abandonner le brouillon'
            : 'Abandonner et fermer'
        }
        cancelLabel="Continuer la rédaction"
        type="danger"
        onConfirm={handleConfirmDiscard}
        onCancel={() => setDiscardConfirmMode('none')}
      />
    </>
  );
};
