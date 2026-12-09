/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useImperativeHandle, forwardRef } from 'react';
import { EmailMessage, ListDensity } from '../types';
import { SearchBar } from './SearchBar';
import { SortDropdown } from './SortDropdown';
import { SortOption } from '../services/emailSearchSort';
import { GoogleSignInButton } from './GoogleSignInButton';
import { SidebarTab } from './Sidebar';
import {
  getSenderAvatarStyle,
  getRowBadges,
  getCleanPreviewText,
} from '../utils/emailVisuals';
import {
  Inbox,
  Search,
  CheckCircle2,
  AlertCircle,
  Reply,
  Trash2,
  Loader2,
  Paperclip,
} from 'lucide-react';

interface InboxListViewProps {
  emails: EmailMessage[];
  allActiveCount: number;
  activeTab: SidebarTab;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onClearSearch: () => void;
  currentSort: SortOption;
  onSortChange: (sort: SortOption) => void;
  categoryFilter: string;
  onCategoryFilterChange: (category: string) => void;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onSelectEmail: (email: EmailMessage) => void;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  onSignIn: () => void;
  onBulkCleanJunk?: () => void;
  junkCount?: number;
  density?: ListDensity;
  isReaderOpen?: boolean;
  hasMore?: boolean;
  isLoadingMore?: boolean;
  onLoadMore?: () => void;
}

export interface InboxListViewRef {
  focusSearch: () => void;
}

function getFolderTitle(activeTab: SidebarTab, categoryFilter: string): string {
  if (activeTab === 'trash') return 'Corbeille';
  if (activeTab === 'drafts') return 'Brouillons';
  if (activeTab === 'sent') return 'Envoyés';
  switch (categoryFilter) {
    case 'urgent':
      return 'Prioritaires';
    case 'assura':
      return 'Assura';
    case 'yuh':
      return 'Yuh';
    case 'icloud':
      return 'iCloud';
    case 'info':
      return 'Info & Reçus';
    case 'newsletter':
      return 'Newsletters';
    case 'spam':
      return 'Spams';
    case 'unread':
      return 'Non lus';
    default:
      return 'Tous les messages';
  }
}

