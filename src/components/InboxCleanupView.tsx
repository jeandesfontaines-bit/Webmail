/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { EmailMessage } from '../types';
import { getSenderAvatarStyle, getCleanPreviewText } from '../utils/emailVisuals';
import {
  CleanupFilterTab,
  CleanupTimeWindow,
  SenderGroup,
  filterSenderGroups,
  getWindowPhrase,
  groupEmailsBySender,
} from '../services/senderAnalytics';
import {
  Trash2,
  Archive,
  ShieldAlert,
  MailX,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  Clock,
  CheckCircle2,
  Inbox,
} from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';

interface InboxCleanupViewProps {
  emails: EmailMessage[];
  isAuthenticated?: boolean;
  isAuthLoading?: boolean;
  onSignIn?: () => void;
  onUnsubscribeSender: (group: SenderGroup, timeWindow: CleanupTimeWindow) => void;
  onMarkSenderSpam: (group: SenderGroup, timeWindow: CleanupTimeWindow) => void;
  onBulkTrash: (emailIds: string[], senderGroup?: SenderGroup) => void;
  onBulkArchive: (emailIds: string[]) => void;
  onSingleTrash: (emailId: string) => void;
  onSingleArchive: (emailId: string) => void;
  onSelectEmail: (email: EmailMessage) => void;
}

const TIME_WINDOWS: { id: CleanupTimeWindow; label: string }[] = [
  { id: '7d', label: '7 jours' },
  { id: '30d', label: '30 jours' },
  { id: 'all', label: 'Tout' },
];

