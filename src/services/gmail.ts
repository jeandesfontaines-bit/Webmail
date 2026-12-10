/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EmailMessage, GmailFolder, GmailLabelCounts } from '../types';
import { classifyEmail, generateDraftResponse } from './assistant';
import { buildRawRfc2822Email, resolveUnsubscribeRequest } from './gmailHeaders';
import {
  buildGmailFolderListUrl,
  getFolderEmailStatus,
  parseGmailLabelCountsResponse,
  RawGmailLabel,
  RawGmailProfile,
} from '../utils/gmailCounts';

export interface ReplyThreadingHeaders {
  inReplyTo?: string;
  references?: string;
}

export const GMAIL_METADATA_HEADERS = [
  'From',
  'To',
  'Subject',
  'Date',
  'Message-ID',
  'References',
  'List-Unsubscribe',
  'List-Unsubscribe-Post',
  'List-Id',
  'Precedence',
  'Delivered-To',
  'X-Forwarded-To',
] as const;

export const GMAIL_LIST_BATCH_SIZE = 10;

interface GmailHeader {
  name: string;
  value: string;
}

interface GmailPart {
  filename?: string;
  mimeType: string;
  body?: {
    data?: string;
    attachmentId?: string;
    size?: number;
  };
  parts?: GmailPart[];
}

interface GmailMessageDetail {
  id: string;
  threadId: string;
  labelIds?: string[];
  snippet?: string;
  internalDate?: string;
  payload?: {
    headers?: GmailHeader[];
    mimeType?: string;
    body?: {
      data?: string;
    };
    parts?: GmailPart[];
  };
}

export interface GmailFullMessageContent {
  body: string;
  attachments?: EmailMessage['attachments'];
  rfcMessageId?: string;
  references?: string;
}

/**
 * In-memory cache of full message bodies keyed by Gmail message id.
 */
const fullMessageBodyCache = new Map<string, GmailFullMessageContent>();

export function getCachedGmailMessageBody(
  messageId: string
): GmailFullMessageContent | undefined {
  return fullMessageBodyCache.get(messageId);
}

export function clearGmailBodyCache(): void {
  fullMessageBodyCache.clear();
}

/**
 * Builds the Gmail `format=metadata` URL with explicit metadataHeaders so list
 * loading transfers only minimal headers + snippet instead of full MIME trees.
 */
export function buildGmailMetadataUrl(
  messageId: string,
  folder: GmailFolder = 'inbox',
  draftId?: string
): string {
  const headerParams = GMAIL_METADATA_HEADERS.map(
    (h) => `metadataHeaders=${encodeURIComponent(h)}`
  ).join('&');

  // Gmail messages.get accepts format=metadata + metadataHeaders for all folders
  // (drafts.list also provides message.id; fall back to drafts.get only if missing).
  if (folder === 'drafts' && draftId && !messageId) {
    return `https://gmail.googleapis.com/gmail/v1/users/me/drafts/${encodeURIComponent(draftId)}?format=metadata`;
  }

  return `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}?format=metadata&${headerParams}`;
}

/**
 * Decodes standard base64url string to UTF-8
 */
