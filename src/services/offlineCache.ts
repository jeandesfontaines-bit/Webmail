/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EmailMessage } from '../types';

const CACHE_KEY_PREFIX = 'sift_mail_offline_inbox_v1_';
const MAX_CACHED_EMAILS = 80;
const MAX_BODY_CHARS = 24000;

export interface OfflineInboxSnapshot {
  savedAt: string;
  emails: EmailMessage[];
}

export function getOfflineCacheKey(userId?: string | null): string {
  return `${CACHE_KEY_PREFIX}${userId || 'guest'}`;
}

/**
 * Prepares a bounded, localStorage-safe snapshot of inbox emails for offline reading.
 */
export function buildOfflineSnapshot(
  emails: EmailMessage[],
  now: Date = new Date()
): OfflineInboxSnapshot {
  const bounded = emails.slice(0, MAX_CACHED_EMAILS).map((email) => ({
    ...email,
    body:
      email.body && email.body.length > MAX_BODY_CHARS
        ? `${email.body.slice(0, MAX_BODY_CHARS)}…`
        : email.body,
  }));

  return {
    savedAt: now.toISOString(),
    emails: bounded,
  };
}

/**
 * Persists a bounded offline inbox snapshot into localStorage.
 */
export function saveOfflineInboxCache(
  emails: EmailMessage[],
  userId?: string | null,
  storage?: Pick<Storage, 'setItem'>
): boolean {
  const targetStorage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  if (!targetStorage) return false;

  try {
    const snapshot = buildOfflineSnapshot(emails);
    targetStorage.setItem(getOfflineCacheKey(userId), JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

/**
 * Loads a previously cached offline inbox snapshot from localStorage.
 */
export function loadOfflineInboxCache(
  userId?: string | null,
  storage?: Pick<Storage, 'getItem'>
): OfflineInboxSnapshot | null {
  const targetStorage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  if (!targetStorage) return null;

  try {
    const raw = targetStorage.getItem(getOfflineCacheKey(userId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<OfflineInboxSnapshot>;
    if (!Array.isArray(parsed.emails) || typeof parsed.savedAt !== 'string') {
      return null;
    }
    return {
      savedAt: parsed.savedAt,
      emails: parsed.emails,
    };
  } catch {
    return null;
  }
}

/**
 * Clears the offline inbox cache for a user (e.g. on sign-out).
 */
export function clearOfflineInboxCache(
  userId?: string | null,
  storage?: Pick<Storage, 'removeItem'>
): void {
  const targetStorage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  if (!targetStorage) return;
  try {
    targetStorage.removeItem(getOfflineCacheKey(userId));
  } catch {
    // Ignore storage errors
  }
}
