/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIMULATION_TOAST_LABEL,
  EXPIRED_SESSION_ERROR_LABEL,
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
} from './gmailManualActions';
import { applyLocalCountDelta } from '../utils/gmailCounts';
import { EmailMessage, GmailLabelCounts } from '../types';

function makeEmail(overrides: Partial<EmailMessage> & { id: string }): EmailMessage {
  return {
    threadId: `t-${overrides.id}`,
    senderName: 'Test Sender',
    senderEmail: 'sender@example.com',
    recipientEmail: 'me@example.com',
    subject: `Subject ${overrides.id}`,
    snippet: 'Snippet',
    body: 'Body',
    date: '2026-05-01T10:00:00Z',
    isRead: false,
    isStarred: false,
    priority: 'fyi',
    category: 'general',
    tags: [],
    status: 'inbox',
    ...overrides,
  };
}

test('manual trash calls trashGmailMessage and deleteGmailDraft even when dryRunMode is true', async () => {
  const trashedIds: string[] = [];
  const deletedDraftIds: string[] = [];

  const result = await executeManualTrashEmails(
    [
      { id: 'msg-1', status: 'inbox' },
      { id: 'msg-draft-2', status: 'draft', gmailDraftId: 'r-draft-99' },
    ],
    {
      accessToken: 'valid-oauth-token',
      isLiveGmail: true,
      dryRunMode: true,
    },
    {
      trashMessage: async (_token, id) => {
        trashedIds.push(id);
      },
      deleteDraft: async (_token, draftId) => {
        deletedDraftIds.push(draftId);
      },
    }
  );

  assert.equal(result.syncedWithGmail, true);
  assert.equal(result.simulated, false);
  assert.deepEqual(result.succeededIds, ['msg-1', 'msg-draft-2']);
  assert.deepEqual(result.failedIds, []);
  assert.deepEqual(trashedIds, ['msg-1']);
  assert.deepEqual(deletedDraftIds, ['r-draft-99']);
});

test('manual archive, restore, spam, and unsubscribe all call Gmail when dryRunMode is true', async () => {
  const archivedIds: string[] = [];
  const restoredIds: string[] = [];
  const spamIds: string[] = [];
  const unsubscribedHeaders: string[] = [];

  const ctx = {
    accessToken: 'valid-oauth-token',
    isLiveGmail: true,
    dryRunMode: true,
  };

  await executeManualArchiveEmails(['a1'], ctx, {
    modifyLabels: async (_tok, id) => {
      archivedIds.push(id);
    },
  });
  await executeManualRestoreEmail('r1', ctx, {
    untrashMessage: async (_tok, id) => {
      restoredIds.push(id);
    },
  });
  await executeManualMarkSpamEmails(['s1'], ctx, {
    markAsSpam: async (_tok, id) => {
      spamIds.push(id);
    },
  });
  await executeManualUnsubscribeEmails(
    ['u1'],
    '<https://news.example.com/unsub>',
    'List-Unsubscribe=One-Click',
    ctx,
    {
      unsubscribe: async (h) => {
        unsubscribedHeaders.push(h);
        return true;
      },
      modifyLabels: async (_tok, id) => {
        archivedIds.push(id);
      },
    }
  );

  assert.deepEqual(archivedIds, ['a1', 'u1']);
  assert.deepEqual(restoredIds, ['r1']);
  assert.deepEqual(spamIds, ['s1']);
  assert.deepEqual(unsubscribedHeaders, ['<https://news.example.com/unsub>']);
});

test('manual action returns explicit simulation notice when Gmail is not connected', async () => {
  const result = await executeManualTrashEmails(
    [{ id: 'msg-local', status: 'inbox' }],
    {
      accessToken: null,
      isLiveGmail: false,
      dryRunMode: true,
    }
  );

  assert.equal(result.syncedWithGmail, false);
  assert.equal(result.simulated, true);
  assert.equal(result.simulationNotice, SIMULATION_TOAST_LABEL);
});

