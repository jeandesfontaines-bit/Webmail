/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ComposeWindowSize = 'compact' | 'normal' | 'expanded' | 'custom';
export type OpenComposeWindowSize = 'normal' | 'expanded' | 'custom';

export interface WindowPosition {
  x: number;
  y: number;
}

export interface ComposeDimensions {
  width: number;
  height: number;
}

export const COMPOSE_MIN_WIDTH = 380;
export const COMPOSE_MIN_HEIGHT = 320;
export const COMPOSE_MAX_WIDTH_RATIO = 0.92;
export const COMPOSE_MAX_HEIGHT_RATIO = 0.85;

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
 * Clamps free-resized compose window dimensions between:
 * - width: 380px .. 92vw
 * - height: 320px .. 85vh
 */
export function clampComposeDimensions(params: {
  width: number;
  height: number;
  viewportWidth: number;
  viewportHeight: number;
}): ComposeDimensions {
  const { width, height, viewportWidth, viewportHeight } = params;
  const maxWidth = Math.max(
    COMPOSE_MIN_WIDTH,
    Math.floor(viewportWidth * COMPOSE_MAX_WIDTH_RATIO)
  );
  const maxHeight = Math.max(
    COMPOSE_MIN_HEIGHT,
    Math.floor(viewportHeight * COMPOSE_MAX_HEIGHT_RATIO)
  );

  return {
    width: Math.round(Math.min(Math.max(COMPOSE_MIN_WIDTH, width), maxWidth)),
    height: Math.round(Math.min(Math.max(COMPOSE_MIN_HEIGHT, height), maxHeight)),
  };
}

/**
 * Computes the next ComposeWindowSize when toggling between Normal and Expanded,
 * or toggling Compact mode (preserving Custom size when collapsing & reopening).
 */
export function toggleExpandComposeSize(
  current: ComposeWindowSize
): 'normal' | 'expanded' {
  return current === 'expanded' ? 'normal' : 'expanded';
}

export function toggleCompactComposeSize(
  current: ComposeWindowSize,
  lastOpenSize: OpenComposeWindowSize = 'normal'
): ComposeWindowSize {
  return current === 'compact' ? lastOpenSize : 'compact';
}
