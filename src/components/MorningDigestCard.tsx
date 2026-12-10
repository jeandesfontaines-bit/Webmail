/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { DigestSummary, EmailMessage } from '../types';
import { getSenderInitials } from '../utils/emailVisuals';
import { GoogleSignInButton } from './GoogleSignInButton';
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
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  onSignIn: () => void;
}

export const MorningDigestCard: React.FC<MorningDigestCardProps> = ({
  digest,
  onOpenReplyDesk,
  onOpenCleanup,
  onOpenInbox,
  onSelectEmail,
  emails,
  onMarkDone,
  isAuthenticated,
  isAuthLoading,
  onSignIn,
}) => {
  // When disconnected from Gmail, show a clean welcome card instead of empty zeros everywhere
  if (!isAuthenticated && emails.length === 0) {
    return (
      <section
        aria-label="Briefing du matin"
        className="rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center shadow-xs"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white mb-4">
          <Sparkles className="h-5 w-5" />
        </div>
        <span className="text-xs font-semibold text-blue-600">Briefing du matin</span>
        <h2 className="mt-1.5 text-xl font-bold tracking-tight text-neutral-900">
          {digest.greeting}
        </h2>
        <p className="mt-2 mx-auto max-w-md text-[13.5px] text-neutral-500 leading-relaxed">
          Connectez votre boîte Gmail pour obtenir votre synthèse quotidienne : actions urgentes,
          réponses préparées et nettoyage rapide des newsletters.
        </p>
        <div className="mt-6 flex justify-center">
          <GoogleSignInButton
            user={null}
            isLoading={isAuthLoading}
            onSignIn={onSignIn}
            onSignOut={() => {}}
          />
        </div>
      </section>
    );
  }

  const junkTotal = digest.spamCount + digest.newsletterCount;

  return (
    <section
      aria-label="Briefing du matin"
      className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-7 shadow-xs"
    >
      {/* Top greeting and time saved summary (only shown when > 0) */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <span className="text-xs font-semibold text-blue-600">Briefing du matin</span>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-neutral-900">
            {digest.greeting}
          </h2>
        </div>

        {(digest.estimatedMinutesToClear > 0 || digest.minutesSaved > 0) && (
          <div className="flex items-center gap-2 text-[13px] text-neutral-600">
            <Clock className="h-4 w-4 text-neutral-400" />
            {digest.estimatedMinutesToClear > 0 && (
              <span className="tabular-nums">
                Temps estimé :{' '}
                <strong className="text-neutral-900">{digest.estimatedMinutesToClear} min</strong>
              </span>
            )}
            {digest.estimatedMinutesToClear > 0 && digest.minutesSaved > 0 && (
              <span aria-hidden="true" className="text-neutral-300">
                ·
              </span>
            )}
            {digest.minutesSaved > 0 && (
              <span className="tabular-nums text-emerald-700 font-semibold">
                ~{digest.minutesSaved} min économisées
              </span>
            )}
          </div>
        )}
      </div>

      {/* Highlights summary grid (no noisy big zeros) */}
      <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div
          className={`rounded-xl border p-4 ${
            digest.urgentCount > 0
              ? 'border-rose-200 bg-rose-50/50'
              : 'border-neutral-200 bg-neutral-50/70'
          }`}
        >
          <div
            className={`flex items-center gap-1.5 text-[13px] font-semibold ${
              digest.urgentCount > 0 ? 'text-rose-700' : 'text-neutral-600'
            }`}
          >
            <AlertCircle className="h-4 w-4" />
            <span>Actions urgentes</span>
          </div>
          {digest.urgentCount > 0 ? (
            <>
              <div className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-neutral-900">
                {digest.urgentCount}
              </div>
              <p className="mt-1 text-xs text-neutral-600">
                Échéances ou validations requises aujourd&apos;hui
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-[13px] font-medium text-neutral-500">
              Aucune action urgente
            </p>
          )}
        </div>

        <div
          className={`rounded-xl border p-4 ${
            digest.needsReplyCount > 0
              ? 'border-amber-200 bg-amber-50/50'
              : 'border-neutral-200 bg-neutral-50/70'
          }`}
        >
          <div
            className={`flex items-center gap-1.5 text-[13px] font-semibold ${
              digest.needsReplyCount > 0 ? 'text-amber-800' : 'text-neutral-600'
            }`}
          >
            <Reply
              className={`h-4 w-4 ${
                digest.needsReplyCount > 0 ? 'text-amber-600' : 'text-neutral-500'
              }`}
            />
            <span>Réponses préparées</span>
          </div>
          {digest.needsReplyCount > 0 ? (
            <>
              <div className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-neutral-900">
                {digest.needsReplyCount}
              </div>
              <p className="mt-1 text-xs text-neutral-600">
                Brouillons prêts pour relecture et envoi
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-[13px] font-medium text-neutral-500">
              Aucune réponse en attente
            </p>
          )}
        </div>

        <div className="rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
          <div className="flex items-center gap-1.5 text-[13px] font-semibold text-neutral-700">
            <ShieldAlert
              className={`h-4 w-4 ${junkTotal > 0 ? 'text-orange-600' : 'text-neutral-500'}`}
            />
            <span>Pubs &amp; Spams</span>
          </div>
          {junkTotal > 0 ? (
            <>
              <div className="mt-2 text-2xl font-bold tabular-nums tracking-tight text-neutral-900">
                {junkTotal}
              </div>
              <p className="mt-1 text-xs text-neutral-600 tabular-nums">
                {digest.spamCount} spam{digest.spamCount > 1 ? 's' : ''} · {digest.newsletterCount}{' '}
                newsletter{digest.newsletterCount > 1 ? 's' : ''}
              </p>
            </>
          ) : (
            <p className="mt-2.5 text-[13px] font-medium text-neutral-500">Boîte propre</p>
          )}
        </div>
      </div>

      {/* Executive synthesis */}
      <div className="mt-5 rounded-xl bg-neutral-50 p-4 text-[13px] text-neutral-700 border border-neutral-200">
        <div className="font-semibold text-neutral-900 mb-2 flex items-center gap-1.5">
          <Sparkles className="h-4 w-4 text-blue-600" />
          <span>Synthèse Sift</span>
        </div>
        <ul className="space-y-1.5 pl-4 list-disc marker:text-neutral-400">
          {digest.keyHighlights.map((item, index) => (
            <li key={index} className="leading-relaxed">
              {item}
            </li>
          ))}
        </ul>
      </div>

      {/* Priority Action Today */}
      <div className="mt-6">
        <div className="flex items-center justify-between pb-3">
          <h3 className="text-[13px] font-semibold text-neutral-900">
            Priorités &amp; Décisions
            {digest.actionItems.length > 0 ? ` (${digest.actionItems.length})` : ''}
          </h3>
          {digest.needsReplyCount > 0 && (
            <button
              type="button"
              onClick={() => onOpenReplyDesk()}
              className="text-[13px] font-semibold text-blue-600 hover:text-blue-700 hover:underline flex items-center gap-1"
            >
              Ouvrir les Réponses Express <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {digest.actionItems.length === 0 ? (
          <div className="rounded-xl border border-neutral-200 bg-neutral-50 p-6 text-center text-[13px] text-neutral-500">
            Aucun point en attente, votre boîte est à jour.
          </div>
        ) : (
          <div className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 overflow-hidden">
            {digest.actionItems.map((item) => {
              const fullEmail = emails.find((e) => e.id === item.emailId);
              const initials = getSenderInitials(item.sender, fullEmail?.senderEmail);
              return (
                <div
                  key={item.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-neutral-50 transition-colors"
                >
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <div
                      aria-hidden="true"
                      className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-[10px] font-semibold text-neutral-600"
                    >
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-semibold text-neutral-900 truncate">
                          {item.sender}
                        </span>
                        {item.deadline && (
                          <span className="text-xs font-medium text-neutral-500">
                            · {item.deadline}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => fullEmail && onSelectEmail(fullEmail)}
                        className="mt-0.5 text-left text-[13px] font-medium text-neutral-800 truncate block w-full hover:text-blue-600 hover:underline"
                      >
                        {item.subject}
                      </button>
                      <p className="text-xs text-neutral-500 truncate mt-0.5">{item.description}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenReplyDesk(item.emailId)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600/10 hover:bg-blue-600/15 px-3 py-1.5 text-xs font-semibold text-blue-700 transition-colors"
                    >
                      <Reply className="h-3.5 w-3.5" />
                      Répondre
                    </button>
                    <button
                      type="button"
                      onClick={() => onMarkDone(item.emailId)}
                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
                      title="Marquer comme traité"
                    >
                      <CheckCircle className="h-3.5 w-3.5 text-neutral-400" />
                      Traité
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Quick Launch Action Bar: disable empty CTAs so zero-count actions never invite clicks */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-neutral-200">
        <div className="text-[13px] text-neutral-500">
          Traitez d&apos;abord les messages critiques, puis nettoyez les pubs en masse.
        </div>
        <div className="flex items-center gap-2">
          {onOpenInbox && (
            <button
              type="button"
              onClick={onOpenInbox}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
            >
              <Inbox className="h-4 w-4 text-neutral-500" />
              Boîte de réception
            </button>
          )}
          <button
            type="button"
            onClick={onOpenCleanup}
            disabled={junkTotal === 0}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
              junkTotal > 0
                ? 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                : 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
            }`}
          >
            <ShieldAlert
              className={`h-4 w-4 ${junkTotal > 0 ? 'text-orange-600' : 'text-neutral-400'}`}
            />
            Nettoyage ({junkTotal})
          </button>
          <button
            type="button"
            onClick={() => onOpenReplyDesk()}
            disabled={digest.needsReplyCount === 0}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[13px] font-semibold transition-colors ${
              digest.needsReplyCount > 0
                ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm'
                : 'bg-neutral-100 text-neutral-400 cursor-not-allowed'
            }`}
          >
            <Reply className="h-4 w-4" />
            Réponses Express ({digest.needsReplyCount})
          </button>
        </div>
      </div>
    </section>
  );
};
