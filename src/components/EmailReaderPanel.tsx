/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { EmailMessage } from '../types';
import { generateAiDraftResponse } from '../services/aiDraft';
import { generateDraftResponse } from '../services/assistant';
import {
  Archive,
  Trash2,
  Send,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  ShieldAlert,
  Inbox,
  Paperclip,
  ExternalLink,
} from 'lucide-react';

function isHtmlEmail(body: string): boolean {
  return /<(html|head|body|div|p|table|tr|td|br|span|a|img|style)\b[^>]*>/i.test(body);
}

function buildSafeSrcDoc(html: string): string {
  const baseStyles = `<style>
    html, body {
      margin: 0;
      padding: 16px 20px;
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      font-size: 13px;
      line-height: 1.6;
      color: #171717;
      background: #ffffff;
      word-break: break-word;
    }
    img { max-width: 100%; height: auto; }
    table { max-width: 100% !important; }
    a { color: #171717; text-decoration: underline; }
  </style>`;
  if (/<head[^>]*>/i.test(html)) {
    return html.replace(/<head[^>]*>/i, (match) => `${match}${baseStyles}`);
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8" />${baseStyles}</head><body>${html}</body></html>`;
}

interface EmailReaderPanelProps {
  email: EmailMessage | null;
  onArchive: (id: string) => void;
  onTrash: (id: string) => void;
  onSendReply: (emailId: string, replyText: string) => void;
  onSaveDraft: (emailId: string, replyText: string) => void;
  showToast: (msg: string) => void;
}

export const EmailReaderPanel: React.FC<EmailReaderPanelProps> = ({
  email,
  onArchive,
  onTrash,
  onSendReply,
  onSaveDraft,
  showToast,
}) => {
  const [tone, setTone] = useState<'concise' | 'professional' | 'friendly' | 'custom'>('concise');
  const [draftText, setDraftText] = useState<string>('');
  const [isAiGenerating, setIsAiGenerating] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);

  // Generate or reset draft when email changes
  useEffect(() => {
    if (!email) {
      setDraftText('');
      return;
    }

    let isMounted = true;
    const fetchDraft = async () => {
      setIsAiGenerating(true);
      try {
        const res = await generateAiDraftResponse(email, tone === 'custom' ? 'concise' : tone);
        if (isMounted) setDraftText(res.draft);
      } catch {
        if (isMounted) setDraftText(generateDraftResponse(email, tone === 'custom' ? 'concise' : tone));
      } finally {
        if (isMounted) setIsAiGenerating(false);
      }
    };

    fetchDraft();
    return () => {
      isMounted = false;
    };
  }, [email?.id, tone]);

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
      <div className="flex-1 flex flex-col items-center justify-center p-8 bg-white text-center text-stone-400 select-none">
        <div className="h-10 w-10 rounded-xl bg-stone-100 flex items-center justify-center text-stone-500 mb-3">
          <Inbox className="h-5 w-5" />
        </div>
        <p className="text-xs font-medium text-stone-600">Sélectionnez un message pour l'afficher</p>
        <p className="text-[11px] text-stone-400 mt-1 max-w-xs">
          Utilisez les flèches du clavier ou cliquez sur un e-mail dans la liste pour lire le message et rédiger une réponse avec Gemini.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-white overflow-y-auto">
      {/* Top Header Actions */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#EBEBEB] bg-white/95 px-6 py-3.5 backdrop-blur-md">
        <div className="flex items-center gap-2 min-w-0 pr-4">
          <span className="text-[11px] font-semibold text-stone-500 uppercase tracking-wider shrink-0">
            {email.category ? email.category.replace('_', ' ') : 'Message'}
          </span>
          {email.priority === 'urgent' && (
            <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-800 shrink-0">
              Urgent
            </span>
          )}
        </div>

        {/* Sober action buttons */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => onArchive(email.id)}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors shadow-2xs"
            title="Archiver (e)"
          >
            <Archive className="h-3.5 w-3.5 text-stone-500" />
            <span className="hidden sm:inline">Archiver</span>
          </button>

          <button
            type="button"
            onClick={() => onTrash(email.id)}
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors shadow-2xs"
            title="Supprimer (d)"
          >
            <Trash2 className="h-3.5 w-3.5 text-rose-600" />
            <span className="hidden sm:inline">Supprimer</span>
          </button>


        </div>
      </div>

      {/* Reader Content Container (centered max-w-[680px]) */}
      <div className="max-w-[680px] w-full mx-auto px-6 py-6 flex-1 flex flex-col">
        {/* Subject */}
        <h1 className="text-lg sm:text-[18px] font-semibold text-[#171717] tracking-tight leading-snug">
          {email.subject || '(Sans objet)'}
        </h1>

        {/* Sender & Recipient Bar */}
        <div className="mt-4 flex items-start justify-between border-b border-[#EBEBEB] pb-4 text-xs">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-8 w-8 rounded-full bg-stone-100 flex items-center justify-center font-semibold text-stone-800 shrink-0 text-xs">
              {(email.senderName || email.senderEmail || '?')[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-[#171717] truncate">{email.senderName}</div>
              <div className="text-stone-500 truncate">&lt;{email.senderEmail}&gt;</div>
              <div className="text-[11px] text-stone-400 mt-0.5">À : {email.recipientEmail || 'moi'}</div>
            </div>
          </div>

          <div className="text-stone-400 text-right shrink-0">
            <div>
              {new Date(email.date).toLocaleDateString(['fr-FR', 'en-US'], {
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

        {/* Action Reason Note if flagged */}
        {email.actionReason && (
          <div className="mt-4 rounded-xl border border-stone-200 bg-[#F8F8F7] p-3 text-xs text-stone-800 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-stone-600 shrink-0" />
            <div>
              <span className="font-semibold text-stone-900">Note assistant :</span> {email.actionReason}
            </div>
          </div>
        )}

        {/* Message Body */}
        <div className="mt-6 flex-1 min-h-[220px]">
          {email.body && isHtmlEmail(email.body) ? (
            <iframe
              title={`Contenu de ${email.subject}`}
              sandbox=""
              srcDoc={buildSafeSrcDoc(email.body)}
              className="w-full min-h-[320px] rounded-xl border border-[#EBEBEB] bg-white"
            />
          ) : (
            <div className="whitespace-pre-wrap font-sans text-xs sm:text-[13px] text-stone-800 leading-relaxed">
              {email.body || email.snippet || '(Message vide)'}
            </div>
          )}
        </div>

        {/* Integrated Response & AI Draft Zone at Bottom */}
        <div className="mt-8 pt-6 border-t border-[#EBEBEB]">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-stone-800" />
              <span className="text-xs font-semibold text-[#171717]">
                Réponse suggérée par l'assistant
              </span>
            </div>

            {/* Tone selector */}
            <div className="flex items-center rounded-lg border border-stone-200 bg-[#F8F8F7] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => handleToneChange('concise')}
                className={`rounded-md px-2 py-0.5 font-medium transition-all ${
                  tone === 'concise' ? 'bg-white text-[#171717] font-semibold shadow-2xs' : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                Concis
              </button>
              <button
                type="button"
                onClick={() => handleToneChange('friendly')}
                className={`rounded-md px-2 py-0.5 font-medium transition-all ${
                  tone === 'friendly' ? 'bg-white text-[#171717] font-semibold shadow-2xs' : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                Chaleureux
              </button>
              <button
                type="button"
                onClick={() => handleToneChange('professional')}
                className={`rounded-md px-2 py-0.5 font-medium transition-all ${
                  tone === 'professional' ? 'bg-white text-[#171717] font-semibold shadow-2xs' : 'text-stone-500 hover:text-stone-900'
                }`}
              >
                Formel
              </button>
            </div>
          </div>

          <div className="relative">
            <textarea
              value={draftText}
              onChange={(e) => {
                setDraftText(e.target.value);
                setTone('custom');
              }}
              rows={5}
              disabled={isAiGenerating}
              className={`w-full rounded-xl border border-stone-200 bg-[#F8F8F7]/60 p-3.5 font-sans text-xs text-[#171717] leading-relaxed focus:border-stone-400 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-stone-200 transition-all ${
                isAiGenerating ? 'opacity-60 cursor-wait' : ''
              }`}
              placeholder={isAiGenerating ? "Gemini rédige la réponse..." : "Rédiger ou ajuster la réponse..."}
              aria-label="Zone de rédaction de la réponse"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="absolute top-2.5 right-2.5 rounded-lg p-1.5 text-stone-400 hover:bg-stone-200 hover:text-stone-800 transition-colors"
              title="Copier le texte"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <span className="text-[11px] text-stone-400">
              {isAiGenerating ? 'Génération en cours...' : 'Prêt à être envoyé via Gmail.'}
            </span>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onSaveDraft(email.id, draftText)}
                className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors shadow-2xs"
              >
                Enregistrer brouillon
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!draftText.trim()) return;
                  onSendReply(email.id, draftText);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#171717] hover:bg-black px-4 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Envoyer</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
