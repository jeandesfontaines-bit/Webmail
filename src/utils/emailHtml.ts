/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const DANGEROUS_PROTOCOL_REGEX = /^\s*(?:javascript|vbscript|data)\s*:/i;

function decodeNumericAndNamedEntities(raw: string): string {
  return raw
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) =>
      String.fromCharCode(parseInt(hex, 16))
    )
    .replace(/&#([0-9]+);?/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&colon;/gi, ':')
    .replace(/&tab;/gi, '')
    .replace(/&newline;/gi, '');
}

export function isSafeLinkUrl(href: string): boolean {
  const cleaned = decodeNumericAndNamedEntities(href)
    .replace(/[\u0000-\u001F\u007F\s]+/g, '')
    .trim();

  if (!cleaned) return false;
  if (DANGEROUS_PROTOCOL_REGEX.test(cleaned)) return false;

  // Allow http, https, mailto, tel, anchor links, and relative paths
  if (
    /^https?:\/\//i.test(cleaned) ||
    /^mailto:/i.test(cleaned) ||
    /^tel:/i.test(cleaned) ||
    cleaned.startsWith('#') ||
    cleaned.startsWith('/')
  ) {
    return true;
  }

  // Reject any other unknown explicit protocol (e.g. file:, blob:)
  if (/^[a-z][a-z0-9+.-]*:/i.test(cleaned)) {
    return false;
  }

  return true;
}

export function isHtmlEmail(body: string): boolean {
  return /<(html|head|body|div|p|table|tr|td|br|span|a|img|style)\b[^>]*>/i.test(body);
}

/**
 * Sanitizes untrusted email HTML for rendering inside a sandboxed iframe
 * (`sandbox="allow-popups allow-popups-to-escape-sandbox"`):
 * - Strips active/executable tags (<script>, <iframe>, <object>, <embed>, <base>)
 * - Strips inline on* event handlers
 * - Neutralizes javascript:/vbscript:/data: links
 * - Ensures every safe <a> link opens in a new tab with rel="noopener noreferrer"
 */
export function sanitizeEmailHtml(html: string): string {
  if (!html) return '';

  let sanitized = html
    // Remove script/iframe/object/embed/base tags and contents where applicable
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, '')
    .replace(/<(?:embed|base|script|iframe)\b[^>]*\/?>/gi, '')
    // Strip inline event handler attributes (e.g. onclick="...", onerror=...)
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  // Rewrite all <a ...> tags to validate href and force target="_blank" rel="noopener noreferrer"
  sanitized = sanitized.replace(/<a\b([^>]*)>/gi, (_fullMatch, rawAttrs: string) => {
    const hrefMatch = rawAttrs.match(
      /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i
    );
    const hrefValue = hrefMatch
      ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '').trim()
      : '';

    // Strip existing target/rel so we set canonical safe values
    let attrsWithoutTargetRel = rawAttrs
      .replace(/\s*\btarget\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\s*\brel\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

    if (hrefMatch && !isSafeLinkUrl(hrefValue)) {
      // Neutralize unsafe href (javascript:, data:, vbscript:, etc.)
      attrsWithoutTargetRel = attrsWithoutTargetRel.replace(
        /\s*\bhref\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
        ''
      );
      return `<a${attrsWithoutTargetRel}>`;
    }

    if (hrefValue && !hrefValue.startsWith('#')) {
      return `<a${attrsWithoutTargetRel} target="_blank" rel="noopener noreferrer">`;
    }

    return `<a${attrsWithoutTargetRel}>`;
  });

  return sanitized;
}

export function buildSafeSrcDoc(
  html: string,
  padding: string = '18px 22px'
): string {
  const safeHtml = sanitizeEmailHtml(html);
  const headAdditions = `<base target="_blank" /><style>
    html, body {
      margin: 0;
      padding: ${padding};
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 14px;
      line-height: 1.65;
      color: #262626;
      background: #ffffff;
      word-break: break-word;
    }
    img { max-width: 100%; height: auto; }
    table { max-width: 100% !important; }
    a { color: #2563eb; text-decoration: underline; cursor: pointer; }
  </style>`;

  if (/<head[^>]*>/i.test(safeHtml)) {
    return safeHtml.replace(/<head[^>]*>/i, (match) => `${match}${headAdditions}`);
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8" />${headAdditions}</head><body>${safeHtml}</body></html>`;
}
