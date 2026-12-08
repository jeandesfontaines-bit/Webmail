/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { filterEmails, sortEmails } from './emailSearchSort.ts';
import { EmailMessage } from '../types.ts';

const mockEmails: EmailMessage[] = [
  {
    id: 'e1',
    threadId: 't1',
    senderName: 'Alice Smith',
    senderEmail: 'alice@company.com',
    recipientEmail: 'me@example.com',
    subject: 'Budget review meeting agenda',
    snippet: 'Here is the draft for the Q3 budget...',
    body: 'Please review the attached spreadsheet before our 2pm sync.',
    date: '2026-11-10T08:00:00Z',
    isRead: false,
    isStarred: true,
    priority: 'action_needed',
    category: 'needs_reply',
    tags: ['Finance', 'Meeting'],
    status: 'inbox',
  },
  {
    id: 'e2',
    threadId: 't2',
    senderName: 'Security Team',
    senderEmail: 'alerts@infosec.corp',
    recipientEmail: 'me@example.com',
    subject: 'URGENT: Required two-factor authentication reset',
    snippet: 'Immediate action required on your corporate login credentials...',
    body: 'Complete your verification within 24 hours to avoid lockout.',
    date: '2026-11-10T09:30:00Z',
    isRead: false,
    isStarred: false,
    priority: 'urgent',
    category: 'urgent_action',
    tags: ['Security'],
    status: 'inbox',
  },
  {
    id: 'e3',
    threadId: 't3',
    senderName: 'Tech Weekly',
    senderEmail: 'news@techweekly.io',
    recipientEmail: 'me@example.com',
    subject: 'Frontend frameworks in 2026',
    snippet: 'Latest trends in web applications and design systems...',
    body: 'Unsubscribe here if you no longer wish to receive digests.',
    date: '2026-11-09T14:15:00Z',
    isRead: true,
    isStarred: false,
    priority: 'low',
    category: 'newsletter',
    tags: ['Newsletter'],
    status: 'inbox',
  },
  {
    id: 'e4',
    threadId: 't4',
    senderName: 'Bob Builder',
    senderEmail: 'bob@contractor.net',
    recipientEmail: 'me@example.com',
    subject: 'Office renovation timeline update',
    snippet: 'Drywall installation will commence on Friday...',
    body: 'Let me know if there are any quiet hours we must respect.',
    date: '2026-11-08T11:00:00Z',
    isRead: true,
    isStarred: false,
    priority: 'fyi',
    category: 'general',
    tags: ['Facilities'],
    status: 'inbox',
  },
];

test('filterEmails filters by sender name and email', () => {
  const byName = filterEmails(mockEmails, 'alice');
  assert.equal(byName.length, 1);
  assert.equal(byName[0].id, 'e1');

  const byEmail = filterEmails(mockEmails, 'infosec.corp');
  assert.equal(byEmail.length, 1);
  assert.equal(byEmail[0].id, 'e2');
});

test('filterEmails filters by subject and content keywords', () => {
  const bySubject = filterEmails(mockEmails, 'budget review');
  assert.equal(bySubject.length, 1);
  assert.equal(bySubject[0].id, 'e1');

  const byBodyContent = filterEmails(mockEmails, 'lockout');
  assert.equal(byBodyContent.length, 1);
  assert.equal(byBodyContent[0].id, 'e2');

  const multiTerm = filterEmails(mockEmails, 'bob renovation');
  assert.equal(multiTerm.length, 1);
  assert.equal(multiTerm[0].id, 'e4');
});

test('filterEmails filters by category and unread status', () => {
  const unreadOnly = filterEmails(mockEmails, '', 'unread');
  assert.equal(unreadOnly.length, 2);

  const urgentOnly = filterEmails(mockEmails, '', 'urgent');
  assert.equal(urgentOnly.length, 1);
  assert.equal(urgentOnly[0].id, 'e2');

  const combinedSearchAndCategory = filterEmails(mockEmails, 'agenda', 'needs_reply');
  assert.equal(combinedSearchAndCategory.length, 1);
  assert.equal(combinedSearchAndCategory[0].id, 'e1');
});

test('sortEmails sorts by date newest and oldest', () => {
  const newestFirst = sortEmails(mockEmails, 'date_desc');
  assert.equal(newestFirst[0].id, 'e2'); // 09:30 on Nov 10
  assert.equal(newestFirst[1].id, 'e1'); // 08:00 on Nov 10
  assert.equal(newestFirst[newestFirst.length - 1].id, 'e4'); // Nov 8

  const oldestFirst = sortEmails(mockEmails, 'date_asc');
  assert.equal(oldestFirst[0].id, 'e4');
  assert.equal(oldestFirst[oldestFirst.length - 1].id, 'e2');
});

test('sortEmails sorts by priority descending and ascending', () => {
  const highPriorityFirst = sortEmails(mockEmails, 'priority_desc');
  // 'urgent' > 'action_needed' > 'fyi' > 'low'
  assert.equal(highPriorityFirst[0].priority, 'urgent');
  assert.equal(highPriorityFirst[0].id, 'e2');
  assert.equal(highPriorityFirst[1].priority, 'action_needed');
  assert.equal(highPriorityFirst[1].id, 'e1');
  assert.equal(highPriorityFirst[highPriorityFirst.length - 1].priority, 'low');
  assert.equal(highPriorityFirst[highPriorityFirst.length - 1].id, 'e3');

  const lowPriorityFirst = sortEmails(mockEmails, 'priority_asc');
  assert.equal(lowPriorityFirst[0].priority, 'low');
  assert.equal(lowPriorityFirst[lowPriorityFirst.length - 1].priority, 'urgent');
});
