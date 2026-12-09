/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { ComposeMessagePayload } from '../types';
import { X, Send, Trash2, FileText, AlertCircle } from 'lucide-react';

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
  const toInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setTimeout(() => toInputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const resetForm = () => {
    setTo('');
    setSubject('');
    setBody('');
    setError(null);
  };

  const handleDiscard = () => {
    resetForm();
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTo = to.trim();
    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();

    if (!trimmedTo || !trimmedTo.includes('@') || !trimmedTo.includes('.')) {
      setError('Veuillez saisir une adresse e-mail de destinataire valide.');
      toInputRef.current?.focus();
      return;
    }

    if (!trimmedBody) {
      setError('Le corps du message ne peut pas être vide.');
      return;
    }

    onSend({
      to: trimmedTo,
      subject: trimmedSubject || '(Sans objet)',
      body: trimmedBody,
    });
    resetForm();
    onClose();
  };

  const handleSaveAsDraft = () => {
    if (!to.trim() && !subject.trim() && !body.trim()) {
      setError('Saisissez au moins un champ avant d\'enregistrer un brouillon.');
      return;
    }

    onSaveDraft({
      to: to.trim(),
      subject: subject.trim() || '(Sans objet)',
      body: body.trim(),
    });
    resetForm();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="compose-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-neutral-200 bg-white shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 bg-neutral-50 px-5 py-3.5">
          <div className="min-w-0">
            <h2
              id="compose-modal-title"
              className="text-sm font-semibold text-neutral-900 tracking-tight"
            >
              Nouveau message
            </h2>
            {senderEmail && (
              <p className="text-xs text-neutral-500 truncate">De : {senderEmail}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 transition-colors"
            aria-label="Fermer la fenêtre de rédaction"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1" noValidate>
          <div className="divide-y divide-neutral-200 px-5">
            {/* Recipient */}
            <div className="flex items-center gap-3 py-2.5">
              <label
                htmlFor="compose-to"
                className="w-16 shrink-0 text-[13px] font-medium text-neutral-500"
              >
                À
              </label>
              <input
                ref={toInputRef}
                id="compose-to"
                type="email"
                value={to}
                onChange={(e) => {
                  setTo(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="destinataire@exemple.ch"
                className="flex-1 bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden"
              />
            </div>

            {/* Subject */}
            <div className="flex items-center gap-3 py-2.5">
              <label
                htmlFor="compose-subject"
                className="w-16 shrink-0 text-[13px] font-medium text-neutral-500"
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
                className="flex-1 bg-transparent text-sm font-medium text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden"
              />
            </div>
          </div>

          {/* Body */}
          <div className="px-5 py-4 flex-1 border-t border-neutral-200">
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
              className="w-full resize-none bg-transparent text-sm text-neutral-900 leading-relaxed placeholder:text-neutral-400 focus:outline-hidden"
            />
          </div>

          {/* Validation error */}
          {error && (
            <div
              role="alert"
              className="mx-5 mb-3 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] font-medium text-rose-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Footer: single primary CTA + ghost secondary actions */}
          <div className="flex items-center justify-between gap-3 border-t border-neutral-200 bg-neutral-50 px-5 py-3.5">
            <button
              type="button"
              onClick={handleDiscard}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
              title="Abandonner le message"
              aria-label="Abandonner le message"
            >
              <Trash2 className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveAsDraft}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-900 transition-colors whitespace-nowrap"
              >
                <FileText className="h-4 w-4 text-neutral-500" />
                <span>Enregistrer brouillon</span>
              </button>

              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 hover:bg-blue-700 px-5 py-2 text-[13px] font-semibold text-white shadow-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 transition-colors whitespace-nowrap"
              >
                <Send className="h-4 w-4" />
                <span>Envoyer</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
