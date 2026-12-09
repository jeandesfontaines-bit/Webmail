/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import DOMPurify from 'dompurify';

const DANGEROUS_PROTOCOL_REGEX = /^\s*(?:javascript|vbscript|data)\s*:/i;
const REMOTE_URL_REGEX = /^\s*(?:https?:)?\/\//i;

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

  if (
    /^https?:\/\//i.test(cleaned) ||
    /^mailto:/i.test(cleaned) ||
    /^tel:/i.test(cleaned) ||
    cleaned.startsWith('#') ||
    cleaned.startsWith('/')
  ) {
    return true;
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(cleaned)) {
    return false;
  }

  return true;
}

export function isRemoteUrl(url: string): boolean {
  return REMOTE_URL_REGEX.test(url.trim());
}

export function isHtmlEmail(body: string): boolean {
  return /<(html|head|body|div|p|table|tr|td|br|span|a|img|style)\b[^>]*>/i.test(body);
}

/**
 * Counts remote images (including 1x1 tracking pixels) and remote CSS background images
 * inside an HTML email body so the reader can prompt the user before loading them.
 */
export function countRemoteImages(html: string): number {
  if (!html) return 0;

  let count = 0;
  const imgTagRegex = /<(?:img|source)\b[^>]*\b(?:src|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  let match: RegExpExecArray | null;
  while ((match = imgTagRegex.exec(html)) !== null) {
    const val = (match[1] ?? match[2] ?? match[3] ?? '').trim();
    if (isRemoteUrl(val)) {
      count += 1;
    }
  }

  const cssUrlRegex = /url\(\s*['"]?\s*((?:https?:)?\/\/[^'")\s]+)\s*['"]?\s*\)/gi;
  while (cssUrlRegex.exec(html) !== null) {
    count += 1;
  }

  return count;
}

export interface SanitizeEmailOptions {
  blockRemoteImages?: boolean;
}

function stripRemoteCssUrls(cssText: string): string {
  return cssText.replace(
    /url\(\s*['"]?\s*(?:https?:)?\/\/[^'")\s]+\s*['"]?\s*\)/gi,
    'none'
  );
}

function sanitizeWithBrowserDomPurify(
  html: string,
  blockRemoteImages: boolean
): string {
  const cleanFragment = DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'base', 'form', 'meta'],
    FORBID_ATTR: ['srcdoc'],
    ADD_ATTR: ['target', 'rel'],
    ALLOW_UNKNOWN_PROTOCOLS: false,
  });

  const parser = new DOMParser();
  const doc = parser.parseFromString(cleanFragment, 'text/html');

  // Enforce safe link behavior on every anchor
  doc.querySelectorAll('a').forEach((anchor) => {
    const href = (anchor.getAttribute('href') || '').trim();
    if (href && !isSafeLinkUrl(href)) {
      anchor.removeAttribute('href');
      anchor.removeAttribute('target');
      anchor.removeAttribute('rel');
      return;
    }
    if (href && !href.startsWith('#')) {
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener noreferrer');
    }
  });

  if (blockRemoteImages) {
    doc.querySelectorAll('img, source').forEach((el) => {
      const src = el.getAttribute('src') || '';
      const srcset = el.getAttribute('srcset') || '';
      if (isRemoteUrl(src)) {
        el.removeAttribute('src');
        el.setAttribute('data-remote-image-blocked', 'true');
      }
      if (isRemoteUrl(srcset) || /https?:\/\//i.test(srcset)) {
        el.removeAttribute('srcset');
        el.setAttribute('data-remote-image-blocked', 'true');
      }
    });

    doc.querySelectorAll('[style]').forEach((el) => {
      const style = el.getAttribute('style') || '';
      if (/url\(/i.test(style)) {
        el.setAttribute('style', stripRemoteCssUrls(style));
      }
    });

    doc.querySelectorAll('style').forEach((styleEl) => {
      if (styleEl.textContent && /url\(/i.test(styleEl.textContent)) {
        styleEl.textContent = stripRemoteCssUrls(styleEl.textContent);
      }
    });

    doc.querySelectorAll('[background]').forEach((el) => {
      const bg = el.getAttribute('background') || '';
      if (isRemoteUrl(bg)) {
        el.removeAttribute('background');
      }
    });
  }

  return doc.body.innerHTML;
}

function sanitizeFallbackForNode(
  html: string,
  blockRemoteImages: boolean
): string {
  let sanitized = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, '')
    .replace(/<(?:embed|base|script|iframe|form|meta)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

  sanitized = sanitized.replace(/<a\b([^>]*)>/gi, (_fullMatch, rawAttrs: string) => {
    const hrefMatch = rawAttrs.match(
      /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i
    );
    const hrefValue = hrefMatch
      ? (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '').trim()
      : '';

    let attrsWithoutTargetRel = rawAttrs
      .replace(/\s*\btarget\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\s*\brel\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');

    if (hrefMatch && !isSafeLinkUrl(hrefValue)) {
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

  if (blockRemoteImages) {
    sanitized = sanitized.replace(
      /<(img|source)\b([^>]*?)(\/?)>/gi,
      (_match, tag: string, rawAttrs: string, selfClose: string) => {
        let updatedAttrs = rawAttrs;
        let blocked = false;
        updatedAttrs = updatedAttrs.replace(
          /\s*\b(src|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi,
          (attrFull, _name: string, dVal?: string, sVal?: string, uVal?: string) => {
            const val = (dVal ?? sVal ?? uVal ?? '').trim();
            if (isRemoteUrl(val) || /https?:\/\//i.test(val)) {
              blocked = true;
              return '';
            }
            return attrFull;
          }
        );
        if (blocked) {
          updatedAttrs += ' data-remote-image-blocked="true"';
        }
        return `<${tag}${updatedAttrs}${selfClose}>`;
      }
    );

    sanitized = stripRemoteCssUrls(sanitized);
    sanitized = sanitized.replace(
      /\s*\bbackground\s*=\s*(?:"(?:https?:)?\/\/[^"]*"|'(?:https?:)?\/\/[^']*')/gi,
      ''
    );
  }

  return sanitized;
}

/**
 * Sanitizes untrusted email HTML using DOMPurify in the browser (with a strict
 * non-DOM fallback for Node/unit tests), blocking remote tracking pixels by default
 * and forcing safe target/rel attributes on external links.
 */
export function sanitizeEmailHtml(
  html: string,
  options: SanitizeEmailOptions = {}
): string {
  if (!html) return '';
  const blockRemoteImages = options.blockRemoteImages ?? true;

  if (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined' &&
    typeof DOMParser !== 'undefined'
  ) {
    return sanitizeWithBrowserDomPurify(html, blockRemoteImages);
  }

  return sanitizeFallbackForNode(html, blockRemoteImages);
}

export interface BuildSrcDocOptions {
  padding?: string;
  blockRemoteImages?: boolean;
}

export function buildSafeSrcDoc(
  html: string,
  optionsOrPadding: string | BuildSrcDocOptions = '18px 22px'
): string {
  const padding =
    typeof optionsOrPadding === 'string'
      ? optionsOrPadding
      : optionsOrPadding.padding || '18px 22px';
  const blockRemoteImages =
    typeof optionsOrPadding === 'string'
      ? true
      : optionsOrPadding.blockRemoteImages ?? true;

  const safeHtml = sanitizeEmailHtml(html, { blockRemoteImages });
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
    img[data-remote-image-blocked="true"] {
      display: none !important;
    }
    table { max-width: 100% !important; }
    a { color: #2563eb; text-decoration: underline; cursor: pointer; }
  </style>`;

  if (/<head[^>]*>/i.test(safeHtml)) {
    return safeHtml.replace(/<head[^>]*>/i, (match) => `${match}${headAdditions}`);
  }
  return `<!DOCTYPE html><html><head><meta charset="utf-8" />${headAdditions}</head><body>${safeHtml}</body></html>`;
}
