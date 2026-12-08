/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useRef, useImperativeHandle, forwardRef } from 'react';
import { EmailMessage } from '../types';
import { SearchBar } from './SearchBar';
import { SortDropdown } from './SortDropdown';
import { SortOption } from '../services/emailSearchSort';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  Archive,
  Trash2,
  Reply,
  Star,
  Search,
  Inbox,
  ExternalLink,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function getPreviewText(email: EmailMessage): string {
  const raw = email.snippet || email.body || '';
  if (!raw) return '';
  const withoutTags = raw
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
}

interface InboxListViewProps {
  emails: EmailMessage[];
  allActiveCount: number;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onClearSearch: () => void;
  currentSort: SortOption;
  onSortChange: (sort: SortOption) => void;
  categoryFilter: string;
  onCategoryFilterChange: (category: string) => void;
  selectedIndex: number;
  onSelectIndex: (index: number) => void;
  onOpenDetail: (email: EmailMessage) => void;
  onArchive: (emailId: string) => void;
  onTrash: (emailId: string) => void;
  onReplyDesk: (emailId: string) => void;
  isAuthenticated: boolean;
  isAuthLoading: boolean;
  onSignIn: () => void;
  onBulkCleanJunk?: () => void;
  junkCount?: number;
}

export interface InboxListViewRef {
  focusSearch: () => void;
}

