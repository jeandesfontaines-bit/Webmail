/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EmailMessage } from '../types';
import {
  parseGmailLabelCountsResponse,
  mergePaginatedEmails,
  shouldTriggerInfiniteLoad,
  formatListCountLabel,
  resolveSidebarCounts,
  applyLocalCountDelta,
  buildGmailFolderListUrl,
  getFolderEmailStatus,
  getFolderGmailTotal,
  replaceFolderEmails,
} from './gmailCounts';

function makeEmail(id: string): EmailMessage {
  return {
    id,
    threadId: `thread-${id}`,
    senderName: `Sender ${id}`,
    senderEmail: `sender-${id}@example.com`,
    recipientEmail: 'me@example.com',
    subject: `Subject ${id}`,
    snippet: `Snippet ${id}`,
    body: `Body ${id}`,
    date: new Date().toISOString(),
    isRead: false,
    isStarred: false,
    priority: 'fyi',
    category: 'general',
    tags: [],
    status: 'inbox',
  };
}

test('parseGmailLabelCountsResponse maps Gmail profile and system label totals accurately', () => {
  const counts = parseGmailLabelCountsResponse(
    { messagesTotal: 4820, threadsTotal: 3102 },
    {
      INBOX: { id: 'INBOX', messagesTotal: 612, messagesUnread: 47 },
      TRASH: { id: 'TRASH', messagesTotal: 19 },
      DRAFT: { id: 'DRAFT', messagesTotal: 3 },
      SENT: { id: 'SENT', messagesTotal: 890 },
      SPAM: { id: 'SPAM', messagesTotal: 14 },
    }
  );

  assert.equal(counts.profileMessagesTotal, 4820);
  assert.equal(counts.profileThreadsTotal, 3102);
  assert.equal(counts.inboxTotal, 612);
  assert.equal(counts.inboxUnread, 47);
  assert.equal(counts.trashTotal, 19);
  assert.equal(counts.draftTotal, 3);
  assert.equal(counts.sentTotal, 890);
  assert.equal(counts.spamTotal, 14);
});

test('parseGmailLabelCountsResponse handles partial or missing label payloads safely', () => {
  const counts = parseGmailLabelCountsResponse(null, {
    INBOX: { messagesTotal: 25, messagesUnread: -5 },
    TRASH: null,
  });

  assert.equal(counts.profileMessagesTotal, 25);
  assert.equal(counts.inboxTotal, 25);
  assert.equal(counts.inboxUnread, 0);
  assert.equal(counts.trashTotal, 0);
  assert.equal(counts.draftTotal, 0);
  assert.equal(counts.sentTotal, 0);
  assert.equal(counts.spamTotal, 0);
});

test('mergePaginatedEmails appends incoming pages and deduplicates by email.id', () => {
  const page1 = [makeEmail('m1'), makeEmail('m2'), makeEmail('m3')];
  const page2 = [makeEmail('m2'), makeEmail('m4'), makeEmail('m5')];

  const merged = mergePaginatedEmails(page1, page2);
  assert.deepEqual(
    merged.map((m) => m.id),
    ['m1', 'm2', 'm3', 'm4', 'm5']
  );

  // If all incoming items are duplicates, returns original reference
  const noOp = mergePaginatedEmails(merged, [makeEmail('m1'), makeEmail('m5')]);
  assert.equal(noOp, merged);
});

test('shouldTriggerInfiniteLoad triggers within 300px of bottom and guards loading/hasMore', () => {
  assert.equal(
    shouldTriggerInfiniteLoad({
      scrollTop: 1250,
      scrollHeight: 2000,
      clientHeight: 500,
      thresholdPx: 300,
      hasMore: true,
      isLoadingMore: false,
    }),
    true
  );

  // 450px remaining -> do not trigger yet
  assert.equal(
    shouldTriggerInfiniteLoad({
      scrollTop: 1050,
      scrollHeight: 2000,
      clientHeight: 500,
      thresholdPx: 300,
      hasMore: true,
      isLoadingMore: false,
    }),
    false
  );

  // Already loading -> guard blocks duplicate call
  assert.equal(
    shouldTriggerInfiniteLoad({
      scrollTop: 1500,
      scrollHeight: 2000,
      clientHeight: 500,
      hasMore: true,
      isLoadingMore: true,
    }),
    false
  );

  // No nextPageToken -> do not trigger
  assert.equal(
    shouldTriggerInfiniteLoad({
      scrollTop: 1500,
      scrollHeight: 2000,
      clientHeight: 500,
      hasMore: false,
      isLoadingMore: false,
    }),
    false
  );
});

test('formatListCountLabel formats "X chargés sur Y" during pagination and "Y messages" once complete', () => {
  assert.equal(
    formatListCountLabel({
      displayedCount: 40,
      loadedInboxCount: 40,
      gmailMessagesTotal: 1248,
      hasMore: true,
      isUnfilteredAllInbox: true,
    }),
    '40 chargés sur 1 248'
  );

  assert.equal(
    formatListCountLabel({
      displayedCount: 1248,
      loadedInboxCount: 1248,
      gmailMessagesTotal: 1248,
      hasMore: false,
      isUnfilteredAllInbox: true,
    }),
    '1 248 messages'
  );

  // Filtered view or search shows filtered displayedCount
  assert.equal(
    formatListCountLabel({
      displayedCount: 3,
      loadedInboxCount: 40,
      gmailMessagesTotal: 1248,
      hasMore: true,
      isUnfilteredAllInbox: false,
    }),
    '3 messages'
  );
});

