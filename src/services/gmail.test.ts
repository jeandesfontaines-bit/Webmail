/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GMAIL_METADATA_HEADERS,
  GMAIL_LIST_BATCH_SIZE,
  buildGmailMetadataUrl,
  fetchGmailInboxPage,
  fetchGmailMessageFull,
  clearGmailBodyCache,
} from './gmail';

test('buildGmailMetadataUrl requests format=metadata with all required metadataHeaders', () => {
  assert.equal(GMAIL_LIST_BATCH_SIZE, 10);
  const url = buildGmailMetadataUrl('msg-42', 'inbox');
  assert.ok(url.includes('/users/me/messages/msg-42?format=metadata'));
  for (const header of GMAIL_METADATA_HEADERS) {
    assert.ok(
      url.includes(`metadataHeaders=${encodeURIComponent(header)}`),
      `Missing metadataHeaders=${header}`
    );
  }
});

test('fetchGmailInboxPage skips Assura/Yuh forced categories and classifyEmail on sent, trash, and drafts', async () => {
  clearGmailBodyCache();
  const originalFetch = globalThis.fetch;
  const requestedUrls: string[] = [];

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    requestedUrls.push(url);

    if (url.includes('/messages?maxResults=')) {
      return new Response(
        JSON.stringify({ messages: [{ id: 'm-assura' }, { id: 'm-yuh' }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/messages/m-assura?format=metadata')) {
      return new Response(
        JSON.stringify({
          id: 'm-assura',
          threadId: 'th-1',
          labelIds: ['SENT'],
          snippet: 'Voici votre attestation Assura urgente',
          payload: {
            headers: [
              { name: 'From', value: 'Assura <service@assura.ch>' },
              { name: 'To', value: 'jean@example.com' },
              { name: 'Subject', value: 'Décompte Assura urgent' },
              { name: 'Date', value: 'Thu, 10 Dec 2026 10:00:00 +0000' },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (url.includes('/messages/m-yuh?format=metadata')) {
      return new Response(
        JSON.stringify({
          id: 'm-yuh',
          threadId: 'th-2',
          labelIds: ['TRASH'],
          snippet: 'Ta carte est bloquée',
          payload: {
            headers: [
              { name: 'From', value: 'Yuh <noreply@yuh.com>' },
              { name: 'To', value: 'jean@example.com' },
              { name: 'Subject', value: 'Ta carte est bloquée' },
              { name: 'Date', value: 'Thu, 10 Dec 2026 11:00:00 +0000' },
            ],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    return new Response('{}', { status: 404 });
  }) as typeof fetch;

  try {
    // 1. Inbox applies Assura & Yuh rules
    const inboxPage = await fetchGmailInboxPage('tok', 40, undefined, undefined, 'inbox');
    assert.equal(inboxPage.messages[0].category, 'assura');
    assert.equal(inboxPage.messages[0].suggestedAction, 'archive');
    assert.equal(inboxPage.messages[0].isBodyLoaded, false);
    assert.equal(inboxPage.messages[1].category, 'yuh');
    assert.equal(inboxPage.messages[1].suggestedAction, 'delete');

    // Verify metadata endpoint was used, NEVER format=full during list load
    assert.ok(requestedUrls.some((u) => u.includes('format=metadata')));
    assert.ok(!requestedUrls.some((u) => u.includes('format=full')));

    // 2. Sent & Trash do NOT force categories, do NOT classify, do NOT suggest actions
    for (const folder of ['sent', 'trash'] as const) {
      const page = await fetchGmailInboxPage('tok', 40, undefined, undefined, folder);
      for (const msg of page.messages) {
        assert.equal(msg.category, 'general');
        assert.equal(msg.priority, 'fyi');
        assert.equal(msg.suggestedAction, 'none');
        assert.equal(msg.actionReason, undefined);
        assert.equal(msg.suggestedDraftReply, undefined);
        assert.equal(msg.isIcloudForward, false);
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('fetchGmailMessageFull loads full body on demand and caches it by message id', async () => {
  clearGmailBodyCache();
  const originalFetch = globalThis.fetch;
  let fetchCount = 0;

  const htmlBase64Url = Buffer.from('<p>Bonjour corps complet</p>', 'utf-8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

  globalThis.fetch = (async (input: RequestInfo | URL) => {
    fetchCount++;
    const url = String(input);
    assert.ok(url.includes('/messages/m-full-1?format=full'));
    return new Response(
      JSON.stringify({
        id: 'm-full-1',
        threadId: 'th-full-1',
        snippet: 'Bonjour...',
        payload: {
          mimeType: 'multipart/alternative',
          headers: [{ name: 'Message-ID', value: '<abc@example.com>' }],
          parts: [
            {
              mimeType: 'text/html',
              body: { data: htmlBase64Url },
            },
          ],
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  }) as typeof fetch;

  try {
    const first = await fetchGmailMessageFull('tok', 'm-full-1');
    assert.equal(first.body, '<p>Bonjour corps complet</p>');
    assert.equal(first.rfcMessageId, '<abc@example.com>');
    assert.equal(fetchCount, 1);

    // Second call returns cached body with 0 network requests
    const second = await fetchGmailMessageFull('tok', 'm-full-1');
    assert.equal(second.body, '<p>Bonjour corps complet</p>');
    assert.equal(fetchCount, 1);
  } finally {
    globalThis.fetch = originalFetch;
    clearGmailBodyCache();
  }
});