function decodeBase64Url(input: string): string {
  try {
    const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = atob(base64);
    return decodeURIComponent(
      Array.prototype.map
        .call(decoded, (c: string) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
  } catch {
    try {
      return atob(input.replace(/-/g, '+').replace(/_/g, '/'));
    } catch {
      return '';
    }
  }
}

/**
 * Encodes UTF-8 string to base64url for Gmail API
 */
function encodeBase64Url(str: string): string {
  const utf8 = encodeURIComponent(str).replace(/%([0-9A-F]{2})/g, (_, p1) =>
    String.fromCharCode(parseInt(p1, 16))
  );
  return btoa(utf8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Extracts plain text or HTML content from complex MIME parts
 */
function extractBodyFromPayload(payload?: GmailMessageDetail['payload']): { bodyText: string; htmlBody?: string } {
  if (!payload) return { bodyText: '' };

  let plainText = '';
  let htmlText = '';

  if (payload.body?.data) {
    const decoded = decodeBase64Url(payload.body.data);
    if (payload.mimeType === 'text/html') {
      htmlText = decoded;
    } else {
      plainText = decoded;
    }
  }

  function traverseParts(parts?: GmailPart[]) {
    if (!parts) return;
    for (const part of parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        plainText = decodeBase64Url(part.body.data);
      } else if (part.mimeType === 'text/html' && part.body?.data) {
        htmlText = decodeBase64Url(part.body.data);
      }
      if (part.parts) {
        traverseParts(part.parts);
      }
    }
  }

  traverseParts(payload.parts);

  const bodyText =
    plainText || (htmlText ? htmlText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '');
  return { bodyText, htmlBody: htmlText || undefined };
}

/**
 * Extracts attachments metadata from payload
 */
function extractAttachments(payload?: GmailMessageDetail['payload']): EmailMessage['attachments'] {
  const attachments: NonNullable<EmailMessage['attachments']> = [];
  if (!payload || !payload.parts) return attachments;

  function traverse(parts?: GmailPart[]) {
    if (!parts) return;
    for (const part of parts) {
      if (part.filename && part.body?.attachmentId) {
        attachments.push({
          id: part.body.attachmentId,
          filename: part.filename,
          mimeType: part.mimeType,
          size: part.body.size || 0,
          attachmentId: part.body.attachmentId,
        });
      }
      if (part.parts) {
        traverse(part.parts);
      }
    }
  }

  traverse(payload.parts);
  return attachments;
}

export interface GmailInboxPageResult {
  messages: EmailMessage[];
  nextPageToken?: string;
}

/**
 * Fetches the full MIME body + attachments of a single Gmail message on demand,
 * caching the result in memory by message id so reopening is instant.
 */
export async function fetchGmailMessageFull(
  accessToken: string,
  messageId: string,
  draftId?: string
): Promise<GmailFullMessageContent> {
  const cached = fullMessageBodyCache.get(messageId);
  if (cached) {
    return cached;
  }

  const url =
    draftId && messageId.startsWith('draft-')
      ? `https://gmail.googleapis.com/gmail/v1/users/me/drafts/${encodeURIComponent(draftId)}?format=full`
      : `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(messageId)}?format=full`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    throw new Error(`Gmail API error (${res.status}): ${await res.text()}`);
  }

  const json = await res.json();
  const detail: GmailMessageDetail = json?.message ? (json.message as GmailMessageDetail) : (json as GmailMessageDetail);
  const headers = detail.payload?.headers || [];
  const getHeader = (name: string) =>
    headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

  const { bodyText, htmlBody } = extractBodyFromPayload(detail.payload);
  const attachments = extractAttachments(detail.payload);

  const result: GmailFullMessageContent = {
    body: htmlBody || bodyText || detail.snippet || '',
    attachments: attachments && attachments.length > 0 ? attachments : undefined,
    rfcMessageId: getHeader('message-id') || undefined,
    references: getHeader('references') || undefined,
  };

  fullMessageBodyCache.set(messageId, result);
  return result;
}

/**
 * Fetches a page of messages for any Gmail folder (`inbox`, `sent`, `trash`, `drafts`)
 * using lightweight `format=metadata` requests in parallel batches of 10.
 * Full HTML/MIME body is lazy-loaded on open via `fetchGmailMessageFull` and cached by id.
 */
export async function fetchGmailInboxPage(
  accessToken: string,
  maxResults: number = 40,
  searchQuery?: string,
  pageToken?: string,
  folder: GmailFolder = 'inbox'
): Promise<GmailInboxPageResult> {
  const url = buildGmailFolderListUrl(folder, maxResults, searchQuery, pageToken);

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    },
  });

  if (!res.ok) {
    const errorText = await res.text();
    throw new Error(`Gmail API error (${res.status}): ${errorText}`);
  }

  const listData = await res.json();
  const nextPageToken: string | undefined = listData.nextPageToken || undefined;
  const folderStatus = getFolderEmailStatus(folder);
  const isInboxFolder = folder === 'inbox';

  // Drafts endpoint returns `{ drafts: [{ id, message: { id, threadId } }] }`
  const rawRefs: Array<{ messageId: string; draftId?: string }> =
    folder === 'drafts'
      ? ((listData.drafts || []) as Array<{ id: string; message?: { id: string } }>)
          .filter((d) => Boolean(d.id))
          .map((d) => ({ messageId: d.message?.id || '', draftId: d.id }))
      : ((listData.messages || []) as Array<{ id: string }>).map((m) => ({
          messageId: m.id,
        }));

  if (rawRefs.length === 0) {
    return { messages: [], nextPageToken: undefined };
  }

  const emails: EmailMessage[] = [];

  for (let i = 0; i < rawRefs.length; i += GMAIL_LIST_BATCH_SIZE) {
    const batch = rawRefs.slice(i, i + GMAIL_LIST_BATCH_SIZE);
    const detailPromises = batch.map(async (ref) => {
      try {
        const detailUrl = buildGmailMetadataUrl(ref.messageId, folder, ref.draftId);
        const detailRes = await fetch(detailUrl, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/json',
          },
        });
        if (!detailRes.ok) return null;
        const json = await detailRes.json();
        const detail: GmailMessageDetail | undefined = json?.message
          ? (json.message as GmailMessageDetail)
          : (json as GmailMessageDetail);
        if (!detail) return null;
        return { detail, draftId: ref.draftId };
      } catch (err) {
        console.warn(`Failed to fetch message metadata ${ref.messageId || ref.draftId}:`, err);
        return null;
      }
    });

    const results = await Promise.all(detailPromises);
    for (const item of results) {
      if (!item) continue;
      const { detail, draftId } = item;

      const headers = detail.payload?.headers || [];
      const getHeader = (name: string) =>
        headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

      const fromRaw = getHeader('from');
      const toRaw = getHeader('to');
      const deliveredTo = getHeader('delivered-to');
      const xForwardedTo = getHeader('x-forwarded-to');
      const subject = getHeader('subject') || '(Sans objet)';
      const dateHeader = getHeader('date');

      let senderName = fromRaw;
      let senderEmail = fromRaw;
      const match = fromRaw.match(/(.*)<(.*)>/);
      if (match) {
        senderName = match[1].replace(/["']/g, '').trim();
        senderEmail = match[2].trim();
      }

      const cachedFull = fullMessageBodyCache.get(detail.id);
      const snippet = detail.snippet || '';
      const bodyForList = cachedFull?.body || snippet;

      const isUnread = Boolean(detail.labelIds?.includes('UNREAD'));
      const isStarred = Boolean(detail.labelIds?.includes('STARRED'));

      const messageIdHeader = getHeader('message-id') || cachedFull?.rfcMessageId;
      const referencesHeader = getHeader('references') || cachedFull?.references;
      const listUnsubscribeHeader = getHeader('list-unsubscribe');
      const listUnsubscribePostHeader = getHeader('list-unsubscribe-post');

      let category: EmailMessage['category'] = 'general';
      let priority: EmailMessage['priority'] = 'fyi';
      let suggestedAction: EmailMessage['suggestedAction'] = 'none';
      let actionReason: string | undefined;
      let spamConfidence: number | undefined;
      let isIcloudForward = false;

      // Forced rules (Assura, Yuh, iCloud) and classifyEmail apply ONLY to the Inbox folder
      if (isInboxFolder) {
        isIcloudForward =
          toRaw.toLowerCase().includes('@icloud.com') ||
          toRaw.toLowerCase().includes('@me.com') ||
          toRaw.toLowerCase().includes('@mac.com') ||
          deliveredTo.toLowerCase().includes('@icloud.com') ||
          deliveredTo.toLowerCase().includes('@me.com') ||
          deliveredTo.toLowerCase().includes('@mac.com') ||
          xForwardedTo.toLowerCase().includes('@icloud.com') ||
          xForwardedTo.toLowerCase().includes('@me.com') ||
          xForwardedTo.toLowerCase().includes('@mac.com');

        const hasListUnsubscribe = Boolean(listUnsubscribeHeader || getHeader('list-id'));
        const precedence = getHeader('precedence').toLowerCase();
        const isBulk = precedence === 'bulk' || precedence === 'list';

        let forcedCategory: EmailMessage['category'] | undefined;
        let forcedAction: EmailMessage['suggestedAction'] | undefined;

        if (senderEmail.includes('assura.ch') || subject.toLowerCase().includes('assura')) {
          forcedCategory = 'assura';
          forcedAction = 'archive';
        } else if (senderEmail.includes('yuh.com')) {
          forcedCategory = 'yuh';
          if (
            subject.toLowerCase().includes('ta carte est bloquée') ||
            subject.toLowerCase().includes('ta carte est débloquée') ||
            subject.toLowerCase().includes('ta carte est debloquee') ||
            subject.toLowerCase().includes('card is blocked') ||
            subject.toLowerCase().includes('card is unblocked')
          ) {
            forcedAction = 'delete';
          } else {
            forcedAction = 'archive';
          }
        } else if (isIcloudForward && !isBulk) {
          forcedCategory = 'icloud';
        }

        const classification = classifyEmail(
          {
            subject,
            body: bodyForList,
            senderEmail,
            senderName,
          },
          {
            labels: detail.labelIds || [],
            hasListUnsubscribe: hasListUnsubscribe || isBulk,
          }
        );

        category = forcedCategory || classification.category;
        priority = classification.priority;
        suggestedAction = forcedAction || classification.suggestedAction;
        actionReason = classification.actionReason;
        spamConfidence = classification.spamConfidence;
      }

      const emailObj: EmailMessage = {
        id: detail.id,
        threadId: detail.threadId,
        gmailDraftId: draftId,
        rfcMessageId: messageIdHeader || undefined,
        references: referencesHeader || undefined,
        senderName: senderName || senderEmail,
        senderEmail,
        recipientEmail: toRaw,
        subject,
        snippet,
        body: bodyForList,
        isBodyLoaded: Boolean(cachedFull),
        date: dateHeader
          ? new Date(dateHeader).toISOString()
          : detail.internalDate
          ? new Date(Number(detail.internalDate)).toISOString()
          : new Date().toISOString(),
        isRead: folder === 'sent' || folder === 'drafts' ? true : !isUnread,
        isStarred,
        priority,
        category,
        tags:
          detail.labelIds?.filter((l) => !['INBOX', 'UNREAD', 'CATEGORY_PERSONAL'].includes(l)) ||
          [],
        suggestedAction,
        actionReason,
        spamConfidence,
        status: folderStatus,
        isIcloudForward,
        listUnsubscribe: listUnsubscribeHeader || undefined,
        listUnsubscribePost: listUnsubscribePostHeader || undefined,
        attachments: cachedFull?.attachments,
      };

      if (
        isInboxFolder &&
        suggestedAction === 'reply' &&
        (category === 'needs_reply' || category === 'urgent_action')
      ) {
        emailObj.suggestedDraftReply = generateDraftResponse(emailObj, 'concise');
      }

      emails.push(emailObj);
    }
  }

  return { messages: emails, nextPageToken };
}