test('resolveSidebarCounts uses real Gmail labelCounts and hides AI category counts until AI sort runs', () => {
  const labelCounts = {
    profileMessagesTotal: 3400,
    profileThreadsTotal: 2100,
    inboxTotal: 420,
    inboxUnread: 31,
    trashTotal: 12,
    draftTotal: 4,
    sentTotal: 950,
    spamTotal: 8,
  };
  const localCounts = {
    inboxTotal: 40,
    inboxUnread: 5,
    trashTotal: 0,
    draftTotal: 0,
    sentTotal: 0,
    spamTotal: 1,
    assura: 2,
    yuh: 1,
    icloud: 3,
    info: 6,
    pubsAndSpams: 9,
  };

  const beforeSort = resolveSidebarCounts({
    labelCounts,
    localCounts,
    hasCompletedAiSort: false,
  });
  assert.equal(beforeSort.allMessagesTotal, 3400);
  assert.equal(beforeSort.inboxUnread, 31);
  assert.equal(beforeSort.trashTotal, 12);
  assert.equal(beforeSort.draftTotal, 4);
  assert.equal(beforeSort.sentTotal, 950);
  assert.equal(beforeSort.categories.assura, null);
  assert.equal(beforeSort.categories.yuh, null);
  assert.equal(beforeSort.categories.icloud, null);
  assert.equal(beforeSort.categories.info, null);
  assert.equal(beforeSort.categories.pubsAndSpams, null);

  const afterSort = resolveSidebarCounts({
    labelCounts,
    localCounts,
    hasCompletedAiSort: true,
  });
  assert.equal(afterSort.categories.assura, 2);
  assert.equal(afterSort.categories.yuh, 1);
  assert.equal(afterSort.categories.icloud, 3);
  assert.equal(afterSort.categories.info, 6);
  assert.equal(afterSort.categories.pubsAndSpams, 9);
});

test('applyLocalCountDelta updates optimistic counters and clamps at zero', () => {
  const initial = {
    profileMessagesTotal: 100,
    profileThreadsTotal: 80,
    inboxTotal: 20,
    inboxUnread: 1,
    trashTotal: 0,
    draftTotal: 2,
    sentTotal: 50,
    spamTotal: 3,
  };

  const updated = applyLocalCountDelta(initial, {
    inboxUnread: -5,
    inboxTotal: -1,
    trashTotal: 1,
  });

  assert.equal(updated?.inboxUnread, 0);
  assert.equal(updated?.inboxTotal, 19);
  assert.equal(updated?.trashTotal, 1);
  assert.equal(applyLocalCountDelta(null, { inboxUnread: -1 }), null);
});

test('buildGmailFolderListUrl builds proper Gmail API endpoints for inbox, sent, trash, and drafts', () => {
  assert.ok(
    buildGmailFolderListUrl('inbox', 40).includes('/users/me/messages?maxResults=40&q=in%3Ainbox')
  );
  const trashUrl = buildGmailFolderListUrl('trash', 40, undefined, 'tok123');
  assert.ok(trashUrl.includes('includeSpamTrash=true'));
  assert.ok(trashUrl.includes('q=in%3Atrash'));
  assert.ok(trashUrl.includes('pageToken=tok123'));

  const sentUrl = buildGmailFolderListUrl('sent', 40);
  assert.ok(sentUrl.includes('q=in%3Asent'));

  const draftsUrl = buildGmailFolderListUrl('drafts', 40, undefined, 'd2');
  assert.ok(draftsUrl.includes('/users/me/drafts?maxResults=40&pageToken=d2'));
});

test('getFolderEmailStatus, getFolderGmailTotal, and replaceFolderEmails preserve other folders cleanly', () => {
  assert.equal(getFolderEmailStatus('inbox'), 'inbox');
  assert.equal(getFolderEmailStatus('sent'), 'sent');
  assert.equal(getFolderEmailStatus('trash'), 'trashed');
  assert.equal(getFolderEmailStatus('drafts'), 'draft');

  const counts = {
    profileMessagesTotal: 500,
    profileThreadsTotal: 300,
    inboxTotal: 120,
    inboxUnread: 5,
    trashTotal: 14,
    draftTotal: 3,
    sentTotal: 88,
    spamTotal: 2,
  };
  assert.equal(getFolderGmailTotal('trash', counts), 14);
  assert.equal(getFolderGmailTotal('drafts', counts), 3);
  assert.equal(getFolderGmailTotal('sent', counts), 88);
  assert.equal(getFolderGmailTotal('inbox', counts), 500);

  const inboxMsg = { ...makeEmail('i1'), status: 'inbox' as const };
  const oldTrashMsg = { ...makeEmail('t1'), status: 'trashed' as const };
  const freshTrashMsg = { ...makeEmail('t2'), status: 'trashed' as const };
  const replaced = replaceFolderEmails([inboxMsg, oldTrashMsg], 'trash', [freshTrashMsg]);
  assert.deepEqual(
    replaced.map((m) => m.id),
    ['t2', 'i1']
  );
});

