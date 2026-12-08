/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  EmailMessage,
  AssistantMode,
  AssistantActionRecord,
  DigestSummary,
  AppSettings,
} from './types';
import {
  generateMorningDigest,
  executeActModeSweep,
} from './services/assistant';
import {
  initAuth,
  googleSignIn,
  logout,
  getCachedAccessToken,
} from './services/auth';
import {
  fetchGmailInbox,
  trashGmailMessage,
  untrashGmailMessage,
  sendGmailMessage,
  createGmailDraft,
  modifyGmailLabels,
} from './services/gmail';
import {
  filterEmails,
  sortEmails,
  SortOption,
} from './services/emailSearchSort';

import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { InboxListView, InboxListViewRef } from './components/InboxListView';
import { EmailReaderPanel } from './components/EmailReaderPanel';
import { MorningDigestCard } from './components/MorningDigestCard';
import { InboxCleanupView } from './components/InboxCleanupView';
import { ReplyDeskView } from './components/ReplyDeskView';
import { ActivityLogDrawer } from './components/ActivityLogDrawer';
import { ConfirmModal } from './components/ConfirmModal';
import { EmailDetailModal } from './components/EmailDetailModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { SettingsModal } from './components/SettingsModal';

import { Sparkles } from 'lucide-react';

