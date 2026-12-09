/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type AttachmentCategory =
  | 'pdf'
  | 'image'
  | 'spreadsheet'
  | 'archive'
  | 'document'
  | 'file';

/**
 * Formats a byte size into a compact French human-readable string (o, Ko, Mo, Go).
 */
export function formatAttachmentSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 o';
  if (bytes < 1024) return `${Math.round(bytes)} o`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(bytes < 10 * 1024 ? 1 : 0).replace('.', ',')} Ko`;
  }
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} Mo`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1).replace('.', ',')} Go`;
}

/**
 * Strips path separators, traversal sequences, and control characters from a download filename.
 */
export function sanitizeAttachmentFilename(filename?: string): string {
  if (!filename) return 'piece-jointe';
  const withoutControl = filename.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  const baseName = withoutControl.split(/[\\/]+/).pop() || '';
  const cleaned = baseName.replace(/^\.+/, '').replace(/\.\.+/g, '.').trim();
  return cleaned.length > 0 ? cleaned.slice(0, 180) : 'piece-jointe';
}

/**
 * Categorizes an email attachment by MIME type or filename extension for visual cues.
 */
export function getAttachmentCategory(
  mimeType: string = '',
  filename: string = ''
): AttachmentCategory {
  const mime = mimeType.toLowerCase();
  const ext = filename.toLowerCase().split('.').pop() || '';

  if (mime.includes('pdf') || ext === 'pdf') return 'pdf';
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(ext)) {
    return 'image';
  }
  if (
    mime.includes('spreadsheet') ||
    mime.includes('excel') ||
    mime.includes('csv') ||
    ['xls', 'xlsx', 'csv', 'ods'].includes(ext)
  ) {
    return 'spreadsheet';
  }
  if (
    mime.includes('zip') ||
    mime.includes('tar') ||
    mime.includes('gzip') ||
    mime.includes('rar') ||
    ['zip', 'tar', 'gz', 'rar', '7z'].includes(ext)
  ) {
    return 'archive';
  }
  if (
    mime.includes('word') ||
    mime.includes('document') ||
    mime.startsWith('text/') ||
    ['doc', 'docx', 'odt', 'rtf', 'txt', 'md'].includes(ext)
  ) {
    return 'document';
  }
  return 'file';
}

/**
 * Decodes Gmail's URL-safe base64 string into raw binary bytes.
 */
export function base64UrlToUint8Array(base64Url: string): Uint8Array {
  const normalized = (base64Url || '').replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
  const padLength = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + '='.repeat(padLength);

  if (typeof atob === 'function') {
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }

  return new Uint8Array(Buffer.from(padded, 'base64'));
}

/**
 * Triggers a browser download from Gmail base64url attachment data.
 */
export function triggerAttachmentBlobDownload(
  base64UrlData: string,
  mimeType: string,
  filename: string
): void {
  const bytes = base64UrlToUint8Array(base64UrlData);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: mimeType || 'application/octet-stream',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = sanitizeAttachmentFilename(filename);
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
