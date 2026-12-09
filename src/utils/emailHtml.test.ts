/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isHtmlEmail,
  isSafeLinkUrl,
  countRemoteImages,
  sanitizeEmailHtml,
  buildSafeSrcDoc,
} from './emailHtml';

test('isSafeLinkUrl allows https, http, mailto and blocks javascript/data/vbscript', () => {
  assert.equal(isSafeLinkUrl('https://example.com/newsletter'), true);
  assert.equal(isSafeLinkUrl('http://example.org'), true);
  assert.equal(isSafeLinkUrl('mailto:support@example.com'), true);
  assert.equal(isSafeLinkUrl('#section'), true);

  assert.equal(isSafeLinkUrl('javascript:alert(1)'), false);
  assert.equal(isSafeLinkUrl('  JaVaScRiPt:alert(1)'), false);
  assert.equal(isSafeLinkUrl('java&#x09;script:alert(1)'), false);
  assert.equal(isSafeLinkUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeLinkUrl('vbscript:msgbox(1)'), false);
});

test('sanitizeEmailHtml forces target="_blank" rel="noopener noreferrer" on safe links', () => {
  const input = '<p>Voir <a href="https://news.example.com" target="_self">l article</a></p>';
  const output = sanitizeEmailHtml(input);
  assert.match(output, /href="https:\/\/news\.example\.com"/);
  assert.match(output, /target="_blank"/);
  assert.match(output, /rel="noopener noreferrer"/);
  assert.doesNotMatch(output, /target="_self"/);
});

test('sanitizeEmailHtml strips scripts, inline event handlers, base tags, and dangerous hrefs', () => {
  const input =
    '<base href="https://evil.test/"><script>alert(1)</script><a href="javascript:alert(2)" onclick="steal()">Click</a><img src="x" onerror="pwn()" />';
  const output = sanitizeEmailHtml(input);
  assert.doesNotMatch(output, /<script/i);
  assert.doesNotMatch(output, /<base/i);
  assert.doesNotMatch(output, /onclick/i);
  assert.doesNotMatch(output, /onerror/i);
  assert.doesNotMatch(output, /javascript:/i);
});

test('blocks remote tracking pixels and images by default, allows when blockRemoteImages is false', () => {
  const newsletter =
    '<div><img src="https://track.promo.example/pixel.gif" width="1" height="1" /><div style="background-image: url(https://cdn.promo.example/bg.png)">Promo</div></div>';

  assert.equal(countRemoteImages(newsletter), 2);

  const blocked = sanitizeEmailHtml(newsletter, { blockRemoteImages: true });
  assert.doesNotMatch(blocked, /https:\/\/track\.promo\.example/);
  assert.doesNotMatch(blocked, /https:\/\/cdn\.promo\.example/);
  assert.match(blocked, /data-remote-image-blocked="true"/);

  const allowed = sanitizeEmailHtml(newsletter, { blockRemoteImages: false });
  assert.match(allowed, /https:\/\/track\.promo\.example\/pixel\.gif/);
  assert.match(allowed, /https:\/\/cdn\.promo\.example\/bg\.png/);
});

test('buildSafeSrcDoc injects base target="_blank" and wraps fragments cleanly', () => {
  const srcDoc = buildSafeSrcDoc('<div><a href="https://example.com">Ouvrir</a></div>');
  assert.equal(isHtmlEmail('<div>Hello</div>'), true);
  assert.equal(isHtmlEmail('Plain text message'), false);
  assert.match(srcDoc, /<base target="_blank" \/>/);
  assert.match(srcDoc, /rel="noopener noreferrer"/);
  assert.match(srcDoc, /Plus Jakarta Sans/);
});
