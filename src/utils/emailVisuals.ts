/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EmailCategory, EmailMessage } from '../types';

export interface SenderAvatarStyle {
  initials: string;
  bgClass: string;
  textClass: string;
  ringClass: string;
}

const AVATAR_PALETTES: Array<{ bgClass: string; textClass: string; ringClass: string }> = [
  { bgClass: 'bg-blue-100', textClass: 'text-blue-700', ringClass: 'ring-blue-200/70' },
  { bgClass: 'bg-emerald-100', textClass: 'text-emerald-700', ringClass: 'ring-emerald-200/70' },
  { bgClass: 'bg-violet-100', textClass: 'text-violet-700', ringClass: 'ring-violet-200/70' },
  { bgClass: 'bg-amber-100', textClass: 'text-amber-800', ringClass: 'ring-amber-200/70' },
  { bgClass: 'bg-rose-100', textClass: 'text-rose-700', ringClass: 'ring-rose-200/70' },
  { bgClass: 'bg-cyan-100', textClass: 'text-cyan-800', ringClass: 'ring-cyan-200/70' },
  { bgClass: 'bg-indigo-100', textClass: 'text-indigo-700', ringClass: 'ring-indigo-200/70' },
  { bgClass: 'bg-teal-100', textClass: 'text-teal-700', ringClass: 'ring-teal-200/70' },
  { bgClass: 'bg-orange-100', textClass: 'text-orange-800', ringClass: 'ring-orange-200/70' },
  { bgClass: 'bg-fuchsia-100', textClass: 'text-fuchsia-700', ringClass: 'ring-fuchsia-200/70' },
];

/**
 * Computes a stable non-negative 32-bit hash for deterministic sender styling.
 */
export function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Extracts crisp 1–2 letter initials from a sender name or email address.
 */
export function getSenderInitials(senderName?: string, senderEmail?: string): string {
  const cleanName = (senderName || '')
    .replace(/["'<>()]/g, '')
    .trim();

  if (cleanName && !cleanName.includes('@')) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return cleanName.slice(0, 2).toUpperCase();
  }

  const emailLocal = (senderEmail || cleanName || '?').split('@')[0].replace(/[^a-zA-Z0-9]/g, '');
  if (emailLocal.length >= 2) {
    return emailLocal.slice(0, 2).toUpperCase();
  }
  return (emailLocal[0] || '?').toUpperCase();
}

/**
 * Returns deterministic, high-contrast avatar colors + initials for a sender.
 */
export function getSenderAvatarStyle(senderName?: string, senderEmail?: string): SenderAvatarStyle {
  const key = (senderEmail || senderName || 'unknown').trim().toLowerCase();
  const paletteIndex = hashString(key) % AVATAR_PALETTES.length;
  const palette = AVATAR_PALETTES[paletteIndex];

  return {
    initials: getSenderInitials(senderName, senderEmail),
    ...palette,
  };
}

export interface CategoryBadgeMeta {
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotClass: string;
  iconColorClass: string;
}

export const CATEGORY_BADGE_MAP: Record<EmailCategory, CategoryBadgeMeta> = {
  urgent_action: {
    label: 'Urgent',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-700',
    borderClass: 'border-rose-200',
    dotClass: 'bg-rose-600',
    iconColorClass: 'text-rose-600',
  },
  needs_reply: {
    label: 'Action requise',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-800',
    borderClass: 'border-amber-200',
    dotClass: 'bg-amber-500',
    iconColorClass: 'text-amber-600',
  },
  assura: {
    label: 'Assura',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-800',
    borderClass: 'border-emerald-200',
    dotClass: 'bg-emerald-600',
    iconColorClass: 'text-emerald-600',
  },
  yuh: {
    label: 'Yuh',
    bgClass: 'bg-violet-50',
    textClass: 'text-violet-800',
    borderClass: 'border-violet-200',
    dotClass: 'bg-violet-600',
    iconColorClass: 'text-violet-600',
  },
  icloud: {
    label: 'iCloud',
    bgClass: 'bg-sky-50',
    textClass: 'text-sky-800',
    borderClass: 'border-sky-200',
    dotClass: 'bg-sky-600',
    iconColorClass: 'text-sky-600',
  },
  info: {
    label: 'Info & Reçus',
    bgClass: 'bg-cyan-50',
    textClass: 'text-cyan-800',
    borderClass: 'border-cyan-200',
    dotClass: 'bg-cyan-600',
    iconColorClass: 'text-cyan-600',
  },
  notification: {
    label: 'Info & Reçus',
    bgClass: 'bg-cyan-50',
    textClass: 'text-cyan-800',
    borderClass: 'border-cyan-200',
    dotClass: 'bg-cyan-600',
    iconColorClass: 'text-cyan-600',
  },
  newsletter: {
    label: 'Newsletter',
    bgClass: 'bg-orange-50',
    textClass: 'text-orange-800',
    borderClass: 'border-orange-200',
    dotClass: 'bg-orange-500',
    iconColorClass: 'text-orange-600',
  },
  spam: {
    label: 'Spam',
    bgClass: 'bg-red-50',
    textClass: 'text-red-700',
    borderClass: 'border-red-200',
    dotClass: 'bg-red-600',
    iconColorClass: 'text-red-600',
  },
  general: {
    label: 'Message',
    bgClass: 'bg-neutral-100',
    textClass: 'text-neutral-700',
    borderClass: 'border-neutral-200',
    dotClass: 'bg-neutral-500',
    iconColorClass: 'text-neutral-500',
  },
};

export function getCategoryBadgeMeta(category: EmailCategory): CategoryBadgeMeta {
  return CATEGORY_BADGE_MAP[category] || CATEGORY_BADGE_MAP.general;
}

/**
 * Returns the primary badge to display on an inbox email row.
 * Prioritizes Urgent / Action requise signals, then domain categories (Assura, Yuh, iCloud, Info, Spam, Newsletter).
 */
export function getRowBadges(email: EmailMessage): Array<CategoryBadgeMeta & { kind: 'urgent' | 'action' | 'category' }> {
  if (
    email.status === 'sent' ||
    email.status === 'trashed' ||
    email.status === 'draft' ||
    email.status === 'replied'
  ) {
    return [];
  }

  const badges: Array<CategoryBadgeMeta & { kind: 'urgent' | 'action' | 'category' }> = [];

  if (email.priority === 'urgent' || email.category === 'urgent_action') {
    badges.push({ ...CATEGORY_BADGE_MAP.urgent_action, kind: 'urgent' });
  } else if (email.category === 'needs_reply' || email.suggestedAction === 'reply') {
    badges.push({ ...CATEGORY_BADGE_MAP.needs_reply, kind: 'action' });
  }

  if (
    email.category === 'assura' ||
    email.category === 'yuh' ||
    email.category === 'icloud' ||
    email.category === 'spam' ||
    email.category === 'newsletter' ||
    email.category === 'info' ||
    email.category === 'notification'
  ) {
    badges.push({ ...CATEGORY_BADGE_MAP[email.category], kind: 'category' });
  } else if (email.isIcloudForward) {
    badges.push({ ...CATEGORY_BADGE_MAP.icloud, kind: 'category' });
  }

  return badges.slice(0, 2);
}

export function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

export function getCleanPreviewText(email: Pick<EmailMessage, 'snippet' | 'body'>): string {
  const raw = email.snippet || email.body || '';
  if (!raw) return '';
  const withoutTags = raw
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
}
