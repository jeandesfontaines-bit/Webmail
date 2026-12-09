/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyGoogleAuthError } from './authError';

test('classifyGoogleAuthError treats popup-closed-by-user as cancellation', () => {
  const standalone = classifyGoogleAuthError(
    { code: 'auth/popup-closed-by-user', message: 'Firebase: Error (auth/popup-closed-by-user).' },
    false
  );
  assert.equal(standalone.kind, 'cancelled');
  assert.equal(standalone.isUserCancellation, true);
  assert.equal(standalone.suggestNewTab, false);

  const embedded = classifyGoogleAuthError(
    { code: 'auth/popup-closed-by-user' },
    true
  );
  assert.equal(embedded.kind, 'cancelled');
  assert.equal(embedded.isUserCancellation, true);
  assert.equal(embedded.suggestNewTab, true);
  assert.match(embedded.message, /nouvel onglet/i);
});

test('classifyGoogleAuthError detects popup-blocked and storage partitioning', () => {
  const blocked = classifyGoogleAuthError({ code: 'auth/popup-blocked' }, true);
  assert.equal(blocked.kind, 'popup_blocked');
  assert.equal(blocked.isUserCancellation, false);
  assert.equal(blocked.suggestNewTab, true);

  const partitioned = classifyGoogleAuthError(
    { message: 'Unable to process request due to missing initial state' },
    true
  );
  assert.equal(partitioned.kind, 'storage_partitioned');
  assert.equal(partitioned.suggestNewTab, true);
});

test('classifyGoogleAuthError detects unauthorized-domain and network failures', () => {
  const domainErr = classifyGoogleAuthError({ code: 'auth/unauthorized-domain' }, false);
  assert.equal(domainErr.kind, 'unauthorized_domain');
  assert.equal(domainErr.suggestNewTab, false);

  const netErr = classifyGoogleAuthError({ code: 'auth/network-request-failed' }, false);
  assert.equal(netErr.kind, 'network');
  assert.match(netErr.message, /connexion internet/i);
});
