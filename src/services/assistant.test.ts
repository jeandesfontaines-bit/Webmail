/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyEmail,
  generateMorningDigest,
  generateDraftResponse,
  executeActModeSweep,
} from './assistant.ts';
import { EmailMessage } from '../types.ts';

test('classifyEmail flags crypto scams as spam with high confidence', () => {
  const result = classifyEmail({
    subject: 'Urgent: Claim your Bitcoin deposit prize now!',
    body: 'Click here to wire transfer your crypto giveaway jackpot.',
    senderEmail: 'scam@noreply-win.xyz',
  });
  assert.equal(result.category, 'spam');
  assert.equal(result.suggestedAction, 'delete');
  assert.ok(result.spamConfidence > 0.8);
});

test('classifyEmail flags urgent action items appropriately', () => {
  const result = classifyEmail({
    subject: 'Action Required: Contract signing required before end of day',
    body: 'Please review the updated agreement and provide your sign-off by 5pm.',
    senderEmail: 'legal@partnerfirm.com',
  });
  assert.equal(result.category, 'urgent_action');
  assert.equal(result.priority, 'urgent');
  assert.equal(result.suggestedAction, 'reply');
});

test('classifyEmail identifies newsletters and commercial pub without marking as urgent', () => {
  const result = classifyEmail({
    subject: 'The Weekly Tech Digest #142',
    body: 'Here are the top stories this week. Click here to unsubscribe or manage preferences.',
    senderEmail: 'newsletter@techdigest.io',
  });
  assert.equal(result.category, 'newsletter');
  assert.equal(result.suggestedAction, 'archive');
});

test('classifyEmail rejects promotional emails with fake urgency from being marked as urgent', () => {
  const result = classifyEmail(
    {
      subject: 'Offre urgente : -50% sur votre commande aujourd\'hui seulement !',
      body: 'Profitez de notre code promo pour vos soldes. Se désabonner de nos e-mails.',
      senderEmail: 'promo@store.com',
    },
    {
      labels: ['CATEGORY_PROMOTIONS'],
      hasListUnsubscribe: true,
    }
  );
  assert.equal(result.category, 'newsletter');
  assert.equal(result.priority, 'low');
  assert.notEqual(result.priority, 'urgent');
  assert.notEqual(result.category, 'needs_reply');
  assert.equal(result.suggestedAction, 'archive');
});

test('classifyEmail prevents marketing emails with questions from being marked as needs_reply', () => {
  const result = classifyEmail(
    {
      subject: 'Avez-vous vu nos nouvelles collections ? Découvrez nos offres !',
      body: 'Vous cherchez des idées pour le week-end ? Cliquez pour voir en ligne ou vous désinscrire.',
      senderEmail: 'news@boutique-enligne.fr',
    },
    {
      labels: ['CATEGORY_PROMOTIONS'],
      hasListUnsubscribe: true,
    }
  );
  assert.equal(result.category, 'newsletter');
  assert.equal(result.priority, 'low');
  assert.notEqual(result.category, 'needs_reply');
  assert.equal(result.suggestedAction, 'archive');
});

test('generateMorningDigest produces highlights and time calculations', () => {
  const sampleEmails: EmailMessage[] = [
    {
      id: '1',
      threadId: 't1',
      senderName: 'Sarah Lin',
      senderEmail: 'sarah@design.co',
      recipientEmail: 'jean@example.com',
      subject: 'Urgent: Need your approval on final design spec',
      snippet: 'Please check the mockups...',
      body: 'Can you review and approve today?',
      date: new Date().toISOString(),
      isRead: false,
      isStarred: true,
      priority: 'urgent',
      category: 'urgent_action',
      tags: ['Design', 'Work'],
      suggestedAction: 'reply',
      actionReason: 'Requires sign-off',
      status: 'inbox',
    },
    {
      id: '2',
      threadId: 't2',
      senderName: 'Spam Bot',
      senderEmail: 'claim@crypto.xyz',
      recipientEmail: 'jean@example.com',
      subject: 'Free Bitcoin Deposit',
      snippet: 'Claim now',
      body: 'Click here to claim',
      date: new Date().toISOString(),
      isRead: false,
      isStarred: false,
      priority: 'low',
      category: 'spam',
      spamConfidence: 0.95,
      tags: ['Spam'],
      suggestedAction: 'delete',
      status: 'inbox',
    },
  ];

  const digest = generateMorningDigest(sampleEmails, 'Jean');
  assert.equal(digest.urgentCount, 1);
  assert.equal(digest.spamCount, 1);
  assert.ok(digest.estimatedMinutesToClear > 0);
  assert.ok(digest.keyHighlights.length > 0);
  assert.equal(digest.actionItems.length, 1);
  assert.equal(digest.actionItems[0].sender, 'Sarah Lin');
});