/**
 * Fetches recent inbox messages via Gmail REST API (convenience wrapper)
 */
export async function fetchGmailInbox(
  accessToken: string,
  maxResults: number = 40,
  searchQuery?: string
): Promise<EmailMessage[]> {
  const page = await fetchGmailInboxPage(accessToken, maxResults, searchQuery);
  return page.messages;
}

/**
 * Fetches authoritative Gmail mailbox & system label counts via:
 * - users.getProfile (messagesTotal, threadsTotal)
 * - users.labels.get for INBOX, TRASH, DRAFT, SENT, SPAM
 */
export async function fetchGmailLabelCounts(
  accessToken: string
): Promise<GmailLabelCounts | null> {
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
  };

  const fetchJson = async <T>(url: string): Promise<T | null> => {
    try {
      const res = await fetch(url, { headers });
      if (!res.ok) return null;
      return (await res.json()) as T;
    } catch {
      return null;
    }
  };

  const base = 'https://gmail.googleapis.com/gmail/v1/users/me';
  const [profile, inbox, trash, draft, sent, spam] = await Promise.all([
    fetchJson<RawGmailProfile>(`${base}/profile`),
    fetchJson<RawGmailLabel>(`${base}/labels/INBOX`),
    fetchJson<RawGmailLabel>(`${base}/labels/TRASH`),
    fetchJson<RawGmailLabel>(`${base}/labels/DRAFT`),
    fetchJson<RawGmailLabel>(`${base}/labels/SENT`),
    fetchJson<RawGmailLabel>(`${base}/labels/SPAM`),
  ]);

  if (!profile && !inbox && !trash && !draft && !sent && !spam) {
    return null;
  }

  return parseGmailLabelCountsResponse(profile, {
    INBOX: inbox,
    TRASH: trash,
    DRAFT: draft,
    SENT: sent,
    SPAM: spam,
  });
}

