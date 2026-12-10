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
  rollbackFailedManualEmails,
} from './gmailManualActions';
import { EmailMessage } from '../types';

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
