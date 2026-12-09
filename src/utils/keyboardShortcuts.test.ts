/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveGlobalShortcut } from './keyboardShortcuts';

test('never intercepts Cmd+C, Ctrl+C, or any modifier shortcut on Mac/Windows', () => {
  assert.equal(resolveGlobalShortcut({ key: 'c', metaKey: true }), null);
  assert.equal(resolveGlobalShortcut({ key: 'c', ctrlKey: true }), null);
  assert.equal(resolveGlobalShortcut({ key: 'n', metaKey: true }), null);
  assert.equal(resolveGlobalShortcut({ key: 'n', ctrlKey: true }), null);
  assert.equal(resolveGlobalShortcut({ key: 'e', metaKey: true }), null);
  assert.equal(resolveGlobalShortcut({ key: 'd', metaKey: true }), null);
  assert.equal(resolveGlobalShortcut({ key: 'n', altKey: true }), null);
});

test('binds bare c (Gmail standard) and n to compose, while respecting text selection', () => {
  assert.equal(resolveGlobalShortcut({ key: 'c' }), 'compose_new');
  assert.equal(resolveGlobalShortcut({ key: 'n' }), 'compose_new');
  assert.equal(resolveGlobalShortcut({ key: 'c', hasTextSelection: true }), null);
  assert.equal(resolveGlobalShortcut({ key: 'C', shiftKey: true }), null);
});

test('resolves standard single-key navigation and action shortcuts', () => {
  assert.equal(resolveGlobalShortcut({ key: '?' }), 'toggle_shortcuts');
  assert.equal(resolveGlobalShortcut({ key: '/', shiftKey: true }), 'toggle_shortcuts');
  assert.equal(resolveGlobalShortcut({ key: '/' }), 'focus_search');
  assert.equal(resolveGlobalShortcut({ key: 'j' }), 'select_next');
  assert.equal(resolveGlobalShortcut({ key: 'ArrowDown' }), 'select_next');
  assert.equal(resolveGlobalShortcut({ key: 'k' }), 'select_prev');
  assert.equal(resolveGlobalShortcut({ key: 'ArrowUp' }), 'select_prev');
  assert.equal(resolveGlobalShortcut({ key: 'e' }), 'archive_selected');
  assert.equal(resolveGlobalShortcut({ key: 'd' }), 'trash_selected');
  assert.equal(resolveGlobalShortcut({ key: 'Delete' }), 'trash_selected');
  assert.equal(resolveGlobalShortcut({ key: 'Escape' }), 'escape');
});