test('manual action reports expired session error (not simulation) when live Gmail has no token', async () => {
  const result = await executeManualTrashEmails(
    [{ id: 'msg-1', status: 'inbox' }],
    {
      accessToken: null,
      isLiveGmail: true,
      dryRunMode: false,
    }
  );

  assert.equal(result.syncedWithGmail, false);
  assert.equal(result.simulated, false);
  assert.deepEqual(result.failedIds, ['msg-1']);
  assert.equal(result.errorMessage, EXPIRED_SESSION_ERROR_LABEL);
});

test('manual trash handles 401 token expiration without throwing and returns failedIds', async () => {
  const result = await executeManualTrashEmails(
    [{ id: 'msg-401', status: 'inbox' }],
    {
      accessToken: 'expired-token',
      isLiveGmail: true,
      dryRunMode: false,
    },
    {
      trashMessage: async () => {
        throw new Error('401 Unauthorized: Invalid Credentials');
      },
    }
  );

  assert.equal(result.syncedWithGmail, false);
  assert.equal(result.simulated, false);
  assert.deepEqual(result.succeededIds, []);
  assert.deepEqual(result.failedIds, ['msg-401']);
  assert.equal(result.errorMessage, EXPIRED_SESSION_ERROR_LABEL);
});

test('manual batch uses Promise.allSettled to isolate partial failures for selective rollback', async () => {
  const result = await executeManualArchiveEmails(
    ['ok-1', 'fail-2', 'ok-3'],
    {
      accessToken: 'valid-token',
      isLiveGmail: true,
      dryRunMode: false,
    },
    {
      modifyLabels: async (_tok, id) => {
        if (id === 'fail-2') throw new Error('500 Backend Error');
      },
    }
  );

  assert.equal(result.syncedWithGmail, false);
  assert.equal(result.simulated, false);
  assert.deepEqual(result.succeededIds, ['ok-1', 'ok-3']);
  assert.deepEqual(result.failedIds, ['fail-2']);
  assert.ok(result.errorMessage?.includes('1/3'));
});

test('rollbackFailedManualEmails restores trashed messages and re-inserts deleted drafts on failure', () => {
  const originalInbox = makeEmail({ id: 'm1', status: 'inbox' });
  const originalDraft = makeEmail({
    id: 'd1',
    status: 'draft',
    gmailDraftId: 'gd-1',
  });
  const okEmail = makeEmail({ id: 'm2', status: 'inbox' });

  // Optimistic state: d1 filtered out, m1 & m2 marked trashed
  const optimisticState: EmailMessage[] = [
    { ...originalInbox, status: 'trashed' },
    { ...okEmail, status: 'trashed' },
  ];

  // Suppose m1 and d1 failed in Gmail while m2 succeeded
  const rolledBack = rollbackFailedManualEmails(
    optimisticState,
    [originalInbox, originalDraft, okEmail],
    ['m1', 'd1']
  );

  const restoredDraft = rolledBack.find((e) => e.id === 'd1');
  const restoredInbox = rolledBack.find((e) => e.id === 'm1');
  const keptTrashed = rolledBack.find((e) => e.id === 'm2');

  assert.equal(restoredDraft?.status, 'draft');
  assert.equal(restoredInbox?.status, 'inbox');
  assert.equal(keptTrashed?.status, 'trashed');
});

function makeBaseCounts(): GmailLabelCounts {
  return {
    profileMessagesTotal: 500,
    profileThreadsTotal: 400,
    inboxTotal: 100,
    inboxUnread: 25,
    trashTotal: 10,
    draftTotal: 4,
    sentTotal: 50,
    spamTotal: 2,
  };
}

