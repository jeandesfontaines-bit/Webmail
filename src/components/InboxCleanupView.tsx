/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import { EmailMessage } from '../types';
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
  Check,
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
    () => activeEmails.filter((e) => e.category === 'notification'),
    [activeEmails]
  );

  const cleanEmails = useMemo(
    () =>
      activeEmails.filter(
        (e) =>
          e.category !== 'spam' &&
          e.category !== 'newsletter' &&
          e.category !== 'notification' &&
          (!e.spamConfidence || e.spamConfidence < 0.8)
      ),
    [activeEmails]
  );

  // Selected email IDs for bulk action
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => {
    return new Set(spamEmails.map((e) => e.id));
  });

  // Section collapse state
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

    return (
      <div
        key={email.id}
        className={`flex items-center gap-3 px-3.5 py-2.5 text-xs transition-colors hover:bg-stone-50 ${
          isSelected ? 'bg-stone-100/90' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => toggleSelectItem(email.id)}
          className="text-stone-400 hover:text-stone-700 focus:outline-hidden"
          aria-label={isSelected ? `Deselect ${email.subject}` : `Select ${email.subject}`}
        >
          {isSelected ? (
            <CheckSquare className="h-4 w-4 text-stone-900" />
          ) : (
            <Square className="h-4 w-4 text-stone-300" />
          )}
        </button>

        <div
          onClick={() => onSelectEmail(email)}
          className="flex-1 min-w-0 cursor-pointer grid grid-cols-1 md:grid-cols-12 gap-1.5 items-center"
        >
          <div className="md:col-span-3 truncate font-semibold text-stone-900">
            {email.senderName || email.senderEmail}
          </div>
          <div className="md:col-span-6 truncate text-stone-700">
            <span className="font-medium">{email.subject}</span>
            <span className="text-stone-400 mx-1.5">—</span>
            <span className="text-stone-500">{email.snippet}</span>
          </div>
          <div className="md:col-span-3 flex items-center justify-end gap-1.5">
            {isSpamGroup && email.spamConfidence && (
              <span className="inline-flex items-center rounded-md bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                {Math.round(email.spamConfidence * 100)}% spam
              </span>
            )}
            <span className="text-[11px] text-stone-400">
              {new Date(email.date).toLocaleDateString([], { month: 'short', day: 'numeric' })}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => onSingleTrash(email.id)}
            className="rounded-lg p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-700 transition-colors"
            title="Delete this message"
            aria-label={`Delete message ${email.subject}`}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onSingleArchive(email.id)}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-800 transition-colors"
            title="Archive this message"
            aria-label={`Archive message ${email.subject}`}
          >
            <Archive className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Sticky Bulk Action Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-2xs">
        <div className="flex items-center gap-2 text-xs text-stone-600">
          <span className="font-bold text-stone-900">{selectedCount}</span>
          <span>sur {activeEmails.length} message{activeEmails.length > 1 ? 's' : ''} sélectionné{selectedCount > 1 ? 's' : ''}</span>
          {selectedCount > 0 && (
            <button
              onClick={() => setSelectedIds(new Set())}
              className="text-xs text-stone-400 hover:text-stone-800 underline ml-1"
            >
              Tout désélectionner
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleBulkTrash}
            disabled={selectedCount === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-rose-800 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Supprimer la sélection ({selectedCount})
          </button>
          <button
            onClick={handleBulkArchive}
            disabled={selectedCount === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 shadow-2xs hover:bg-stone-50 disabled:opacity-40 transition-colors cursor-pointer"
          >
            <Archive className="h-3.5 w-3.5 text-stone-500" />
            Archiver la sélection ({selectedCount})
          </button>
        </div>
      </div>

      {/* 1. Obvious Spam Group */}
      <div className="rounded-2xl border border-rose-200/90 bg-white overflow-hidden shadow-2xs">
        <div className="flex items-center justify-between bg-rose-50/70 px-4 py-3 border-b border-rose-100">
          <button
            onClick={() => toggleSection('spam')}
            className="flex items-center gap-2 text-left font-medium text-xs text-rose-950 focus:outline-hidden"
          >
            {expandedSections.spam ? (
              <ChevronDown className="h-4 w-4 text-rose-500" />
            ) : (
              <ChevronRight className="h-4 w-4 text-rose-500" />
            )}
            <AlertOctagon className="h-4 w-4 text-rose-600" />
            <span className="font-bold">Spams et tentatives de phishing</span>
            <span className="rounded-full bg-rose-200 px-2 py-0.5 text-[10px] font-bold text-rose-900">
              {spamEmails.length}
            </span>
          </button>

          {spamEmails.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={() => selectGroup(spamEmails, true)}
                className="text-[11px] font-medium text-rose-800 hover:underline"
              >
                Tout sélectionner
              </button>
              <span className="text-stone-300">•</span>
              <button
                onClick={() => onBulkTrash(spamEmails.map((e) => e.id))}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-rose-800 transition-colors cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
                Vider tous les spams
              </button>
            </div>
          )}
        </div>

        {expandedSections.spam && (
          <div className="divide-y divide-stone-100">
            {spamEmails.length === 0 ? (
              <div className="p-5 text-center text-xs text-stone-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                Aucun spam dans votre boîte. Tout est propre.
              </div>
            ) : (
              spamEmails.map((email) => renderEmailRow(email, true))
            )}
          </div>
        )}
      </div>

      {/* 2. Newsletters & Marketing */}
      <div className="rounded-2xl border border-stone-200/90 bg-white overflow-hidden shadow-2xs">
        <div className="flex items-center justify-between bg-stone-50/80 px-4 py-3 border-b border-stone-100">
          <button
            onClick={() => toggleSection('newsletter')}
            className="flex items-center gap-2 text-left font-medium text-xs text-stone-800 focus:outline-hidden"
          >
            {expandedSections.newsletter ? (
              <ChevronDown className="h-4 w-4 text-stone-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-stone-400" />
            )}
            <Mail className="h-4 w-4 text-stone-600" />
            <span className="font-bold">Newsletters et Publicités</span>
            <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-800">
              {newsletterEmails.length}
            </span>
          </button>

          {newsletterEmails.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={() => selectGroup(newsletterEmails, true)}
                className="text-[11px] font-medium text-stone-800 hover:underline"
              >
                Tout sélectionner
              </button>
              <span className="text-stone-300">•</span>
              <button
                onClick={() => onBulkArchive(newsletterEmails.map((e) => e.id))}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-50 transition-colors cursor-pointer"
              >
                <Archive className="h-3 w-3" />
                Tout archiver
              </button>
            </div>
          )}
        </div>

        {expandedSections.newsletter && (
          <div className="divide-y divide-stone-100">
            {newsletterEmails.length === 0 ? (
              <div className="p-5 text-center text-xs text-stone-500">
                Aucune newsletter dans votre boîte de réception active.
              </div>
            ) : (
              newsletterEmails.map((email) => renderEmailRow(email))
            )}
          </div>
        )}
      </div>

      {/* 3. Automated System Notifications */}
      <div className="rounded-2xl border border-stone-200/90 bg-white overflow-hidden shadow-2xs">
        <div className="flex items-center justify-between bg-stone-50/80 px-4 py-3 border-b border-stone-100">
          <button
            onClick={() => toggleSection('notifications')}
            className="flex items-center gap-2 text-left font-medium text-xs text-stone-800 focus:outline-hidden"
          >
            {expandedSections.notifications ? (
              <ChevronDown className="h-4 w-4 text-stone-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-stone-400" />
            )}
            <Bell className="h-4 w-4 text-stone-600" />
            <span className="font-bold">Reçus et notifications automatiques</span>
            <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-800">
              {notificationEmails.length}
            </span>
          </button>

          {notificationEmails.length > 0 && (
            <div className="flex items-center gap-2 text-xs">
              <button
                onClick={() => selectGroup(notificationEmails, true)}
                className="text-[11px] font-medium text-stone-800 hover:underline"
              >
                Tout sélectionner
              </button>
            </div>
          )}
        </div>

        {expandedSections.notifications && (
          <div className="divide-y divide-stone-100">
            {notificationEmails.length === 0 ? (
              <div className="p-5 text-center text-xs text-stone-500">
                Aucun reçu ou notification en attente.
              </div>
            ) : (
              notificationEmails.map((email) => renderEmailRow(email))
            )}
          </div>
        )}
      </div>

      {/* 4. Protected Core Mailbox */}
      <div className="rounded-2xl border border-stone-200/90 bg-white overflow-hidden shadow-2xs">
        <div className="flex items-center justify-between bg-stone-50/80 px-4 py-3 border-b border-stone-100">
          <button
            onClick={() => toggleSection('clean')}
            className="flex items-center gap-2 text-left font-medium text-xs text-stone-800 focus:outline-hidden"
          >
            {expandedSections.clean ? (
              <ChevronDown className="h-4 w-4 text-stone-400" />
            ) : (
              <ChevronRight className="h-4 w-4 text-stone-400" />
            )}
            <Lock className="h-4 w-4 text-stone-600" />
            <span className="font-bold">Emails personnels et professionnels (Protégés)</span>
            <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] font-bold text-stone-800">
              {cleanEmails.length}
            </span>
          </button>
          <span className="text-[11px] text-stone-400">Préservés des nettoyages de masse</span>
        </div>

        {expandedSections.clean && (
          <div className="divide-y divide-stone-100">
            {cleanEmails.length === 0 ? (
              <div className="p-5 text-center text-xs text-stone-500">
                Boîte de réception vide !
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
