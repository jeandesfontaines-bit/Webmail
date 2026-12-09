/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EmailMessage } from '../types';
import {
  buildOfflineSnapshot,
  saveOfflineInboxCache,
  loadOfflineInboxCache,
  clearOfflineInboxCache,
} from './offlineCache';

function makeEmail(id: string, body = 'Bonjour'): EmailMessage {
  return {
    id,
    threadId: `thread-${id}`,
    senderName: 'Alice',
    senderEmail: 'alice@example.com',
    recipientEmail: 'me@example.com',
    subject: `Sujet ${id}`,
    snippet: body.slice(0, 50),
    body,
    date: '2026-12-09T09:00:00.000Z',
    isRead: false,
    isStarred: false,
    priority: 'fyi',
    category: 'general',
    tags: [],
    status: 'inbox',
  };
}

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

test('buildOfflineSnapshot caps message count and truncates oversized bodies', () => {
  const oversized = Array.from({ length: 100 }, (_, i) =>
    makeEmail(`m-${i}`, i === 0 ? 'x'.repeat(30000) : 'Court')
  );
  const snapshot = buildOfflineSnapshot(oversized, new Date('2026-12-09T10:00:00.000Z'));

  assert.equal(snapshot.emails.length, 80);
  assert.equal(snapshot.savedAt, '2026-12-09T10:00:00.000Z');
  assert.ok(snapshot.emails[0].body.length <= 24001);
  assert.ok(snapshot.emails[0].body.endsWith('…'));
});

test('saveOfflineInboxCache, loadOfflineInboxCache, and clearOfflineInboxCache round-trip per user', () => {
  const storage = createMemoryStorage();
  const saved = saveOfflineInboxCache([makeEmail('1'), makeEmail('2')], 'uid-123', storage);
  assert.equal(saved, true);

  const loaded = loadOfflineInboxCache('uid-123', storage);
  assert.ok(loaded);
  assert.equal(loaded.emails.length, 2);
  assert.equal(loaded.emails[0].id, '1');
  assert.equal(loadOfflineInboxCache('uid-other', storage), null);

  clearOfflineInboxCache('uid-123', storage);
  assert.equal(loadOfflineInboxCache('uid-123', storage), null);
});
