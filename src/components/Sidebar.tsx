/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {
  Inbox,
  Sparkles,
  ShieldAlert,
  Reply,
  AlertCircle,
  Mail,
  Newspaper,
  Keyboard,
  Hospital,
  CreditCard,
  Apple,
  FileText,
  FileEdit,
  Send,
  Trash2,
  Settings,
  Zap,
  X,
} from 'lucide-react';
import { AssistantMode } from '../types';

interface SidebarProps {
  activeTab: 'inbox' | 'digest' | 'cleanup' | 'replydesk' | 'drafts' | 'sent' | 'trash';
  onTabChange: (tab: 'inbox' | 'digest' | 'cleanup' | 'replydesk' | 'drafts' | 'sent' | 'trash') => void;
  categoryFilter: string;
  onCategoryFilterChange: (category: string) => void;
  unreadCount: number;
  draftCount: number;
  urgentCount: number;
  totalActiveCount: number;
  spamCount: number;
  newsletterCount: number;
  assuraCount: number;
  yuhCount: number;
  icloudCount: number;
  infoCount: number;
  mode: AssistantMode;
  onToggleMode: (newMode: AssistantMode) => void;
  minutesSaved?: number;
  onOpenShortcuts: () => void;
  onRunAiSort: () => void;
  onOpenSettings: () => void;
  isAiSorting: boolean;
  aiSortProgress: number;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  categoryFilter,
  onCategoryFilterChange,
  unreadCount,
  draftCount,
  urgentCount,
  totalActiveCount,
  spamCount,
  newsletterCount,
  assuraCount,
  yuhCount,
  icloudCount,
  infoCount,
  mode,
  onToggleMode,
  minutesSaved = 9,
  onOpenShortcuts,
  onRunAiSort,
  onOpenSettings,
  isAiSorting,
  aiSortProgress,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const handleSelectTab = (tab: 'inbox' | 'digest' | 'cleanup' | 'replydesk' | 'drafts' | 'sent' | 'trash', category?: string) => {
    onTabChange(tab);
    if (category !== undefined) {
      onCategoryFilterChange(category);
    }
    onCloseMobile?.();
  };

