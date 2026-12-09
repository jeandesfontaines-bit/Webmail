/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { applyLocalSortingRules } from './aiSort';
import { AppSettings, EmailMessage } from '../types';

const defaultSettings: AppSettings = {
  dryRunMode: true,
  autoUnsubscribe: true,
  whitelist: ['vip@studio.ch'],
  customRules: [
    {
      id: 'rule-1',
      domain: 'mybank.ch',
      targetCategory: 'yuh',
      action: 'archive',
    },
  ],
};

function makeEmail(overrides: Partial<EmailMessage>): EmailMessage {
  return {
    id: 'm1',
    threadId: 't1',
    senderName: 'Test Sender',
    senderEmail: 'sender@example.com',
    recipientEmail: 'jean@example.com',
    subject: 'Hello',
    snippet: 'Test snippet',
    body: 'Test body',
    date: new Date().toISOString(),
    isRead: false,
    isStarred: false,
    priority: 'fyi',
    category: 'general',
    tags: [],
    status: 'inbox',
    ...overrides,
  };
}

test('applyLocalSortingRules promotes whitelisted senders to urgent_action', () => {
  const email = makeEmail({ id: 'w1', senderEmail: 'vip@studio.ch', senderName: 'VIP' });
  const { updatedEmails, rulesAppliedCount, matchedRuleIds } = applyLocalSortingRules(
    [email],
    defaultSettings
  );

  assert.equal(rulesAppliedCount, 1);
  assert.ok(matchedRuleIds.has('w1'));
  assert.equal(updatedEmails[0].category, 'urgent_action');
  assert.equal(updatedEmails[0].priority, 'urgent');
});

test('applyLocalSortingRules applies custom domain routing rules', () => {
  const email = makeEmail({ id: 'c1', senderEmail: 'info@mybank.ch' });
  const { updatedEmails, rulesAppliedCount } = applyLocalSortingRules([email], defaultSettings);

  assert.equal(rulesAppliedCount, 1);
  assert.equal(updatedEmails[0].category, 'yuh');
  assert.equal(updatedEmails[0].suggestedAction, 'archive');
});

test('applyLocalSortingRules routes Assura and leaves trashed messages untouched', () => {
  const assura = makeEmail({ id: 'a1', senderEmail: 'noreply@assura.ch', subject: 'Décompte' });
  const trashed = makeEmail({
    id: 'tr1',
    senderEmail: 'vip@studio.ch',
    status: 'trashed',
    category: 'general',
  });

  const { updatedEmails } = applyLocalSortingRules([assura, trashed], defaultSettings);
  assert.equal(updatedEmails[0].category, 'assura');
  assert.equal(updatedEmails[1].category, 'general');
  assert.equal(updatedEmails[1].status, 'trashed');
});