export const InboxCleanupView: React.FC<InboxCleanupViewProps> = ({
  emails,
  isAuthenticated = false,
  isAuthLoading = false,
  onSignIn,
  onUnsubscribeSender,
  onMarkSenderSpam,
  onBulkTrash,
  onBulkArchive,
  onSingleTrash,
  onSingleArchive,
  onSelectEmail,
}) => {
  const [timeWindow, setTimeWindow] = useState<CleanupTimeWindow>('30d');
  const [activeFilter, setActiveFilter] = useState<CleanupFilterTab>('actionable');
  const [expandedSenders, setExpandedSenders] = useState<Record<string, boolean>>({});

  const allSenderGroups = useMemo(
    () => groupEmailsBySender(emails, timeWindow),
    [emails, timeWindow]
  );

  const actionableGroups = useMemo(
    () => filterSenderGroups(allSenderGroups, 'actionable'),
    [allSenderGroups]
  );

  const newsletterGroups = useMemo(
    () => filterSenderGroups(allSenderGroups, 'newsletter'),
    [allSenderGroups]
  );

  const spamGroups = useMemo(
    () => filterSenderGroups(allSenderGroups, 'spam'),
    [allSenderGroups]
  );

  const visibleGroups = useMemo(
    () => filterSenderGroups(allSenderGroups, activeFilter),
    [allSenderGroups, activeFilter]
  );

  const maxCountInView = useMemo(
    () => Math.max(1, ...visibleGroups.map((g) => g.windowCount)),
    [visibleGroups]
  );

  const totalMessagesInView = useMemo(
    () => visibleGroups.reduce((sum, g) => sum + g.windowCount, 0),
    [visibleGroups]
  );

  const totalActionableMessages = useMemo(
    () => actionableGroups.reduce((sum, g) => sum + g.windowCount, 0),
    [actionableGroups]
  );

  const toggleExpanded = (senderKey: string) => {
    setExpandedSenders((prev) => ({ ...prev, [senderKey]: !prev[senderKey] }));
  };

  const formatShortDate = (iso: string) =>
    new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });

  const renderKindBadge = (group: SenderGroup) => {
    if (group.kind === 'spam') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
          <ShieldAlert className="h-3 w-3" />
          Spam {group.maxSpamConfidence >= 0.7 ? `${Math.round(group.maxSpamConfidence * 100)}%` : ''}
        </span>
      );
    }
    if (group.kind === 'newsletter') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-700">
          <span className="h-1.5 w-1.5 rounded-full bg-orange-500" />
          Newsletter & Promo
        </span>
      );
    }
    if (group.kind === 'automated') {
      return (
        <span className="inline-flex items-center gap-1 rounded-md border border-cyan-200 bg-cyan-50 px-2 py-0.5 text-[11px] font-semibold text-cyan-700">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-500" />
          Automatique
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-neutral-200 bg-neutral-100 px-2 py-0.5 text-[11px] font-medium text-neutral-600">
        Contact
      </span>
    );
  };

  const filterTabs: { id: CleanupFilterTab; label: string; count: number }[] = [
    { id: 'actionable', label: 'À nettoyer', count: actionableGroups.length },
    { id: 'newsletter', label: 'Newsletters', count: newsletterGroups.length },
    { id: 'spam', label: 'Spams', count: spamGroups.length },
    { id: 'all', label: 'Tous les expéditeurs', count: allSenderGroups.length },
  ];

  const windowPhrase = getWindowPhrase(timeWindow);

  return (
    <div className="space-y-5">
      {/* Summary Strip + Period & Filter Controls */}
      <div className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[13px] text-neutral-700">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <p className="font-semibold text-neutral-900">
                {visibleGroups.length} expéditeur{visibleGroups.length > 1 ? 's' : ''} ·{' '}
                <span className="tabular-nums text-blue-700">
                  {totalMessagesInView}
                </span>{' '}
                message{totalMessagesInView > 1 ? 's' : ''} {windowPhrase}
              </p>
              <p className="text-xs text-neutral-500">
                Regroupés par fréquence d&apos;envoi pour repérer immédiatement qui désabonner ou bloquer.
              </p>
            </div>
          </div>

          {/* Time Window Segmented Control */}
          <div
            role="group"
            aria-label="Période d'analyse des expéditeurs"
            className="inline-flex items-center rounded-xl bg-neutral-100 p-1 border border-neutral-200/80"
          >
            <Clock className="h-3.5 w-3.5 text-neutral-500 ml-2 mr-1.5 shrink-0" />
            {TIME_WINDOWS.map((win) => (
              <button
                key={win.id}
                type="button"
                onClick={() => setTimeWindow(win.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  timeWindow === win.id
                    ? 'bg-white text-neutral-900 font-semibold shadow-2xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {win.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Filter Tabs + Quick Clean Spams */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-neutral-200/80">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Filtrer les expéditeurs">
            {filterTabs.map((tab) => {
              const isActive = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-600 text-white font-semibold shadow-2xs'
                      : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200/70 hover:text-neutral-900'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      isActive ? 'text-blue-100' : 'text-neutral-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          {spamGroups.length > 0 && activeFilter !== 'newsletter' && (
            <button
              type="button"
              onClick={() => {
                const spamIds = spamGroups.flatMap((g) => g.emails.map((e) => e.id));
                onBulkTrash(spamIds);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Vider tous les spams ({spamGroups.reduce((s, g) => s + g.windowCount, 0)})
            </button>
          )}
        </div>
      </div>

      {/* Sender Cards List */}
      {visibleGroups.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white px-6 py-12 text-center">
          {!isAuthenticated && emails.length === 0 && onSignIn ? (
            <>
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white">
                <Inbox className="h-5 w-5" />
              </div>
              <h3 className="text-[15px] font-bold text-neutral-900">
                Connectez Gmail pour analyser vos expéditeurs
              </h3>
              <p className="mt-1 mb-5 text-[13px] text-neutral-500 max-w-md mx-auto leading-relaxed">
                Sift Mail regroupera vos newsletters et spams par expéditeur avec leur fréquence d&apos;envoi pour vous désabonner ou bloquer en un clic.
              </p>
              <div className="flex justify-center">
                <GoogleSignInButton
                  user={null}
                  isLoading={isAuthLoading}
                  onSignIn={onSignIn}
                  onSignOut={() => {}}
                />
              </div>
            </>
          ) : (
            <>
              <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <h3 className="text-[15px] font-bold text-neutral-900">
                {totalActionableMessages === 0 && activeFilter === 'actionable'
                  ? 'Aucun expéditeur indésirable détecté'
                  : 'Aucun expéditeur sur cette période'}
              </h3>
              <p className="mt-1 text-[13px] text-neutral-500 max-w-md mx-auto">
                {activeFilter !== 'all'
                  ? 'Changez de période ou affichez « Tous les expéditeurs » pour passer en revue l’ensemble de votre boîte.'
                  : 'Votre boîte de réception est calme et bien organisée.'}
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="space-y-3" role="list" aria-label="Expéditeurs groupés">
          {visibleGroups.map((group) => {
            const avatar = getSenderAvatarStyle(group.senderName, group.senderEmail);
            const isExpanded = Boolean(expandedSenders[group.senderKey]);
            const barWidth = Math.max(
              14,
              Math.round((group.windowCount / maxCountInView) * 100)
            );
            const unreadShare =
              group.unreadCount > 0
                ? `${group.unreadCount} non lu${group.unreadCount > 1 ? 's' : ''}`
                : 'tous lus';

            return (
              <div
                key={group.senderKey}
                role="listitem"
                className={`rounded-2xl border bg-white overflow-hidden transition-colors ${
                  group.kind === 'spam'
                    ? 'border-rose-200/90'
                    : 'border-neutral-200 hover:border-neutral-300'
                }`}
              >
                {/* Sender Row Header */}
                <div className="p-4 flex flex-col lg:flex-row lg:items-center gap-4">
                  {/* Left: Expand trigger + Avatar + Identity + Frequency Bar */}
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    <div
                      aria-hidden="true"
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-1 mt-0.5 ${avatar.bgClass} ${avatar.textClass} ${avatar.ringClass}`}
                    >
                      {avatar.initials}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-[14px] font-bold text-neutral-900 truncate">
                          {group.senderName}
                        </h3>
                        {renderKindBadge(group)}
                      </div>

                      <p className="text-xs text-neutral-500 truncate mt-0.5">
                        {group.senderEmail}
                      </p>

                      {/* Apple-style Frequency & Read Signal */}
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
                        <span className="font-semibold text-neutral-900 tabular-nums">
                          {group.windowCount} message{group.windowCount > 1 ? 's' : ''} {windowPhrase}
                        </span>
                        <span className="text-neutral-300">•</span>
                        <span
                          className={`tabular-nums ${
                            group.unreadCount >= 2
                              ? 'font-semibold text-amber-700'
                              : 'text-neutral-500'
                          }`}
                        >
                          {unreadShare}
                        </span>
                        <span className="text-neutral-300">•</span>
                        <span className="text-neutral-500 tabular-nums">
                          Dernier le {formatShortDate(group.latestDate)}
                        </span>
                      </div>

                      {/* Relative Volume Bar */}
                      <div className="mt-2 flex items-center gap-2.5 max-w-xs">
                        <div className="h-1.5 flex-1 rounded-full bg-neutral-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              group.kind === 'spam'
                                ? 'bg-rose-500'
                                : group.kind === 'newsletter'
                                ? 'bg-orange-500'
                                : 'bg-blue-500'
                            }`}
                            style={{ width: `${barWidth}%` }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleExpanded(group.senderKey)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                          aria-expanded={isExpanded}
                        >
                          {isExpanded ? (
                            <>
                              <ChevronDown className="h-3.5 w-3.5" />
                              Masquer
                            </>
                          ) : (
                            <>
                              <ChevronRight className="h-3.5 w-3.5" />
                              Voir les {group.windowCount} message{group.windowCount > 1 ? 's' : ''}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right: Clear Per-Sender Decision Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0 lg:justify-end">
                    {group.kind === 'spam' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => onMarkSenderSpam(group, timeWindow)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 px-3.5 py-2 text-[13px] font-semibold text-white shadow-2xs transition-colors"
                        >
                          <ShieldAlert className="h-4 w-4" />
                          <span>Bloquer spam ({group.windowCount})</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onBulkArchive(group.emails.map((e) => e.id))
                          }
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
                          title={`Archiver les ${group.windowCount} messages`}
                          aria-label={`Archiver les messages de ${group.senderName}`}
                        >
                          <Archive className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <>
                        {group.canUnsubscribe && (
                          <button
                            type="button"
                            onClick={() => onUnsubscribeSender(group, timeWindow)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 px-3.5 py-2 text-[13px] font-semibold text-white shadow-2xs transition-colors"
                          >
                            <MailX className="h-4 w-4" />
                            <span>Se désabonner</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onMarkSenderSpam(group, timeWindow)}
                          className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors"
                        >
                          <ShieldAlert className="h-4 w-4" />
                          <span>Spam</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onBulkArchive(group.emails.map((e) => e.id))
                          }
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
                          title={`Archiver les ${group.windowCount} messages`}
                          aria-label={`Archiver les messages de ${group.senderName}`}
                        >
                          <Archive className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            onBulkTrash(
                              group.emails.map((e) => e.id),
                              group
                            )
                          }
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-neutral-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                          title={`Supprimer les ${group.windowCount} messages`}
                          aria-label={`Supprimer les messages de ${group.senderName}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Expanded Messages Thread Preview */}
                {isExpanded && (
                  <div className="border-t border-neutral-200/80 bg-neutral-50/70 divide-y divide-neutral-200/70">
                    {group.emails.map((email) => (
                      <div
                        key={email.id}
                        className="flex items-center gap-3 px-4 py-2.5 text-[13px] hover:bg-white transition-colors"
                      >
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${
                            !email.isRead ? 'bg-blue-600' : 'bg-neutral-300'
                          }`}
                          title={email.isRead ? 'Lu' : 'Non lu'}
                        />
                        <button
                          type="button"
                          onClick={() => onSelectEmail(email)}
                          className="flex-1 min-w-0 text-left flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-3"
                        >
                          <span
                            className={`truncate sm:max-w-[46%] ${
                              !email.isRead
                                ? 'font-semibold text-neutral-900'
                                : 'font-medium text-neutral-700'
                            }`}
                          >
                            {email.subject}
                          </span>
                          <span className="truncate text-xs text-neutral-500 flex-1">
                            {getCleanPreviewText(email)}
                          </span>
                        </button>
                        <span className="text-xs tabular-nums text-neutral-500 shrink-0">
                          {formatShortDate(email.date)}
                        </span>
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onSingleArchive(email.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-200/70 hover:text-neutral-900"
                            title="Archiver ce message"
                            aria-label={`Archiver ${email.subject}`}
                          >
                            <Archive className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onSingleTrash(email.id)}
                            className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Supprimer ce message"
                            aria-label={`Supprimer ${email.subject}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle Footer Note */}
      <div className="flex items-center gap-2 text-xs text-neutral-500 px-1">
        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
        <span>
          Chaque désabonnement ou blocage spam crée automatiquement une règle dans vos réglages et reste annulable dans le Journal.
        </span>
      </div>
    </div>
  );
};
