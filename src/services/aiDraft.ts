/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EmailMessage } from '../types';
import { generateDraftResponse } from './assistant';

export interface AiDraftResult {
  draft: string;
  isAi: boolean;
}

/**
 * Requests an intelligent, context-aware draft response from the Gemini API backend.
 * Gracefully falls back to heuristic generation if offline or loading.
 */
export async function generateAiDraftResponse(
  email: EmailMessage,
  tone: 'concise' | 'friendly' | 'professional' = 'concise',
  userSignOff: string = 'Jean'
): Promise<AiDraftResult> {
  try {
    const response = await fetch('/api/ai/draft-reply', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: {
          subject: email.subject,
          body: email.body || email.snippet,
          senderName: email.senderName,
          senderEmail: email.senderEmail,
        },
        tone,
        userSignOff,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      if (data.draft && typeof data.draft === 'string') {
        return {
          draft: data.draft.trim(),
          isAi: true,
        };
      }
    }
  } catch (err) {
    console.warn('Backend Gemini draft generation unavailable, falling back to local heuristic:', err);
  }

  // Fallback to local heuristic templates
  return {
    draft: generateDraftResponse(email, tone, userSignOff),
    isAi: false,
  };
}
