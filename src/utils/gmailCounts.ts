/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EmailMessage, GmailLabelCounts } from '../types';

export interface RawGmailProfile {
  messagesTotal?: number;
  threadsTotal?: number;
}

export interface RawGmailLabel {
  id?: string;
  messagesTotal?: number;
  messagesUnread?: number;
  threadsTotal?: number;
  threadsUnread?: number;
}

export interface LocalFolderAndCategoryCounts {
  inboxTotal: number;
  inboxUnread: number;
  trashTotal: number;
  draftTotal: number;
  sentTotal: number;
  spamTotal: number;
  assura: number;
  yuh: number;
  icloud: number;
  info: number;
  pubsAndSpams: number;
}

export interface ResolvedSidebarCounts {
  allMessagesTotal: number;
  inboxUnread: number;
  trashTotal: number;
  draftTotal: number;
  sentTotal: number;
  spamTotal: number;
  /** Category counts are `null` until at least one full AI sort has completed */
  categories: {
    assura: number | null;
    yuh: number | null;
    icloud: number | null;
    info: number | null;
    pubsAndSpams: number | null;
  };
}

function toSafeCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.floor(value);
}

/**
 * Parses Gmail users.getProfile + users.labels.get responses into a clean GmailLabelCounts record.
 */
export function parseGmailLabelCountsResponse(
  profile: RawGmailProfile | null | undefined,
  labels: {
    INBOX?: RawGmailLabel | null;
    TRASH?: RawGmailLabel | null;
    DRAFT?: RawGmailLabel | null;
    SENT?: RawGmailLabel | null;
    SPAM?: RawGmailLabel | null;
  }
): GmailLabelCounts {
  const inboxTotal = toSafeCount(labels.INBOX?.messagesTotal);
  const profileMessagesTotal = toSafeCount(profile?.messagesTotal) || inboxTotal;
  const profileThreadsTotal = toSafeCount(profile?.threadsTotal) || toSafeCount(labels.INBOX?.threadsTotal);

  return {
    profileMessagesTotal,
    profileThreadsTotal,
    inboxTotal,
    inboxUnread: toSafeCount(labels.INBOX?.messagesUnread),
    trashTotal: toSafeCount(labels.TRASH?.messagesTotal),
    draftTotal: toSafeCount(labels.DRAFT?.messagesTotal),
    sentTotal: toSafeCount(labels.SENT?.messagesTotal),
    spamTotal: toSafeCount(labels.SPAM?.messagesTotal),
  };
}

/**
 * Appends a new page of Gmail messages to the existing list while deduplicating by email.id.
 */
export function mergePaginatedEmails(
  existing: EmailMessage[],
  incoming: EmailMessage[]
): EmailMessage[] {
  if (incoming.length === 0) return existing;
  const seen = new Set(existing.map((m) => m.id));
  const additions = incoming.filter((m) => !seen.has(m.id));
  if (additions.length === 0) return existing;
  return [...existing, ...additions];
}

/**
 * Determines whether the scroll container is close enough to the bottom to prefetch the next page.
 */
export function shouldTriggerInfiniteLoad(params: {
  scrollTop: number;
  scrollHeight: number;
  clientHeight: number;
  thresholdPx?: number;
  hasMore: boolean;
  isLoadingMore: boolean;
}): boolean {
  const {
    scrollTop,
    scrollHeight,
    clientHeight,
    thresholdPx = 300,
    hasMore,
    isLoadingMore,
  } = params;

  if (!hasMore || isLoadingMore) return false;
  if (scrollHeight <= 0 || clientHeight <= 0) return false;

  const distanceToBottom = scrollHeight - scrollTop - clientHeight;
  return distanceToBottom <= thresholdPx;
}

/**
 * Formats an integer with French thin/non-breaking space grouping (e.g. 1248 -> "1 248").
 */
export function formatFrenchCount(count: number): string {
  return Math.max(0, Math.floor(count))
    .toLocaleString('fr-FR')
    .replace(/\u202f|\u00a0/g, ' ');
}

