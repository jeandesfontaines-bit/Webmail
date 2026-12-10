/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ComposeWindowSize = 'compact' | 'normal' | 'expanded';

export interface WindowPosition {
  x: number;
  y: number;
}

/**
 * Clamps a floating compose window's top-left (x, y) coordinates so it always
 * stays reachable within the browser viewport with a comfortable margin.
 */
export function clampComposePosition(params: {
  x: number;
  y: number;
  windowWidth: number;
  windowHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  margin?: number;
}): WindowPosition {
  const {
    x,
    y,
    windowWidth,
    windowHeight,
    viewportWidth,
    viewportHeight,
    margin = 8,
  } = params;

  const maxX = Math.max(margin, viewportWidth - windowWidth - margin);
  const maxY = Math.max(margin, viewportHeight - windowHeight - margin);

  return {
    x: Math.round(Math.min(Math.max(margin, x), maxX)),
    y: Math.round(Math.min(Math.max(margin, y), maxY)),
  };
}

/**
 * Computes the next ComposeWindowSize when toggling between Normal and Expanded,
 * or toggling Compact mode.
 */
export function toggleExpandComposeSize(
  current: ComposeWindowSize
): ComposeWindowSize {
  return current === 'expanded' ? 'normal' : 'expanded';
}

export function toggleCompactComposeSize(
  current: ComposeWindowSize,
  lastOpenSize: 'normal' | 'expanded' = 'normal'
): ComposeWindowSize {
  return current === 'compact' ? lastOpenSize : 'compact';
}
