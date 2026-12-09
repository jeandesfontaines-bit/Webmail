/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EmailMessage } from '../types';

export type CleanupTimeWindow = '7d' | '30d' | 'all';
export type SenderGroupKind = 'spam' | 'newsletter' | 'automated' | 'personal';
export type CleanupFilterTab = 'actionable' | 'newsletter' | 'spam' | 'all';

export interface SenderGroup {
  senderKey: string;
  senderName: string;
  senderEmail: string;
  domain: string;
  kind: SenderGroupKind;
  totalCount: number;
  windowCount: number;
  unreadCount: number;
  latestDate: string;
  oldestDate: string;
  maxSpamConfidence: number;
  canUnsubscribe: boolean;
  listUnsubscribeHeader?: string;
  listUnsubscribePostHeader?: string;
  frequencyLabel: string;
  emails: EmailMessage[];
}

const MS_PER_DAY = 24 * 3600 * 1000;

export function getWindowDays(window: CleanupTimeWindow): number | null {
  if (window === '7d') return 7;
  if (window === '30d') return 30;
  return null;
}

export function getWindowPhrase(window: CleanupTimeWindow): string {
  if (window === '7d') return 'ces 7 derniers jours';
  if (window === '30d') return 'ces 30 derniers jours';
  return 'au total';
}

export function extractDomain(email: string): string {
  const clean = (email || '').trim().toLowerCase();
  const atIndex = clean.lastIndexOf('@');
  if (atIndex === -1) return clean;
  return clean.slice(atIndex + 1);
}

function classifySenderKind(emails: EmailMessage[]): {
  kind: SenderGroupKind;
  maxSpamConfidence: number;
  canUnsubscribe: boolean;
  listUnsubscribeHeader?: string;
  listUnsubscribePostHeader?: string;
} {
  let maxSpamConfidence = 0;
  let spamVotes = 0;
  let newsletterVotes = 0;
  let automatedVotes = 0;
  let listUnsubscribeHeader: string | undefined;
  let listUnsubscribePostHeader: string | undefined;

  for (const e of emails) {
    const conf = e.spamConfidence ?? 0;
    if (conf > maxSpamConfidence) maxSpamConfidence = conf;
    if (e.listUnsubscribe && !listUnsubscribeHeader) {
      listUnsubscribeHeader = e.listUnsubscribe;
      listUnsubscribePostHeader = e.listUnsubscribePost;
    }

    if (e.category === 'spam' || conf >= 0.75) {
      spamVotes++;
    } else if (e.category === 'newsletter' || Boolean(e.listUnsubscribe)) {
      newsletterVotes++;
    } else if (
      e.category === 'notification' ||
      e.category === 'info' ||
      e.category === 'assura' ||
      e.category === 'yuh'
    ) {
      automatedVotes++;
    }
  }

  let kind: SenderGroupKind = 'personal';
  if (spamVotes > 0) {
    kind = 'spam';
  } else if (newsletterVotes > 0) {
    kind = 'newsletter';
  } else if (automatedVotes > 0) {
    kind = 'automated';
  }

  const canUnsubscribe =
    Boolean(listUnsubscribeHeader) || kind === 'newsletter';

  return {
    kind,
    maxSpamConfidence,
    canUnsubscribe,
    listUnsubscribeHeader,
    listUnsubscribePostHeader,
  };
}

function formatFrequencyLabel(
  windowCount: number,
  window: CleanupTimeWindow
): string {
  const plural = windowCount > 1 ? 'messages' : 'message';
  if (window === '7d') {
    return `${windowCount} ${plural} / 7 j.`;
  }
  if (window === '30d') {
    return `${windowCount} ${plural} / 30 j.`;
  }
  return `${windowCount} ${plural} au total`;
}

/**
 * Groups inbox emails by sender with message counts & unread metrics over a time window,
 * inspired by Apple Mail's sender-centric management.
 */
export function groupEmailsBySender(
  emails: EmailMessage[],
  timeWindow: CleanupTimeWindow = '30d',
  nowMs: number = Date.now()
): SenderGroup[] {
  const active = emails.filter((e) => e.status === 'inbox');
  const windowDays = getWindowDays(timeWindow);
  const cutoffMs = windowDays !== null ? nowMs - windowDays * MS_PER_DAY : null;

  const map = new Map<string, EmailMessage[]>();
  for (const email of active) {
    const key = (email.senderEmail || email.senderName || email.id)
      .trim()
      .toLowerCase();
    const list = map.get(key) || [];
    list.push(email);
    map.set(key, list);
  }

  const groups: SenderGroup[] = [];

  for (const [senderKey, senderEmails] of map.entries()) {
    const sorted = [...senderEmails].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );

    const windowEmails =
      cutoffMs !== null
        ? sorted.filter((e) => new Date(e.date).getTime() >= cutoffMs)
        : sorted;

    if (windowEmails.length === 0) {
      continue;
    }

    const latest = sorted[0];
    const oldest = sorted[sorted.length - 1];
    const unreadCount = windowEmails.filter((e) => !e.isRead).length;
    const {
      kind,
      maxSpamConfidence,
      canUnsubscribe,
      listUnsubscribeHeader,
      listUnsubscribePostHeader,
    } = classifySenderKind(sorted);

    groups.push({
      senderKey,
      senderName: latest.senderName || latest.senderEmail,
      senderEmail: latest.senderEmail,
      domain: extractDomain(latest.senderEmail),
      kind,
      totalCount: sorted.length,
      windowCount: windowEmails.length,
      unreadCount,
      latestDate: latest.date,
      oldestDate: oldest.date,
      maxSpamConfidence,
      canUnsubscribe,
      listUnsubscribeHeader,
      listUnsubscribePostHeader,
      frequencyLabel: formatFrequencyLabel(windowEmails.length, timeWindow),
      emails: windowEmails,
    });
  }

  const kindPriority: Record<SenderGroupKind, number> = {
    spam: 3,
    newsletter: 2,
    automated: 1,
    personal: 0,
  };

  return groups.sort((a, b) => {
    // Higher volume in window first, then spam/newsletter priority, then latest date
    if (b.windowCount !== a.windowCount) return b.windowCount - a.windowCount;
    if (kindPriority[b.kind] !== kindPriority[a.kind]) {
      return kindPriority[b.kind] - kindPriority[a.kind];
    }
    return new Date(b.latestDate).getTime() - new Date(a.latestDate).getTime();
  });
}

export function filterSenderGroups(
  groups: SenderGroup[],
  tab: CleanupFilterTab
): SenderGroup[] {
  if (tab === 'actionable') {
    return groups.filter((g) => g.kind === 'spam' || g.kind === 'newsletter');
  }
  if (tab === 'newsletter') {
    return groups.filter((g) => g.kind === 'newsletter');
  }
  if (tab === 'spam') {
    return groups.filter((g) => g.kind === 'spam');
  }
  return groups;
}

export function getSenderStatsForEmail(
  emails: EmailMessage[],
  target: EmailMessage,
  timeWindow: CleanupTimeWindow = '30d',
  nowMs: number = Date.now()
): SenderGroup | null {
  const targetKey = (target.senderEmail || target.senderName || target.id)
    .trim()
    .toLowerCase();
  const groups = groupEmailsBySender(emails, timeWindow, nowMs);
  return groups.find((g) => g.senderKey === targetKey) || null;
}
