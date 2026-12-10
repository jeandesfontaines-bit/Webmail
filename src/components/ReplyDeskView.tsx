/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { EmailMessage } from '../types';
import { generateDraftResponse } from '../services/assistant';
import { generateAiDraftResponse } from '../services/aiDraft';
import { getSenderInitials } from '../utils/emailVisuals';
import {
  Send,
  FileText,
  CheckCircle,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
} from 'lucide-react';

interface ReplyDeskViewProps {
  emails: EmailMessage[];
  initialSelectedEmailId?: string;
  onSendReply: (emailId: string, replyText: string) => void;
  onSaveDraft: (emailId: string, replyText: string) => void;
  onSkipReply: (emailId: string) => void;
}

export const ReplyDeskView: React.FC<ReplyDeskViewProps> = ({
  emails,
  initialSelectedEmailId,
  onSendReply,
  onSaveDraft,
  onSkipReply,
}) => {
  const replyQueue = emails.filter(
    (e) =>
      e.status === 'inbox' &&
      (e.category === 'needs_reply' ||
        e.category === 'urgent_action' ||
        e.suggestedAction === 'reply')
  );

  const [selectedIndex, setSelectedIndex] = useState(() => {
    if (initialSelectedEmailId) {
      const idx = replyQueue.findIndex((e) => e.id === initialSelectedEmailId);
      if (idx !== -1) return idx;
    }
    return 0;
  });

  const activeEmail = replyQueue[selectedIndex] || replyQueue[0] || null;

  const [tone, setTone] = useState<'concise' | 'professional' | 'friendly' | 'custom'>('concise');
  const [draftText, setDraftText] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [isAiGenerating, setIsAiGenerating] = useState<boolean>(false);
  const [isAiDraft, setIsAiDraft] = useState<boolean>(false);

  const triggerAiDraft = async (
    targetTone: 'concise' | 'professional' | 'friendly' = 'concise'
  ) => {
    if (!activeEmail) return;
    setIsAiGenerating(true);
    try {
      const res = await generateAiDraftResponse(activeEmail, targetTone);
      setDraftText(res.draft);
      setIsAiDraft(res.isAi);
    } catch {
      setDraftText(generateDraftResponse(activeEmail, targetTone));
      setIsAiDraft(false);
    } finally {
      setIsAiGenerating(false);
    }
  };

  useEffect(() => {
    if (activeEmail) {
      triggerAiDraft(tone === 'custom' ? 'concise' : tone);
    }
  }, [activeEmail?.id]);

  const handleToneChange = (newTone: 'concise' | 'professional' | 'friendly') => {
    setTone(newTone);
    triggerAiDraft(newTone);
  };

  const handleCopyDraft = () => {
    navigator.clipboard.writeText(draftText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApproveSend = () => {
    if (!activeEmail || !draftText.trim()) return;
    onSendReply(activeEmail.id, draftText);
  };

  const handleSaveToDrafts = () => {
    if (!activeEmail || !draftText.trim()) return;
    onSaveDraft(activeEmail.id, draftText);
  };

  if (!activeEmail) {
    return (
      <div className="rounded-2xl border border-neutral-200 bg-white p-12 text-center max-w-md mx-auto">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 mb-3">
          <CheckCircle className="h-6 w-6" />
        </div>
        <h3 className="text-base font-bold text-neutral-900">
          Toutes les réponses sont à jour
        </h3>
        <p className="mt-1.5 text-[13px] text-neutral-500 max-w-xs mx-auto leading-relaxed">
          Aucun email en attente de réponse dans votre boîte de réception.
        </p>
      </div>
    );
  }

  const initials = getSenderInitials(activeEmail.senderName, activeEmail.senderEmail);

  return (
    <div className="space-y-4 w-full">
      {/* Queue Navigation Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 pb-3">
        <div className="flex items-center gap-3">
          <span className="text-[13px] font-semibold text-neutral-700">
            File de réponses
          </span>
          <span className="text-xs font-medium tabular-nums text-neutral-500">
            {selectedIndex + 1} / {replyQueue.length}
          </span>
          {activeEmail.priority === 'urgent' && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500">
              <AlertCircle className="h-3.5 w-3.5 text-neutral-500" />
              Urgent
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSelectedIndex((prev) => Math.max(0, prev - 1))}
            disabled={selectedIndex === 0}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 disabled:opacity-30 transition-colors"
            aria-label="Email précédent dans la file"
            title="Précédent"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setSelectedIndex((prev) => Math.min(replyQueue.length - 1, prev + 1))}
            disabled={selectedIndex === replyQueue.length - 1}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-600 hover:bg-neutral-100 disabled:opacity-30 transition-colors"
            aria-label="Email suivant dans la file"
            title="Suivant"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Single Full-Width Column: Received Message then Horizontal Reply Section */}
      <div className="w-full space-y-6">
        {/* Received Message Context */}
        <div className="w-full">
          <div className="flex items-start justify-between gap-3 border-b border-neutral-200 pb-3.5">
            <div className="flex items-start gap-2.5 min-w-0">
              <div
                aria-hidden="true"
                className="mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[10px] font-semibold text-neutral-600"
              >
                {initials}
              </div>
              <div className="min-w-0">
                <h3 className="font-bold text-base text-neutral-900 leading-snug">
                  {activeEmail.subject}
                </h3>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-neutral-500">
                  <span className="font-semibold text-neutral-800">{activeEmail.senderName}</span>
                  <span className="truncate">&lt;{activeEmail.senderEmail}&gt;</span>
                </div>
              </div>
            </div>
            <span className="text-xs tabular-nums text-neutral-500 whitespace-nowrap">
              {new Date(activeEmail.date).toLocaleDateString('fr-FR', {
                day: 'numeric',
                month: 'short',
              })}
            </span>
          </div>

          {activeEmail.actionReason && (
            <div className="mt-3 flex items-center gap-2 text-xs text-neutral-500 border-b border-neutral-100 pb-3">
              <Sparkles className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
              <span>{activeEmail.actionReason}</span>
            </div>
          )}

          <div className="mt-4 whitespace-pre-wrap font-sans text-sm text-neutral-800 leading-[1.68] w-full">
            {activeEmail.body}
          </div>

          <div className="mt-4 flex items-center justify-between text-xs text-neutral-500">
            <span className="truncate">Destinataire : {activeEmail.recipientEmail || 'moi'}</span>
            <button
              type="button"
              onClick={() => onSkipReply(activeEmail.id)}
              className="text-xs font-medium text-neutral-500 hover:text-neutral-900 hover:underline shrink-0 ml-2"
            >
              Passer ce message
            </button>
          </div>
        </div>

        {/* Full-Width Horizontal Reply Composer */}
        <div className="pt-5 border-t border-neutral-200 w-full">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-3.5 w-3.5 text-neutral-500" />
              <span className="text-[13px] font-semibold text-neutral-900">
                Réponse suggérée
              </span>
              <button
                type="button"
                onClick={() => triggerAiDraft(tone === 'custom' ? 'concise' : tone)}
                disabled={isAiGenerating}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-50 transition-colors"
                title="Régénérer le brouillon"
                aria-label="Régénérer le brouillon"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isAiGenerating ? 'animate-spin text-blue-600' : ''}`} />
              </button>
            </div>

            <div className="flex items-center rounded-lg bg-neutral-100 p-0.5 text-xs">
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
                  className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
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
              disabled={isAiGenerating}
              rows={4}
              className={`w-full rounded-lg border border-neutral-200 bg-neutral-50/70 p-3.5 pr-10 font-sans text-[13.5px] text-neutral-900 leading-relaxed focus:border-blue-500 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-600/15 transition-all ${
                isAiGenerating ? 'opacity-60 cursor-wait' : ''
              }`}
              placeholder={isAiGenerating ? 'Rédaction en cours...' : 'Rédigez ou ajustez la réponse...'}
              aria-label="Contenu de la réponse"
            />
            <button
              type="button"
              onClick={handleCopyDraft}
              className="absolute top-2.5 right-2.5 rounded-md p-1.5 text-neutral-400 hover:bg-neutral-200/70 hover:text-neutral-800 transition-colors"
              title="Copier le texte"
              aria-label="Copier le texte"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2.5">
            <span className="text-xs text-neutral-500">
              {isAiGenerating
                ? 'Génération contextuelle en cours...'
                : tone === 'custom'
                ? 'Modifications manuelles appliquées.'
                : isAiDraft
                ? `Rédigé par Gemini · ton ${tone}`
                : `Modèle local · ton ${tone}`}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveToDrafts}
                className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
              >
                <FileText className="h-3.5 w-3.5 text-neutral-500" />
                Enregistrer brouillon
              </button>

              <button
                type="button"
                onClick={handleApproveSend}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-1.5 text-[13px] font-semibold text-white shadow-xs transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                Envoyer
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
