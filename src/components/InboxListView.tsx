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
  Inbox,
  Search,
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
  onSelectEmail: (email: EmailMessage) => void;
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
      onSelectEmail,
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

    return (
      <div className="w-full md:w-[380px] shrink-0 flex flex-col h-full bg-white border-r border-[#EBEBEB] overflow-hidden">
        {/* Top Control Bar: Search and Sort */}
        <div className="flex items-center justify-between gap-2 p-3 border-b border-[#EBEBEB] bg-[#FFFFFF]">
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

        {/* Fine 36px banner instead of massive banner when junk detected */}
        {junkCount > 0 && onBulkCleanJunk && !searchQuery && (
          <div className="h-[36px] px-3 bg-[#F4F4F2] border-b border-[#E5E5E0] flex items-center justify-between text-xs shrink-0">
            <span className="text-stone-700 font-medium truncate">
              {junkCount} publicité{junkCount > 1 ? 's' : ''} détectée{junkCount > 1 ? 's' : ''}
            </span>
            <button
              type="button"
              onClick={onBulkCleanJunk}
              className="text-[#171717] font-semibold hover:underline shrink-0 cursor-pointer"
            >
              Nettoyer ({junkCount})
            </button>
          </div>
        )}

        {/* Email Rows or Empty State */}
        {emails.length === 0 ? (
          <div className="py-16 px-4 text-center max-w-sm mx-auto my-auto">
            {!isAuthenticated ? (
              <>
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-[#171717] text-white mb-3">
                  <Inbox className="h-4 w-4" />
                </div>
                <h4 className="text-sm font-semibold text-[#171717]">
                  Connectez votre boîte Gmail
                </h4>
                <p className="mt-1 text-xs text-stone-500 mb-4 leading-relaxed">
                  Synchronisez vos e-mails en direct pour laisser l'assistant nettoyer et trier votre boîte.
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
            ) : searchQuery ? (
              <>
                <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-stone-100 text-stone-500 mb-2">
                  <Search className="h-4 w-4" />
                </div>
                <h4 className="text-xs font-semibold text-[#171717]">Aucun résultat</h4>
                <p className="mt-1 text-[11px] text-stone-500">Aucun message pour "{searchQuery}".</p>
              </>
            ) : (
              <>
                <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700 mb-2">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <h4 className="text-xs font-semibold text-[#171717]">Boîte vide</h4>
                <p className="mt-1 text-[11px] text-stone-500">Aucun message dans ce dossier.</p>
              </>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#EBEBEB] overflow-y-auto flex-1" role="list" aria-label="Liste des e-mails">
            {emails.map((email, index) => {
              const isSelected = index === selectedIndex;
              const previewText = getPreviewText(email);
              const needsAction = email.priority === 'urgent' || email.category === 'urgent_action' || email.category === 'needs_reply';

              return (
                <div
                  key={email.id}
                  onClick={() => {
                    onSelectIndex(index);
                    onSelectEmail(email);
                  }}
                  tabIndex={0}
                  role="listitem"
                  aria-selected={isSelected}
                  className={`group relative flex flex-col justify-center px-4 py-3.5 text-xs transition-colors cursor-pointer min-h-[76px] ${
                    isSelected
                      ? 'bg-[#F8F8F7]'
                      : 'bg-white hover:bg-[#FAFAFA]'
                  }`}
                >
                  {/* Ligne 1: Nom de l'expéditeur en gras #171717 (avec un simple point de 6px #171717 à gauche si non lu) + date alignée à droite en #9CA3AF */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-1.5 w-1.5 rounded-full bg-[#171717] shrink-0 transition-opacity ${
                          !email.isRead ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                      <span className={`truncate text-xs ${!email.isRead ? 'font-semibold text-[#171717]' : 'font-medium text-stone-800'}`}>
                        {email.senderName || email.senderEmail}
                      </span>
                    </div>
                    <span className="text-[12px] text-[#9CA3AF] font-mono shrink-0">
                      {new Date(email.date).toLocaleDateString(['fr-FR', 'en-US'], {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>

                  {/* Ligne 2: Objet de l'e-mail sur une ligne tronquée (#1F2937) */}
                  <div className="mt-1 truncate text-[#1F2937] font-medium text-xs">
                    {email.subject || '(Sans objet)'}
                  </div>

                  {/* Ligne 3: Extrait sur une ligne (#6B7280, 13px) + tag texte Action requise sans fond fluo si action requise */}
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="truncate text-[13px] text-[#6B7280] leading-snug">
                      {previewText}
                    </p>
                    {needsAction && (
                      <span className="text-[11px] font-medium text-[#171717] shrink-0">
                        Action requise
                      </span>
                    )}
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
