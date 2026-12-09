/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { EmailMessage } from '../types';
import {
  groupEmailsBySender,
  filterSenderGroups,
  getSenderStatsForEmail,
} from './senderAnalytics';

const NOW = new Date('2026-12-09T12:00:00.000Z').getTime();
const daysBefore = (d: number) => new Date(NOW - d * 24 * 3600 * 1000).toISOString();

const SAMPLE_EMAILS: EmailMessage[] = [
  {
    id: 'n1',
    threadId: 't1',
    senderName: 'Urban Audio Deals',
    senderEmail: 'deals@urbanaudio.shop',
    recipientEmail: 'me@example.com',
    subject: '-40% sur les casques studio',
    snippet: 'Offre flash',
    body: 'Offre flash',
    date: daysBefore(1),
    isRead: false,
    isStarred: false,
    priority: 'low',
    category: 'newsletter',
    tags: ['Newsletter'],
    status: 'inbox',
    listUnsubscribe: '<https://urbanaudio.shop/unsub>',
  },
  {
    id: 'n2',
    threadId: 't2',
    senderName: 'Urban Audio Deals',
    senderEmail: 'DEALS@urbanaudio.shop',
    recipientEmail: 'me@example.com',
    subject: 'Dernières heures promo',
    snippet: 'Code AUDIO40',
    body: 'Code AUDIO40',
    date: daysBefore(5),
    isRead: false,
    isStarred: false,
    priority: 'low',
    category: 'newsletter',
    tags: ['Newsletter'],
    status: 'inbox',
  },
  {
    id: 'n3',
    threadId: 't3',
    senderName: 'Urban Audio Deals',
    senderEmail: 'deals@urbanaudio.shop',
    recipientEmail: 'me@example.com',
    subject: 'Nouveautés automne',
    snippet: 'Catalogue',
    body: 'Catalogue',
    date: daysBefore(18),
    isRead: true,
    isStarred: false,
    priority: 'low',
    category: 'newsletter',
    tags: ['Newsletter'],
    status: 'inbox',
  },
  {
    id: 's1',
    threadId: 't4',
    senderName: 'Crypto Rewards Desk',
    senderEmail: 'claim@noreply-win.xyz',
    recipientEmail: 'me@example.com',
    subject: 'Claim your BTC prize',
    snippet: 'Urgent payout',
    body: 'Urgent payout',
    date: daysBefore(2),
    isRead: false,
    isStarred: false,
    priority: 'low',
    category: 'spam',
    tags: ['Spam'],
    spamConfidence: 0.97,
    status: 'inbox',
  },
  {
    id: 't-trashed',
    threadId: 't5',
    senderName: 'Urban Audio Deals',
    senderEmail: 'deals@urbanaudio.shop',
    recipientEmail: 'me@example.com',
    subject: 'Already deleted',
    snippet: 'Deleted',
    body: 'Deleted',
    date: daysBefore(2),
    isRead: true,
    isStarred: false,
    priority: 'low',
    category: 'newsletter',
    tags: [],
    status: 'trashed',
  },
];

test('groupEmailsBySender aggregates by normalized sender and respects 7d vs 30d window', () => {
  const groups30 = groupEmailsBySender(SAMPLE_EMAILS, '30d', NOW);
  assert.equal(groups30.length, 2);
  assert.equal(groups30[0].senderEmail, 'deals@urbanaudio.shop');
  assert.equal(groups30[0].windowCount, 3);
  assert.equal(groups30[0].unreadCount, 2);
  assert.equal(groups30[0].canUnsubscribe, true);
  assert.equal(groups30[0].listUnsubscribeHeader, '<https://urbanaudio.shop/unsub>');
  assert.equal(groups30[0].frequencyLabel, '3 messages / 30 j.');

  const groups7 = groupEmailsBySender(SAMPLE_EMAILS, '7d', NOW);
  const urban7 = groups7.find((g) => g.senderKey === 'deals@urbanaudio.shop');
  assert.ok(urban7);
  assert.equal(urban7.windowCount, 2);
  assert.equal(urban7.totalCount, 3);
  assert.equal(urban7.frequencyLabel, '2 messages / 7 j.');
});

test('filterSenderGroups separates spam, newsletter, and actionable tabs', () => {
  const groups = groupEmailsBySender(SAMPLE_EMAILS, '30d', NOW);
  assert.equal(filterSenderGroups(groups, 'actionable').length, 2);
  assert.equal(filterSenderGroups(groups, 'newsletter').length, 1);
  assert.equal(filterSenderGroups(groups, 'spam').length, 1);
});

test('getSenderStatsForEmail returns matching sender volume for reader banner', () => {
  const stats = getSenderStatsForEmail(SAMPLE_EMAILS, SAMPLE_EMAILS[0], '30d', NOW);
  assert.ok(stats);
  assert.equal(stats.windowCount, 3);
  assert.equal(stats.kind, 'newsletter');
});
