/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DigestSummary, EmailMessage } from '../types';
import {
  Clock,
  ShieldAlert,
  Reply,
  Sparkles,
  ArrowRight,
  CheckCircle,
  AlertCircle,
  Inbox,
} from 'lucide-react';

interface MorningDigestCardProps {
  digest: DigestSummary;
  onOpenReplyDesk: (emailId?: string) => void;
  onOpenCleanup: () => void;
  onOpenInbox?: () => void;
  onSelectEmail: (email: EmailMessage) => void;
  emails: EmailMessage[];
  onMarkDone: (emailId: string) => void;
}

export const MorningDigestCard: React.FC<MorningDigestCardProps> = ({
  digest,
  onOpenReplyDesk,
  onOpenCleanup,
  onOpenInbox,
  onSelectEmail,
  emails,
  onMarkDone,
}) => {
  return (
    <section
      aria-label="Morning Digest"
      className="rounded-2xl border border-stone-200/90 bg-white p-6 shadow-2xs"
    >
      {/* Top greeting and time saved pill */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-amber-500"></span>
            <span className="text-xs font-semibold tracking-wider text-stone-500 uppercase">
              Briefing du matin
            </span>
          </div>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-stone-900">
            {digest.greeting}
          </h2>
        </div>

        <div className="flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3.5 py-1 text-xs text-stone-700">
          <Clock className="h-3.5 w-3.5 text-stone-500" />
          <span>
            Temps estimé : <strong>{digest.estimatedMinutesToClear} min</strong>
          </span>
          <span className="text-stone-300">•</span>
          <span className="text-emerald-700 font-semibold">
            ~{digest.minutesSaved} min économisées
          </span>
        </div>
      </div>

      {/* Highlights summary grid */}
      <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-4 transition-all hover:bg-rose-50/70">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-700">
            <AlertCircle className="h-4 w-4" />
            <span>Actions urgentes</span>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
            {digest.urgentCount}
          </div>
          <p className="mt-0.5 text-xs text-stone-500">Échéances ou validations requises aujourd'hui</p>
        </div>

        <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4 transition-all hover:bg-amber-50/70">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
            <Reply className="h-4 w-4 text-amber-600" />
            <span>Réponses préparées</span>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
            {digest.needsReplyCount}
          </div>
          <p className="mt-0.5 text-xs text-stone-500">Brouillons prêts pour votre relecture & envoi</p>
        </div>

        <div className="rounded-xl border border-stone-200/70 bg-stone-50/60 p-4 transition-all hover:bg-stone-50">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
            <ShieldAlert className="h-4 w-4 text-stone-500" />
            <span>Pubs & Spams</span>
          </div>
          <div className="mt-2 text-2xl font-bold tracking-tight text-stone-900">
            {digest.spamCount + digest.newsletterCount}
          </div>
          <p className="mt-0.5 text-xs text-stone-500">
            {digest.spamCount} spam{digest.spamCount > 1 ? 's' : ''} • {digest.newsletterCount} newsletter{digest.newsletterCount > 1 ? 's' : ''}
          </p>
        </div>
      </div>

      {/* Executive synthesis */}
      <div className="mt-5 rounded-xl bg-stone-50 p-4 text-xs text-stone-700 border border-stone-200/80">
        <div className="font-semibold text-stone-900 mb-1.5 flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-stone-700" />
          <span>Synthèse de l'assistant</span>
        </div>
        <ul className="space-y-1.5 pl-4 list-disc marker:text-stone-400">
          {digest.keyHighlights.map((item, index) => (
            <li key={index} className="leading-relaxed">
              {item}
            </li>
          ))}
        </ul>
      </div>

      {/* Priority Action Today */}
      <div className="mt-6">
        <div className="flex items-center justify-between pb-2.5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Priorités & Décisions ({digest.actionItems.length})
          </h3>
          {digest.needsReplyCount > 0 && (
            <button
              onClick={() => onOpenReplyDesk()}
              className="text-xs font-medium text-stone-900 hover:underline flex items-center gap-1"
            >
              Ouvrir les Réponses Express <ArrowRight className="h-3 w-3" />
            </button>
          )}
        </div>

        {digest.actionItems.length === 0 ? (
          <div className="rounded-xl border border-stone-200 bg-stone-50/50 p-5 text-center text-xs text-stone-500">
            Toutes les priorités sont à jour. Consultez votre boîte de réception ou nettoyez les pubs.
          </div>
        ) : (
          <div className="divide-y divide-stone-100 rounded-xl border border-stone-200 overflow-hidden">
            {digest.actionItems.map((item) => {
              const fullEmail = emails.find((e) => e.id === item.emailId);
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 text-xs hover:bg-stone-50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-stone-900 truncate">
                        {item.sender}
                      </span>
                      {item.deadline && (
                        <span className="inline-flex items-center rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                          {item.deadline}
                        </span>
                      )}
                    </div>
                    <div
                      onClick={() => fullEmail && onSelectEmail(fullEmail)}
                      className="mt-0.5 font-medium text-stone-800 truncate cursor-pointer hover:underline"
                    >
                      {item.subject}
                    </div>
                    <p className="text-stone-500 truncate mt-0.5">{item.description}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onOpenReplyDesk(item.emailId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50 transition-colors"
                    >
                      <Reply className="h-3.5 w-3.5 text-stone-600" />
                      Vérifier le brouillon
                    </button>
                    <button
                      onClick={() => onMarkDone(item.emailId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors"
                      title="Marquer comme traité"
                    >
                      <CheckCircle className="h-3.5 w-3.5 text-stone-400" />
                      Traité
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Launch Action Bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-stone-100">
        <div className="text-xs text-stone-500">
          Traitez d'abord les correspondances critiques, puis éliminez les pubs en masse.
        </div>
        <div className="flex items-center gap-2">
          {onOpenInbox && (
            <button
              onClick={onOpenInbox}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors"
            >
              <Inbox className="h-3.5 w-3.5 text-stone-500" />
              Voir la boîte de réception
            </button>
          )}
          <button
            onClick={onOpenCleanup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors"
          >
            <ShieldAlert className="h-3.5 w-3.5 text-stone-500" />
            Nettoyage ({digest.spamCount + digest.newsletterCount})
          </button>
          <button
            onClick={() => onOpenReplyDesk()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-1.5 text-xs font-medium text-stone-100 hover:bg-stone-800 shadow-2xs transition-colors"
          >
            <Reply className="h-3.5 w-3.5" />
            Réponses Express ({digest.needsReplyCount})
          </button>
        </div>
      </div>
    </section>
  );
};
