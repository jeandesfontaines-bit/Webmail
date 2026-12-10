/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { User } from 'firebase/auth';
import {
  EmailMessage,
  EmailAttachment,
  AssistantMode,
  AssistantActionRecord,
  AppSettings,
  AiSortStatus,
  ComposeMessagePayload,
  GmailLabelCounts,
  GmailFolder,
  ListDensity,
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
import { ClassifiedAuthError } from './services/authError';
import {
  fetchGmailInboxPage,
  fetchGmailMessageFull,
  clearGmailBodyCache,
  fetchGmailLabelCounts,
  fetchGmailAttachment,
  untrashGmailMessage,
  sendGmailMessage,
  createGmailDraft,
} from './services/gmail';
import {
  executeManualTrashEmails,
  executeManualArchiveEmails,
  executeManualRestoreEmail,
  executeManualMarkSpamEmails,
  executeManualUnsubscribeEmails,
  executePurgeOlderThan7Days,
  rollbackFailedManualEmails,
  computePurgeCountDelta,
  computeArchiveCountRollbackDelta,
  computeRestoreCountRollbackDelta,
  PurgeBatchResult,
} from './services/gmailManualActions';
import {
  mergePaginatedEmails,
  resolveSidebarCounts,
  applyLocalCountDelta,
  getFolderGmailTotal,
  replaceFolderEmails,
} from './utils/gmailCounts';
import {
  loadOfflineInboxCache,
  saveOfflineInboxCache,
  clearOfflineInboxCache,
} from './services/offlineCache';
import { triggerAttachmentBlobDownload } from './utils/attachments';
import {
  filterEmails,
  sortEmails,
  SortOption,
} from './services/emailSearchSort';
import { runRealAiInboxSort } from './services/aiSort';
import {
  CleanupTimeWindow,
  SenderGroup,
  getSenderStatsForEmail,
  getWindowPhrase,
} from './services/senderAnalytics';

import { Header } from './components/Header';
import { Sidebar, SidebarTab } from './components/Sidebar';
import { InboxListView, InboxListViewRef } from './components/InboxListView';
import { EmailReaderPanel } from './components/EmailReaderPanel';
import { MorningDigestCard } from './components/MorningDigestCard';
import { InboxCleanupView } from './components/InboxCleanupView';
import { ReplyDeskView } from './components/ReplyDeskView';
import { ActivityLogDrawer } from './components/ActivityLogDrawer';
import { ConfirmModal, ConfirmSenderSummary } from './components/ConfirmModal';
import { EmailDetailModal } from './components/EmailDetailModal';
import { KeyboardShortcutsModal } from './components/KeyboardShortcutsModal';
import { resolveGlobalShortcut } from './utils/keyboardShortcuts';
import { SettingsModal } from './components/SettingsModal';
import { ComposeModal } from './components/ComposeModal';
import { OfflineIndicator } from './components/OfflineIndicator';

import { Sparkles, AlertCircle, ExternalLink, X, PenSquare } from 'lucide-react';

const INITIAL_AI_SORT_STATUS: AiSortStatus = {
  phase: 'idle',
  processed: 0,
  total: 0,
  rulesAppliedCount: 0,
  aiClassifiedCount: 0,
  source: 'idle',
  message: '',
};

interface FolderPaginationState {
  nextPageToken?: string;
  hasLoaded: boolean;
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;
}

const INITIAL_FOLDER_PAGINATION: Record<GmailFolder, FolderPaginationState> = {
  inbox: { hasLoaded: false, isLoading: false, isLoadingMore: false, error: null },
  drafts: { hasLoaded: false, isLoading: false, isLoadingMore: false, error: null },
  sent: { hasLoaded: false, isLoading: false, isLoadingMore: false, error: null },
  trash: { hasLoaded: false, isLoading: false, isLoadingMore: false, error: null },
};

function isGmailFolderTab(tab: SidebarTab): tab is GmailFolder {
  return tab === 'inbox' || tab === 'drafts' || tab === 'sent' || tab === 'trash';
}

export default function App() {
  const [emails, setEmails] = useState<EmailMessage[]>([]);
  const [mode, setMode] = useState<AssistantMode>('suggest');
  const [activeTab, setActiveTab] = useState<SidebarTab>('inbox');
  const [selectedReplyEmailId, setSelectedReplyEmailId] = useState<string | undefined>(undefined);
  const [detailEmail, setDetailEmail] = useState<EmailMessage | null>(null);
  const [isComposeOpen, setIsComposeOpen] = useState<boolean>(false);

  // Settings & Rules state
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [previewListDensity, setPreviewListDensity] = useState<ListDensity | null>(null);
  const [settings, setSettings] = useState<AppSettings>(() => {
    try {
      const saved = localStorage.getItem('sift_mail_settings');
      if (saved) {
        const parsed = JSON.parse(saved);
        return {
          dryRunMode: true,
          autoUnsubscribe: true,
          whitelist: [],
          customRules: [],
          listDensity: 'comfortable',
          ...parsed,
        };
      }
    } catch {}
    return {
      dryRunMode: true,
      autoUnsubscribe: true,
      whitelist: [],
      customRules: [],
      listDensity: 'comfortable',
    };
  });

  useEffect(() => {
    try {
      localStorage.setItem('sift_mail_settings', JSON.stringify(settings));
    } catch {}
  }, [settings]);

  // Real AI Sorting status
  const [aiSortStatus, setAiSortStatus] = useState<AiSortStatus>(INITIAL_AI_SORT_STATUS);
  const [hasCompletedAiSort, setHasCompletedAiSort] = useState<boolean>(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [currentSort, setCurrentSort] = useState<SortOption>('date_desc');
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);

  // Keyboard Shortcuts modal state
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);

  // Authentication & Gmail Live sync
  const [user, setUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState<boolean>(false);
  const [isLiveGmail, setIsLiveGmail] = useState<boolean>(false);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [folderPagination, setFolderPagination] = useState<
    Record<GmailFolder, FolderPaginationState>
  >(INITIAL_FOLDER_PAGINATION);
  const folderLoadingRef = useRef<Record<GmailFolder, boolean>>({
    inbox: false,
    drafts: false,
    sent: false,
    trash: false,
  });
  const folderLoadingMoreRef = useRef<Record<GmailFolder, boolean>>({
    inbox: false,
    drafts: false,
    sent: false,
    trash: false,
  });
  const [labelCounts, setLabelCounts] = useState<GmailLabelCounts | null>(null);
  const [authNotice, setAuthNotice] = useState<ClassifiedAuthError | null>(null);
  const [loadingBodyId, setLoadingBodyId] = useState<string | null>(null);
  const loadingBodyIdsRef = useRef<Set<string>>(new Set());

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
    type: 'danger' | 'primary' | 'warning' | 'unsubscribe';
    affectedItems: string[];
    senderSummary?: ConfirmSenderSummary;
    onConfirm: () => void;
  }>({
    isOpen: false,
    title: '',
    message: '',
    confirmLabel: 'Confirmer',
    type: 'danger',
    affectedItems: [],
    senderSummary: undefined,
    onConfirm: () => {},
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  }, []);

  // Load Gmail folder (first page of 40) + optionally authoritative Gmail profile/label counts
  const loadGmailFolder = useCallback(
    async (
      folder: GmailFolder,
      token?: string,
      query?: string,
      options?: { refreshCounts?: boolean; silentToast?: boolean }
    ) => {
      const accessToken = token || getCachedAccessToken();
      if (!accessToken || folderLoadingRef.current[folder]) return;

      const shouldRefreshCounts = options?.refreshCounts ?? folder === 'inbox';
      folderLoadingRef.current[folder] = true;
      if (shouldRefreshCounts) {
        setIsRefreshing(true);
      }
      setFolderPagination((prev) => ({
        ...prev,
        [folder]: { ...prev[folder], isLoading: true, error: null },
      }));

      try {
        const [page, counts] = await Promise.all([
          fetchGmailInboxPage(accessToken, 40, query, undefined, folder),
          shouldRefreshCounts ? fetchGmailLabelCounts(accessToken) : Promise.resolve(null),
        ]);
        setEmails((prev) => replaceFolderEmails(prev, folder, page.messages));
        setFolderPagination((prev) => ({
          ...prev,
          [folder]: {
            nextPageToken: page.nextPageToken,
            hasLoaded: true,
            isLoading: false,
            isLoadingMore: false,
            error: null,
          },
        }));
        if (folder === 'inbox') {
          setHasCompletedAiSort(false);
        }
        if (counts) {
          setLabelCounts(counts);
        }
        setSelectedIndex(-1);
        if (!options?.silentToast && page.messages.length > 0 && folder === 'inbox') {
          showToast(`Synchronisé : ${page.messages.length} messages`);
        }
      } catch (err: any) {
        console.error(`Failed to load Gmail folder (${folder}):`, err);
        const errorMessage =
          err?.message || 'Impossible de récupérer les messages de ce dossier.';
        setFolderPagination((prev) => ({
          ...prev,
          [folder]: { ...prev[folder], isLoading: false, error: errorMessage },
        }));
        showToast(`Erreur de synchronisation Gmail : ${errorMessage}`);
      } finally {
        folderLoadingRef.current[folder] = false;
        if (shouldRefreshCounts) {
          setIsRefreshing(false);
        }
      }
    },
    [showToast]
  );

  // Automatically load next page for a specific Gmail folder (silent append + dedup)
  const handleLoadMoreFolder = useCallback(
    async (folder: GmailFolder) => {
      const accessToken = getCachedAccessToken();
      const nextToken = folderPagination[folder]?.nextPageToken;
      if (!accessToken || !nextToken || folderLoadingMoreRef.current[folder]) return;

      folderLoadingMoreRef.current[folder] = true;
      setFolderPagination((prev) => ({
        ...prev,
        [folder]: { ...prev[folder], isLoadingMore: true },
      }));
      try {
        const page = await fetchGmailInboxPage(
          accessToken,
          40,
          searchQuery || undefined,
          nextToken,
          folder
        );
        setEmails((prev) => mergePaginatedEmails(prev, page.messages));
        setFolderPagination((prev) => ({
          ...prev,
          [folder]: {
            ...prev[folder],
            nextPageToken: page.nextPageToken,
            isLoadingMore: false,
          },
        }));
      } catch (err: any) {
        console.error(`Failed to load more Gmail messages (${folder}):`, err);
        setFolderPagination((prev) => ({
          ...prev,
          [folder]: { ...prev[folder], isLoadingMore: false },
        }));
        showToast(`Impossible de charger plus de messages : ${err.message || 'Erreur'}`);
      } finally {
        folderLoadingMoreRef.current[folder] = false;
      }
    },
    [folderPagination, searchQuery, showToast]
  );

  // Listen for Firebase Auth on startup & hydrate offline cache
  useEffect(() => {
    const unsubscribe = initAuth(
      (authedUser, token) => {
        setUser(authedUser);
        setIsLiveGmail(true);
        const cached = loadOfflineInboxCache(authedUser.uid);
        if (cached && cached.emails.length > 0) {
          setEmails((prev) => (prev.length === 0 ? cached.emails : prev));
        }
        if (typeof navigator === 'undefined' || navigator.onLine) {
          loadGmailFolder('inbox', token, undefined, { refreshCounts: true });
        }
      },
      () => {
        setUser(null);
        setIsLiveGmail(false);
      }
    );
    return () => unsubscribe();
  }, [loadGmailFolder]);

  // Persist bounded inbox snapshot for offline reading whenever emails update
  useEffect(() => {
    if (user?.uid && emails.length > 0) {
      saveOfflineInboxCache(emails, user.uid);
    }
  }, [emails, user?.uid]);

  const handleSignIn = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast('Mode hors ligne — connexion Gmail impossible sans accès réseau.');
      return;
    }
    setIsAuthLoading(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result.ok) {
        setUser(result.user);
        setIsLiveGmail(true);
        setAuthNotice(null);
        showToast(`Connecté en tant que ${result.user.email}`);
        await loadGmailFolder('inbox', result.accessToken, undefined, { refreshCounts: true });
      } else if (result.error.isUserCancellation && !result.error.suggestNewTab) {
        showToast(result.error.message);
      } else {
        setAuthNotice(result.error);
      }
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    clearOfflineInboxCache(user?.uid);
    clearGmailBodyCache();
    loadingBodyIdsRef.current.clear();
    setLoadingBodyId(null);
    await logout();
    setUser(null);
    setIsLiveGmail(false);
    setEmails([]);
    setActions([]);
    setFolderPagination(INITIAL_FOLDER_PAGINATION);
    folderLoadingRef.current = { inbox: false, drafts: false, sent: false, trash: false };
    folderLoadingMoreRef.current = { inbox: false, drafts: false, sent: false, trash: false };
    setLabelCounts(null);
    setHasCompletedAiSort(false);
    setSelectedIndex(-1);
    setDetailEmail(null);
    showToast('Déconnecté de Gmail.');
  };

  const handleRefresh = async () => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      showToast('Mode hors ligne — synchronisation impossible sans connexion.');
      return;
    }
    const token = getCachedAccessToken();
    if (token && isLiveGmail) {
      const folderToRefresh: GmailFolder = isGmailFolderTab(activeTab) ? activeTab : 'inbox';
      await loadGmailFolder(folderToRefresh, token, searchQuery || undefined, {
        refreshCounts: true,
      });
    } else {
      showToast('Connectez votre compte Gmail pour synchroniser vos messages.');
    }
  };

  // Download email attachment via Gmail API
  const handleDownloadAttachment = useCallback(
    async (emailId: string, attachment: EmailAttachment) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        showToast('Mode hors ligne — téléchargement impossible sans connexion.');
        return;
      }

      const token = getCachedAccessToken();
      if (!token || !isLiveGmail) {
        showToast('Connectez votre compte Gmail pour télécharger cette pièce jointe.');
        return;
      }

      try {
        const result = await fetchGmailAttachment(token, emailId, attachment.attachmentId);
        if (!result.data) {
          showToast('Pièce jointe vide ou indisponible.');
          return;
        }
        triggerAttachmentBlobDownload(
          result.data,
          result.mimeType || attachment.mimeType,
          attachment.filename
        );
        showToast(`Téléchargement : ${attachment.filename}`);
      } catch (err: any) {
        console.error('Attachment download failed:', err);
        showToast(`Impossible de télécharger la pièce jointe : ${err.message || 'Erreur'}`);
      }
    },
    [isLiveGmail, showToast]
  );

  // Real AI Sort connected to rules + /api/ai/sort-emails (no fake setTimeout loop)
  const handleRunAiSort = async () => {
    const inboxCount = emails.filter((e) => e.status === 'inbox').length;
    if (inboxCount === 0) {
      showToast('Aucun message à trier dans la boîte de réception.');
      return;
    }

    const result = await runRealAiInboxSort(emails, settings, (status) => {
      setAiSortStatus(status);
    });

    setEmails(result.emails);
    if (result.status.phase === 'done') {
      setHasCompletedAiSort(true);
    }
    showToast(result.status.message);
  };

  // Historical Purge (> 7 days) — respects Mode Test (automatic batch action)
  const handlePurgeOlderThan7Days = async (
    onProgress: (progress: number, count: number) => void,
    shouldStopRef: { current: boolean },
    dryRunOverride?: boolean
  ): Promise<PurgeBatchResult> => {
    const effectiveDryRun = dryRunOverride ?? settings.dryRunMode;
    const sevenDaysAgo = Date.now() - 7 * 24 * 3600 * 1000;
    const oldEmails = emails.filter(
      (e) =>
        new Date(e.date).getTime() < sevenDaysAgo &&
        e.status === 'inbox' &&
        e.category !== 'urgent_action'
    );

    const token = getCachedAccessToken();
    const result = await executePurgeOlderThan7Days(
      oldEmails,
      {
        accessToken: token,
        isLiveGmail,
        dryRunMode: effectiveDryRun,
      },
      {
        batchSize: 20,
        onProgress,
        shouldStopRef,
      }
    );

    if (!effectiveDryRun && result.succeededIds.length > 0) {
      const succeededSet = new Set(result.succeededIds);
      const succeededEmails = oldEmails.filter((e) => succeededSet.has(e.id));
      const delta = computePurgeCountDelta(succeededEmails);

      setEmails((prev) =>
        prev.map((e) => (succeededSet.has(e.id) ? { ...e, status: 'trashed' } : e))
      );
      setLabelCounts((prev) => applyLocalCountDelta(prev, delta));
    }

    return result;
  };

  const handleToggleMode = (newMode: AssistantMode) => {
    setMode(newMode);
    if (newMode === 'act') {
      const sweepResult = executeActModeSweep(emails);
      if (sweepResult.affectedCount > 0) {
        if (isLiveGmail && !settings.dryRunMode) {
          requestTrashEmails(sweepResult.actionRecord.targetEmailIds);
          return;
        }
        setEmails(sweepResult.updatedEmails);
        setActions((prev) => [sweepResult.actionRecord, ...prev]);
        showToast(
          settings.dryRunMode
            ? `Mode Actif (simulation) : ${sweepResult.affectedCount} spams identifiés.`
            : `Mode Actif : ${sweepResult.affectedCount} spams nettoyés.`
        );
      } else {
        showToast('Mode Actif activé — aucun spam à nettoyer pour le moment.');
      }
    } else {
      showToast('Mode Suggestion actif.');
    }
  };

  const addDomainRuleIfMissing = useCallback(
    (domain: string, targetCategory: 'spam' | 'newsletter', action: 'delete' | 'archive') => {
      if (!domain) return;
      setSettings((prev) => {
        const alreadyExists = prev.customRules.some(
          (r) => r.domain.toLowerCase() === domain.toLowerCase()
        );
        if (alreadyExists) return prev;
        return {
          ...prev,
          customRules: [
            ...prev.customRules,
            {
              id: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              domain,
              targetCategory,
              action,
            },
          ],
        };
      });
    },
    []
  );

  const requestTrashEmails = useCallback(
    (emailIds: string[], senderGroup?: SenderGroup) => {
      const targetEmails = emails.filter((e) => emailIds.includes(e.id));
      if (targetEmails.length === 0) return;

      const titles = targetEmails.map((e) => `${e.subject || '(Sans objet)'} — ${e.senderName}`);

      const senderSummary: ConfirmSenderSummary | undefined = senderGroup
        ? {
            senderName: senderGroup.senderName,
            senderEmail: senderGroup.senderEmail,
            countLabel: `${targetEmails.length} message${targetEmails.length > 1 ? 's' : ''}`,
            unreadLabel:
              senderGroup.unreadCount > 0
                ? `${senderGroup.unreadCount} non lu${senderGroup.unreadCount > 1 ? 's' : ''}`
                : 'tous lus',
            badgeLabel:
              senderGroup.kind === 'spam'
                ? 'Spam'
                : senderGroup.kind === 'newsletter'
                ? 'Newsletter'
                : undefined,
            badgeTone:
              senderGroup.kind === 'spam'
                ? 'spam'
                : senderGroup.kind === 'newsletter'
                ? 'newsletter'
                : 'neutral',
            effects: [
              `Déplacer ${targetEmails.length} message${targetEmails.length > 1 ? 's' : ''} vers la Corbeille`,
              'Restaurable à tout moment depuis la Corbeille ou le Journal',
            ],
          }
        : undefined;

      const allDrafts = targetEmails.every((e) => e.status === 'draft');

      setConfirmModal({
        isOpen: true,
        title: senderGroup
          ? `Supprimer les messages de ${senderGroup.senderName} ?`
          : allDrafts
          ? `Supprimer ${emailIds.length} brouillon${emailIds.length === 1 ? '' : 's'} ?`
          : `Supprimer ${emailIds.length} message${emailIds.length === 1 ? '' : 's'} ?`,
        message: senderGroup
          ? `Les messages sélectionnés de cet expéditeur seront déplacés dans la Corbeille.`
          : allDrafts
          ? 'Ce brouillon sera définitivement supprimé de Gmail.'
          : 'Ces messages seront déplacés vers la Corbeille.',
        confirmLabel: `Supprimer (${emailIds.length})`,
        type: 'danger',
        affectedItems: titles,
        senderSummary,
        onConfirm: async () => {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));

          const previousSnapshots = targetEmails.map((e) => ({ ...e }));
          const draftTargets = targetEmails.filter((e) => e.status === 'draft');
          const nonDraftTargets = targetEmails.filter((e) => e.status !== 'draft');
          const draftIds = new Set(draftTargets.map((e) => e.id));
          const nonDraftIds = new Set(nonDraftTargets.map((e) => e.id));

          const unreadTrashed = nonDraftTargets.filter(
            (e) => e.status === 'inbox' && !e.isRead
          ).length;
          const inboxTrashed = nonDraftTargets.filter((e) => e.status === 'inbox').length;
          const sentTrashed = nonDraftTargets.filter(
            (e) => e.status === 'sent' || e.status === 'replied'
          ).length;

          setEmails((prev) =>
            prev
              .filter((e) => !draftIds.has(e.id))
              .map((e) => (nonDraftIds.has(e.id) ? { ...e, status: 'trashed' } : e))
          );
          setLabelCounts((prev) =>
            applyLocalCountDelta(prev, {
              inboxTotal: -inboxTrashed,
              inboxUnread: -unreadTrashed,
              trashTotal: nonDraftTargets.length,
              draftTotal: -draftTargets.length,
              sentTotal: -sentTrashed,
            })
          );
          if (detailEmail && emailIds.includes(detailEmail.id)) {
            setDetailEmail(null);
          }

          const record: AssistantActionRecord = {
            id: `trash-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            type: 'trash_spam',
            title: senderGroup
              ? `Suppression de ${emailIds.length} message(s) de ${senderGroup.senderName}`
              : allDrafts
              ? `Suppression de ${draftTargets.length} brouillon(s)`
              : `Suppression de ${emailIds.length} message(s)`,
            details: allDrafts
              ? `Brouillon supprimé : ${titles.slice(0, 3).join(', ')}`
              : `Corbeille : ${titles.slice(0, 3).join(', ')}`,
            targetEmailIds: emailIds,
            isUndone: false,
            canUndo: !allDrafts,
          };
          setActions((prev) => [record, ...prev]);

          const token = getCachedAccessToken();
          const syncResult = await executeManualTrashEmails(targetEmails, {
            accessToken: token,
            isLiveGmail,
            dryRunMode: settings.dryRunMode,
          }).catch((err) => {
            console.error('Manual Gmail trash failed:', err);
            return {
              syncedWithGmail: false,
              simulated: false as const,
              succeededIds: [] as string[],
              failedIds: emailIds,
              errorMessage:
                err instanceof Error
                  ? `Impossible de supprimer dans Gmail (${err.message}) — action annulée.`
                  : 'Impossible de supprimer dans Gmail — action annulée.',
            };
          });

          if (syncResult.simulated && syncResult.simulationNotice) {
            showToast(syncResult.simulationNotice);
          } else if (!syncResult.syncedWithGmail) {
            const rollbackIds =
              syncResult.failedIds.length > 0 ? syncResult.failedIds : emailIds;
            const rollbackSet = new Set(rollbackIds);
            const failedSnapshots = previousSnapshots.filter((e) => rollbackSet.has(e.id));
            const failedDrafts = failedSnapshots.filter((e) => e.status === 'draft');
            const failedNonDrafts = failedSnapshots.filter((e) => e.status !== 'draft');
            const failedInbox = failedNonDrafts.filter((e) => e.status === 'inbox').length;
            const failedUnread = failedNonDrafts.filter(
              (e) => e.status === 'inbox' && !e.isRead
            ).length;
            const failedSent = failedNonDrafts.filter(
              (e) => e.status === 'sent' || e.status === 'replied'
            ).length;

            setEmails((prev) =>
              rollbackFailedManualEmails(prev, previousSnapshots, rollbackIds)
            );
            setLabelCounts((prev) =>
              applyLocalCountDelta(prev, {
                inboxTotal: failedInbox,
                inboxUnread: failedUnread,
                trashTotal: -failedNonDrafts.length,
                draftTotal: failedDrafts.length,
                sentTotal: failedSent,
              })
            );
            setActions((prev) => {
              if (syncResult.succeededIds.length === 0) {
                return prev.filter((a) => a.id !== record.id);
              }
              const succeededSet = new Set(syncResult.succeededIds);
              const succeededSnapshots = previousSnapshots.filter((e) =>
                succeededSet.has(e.id)
              );
              const succeededTitles = succeededSnapshots.map(
                (e) => `${e.subject || '(Sans objet)'} — ${e.senderName}`
              );
              const succeededAllDrafts =
                succeededSnapshots.length > 0 &&
                succeededSnapshots.every((e) => e.status === 'draft');
              const nextTitle = senderGroup
                ? `Suppression de ${syncResult.succeededIds.length} message(s) de ${senderGroup.senderName}`
                : succeededAllDrafts
                ? `Suppression de ${syncResult.succeededIds.length} brouillon(s)`
                : `Suppression de ${syncResult.succeededIds.length} message(s)`;
              const nextDetails = succeededAllDrafts
                ? `Brouillon supprimé : ${succeededTitles.slice(0, 3).join(', ')} (${rollbackIds.length} échec${rollbackIds.length > 1 ? 's' : ''})`
                : `Corbeille : ${succeededTitles.slice(0, 3).join(', ')} (${rollbackIds.length} échec${rollbackIds.length > 1 ? 's' : ''})`;
              return prev.map((a) =>
                a.id === record.id
                  ? {
                      ...a,
                      title: nextTitle,
                      details: nextDetails,
                      targetEmailIds: syncResult.succeededIds,
                    }
                  : a
              );
            });
            showToast(
              syncResult.errorMessage ||
                'Erreur Gmail : impossible de supprimer, action annulée.'
            );
          } else {
            showToast(
              allDrafts
                ? `${draftTargets.length} brouillon(s) supprimé(s).`
                : `${emailIds.length} message(s) déplacé(s) dans la Corbeille.`
            );
          }
        },
      });
    },
    [emails, isLiveGmail, settings.dryRunMode, showToast, detailEmail]
  );

  const requestUnsubscribeSender = useCallback(
    (group: SenderGroup, timeWindow: CleanupTimeWindow = '30d') => {
      const targetIds = group.emails.map((e) => e.id);
      if (targetIds.length === 0) return;
      const periodText = getWindowPhrase(timeWindow);

      setConfirmModal({
        isOpen: true,
        title: `Se désabonner de ${group.senderName} ?`,
        message: `Cet expéditeur vous a envoyé ${group.windowCount} message${group.windowCount > 1 ? 's' : ''} ${periodText}.`,
        confirmLabel: `Se désabonner et nettoyer (${targetIds.length})`,
        type: 'unsubscribe',
        affectedItems: group.emails.map((e) => e.subject || '(Sans objet)'),
        senderSummary: {
          senderName: group.senderName,
          senderEmail: group.senderEmail,
          countLabel: `${group.windowCount} message${group.windowCount > 1 ? 's' : ''}`,
          unreadLabel:
            group.unreadCount > 0
              ? `${group.unreadCount} non lu${group.unreadCount > 1 ? 's' : ''}`
              : 'tous lus',
          badgeLabel: 'Newsletter & Promo',
          badgeTone: 'newsletter',
          effects: [
            group.listUnsubscribeHeader
              ? "Envoyer la requête de désabonnement (List-Unsubscribe)"
              : `Créer une règle d'archivage automatique pour @${group.domain}`,
            `Archiver les ${targetIds.length} message${targetIds.length > 1 ? 's' : ''} de cet expéditeur`,
            `Classer automatiquement les futurs messages de ${group.domain}`,
          ],
        },
        onConfirm: async () => {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));

          const previousSnapshots = emails
            .filter((e) => targetIds.includes(e.id))
            .map((e) => ({ ...e }));
          const inboxArchived = previousSnapshots.filter((e) => e.status === 'inbox');
          const unreadArchived = inboxArchived.filter((e) => !e.isRead).length;

          setEmails((prev) =>
            prev.map((e) => (targetIds.includes(e.id) ? { ...e, status: 'archived' } : e))
          );
          if (inboxArchived.length > 0) {
            setLabelCounts((prev) =>
              applyLocalCountDelta(prev, {
                inboxTotal: -inboxArchived.length,
                inboxUnread: -unreadArchived,
              })
            );
          }
          if (detailEmail && targetIds.includes(detailEmail.id)) {
            setDetailEmail(null);
          }

          const record: AssistantActionRecord = {
            id: `unsub-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            type: 'archive_newsletter',
            title: `Désabonnement de ${group.senderName}`,
            details: `${targetIds.length} message(s) archivé(s) et règle ajoutée pour ${group.domain}`,
            targetEmailIds: targetIds,
            isUndone: false,
            canUndo: true,
          };
          setActions((prev) => [record, ...prev]);

          const token = getCachedAccessToken();
          const syncResult = await executeManualUnsubscribeEmails(
            targetIds,
            group.listUnsubscribeHeader,
            group.listUnsubscribePostHeader,
            {
              accessToken: token,
              isLiveGmail,
              dryRunMode: settings.dryRunMode,
            }
          ).catch((err) => {
            console.error('Manual Gmail unsubscribe failed:', err);
            return {
              syncedWithGmail: false,
              simulated: false as const,
              succeededIds: [] as string[],
              failedIds: targetIds,
              errorMessage:
                err instanceof Error
                  ? `Impossible de désabonner dans Gmail (${err.message}) — action annulée.`
                  : 'Impossible de désabonner dans Gmail — action annulée.',
            };
          });

          if (syncResult.simulated && syncResult.simulationNotice) {
            addDomainRuleIfMissing(group.domain, 'newsletter', 'archive');
            showToast(syncResult.simulationNotice);
          } else if (!syncResult.syncedWithGmail) {
            const rollbackIds =
              syncResult.failedIds.length > 0 ? syncResult.failedIds : targetIds;
            const rollbackDelta = computeArchiveCountRollbackDelta(
              previousSnapshots,
              rollbackIds
            );

            setEmails((prev) =>
              rollbackFailedManualEmails(prev, previousSnapshots, rollbackIds)
            );
            if ((rollbackDelta.inboxTotal || 0) > 0) {
              setLabelCounts((prev) => applyLocalCountDelta(prev, rollbackDelta));
            }
            if (syncResult.succeededIds.length > 0) {
              addDomainRuleIfMissing(group.domain, 'newsletter', 'archive');
            }
            setActions((prev) =>
              syncResult.succeededIds.length === 0
                ? prev.filter((a) => a.id !== record.id)
                : prev.map((a) =>
                    a.id === record.id
                      ? {
                          ...a,
                          title: `Désabonnement de ${group.senderName} (${syncResult.succeededIds.length}/${targetIds.length})`,
                          details: `${syncResult.succeededIds.length} message(s) archivé(s), ${rollbackIds.length} échec(s) — règle ajoutée pour ${group.domain}`,
                          targetEmailIds: syncResult.succeededIds,
                        }
                      : a
                  )
            );
            showToast(
              syncResult.errorMessage ||
                'Erreur Gmail : impossible de désabonner, action annulée.'
            );
          } else {
            addDomainRuleIfMissing(group.domain, 'newsletter', 'archive');
            showToast(
              `Désabonné de ${group.senderName} (${targetIds.length} message${targetIds.length > 1 ? 's' : ''} archivé${targetIds.length > 1 ? 's' : ''}).`
            );
          }
        },
      });
    },
    [emails, isLiveGmail, settings.dryRunMode, detailEmail, addDomainRuleIfMissing, showToast]
  );

  const requestMarkSenderSpam = useCallback(
    (group: SenderGroup, timeWindow: CleanupTimeWindow = '30d') => {
      const targetIds = group.emails.map((e) => e.id);
      if (targetIds.length === 0) return;
      const periodText = getWindowPhrase(timeWindow);

      setConfirmModal({
        isOpen: true,
        title: `Signaler ${group.senderName} comme spam ?`,
        message: `Cet expéditeur vous a envoyé ${group.windowCount} message${group.windowCount > 1 ? 's' : ''} ${periodText}.`,
        confirmLabel: `Bloquer et supprimer (${targetIds.length})`,
        type: 'danger',
        affectedItems: group.emails.map((e) => e.subject || '(Sans objet)'),
        senderSummary: {
          senderName: group.senderName,
          senderEmail: group.senderEmail,
          countLabel: `${group.windowCount} message${group.windowCount > 1 ? 's' : ''}`,
          unreadLabel:
            group.unreadCount > 0
              ? `${group.unreadCount} non lu${group.unreadCount > 1 ? 's' : ''}`
              : 'tous lus',
          badgeLabel: 'Spam',
          badgeTone: 'spam',
          effects: [
            isLiveGmail
              ? `Signaler ${targetIds.length} message${targetIds.length > 1 ? 's' : ''} comme spam dans Gmail`
              : `Déplacer ${targetIds.length} message${targetIds.length > 1 ? 's' : ''} vers la Corbeille`,
            `Bloquer automatiquement les futurs e-mails de ${group.domain}`,
          ],
        },
        onConfirm: async () => {
          setConfirmModal((prev) => ({ ...prev, isOpen: false }));

          const previousSnapshots = emails
            .filter((e) => targetIds.includes(e.id))
            .map((e) => ({ ...e }));
          const inboxTargets = previousSnapshots.filter((e) => e.status === 'inbox');
          const unreadTargets = inboxTargets.filter((e) => !e.isRead).length;

          setEmails((prev) =>
            prev.map((e) =>
              targetIds.includes(e.id)
                ? { ...e, status: 'trashed', category: 'spam', spamConfidence: 0.99 }
                : e
            )
          );
          if (inboxTargets.length > 0) {
            setLabelCounts((prev) =>
              applyLocalCountDelta(prev, {
                inboxTotal: -inboxTargets.length,
                inboxUnread: -unreadTargets,
                trashTotal: inboxTargets.length,
              })
            );
          }
          if (detailEmail && targetIds.includes(detailEmail.id)) {
            setDetailEmail(null);
          }

          const record: AssistantActionRecord = {
            id: `spam-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString('fr-FR', {
              hour: '2-digit',
              minute: '2-digit',
            }),
            type: 'trash_spam',
            title: `Spam bloqué : ${group.senderName}`,
            details: `${targetIds.length} message(s) écarté(s) et domaine ${group.domain} bloqué`,
            targetEmailIds: targetIds,
            isUndone: false,
            canUndo: true,
          };
          setActions((prev) => [record, ...prev]);

          const token = getCachedAccessToken();
          const syncResult = await executeManualMarkSpamEmails(targetIds, {
            accessToken: token,
            isLiveGmail,
            dryRunMode: settings.dryRunMode,
          }).catch((err) => {
            console.error('Manual Gmail spam failed:', err);
            return {
              syncedWithGmail: false,
              simulated: false as const,
              succeededIds: [] as string[],
              failedIds: targetIds,
              errorMessage:
                err instanceof Error
                  ? `Impossible de signaler comme spam dans Gmail (${err.message}) — action annulée.`
                  : 'Impossible de signaler comme spam dans Gmail — action annulée.',
            };
          });

          if (syncResult.simulated && syncResult.simulationNotice) {
            addDomainRuleIfMissing(group.domain, 'spam', 'delete');
            showToast(syncResult.simulationNotice);
          } else if (!syncResult.syncedWithGmail) {
            const rollbackIds =
              syncResult.failedIds.length > 0 ? syncResult.failedIds : targetIds;
            const rollbackSet = new Set(rollbackIds);
            const failedInbox = previousSnapshots.filter(
              (e) => rollbackSet.has(e.id) && e.status === 'inbox'
            );
            const failedUnread = failedInbox.filter((e) => !e.isRead).length;

            setEmails((prev) =>
              rollbackFailedManualEmails(prev, previousSnapshots, rollbackIds)
            );
            if (failedInbox.length > 0) {
              setLabelCounts((prev) =>
                applyLocalCountDelta(prev, {
                  inboxTotal: failedInbox.length,
                  inboxUnread: failedUnread,
                  trashTotal: -failedInbox.length,
                })
              );
            }
            if (syncResult.succeededIds.length > 0) {
              addDomainRuleIfMissing(group.domain, 'spam', 'delete');
            }
            setActions((prev) =>
              syncResult.succeededIds.length === 0
                ? prev.filter((a) => a.id !== record.id)
                : prev.map((a) =>
                    a.id === record.id
                      ? {
                          ...a,
                          title: `Spam bloqué : ${group.senderName} (${syncResult.succeededIds.length}/${targetIds.length})`,
                          details: `${syncResult.succeededIds.length} message(s) écarté(s), ${rollbackIds.length} échec(s) — domaine ${group.domain} bloqué`,
                          targetEmailIds: syncResult.succeededIds,
                        }
                      : a
                  )
            );
            showToast(
              syncResult.errorMessage ||
                'Erreur Gmail : impossible de signaler comme spam, action annulée.'
            );
          } else {
            addDomainRuleIfMissing(group.domain, 'spam', 'delete');
            showToast(
              `${group.senderName} signalé comme spam (${targetIds.length} message${targetIds.length > 1 ? 's' : ''} supprimé${targetIds.length > 1 ? 's' : ''}).`
            );
          }
        },
      });
    },
    [emails, isLiveGmail, settings.dryRunMode, detailEmail, addDomainRuleIfMissing, showToast]
  );

  const handleRestoreFromTrash = useCallback(
    async (emailId: string) => {
      const target = emails.find((e) => e.id === emailId);
      const previousSnapshot = target ? { ...target } : null;

      setEmails((prev) =>
        prev.map((e) => (e.id === emailId ? { ...e, status: 'inbox' } : e))
      );
      if (target && target.status === 'trashed') {
        setLabelCounts((prev) =>
          applyLocalCountDelta(prev, {
            trashTotal: -1,
            inboxTotal: 1,
            inboxUnread: target.isRead ? 0 : 1,
          })
        );
      }

      const token = getCachedAccessToken();
      const syncResult = await executeManualRestoreEmail(emailId, {
        accessToken: token,
        isLiveGmail,
        dryRunMode: settings.dryRunMode,
      }).catch((err) => {
        console.error('Manual Gmail restore failed:', err);
        return {
          syncedWithGmail: false,
          simulated: false as const,
          succeededIds: [] as string[],
          failedIds: [emailId],
          errorMessage:
            err instanceof Error
              ? `Impossible de restaurer dans Gmail (${err.message}) — action annulée.`
              : 'Impossible de restaurer dans Gmail — action annulée.',
        };
      });

      if (syncResult.simulated && syncResult.simulationNotice) {
        showToast(syncResult.simulationNotice);
      } else if (!syncResult.syncedWithGmail) {
        if (previousSnapshot) {
          setEmails((prev) =>
            rollbackFailedManualEmails(prev, [previousSnapshot], [emailId])
          );
          const restoreRollbackDelta =
            computeRestoreCountRollbackDelta(previousSnapshot);
          if (Object.keys(restoreRollbackDelta).length > 0) {
            setLabelCounts((prev) =>
              applyLocalCountDelta(prev, restoreRollbackDelta)
            );
          }
        }
        showToast(
          syncResult.errorMessage ||
            'Erreur Gmail : impossible de restaurer le message, action annulée.'
        );
      } else {
        showToast('Message restauré dans la boîte de réception.');
      }
    },
    [emails, isLiveGmail, settings.dryRunMode, showToast]
  );

  const handleToggleUnread = useCallback(
    (emailId: string) => {
      const target = emails.find((e) => e.id === emailId);
      setEmails((prev) =>
        prev.map((e) => (e.id === emailId ? { ...e, isRead: !e.isRead } : e))
      );
      if (target && target.status === 'inbox') {
        setLabelCounts((prev) =>
          applyLocalCountDelta(prev, {
            inboxUnread: target.isRead ? 1 : -1,
          })
        );
      }
    },
    [emails]
  );

  const handleBulkArchive = useCallback(
    (emailIds: string[]) => {
      const previousSnapshots = emails
        .filter((e) => emailIds.includes(e.id))
        .map((e) => ({ ...e }));
      const archivedTargets = previousSnapshots.filter((e) => e.status === 'inbox');
      const unreadArchived = archivedTargets.filter((e) => !e.isRead).length;

      setEmails((prev) =>
        prev.map((e) => (emailIds.includes(e.id) ? { ...e, status: 'archived' } : e))
      );
      if (archivedTargets.length > 0) {
        setLabelCounts((prev) =>
          applyLocalCountDelta(prev, {
            inboxTotal: -archivedTargets.length,
            inboxUnread: -unreadArchived,
          })
        );
      }
      if (detailEmail && emailIds.includes(detailEmail.id)) {
        setDetailEmail(null);
      }

      const record: AssistantActionRecord = {
        id: `archive-${Date.now()}`,
        timestamp: new Date().toLocaleTimeString('fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        type: 'archive_newsletter',
        title: `Archivage de ${emailIds.length} message(s)`,
        details: 'Retiré de la boîte de réception.',
        targetEmailIds: emailIds,
        isUndone: false,
        canUndo: true,
      };
      setActions((prev) => [record, ...prev]);

      const rollbackArchive = (
        rollbackIds: string[],
        succeededIds: string[],
        errorMessage?: string
      ) => {
        const rollbackDelta = computeArchiveCountRollbackDelta(
          previousSnapshots,
          rollbackIds
        );

        setEmails((prev) =>
          rollbackFailedManualEmails(prev, previousSnapshots, rollbackIds)
        );
        if ((rollbackDelta.inboxTotal || 0) > 0) {
          setLabelCounts((prev) => applyLocalCountDelta(prev, rollbackDelta));
        }
        setActions((prev) =>
          succeededIds.length === 0
            ? prev.filter((a) => a.id !== record.id)
            : prev.map((a) =>
                a.id === record.id
                  ? {
                      ...a,
                      title: `Archivage de ${succeededIds.length} message(s)`,
                      details: `${succeededIds.length} retiré(s) de la boîte de réception (${rollbackIds.length} échec${rollbackIds.length > 1 ? 's' : ''}).`,
                      targetEmailIds: succeededIds,
                    }
                  : a
              )
        );
        showToast(
          errorMessage || "Erreur Gmail : impossible d'archiver, action annulée."
        );
      };

      const token = getCachedAccessToken();
      executeManualArchiveEmails(emailIds, {
        accessToken: token,
        isLiveGmail,
        dryRunMode: settings.dryRunMode,
      })
        .then((syncResult) => {
          if (syncResult.simulated && syncResult.simulationNotice) {
            showToast(syncResult.simulationNotice);
          } else if (!syncResult.syncedWithGmail) {
            const rollbackIds =
              syncResult.failedIds.length > 0 ? syncResult.failedIds : emailIds;
            rollbackArchive(rollbackIds, syncResult.succeededIds, syncResult.errorMessage);
          } else {
            showToast(`${emailIds.length} message(s) archivé(s).`);
          }
        })
        .catch((err) => {
          console.error('Manual Gmail archive failed:', err);
          rollbackArchive(
            emailIds,
            [],
            err instanceof Error
              ? `Impossible d'archiver dans Gmail (${err.message}) — action annulée.`
              : "Impossible d'archiver dans Gmail — action annulée."
          );
        });
    },
    [emails, isLiveGmail, settings.dryRunMode, showToast, detailEmail]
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
      prev.map((e) =>
        e.id === emailId
          ? { ...e, status: 'replied', isRead: true, category: 'general' }
          : e
      )
    );

    const record: AssistantActionRecord = {
      id: `send-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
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
        targetEmail.threadId,
        {
          inReplyTo: targetEmail.rfcMessageId,
          references: targetEmail.references,
        }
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

    const draftMessage: EmailMessage = {
      id: `draft-${Date.now()}`,
      threadId: targetEmail.threadId,
      senderName: user?.displayName || 'Moi (Brouillon)',
      senderEmail: user?.email || '',
      recipientEmail: targetEmail.senderEmail,
      subject: targetEmail.subject.startsWith('Re:')
        ? targetEmail.subject
        : `Re: ${targetEmail.subject}`,
      snippet: replyText.slice(0, 140),
      body: replyText,
      date: new Date().toISOString(),
      isRead: true,
      isStarred: false,
      priority: 'fyi',
      category: 'general',
      tags: ['Brouillon'],
      status: 'draft',
    };
    setEmails((prev) => [draftMessage, ...prev]);
    setLabelCounts((prev) => applyLocalCountDelta(prev, { draftTotal: 1 }));

    const token = getCachedAccessToken();
    if (token && isLiveGmail) {
      try {
        const created = await createGmailDraft(
          token,
          targetEmail.senderEmail,
          targetEmail.subject,
          replyText,
          targetEmail.threadId,
          {
            inReplyTo: targetEmail.rfcMessageId,
            references: targetEmail.references,
          }
        );
        if (created?.id) {
          setEmails((prev) =>
            prev.map((e) =>
              e.id === draftMessage.id ? { ...e, gmailDraftId: created.id } : e
            )
          );
        }
        showToast(`Brouillon enregistré dans Gmail pour ${targetEmail.senderName}`);
      } catch {
        showToast("Impossible d'enregistrer le brouillon dans Gmail.");
      }
    } else {
      showToast(`Brouillon enregistré pour ${targetEmail.senderName}`);
    }
  };

  // Real Compose Modal handlers
  const handleSendNewMessage = (payload: ComposeMessagePayload) => {
    const sentId = `sent-${Date.now()}`;
    const newEmail: EmailMessage = {
      id: sentId,
      threadId: `thread-${sentId}`,
      senderName: user?.displayName || 'Moi',
      senderEmail: user?.email || '',
      recipientEmail: payload.to,
      subject: payload.subject,
      snippet: payload.body.slice(0, 140),
      body: payload.body,
      date: new Date().toISOString(),
      isRead: true,
      isStarred: false,
      priority: 'fyi',
      category: 'general',
      tags: ['Envoyé'],
      status: 'sent',
    };

    setEmails((prev) => [newEmail, ...prev]);
    setLabelCounts((prev) =>
      applyLocalCountDelta(prev, { sentTotal: 1, profileMessagesTotal: 1 })
    );

    const record: AssistantActionRecord = {
      id: `compose-send-${Date.now()}`,
      timestamp: new Date().toLocaleTimeString('fr-FR', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      type: 'send_reply',
      title: `Message envoyé à ${payload.to}`,
      details: payload.subject,
      targetEmailIds: [sentId],
      isUndone: false,
      canUndo: false,
    };
    setActions((prev) => [record, ...prev]);

    const token = getCachedAccessToken();
    if (token && isLiveGmail) {
      sendGmailMessage(token, payload.to, payload.subject, payload.body)
        .then(() => showToast(`Message envoyé à ${payload.to}`))
        .catch((err) => showToast(`Erreur d'envoi Gmail : ${err.message || 'Échec'}`));
    } else {
      showToast(`Message envoyé à ${payload.to}`);
    }
  };

  const handleSaveNewDraft = (payload: ComposeMessagePayload) => {
    const draftId = `draft-${Date.now()}`;
    const newDraft: EmailMessage = {
      id: draftId,
      threadId: `thread-${draftId}`,
      senderName: user?.displayName || 'Moi (Brouillon)',
      senderEmail: user?.email || '',
      recipientEmail: payload.to,
      subject: payload.subject,
      snippet: payload.body.slice(0, 140),
      body: payload.body,
      date: new Date().toISOString(),
      isRead: true,
      isStarred: false,
      priority: 'fyi',
      category: 'general',
      tags: ['Brouillon'],
      status: 'draft',
    };

    setEmails((prev) => [newDraft, ...prev]);
    setLabelCounts((prev) => applyLocalCountDelta(prev, { draftTotal: 1 }));

    const token = getCachedAccessToken();
    if (token && isLiveGmail && payload.to) {
      createGmailDraft(token, payload.to, payload.subject, payload.body)
        .then((created) => {
          if (created?.id) {
            setEmails((prev) =>
              prev.map((e) =>
                e.id === draftId ? { ...e, gmailDraftId: created.id } : e
              )
            );
          }
          showToast('Brouillon enregistré dans Gmail.');
        })
        .catch(() => showToast('Brouillon enregistré localement.'));
    } else {
      showToast('Brouillon enregistré dans le dossier Brouillons.');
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

  // Automatically fetch Drafts, Sent, or Trash on first click while connected to Gmail
  useEffect(() => {
    if (!isLiveGmail) return;
    if (activeTab !== 'drafts' && activeTab !== 'sent' && activeTab !== 'trash') return;
    const state = folderPagination[activeTab];
    if (!state.hasLoaded && !state.isLoading && !state.error) {
      loadGmailFolder(activeTab, undefined, undefined, {
        refreshCounts: false,
        silentToast: true,
      });
    }
  }, [activeTab, isLiveGmail, folderPagination, loadGmailFolder]);

  // Reset selected row when changing tab
  const handleTabChange = useCallback((tab: SidebarTab) => {
    setActiveTab(tab);
    setSelectedIndex(-1);
    setDetailEmail(null);
  }, []);

  const handleCategoryChange = useCallback((cat: string) => {
    setCategoryFilter(cat);
    setSelectedIndex(-1);
    setDetailEmail(null);
  }, []);

  // Counts & Filtered lists
  const activeInboxEmails = useMemo(
    () => emails.filter((e) => e.status === 'inbox'),
    [emails]
  );

  const urgentCount = useMemo(
    () =>
      activeInboxEmails.filter(
        (e) =>
          e.priority === 'urgent' ||
          e.category === 'urgent_action' ||
          e.category === 'needs_reply'
      ).length,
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
    () =>
      activeInboxEmails.filter((e) => e.category === 'icloud' || e.isIcloudForward)
        .length,
    [activeInboxEmails]
  );

  const infoCount = useMemo(
    () =>
      activeInboxEmails.filter(
        (e) => e.category === 'info' || e.category === 'notification'
      ).length,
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

  const replyDeskCount = useMemo(
    () =>
      activeInboxEmails.filter(
        (e) =>
          e.category === 'needs_reply' ||
          e.category === 'urgent_action' ||
          e.suggestedAction === 'reply'
      ).length,
    [activeInboxEmails]
  );

  const draftsFolderCount = useMemo(
    () => emails.filter((e) => e.status === 'draft').length,
    [emails]
  );

  const sentCount = useMemo(
    () => emails.filter((e) => e.status === 'sent' || e.status === 'replied').length,
    [emails]
  );

  const trashCount = useMemo(
    () => emails.filter((e) => e.status === 'trashed').length,
    [emails]
  );

  const localUnreadCount = useMemo(
    () => activeInboxEmails.filter((e) => !e.isRead).length,
    [activeInboxEmails]
  );

  const sidebarCounts = useMemo(
    () =>
      resolveSidebarCounts({
        labelCounts,
        localCounts: {
          inboxTotal: activeInboxEmails.length,
          inboxUnread: localUnreadCount,
          trashTotal: trashCount,
          draftTotal: draftsFolderCount,
          sentTotal: sentCount,
          spamTotal: spamCount,
          assura: assuraCount,
          yuh: yuhCount,
          icloud: icloudCount,
          info: infoCount,
          pubsAndSpams: spamCount + newsletterCount,
        },
        hasCompletedAiSort,
      }),
    [
      labelCounts,
      activeInboxEmails.length,
      localUnreadCount,
      trashCount,
      draftsFolderCount,
      sentCount,
      spamCount,
      assuraCount,
      yuhCount,
      icloudCount,
      infoCount,
      newsletterCount,
      hasCompletedAiSort,
    ]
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
      list = activeInboxEmails.filter(
        (e) =>
          e.priority === 'urgent' ||
          e.category === 'urgent_action' ||
          e.category === 'needs_reply'
      );
    } else if (categoryFilter === 'assura') {
      list = activeInboxEmails.filter((e) => e.category === 'assura');
    } else if (categoryFilter === 'yuh') {
      list = activeInboxEmails.filter((e) => e.category === 'yuh');
    } else if (categoryFilter === 'icloud') {
      list = activeInboxEmails.filter(
        (e) => e.category === 'icloud' || e.isIcloudForward
      );
    } else if (categoryFilter === 'info') {
      list = activeInboxEmails.filter(
        (e) => e.category === 'info' || e.category === 'notification'
      );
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

  // Close reader if currently opened index is no longer in displayedEmails
  useEffect(() => {
    if (selectedIndex >= displayedEmails.length) {
      setSelectedIndex(-1);
    }
  }, [displayedEmails.length, selectedIndex]);

  const currentSelectedEmail =
    selectedIndex >= 0 ? displayedEmails[selectedIndex] || null : null;

  // Lazy-load full MIME body + attachments on open (with in-memory cache in gmail.ts)
  const openedEmailForBody = currentSelectedEmail || detailEmail;
  useEffect(() => {
    if (!isLiveGmail || !openedEmailForBody || openedEmailForBody.isBodyLoaded) return;
    const accessToken = getCachedAccessToken();
    if (!accessToken) return;
    const targetId = openedEmailForBody.id;
    if (loadingBodyIdsRef.current.has(targetId)) return;

    let cancelled = false;
    loadingBodyIdsRef.current.add(targetId);
    setLoadingBodyId(targetId);

    fetchGmailMessageFull(accessToken, targetId, openedEmailForBody.gmailDraftId)
      .then((full) => {
        if (cancelled) return;
        setEmails((prev) =>
          prev.map((e) =>
            e.id === targetId
              ? {
                  ...e,
                  body: full.body || e.body,
                  attachments: full.attachments ?? e.attachments,
                  rfcMessageId: full.rfcMessageId || e.rfcMessageId,
                  references: full.references || e.references,
                  isBodyLoaded: true,
                }
              : e
          )
        );
        setDetailEmail((prev) =>
          prev && prev.id === targetId
            ? {
                ...prev,
                body: full.body || prev.body,
                attachments: full.attachments ?? prev.attachments,
                rfcMessageId: full.rfcMessageId || prev.rfcMessageId,
                references: full.references || prev.references,
                isBodyLoaded: true,
              }
            : prev
        );
      })
      .catch((err) => {
        console.warn(`Failed to load full message body (${targetId}):`, err);
      })
      .finally(() => {
        loadingBodyIdsRef.current.delete(targetId);
        if (!cancelled) {
          setLoadingBodyId((curr) => (curr === targetId ? null : curr));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isLiveGmail, openedEmailForBody]);

  // Right-side drawer openers (mutually exclusive, never closing ComposeModal at z-50)
  const openSettingsDrawer = useCallback(() => {
    setIsLogOpen(false);
    setIsShortcutsOpen(false);
    setIsSettingsOpen(true);
  }, []);

  const openActivityLogDrawer = useCallback(() => {
    setIsSettingsOpen(false);
    setIsShortcutsOpen(false);
    setIsLogOpen(true);
  }, []);

  const openShortcutsDrawer = useCallback(() => {
    setIsSettingsOpen(false);
    setIsLogOpen(false);
    setIsShortcutsOpen(true);
  }, []);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      const isInput =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        (target instanceof HTMLElement &&
          (target.isContentEditable || target.getAttribute('contenteditable') === 'true'));

      if (isInput) {
        if (e.key === 'Escape' && target instanceof HTMLElement) target.blur();
        return;
      }

      if (confirmModal.isOpen || isSettingsOpen || isLogOpen) return;

      const hasTextSelection = Boolean(window.getSelection?.()?.toString().trim());
      const action = resolveGlobalShortcut({
        key: e.key,
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
        shiftKey: e.shiftKey,
        hasTextSelection,
      });
      if (!action) return;

      // While the shortcuts drawer is open, only ? (toggle) and Escape (close) are active
      if (isShortcutsOpen && action !== 'toggle_shortcuts' && action !== 'escape') {
        return;
      }

      switch (action) {
        case 'toggle_shortcuts':
          e.preventDefault();
          setIsSettingsOpen(false);
          setIsLogOpen(false);
          setIsShortcutsOpen((prev) => !prev);
          return;
        case 'compose_new':
          e.preventDefault();
          setIsComposeOpen(true);
          return;
        case 'escape':
          if (isShortcutsOpen) {
            setIsShortcutsOpen(false);
            return;
          }
          if (currentSelectedEmail) {
            setSelectedIndex(-1);
            setDetailEmail(null);
            return;
          }
          if (searchQuery) {
            setSearchQuery('');
            return;
          }
          return;
        case 'focus_search':
          e.preventDefault();
          setActiveTab('inbox');
          setTimeout(() => inboxListRef.current?.focusSearch(), 50);
          return;
        case 'select_next':
          if (displayedEmails.length === 0) return;
          e.preventDefault();
          setSelectedIndex((prev) =>
            prev < 0 ? 0 : Math.min(displayedEmails.length - 1, prev + 1)
          );
          return;
        case 'select_prev':
          if (displayedEmails.length === 0 || selectedIndex < 0) return;
          e.preventDefault();
          setSelectedIndex((prev) => Math.max(0, prev - 1));
          return;
        case 'archive_selected':
          if (currentSelectedEmail && currentSelectedEmail.status === 'inbox') {
            e.preventDefault();
            handleSingleArchive(currentSelectedEmail.id);
          }
          return;
        case 'trash_selected':
          if (currentSelectedEmail && currentSelectedEmail.status !== 'trashed') {
            e.preventDefault();
            requestTrashEmails([currentSelectedEmail.id]);
          }
          return;
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [
    displayedEmails,
    selectedIndex,
    currentSelectedEmail,
    confirmModal.isOpen,
    isSettingsOpen,
    isLogOpen,
    isComposeOpen,
    isShortcutsOpen,
    searchQuery,
    handleSingleArchive,
    requestTrashEmails,
  ]);

  const userName = user?.displayName?.trim().split(/\s+/)[0] || '';
  const digest = useMemo(
    () => generateMorningDigest(emails, userName),
    [emails, userName]
  );

  return (
    <div className="h-screen bg-white text-neutral-900 font-sans antialiased flex flex-col selection:bg-blue-100 selection:text-blue-900 overflow-hidden">
      {/* Header */}
      <Header
        user={user}
        isAuthLoading={isAuthLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onRefresh={handleRefresh}
        isRefreshing={isRefreshing}
        onOpenActivityLog={openActivityLogDrawer}
        actionCount={actions.filter((a) => !a.isUndone).length}
        onOpenShortcuts={openShortcutsDrawer}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
        onComposeNew={() => setIsComposeOpen(true)}
      />

      {/* Non-blocking Auth Notice Banner */}
      {authNotice && (
        <div
          role="alert"
          className="border-b border-blue-200 bg-blue-50/90 px-4 py-2.5 text-[13px] text-neutral-800 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertCircle className="h-4 w-4 text-blue-600 shrink-0" />
            <span className="leading-snug">{authNotice.message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {authNotice.suggestNewTab && typeof window !== 'undefined' && (
              <a
                href={window.location.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Ouvrir dans un nouvel onglet</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isAuthLoading}
              className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-100 transition-colors disabled:opacity-60"
            >
              Réessayer
            </button>
            <button
              type="button"
              onClick={() => setAuthNotice(null)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 hover:bg-blue-100 hover:text-neutral-900 transition-colors"
              aria-label="Fermer l'alerte de connexion"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Shell: 3 Columns Fluid */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Column 1: Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          categoryFilter={categoryFilter}
          onCategoryFilterChange={handleCategoryChange}
          unreadCount={sidebarCounts.inboxUnread}
          replyDeskCount={replyDeskCount}
          draftsFolderCount={sidebarCounts.draftTotal}
          sentCount={sidebarCounts.sentTotal}
          trashCount={sidebarCounts.trashTotal}
          urgentCount={urgentCount}
          totalActiveCount={sidebarCounts.allMessagesTotal}
          assuraCount={sidebarCounts.categories.assura}
          yuhCount={sidebarCounts.categories.yuh}
          icloudCount={sidebarCounts.categories.icloud}
          infoCount={sidebarCounts.categories.info}
          pubsAndSpamsCount={sidebarCounts.categories.pubsAndSpams}
          mode={mode}
          onToggleMode={handleToggleMode}
          minutesSaved={digest.minutesSaved}
          onRunAiSort={handleRunAiSort}
          onComposeNew={() => setIsComposeOpen(true)}
          onOpenSettings={openSettingsDrawer}
          aiSortStatus={aiSortStatus}
          onDismissAiSortStatus={() =>
            setAiSortStatus({
              phase: 'idle',
              processed: 0,
              total: 0,
              rulesAppliedCount: 0,
              aiClassifiedCount: 0,
              source: 'idle',
              message: '',
            })
          }
          isLiveGmail={isLiveGmail}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        {/* Content Workspace / Columns 2 & 3 */}
        <main className="flex-1 flex min-h-0 min-w-0 overflow-hidden bg-white">
          {(activeTab === 'inbox' ||
            activeTab === 'drafts' ||
            activeTab === 'sent' ||
            activeTab === 'trash') && (
            <>
              {/* Column 2: Email List */}
              <InboxListView
                ref={inboxListRef}
                emails={displayedEmails}
                allActiveCount={activeInboxEmails.length}
                activeTab={activeTab}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onClearSearch={() => setSearchQuery('')}
                currentSort={currentSort}
                onSortChange={setCurrentSort}
                categoryFilter={categoryFilter}
                onCategoryFilterChange={handleCategoryChange}
                selectedIndex={selectedIndex}
                onSelectIndex={setSelectedIndex}
                onSelectEmail={(email) => {
                  setDetailEmail(email);
                  if (!email.isRead) {
                    setEmails((prev) =>
                      prev.map((e) => (e.id === email.id ? { ...e, isRead: true } : e))
                    );
                    if (email.status === 'inbox') {
                      setLabelCounts((prev) =>
                        applyLocalCountDelta(prev, { inboxUnread: -1 })
                      );
                    }
                  }
                }}
                isAuthenticated={Boolean(user)}
                isAuthLoading={isAuthLoading}
                onSignIn={handleSignIn}
                onBulkCleanJunk={() => handleTabChange('cleanup')}
                junkCount={newsletterCount + spamCount}
                density={previewListDensity ?? settings.listDensity ?? 'comfortable'}
                isReaderOpen={Boolean(currentSelectedEmail)}
                gmailMessagesTotal={getFolderGmailTotal(
                  isGmailFolderTab(activeTab) ? activeTab : 'inbox',
                  labelCounts
                )}
                isLoadingFolder={
                  folderPagination[isGmailFolderTab(activeTab) ? activeTab : 'inbox'].isLoading
                }
                folderError={
                  folderPagination[isGmailFolderTab(activeTab) ? activeTab : 'inbox'].error
                }
                onRetryLoadFolder={() => {
                  const targetFolder = isGmailFolderTab(activeTab) ? activeTab : 'inbox';
                  loadGmailFolder(targetFolder, undefined, searchQuery || undefined, {
                    refreshCounts: false,
                    silentToast: true,
                  });
                }}
                hasMore={Boolean(
                  isLiveGmail &&
                    folderPagination[isGmailFolderTab(activeTab) ? activeTab : 'inbox']
                      .nextPageToken
                )}
                isLoadingMore={
                  folderPagination[isGmailFolderTab(activeTab) ? activeTab : 'inbox']
                    .isLoadingMore
                }
                onLoadMore={() =>
                  handleLoadMoreFolder(isGmailFolderTab(activeTab) ? activeTab : 'inbox')
                }
              />

              {/* Column 3: Reader & AI Draft Panel — opens only when an email is clicked */}
              {currentSelectedEmail && (
                <div className="hidden md:flex flex-1 min-w-0 overflow-hidden bg-white">
                  <EmailReaderPanel
                    email={currentSelectedEmail}
                    senderStats={getSenderStatsForEmail(
                      emails,
                      currentSelectedEmail,
                      '30d'
                    )}
                    onClose={() => {
                      setSelectedIndex(-1);
                      setDetailEmail(null);
                    }}
                    onArchive={handleSingleArchive}
                    onTrash={(id) => requestTrashEmails([id])}
                    onRestore={handleRestoreFromTrash}
                    onToggleUnread={handleToggleUnread}
                    onUnsubscribeSender={(group) => requestUnsubscribeSender(group, '30d')}
                    onMarkSenderSpam={(group) => requestMarkSenderSpam(group, '30d')}
                    onSendReply={requestSendReply}
                    onSaveDraft={handleSaveDraft}
                    onDownloadAttachment={handleDownloadAttachment}
                    isBodyLoading={loadingBodyId === currentSelectedEmail.id}
                    showToast={showToast}
                  />
                </div>
              )}
            </>
          )}

          {activeTab === 'digest' && (
            <div className="flex-1 overflow-y-auto p-6 lg:p-8 bg-white">
              <div className="max-w-4xl mx-auto">
                <MorningDigestCard
                  digest={digest}
                  isAuthenticated={Boolean(user)}
                  isAuthLoading={isAuthLoading}
                  onSignIn={handleSignIn}
                  onOpenReplyDesk={(emailId) => {
                    if (emailId) setSelectedReplyEmailId(emailId);
                    handleTabChange('replydesk');
                  }}
                  onOpenCleanup={() => handleTabChange('cleanup')}
                  onOpenInbox={() => handleTabChange('inbox')}
                  onSelectEmail={(e) => setDetailEmail(e)}
                  emails={emails}
                  onMarkDone={(id) => {
                    setEmails((prev) =>
                      prev.map((e) =>
                        e.id === id ? { ...e, isRead: true, category: 'general' } : e
                      )
                    );
                  }}
                />
              </div>
            </div>
          )}

          {activeTab === 'cleanup' && (
            <div className="flex-1 overflow-y-auto p-6 lg:p-8 bg-white">
              <div className="max-w-5xl mx-auto space-y-5">
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-neutral-900">
                    Expéditeurs, Spams & Désabonnements
                  </h1>
                  <p className="mt-1 text-[13px] text-neutral-500">
                    Visualisez combien de messages chaque expéditeur vous envoie sur la période choisie pour vous désabonner ou bloquer en un coup d&apos;œil.
                  </p>
                </div>
                <InboxCleanupView
                  emails={emails}
                  isAuthenticated={Boolean(user)}
                  isAuthLoading={isAuthLoading}
                  onSignIn={handleSignIn}
                  onUnsubscribeSender={requestUnsubscribeSender}
                  onMarkSenderSpam={requestMarkSenderSpam}
                  onBulkTrash={(ids, senderGroup) => requestTrashEmails(ids, senderGroup)}
                  onBulkArchive={(ids) => handleBulkArchive(ids)}
                  onSingleTrash={(id) => requestTrashEmails([id])}
                  onSingleArchive={(id) => handleSingleArchive(id)}
                  onSelectEmail={(e) => setDetailEmail(e)}
                />
              </div>
            </div>
          )}

          {activeTab === 'replydesk' && (
            <div className="flex-1 overflow-y-auto px-4 lg:px-6 py-5 bg-white">
              <div className="w-full space-y-5">
                <div>
                  <h1 className="text-xl font-bold tracking-tight text-neutral-900">
                    Réponses Express
                  </h1>
                  <p className="mt-1 text-[13px] text-neutral-500">
                    Relisez, ajustez le ton et envoyez vos réponses préparées.
                  </p>
                </div>
                <ReplyDeskView
                  emails={emails}
                  initialSelectedEmailId={selectedReplyEmailId}
                  onSendReply={requestSendReply}
                  onSaveDraft={handleSaveDraft}
                  onSkipReply={(id) => {
                    setEmails((prev) =>
                      prev.map((e) =>
                        e.id === id ? { ...e, category: 'general', isRead: true } : e
                      )
                    );
                    showToast('Message retiré de la file.');
                  }}
                />
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Real Blank Message Composer */}
      <ComposeModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
        onSend={handleSendNewMessage}
        onSaveDraft={handleSaveNewDraft}
        senderEmail={user?.email || undefined}
        isAuthenticated={Boolean(user)}
        isAuthLoading={isAuthLoading}
        onSignIn={handleSignIn}
      />

      {/* Email Detail Modal (Mobile inbox or Desktop preview from Cleanup/Digest) */}
      <EmailDetailModal
        email={detailEmail}
        isOpen={
          Boolean(detailEmail) &&
          (activeTab === 'cleanup' ||
            activeTab === 'digest' ||
            (typeof window !== 'undefined' && window.innerWidth < 768))
        }
        onClose={() => setDetailEmail(null)}
        onReply={(id) => {
          setSelectedReplyEmailId(id);
          handleTabChange('replydesk');
        }}
        onTrash={(id) => requestTrashEmails([id])}
        onArchive={(id) => handleSingleArchive(id)}
        onDownloadAttachment={handleDownloadAttachment}
        isBodyLoading={Boolean(detailEmail && loadingBodyId === detailEmail.id)}
      />

      {/* Mobile Quick Compose FAB */}
      {!isComposeOpen &&
        !isSettingsOpen &&
        !confirmModal.isOpen &&
        !isMobileMenuOpen &&
        !detailEmail && (
        <button
          type="button"
          onClick={() => setIsComposeOpen(true)}
          aria-label="Nouveau message"
          title="Nouveau message"
          className="md:hidden fixed bottom-5 right-5 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-lg shadow-blue-600/30 transition-all"
        >
          <PenSquare className="h-5 w-5" />
        </button>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 md:bottom-auto md:top-2.5 z-50 flex items-center gap-2.5 rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-2.5 text-[13px] font-medium text-neutral-100 shadow-xl max-w-[calc(100vw-2rem)]"
        >
          <Sparkles className="h-4 w-4 text-blue-400 shrink-0" />
          <span className="truncate">{toastMessage}</span>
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
        onClose={() => {
          setPreviewListDensity(null);
          setIsSettingsOpen(false);
        }}
        settings={settings}
        onSaveSettings={(next) => {
          setPreviewListDensity(null);
          setSettings(next);
        }}
        onPreviewDensityChange={setPreviewListDensity}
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
        senderSummary={confirmModal.senderSummary}
        onConfirm={confirmModal.onConfirm}
        onCancel={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
      />

      {/* Offline Connectivity Banner (only rendered when offline) */}
      <OfflineIndicator cachedCount={emails.length} />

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