export const InboxListView = forwardRef<InboxListViewRef, InboxListViewProps>(
  (
    {
      emails,
      allActiveCount,
      activeTab,
      searchQuery,
      onSearchChange,
      onClearSearch,
      currentSort,
      onSortChange,
      categoryFilter,
      selectedIndex,
      onSelectIndex,
      onSelectEmail,
      isAuthenticated,
      isAuthLoading,
      onSignIn,
      onBulkCleanJunk,
      junkCount = 0,
      density = 'comfortable',
      isReaderOpen = false,
      hasMore = false,
      isLoadingMore = false,
      onLoadMore,
    },
    ref
  ) => {
    const searchInputRef = useRef<HTMLInputElement>(null);

    useImperativeHandle(ref, () => ({
      focusSearch: () => {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      },
    }));

    const folderTitle = getFolderTitle(activeTab, categoryFilter);

    return (
      <section
        aria-label={`Liste — ${folderTitle}`}
        className={`flex flex-col h-full bg-white overflow-hidden ${
          isReaderOpen
            ? 'w-full md:w-[390px] lg:w-[420px] shrink-0 md:border-r md:border-neutral-200'
            : 'flex-1 min-w-0'
        }`}
      >
        {/* Folder Heading + Controls */}
        <div className="px-4 pt-3.5 pb-3 border-b border-neutral-200 bg-white space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-[15px] font-semibold tracking-tight text-neutral-900 truncate">
              {folderTitle}
            </h1>
            <span className="text-xs tabular-nums text-neutral-500 shrink-0">
              {emails.length} message{emails.length > 1 ? 's' : ''}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <SearchBar
                ref={searchInputRef}
                value={searchQuery}
                onChange={onSearchChange}
                onClear={onClearSearch}
                resultCount={emails.length}
                totalCount={allActiveCount}
              />
            </div>
            <div className="shrink-0">
              <SortDropdown currentSort={currentSort} onSortChange={onSortChange} />
            </div>
          </div>
        </div>

        {/* Compact junk cleanup strip (only in inbox) */}
        {activeTab === 'inbox' &&
          categoryFilter === 'all' &&
          junkCount > 0 &&
          onBulkCleanJunk &&
          !searchQuery && (
            <div className="h-10 px-4 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between gap-2 text-[13px] shrink-0">
              <span className="text-neutral-600 truncate">
                {junkCount} publicité{junkCount > 1 ? 's' : ''} ou spam détecté
                {junkCount > 1 ? 's' : ''}
              </span>
              <button
                type="button"
                onClick={onBulkCleanJunk}
                className="text-blue-600 hover:text-blue-700 font-semibold hover:underline shrink-0 whitespace-nowrap"
              >
                Nettoyer ({junkCount})
              </button>
            </div>
          )}

        {/* Email Rows or Empty State */}
        {emails.length === 0 ? (
          <div className="py-16 px-6 text-center max-w-sm mx-auto my-auto">
            {searchQuery ? (
              <>
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 mb-3">
                  <Search className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-neutral-900">Aucun résultat</h2>
                <p className="mt-1 text-[13px] text-neutral-500">
                  Aucun message ne correspond à « {searchQuery} ».
                </p>
              </>
            ) : activeTab === 'trash' ? (
              <>
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 mb-3">
                  <Trash2 className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-neutral-900">La corbeille est vide</h2>
                <p className="mt-1 text-[13px] text-neutral-500">
                  Les messages supprimés apparaîtront ici et pourront être restaurés.
                </p>
              </>
            ) : !isAuthenticated && allActiveCount === 0 ? (
              <>
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white mb-3">
                  <Inbox className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-neutral-900">
                  Connectez votre boîte Gmail
                </h2>
                <p className="mt-1 text-[13px] text-neutral-500 mb-4 leading-relaxed">
                  Synchronisez vos e-mails en direct pour trier, répondre et nettoyer votre boîte.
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
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 mb-3">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-neutral-900">Aucun message</h2>
                <p className="mt-1 text-[13px] text-neutral-500">
                  Ce dossier est vide pour le moment.
                </p>
              </>
            )}
          </div>
        ) : (
          <ul
            className="divide-y divide-neutral-200/80 overflow-y-auto flex-1"
            aria-label="Liste des e-mails"
          >
            {emails.map((email, index) => {
              const isSelected = index === selectedIndex;
              const previewText = getCleanPreviewText(email);
              const avatar = getSenderAvatarStyle(email.senderName, email.senderEmail);
              const badges = getRowBadges(email);
              const displaySender =
                activeTab === 'sent' || activeTab === 'drafts'
                  ? `À : ${email.recipientEmail || '(Destinataire)'}`
                  : email.senderName || email.senderEmail;

              const isCompact = density === 'compact';

              return (
                <li key={email.id} className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectIndex(index);
                      onSelectEmail(email);
                    }}
                    aria-current={isSelected ? 'true' : undefined}
                    className={`group relative w-full text-left flex items-start transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                      isCompact ? 'gap-2.5 px-3.5 py-2' : 'gap-3 px-4 py-3.5'
                    } ${
                      isSelected
                        ? 'bg-blue-600/[0.08]'
                        : 'bg-white hover:bg-neutral-100/80'
                    }`}
                  >
                    {/* 3px vertical accent selection bar */}
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 inset-y-0 w-[3px] bg-blue-600"
                      />
                    )}

                    {/* Deterministic colored avatar */}
                    <div
                      aria-hidden="true"
                      className={`mt-0.5 flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ${
                        isCompact ? 'h-7 w-7 text-[11px]' : 'h-9 w-9 text-xs'
                      } ${avatar.bgClass} ${avatar.textClass} ${avatar.ringClass}`}
                    >
                      {avatar.initials}
                    </div>

                    {/* Email metadata & content */}
                    <div className="flex-1 min-w-0">
                      {/* Row 1: Unread 8px accent dot + Sender + (inline primary badge in compact) + Date */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          {!email.isRead && (
                            <span
                              className="h-2 w-2 rounded-full bg-blue-600 shrink-0"
                              aria-label="Non lu"
                            />
                          )}
                          <span
                            className={`truncate text-[13px] ${
                              !email.isRead
                                ? 'font-bold text-neutral-900'
                                : 'font-medium text-neutral-700'
                            }`}
                          >
                            {displaySender}
                          </span>
                          {isCompact && badges[0] && (
                            <span
                              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold leading-none shrink-0 ${badges[0].bgClass} ${badges[0].textClass} ${badges[0].borderClass}`}
                            >
                              {badges[0].label}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {email.attachments && email.attachments.length > 0 && (
                            <span
                              title={`${email.attachments.length} pièce${email.attachments.length > 1 ? 's' : ''} jointe${email.attachments.length > 1 ? 's' : ''}`}
                              aria-label={`${email.attachments.length} pièce${email.attachments.length > 1 ? 's' : ''} jointe${email.attachments.length > 1 ? 's' : ''}`}
                              className="inline-flex items-center text-neutral-400"
                            >
                              <Paperclip className="h-3.5 w-3.5" />
                            </span>
                          )}
                          <span className="text-xs tabular-nums text-neutral-500">
                            {new Date(email.date).toLocaleDateString('fr-FR', {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </span>
                        </div>
                      </div>

                      {isCompact ? (
                        /* Compact Row 2: Subject + Snippet inline */
                        <div className="mt-0.5 truncate text-[12.5px] leading-snug text-neutral-500">
                          <span
                            className={
                              !email.isRead
                                ? 'font-semibold text-neutral-900'
                                : 'font-medium text-neutral-800'
                            }
                          >
                            {email.subject || '(Sans objet)'}
                          </span>
                          {previewText && (
                            <>
                              <span className="mx-1.5 text-neutral-300">—</span>
                              <span>{previewText}</span>
                            </>
                          )}
                        </div>
                      ) : (
                        <>
                          {/* Comfortable Row 2: Subject */}
                          <div
                            className={`mt-0.5 truncate text-[13px] leading-snug ${
                              !email.isRead
                                ? 'font-semibold text-neutral-900'
                                : 'font-medium text-neutral-800'
                            }`}
                          >
                            {email.subject || '(Sans objet)'}
                          </div>

                          {/* Comfortable Row 3: Snippet */}
                          <p className="mt-0.5 truncate text-[13px] text-neutral-500 leading-snug">
                            {previewText || '(Message sans aperçu)'}
                          </p>

                          {/* Comfortable Row 4: Colored Priority & Category Badges */}
                          {badges.length > 0 && (
                            <div className="mt-2 flex flex-wrap items-center gap-1.5">
                              {badges.map((badge) => (
                                <span
                                  key={badge.label}
                                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold leading-none ${badge.bgClass} ${badge.textClass} ${badge.borderClass}`}
                                >
                                  {badge.kind === 'urgent' ? (
                                    <AlertCircle className="h-3 w-3 shrink-0" />
                                  ) : badge.kind === 'action' ? (
                                    <Reply className="h-3 w-3 shrink-0" />
                                  ) : (
                                    <span
                                      aria-hidden="true"
                                      className={`h-1.5 w-1.5 rounded-full shrink-0 ${badge.dotClass}`}
                                    />
                                  )}
                                  <span>{badge.label}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </button>
                </li>
              );
            })}

            {hasMore && onLoadMore && activeTab === 'inbox' && (
              <li className="p-3 bg-neutral-50/70">
                <button
                  type="button"
                  onClick={onLoadMore}
                  disabled={isLoadingMore}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 px-4 py-2.5 text-[13px] font-semibold text-neutral-700 transition-colors disabled:opacity-60"
                >
                  {isLoadingMore && (
                    <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                  )}
                  <span>
                    {isLoadingMore
                      ? 'Chargement de messages supplémentaires...'
                      : 'Charger plus de messages'}
                  </span>
                </button>
              </li>
            )}
          </ul>
        )}
      </section>
    );
  }
);

InboxListView.displayName = 'InboxListView';