/**
 * Formats the list header counter:
 * - In "Tous les messages" (unfiltered inbox) with real Gmail total:
 *   - While pagination is still in progress (`hasMore`): "X chargés sur Y"
 *   - Once pagination has finished (`!hasMore`): "Y messages" (or "Y message")
 * - Otherwise (filtered, search active, or not connected to Gmail): "X message(s)"
 */
export function formatListCountLabel(params: {
  displayedCount: number;
  loadedInboxCount: number;
  gmailMessagesTotal?: number | null;
  hasMore: boolean;
  isUnfilteredAllInbox: boolean;
}): string {
  const {
    displayedCount,
    loadedInboxCount,
    gmailMessagesTotal,
    hasMore,
    isUnfilteredAllInbox,
  } = params;

  if (
    isUnfilteredAllInbox &&
    typeof gmailMessagesTotal === 'number' &&
    gmailMessagesTotal > 0
  ) {
    if (hasMore && loadedInboxCount < gmailMessagesTotal) {
      return `${formatFrenchCount(loadedInboxCount)} chargés sur ${formatFrenchCount(gmailMessagesTotal)}`;
    }
    return `${formatFrenchCount(gmailMessagesTotal)} message${gmailMessagesTotal > 1 ? 's' : ''}`;
  }

  return `${formatFrenchCount(displayedCount)} message${displayedCount > 1 ? 's' : ''}`;
}

/**
 * Resolves authoritative sidebar counters:
 * - Folder & unread counts come from real Gmail label counts when connected
 * - AI-only category counts are hidden (null -> rendered as "–") until a full AI sort has completed
 */
export function resolveSidebarCounts(params: {
  labelCounts: GmailLabelCounts | null;
  localCounts: LocalFolderAndCategoryCounts;
  hasCompletedAiSort: boolean;
}): ResolvedSidebarCounts {
  const { labelCounts, localCounts, hasCompletedAiSort } = params;

  return {
    allMessagesTotal: labelCounts
      ? labelCounts.profileMessagesTotal
      : localCounts.inboxTotal,
    inboxUnread: labelCounts ? labelCounts.inboxUnread : localCounts.inboxUnread,
    trashTotal: labelCounts ? labelCounts.trashTotal : localCounts.trashTotal,
    draftTotal: labelCounts ? labelCounts.draftTotal : localCounts.draftTotal,
    sentTotal: labelCounts ? labelCounts.sentTotal : localCounts.sentTotal,
    spamTotal: labelCounts ? labelCounts.spamTotal : localCounts.spamTotal,
    categories: hasCompletedAiSort
      ? {
          assura: localCounts.assura,
          yuh: localCounts.yuh,
          icloud: localCounts.icloud,
          info: localCounts.info,
          pubsAndSpams: localCounts.pubsAndSpams,
        }
      : {
          assura: null,
          yuh: null,
          icloud: null,
          info: null,
          pubsAndSpams: null,
        },
  };
}

/**
 * Applies an optimistic delta to cached GmailLabelCounts after local user actions
 * (read/unread, trash, restore, archive, send, draft), clamped at 0.
 */
export function applyLocalCountDelta(
  current: GmailLabelCounts | null,
  delta: Partial<GmailLabelCounts>
): GmailLabelCounts | null {
  if (!current) return null;
  return {
    profileMessagesTotal: Math.max(
      0,
      current.profileMessagesTotal + (delta.profileMessagesTotal || 0)
    ),
    profileThreadsTotal: Math.max(
      0,
      current.profileThreadsTotal + (delta.profileThreadsTotal || 0)
    ),
    inboxTotal: Math.max(0, current.inboxTotal + (delta.inboxTotal || 0)),
    inboxUnread: Math.max(0, current.inboxUnread + (delta.inboxUnread || 0)),
    trashTotal: Math.max(0, current.trashTotal + (delta.trashTotal || 0)),
    draftTotal: Math.max(0, current.draftTotal + (delta.draftTotal || 0)),
    sentTotal: Math.max(0, current.sentTotal + (delta.sentTotal || 0)),
    spamTotal: Math.max(0, current.spamTotal + (delta.spamTotal || 0)),
  };
}
