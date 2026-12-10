/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampComposePosition,
  clampComposeDimensions,
  toggleExpandComposeSize,
  toggleCompactComposeSize,
} from './composeWindow';

test('clampComposePosition keeps floating compose window strictly within viewport bounds', () => {
  // Dragging too far left/top clamps to margin
  assert.deepEqual(
    clampComposePosition({
      x: -120,
      y: -50,
      windowWidth: 480,
      windowHeight: 420,
      viewportWidth: 1440,
      viewportHeight: 900,
    }),
    { x: 8, y: 8 }
  );

  // Dragging too far right/bottom clamps inside right/bottom edges
  assert.deepEqual(
    clampComposePosition({
      x: 1300,
      y: 800,
      windowWidth: 480,
      windowHeight: 420,
      viewportWidth: 1440,
      viewportHeight: 900,
    }),
    { x: 952, y: 472 }
  );

  // Valid in-bounds position is preserved
  assert.deepEqual(
    clampComposePosition({
      x: 320,
      y: 180,
      windowWidth: 480,
      windowHeight: 420,
      viewportWidth: 1440,
      viewportHeight: 900,
    }),
    { x: 320, y: 180 }
  );
});

test('clampComposeDimensions enforces 380px..92vw width and 320px..85vh height limits', () => {
  // Below minimums
  assert.deepEqual(
    clampComposeDimensions({
      width: 200,
      height: 150,
      viewportWidth: 1440,
      viewportHeight: 900,
    }),
    { width: 380, height: 320 }
  );

  // Above maximums (92% of 1440 = 1324, 85% of 900 = 765)
  assert.deepEqual(
    clampComposeDimensions({
      width: 2000,
      height: 1200,
      viewportWidth: 1440,
      viewportHeight: 900,
    }),
    { width: 1324, height: 765 }
  );

  // Within valid bounds
  assert.deepEqual(
    clampComposeDimensions({
      width: 620,
      height: 510,
      viewportWidth: 1440,
      viewportHeight: 900,
    }),
    { width: 620, height: 510 }
  );
});

test('size toggle helpers switch cleanly across compact, normal, expanded, and custom states', () => {
  assert.equal(toggleExpandComposeSize('normal'), 'expanded');
  assert.equal(toggleExpandComposeSize('expanded'), 'normal');
  assert.equal(toggleExpandComposeSize('compact'), 'expanded');
  assert.equal(toggleExpandComposeSize('custom'), 'expanded');

  assert.equal(toggleCompactComposeSize('normal', 'normal'), 'compact');
  assert.equal(toggleCompactComposeSize('expanded', 'expanded'), 'compact');
  assert.equal(toggleCompactComposeSize('custom', 'custom'), 'compact');
  assert.equal(toggleCompactComposeSize('compact', 'custom'), 'custom');
  assert.equal(toggleCompactComposeSize('compact', 'expanded'), 'expanded');
  assert.equal(toggleCompactComposeSize('compact', 'normal'), 'normal');
});
