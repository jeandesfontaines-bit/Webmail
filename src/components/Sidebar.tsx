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
  PenSquare,
  Send,
  Trash2,
  Settings,
  Zap,
  X,
  Building2,
  CreditCard,
  Cloud,
  FileEdit,
  AlertCircle,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { AiSortStatus, AssistantMode } from '../types';
import { formatFrenchCount } from '../utils/gmailCounts';

export type SidebarTab =
  | 'inbox'
  | 'digest'
  | 'cleanup'
  | 'replydesk'
  | 'drafts'
  | 'sent'
  | 'trash';

interface SidebarProps {
  activeTab: SidebarTab;
  onTabChange: (tab: SidebarTab) => void;
  categoryFilter: string;
  onCategoryFilterChange: (category: string) => void;
  unreadCount: number;
  replyDeskCount: number;
  draftsFolderCount: number;
  sentCount: number;
  trashCount: number;
  urgentCount: number;
  totalActiveCount: number;
  assuraCount: number | null;
  yuhCount: number | null;
  icloudCount: number | null;
  infoCount: number | null;
  pubsAndSpamsCount: number | null;
  mode: AssistantMode;
  onToggleMode: (newMode: AssistantMode) => void;
  minutesSaved?: number;
  onRunAiSort: () => void;
  onComposeNew: () => void;
  onOpenSettings: () => void;
  aiSortStatus: AiSortStatus;
  onDismissAiSortStatus?: () => void;
  isLiveGmail: boolean;
  isMobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  categoryFilter,
  onCategoryFilterChange,
  unreadCount,
  replyDeskCount,
  draftsFolderCount,
  sentCount,
  trashCount,
  urgentCount,
  totalActiveCount,
  assuraCount,
  yuhCount,
  icloudCount,
  infoCount,
  pubsAndSpamsCount,
  mode,
  onToggleMode,
  minutesSaved = 0,
  onRunAiSort,
  onComposeNew,
  onOpenSettings,
  aiSortStatus,
  onDismissAiSortStatus,
  isLiveGmail,
  isMobileOpen = false,
  onCloseMobile,
}) => {
  const isSorting =
    aiSortStatus.phase === 'rules' || aiSortStatus.phase === 'ai_classifying';

  const handleSelectTab = (tab: SidebarTab, category?: string) => {
    onTabChange(tab);
    if (category !== undefined) {
      onCategoryFilterChange(category);
    } else if (tab !== 'inbox') {
      onCategoryFilterChange('all');
    }
    onCloseMobile?.();
  };

  const navItemClass = (isActive: boolean) =>
    `flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] transition-colors whitespace-nowrap ${
      isActive
        ? 'bg-blue-600/10 text-blue-700 font-semibold'
        : 'text-neutral-700 font-medium hover:bg-neutral-200/60 hover:text-neutral-900'
    }`;

  const renderCategoryCount = (count: number | null) => {
    if (count === null) {
      return (
        <span
          className="text-xs tabular-nums text-neutral-400 shrink-0"
          title="Lancez « Trier par IA » pour compter cette catégorie"
        >
          –
        </span>
      );
    }
    if (count <= 0) return null;
    return (
      <span className="text-xs tabular-nums text-neutral-500 shrink-0">
        {formatFrenchCount(count)}
      </span>
    );
  };

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between select-none bg-neutral-50">
      {/* Top Section */}
      <div className="space-y-4 overflow-y-auto pr-0.5">
        {/* Primary CTA + Secondary AI Sort */}
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => {
              onComposeNew();
              onCloseMobile?.();
            }}
            title="Nouveau message (c)"
            className="w-full h-9 flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-[13px] font-semibold shadow-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 transition-colors whitespace-nowrap"
          >
            <PenSquare className="h-4 w-4 shrink-0" />
            <span>Nouveau message</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onRunAiSort();
              onCloseMobile?.();
            }}
            disabled={isSorting}
            className="w-full h-8.5 flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white hover:bg-neutral-100 text-neutral-800 text-[13px] font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
          >
            {isSorting ? (
              <Loader2 className="h-4 w-4 text-blue-600 animate-spin shrink-0" />
            ) : (
              <Zap className="h-4 w-4 text-blue-600 shrink-0" />
            )}
            <span>{isSorting ? 'Analyse en cours...' : 'Trier par IA'}</span>
          </button>

          {/* Real AI Sort Status (shown only while running or after completion) */}
          {aiSortStatus.phase !== 'idle' && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-lg border border-neutral-200 bg-white px-2.5 py-2 text-xs text-neutral-600 space-y-1"
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 font-medium text-neutral-800 truncate">
                  {isSorting ? (
                    <Loader2 className="h-3.5 w-3.5 text-blue-600 animate-spin shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                  )}
                  <span className="truncate">
                    {isSorting
                      ? aiSortStatus.phase === 'ai_classifying'
                        ? 'Analyse Gemini'
                        : 'Règles locales'
                      : aiSortStatus.source === 'gemini'
                      ? 'Tri Gemini'
                      : 'Tri local'}
                  </span>
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {aiSortStatus.total > 0 && (
                    <span className="tabular-nums text-[11px] text-neutral-500">
                      {aiSortStatus.processed}/{aiSortStatus.total}
                    </span>
                  )}
                  {!isSorting && onDismissAiSortStatus && (
                    <button
                      type="button"
                      onClick={onDismissAiSortStatus}
                      className="rounded p-0.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                      aria-label="Fermer le résumé du tri IA"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] leading-snug text-neutral-500 line-clamp-2">
                {aiSortStatus.message}
              </p>
            </div>
          )}
        </div>

        {/* Navigation Groups */}
        <div className="space-y-4">
          {/* Boîte de réception */}
          <div className="space-y-1">
            <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Boîte de réception
            </div>
            <nav aria-label="Boîte de réception" className="space-y-0.5">
              <button
                type="button"
                onClick={() => handleSelectTab('inbox', 'all')}
                className={navItemClass(activeTab === 'inbox' && categoryFilter === 'all')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Inbox
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'inbox' && categoryFilter === 'all'
                        ? 'text-blue-600'
                        : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">Tous les messages</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {unreadCount > 0 && (
                    <span
                      className="text-xs font-semibold tabular-nums text-blue-600"
                      title={`${formatFrenchCount(unreadCount)} non lus`}
                    >
                      {formatFrenchCount(unreadCount)}
                    </span>
                  )}
                  <span className="text-xs tabular-nums text-neutral-400">
                    {formatFrenchCount(totalActiveCount)}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('inbox', 'urgent')}
                className={navItemClass(activeTab === 'inbox' && categoryFilter === 'urgent')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <AlertCircle
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'inbox' && categoryFilter === 'urgent'
                        ? 'text-blue-600'
                        : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">Prioritaires</span>
                </span>
                {urgentCount > 0 && (
                  <span className="text-xs font-semibold tabular-nums text-neutral-600 shrink-0">
                    {urgentCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('digest')}
                className={navItemClass(activeTab === 'digest')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Sparkles
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'digest' ? 'text-blue-600' : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">Briefing du matin</span>
                </span>
                {minutesSaved > 0 && (
                  <span className="text-xs tabular-nums text-neutral-500 shrink-0">
                    +{minutesSaved}m
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('replydesk')}
                className={navItemClass(activeTab === 'replydesk')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Reply
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'replydesk' ? 'text-blue-600' : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">Réponses Express</span>
                </span>
                {replyDeskCount > 0 && (
                  <span className="text-xs tabular-nums text-neutral-500 shrink-0">
                    {replyDeskCount}
                  </span>
                )}
              </button>
            </nav>
          </div>

          {/* Catégories */}
          <div className="space-y-1">
            <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Catégories
            </div>
            <nav aria-label="Catégories" className="space-y-0.5">
              <button
                type="button"
                onClick={() => handleSelectTab('inbox', 'assura')}
                className={navItemClass(activeTab === 'inbox' && categoryFilter === 'assura')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Building2
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'inbox' && categoryFilter === 'assura'
                        ? 'text-blue-600'
                        : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">Assura</span>
                </span>
                {renderCategoryCount(assuraCount)}
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('inbox', 'yuh')}
                className={navItemClass(activeTab === 'inbox' && categoryFilter === 'yuh')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <CreditCard
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'inbox' && categoryFilter === 'yuh'
                        ? 'text-blue-600'
                        : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">Yuh</span>
                </span>
                {renderCategoryCount(yuhCount)}
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('inbox', 'icloud')}
                className={navItemClass(activeTab === 'inbox' && categoryFilter === 'icloud')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Cloud
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'inbox' && categoryFilter === 'icloud'
                        ? 'text-blue-600'
                        : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">iCloud</span>
                </span>
                {renderCategoryCount(icloudCount)}
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('inbox', 'info')}
                className={navItemClass(activeTab === 'inbox' && categoryFilter === 'info')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <FileText
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'inbox' && categoryFilter === 'info'
                        ? 'text-blue-600'
                        : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">Info & Reçus</span>
                </span>
                {renderCategoryCount(infoCount)}
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('cleanup')}
                className={navItemClass(activeTab === 'cleanup')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <ShieldAlert
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'cleanup' ? 'text-blue-600' : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">Pubs & Spams</span>
                </span>
                {renderCategoryCount(pubsAndSpamsCount)}
              </button>
            </nav>
          </div>

          {/* Dossiers */}
          <div className="space-y-1">
            <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
              Dossiers
            </div>
            <nav aria-label="Dossiers" className="space-y-0.5">
              <button
                type="button"
                onClick={() => handleSelectTab('drafts', 'all')}
                className={navItemClass(activeTab === 'drafts')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <FileEdit
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'drafts' ? 'text-blue-600' : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">Brouillons</span>
                </span>
                {draftsFolderCount > 0 && (
                  <span className="text-xs tabular-nums text-neutral-500 shrink-0">
                    {formatFrenchCount(draftsFolderCount)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('sent', 'all')}
                className={navItemClass(activeTab === 'sent')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Send
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'sent' ? 'text-blue-600' : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">Envoyés</span>
                </span>
                {sentCount > 0 && (
                  <span className="text-xs tabular-nums text-neutral-500 shrink-0">
                    {formatFrenchCount(sentCount)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('trash', 'all')}
                className={navItemClass(activeTab === 'trash')}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Trash2
                    className={`h-4 w-4 shrink-0 ${
                      activeTab === 'trash' ? 'text-blue-600' : 'text-neutral-500'
                    }`}
                  />
                  <span className="truncate">Corbeille</span>
                </span>
                {trashCount > 0 && (
                  <span className="text-xs tabular-nums text-neutral-500 shrink-0">
                    {formatFrenchCount(trashCount)}
                  </span>
                )}
              </button>
            </nav>
          </div>
        </div>
      </div>

      {/* Bottom Footer: Uniform bg-neutral-50 surface */}
      <div className="pt-3 mt-2 border-t border-neutral-200 space-y-2 bg-neutral-50">
        {/* Assistant Mode Segmented Toggle (Suggestion / Actif) */}
        <div
          role="group"
          aria-label="Mode de l'assistant"
          className="grid grid-cols-2 rounded-lg border border-neutral-200 bg-neutral-50 p-0.5 text-xs"
        >
          <button
            type="button"
            aria-pressed={mode === 'suggest'}
            onClick={() => onToggleMode('suggest')}
            className={`rounded-md py-1 font-medium transition-colors ${
              mode === 'suggest'
                ? 'bg-white text-neutral-900 font-semibold shadow-2xs'
                : 'text-neutral-500 hover:text-neutral-900'
            }`}
          >
            Suggestion
          </button>
          <button
            type="button"
            aria-pressed={mode === 'act'}
            onClick={() => onToggleMode('act')}
            className={`rounded-md py-1 font-medium transition-colors ${
              mode === 'act'
                ? 'bg-blue-600 text-white font-semibold'
                : 'text-neutral-500 hover:text-neutral-900'
            }`}
          >
            Actif
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onOpenSettings();
            onCloseMobile?.();
          }}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-neutral-700 hover:bg-neutral-200/60 hover:text-neutral-900 transition-colors"
        >
          <Settings className="h-4 w-4 text-neutral-500 shrink-0" />
          <span>Règles & Réglages</span>
        </button>

        <div className="px-2.5 py-0.5 text-xs text-neutral-500 flex items-center justify-between">
          <span>{isLiveGmail ? 'Gmail synchronisé' : 'Gmail non connecté'}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="w-[220px] shrink-0 border-r border-neutral-200 bg-neutral-50 flex-col justify-between py-4 px-3 hidden md:flex">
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
            className="fixed inset-0 bg-neutral-950/40 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-neutral-50 border-r border-neutral-200 shadow-2xl flex flex-col justify-between py-4 px-3">
            <div className="flex items-center justify-between px-2 pb-3 mb-2 border-b border-neutral-200">
              <span className="text-base font-bold tracking-tight text-neutral-900">
                Sift Mail
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900"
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
