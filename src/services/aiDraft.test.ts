/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { generateAiDraftResponse } from './aiDraft.ts';
import { EmailMessage } from '../types.ts';

test('generateAiDraftResponse falls back gracefully to heuristic draft when offline or server unreachable', async () => {
  const email: EmailMessage = {
    id: 'test-1',
    threadId: 'th-1',
    senderName: 'Claire Dupont',
    senderEmail: 'claire@agency.fr',
    recipientEmail: 'jean@example.com',
    subject: 'Réunion projet jeudi à 14h ?',
    snippet: 'Es-tu disponible pour un point rapide ?',
    body: 'Bonjour Jean, pourrais-tu me dire si tu es libre pour un point d\'étape jeudi ?',
    date: new Date().toISOString(),
    isRead: false,
    isStarred: false,
    priority: 'action_needed',
    category: 'needs_reply',
    tags: ['Work'],
    status: 'inbox',
  };

  const result = await generateAiDraftResponse(email, 'concise', 'Jean');
  assert.ok(result.draft);
  assert.ok(typeof result.draft === 'string');
  assert.ok(result.draft.length > 10);
});
