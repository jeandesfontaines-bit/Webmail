/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SIMULATION_TOAST_LABEL,
  executeManualTrashEmails,
  executeManualArchiveEmails,
  executeManualRestoreEmail,
  executeManualMarkSpamEmails,
  executeManualUnsubscribeEmails,
} from './gmailManualActions';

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
