/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { User } from 'firebase/auth';
import { GoogleSignInButton } from './GoogleSignInButton';
import { PWAInstallButton } from './PWAInstallButton';
import { SidebarTab } from './Sidebar';
import {
  RefreshCw,
  History,
  Keyboard,
  ExternalLink,
  Menu,
  PenSquare,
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
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  onOpenMobileMenu: () => void;
  onComposeNew: () => void;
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
  onComposeNew,
}) => {
  const isInboxActive =
    activeTab === 'inbox' ||
    activeTab === 'drafts' ||
    activeTab === 'sent' ||
    activeTab === 'trash';

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white/95 backdrop-blur-md">
      {/* Top Bar */}
      <div className="h-14 px-3 sm:px-5 flex items-center justify-between gap-2 sm:gap-4">
        {/* Left: Mobile Menu Button + Clean Brand Wordmark */}
        <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-700 hover:bg-neutral-100 transition-colors shrink-0"
            title="Ouvrir le menu et les dossiers"
            aria-label="Ouvrir le menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <span className="text-[17px] font-bold tracking-[-0.02em] text-neutral-900 whitespace-nowrap shrink-0">
            Sift Mail
          </span>
        </div>

        {/* Right Action Bar: Mobile Compose + PWA Install + Ghost utility icon controls + Account */}
        <div className="flex items-center gap-0.5 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onComposeNew}
            className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors shrink-0"
            title="Nouveau message"
            aria-label="Écrire un nouveau message"
          >
            <PenSquare className="h-4 w-4" />
          </button>

          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenShortcuts}
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
            title="Raccourcis clavier (?)"
            aria-label="Ouvrir les raccourcis clavier"
          >
            <Keyboard className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-50 transition-colors shrink-0"
            title="Actualiser les messages"
            aria-label="Actualiser les messages"
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`}
            />
          </button>

          <button
            type="button"
            onClick={onOpenActivityLog}
            className="relative inline-flex h-9 items-center gap-1.5 rounded-lg px-2 sm:px-2.5 text-[13px] font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 transition-colors shrink-0"
            title="Historique des actions"
            aria-label="Historique des actions"
          >
            <History className="h-4 w-4 text-neutral-500" />
            <span className="hidden sm:inline">Journal</span>
            {actionCount > 0 && (
              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold tabular-nums text-white">
                {actionCount}
              </span>
            )}
          </button>

          {typeof window !== 'undefined' && window.self !== window.top && (
            <a
              href={window.location.href}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors shrink-0"
              title="Ouvrir dans un nouvel onglet"
              aria-label="Ouvrir dans un nouvel onglet"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
          )}

          <div className="hidden sm:block h-5 w-px bg-neutral-200 mx-1" />

          <GoogleSignInButton
            user={user}
            isLoading={isAuthLoading}
            onSignIn={onSignIn}
            onSignOut={onSignOut}
            compact
          />
        </div>
      </div>

      {/* Mobile Tab Switcher Strip */}
      <nav
        aria-label="Navigation principale mobile"
        className="flex md:hidden items-center gap-1 px-3 py-1.5 border-t border-neutral-200 bg-neutral-50"
      >
        <button
          type="button"
          onClick={() => onTabChange('inbox')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium whitespace-nowrap text-center transition-colors ${
            isInboxActive
              ? 'bg-blue-600 text-white font-semibold'
              : 'text-neutral-600 hover:bg-neutral-200/70'
          }`}
        >
          Boîte
        </button>
        <button
          type="button"
          onClick={() => onTabChange('digest')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium whitespace-nowrap text-center transition-colors ${
            activeTab === 'digest'
              ? 'bg-blue-600 text-white font-semibold'
              : 'text-neutral-600 hover:bg-neutral-200/70'
          }`}
        >
          Briefing
        </button>
        <button
          type="button"
          onClick={() => onTabChange('replydesk')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium whitespace-nowrap text-center transition-colors ${
            activeTab === 'replydesk'
              ? 'bg-blue-600 text-white font-semibold'
              : 'text-neutral-600 hover:bg-neutral-200/70'
          }`}
        >
          Réponses
        </button>
        <button
          type="button"
          onClick={() => onTabChange('cleanup')}
          className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-medium whitespace-nowrap text-center transition-colors ${
            activeTab === 'cleanup'
              ? 'bg-blue-600 text-white font-semibold'
              : 'text-neutral-600 hover:bg-neutral-200/70'
          }`}
        >
          Nettoyage
        </button>
      </nav>
    </header>
  );
};
