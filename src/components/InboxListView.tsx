/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useEffect, useCallback, useImperativeHandle, forwardRef } from 'react';
import { EmailMessage, ListDensity } from '../types';
import { SearchBar } from './SearchBar';
import { SortDropdown } from './SortDropdown';
import { SortOption } from '../services/emailSearchSort';
import { GoogleSignInButton } from './GoogleSignInButton';
import { SidebarTab } from './Sidebar';
import {
  getRowBadges,
  getCleanPreviewText,
} from '../utils/emailVisuals';
import {
  formatListCountLabel,
  shouldTriggerInfiniteLoad,
} from '../utils/gmailCounts';
import {
  Inbox,
  Search,
  CheckCircle2,
  AlertCircle,
  Reply,
  Trash2,
  Loader2,
  Paperclip,
  Tag,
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
  gmailMessagesTotal?: number | null;
  isLoadingFolder?: boolean;
  folderError?: string | null;
  onRetryLoadFolder?: () => void;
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
      gmailMessagesTotal = null,
      isLoadingFolder = false,
      folderError = null,
      onRetryLoadFolder,
      hasMore = false,
      isLoadingMore = false,
      onLoadMore,
    },
    ref
  ) => {
    const searchInputRef = useRef<HTMLInputElement>(null);
    const listContainerRef = useRef<HTMLUListElement>(null);
    const sentinelRef = useRef<HTMLLIElement>(null);
    const triggeredForCountRef = useRef<number | null>(null);

    useImperativeHandle(ref, () => ({
      focusSearch: () => {
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      },
    }));

    const isUnfilteredFolderView =
      !searchQuery &&
      (activeTab === 'drafts' ||
        activeTab === 'sent' ||
        activeTab === 'trash' ||
        (activeTab === 'inbox' && categoryFilter === 'all'));

    const canAutoLoadMore = Boolean(
      hasMore &&
        onLoadMore &&
        isUnfilteredFolderView &&
        emails.length > 0
    );

    // Reset per-page trigger lock whenever loading finishes or list length advances
    useEffect(() => {
      if (!isLoadingMore) {
        triggeredForCountRef.current = null;
      }
    }, [isLoadingMore, emails.length]);

    const triggerLoadMoreIfEligible = useCallback(() => {
      if (!canAutoLoadMore || isLoadingMore || !onLoadMore) return;
      if (triggeredForCountRef.current === emails.length) return;
      triggeredForCountRef.current = emails.length;
      onLoadMore();
    }, [canAutoLoadMore, isLoadingMore, onLoadMore, emails.length]);

    // IntersectionObserver on bottom sentinel (rootMargin 300px before bottom)
    useEffect(() => {
      if (!canAutoLoadMore || isLoadingMore) return;
      const rootEl = listContainerRef.current;
      const sentinelEl = sentinelRef.current;
      if (!rootEl || !sentinelEl || typeof IntersectionObserver === 'undefined') {
        return;
      }

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            triggerLoadMoreIfEligible();
          }
        },
        {
          root: rootEl,
          rootMargin: '0px 0px 300px 0px',
          threshold: 0,
        }
      );

      observer.observe(sentinelEl);
      return () => observer.disconnect();
    }, [canAutoLoadMore, isLoadingMore, triggerLoadMoreIfEligible, emails.length]);

    // Scroll fallback (~300px before bottom) for rapid scrolling or short viewports
    const handleListScroll = useCallback(
      (e: React.UIEvent<HTMLUListElement>) => {
        if (!canAutoLoadMore || isLoadingMore) return;
        const el = e.currentTarget;
        if (
          shouldTriggerInfiniteLoad({
            scrollTop: el.scrollTop,
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
            thresholdPx: 300,
            hasMore: canAutoLoadMore,
            isLoadingMore,
          })
        ) {
          triggerLoadMoreIfEligible();
        }
      },
      [canAutoLoadMore, isLoadingMore, triggerLoadMoreIfEligible]
    );

    const folderTitle = getFolderTitle(activeTab, categoryFilter);
    const loadedFolderCount = activeTab === 'inbox' ? allActiveCount : emails.length;
    const listCountLabel = formatListCountLabel({
      displayedCount: emails.length,
      loadedInboxCount: loadedFolderCount,
      gmailMessagesTotal,
      hasMore: Boolean(hasMore),
      isUnfilteredAllInbox: isUnfilteredFolderView,
      isLoadingFolder,
    });
    const expectingFolderMessages = Boolean(
      !folderError &&
        (isLoadingFolder ||
          (isAuthenticated &&
            isUnfilteredFolderView &&
            typeof gmailMessagesTotal === 'number' &&
            gmailMessagesTotal > 0))
    );

    return (
      <section
        aria-label={`Liste — ${folderTitle}`}
        className={`flex flex-col h-full bg-white overflow-hidden ${
          isReaderOpen
            ? 'w-full md:w-[420px] shrink-0 md:border-r md:border-neutral-200'
            : 'flex-1 min-w-0'
        }`}
      >
        {/* Folder Heading + Controls */}
        <div className="px-4 pt-3.5 pb-3 border-b border-neutral-200 bg-white space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-[15px] font-semibold tracking-tight text-neutral-900 truncate">
              {folderTitle}
            </h1>
            <div className="flex items-center gap-3 shrink-0">
              {activeTab === 'inbox' &&
                categoryFilter === 'all' &&
                junkCount > 0 &&
                onBulkCleanJunk &&
                !searchQuery && (
                  <button
                    type="button"
                    onClick={onBulkCleanJunk}
                    className="text-xs font-medium text-neutral-500 hover:text-neutral-900 transition-colors whitespace-nowrap"
                  >
                    Nettoyer ({junkCount})
                  </button>
                )}
              <span className="text-xs tabular-nums text-neutral-500">
                {listCountLabel}
              </span>
            </div>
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

        {/* Email Rows or Empty / Loading State */}
        {emails.length === 0 ? (
          <div className="py-16 px-6 text-center max-w-sm mx-auto my-auto">
            {folderError ? (
              <div role="alert" className="flex flex-col items-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-rose-50 text-rose-600 mb-3">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <h2 className="text-sm font-semibold text-neutral-900">
                  Erreur de chargement
                </h2>
                <p className="mt-1 text-[13px] text-neutral-500 mb-4 leading-relaxed">
                  {folderError}
                </p>
                {onRetryLoadFolder && (
                  <button
                    type="button"
                    onClick={onRetryLoadFolder}
                    className="inline-flex items-center justify-center rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-[13px] font-semibold text-white transition-colors"
                  >
                    Réessayer
                  </button>
                )}
              </div>
            ) : expectingFolderMessages ? (
              <div role="status" aria-live="polite" className="flex flex-col items-center">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600 mb-3" />
                <h2 className="text-sm font-semibold text-neutral-900">
                  Chargement de {folderTitle}...
                </h2>
                <p className="mt-1 text-[13px] text-neutral-500">
                  Récupération des messages depuis Gmail.
                </p>
              </div>
            ) : searchQuery ? (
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
            ref={listContainerRef}
            onScroll={handleListScroll}
            className="divide-y divide-neutral-200/80 overflow-y-auto flex-1"
            aria-label="Liste des e-mails"
          >
            {emails.map((email, index) => {
              const isSelected = index === selectedIndex;
              const previewText = getCleanPreviewText(email);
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
                    className={`group relative w-full text-left flex items-start transition-colors focus:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 px-4 ${
                      isCompact ? 'py-2' : 'py-3'
                    } ${
                      isSelected
                        ? 'bg-blue-600/[0.08]'
                        : 'bg-white hover:bg-neutral-50'
                    }`}
                  >
                    {/* 3px vertical accent selection bar */}
                    {isSelected && (
                      <span
                        aria-hidden="true"
                        className="absolute left-0 inset-y-0 w-[3px] bg-blue-600"
                      />
                    )}

                    {/* Email metadata & content (full width without avatar noise) */}
                    <div className="flex-1 min-w-0">
                      {/* Row 1: Unread dot + Sender + inline neutral category in compact + Attachment + Date */}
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
                            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 shrink-0">
                              <span>·</span>
                              <span>{badges[0].label}</span>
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
                          <p className="mt-0.5 truncate text-[12.5px] text-neutral-500 leading-snug">
                            {previewText || '(Message sans aperçu)'}
                          </p>

                          {/* Comfortable Row 4: Discreet neutral text + single icon labels (no colored boxes/borders) */}
                          {badges.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-3">
                              {badges.map((badge) => (
                                <span
                                  key={badge.label}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 leading-none"
                                >
                                  {badge.kind === 'urgent' ? (
                                    <AlertCircle className="h-3 w-3 shrink-0 text-neutral-500" />
                                  ) : badge.kind === 'action' ? (
                                    <Reply className="h-3 w-3 shrink-0 text-neutral-500" />
                                  ) : (
                                    <Tag className="h-3 w-3 shrink-0 text-neutral-400" />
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

            {canAutoLoadMore && (
              <li
                ref={sentinelRef}
                role={isLoadingMore ? 'status' : undefined}
                aria-live={isLoadingMore ? 'polite' : undefined}
                className="border-t-0"
              >
                {isLoadingMore ? (
                  <div className="py-3.5 flex items-center justify-center gap-2 text-xs text-neutral-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-400" />
                    <span>Chargement...</span>
                  </div>
                ) : (
                  <div aria-hidden="true" className="h-2" />
                )}
              </li>
            )}

            {isUnfilteredFolderView &&
              !hasMore &&
              !isLoadingMore &&
              !isLoadingFolder &&
              isAuthenticated &&
              emails.length > 0 && (
                <li className="py-4 text-center text-xs text-neutral-400 select-none">
                  Fin des messages
                </li>
              )}
          </ul>
        )}
      </section>
    );
  }
);

InboxListView.displayName = 'InboxListView';