test('executePurgeOlderThan7Days succeeds across batches of 20 and computes exact count delta', async () => {
  const oldEmails = Array.from({ length: 40 }, (_, i) =>
    makeEmail({ id: `old-${i + 1}`, isRead: i % 2 === 0 })
  );
  const progressCalls: Array<{ progress: number; count: number }> = [];
  const calledIds: string[] = [];

  const result = await executePurgeOlderThan7Days(
    oldEmails,
    { accessToken: 'valid-token', isLiveGmail: true, dryRunMode: false },
    {
      batchSize: 20,
      onProgress: (progress, count) => progressCalls.push({ progress, count }),
    },
    {
      trashMessage: async (_tok, id) => {
        calledIds.push(id);
      },
    }
  );

  assert.equal(result.succeededIds.length, 40);
  assert.equal(result.failedIds.length, 0);
  assert.equal(calledIds.length, 40);
  assert.deepEqual(progressCalls, [
    { progress: 50, count: 20 },
    { progress: 100, count: 40 },
  ]);
  assert.equal(result.toastMessage, 'Purge terminée : 40 purgés.');

  const updatedCounts = applyLocalCountDelta(
    makeBaseCounts(),
    computePurgeCountDelta(oldEmails)
  );
  assert.equal(updatedCounts?.inboxTotal, 60);
  assert.equal(updatedCounts?.inboxUnread, 5); // 20 unread out of 40
  assert.equal(updatedCounts?.trashTotal, 50);
});

test('executePurgeOlderThan7Days partial failure only updates succeededIds and reports failure count', async () => {
  const oldEmails = Array.from({ length: 40 }, (_, i) =>
    makeEmail({ id: `p-${i + 1}`, isRead: i >= 10 }) // first 10 are unread
  );
  const failingSet = new Set(['p-5', 'p-25']); // p-5 unread, p-25 read

  const result = await executePurgeOlderThan7Days(
    oldEmails,
    { accessToken: 'valid-token', isLiveGmail: true, dryRunMode: false },
    { batchSize: 20 },
    {
      trashMessage: async (_tok, id) => {
        if (failingSet.has(id)) {
          throw new Error('500 Gmail transient error');
        }
      },
    }
  );

  assert.equal(result.succeededIds.length, 38);
  assert.deepEqual(result.failedIds, ['p-5', 'p-25']);
  assert.equal(result.toastMessage, 'Purge terminée : 38 purgés, 2 échecs.');

  const succeededSet = new Set(result.succeededIds);
  const succeededEmails = oldEmails.filter((e) => succeededSet.has(e.id));
  const updatedCounts = applyLocalCountDelta(
    makeBaseCounts(),
    computePurgeCountDelta(succeededEmails)
  );
  assert.equal(updatedCounts?.inboxTotal, 62); // 100 - 38
  assert.equal(updatedCounts?.inboxUnread, 16); // 25 - 9 unread succeeded (p-5 failed)
  assert.equal(updatedCounts?.trashTotal, 48); // 10 + 38
});

test('executePurgeOlderThan7Days total failure leaves emails and counts untouched and surfaces error', async () => {
  const oldEmails = Array.from({ length: 5 }, (_, i) =>
    makeEmail({ id: `fail-${i + 1}`, isRead: false })
  );

  const result = await executePurgeOlderThan7Days(
    oldEmails,
    { accessToken: 'expired-token', isLiveGmail: true, dryRunMode: false },
    { batchSize: 20 },
    {
      trashMessage: async () => {
        throw new Error('401 Unauthorized');
      },
    }
  );

  assert.equal(result.succeededIds.length, 0);
  assert.equal(result.failedIds.length, 5);
  assert.ok(result.toastMessage.includes('0 purgé, 5 échecs'));
  assert.ok(result.toastMessage.includes(EXPIRED_SESSION_ERROR_LABEL));
});

test('executePurgeOlderThan7Days respects Mode Test (dryRunMode) without calling Gmail', async () => {
  const oldEmails = [makeEmail({ id: 'dry-1' }), makeEmail({ id: 'dry-2' })];
  let trashCalls = 0;

  const result = await executePurgeOlderThan7Days(
    oldEmails,
    { accessToken: 'valid-token', isLiveGmail: true, dryRunMode: true },
    { batchSize: 20 },
    {
      trashMessage: async () => {
        trashCalls += 1;
      },
    }
  );

  assert.equal(trashCalls, 0);
  assert.equal(result.dryRun, true);
  assert.deepEqual(result.succeededIds, []);
  assert.deepEqual(result.failedIds, []);
  assert.ok(result.toastMessage.includes('Simulation de purge'));
});

