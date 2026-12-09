/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSenderAvatarStyle,
  getSenderInitials,
  getCategoryBadgeMeta,
  getRowBadges,
  getCleanPreviewText,
} from './emailVisuals';
import { EmailMessage } from '../types';

test('getSenderAvatarStyle is deterministic for the same sender email', () => {
  const first = getSenderAvatarStyle('Claire Moreau', 'claire@studio-nord.ch');
  const second = getSenderAvatarStyle('Claire Moreau', 'CLAIRE@STUDIO-NORD.CH');
  assert.equal(first.bgClass, second.bgClass);
  assert.equal(first.textClass, second.textClass);
  assert.equal(first.initials, 'CM');
});

test('getSenderInitials handles single names and email-only senders', () => {
  assert.equal(getSenderInitials('Assura', 'no-reply@assura.ch'), 'AS');
  assert.equal(getSenderInitials('', 'contact@yuh.com'), 'CO');
  assert.equal(getSenderInitials('Jean-Luc Picard', 'jl@starfleet.org'), 'JP');
});

test('getCategoryBadgeMeta returns distinct styles for Assura, Yuh, iCloud, Urgent, and Needs Reply', () => {
  const assura = getCategoryBadgeMeta('assura');
  const yuh = getCategoryBadgeMeta('yuh');
  const icloud = getCategoryBadgeMeta('icloud');
  const urgent = getCategoryBadgeMeta('urgent_action');
  const reply = getCategoryBadgeMeta('needs_reply');

  assert.equal(assura.label, 'Assura');
  assert.equal(yuh.label, 'Yuh');
  assert.equal(icloud.label, 'iCloud');
  assert.equal(urgent.label, 'Urgent');
  assert.equal(reply.label, 'Action requise');

  const uniqueBackgrounds = new Set([
    assura.bgClass,
    yuh.bgClass,
    icloud.bgClass,
    urgent.bgClass,
    reply.bgClass,
  ]);
  assert.equal(uniqueBackgrounds.size, 5);
});

test('getRowBadges surfaces urgent and domain category badges cleanly', () => {
  const baseEmail: EmailMessage = {
    id: 'e1',
    threadId: 't1',
    senderName: 'Yuh Bank',
    senderEmail: 'alerts@yuh.com',
    recipientEmail: 'jean@example.com',
    subject: 'Validation requise',
    snippet: 'Merci de confirmer',
    body: 'Merci de confirmer',
    date: new Date().toISOString(),
    isRead: false,
    isStarred: false,
    priority: 'urgent',
    category: 'yuh',
    tags: [],
    status: 'inbox',
  };

  const badges = getRowBadges(baseEmail);
  assert.equal(badges.length, 2);
  assert.equal(badges[0].label, 'Urgent');
  assert.equal(badges[1].label, 'Yuh');
});

test('getCleanPreviewText strips HTML tags and decodes entities', () => {
  const preview = getCleanPreviewText({
    snippet: '<p>Bonjour &amp; bienvenue&nbsp;chez <strong>Assura</strong></p>',
    body: '',
  });
  assert.equal(preview, 'Bonjour & bienvenue chez Assura');
});
