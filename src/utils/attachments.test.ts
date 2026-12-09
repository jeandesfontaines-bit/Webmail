/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAttachmentSize,
  sanitizeAttachmentFilename,
  getAttachmentCategory,
  base64UrlToUint8Array,
} from './attachments';

test('formatAttachmentSize formats bytes, Ko, and Mo cleanly in French', () => {
  assert.equal(formatAttachmentSize(0), '0 o');
  assert.equal(formatAttachmentSize(512), '512 o');
  assert.equal(formatAttachmentSize(2560), '2,5 Ko');
  assert.equal(formatAttachmentSize(42 * 1024), '42 Ko');
  assert.equal(formatAttachmentSize(3.5 * 1024 * 1024), '3,5 Mo');
});

test('sanitizeAttachmentFilename blocks path traversal and control characters', () => {
  assert.equal(sanitizeAttachmentFilename('../../etc/passwd'), 'passwd');
  assert.equal(sanitizeAttachmentFilename('C:\\Windows\\system32\\cmd.exe'), 'cmd.exe');
  assert.equal(sanitizeAttachmentFilename('facture\r\n2026.pdf'), 'facture2026.pdf');
  assert.equal(sanitizeAttachmentFilename('...'), 'piece-jointe');
  assert.equal(sanitizeAttachmentFilename('Rapport Q2.pdf'), 'Rapport Q2.pdf');
});

test('getAttachmentCategory classifies common MIME types and file extensions', () => {
  assert.equal(getAttachmentCategory('application/pdf', 'doc.pdf'), 'pdf');
  assert.equal(getAttachmentCategory('image/png', 'photo.png'), 'image');
  assert.equal(getAttachmentCategory('text/csv', 'budget.csv'), 'spreadsheet');
  assert.equal(getAttachmentCategory('application/zip', 'bundle.zip'), 'archive');
  assert.equal(getAttachmentCategory('application/octet-stream', 'notes.docx'), 'document');
  assert.equal(getAttachmentCategory('application/octet-stream', 'binary.bin'), 'file');
});

test('base64UrlToUint8Array decodes URL-safe base64 payloads without padding', () => {
  // "Hello Sift?" in base64url without trailing '='
  const encoded = Buffer.from('Hello Sift? >_<', 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const bytes = base64UrlToUint8Array(encoded);
  assert.equal(Buffer.from(bytes).toString('utf8'), 'Hello Sift? >_<');
});