/**
 * Fetch attachment data
 */
export async function fetchGmailAttachment(
  accessToken: string,
  messageId: string,
  attachmentId: string
): Promise<{ data: string; mimeType: string }> {
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/attachments/${attachmentId}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (!res.ok) {
    throw new Error(`Failed to fetch attachment: ${await res.text()}`);
  }
  const data = await res.json();
  return {
    data: data.data || '',
    mimeType: data.mimeType || 'application/octet-stream',
  };
}

/**
 * Execute List-Unsubscribe following RFC 8058:
 * Uses POST (List-Unsubscribe=One-Click) only when List-Unsubscribe-Post is present,
 * otherwise falls back to GET.
 */
export async function executeListUnsubscribe(
  unsubscribeHeader: string,
  unsubscribePostHeader?: string
): Promise<boolean> {
  try {
    const plan = resolveUnsubscribeRequest(unsubscribeHeader, unsubscribePostHeader);
    if (!plan) return false;

    if (plan.method === 'POST') {
      await fetch(plan.url, {
        method: 'POST',
        mode: 'no-cors',
        headers: plan.contentType ? { 'Content-Type': plan.contentType } : undefined,
        body: plan.body,
      });
    } else {
      await fetch(plan.url, {
        method: 'GET',
        mode: 'no-cors',
      });
    }
    return true;
  } catch (err) {
    console.warn('Unsubscribe request error:', err);
  }
  return false;
}

