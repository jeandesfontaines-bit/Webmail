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
  FileText,
  FileEdit,
  Send,
  Trash2,
  Settings,
  Zap,
  X,
  Keyboard,
  Building,
  CreditCard,
  Apple,
  Folder,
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
    <div className="flex flex-col h-full justify-between select-none">
      {/* Top Section */}
      <div className="space-y-6 overflow-y-auto pr-1">
        {/* Top Header & Buttons */}
        <div className="space-y-2">
          {/* Trier maintenant button (height 36px, coins 8px, #171717) */}
          <button
            type="button"
            onClick={() => {
              onRunAiSort();
              onCloseMobile?.();
            }}
            disabled={isAiSorting}
            className="w-full h-[36px] flex items-center justify-center gap-2 rounded-[8px] bg-[#171717] hover:bg-black text-white text-xs font-semibold shadow-2xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Zap className={`h-3.5 w-3.5 text-stone-300 ${isAiSorting ? 'animate-spin' : ''}`} />
            <span>{isAiSorting ? `Tri... (${aiSortProgress}%)` : 'Trier maintenant'}</span>
          </button>

          {/* Secondary "Nouveau message" button */}
          <button
            type="button"
            onClick={() => {
              handleSelectTab('replydesk');
            }}
            className="w-full h-[32px] flex items-center justify-center gap-1.5 rounded-[8px] border border-[#E5E5E0] bg-white hover:bg-[#F4F4F2] text-stone-700 text-xs font-medium transition-colors"
          >
            <FileEdit className="h-3.5 w-3.5 text-[#737373]" />
            <span>Nouveau message</span>
          </button>
        </div>

        {/* Navigation & Folders (aérée, py-1.5, compteurs alignés à droite en chiffres tabulaires gris #737373 sans pilules colorées) */}
        <div className="space-y-5">
          {/* Espaces & Dossiers */}
          <div>
            <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-[#737373]">
              Boîte de réception
            </div>
            <nav className="space-y-0.5">
              <button
                onClick={() => handleSelectTab('inbox', 'urgent')}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  activeTab === 'inbox' && categoryFilter === 'urgent'
                    ? 'bg-[#171717] text-white font-semibold'
                    : 'text-stone-700 hover:bg-[#F4F4F2] hover:text-[#171717]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#171717] shrink-0" />
                  <span>Prioritaires</span>
                </div>
                <span className="font-mono text-[11px] text-[#737373]">
                  {urgentCount > 0 ? urgentCount : ''}
                </span>
              </button>

              <button
                onClick={() => handleSelectTab('inbox', 'all')}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  activeTab === 'inbox' && categoryFilter === 'all'
                    ? 'bg-[#171717] text-white font-semibold'
                    : 'text-stone-700 hover:bg-[#F4F4F2] hover:text-[#171717]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Inbox className="h-3.5 w-3.5 text-[#737373]" />
                  <span>Tous les messages</span>
                </div>
                <span className="font-mono text-[11px] text-[#737373]">
                  {totalActiveCount}
                </span>
              </button>

              <button
                onClick={() => handleSelectTab('digest')}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  activeTab === 'digest'
                    ? 'bg-[#171717] text-white font-semibold'
                    : 'text-stone-700 hover:bg-[#F4F4F2] hover:text-[#171717]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 text-[#737373]" />
                  <span>Briefing du matin</span>
                </div>
                <span className="font-mono text-[11px] text-[#737373]">+{minutesSaved}m</span>
              </button>

              <button
                onClick={() => handleSelectTab('replydesk')}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  activeTab === 'replydesk'
                    ? 'bg-[#171717] text-white font-semibold'
                    : 'text-stone-700 hover:bg-[#F4F4F2] hover:text-[#171717]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Reply className="h-3.5 w-3.5 text-[#737373]" />
                  <span>Réponses Express</span>
                </div>
                <span className="font-mono text-[11px] text-[#737373]">{draftCount || ''}</span>
              </button>
            </nav>
          </div>

          {/* Dossiers automatiques (titres texte nets, icônes Lucide minimalistes 16px en contour fin #737373, chiffres tabulaires) */}
          <div>
            <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-[#737373]">
              Catégories
            </div>
            <nav className="space-y-0.5">
              <button
                onClick={() => handleSelectTab('inbox', 'assura')}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  activeTab === 'inbox' && categoryFilter === 'assura'
                    ? 'bg-[#171717] text-white font-semibold'
                    : 'text-stone-700 hover:bg-[#F4F4F2] hover:text-[#171717]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Building className="h-4 w-4 text-[#737373]" strokeWidth={1.5} />
                  <span>Assura</span>
                </div>
                <span className="font-mono text-[11px] text-[#737373]">{assuraCount || ''}</span>
              </button>

              <button
                onClick={() => handleSelectTab('inbox', 'yuh')}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  activeTab === 'inbox' && categoryFilter === 'yuh'
                    ? 'bg-[#171717] text-white font-semibold'
                    : 'text-stone-700 hover:bg-[#F4F4F2] hover:text-[#171717]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-[#737373]" strokeWidth={1.5} />
                  <span>Yuh</span>
                </div>
                <span className="font-mono text-[11px] text-[#737373]">{yuhCount || ''}</span>
              </button>

              <button
                onClick={() => handleSelectTab('inbox', 'icloud')}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  activeTab === 'inbox' && categoryFilter === 'icloud'
                    ? 'bg-[#171717] text-white font-semibold'
                    : 'text-stone-700 hover:bg-[#F4F4F2] hover:text-[#171717]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Apple className="h-4 w-4 text-[#737373]" strokeWidth={1.5} />
                  <span>iCloud</span>
                </div>
                <span className="font-mono text-[11px] text-[#737373]">{icloudCount || ''}</span>
              </button>

              <button
                onClick={() => handleSelectTab('inbox', 'info')}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  activeTab === 'inbox' && categoryFilter === 'info'
                    ? 'bg-[#171717] text-white font-semibold'
                    : 'text-stone-700 hover:bg-[#F4F4F2] hover:text-[#171717]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[#737373]" strokeWidth={1.5} />
                  <span>Info & Reçus</span>
                </div>
                <span className="font-mono text-[11px] text-[#737373]">{infoCount || ''}</span>
              </button>

              <button
                onClick={() => handleSelectTab('cleanup')}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  activeTab === 'cleanup'
                    ? 'bg-[#171717] text-white font-semibold'
                    : 'text-stone-700 hover:bg-[#F4F4F2] hover:text-[#171717]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-[#737373]" strokeWidth={1.5} />
                  <span>Pubs & Spams</span>
                </div>
                <span className="font-mono text-[11px] text-[#737373]">{spamCount + newsletterCount || ''}</span>
              </button>
            </nav>
          </div>

          {/* Gestion */}
          <div>
            <div className="px-2 pb-2 text-[10px] font-semibold uppercase tracking-wider text-[#737373]">
              Archives
            </div>
            <nav className="space-y-0.5">
              <button
                onClick={() => handleSelectTab('inbox', 'trash')}
                className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-xs transition-colors ${
                  activeTab === 'inbox' && categoryFilter === 'trash'
                    ? 'bg-[#171717] text-white font-semibold'
                    : 'text-stone-700 hover:bg-[#F4F4F2] hover:text-[#171717]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Trash2 className="h-4 w-4 text-[#737373]" strokeWidth={1.5} />
                  <span>Corbeille</span>
                </div>
              </button>
            </nav>
          </div>
        </div>
      </div>

      {/* Bottom Footer: Règles & Réglages + Statut Live */}
      <div className="pt-4 border-t border-[#EBEBEB] space-y-3">
        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile?.();
          }}
          className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-stone-700 hover:bg-[#F4F4F2] hover:text-[#171717] transition-colors text-xs font-medium"
        >
          <div className="flex items-center gap-2">
            <Settings className="h-4 w-4 text-[#737373]" strokeWidth={1.5} />
            <span>Règles & Réglages</span>
          </div>
        </button>

        <div className="flex items-center justify-between px-2 py-1 text-[11px] text-[#737373]">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[#10B981]" />
            <span>Live Gmail</span>
          </div>
          <span className="font-mono text-[10px]">v2.4</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar (220px, #F8F8F7 background, 1px solid #EBEBEB border) */}
      <aside className="w-[220px] shrink-0 border-r border-[#EBEBEB] bg-[#F8F8F7] flex-col justify-between py-4 px-3 text-xs hidden md:flex">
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
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-[#F8F8F7] border-r border-[#EBEBEB] shadow-2xl flex flex-col justify-between py-4 px-3 text-xs">
            <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b border-[#EBEBEB]">
              <span className="text-sm font-bold tracking-tight text-[#171717]">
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
