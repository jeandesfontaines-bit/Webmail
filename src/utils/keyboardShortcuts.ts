/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type GlobalShortcutAction =
  | 'toggle_shortcuts'
  | 'compose_new'
  | 'escape'
  | 'focus_search'
  | 'select_next'
  | 'select_prev'
  | 'archive_selected'
  | 'trash_selected';

export interface ShortcutKeyEvent {
  key: string;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  hasTextSelection?: boolean;
}

/**
 * Resolves single-key navigation/action shortcuts while strictly ignoring
 * OS/browser modifier combinations (Cmd+C, Ctrl+C, Cmd+R, Cmd+N, etc.).
 */
export function resolveGlobalShortcut(
  e: ShortcutKeyEvent
): GlobalShortcutAction | null {
  // Never hijack OS/browser modifier shortcuts (e.g. Cmd+C copy on Mac, Ctrl+C on Windows)
  if (e.metaKey || e.ctrlKey || e.altKey) {
    return null;
  }

  if (e.key === '?' || (e.shiftKey && e.key === '/')) {
    return 'toggle_shortcuts';
  }

  if (e.key === 'Escape') {
    return 'escape';
  }

  if (e.key === '/') {
    return 'focus_search';
  }

  if (e.key === 'ArrowDown') {
    return 'select_next';
  }

  if (e.key === 'ArrowUp') {
    return 'select_prev';
  }

  if (e.key === 'Delete') {
    return 'trash_selected';
  }

  // Ignore shifted letter combos for single-letter shortcuts
  if (e.shiftKey) {
    return null;
  }

  switch (e.key) {
    case 'c':
      if (e.hasTextSelection) return null;
      return 'compose_new';
    case 'n':
      return 'compose_new';
    case 'j':
      return 'select_next';
    case 'k':
      return 'select_prev';
    case 'e':
      return 'archive_selected';
    case 'd':
      return 'trash_selected';
    default:
      return null;
  }
}
