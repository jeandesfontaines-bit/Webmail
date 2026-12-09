/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidEmailAddress,
  parseAndValidateRecipients,
} from './emailValidation';

test('isValidEmailAddress rejects naive invalid addresses and accepts valid ones', () => {
  assert.equal(isValidEmailAddress('alice@example.com'), true);
  assert.equal(isValidEmailAddress('jean.desfontaines+work@company.ch'), true);

  assert.equal(isValidEmailAddress('@..'), false);
  assert.equal(isValidEmailAddress('a@b.'), false);
  assert.equal(isValidEmailAddress('a@b.c'), false);
  assert.equal(isValidEmailAddress('user..name@example.com'), false);
  assert.equal(isValidEmailAddress('not-an-email'), false);
  assert.equal(isValidEmailAddress('user @example.com'), false);
});

test('parseAndValidateRecipients supports comma-separated multi-recipients and deduplicates', () => {
  const res = parseAndValidateRecipients(
    'alice@example.com, Bob <bob@company.ch>, alice@example.com'
  );
  assert.equal(res.valid, true);
  assert.deepEqual(res.recipients, ['alice@example.com', 'bob@company.ch']);
  assert.deepEqual(res.invalidRecipients, []);
});

test('parseAndValidateRecipients reports exact invalid addresses in multi-recipient input', () => {
  const res = parseAndValidateRecipients('alice@example.com, @.., a@b.');
  assert.equal(res.valid, false);
  assert.deepEqual(res.invalidRecipients, ['@..', 'a@b.']);
  assert.match(res.error || '', /@../);
  assert.match(res.error || '', /a@b\./);
});