export default function App() {
  const [emails, setEmails] = useState<EmailMessage[]>([]);
  const [mode, setMode] = useState<AssistantMode>('suggest');
  const [activeTab, setActiveTab] = useState<'inbox' | 'digest' | 'cleanup' | 'replydesk' | 'drafts' | 'sent' | 'trash'>('inbox');
  const [selectedReplyEmailId, setSelectedReplyEmailId] = useState<string | undefined>(undefined);
  const [detailEmail, setDetailEmail] = useState<EmailMessage | null>(null);

  // Settings & Rules state
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem('sift_mail_settings');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      dryRunMode: true,
      autoUnsubscribe: true,
      whitelist: [],
      customRules: [],
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem('sift_mail_settings', JSON.stringify(settings));
    } catch {}
  }, [settings]);

  // AI Sorting progress state
  const [isAiSorting, setIsAiSorting] = useState<boolean>(false);
  const [aiSortProgress, setAiSortProgress] = useState<number>(0);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [currentSort, setCurrentSort] = useState<SortOption>('date_desc');
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  // Keyboard Shortcuts modal state
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);

  // Authentication & Gmail Live sync
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);
  const [isLiveGmail, setIsLiveGmail] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Assistant Action Log & Undo history
  const [actions, setActions] = useState<AssistantActionRecord[]>([]);
  const [isLogOpen, setIsLogOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Mobile sidebar drawer
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  const inboxListRef = useRef<InboxListViewRef>(null);

  // Confirmation Modal state
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    confirmLabel: string;
    type: 'danger' | 'primary' | 'warning';
    affectedItems: string[];
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'Confirmer',
    type: 'danger',
    affectedItems: [],
    onConfirm: () => {},
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  }, []);

  // Load Gmail messages
  const loadGmailMessages = useCallback(async (token?: string, query?: string) => {
    const accessToken = token || getCachedAccessToken();
    if (!accessToken) return;

    setIsRefreshing(true);
    try {
      const liveEmails = await fetchGmailInbox(accessToken, 40, query);
      setEmails(liveEmails);
      if (liveEmails.length > 0) {
        showToast(`Synchronisé : ${liveEmails.length} messages`);
      }
    } catch (err: any) {
      console.error('Failed to load Gmail messages:', err);
      showToast(`Erreur de synchronisation Gmail : ${err.message || 'Erreur'}`);
    } finally {
      setIsRefreshing(false);
    }
  }, [showToast]);

  // Listen for Firebase Auth on startup
  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setIsLiveGmail(true);
        loadGmailMessages(token);
      },
      () => {
        setUser(null);
        setIsLiveGmail(false);
      }
    );
    return () => unsubscribe();
  }, [loadGmailMessages]);

  const handleSignIn = async () => {
    setIsAuthLoading(true);
    try {
      const result = await googleSignIn();
      if (result) {
        setUser(result.user);
        setIsLiveGmail(true);
        showToast(`Connecté en tant que ${result.user.email}`);
        await loadGmailMessages(result.accessToken);
      }
    } catch (err: any) {
      console.error('Sign-in failed:', err);
      showToast(err.message || 'Connexion Google interrompue.');
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setUser(null);
    setIsLiveGmail(false);
    setEmails([]);
    setActions([]);
    showToast('Déconnecté de Gmail.');
  };

  const handleRefresh = async () => {
    const token = getCachedAccessToken();
    if (token && isLiveGmail) {
      await loadGmailMessages(token, searchQuery);
    }
  };

  // Run AI Sort with progress bar
  const handleRunAiSort = async () => {
    if (emails.length === 0) {
      showToast('Aucun message à trier. Connectez Gmail pour synchroniser vos emails.');
      return;
    }
    setIsAiSorting(true);
    setAiSortProgress(10);

    for (let p = 25; p <= 90; p += 25) {
      await new Promise((r) => setTimeout(r, 300));
      setAiSortProgress(p);
    }

    const updated = emails.map((e) => {
      const isWhitelisted = settings.whitelist.some(
        (w) => e.senderEmail.toLowerCase().includes(w) || e.senderName.toLowerCase().includes(w)
      );
      if (isWhitelisted) {
        return { ...e, category: 'urgent_action' as const, priority: 'urgent' as const };
      }
      return e;
    });

    setEmails(updated);
    setAiSortProgress(100);
    setTimeout(() => {
      setIsAiSorting(false);
      setAiSortProgress(0);
      showToast(
        settings.dryRunMode
          ? 'Tri IA terminé (Mode Test / Dry-Run actif).'
          : 'Tri IA et application des règles réalisés avec succès.'
      );
    }, 400);
  };

  // Historical Purge (> 7 days)
  const handlePurgeOlderThan7Days = async (
    onProgress: (progress: number, count: number) => void,
    shouldStopRef: { current: boolean }
  ) => {
    const sevenDaysAgo = Date.now() - 7 * 24 * 3600 * 1000;
    const oldEmails = emails.filter(
      (e) => new Date(e.date).getTime() < sevenDaysAgo && e.status === 'inbox' && e.category !== 'urgent_action'
    );

    if (oldEmails.length === 0) {
      onProgress(100, 0);
      return;
    }

    let processed = 0;
    const token = getCachedAccessToken();
    const batchSize = 20;

    for (let i = 0; i < oldEmails.length; i += batchSize) {
      if (shouldStopRef.current) break;
      const batch = oldEmails.slice(i, i + batchSize);

      for (const email of batch) {
        if (shouldStopRef.current) break;
        if (!settings.dryRunMode && token && isLiveGmail) {
          try {
            await trashGmailMessage(token, email.id);
          } catch {}
        }
        processed++;
      }

      const progress = Math.round((processed / oldEmails.length) * 100);
      onProgress(progress, processed);
      await new Promise((r) => setTimeout(r, 200));
    }

    if (!settings.dryRunMode) {
      const purgedIds = oldEmails.slice(0, processed).map((e) => e.id);
      setEmails((prev) => prev.map((e) => (purgedIds.includes(e.id) ? { ...e, status: 'trashed' } : e)));
    }
  };

  const handleToggleMode = (newMode: AssistantMode) => {
    setMode(newMode);
    if (newMode === 'act') {
      const sweepResult = executeActModeSweep(emails);
      if (sweepResult.affectedCount > 0) {
        setEmails(sweepResult.updatedEmails);
        setActions((prev) => [sweepResult.actionRecord, ...prev]);

        const token = getCachedAccessToken();
        if (token && isLiveGmail && !settings.dryRunMode) {
          sweepResult.actionRecord.targetEmailIds.forEach((id) => {
            trashGmailMessage(token, id).catch(console.error);
          });
        }
        showToast(`Mode Actif : ${sweepResult.affectedCount} spams nettoyés.`);
      } else {
        showToast('Mode Actif : Aucun spam à nettoyer.');
      }
    } else {
      showToast('Mode Suggestion actif.');
    }
  };

  const requestTrashEmails = useCallback(
    (emailIds: string[]) => {
      const targetEmails = emails.filter((e) => emailIds.includes(e.id));
      if (targetEmails.length === 0) return;

      const titles = targetEmails.map((e) => `"${e.subject}" de ${e.senderName}`);

      setConfirmModal({
        isOpen: true,
        title: `Supprimer ${emailIds.length} message${emailIds.length === 1 ? '' : 's'} ?`,
        message: 'Ces messages seront déplacés vers la Corbeille.',
        confirmLabel: `Supprimer (${emailIds.length})`,
        type: 'danger',
        affectedItems: titles,
        onConfirm: async () => {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));

          setEmails((prev) =>
            prev.map((e) => (emailIds.includes(e.id) ? { ...e, status: 'trashed' } : e))
          );
          if (detailEmail && emailIds.includes(detailEmail.id)) {
            setDetailEmail(null);
          }

          const record: AssistantActionRecord = {
            id: `trash-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            type: 'trash_spam',
            title: `Suppression de ${emailIds.length} message(s)`,
            details: `Corbeille : ${titles.slice(0, 3).join(', ')}`,
            targetEmailIds: emailIds,
            isUndone: false,
            canUndo: true,
          };
          setActions((prev) => [record, ...prev]);

          const token = getCachedAccessToken();
          if (token && isLiveGmail && !settings.dryRunMode) {
            for (const id of emailIds) {
              trashGmailMessage(token, id).catch(console.error);
            }
          }

          showToast(`${emailIds.length} message(s) supprimé(s).`);
        },
      });
    },
    [emails, isLiveGmail, settings.dryRunMode, showToast, detailEmail]
  );

  const handleBulkArchive = useCallback(
    (emailIds: string[]) => {
      setEmails((prev) =>
        prev.map((e) => (emailIds.includes(e.id) ? { ...e, status: 'archived' } : e))
      );
      if (detailEmail && emailIds.includes(detailEmail.id)) {
        setDetailEmail(null);
      }

      const record: AssistantActionRecord = {
        id: `archive-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        type: 'archive_newsletter',
        title: `Archivage de ${emailIds.length} message(s)`,
        details: `Retiré de la boîte de réception.`,
        targetEmailIds: emailIds,
        isUndone: false,
        canUndo: true,
      };
      setActions((prev) => [record, ...prev]);

      const token = getCachedAccessToken();
      if (token && isLiveGmail && !settings.dryRunMode) {
        for (const id of emailIds) {
          modifyGmailLabels(token, id, [], ['INBOX']).catch(console.error);
        }
      }

      showToast(`${emailIds.length} message(s) archivé(s).`);
    },
    [isLiveGmail, settings.dryRunMode, showToast, detailEmail]
  );

  const handleSingleArchive = useCallback(
    (emailId: string) => {
      handleBulkArchive([emailId]);
    },
    [handleBulkArchive]
  );

  const requestSendReply = (emailId: string, replyText: string) => {
    const targetEmail = emails.find((e) => e.id === emailId);
    if (!targetEmail) return;

    setEmails((prev) =>
      prev.map((e) => (e.id === emailId ? { ...e, status: 'replied', isRead: true, category: 'general' } : e))
    );

    const record: AssistantActionRecord = {
      id: `send-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      type: 'send_reply',
      title: `Réponse envoyée à ${targetEmail.senderName}`,
      details: `Re: ${targetEmail.subject}`,
      targetEmailIds: [emailId],
      isUndone: false,
      canUndo: false,
    };
    setActions((prev) => [record, ...prev]);

    const token = getCachedAccessToken();
    if (token && isLiveGmail) {
      sendGmailMessage(
        token,
        targetEmail.senderEmail,
        targetEmail.subject,
        replyText,
        targetEmail.threadId
      )
        .then(() => showToast(`Réponse envoyée à ${targetEmail.senderName}`))
        .catch((err) => showToast(`Erreur d'envoi Gmail : ${err.message || 'Échec'}`));
    } else {
      showToast(`Réponse envoyée à ${targetEmail.senderName}`);
    }
  };

  const handleSaveDraft = async (emailId: string, replyText: string) => {
    const targetEmail = emails.find((e) => e.id === emailId);
    if (!targetEmail) return;

    const token = getCachedAccessToken();
    if (token && isLiveGmail) {
      try {
        await createGmailDraft(
          token,
          targetEmail.senderEmail,
          targetEmail.subject,
          replyText,
          targetEmail.threadId
        );
        showToast(`Brouillon enregistré dans Gmail pour ${targetEmail.senderName}`);
      } catch {
        showToast('Impossible d\'enregistrer le brouillon dans Gmail.');
      }
    } else {
      showToast(`Brouillon enregistré pour ${targetEmail.senderName}`);
    }
  };

  const handleUndoAction = async (actionId: string) => {
    const action = actions.find((a) => a.id === actionId);
    if (!action || action.isUndone) return;

    setEmails((prev) =>
      prev.map((e) => (action.targetEmailIds.includes(e.id) ? { ...e, status: 'inbox' } : e))
    );

    setActions((prev) =>
      prev.map((a) => (a.id === actionId ? { ...a, isUndone: true } : a))
    );

    const token = getCachedAccessToken();
    if (token && isLiveGmail && action.type === 'trash_spam') {
      for (const id of action.targetEmailIds) {
        untrashGmailMessage(token, id).catch(console.error);
      }
    }

    showToast(`Action annulée : ${action.title}`);
  };

  // Counts & Filtered lists
  const activeInboxEmails = useMemo(
    () => emails.filter((e) => e.status === 'inbox'),
    [emails]
  );

  const urgentCount = useMemo(
    () => activeInboxEmails.filter((e) => e.priority === 'urgent' || e.category === 'urgent_action' || e.category === 'needs_reply').length,
    [activeInboxEmails]
  );

  const assuraCount = useMemo(
    () => activeInboxEmails.filter((e) => e.category === 'assura').length,
    [activeInboxEmails]
  );

  const yuhCount = useMemo(
    () => activeInboxEmails.filter((e) => e.category === 'yuh').length,
    [activeInboxEmails]
  );

  const icloudCount = useMemo(
    () => activeInboxEmails.filter((e) => e.category === 'icloud' || e.isIcloudForward).length,
    [activeInboxEmails]
  );

  const infoCount = useMemo(
    () => activeInboxEmails.filter((e) => e.category === 'info' || e.category === 'notification').length,
    [activeInboxEmails]
  );

  const spamCount = useMemo(
    () => activeInboxEmails.filter((e) => e.category === 'spam').length,
    [activeInboxEmails]
  );

  const newsletterCount = useMemo(
    () => activeInboxEmails.filter((e) => e.category === 'newsletter').length,
    [activeInboxEmails]
  );

  const draftCount = useMemo(
    () => activeInboxEmails.filter((e) => e.category === 'needs_reply' || e.suggestedAction === 'reply').length,
    [activeInboxEmails]
  );

  const displayedEmails = useMemo(() => {
    let list = activeInboxEmails;
    if (activeTab === 'drafts') {
      list = emails.filter((e) => e.status === 'draft');
    } else if (activeTab === 'sent') {
      list = emails.filter((e) => e.status === 'sent' || e.status === 'replied');
    } else if (activeTab === 'trash') {
      list = emails.filter((e) => e.status === 'trashed');
    } else if (categoryFilter === 'urgent') {
      list = activeInboxEmails.filter((e) => e.priority === 'urgent' || e.category === 'urgent_action' || e.category === 'needs_reply');
    } else if (categoryFilter === 'assura') {
      list = activeInboxEmails.filter((e) => e.category === 'assura');
    } else if (categoryFilter === 'yuh') {
      list = activeInboxEmails.filter((e) => e.category === 'yuh');
    } else if (categoryFilter === 'icloud') {
      list = activeInboxEmails.filter((e) => e.category === 'icloud' || e.isIcloudForward);
    } else if (categoryFilter === 'info') {
      list = activeInboxEmails.filter((e) => e.category === 'info' || e.category === 'notification');
    } else if (categoryFilter === 'unread') {
      list = activeInboxEmails.filter((e) => !e.isRead);
    } else if (categoryFilter === 'newsletter') {
      list = activeInboxEmails.filter((e) => e.category === 'newsletter');
    } else if (categoryFilter === 'spam') {
      list = activeInboxEmails.filter((e) => e.category === 'spam');
    }

    const filtered = filterEmails(list, searchQuery, 'all');
    return sortEmails(filtered, currentSort);
  }, [emails, activeInboxEmails, activeTab, categoryFilter, searchQuery, currentSort]);

  // Keep selected index in bounds and update detailEmail automatically
  useEffect(() => {
    if (selectedIndex >= displayedEmails.length) {
      setSelectedIndex(Math.max(0, displayedEmails.length - 1));
    }
  }, [displayedEmails.length, selectedIndex]);

  const currentSelectedEmail = displayedEmails[selectedIndex] || null;

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.getAttribute('contenteditable') === 'true';

      if (isInput) {
        if (e.key === 'Escape') target.blur();
        return;
      }

      if (confirmModal.isOpen || isSettingsOpen) return;

      if (e.key === '?' || (e.shiftKey && e.key === '/')) {
        e.preventDefault();
        setIsShortcutsOpen((prev) => !prev);
        return;
      }

      if (e.key === 'Escape') {
        if (isShortcutsOpen) {
          setIsShortcutsOpen(false);
          return;
        }
        if (searchQuery) {
          setSearchQuery('');
          return;
        }
      }

      if (e.key === '/') {
        e.preventDefault();
        setActiveTab('inbox');
        setTimeout(() => inboxListRef.current?.focusSearch(), 50);
        return;
      }

      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.min(displayedEmails.length - 1, prev + 1));
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        setSelectedIndex((prev) => Math.max(0, prev - 1));
        return;
      }

      if (e.key === 'e') {
        if (currentSelectedEmail) {
          e.preventDefault();
          handleSingleArchive(currentSelectedEmail.id);
        }
        return;
      }

      if (e.key === 'd' || e.key === 'Delete') {
        if (currentSelectedEmail) {
          e.preventDefault();
          requestTrashEmails([currentSelectedEmail.id]);
        }
        return;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [displayedEmails, selectedIndex, currentSelectedEmail, confirmModal.isOpen, isSettingsOpen, isShortcutsOpen, searchQuery, handleSingleArchive, requestTrashEmails]);

  const userName = user?.displayName?.split(' ')[0] || user?.email?.split('@')[0] || '';
  const digest = useMemo(
    () => generateMorningDigest(emails, userName),
    [emails, userName]
  );

  return (
    <div className="min-h-screen bg-white text-[#171717] font-sans antialiased flex flex-col selection:bg-stone-200 overflow-x-hidden">
      {/* Header */}
      <Header
        user={user}
        isAuthLoading={isAuthLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        onOpenActivityLog={() => setIsLogOpen(true)}
        actionCount={actions.filter((a) => !a.isUndone).length}
        onOpenShortcuts={() => setIsShortcutsOpen(true)}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
      />

      {/* Main Shell: 3 Columns Fluid (Sidebar | Email List | Reader & AI Draft Panel) */}
      <div className="flex-1 flex overflow-hidden">
        {/* Column 1: Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={setActiveTab}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={setCategoryFilter}
          unreadCount={activeInboxEmails.filter((e) => !e.isRead).length}
          draftCount={draftCount}
          urgentCount={urgentCount}
          totalActiveCount={activeInboxEmails.length}
          spamCount={spamCount}
          newsletterCount={newsletterCount}
          assuraCount={assuraCount}
          yuhCount={yuhCount}
          icloudCount={icloudCount}
          infoCount={infoCount}
          mode={mode}
          onToggleMode={handleToggleMode}
          minutesSaved={digest.minutesSaved}
          onOpenShortcuts={() => setIsShortcutsOpen(true)}
          onRunAiSort={handleRunAiSort}
          onOpenSettings={() => setIsSettingsOpen(true)}
          isAiSorting={isAiSorting}
          aiSortProgress={aiSortProgress}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        {/* Content Workspace / Columns 2 & 3 */}
        <main className="flex-1 flex overflow-hidden bg-white">
          {(activeTab === 'inbox' || activeTab === 'drafts' || activeTab === 'sent' || activeTab === 'trash') && (
            <>
              {/* Column 2: Email List (380px) */}
              <InboxListView
                ref={inboxListRef}
                emails={displayedEmails}
                allActiveCount={activeInboxEmails.length}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onClearSearch={() => setSearchQuery('')}
                currentSort={currentSort}
                onSortChange={setCurrentSort}
                categoryFilter={categoryFilter}
                onCategoryFilterChange={setCategoryFilter}
                selectedIndex={selectedIndex}
                onSelectIndex={setSelectedIndex}
                onSelectEmail={(email) => {
                  setDetailEmail(email);
                  if (!email.isRead) {
                    setEmails((prev) =>
                      prev.map((e) => (e.id === email.id ? { ...e, isRead: true } : e))
                    );
                  }
                }}
                isAuthenticated={Boolean(user)}
                isAuthLoading={isAuthLoading}
                onSignIn={handleSignIn}
                onBulkCleanJunk={() => {
                  const junkIds = activeInboxEmails
                    .filter((e) => e.category === 'newsletter' || e.category === 'spam')
                    .map((e) => e.id);
                  if (junkIds.length > 0) requestTrashEmails(junkIds);
                }}
                junkCount={newsletterCount + spamCount}
              />

              {/* Column 3: Reader & AI Draft Panel (Desktop: inline right of list, Mobile: modal or full width) */}
              <div className="hidden md:flex flex-1 overflow-hidden bg-white">
                <EmailReaderPanel
                  email={currentSelectedEmail}
                  onArchive={handleSingleArchive}
                  onTrash={(id) => requestTrashEmails([id])}
                  onSendReply={requestSendReply}
                  onSaveDraft={handleSaveDraft}
                  showToast={showToast}
                />
              </div>
            </>
          )}

          {activeTab === 'digest' && (
            <div className="flex-1 overflow-y-auto p-6 bg-white max-w-4xl mx-auto">
              <MorningDigestCard
                digest={digest}
                onOpenReplyDesk={() => setActiveTab('replydesk')}
                onOpenCleanup={() => setActiveTab('cleanup')}
                onOpenInbox={() => setActiveTab('inbox')}
                onSelectEmail={(e) => setDetailEmail(e)}
                emails={emails}
                onMarkDone={(id) => {
                  setEmails((prev) =>
                    prev.map((e) => (e.id === id ? { ...e, isRead: true, category: 'general' } : e))
                  );
                }}
              />
            </div>
          )}

          {activeTab === 'cleanup' && (
            <div className="flex-1 overflow-y-auto p-6 bg-white max-w-5xl mx-auto space-y-4">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-[#171717]">
                  Nettoyage & Désabonnement
                </h2>
                <p className="text-xs text-stone-500">
                  Regroupe les newsletters et spams avec option de désabonnement en 1 clic.
                </p>
              </div>
              <InboxCleanupView
                emails={emails}
                onBulkTrash={(ids) => requestTrashEmails(ids)}
                onBulkArchive={(ids) => handleBulkArchive(ids)}
                onSingleTrash={(id) => requestTrashEmails([id])}
                onSingleArchive={(id) => handleSingleArchive(id)}
                onSelectEmail={(e) => setDetailEmail(e)}
              />
            </div>
          )}

          {activeTab === 'replydesk' && (
            <div className="flex-1 overflow-y-auto p-6 bg-white max-w-5xl mx-auto space-y-4">
              <div>
                <h2 className="text-lg font-bold tracking-tight text-[#171717]">
                  Réponses Express
                </h2>
                <p className="text-xs text-stone-500">
                  Relecture et personnalisation des brouillons préparés par Gemini.
                </p>
              </div>
              <ReplyDeskView
                emails={emails}
                initialSelectedEmailId={selectedReplyEmailId}
                onSendReply={requestSendReply}
                onSaveDraft={handleSaveDraft}
                onSkipReply={(id) => {
                  setEmails((prev) =>
                    prev.map((e) => (e.id === id ? { ...e, category: 'general', isRead: true } : e))
                  );
                  showToast('Message retiré de la file.');
                }}
              />
            </div>
          )}
        </main>
      </div>

      {/* Mobile Email Detail Modal (when user clicks an email on mobile screen) */}
      <EmailDetailModal
        email={detailEmail}
        isOpen={Boolean(detailEmail) && (typeof window !== 'undefined' && window.innerWidth < 768)}
        onClose={() => setDetailEmail(null)}
        onReply={(id) => {
          setSelectedReplyEmailId(id);
          setActiveTab('replydesk');
        }}
        onTrash={(id) => requestTrashEmails([id])}
        onArchive={(id) => handleSingleArchive(id)}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-stone-800 bg-[#171717] px-4 py-2.5 text-xs text-stone-100 shadow-2xl animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          <Sparkles className="h-4 w-4 text-stone-300 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Keyboard Shortcuts Modal */}
      <KeyboardShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSaveSettings={setSettings}
        onRunPurgeOlderThan7Days={handlePurgeOlderThan7Days}
        showToast={showToast}
      />

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={confirmModal.isOpen}
        title={confirmModal.title}
        message={confirmModal.message}
        confirmLabel={confirmModal.confirmLabel}
        type={confirmModal.type}
        affectedItems={confirmModal.affectedItems}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Activity Log Drawer */}
      <ActivityLogDrawer
        isOpen={isLogOpen}
        onClose={() => setIsLogOpen(false)}
        actions={actions}
        onUndoAction={handleUndoAction}
      />
    </div>
  );
}
