/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { User } from 'firebase/auth';
import { GoogleSignInButton } from './GoogleSignInButton';
import {
  RefreshCw,
  History,
  Keyboard,
  ExternalLink,
  Menu,
} from 'lucide-react';

interface HeaderProps {
  user: User | null;
  isAuthLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefresh: () => void;
  isRefreshing: boolean;
  onOpenActivityLog: () => void;
  actionCount: number;
  onOpenShortcuts: () => void;
  activeTab: 'inbox' | 'digest' | 'cleanup' | 'replydesk' | 'drafts' | 'sent' | 'trash';
  onTabChange: (tab: 'inbox' | 'digest' | 'cleanup' | 'replydesk' | 'drafts' | 'sent' | 'trash') => void;
  onOpenMobileMenu: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  user,
  isAuthLoading,
  onSignIn,
  onSignOut,
  onRefresh,
  isRefreshing,
  onOpenActivityLog,
  actionCount,
  onOpenShortcuts,
  activeTab,
  onTabChange,
  onOpenMobileMenu,
}) => {
  const isInboxActive =
    activeTab === 'inbox' ||
    activeTab === 'drafts' ||
    activeTab === 'sent' ||
    activeTab === 'trash';

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
      {/* Top Bar */}
      <div className="h-12 px-3 sm:px-6 flex items-center justify-between gap-2">
        {/* Left: Mobile Menu Button + Brand */}
        <div className="flex items-center gap-2 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="md:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 hover:bg-stone-50 transition-colors shrink-0"
            title="Ouvrir le menu et les dossiers"
            aria-label="Ouvrir le menu"
          >
            <Menu className="h-4 w-4" />
          </button>

          <span className="text-sm font-bold tracking-tight text-stone-900 whitespace-nowrap shrink-0">
            Sift Mail
          </span>
        </div>

        {/* Right Action Bar */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            onClick={onOpenShortcuts}
            className="hidden sm:inline-flex h-7 items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50/80 px-2 text-xs font-medium text-stone-600 hover:bg-stone-100 transition-colors"
            title="Keyboard shortcuts (?)"
            aria-label="Open keyboard shortcuts"
          >
            <Keyboard className="h-3 w-3 text-stone-500" />
            <kbd className="font-mono text-[10px] text-stone-400">?</kbd>
          </button>

          <button
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-50 hover:text-stone-900 disabled:opacity-50 transition-colors shrink-0"
            title="Refresh messages"
            aria-label="Refresh inbox messages"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-stone-900' : ''}`}
            />
          </button>

          <button
            onClick={onOpenActivityLog}
            className="relative inline-flex h-7 sm:h-8 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 text-xs font-medium text-stone-700 hover:bg-stone-50 transition-colors shrink-0"
            title="View assistant activity log"
            aria-label="View assistant activity log"
          >
            <History className="h-3.5 w-3.5 text-stone-500" />
            <span className="hidden sm:inline text-[11px]">Log</span>
            {actionCount > 0 && (
              <span className="flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-stone-900 px-1 text-[9px] font-bold text-white">
                {actionCount}
              </span>
            )}
          </button>

          {typeof window !== 'undefined' && window.self !== window.top && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex h-7 sm:h-8 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 text-[11px] font-medium text-stone-600 hover:bg-stone-50 hover:text-stone-900 transition-colors shrink-0"
              title="Open in separate tab (recommended if browser blocks sign-in in iframe)"
              aria-label="Open in new browser tab"
            >
              <ExternalLink className="h-3 w-3 text-stone-400" />
              <span className="hidden md:inline">Open in Tab</span>
            </a>
          )}

          <div className="hidden sm:block h-4 w-px bg-stone-200" />

          <GoogleSignInButton
            user={user}
            isLoading={isAuthLoading}
            onSignIn={onSignIn}
            onSignOut={onSignOut}
            compact
          />
        </div>
      </div>

      {/* Mobile Tab Switcher Strip (clean second row on < md) */}
      <nav
        aria-label="Navigation principale mobile"
        className="flex md:hidden items-center gap-1 px-3 py-1.5 border-t border-stone-100 bg-stone-50/70"
      >
        <button
          type="button"
          onClick={() => onTabChange('inbox')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium whitespace-nowrap text-center transition-colors ${
            isInboxActive
              ? 'bg-stone-900 text-white shadow-2xs font-semibold'
              : 'text-stone-600 hover:bg-stone-200/60'
          }`}
        >
          Boîte
        </button>
        <button
          type="button"
          onClick={() => onTabChange('digest')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium whitespace-nowrap text-center transition-colors ${
            activeTab === 'digest'
              ? 'bg-stone-900 text-white shadow-2xs font-semibold'
              : 'text-stone-600 hover:bg-stone-200/60'
          }`}
        >
          Briefing
        </button>
        <button
          type="button"
          onClick={() => onTabChange('replydesk')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium whitespace-nowrap text-center transition-colors ${
            activeTab === 'replydesk'
              ? 'bg-stone-900 text-white shadow-2xs font-semibold'
              : 'text-stone-600 hover:bg-stone-200/60'
          }`}
        >
          Réponses
        </button>
        <button
          type="button"
          onClick={() => onTabChange('cleanup')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium whitespace-nowrap text-center transition-colors ${
            activeTab === 'cleanup'
              ? 'bg-stone-900 text-white shadow-2xs font-semibold'
              : 'text-stone-600 hover:bg-stone-200/60'
          }`}
        >
          Nettoyage
        </button>
      </nav>
    </header>
  );
};