export const InboxListView = forwardRef<InboxListViewRef, InboxListViewProps>(
  (
    {
      emails,
      allActiveCount,
      searchQuery,
      onSearchChange,
      onClearSearch,
      currentSort,
      onSortChange,
      categoryFilter,
      onCategoryFilterChange,
      selectedIndex,
      onSelectIndex,
      onOpenDetail,
      onArchive,
      onTrash,
      onReplyDesk,
      isAuthenticated,
      isAuthLoading,
      onSignIn,
      onBulkCleanJunk,
      junkCount = 0,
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

    // Helper for sender avatar initial color
    const getAvatarBg = (name: string) => {
      const colors = [
        'bg-stone-200 text-stone-800',
        'bg-amber-100 text-amber-900',
        'bg-emerald-100 text-emerald-900',
        'bg-stone-800 text-stone-100',
        'bg-rose-100 text-rose-900',
        'bg-orange-100 text-orange-900',
      ];
      let hash = 0;
      for (let i = 0; i < name.length; i++) {
        hash = name.charCodeAt(i) + ((hash << 5) - hash);
      }
      return colors[Math.abs(hash) % colors.length];
    };

    return (
      <div className="flex flex-col h-full bg-white rounded-xl border border-stone-200/80 shadow-2xs overflow-hidden">

        {/* Top Control Bar: Search and Sort unified in a single row */}
        <div className="flex items-center justify-between gap-3 p-3 border-b border-stone-200/80 bg-stone-50/50">
          <SearchBar
            ref={searchInputRef}
            value={searchQuery}
            onChange={onSearchChange}
            onClear={onClearSearch}
            resultCount={emails.length}
            totalCount={allActiveCount}
          />

          <div className="flex items-center gap-2 shrink-0">
            <SortDropdown currentSort={currentSort} onSortChange={onSortChange} />
          </div>
        </div>

        {/* Proactive Assistant Action Card (if junk/pubs detected in current view) */}
        {junkCount > 0 && onBulkCleanJunk && !searchQuery && (
          <div className="mx-3 mt-3 p-3 rounded-xl bg-gradient-to-r from-stone-900 to-stone-800 text-stone-100 flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-lg bg-stone-700/80 flex items-center justify-center text-amber-400 shrink-0">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <div className="font-semibold text-xs text-white flex items-center gap-1.5">
                  <span>{junkCount} publicité{junkCount > 1 ? 's' : ''} ou newsletter{junkCount > 1 ? 's' : ''} détectée{junkCount > 1 ? 's' : ''}</span>
                </div>
                <div className="text-[11px] text-stone-300">
                  Épargnez-vous le tri manuel : l'assistant peut les archiver ou les supprimer d'un coup.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onBulkCleanJunk}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold px-3 py-1.5 text-xs transition-colors shadow-2xs shrink-0 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Tout nettoyer en 1 clic ({junkCount})</span>
            </button>
          </div>
        )}

        {/* Status / Active Count Bar */}
        <div className="flex items-center justify-between px-4 py-2 bg-stone-50/30 border-b border-stone-100 text-[11px] text-stone-500">
          <div className="flex items-center gap-2">
            <span>
              {emails.length === allActiveCount
                ? `${allActiveCount} message${allActiveCount > 1 ? 's' : ''}`
                : `${emails.length} sur ${allActiveCount} message${allActiveCount > 1 ? 's' : ''}`}
            </span>
            {searchQuery && (
              <button
                onClick={onClearSearch}
                className="text-stone-400 hover:text-stone-700 underline"
              >
                Effacer la recherche
              </button>
            )}
          </div>
          <div className="hidden lg:flex items-center gap-2 text-stone-400">
            <span>Naviguer avec <kbd className="font-mono text-stone-500 bg-white border border-stone-200 px-1 py-0.2 rounded">↑</kbd><kbd className="font-mono text-stone-500 bg-white border border-stone-200 px-1 py-0.2 rounded">↓</kbd></span>
            <span>•</span>
            <span><kbd className="font-mono text-stone-500 bg-white border border-stone-200 px-1 py-0.2 rounded">e</kbd> archiver</span>
            <span>•</span>
            <span><kbd className="font-mono text-stone-500 bg-white border border-stone-200 px-1 py-0.2 rounded">d</kbd> supprimer</span>
            <span>•</span>
            <span><kbd className="font-mono text-stone-500 bg-white border border-stone-200 px-1 py-0.2 rounded">r</kbd> répondre</span>
          </div>
        </div>

        {/* Email Rows or Empty State */}
        {emails.length === 0 ? (
          <div className="py-16 px-4 text-center max-w-md mx-auto">
            {!isAuthenticated ? (
              <>
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-stone-900 text-stone-100 mb-3 shadow-2xs">
                  <Inbox className="h-5 w-5" />
                </div>
                <h4 className="text-base font-bold text-stone-900">
                  Connectez votre boîte Gmail
                </h4>
                <p className="mt-1 text-xs text-stone-500 max-w-sm mx-auto mb-4 leading-relaxed">
                  Synchronisez vos vrais emails en direct pour laisser l'assistant nettoyer les pubs, isoler les urgences et rédiger vos réponses.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                  <GoogleSignInButton
                    user={null}
                    isLoading={isAuthLoading}
                    onSignIn={onSignIn}
                    onSignOut={() => {}}
                  />
                  {typeof window !== 'undefined' && window.self !== window.top && (
                    <a
                      href={window.location.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors shadow-2xs"
                      title="Ouvrir dans un nouvel onglet pour débloquer les popups et cookies"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-stone-500" />
                      <span>Ouvrir dans un onglet</span>
                    </a>
                  )}
                </div>
              </>
            ) : searchQuery ? (
              <>
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 text-stone-500 mb-3">
                  <Search className="h-4 w-4" />
                </div>
                <h4 className="text-sm font-semibold text-stone-900">
                  Aucun email correspondant
                </h4>
                <p className="mt-1 text-xs text-stone-500 max-w-sm mx-auto">
                  Aucun message ne correspond à "{searchQuery}".
                </p>
                <div className="mt-3">
                  <button
                    type="button"
                    onClick={onClearSearch}
                    className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50"
                  >
                    Effacer la recherche
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-800 mb-3">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <h4 className="text-sm font-semibold text-stone-900">
                  Boîte de réception vide
                </h4>
                <p className="mt-1 text-xs text-stone-500 max-w-xs mx-auto leading-relaxed">
                  Aucun message en attente dans votre boîte de réception active.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="divide-y divide-stone-100 overflow-y-auto" role="list" aria-label="Inbox email list">
            {emails.map((email, index) => {
              const isSelected = index === selectedIndex;
              const senderInitial = (email.senderName || email.senderEmail || '?')[0].toUpperCase();
              const previewText = getPreviewText(email);

              return (
                <div
                  key={email.id}
                  onClick={() => {
                    onSelectIndex(index);
                    onOpenDetail(email);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectIndex(index);
                      onOpenDetail(email);
                    }
                  }}
                  tabIndex={0}
                  role="listitem"
                  aria-selected={isSelected}
                  className={`group relative flex items-start md:items-center justify-between gap-2.5 sm:gap-3 px-3 sm:px-4 py-2.5 sm:py-3 text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-stone-100/90 border-l-4 border-stone-900 pl-2 sm:pl-3'
                      : 'border-l-4 border-transparent hover:bg-stone-50/80'
                  }`}
                >
                  {/* Left: Status dot, Avatar, Sender, Subject, Preview */}
                  <div className="flex items-start md:items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    {/* Unread indicator */}
                    <span
                      className={`mt-2 md:mt-0 h-2 w-2 rounded-full shrink-0 transition-transform ${
                        !email.isRead ? 'bg-amber-600 scale-100' : 'bg-transparent scale-0'
                      }`}
                      title={!email.isRead ? 'Unread message' : 'Read'}
                    />

                    {/* Sender Avatar */}
                    <div
                      className={`mt-0.5 md:mt-0 flex h-7 w-7 shrink-0 items-center justify-center rounded-md font-semibold text-[11px] ${getAvatarBg(
                        email.senderName || email.senderEmail
                      )}`}
                    >
                      {senderInitial}
                    </div>

                    {/* Sender, Subject, and Content Preview */}
                    <div className="min-w-0 flex-1 grid grid-cols-1 md:grid-cols-12 gap-0.5 md:gap-3 items-start md:items-center">
                      <div className="md:col-span-3 truncate font-semibold text-stone-900 flex items-center gap-1.5">
                        <span className="truncate">{email.senderName || email.senderEmail}</span>
                        {email.isStarred && (
                          <Star className="h-3 w-3 fill-amber-400 text-amber-500 shrink-0" />
                        )}
                      </div>

                      <div className="md:col-span-9 min-w-0 flex flex-col">
                        <div className="truncate text-stone-800">
                          <span
                            className={`${
                              !email.isRead ? 'font-semibold text-stone-950' : 'font-medium text-stone-800'
                            }`}
                          >
                            {email.subject || '(Sans objet)'}
                          </span>
                        </div>
                        {previewText && (
                          <p className="truncate text-[11px] text-stone-500 mt-0.5 leading-snug">
                            {previewText}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: Badges, Date, and Hover Quick Actions */}
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 pt-0.5 md:pt-0">
                    {/* Priority / Category badge */}
                    {email.priority === 'urgent' && (
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-800 shrink-0">
                        Urgent
                      </span>
                    )}
                    {email.category === 'needs_reply' && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 shrink-0">
                        À répondre
                      </span>
                    )}
                    {email.category === 'newsletter' && (
                      <span className="hidden sm:inline-block rounded bg-stone-100 px-1.5 py-0.5 text-[9px] font-medium text-stone-600 shrink-0">
                        Pub / Promo
                      </span>
                    )}
                    {email.category === 'spam' && (
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[9px] font-bold text-rose-800 shrink-0">
                        Spam
                      </span>
                    )}

                    {/* Date */}
                    <span className="text-[11px] text-stone-400 w-12 sm:w-14 text-right whitespace-nowrap">
                      {new Date(email.date).toLocaleDateString(['fr-FR', 'en-US'], {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>

                    {/* Quick Action buttons (hover on desktop) */}
                    <div className="hidden md:group-hover:flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onReplyDesk(email.id);
                        }}
                        className="flex items-center gap-1 rounded border border-stone-200 bg-white px-2 py-0.5 text-[10px] font-medium text-stone-700 hover:bg-stone-100 shadow-2xs"
                        title="Répondre avec l'assistant (r)"
                      >
                        <Reply className="h-3 w-3 text-stone-600" />
                        <span>Répondre</span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onArchive(email.id);
                        }}
                        className="rounded border border-stone-200 bg-white p-1 text-stone-500 hover:bg-stone-100 shadow-2xs"
                        title="Archiver le message (e)"
                      >
                        <Archive className="h-3 w-3" />
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onTrash(email.id);
                        }}
                        className="rounded border border-stone-200 bg-white p-1 text-stone-500 hover:bg-rose-50 hover:text-rose-700 shadow-2xs"
                        title="Supprimer le message (d)"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }
);

InboxListView.displayName = 'InboxListView';