  const sidebarContent = (
    <>
      {/* Top Section: Primary Views & Folders */}
      <div className="space-y-4 overflow-y-auto pr-1">
        {/* AI Sort Trigger Button */}
        <div className="rounded-xl border border-stone-200 bg-stone-50 p-2.5">
          <button
            type="button"
            onClick={() => {
              onRunAiSort();
              onCloseMobile?.();
            }}
            disabled={isAiSorting}
            className="w-full flex items-center justify-center gap-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-stone-100 py-2 px-3 font-semibold shadow-2xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Zap className={`h-4 w-4 text-amber-400 ${isAiSorting ? 'animate-spin' : ''}`} />
            <span>{isAiSorting ? `Tri en cours... (${aiSortProgress}%)` : 'Lancer le tri IA'}</span>
          </button>
          {isAiSorting && (
            <div className="mt-2 h-1.5 w-full bg-stone-200 rounded-full overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-300"
                style={{ width: `${aiSortProgress}%` }}
              />
            </div>
          )}
        </div>

        {/* Workspaces */}
        <div>
          <div className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400 flex items-center justify-between">
            <span>Espaces & Dossiers</span>
            <button
              onClick={() => {
                onOpenSettings();
                onCloseMobile?.();
              }}
              className="text-stone-400 hover:text-stone-800 transition-colors"
              title="Réglages et Règles IA"
            >
              <Settings className="h-3.5 w-3.5" />
            </button>
          </div>
          <nav className="space-y-0.5">
            {/* Prioritaires (Action Requise) */}
            <button
              onClick={() => handleSelectTab('inbox', 'urgent')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'inbox' && categoryFilter === 'urgent'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-rose-600 animate-pulse" />
                <span>Prioritaires</span>
              </div>
              {urgentCount > 0 && (
                <span className="rounded-md bg-rose-100 px-1.5 py-0.2 text-[10px] font-bold text-rose-800">
                  {urgentCount}
                </span>
              )}
            </button>

            {/* Boîte de réception globale */}
            <button
              onClick={() => handleSelectTab('inbox', 'all')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'inbox' && categoryFilter === 'all'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <Inbox className="h-3.5 w-3.5" />
                <span>Boîte globale</span>
              </div>
              {totalActiveCount > 0 && (
                <span
                  className={`rounded-md px-1.5 py-0.2 text-[10px] font-semibold ${
                    activeTab === 'inbox' && categoryFilter === 'all'
                      ? 'bg-stone-800 text-stone-200'
                      : 'bg-stone-100 text-stone-600'
                  }`}
                >
                  {totalActiveCount}
                </span>
              )}
            </button>

            {/* Morning Digest */}
            <button
              onClick={() => handleSelectTab('digest')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'digest'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-amber-500" />
                <span>Briefing du matin</span>
              </div>
              {minutesSaved > 0 && (
                <span className="rounded-md bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-800">
                  +{minutesSaved}m
                </span>
              )}
            </button>

            {/* Reply Desk */}
            <button
              onClick={() => handleSelectTab('replydesk')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'replydesk'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <Reply className="h-3.5 w-3.5" />
                <span>Réponses Express</span>
              </div>
              {draftCount > 0 && (
                <span className="rounded-md bg-amber-100 px-1.5 py-0.2 text-[10px] font-bold text-amber-800">
                  {draftCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Automated Folders */}
        <div>
          <div className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Dossiers automatiques
          </div>
          <nav className="space-y-0.5">
            <button
              onClick={() => handleSelectTab('inbox', 'assura')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'inbox' && categoryFilter === 'assura'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <Hospital className="h-3.5 w-3.5 text-emerald-600" />
                <span>🏥 Assura</span>
              </div>
              {assuraCount > 0 && (
                <span className="rounded-md bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-800">
                  {assuraCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleSelectTab('inbox', 'yuh')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'inbox' && categoryFilter === 'yuh'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <CreditCard className="h-3.5 w-3.5 text-indigo-600" />
                <span>💳 Yuh</span>
              </div>
              {yuhCount > 0 && (
                <span className="rounded-md bg-indigo-100 px-1.5 py-0.2 text-[10px] font-bold text-indigo-800">
                  {yuhCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleSelectTab('inbox', 'icloud')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'inbox' && categoryFilter === 'icloud'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <Apple className="h-3.5 w-3.5 text-stone-800" />
                <span>🍎 iCloud</span>
              </div>
              {icloudCount > 0 && (
                <span className="rounded-md bg-stone-200 px-1.5 py-0.2 text-[10px] font-bold text-stone-900">
                  {icloudCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleSelectTab('inbox', 'info')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'inbox' && categoryFilter === 'info'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <FileText className="h-3.5 w-3.5 text-blue-600" />
                <span>📄 Info / Lu</span>
              </div>
              {infoCount > 0 && (
                <span className="rounded-md bg-blue-100 px-1.5 py-0.2 text-[10px] font-bold text-blue-800">
                  {infoCount}
                </span>
              )}
            </button>
          </nav>
        </div>

        {/* Cleanup & Subscriptions */}
        <div>
          <div className="px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400">
            Nettoyage & Sécurité
          </div>
          <nav className="space-y-0.5">
            <button
              onClick={() => handleSelectTab('cleanup')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'cleanup'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-700 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-3.5 w-3.5 text-rose-600" />
                <span>Désabonnements & Pubs</span>
              </div>
              {spamCount + newsletterCount > 0 && (
                <span className="rounded-md bg-rose-100 px-1.5 py-0.2 text-[10px] font-bold text-rose-800">
                  {spamCount + newsletterCount}
                </span>
              )}
            </button>

            <button
              onClick={() => handleSelectTab('inbox', 'drafts')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'inbox' && categoryFilter === 'drafts'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <FileEdit className="h-3.5 w-3.5 text-stone-500" />
                <span>Brouillons</span>
              </div>
            </button>

            <button
              onClick={() => handleSelectTab('inbox', 'sent')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'inbox' && categoryFilter === 'sent'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <Send className="h-3.5 w-3.5 text-stone-500" />
                <span>Envoyés</span>
              </div>
            </button>

            <button
              onClick={() => handleSelectTab('inbox', 'trash')}
              className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-medium transition-colors ${
                activeTab === 'inbox' && categoryFilter === 'trash'
                  ? 'bg-stone-900 text-stone-100 shadow-2xs font-semibold'
                  : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
              }`}
            >
              <div className="flex items-center gap-2">
                <Trash2 className="h-3.5 w-3.5 text-stone-500" />
                <span>Corbeille</span>
              </div>
            </button>
          </nav>
        </div>
      </div>

      {/* Bottom Mode & Shortcuts */}
      <div className="pt-3 border-t border-stone-100 space-y-2.5">
        <button
          type="button"
          onClick={() => {
            onOpenShortcuts();
            onCloseMobile?.();
          }}
          className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-stone-600 hover:bg-stone-100 hover:text-stone-900 transition-colors text-xs font-medium"
        >
          <div className="flex items-center gap-2">
            <Keyboard className="h-3.5 w-3.5 text-stone-500" />
            <span>Raccourcis clavier</span>
          </div>
          <kbd className="font-mono text-[10px] text-stone-500 bg-stone-100 border border-stone-200/90 px-1.5 py-0.2 rounded">
            ?
          </kbd>
        </button>

        <div className="rounded-xl border border-stone-200/80 bg-stone-50/80 p-2.5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider">
              Mode Assistant
            </span>
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                mode === 'act' ? 'bg-amber-500 animate-pulse' : 'bg-stone-700'
              }`}
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-white border border-stone-200/90 p-0.5">
            <button
              onClick={() => onToggleMode('suggest')}
              className={`flex-1 rounded-md py-1 text-[11px] font-medium transition-all ${
                mode === 'suggest'
                  ? 'bg-stone-900 text-stone-100 font-semibold shadow-2xs'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              Suggestion
            </button>
            <button
              onClick={() => onToggleMode('act')}
              className={`flex-1 rounded-md py-1 text-[11px] font-medium transition-all ${
                mode === 'act'
                  ? 'bg-amber-600 text-white font-semibold shadow-2xs'
                  : 'text-stone-500 hover:text-stone-900'
              }`}
            >
              Action auto
            </button>
          </div>
          <p className="mt-1.5 text-[10px] text-stone-400 leading-tight">
            {mode === 'act'
              ? 'Nettoie les pubs et spams automatiquement (avec annulation).'
              : 'Requiert votre validation pour chaque action.'}
          </p>
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="w-64 shrink-0 border-r border-stone-200/80 bg-white/90 flex-col justify-between py-4 px-3 text-xs select-none hidden md:flex">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navigation"
        >
          <div
            className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-white border-r border-stone-200 shadow-2xl flex flex-col justify-between py-4 px-3 text-xs select-none">
            <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b border-stone-100">
              <span className="text-sm font-bold tracking-tight text-stone-900">
                Sift Mail
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-500 hover:bg-stone-50 hover:text-stone-900"
                aria-label="Fermer le menu"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 flex flex-col justify-between min-h-0 overflow-y-auto">
              {sidebarContent}
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