test('archive count rollback restores exact inboxTotal and inboxUnread on total and partial failure', () => {
  const initialCounts = makeBaseCounts();
  const snapshots = [
    makeEmail({ id: 'arch-1', status: 'inbox', isRead: false }),
    makeEmail({ id: 'arch-2', status: 'inbox', isRead: true }),
    makeEmail({ id: 'arch-3', status: 'inbox', isRead: false }),
  ];

  // Optimistic archive of all 3 inbox messages (2 unread)
  const optimistic = applyLocalCountDelta(initialCounts, {
    inboxTotal: -3,
    inboxUnread: -2,
  });
  assert.equal(optimistic?.inboxTotal, 97);
  assert.equal(optimistic?.inboxUnread, 23);

  // Total failure -> full rollback returns exact initial counts
  const fullRolledBack = applyLocalCountDelta(
    optimistic,
    computeArchiveCountRollbackDelta(snapshots, ['arch-1', 'arch-2', 'arch-3'])
  );
  assert.equal(fullRolledBack?.inboxTotal, initialCounts.inboxTotal);
  assert.equal(fullRolledBack?.inboxUnread, initialCounts.inboxUnread);

  // Partial failure (only arch-1 unread failed) -> restores 1 total, 1 unread
  const partialRolledBack = applyLocalCountDelta(
    optimistic,
    computeArchiveCountRollbackDelta(snapshots, ['arch-1'])
  );
  assert.equal(partialRolledBack?.inboxTotal, 98);
  assert.equal(partialRolledBack?.inboxUnread, 24);
});

test('restore from Trash count rollback restores exact trashTotal, inboxTotal, and inboxUnread', () => {
  const initialCounts = makeBaseCounts();
  const trashedUnread = makeEmail({ id: 'tr-1', status: 'trashed', isRead: false });

  // Optimistic restore of unread trashed email
  const optimisticUnread = applyLocalCountDelta(initialCounts, {
    trashTotal: -1,
    inboxTotal: 1,
    inboxUnread: 1,
  });
  assert.equal(optimisticUnread?.trashTotal, 9);
  assert.equal(optimisticUnread?.inboxTotal, 101);
  assert.equal(optimisticUnread?.inboxUnread, 26);

  // Gmail untrash fails -> rollback restores exact original counts
  const rolledBackUnread = applyLocalCountDelta(
    optimisticUnread,
    computeRestoreCountRollbackDelta(trashedUnread)
  );
  assert.equal(rolledBackUnread?.trashTotal, initialCounts.trashTotal);
  assert.equal(rolledBackUnread?.inboxTotal, initialCounts.inboxTotal);
  assert.equal(rolledBackUnread?.inboxUnread, initialCounts.inboxUnread);

  // Also verify read trashed email does not alter inboxUnread
  const trashedRead = makeEmail({ id: 'tr-2', status: 'trashed', isRead: true });
  const optimisticRead = applyLocalCountDelta(initialCounts, {
    trashTotal: -1,
    inboxTotal: 1,
    inboxUnread: 0,
  });
  const rolledBackRead = applyLocalCountDelta(
    optimisticRead,
    computeRestoreCountRollbackDelta(trashedRead)
  );
  assert.equal(rolledBackRead?.trashTotal, initialCounts.trashTotal);
  assert.equal(rolledBackRead?.inboxTotal, initialCounts.inboxTotal);
  assert.equal(rolledBackRead?.inboxUnread, initialCounts.inboxUnread);
});

test('manual trash does NOT misclassify Gmail 403 rateLimitExceeded or quota error as expired session', async () => {
  const result = await executeManualTrashEmails(
    [{ id: 'msg-quota', status: 'inbox' }],
    {
      accessToken: 'valid-token',
      isLiveGmail: true,
      dryRunMode: false,
    },
    {
      trashMessage: async () => {
        throw new Error('403 Forbidden: userRateLimitExceeded (Mail service quota)');
      },
    }
  );

  assert.equal(result.syncedWithGmail, false);
  assert.equal(result.simulated, false);
  assert.deepEqual(result.failedIds, ['msg-quota']);
  assert.notEqual(result.errorMessage, EXPIRED_SESSION_ERROR_LABEL);
  assert.ok(result.errorMessage?.includes('userRateLimitExceeded'));
});
