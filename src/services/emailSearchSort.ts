/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EmailMessage, EmailPriority } from '../types';

export type SortOption =
  | 'date_desc'
  | 'date_asc'
  | 'priority_desc'
  | 'priority_asc';

export interface SortOptionMeta {
  id: SortOption;
  label: string;
  shortLabel: string;
}

export const SORT_OPTIONS: SortOptionMeta[] = [
  { id: 'date_desc', label: 'Date: Newest first', shortLabel: 'Newest' },
  { id: 'date_asc', label: 'Date: Oldest first', shortLabel: 'Oldest' },
  { id: 'priority_desc', label: 'Priority: High to low', shortLabel: 'High priority' },
  { id: 'priority_asc', label: 'Priority: Low to high', shortLabel: 'Low priority' },
];

const PRIORITY_WEIGHTS: Record<EmailPriority, number> = {
  urgent: 4,
  action_needed: 3,
  fyi: 2,
  low: 1,
};

/**
 * Filters a list of emails based on query matching sender, subject, snippet, or body keywords.
 */
export function filterEmails(
  emails: EmailMessage[],
  query: string,
  categoryFilter: string = 'all'
): EmailMessage[] {
  let result = emails;

  // 1. Category / Status filter
  if (categoryFilter !== 'all') {
    if (categoryFilter === 'unread') {
      result = result.filter((e) => !e.isRead);
    } else if (categoryFilter === 'needs_reply') {
      result = result.filter(
        (e) => e.category === 'needs_reply' || e.suggestedAction === 'reply'
      );
    } else if (categoryFilter === 'urgent') {
      result = result.filter(
        (e) => e.priority === 'urgent' || e.category === 'urgent_action'
      );
    } else if (categoryFilter === 'starred') {
      result = result.filter((e) => e.isStarred);
    } else {
      result = result.filter((e) => e.category === categoryFilter);
    }
  }

  // 2. Text keyword query
  const trimmed = query.trim().toLowerCase();
  if (!trimmed) {
    return result;
  }

  const terms = trimmed.split(/\s+/).filter(Boolean);

  return result.filter((email) => {
    const searchableText = [
      email.senderName || '',
      email.senderEmail || '',
      email.subject || '',
      email.snippet || '',
      email.body || '',
      ...(email.tags || []),
    ]
      .join(' ')
      .toLowerCase();

    // All terms must be present
    return terms.every((term) => searchableText.includes(term));
  });
}

/**
 * Sorts emails according to the selected sorting strategy.
 */
export function sortEmails(
  emails: EmailMessage[],
  sortBy: SortOption
): EmailMessage[] {
  const cloned = [...emails];

  return cloned.sort((a, b) => {
    switch (sortBy) {
      case 'date_desc': {
        const timeA = new Date(a.date).getTime();
        const timeB = new Date(b.date).getTime();
        return timeB - timeA;
      }
      case 'date_asc': {
        const timeA = new Date(a.date).getTime();
        const timeB = new Date(b.date).getTime();
        return timeA - timeB;
      }
      case 'priority_desc': {
        const weightA = PRIORITY_WEIGHTS[a.priority] || 0;
        const weightB = PRIORITY_WEIGHTS[b.priority] || 0;
        if (weightB !== weightA) {
          return weightB - weightA;
        }
        // Secondary sort: newest first
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      }
      case 'priority_asc': {
        const weightA = PRIORITY_WEIGHTS[a.priority] || 0;
        const weightB = PRIORITY_WEIGHTS[b.priority] || 0;
        if (weightA !== weightB) {
          return weightA - weightB;
        }
        // Secondary sort: newest first
        return new Date(b.date).getTime() - new Date(a.date).getTime();
      }
      default:
        return 0;
    }
  });
}
