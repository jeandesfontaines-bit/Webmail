/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeRfcMessageId,
  buildRawRfc2822Email,
  resolveUnsubscribeRequest,
} from './gmailHeaders';

test('normalizeRfcMessageId accepts RFC 5322 Message-IDs and rejects bare Gmail hex threadIds', () => {
  assert.equal(
    normalizeRfcMessageId('<CAFx12345@mail.gmail.com>'),
    '<CAFx12345@mail.gmail.com>'
  );
  assert.equal(normalizeRfcMessageId('msg-42@outlook.com'), '<msg-42@outlook.com>');
  assert.equal(normalizeRfcMessageId('18f3a9c2b1e0d412'), null);
  assert.equal(normalizeRfcMessageId(''), null);
});

test('buildRawRfc2822Email sets valid In-Reply-To and References chain without header injection', () => {
  const raw = buildRawRfc2822Email({
    to: 'alice@example.com\r\nBcc: attacker@evil.test',
    subject: 'Facture mars',
    body: 'Bien reçu, merci.',
    isReply: true,
    inReplyToMessageId: '<parent-2@company.ch>',
    existingReferences: '<root-1@company.ch> <parent-2@company.ch>',
  });

  assert.match(raw, /Subject: Re: Facture mars/);
  assert.match(raw, /In-Reply-To: <parent-2@company\.ch>/);
  assert.match(raw, /References: <root-1@company\.ch> <parent-2@company\.ch>/);
  assert.doesNotMatch(raw, /\r\nBcc:/);
});

test('buildRawRfc2822Email omits In-Reply-To and References when only a hex threadId is passed', () => {
  const raw = buildRawRfc2822Email({
    to: 'bob@example.com',
    subject: 'Re: Bonjour',
    body: 'Salut Bob',
    isReply: true,
    inReplyToMessageId: '18f3a9c2b1e0d412',
  });

  assert.match(raw, /Subject: Re: Bonjour/);
  assert.doesNotMatch(raw, /In-Reply-To:/);
  assert.doesNotMatch(raw, /References:/);
});

test('resolveUnsubscribeRequest uses POST only when List-Unsubscribe-Post is present (RFC 8058)', () => {
  const oneClick = resolveUnsubscribeRequest(
    '<mailto:unsub@news.example.com>, <https://news.example.com/unsub?id=9>',
    'List-Unsubscribe=One-Click'
  );
  assert.deepEqual(oneClick, {
    url: 'https://news.example.com/unsub?id=9',
    method: 'POST',
    body: 'List-Unsubscribe=One-Click',
    contentType: 'application/x-www-form-urlencoded',
  });

  const getOnly = resolveUnsubscribeRequest(
    '<https://news.example.com/unsub?id=9>',
    undefined
  );
  assert.deepEqual(getOnly, {
    url: 'https://news.example.com/unsub?id=9',
    method: 'GET',
  });

  // Rejects localhost/private URLs
  assert.equal(
    resolveUnsubscribeRequest('<http://127.0.0.1/unsub>', 'List-Unsubscribe=One-Click'),
    null
  );
});
