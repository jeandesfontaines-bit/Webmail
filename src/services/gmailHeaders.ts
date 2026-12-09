/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface RawEmailHeaderInput {
  to: string;
  subject: string;
  body: string;
  isReply?: boolean;
  inReplyToMessageId?: string;
  existingReferences?: string;
}

/**
 * Strips CR/LF characters from email header values to prevent header injection.
 */
export function sanitizeHeaderValue(value: string): string {
  return (value || '').replace(/[\r\n]+/g, ' ').trim();
}

/**
 * Validates and normalizes an RFC 5322 Message-ID (`<local@domain>`).
 * Rejects bare internal Gmail hex thread IDs (e.g. `18f3a9c2b1e0`).
 */
export function normalizeRfcMessageId(raw?: string): string | null {
  if (!raw) return null;
  const cleaned = sanitizeHeaderValue(raw);
  const angleMatch = cleaned.match(/<([^\s<>@]+@[^\s<>@]+)>/);
  if (angleMatch) {
    return `<${angleMatch[1]}>`;
  }
  if (/^[^\s<>@]+@[^\s<>@]+$/.test(cleaned)) {
    return `<${cleaned}>`;
  }
  return null;
}

/**
 * Builds an RFC 5322 References header value from any existing References chain
 * plus the parent Message-ID (deduplicated).
 */
export function buildReferencesHeader(
  inReplyToMessageId?: string,
  existingReferences?: string
): string | null {
  const normalizedParent = normalizeRfcMessageId(inReplyToMessageId);
  const tokens: string[] = [];
  const seen = new Set<string>();

  if (existingReferences) {
    const matches = sanitizeHeaderValue(existingReferences).match(/<[^\s<>@]+@[^\s<>@]+>/g);
    if (matches) {
      for (const m of matches) {
        const key = m.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          tokens.push(m);
        }
      }
    }
  }

  if (normalizedParent && !seen.has(normalizedParent.toLowerCase())) {
    tokens.push(normalizedParent);
  }

  return tokens.length > 0 ? tokens.join(' ') : null;
}

/**
 * Builds an RFC 5322 raw MIME text/plain message with valid In-Reply-To and References headers.
 */
export function buildRawRfc2822Email(input: RawEmailHeaderInput): string {
  const cleanTo = sanitizeHeaderValue(input.to);
  const baseSubject = sanitizeHeaderValue(input.subject);
  const cleanSubject = input.isReply
    ? /^re:/i.test(baseSubject)
      ? baseSubject
      : `Re: ${baseSubject}`
    : baseSubject;

  const inReplyTo = normalizeRfcMessageId(input.inReplyToMessageId);
  const references = buildReferencesHeader(
    input.inReplyToMessageId,
    input.existingReferences
  );

  const lines: string[] = [
    `To: ${cleanTo}`,
    `Subject: ${cleanSubject}`,
    'Content-Type: text/plain; charset=UTF-8',
  ];

  if (inReplyTo) {
    lines.push(`In-Reply-To: ${inReplyTo}`);
  }
  if (references) {
    lines.push(`References: ${references}`);
  }

  lines.push('', input.body);
  return lines.join('\r\n');
}

export interface UnsubscribeRequestPlan {
  url: string;
  method: 'POST' | 'GET';
  body?: string;
  contentType?: string;
}

/**
 * Resolves an RFC 8058 List-Unsubscribe HTTP request:
 * - Uses POST with `List-Unsubscribe=One-Click` ONLY when the `List-Unsubscribe-Post`
 *   header explicitly advertises `List-Unsubscribe=One-Click`.
 * - Falls back to GET otherwise.
 * - Rejects non-HTTP(S) schemes and local/private hostnames.
 */
export function resolveUnsubscribeRequest(
  unsubscribeHeader?: string,
  unsubscribePostHeader?: string
): UnsubscribeRequestPlan | null {
  if (!unsubscribeHeader) return null;

  const urlMatches = Array.from(unsubscribeHeader.matchAll(/<(https?:\/\/[^>\s]+)>/gi));
  let safeUrl: string | null = null;

  for (const m of urlMatches) {
    const candidate = m[1];
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
      const host = parsed.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '::1' ||
        host.endsWith('.local') ||
        /^10\./.test(host) ||
        /^192\.168\./.test(host) ||
        /^169\.254\./.test(host)
      ) {
        continue;
      }
      // Prefer https over http if multiple URLs exist
      if (parsed.protocol === 'https:') {
        safeUrl = parsed.toString();
        break;
      }
      if (!safeUrl) safeUrl = parsed.toString();
    } catch {
      continue;
    }
  }

  if (!safeUrl) return null;

  const supportsOneClickPost = Boolean(
    unsubscribePostHeader &&
      /list-unsubscribe\s*=\s*one-click/i.test(unsubscribePostHeader)
  );

  if (supportsOneClickPost) {
    return {
      url: safeUrl,
      method: 'POST',
      body: 'List-Unsubscribe=One-Click',
      contentType: 'application/x-www-form-urlencoded',
    };
  }

  return {
    url: safeUrl,
    method: 'GET',
  };
}
