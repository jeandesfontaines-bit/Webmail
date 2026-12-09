/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { EmailMessage } from '../types';
import { getSenderAvatarStyle } from '../utils/emailVisuals';
import {
  Trash2,
  Archive,
  AlertOctagon,
  Mail,
  CheckSquare,
  Square,
  ChevronDown,
  ChevronRight,
  ShieldCheck,
  Bell,
  Lock,
} from 'lucide-react';

interface InboxCleanupViewProps {
  emails: EmailMessage[];
  onBulkTrash: (emailIds: string[]) => void;
  onBulkArchive: (emailIds: string[]) => void;
  onSingleTrash: (emailId: string) => void;
  onSingleArchive: (emailId: string) => void;
  onSelectEmail: (email: EmailMessage) => void;
}

export const InboxCleanupView: React.FC<InboxCleanupViewProps> = ({
  emails,
  onBulkTrash,
  onBulkArchive,
  onSingleTrash,
  onSingleArchive,
  onSelectEmail,
}) => {
  const activeEmails = useMemo(
    () => emails.filter((e) => e.status === 'inbox'),
    [emails]
  );

  const spamEmails = useMemo(
    () =>
      activeEmails.filter(
        (e) => e.category === 'spam' || (e.spamConfidence && e.spamConfidence >= 0.8)
      ),
    [activeEmails]
  );

  const newsletterEmails = useMemo(
    () => activeEmails.filter((e) => e.category === 'newsletter'),
    [activeEmails]
  );

  const notificationEmails = useMemo(
    () => activeEmails.filter((e) => e.category === 'notification' || e.category === 'info'),
    [activeEmails]
  );

  const cleanEmails = useMemo(
    () =>
      activeEmails.filter(
        (e) =>
          e.category !== 'spam' &&
          e.category !== 'newsletter' &&
          e.category !== 'notification' &&
          e.category !== 'info' &&
          (!e.spamConfidence || e.spamConfidence < 0.8)
      ),
    [activeEmails]
  );

  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    return new Set(spamEmails.map((e) => e.id));
  });

  const [expandedSections, setExpandedSections] = useState<{ [key: string]: boolean }>({
    spam: true,
    newsletter: true,
    notifications: false,
    clean: false,
  });

  const toggleSection = (key: string) => {
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleSelectItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectGroup = (items: EmailMessage[], selectAll: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      items.forEach((item) => {
        if (selectAll) {
          next.add(item.id);
        } else {
          next.delete(item.id);
        }
      });
      return next;
    });
  };

  const selectedCount = selectedIds.size;

  const handleBulkTrash = () => {
    if (selectedCount === 0) return;
    onBulkTrash(Array.from(selectedIds));
    setSelectedIds(new Set());
  };

  const handleBulkArchive = () => {
    if (selectedCount === 0) return;
    onBulkArchive(Array.from(selectedIds));
    setSelectedIds(new Set());
  };

  const renderEmailRow = (email: EmailMessage, isSpamGroup: boolean = false) => {
    const isSelected = selectedIds.has(email.id);
    const avatar = getSenderAvatarStyle(email.senderName, email.senderEmail);

    return (
      <div
        key={email.id}
        className={`flex items-center gap-3 px-4 py-3 text-[13px] transition-colors hover:bg-neutral-50 ${
          isSelected ? 'bg-blue-600/[0.06]' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => toggleSelectItem(email.id)}
          className="text-neutral-400 hover:text-neutral-800 focus:outline-hidden"
          aria-label={isSelected ? `Désélectionner ${email.subject}` : `Sélectionner ${email.subject}`}
        >
          {isSelected ? (
            <CheckSquare className="h-4 w-4 text-blue-600" />
          ) : (
            <Square className="h-4 w-4 text-neutral-300" />
          )}
        </button>

        <div
          aria-hidden="true"
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ring-1 ${avatar.bgClass} ${avatar.textClass} ${avatar.ringClass}`}
        >
          {avatar.initials}
        </div>

        <button
          type="button"
          onClick={() => onSelectEmail(email)}
          className="flex-1 min-w-0 text-left grid grid-cols-1 md:grid-cols-12 gap-1.5 items-center"
        >
          <div className="md:col-span-3 truncate font-semibold text-neutral-900">
            {email.senderName || email.senderEmail}
          </div>
          <div className="md:col-span-6 truncate text-neutral-700">
            <span className="font-medium text-neutral-900">{email.subject}</span>
            <span className="text-neutral-400 mx-1.5">—</span>
            <span className="text-neutral-500">{email.snippet}</span>
          </div>
          <div className="md:col-span-3 flex items-center justify-end gap-2">
            {isSpamGroup && email.spamConfidence && (
              <span className="inline-flex items-center rounded-md border border-red-200 bg-red-50 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-red-700">
                {Math.round(email.spamConfidence * 100)}% spam
              </span>
            )}
            <span className="font-mono text-xs tabular-nums text-neutral-500">
              {new Date(email.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
            </span>
          </div>
        </button>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => onSingleArchive(email.id)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
            title="Archiver ce message"
            aria-label={`Archiver ${email.subject}`}
          >
            <Archive className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onSingleTrash(email.id)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
            title="Supprimer ce message"
            aria-label={`Supprimer ${email.subject}`}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Bulk Action Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white p-4">
        <div className="flex items-center gap-2 text-[13px] text-neutral-600">
          <span className="font-mono font-bold tabular-nums text-neutral-900">{selectedCount}</span>
          <span>
            sur <span className="font-mono tabular-nums">{activeEmails.length}</span> message
            {activeEmails.length > 1 ? 's' : ''} sélectionné{selectedCount > 1 ? 's' : ''}
          </span>
          {selectedCount > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds(new Set())}
              className="text-xs font-medium text-blue-600 hover:underline ml-1"
            >
              Tout désélectionner
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBulkArchive}
            disabled={selectedCount === 0}
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium text-neutral-700 hover:bg-neutral-100 disabled:opacity-40 transition-colors"
          >
            <Archive className="h-4 w-4 text-neutral-500" />
            Archiver ({selectedCount})
          </button>
          <button
            type="button"
            onClick={handleBulkTrash}
            disabled={selectedCount === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 px-4 py-2 text-[13px] font-semibold text-white shadow-sm disabled:opacity-40 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
            Supprimer ({selectedCount})
          </button>
        </div>
      </div>

      {/* 1. Spam Group */}
      <div className="rounded-xl border border-rose-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between bg-rose-50/70 px-4 py-3 border-b border-rose-200/70">
          <button
            type="button"
            onClick={() => toggleSection('spam')}
            className="flex items-center gap-2 text-left text-[13px] font-semibold text-rose-950 focus:outline-hidden"
          >
            {expandedSections.spam ? (
              <ChevronDown className="h-4 w-4 text-rose-600" />
            ) : (
              <ChevronRight className="h-4 w-4 text-rose-600" />
            )}
            <AlertOctagon className="h-4 w-4 text-rose-600" />
            <span>Spams et tentatives de phishing</span>
            <span className="font-mono text-xs tabular-nums text-rose-700">
              ({spamEmails.length})
            </span>
          </button>

          {spamEmails.length > 0 && (
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => selectGroup(spamEmails, true)}
                className="font-medium text-rose-800 hover:underline"
              >
                Tout sélectionner
              </button>
              <button
                type="button"
                onClick={() => onBulkTrash(spamEmails.map((e) => e.id))}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Vider les spams
              </button>
            </div>
          )}
        </div>

        {expandedSections.spam && (
          <div className="divide-y divide-neutral-200/80">
            {spamEmails.length === 0 ? (
              <div className="p-5 text-center text-[13px] text-neutral-500 flex items-center justify-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Aucun spam détecté.
              </div>
            ) : (
              spamEmails.map((email) => renderEmailRow(email, true))
            )}
          </div>
        )}
      </div>

      {/* 2. Newsletters & Marketing */}
      <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between bg-neutral-50 px-4 py-3 border-b border-neutral-200">
          <button
            type="button"
            onClick={() => toggleSection('newsletter')}
            className="flex items-center gap-2 text-left text-[13px] font-semibold text-neutral-900 focus:outline-hidden"
          >
            {expandedSections.newsletter ? (
              <ChevronDown className="h-4 w-4 text-neutral-500" />
            ) : (
              <ChevronRight className="h-4 w-4 text-neutral-500" />
            )}
            <Mail className="h-4 w-4 text-orange-600" />
            <span>Newsletters et Publicités</span>
            <span className="font-mono text-xs tabular-nums text-neutral-500">
              ({newsletterEmails.length})
            </span>
          </button>

          {newsletterEmails.length > 0 && (
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => selectGroup(newsletterEmails, true)}
                className="font-medium text-neutral-700 hover:underline"
              >
                Tout sélectionner
              </button>
              <button
                type="button"
                onClick={() => onBulkArchive(newsletterEmails.map((e) => e.id))}
                className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 hover:bg-neutral-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                <Archive className="h-3.5 w-3.5" />
                Tout archiver
              </button>
            </div>
          )}
        </div>

        {expandedSections.newsletter && (
          <div className="divide-y divide-neutral-200/80">
            {newsletterEmails.length === 0 ? (
              <div className="p-5 text-center text-[13px] text-neutral-500">
                Aucune newsletter en attente.
              </div>
            ) : (
              newsletterEmails.map((email) => renderEmailRow(email))
            )}
          </div>
        )}
      </div>

      {/* 3. Receipts & Automated Notifications */}
      <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between bg-neutral-50 px-4 py-3 border-b border-neutral-200">
          <button
            type="button"
            onClick={() => toggleSection('notifications')}
            className="flex items-center gap-2 text-left text-[13px] font-semibold text-neutral-900 focus:outline-hidden"
          >
            {expandedSections.notifications ? (
              <ChevronDown className="h-4 w-4 text-neutral-500" />
            ) : (
              <ChevronRight className="h-4 w-4 text-neutral-500" />
            )}
            <Bell className="h-4 w-4 text-cyan-600" />
            <span>Reçus et notifications automatiques</span>
            <span className="font-mono text-xs tabular-nums text-neutral-500">
              ({notificationEmails.length})
            </span>
          </button>

          {notificationEmails.length > 0 && (
            <button
              type="button"
              onClick={() => selectGroup(notificationEmails, true)}
              className="text-xs font-medium text-neutral-700 hover:underline"
            >
              Tout sélectionner
            </button>
          )}
        </div>

        {expandedSections.notifications && (
          <div className="divide-y divide-neutral-200/80">
            {notificationEmails.length === 0 ? (
              <div className="p-5 text-center text-[13px] text-neutral-500">
                Aucun reçu ou notification en attente.
              </div>
            ) : (
              notificationEmails.map((email) => renderEmailRow(email))
            )}
          </div>
        )}
      </div>

      {/* 4. Protected Core Mailbox */}
      <div className="rounded-xl border border-neutral-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between bg-neutral-50 px-4 py-3 border-b border-neutral-200">
          <button
            type="button"
            onClick={() => toggleSection('clean')}
            className="flex items-center gap-2 text-left text-[13px] font-semibold text-neutral-900 focus:outline-hidden"
          >
            {expandedSections.clean ? (
              <ChevronDown className="h-4 w-4 text-neutral-500" />
            ) : (
              <ChevronRight className="h-4 w-4 text-neutral-500" />
            )}
            <Lock className="h-4 w-4 text-neutral-500" />
            <span>Messages protégés</span>
            <span className="font-mono text-xs tabular-nums text-neutral-500">
              ({cleanEmails.length})
            </span>
          </button>
          <span className="text-xs text-neutral-500">Préservés des nettoyages automatiques</span>
        </div>

        {expandedSections.clean && (
          <div className="divide-y divide-neutral-200/80">
            {cleanEmails.length === 0 ? (
              <div className="p-5 text-center text-[13px] text-neutral-500">
                Aucun message dans cette section.
              </div>
            ) : (
              cleanEmails.map((email) => renderEmailRow(email))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