/**
 * Trash an email message
 */
export async function trashGmailMessage(accessToken: string, messageId: string): Promise<void> {
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/trash`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (!res.ok) {
    throw new Error(`Failed to trash message: ${await res.text()}`);
  }
}

/**
 * Untrash / restore an email message (for Undo)
 */
export async function untrashGmailMessage(accessToken: string, messageId: string): Promise<void> {
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/untrash`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (!res.ok) {
    throw new Error(`Failed to restore message: ${await res.text()}`);
  }
}

/**
 * Modify message labels
 */
export async function modifyGmailLabels(
  accessToken: string,
  messageId: string,
  addLabelIds: string[] = [],
  removeLabelIds: string[] = []
): Promise<void> {
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${messageId}/modify`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        addLabelIds,
        removeLabelIds,
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Failed to modify labels: ${await res.text()}`);
  }
}

/**
 * Mark a Gmail message as SPAM and remove it from INBOX
 */
export async function markGmailMessageAsSpam(
  accessToken: string,
  messageId: string
): Promise<void> {
  await modifyGmailLabels(accessToken, messageId, ['SPAM'], ['INBOX']);
}

/**
 * Create a draft in Gmail
 */
export async function createGmailDraft(
  accessToken: string,
  to: string,
  subject: string,
  body: string,
  threadId?: string,
  replyHeaders?: ReplyThreadingHeaders
): Promise<{ id: string }> {
  const rawEmail = buildRawRfc2822Email({
    to,
    subject,
    body,
    isReply: Boolean(threadId || replyHeaders?.inReplyTo),
    inReplyToMessageId: replyHeaders?.inReplyTo,
    existingReferences: replyHeaders?.references,
  });

  const encoded = encodeBase64Url(rawEmail);

  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/drafts`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      message: {
        raw: encoded,
        ...(threadId ? { threadId } : {}),
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Failed to create draft: ${await res.text()}`);
  }

  return await res.json();
}

/**
 * Permanently delete a draft in Gmail
 */
export async function deleteGmailDraft(
  accessToken: string,
  draftId: string
): Promise<void> {
  const res = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/drafts/${encodeURIComponent(draftId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );
  if (!res.ok && res.status !== 404) {
    throw new Error(`Failed to delete draft: ${await res.text()}`);
  }
}

/**
 * Send an email directly via Gmail
 */
export async function sendGmailMessage(
  accessToken: string,
  to: string,
  subject: string,
  body: string,
  threadId?: string,
  replyHeaders?: ReplyThreadingHeaders
): Promise<{ id: string }> {
  const rawEmail = buildRawRfc2822Email({
    to,
    subject,
    body,
    isReply: Boolean(threadId || replyHeaders?.inReplyTo),
    inReplyToMessageId: replyHeaders?.inReplyTo,
    existingReferences: replyHeaders?.references,
  });

  const encoded = encodeBase64Url(rawEmail);

  const res = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/messages/send`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      raw: encoded,
      ...(threadId ? { threadId } : {}),
    }),
  });

  if (!res.ok) {
    throw new Error(`Failed to send message: ${await res.text()}`);
  }

  return await res.json();
}
