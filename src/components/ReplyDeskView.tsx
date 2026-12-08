/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { EmailMessage } from '../types';
import { generateDraftResponse } from '../services/assistant';
import { generateAiDraftResponse } from '../services/aiDraft';
import {
  Send,
  FileEdit,
  CheckCircle,
  Clock,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  User,
  Calendar,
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

  // Keep index in bounds if queue length changes
  const activeEmail = replyQueue[selectedIndex] || replyQueue[0] || null;

  const [tone, setTone] = useState<'concise' | 'professional' | 'friendly' | 'custom'>('concise');
  const [draftText, setDraftText] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [isAiGenerating, setIsAiGenerating] = useState<boolean>(false);
  const [isAiDraft, setIsAiDraft] = useState<boolean>(false);

  // Trigger Gemini AI generation for active email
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

  // Sync draft text whenever active email changes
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
    if (!draftText.trim()) return;
    onSendReply(activeEmail.id, draftText);
  };

  const handleSaveToDrafts = () => {
    if (!activeEmail || !draftText.trim()) return;
    onSaveDraft(activeEmail.id, draftText);
  };

  if (!activeEmail) {
    return (
      <div className="rounded-2xl border border-stone-200/90 bg-white p-12 text-center max-w-md mx-auto shadow-2xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 mb-3">
          <CheckCircle className="h-6 w-6" />
        </div>
        <h3 className="text-base font-bold text-stone-900">
          Toutes les réponses sont à jour
        </h3>
        <p className="mt-1 text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
          Aucun email en attente de réponse dans votre boîte de réception. Dès qu'un message requiert une réponse, l'assistant prépare automatiquement un brouillon ici.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Queue Navigation Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white px-4 py-3 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">
            File de réponses
          </span>
          <span className="rounded-full bg-stone-900 px-2.5 py-0.5 text-xs font-bold text-stone-100">
            {selectedIndex + 1} sur {replyQueue.length}
          </span>
          {activeEmail.priority === 'urgent' && (
            <span className="inline-flex items-center rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
              Urgent
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-stone-400 hidden sm:inline">
            Brouillon <kbd className="font-mono text-[10px] text-stone-600">←</kbd> / <kbd className="font-mono text-[10px] text-stone-600">→</kbd>
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setSelectedIndex((prev) => Math.max(0, prev - 1))}
              disabled={selectedIndex === 0}
              className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-30 transition-colors"
              aria-label="Email précédent dans la file"
              title="Précédent (Flèche gauche)"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => setSelectedIndex((prev) => Math.min(replyQueue.length - 1, prev + 1))}
              disabled={selectedIndex === replyQueue.length - 1}
              className="rounded-lg p-1.5 text-stone-600 hover:bg-stone-100 disabled:opacity-30 transition-colors"
              aria-label="Email suivant dans la file"
              title="Suivant (Flèche droite)"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Review Pane: Split Context & Assistant Draft */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Received Message Context */}
        <div className="lg:col-span-6 rounded-2xl border border-stone-200/90 bg-white p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-3.5">
              <div>
                <h3 className="font-semibold text-sm text-stone-900 leading-snug">
                  {activeEmail.subject}
                </h3>
                <div className="mt-1 flex items-center gap-2 text-xs text-stone-500">
                  <span className="font-semibold text-stone-800">{activeEmail.senderName}</span>
                  <span className="text-stone-400">&lt;{activeEmail.senderEmail}&gt;</span>
                </div>
              </div>
              <span className="text-[11px] text-stone-400 whitespace-nowrap">
                {new Date(activeEmail.date).toLocaleDateString(['fr-FR', 'en-US'], {
                  month: 'short',
                  day: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            {/* Why it needs reply */}
            {activeEmail.actionReason && (
              <div className="mt-3.5 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 border border-amber-200/70">
                <AlertCircle className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                <span>{activeEmail.actionReason}</span>
              </div>
            )}

            {/* Email Body */}
            <div className="mt-4 whitespace-pre-wrap font-sans text-xs text-stone-800 leading-relaxed max-h-80 overflow-y-auto pr-1">
              {activeEmail.body}
            </div>
          </div>

          <div className="mt-6 pt-3.5 border-t border-stone-100 flex items-center justify-between text-xs text-stone-400">
            <span>Destinataire : {activeEmail.recipientEmail || 'jean.desfontaines@gmail.com'}</span>
            <button
              onClick={() => onSkipReply(activeEmail.id)}
              className="text-xs text-stone-500 hover:text-stone-900 underline transition-colors"
            >
              Passer / Pas de réponse requise
            </button>
          </div>
        </div>

        {/* Right Column: Assistant Prepared Draft & Controls */}
        <div className="lg:col-span-6 rounded-2xl border border-stone-300/80 bg-white p-5 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-stone-100 pb-3.5">
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-amber-600" />
                  <span className="text-xs font-semibold text-stone-900">
                    Réponse IA Gemini
                  </span>
                  {isAiDraft && (
                    <span className="rounded bg-amber-50 border border-amber-200/80 px-1.5 py-0.2 text-[9px] font-bold text-amber-800">
                      Gemini 3.8 Flash
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => triggerAiDraft(tone === 'custom' ? 'concise' : tone)}
                  disabled={isAiGenerating}
                  className="inline-flex h-6 items-center gap-1 rounded-md border border-stone-200 bg-white px-1.5 text-[10px] font-medium text-stone-600 hover:bg-stone-50 disabled:opacity-50 transition-colors"
                  title="Régénérer avec l'IA Gemini"
                  aria-label="Régénérer avec l'IA Gemini"
                >
                  <RefreshCw className={`h-2.5 w-2.5 ${isAiGenerating ? 'animate-spin text-stone-900' : ''}`} />
                  <span className="hidden sm:inline">Régénérer</span>
                </button>
              </div>

              {/* Tone Switcher */}
              <div className="flex items-center rounded-xl border border-stone-200 bg-stone-100/70 p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => handleToneChange('concise')}
                  className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                    tone === 'concise'
                      ? 'bg-white text-stone-900 shadow-2xs font-semibold'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Concis
                </button>
                <button
                  type="button"
                  onClick={() => handleToneChange('friendly')}
                  className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                    tone === 'friendly'
                      ? 'bg-white text-stone-900 shadow-2xs font-semibold'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Chaleureux
                </button>
                <button
                  type="button"
                  onClick={() => handleToneChange('professional')}
                  className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                    tone === 'professional'
                      ? 'bg-white text-stone-900 shadow-2xs font-semibold'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  Formel
                </button>
              </div>
            </div>

            {/* Editable Textarea */}
            <div className="mt-3.5 relative">
              <textarea
                value={draftText}
                onChange={(e) => {
                  setDraftText(e.target.value);
                  setTone('custom');
                }}
                disabled={isAiGenerating}
                rows={9}
                className={`w-full rounded-xl border border-stone-200 bg-stone-50/60 p-3.5 font-sans text-xs text-stone-900 leading-relaxed focus:border-stone-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-stone-200 transition-all ${
                  isAiGenerating ? 'opacity-60 cursor-wait' : ''
                }`}
                placeholder={isAiGenerating ? 'Gemini rédige une réponse adaptée...' : 'Rédigez ou ajustez la réponse ici...'}
                aria-label="Contenu de la réponse"
              />
              <button
                type="button"
                onClick={handleCopyDraft}
                className="absolute top-2.5 right-2.5 rounded-lg p-1.5 text-stone-400 hover:bg-stone-200/80 hover:text-stone-800 transition-colors"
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

            <div className="mt-2 text-[11px] text-stone-400 flex items-center justify-between">
              <span>
                {isAiGenerating
                  ? 'Gemini génère une réponse contextuelle en français...'
                  : tone === 'custom'
                  ? 'Modifications manuelles appliquées. Cliquez sur un ton ci-dessus pour réinitialiser.'
                  : isAiDraft
                  ? `Rédigé par Gemini 3.8 Flash • ton ${tone}`
                  : `Généré en ton ${tone}.`}
              </span>
              {isAiDraft && (
                <span className="text-[10px] text-amber-700/80 font-medium hidden sm:inline">
                  IA Contextuelle
                </span>
              )}
            </div>
          </div>

          {/* Action Confirmation Buttons */}
          <div className="mt-6 pt-4 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={handleSaveToDrafts}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors"
            >
              <FileEdit className="h-3.5 w-3.5 text-stone-500" />
              Enregistrer comme brouillon Gmail
            </button>

            <button
              type="button"
              onClick={handleApproveSend}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-semibold text-stone-100 shadow-2xs hover:bg-stone-800 focus:outline-hidden focus:ring-2 focus:ring-stone-400 transition-colors cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Valider et envoyer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