test('generateMorningDigest uses French greetings across all 3 time bands with and without first name', () => {
  const morningDate = new Date('2026-05-01T09:15:00');
  const afternoonDate = new Date('2026-05-01T14:30:00');
  const eveningDate = new Date('2026-05-01T20:00:00');

  // With first name
  const morningWithName = generateMorningDigest([], 'Jean', morningDate);
  assert.equal(morningWithName.greeting, 'Bonjour Jean');
  assert.equal(morningWithName.minutesSaved, 0);
  assert.deepEqual(morningWithName.keyHighlights, [
    'Aucun point en attente, votre boîte est à jour.',
  ]);

  const afternoonWithName = generateMorningDigest([], 'Jean', afternoonDate);
  assert.equal(afternoonWithName.greeting, 'Bon après-midi Jean');

  const eveningWithName = generateMorningDigest([], 'Jean', eveningDate);
  assert.equal(eveningWithName.greeting, 'Bonsoir Jean');

  // Without first name (empty, whitespace, undefined)
  assert.equal(generateMorningDigest([], '', morningDate).greeting, 'Bonjour');
  assert.equal(generateMorningDigest([], '   ', afternoonDate).greeting, 'Bon après-midi');
  assert.equal(generateMorningDigest([], undefined, eveningDate).greeting, 'Bonsoir');
});

test('classifyEmail returns French actionReason strings across categories', () => {
  const spam = classifyEmail({
    subject: 'Crypto giveaway',
    body: 'Verify your wallet now',
    senderEmail: 'bot@scam.xyz',
  });
  assert.equal(spam.actionReason, 'Détecté comme spam ou sollicitation indésirable');

  const general = classifyEmail({
    subject: 'Notes de la réunion',
    body: 'Voici le compte-rendu de ce matin.',
    senderEmail: 'alice@entreprise.ch',
  });
  assert.equal(general.actionReason, 'Correspondance générale');
});

test('generateDraftResponse generates contextual reply tone', () => {
  const email: EmailMessage = {
    id: '3',
    threadId: 't3',
    senderName: 'Alex Rivera',
    senderEmail: 'alex@startup.co',
    recipientEmail: 'jean@example.com',
    subject: 'Quick meeting tomorrow at 10am?',
    snippet: 'Are you free for a call?',
    body: 'Could we schedule a 15 min calendar sync tomorrow?',
    date: new Date().toISOString(),
    isRead: false,
    isStarred: false,
    priority: 'action_needed',
    category: 'needs_reply',
    tags: ['Meeting'],
    status: 'inbox',
  };

  const conciseDraft = generateDraftResponse(email, 'concise');
  assert.ok(conciseDraft.includes('Hi Alex'));
  assert.ok(conciseDraft.includes('works well for me'));

  const friendlyDraft = generateDraftResponse(email, 'friendly');
  assert.ok(friendlyDraft.includes('Hey Alex!'));
});

test('executeActModeSweep automatically trashes spam and logs action', () => {
  const emails: EmailMessage[] = [
    {
      id: 's1',
      threadId: 'ts1',
      senderName: 'Fraudster',
      senderEmail: 'fake@scam.xyz',
      recipientEmail: 'jean@example.com',
      subject: 'Lottery prize wire transfer',
      snippet: 'You won $10,000,000',
      body: 'Wire transfer prize',
      date: new Date().toISOString(),
      isRead: false,
      isStarred: false,
      priority: 'low',
      category: 'spam',
      spamConfidence: 0.96,
      tags: ['Spam'],
      status: 'inbox',
    },
    {
      id: 's2',
      threadId: 'ts2',
      senderName: 'Colleague',
      senderEmail: 'colleague@work.com',
      recipientEmail: 'jean@example.com',
      subject: 'Quarterly review slides',
      snippet: 'Here are the draft slides',
      body: 'Please look over slide 4',
      date: new Date().toISOString(),
      isRead: false,
      isStarred: false,
      priority: 'action_needed',
      category: 'needs_reply',
      tags: ['Work'],
      status: 'inbox',
    },
  ];

  const result = executeActModeSweep(emails);
  assert.equal(result.affectedCount, 1);
  assert.equal(result.actionRecord.type, 'trash_spam');
  assert.equal(result.actionRecord.title, 'Nettoyage automatique de 1 spam');
  assert.equal(
    result.actionRecord.details,
    'Messages indésirables déplacés vers la Corbeille.'
  );
  assert.equal(result.actionRecord.targetEmailIds[0], 's1');
  const trashed = result.updatedEmails.find((e) => e.id === 's1');
  assert.equal(trashed?.status, 'trashed');
  const preserved = result.updatedEmails.find((e) => e.id === 's2');
  assert.equal(preserved?.status, 'inbox');
});
