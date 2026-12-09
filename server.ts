/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function getPort(): number {
  const portArgIndex = process.argv.indexOf('--port');
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    const parsed = parseInt(process.argv[portArgIndex + 1], 10);
    if (!isNaN(parsed)) return parsed;
  }
  return Number(process.env.PORT) || 3000;
}

function getHost(): string {
  const hostArgIndex = process.argv.indexOf('--host');
  if (hostArgIndex !== -1 && process.argv[hostArgIndex + 1]) {
    return process.argv[hostArgIndex + 1];
  }
  return process.env.HOST || '0.0.0.0';
}

const PORT = getPort();
const HOST = getHost();

const app = express();

app.use((_req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
});

app.use(express.json({ limit: '1mb' }));

// Initialize Gemini API client with required User-Agent
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_CATEGORIES = new Set([
  'urgent_action',
  'needs_reply',
  'newsletter',
  'notification',
  'spam',
  'general',
  'assura',
  'yuh',
  'icloud',
  'info',
]);

const ALLOWED_PRIORITIES = new Set(['urgent', 'action_needed', 'fyi', 'low']);
const ALLOWED_ACTIONS = new Set(['reply', 'delete', 'archive', 'review', 'none']);

// AI Draft Generation Endpoint powered by Gemini 4 Hydrogen
app.post('/api/ai/draft-reply', async (req, res) => {
  try {
    const { email, tone = 'concise', userSignOff = 'Jean' } = req.body;

    if (!email || !email.subject) {
      return res.status(400).json({ error: 'Missing email details' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(200).json({
        draft: null,
        isAi: false,
        reason: 'GEMINI_API_KEY_NOT_CONFIGURED',
      });
    }

    const emailSubject = email.subject || '';
    const emailBody = email.body || email.snippet || '';
    const sender = email.senderName || email.senderEmail || 'there';

    const prompt = `You are a highly capable personal email assistant.
Your task is to draft a response to this email on behalf of ${userSignOff}.

Email to respond to:
- From: ${sender} <${email.senderEmail || ''}>
- Subject: ${emailSubject}
- Content:
"""
${emailBody}
"""

Instructions:
1. Detect and respond in the EXACT same language as the email (e.g. French if the email is in French, English if English).
2. Tone:
   - "concise": Direct, clear, brief (2-4 sentences max), polite.
   - "friendly": Warm, engaging, supportive and enthusiastic, polite.
   - "professional": Structured, courteous, business-appropriate, polite.
   Current requested tone: ${tone}.
3. Specifically address the questions, proposals, or topics in the message.
4. Sign off naturally as "${userSignOff}".
5. Output ONLY the raw email response text (including greeting and sign-off). Do not include subject lines, explanations, or quotes.`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const responseText = (response.text || '').trim();
    if (!responseText) {
      return res.json({ draft: null, isAi: false, reason: 'EMPTY_MODEL_RESPONSE' });
    }

    res.json({ draft: responseText, isAi: true });
  } catch (err: any) {
    console.warn('Gemini draft service notice:', err?.message || err);
    res.json({ draft: null, isAi: false, error: err?.message || 'Failed' });
  }
});

// Real AI Email Triage & Categorization Endpoint
app.post('/api/ai/sort-emails', async (req, res) => {
  try {
    const { emails = [] } = req.body;
    if (!Array.isArray(emails) || emails.length === 0) {
      return res.status(400).json({ error: 'emails array is required', isAi: false, results: [] });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(200).json({
        results: [],
        isAi: false,
        reason: 'GEMINI_API_KEY_NOT_CONFIGURED',
      });
    }

    const compactPayload = emails.slice(0, 20).map((e: any) => ({
      id: String(e.id || ''),
      senderName: String(e.senderName || '').slice(0, 80),
      senderEmail: String(e.senderEmail || '').slice(0, 100),
      subject: String(e.subject || '').slice(0, 160),
      snippet: String(e.snippet || '').slice(0, 220),
    }));

    const prompt = `Classify each email in this personal inbox into the best category, priority, suggestedAction, and a short 1-sentence French actionReason.

Allowed categories:
- "urgent_action": genuine urgent human deadline, contract, or critical request
- "needs_reply": genuine human email asking a question or waiting for a reply
- "assura": Assura Swiss health insurance correspondence
- "yuh": Yuh bank notifications or statements
- "icloud": forwarded personal iCloud emails
- "info": receipts, shipping confirmations, order updates
- "newsletter": marketing promotions, sales, commercial newsletters (NEVER urgent)
- "spam": phishing, scams, crypto giveaways, suspicious unsolicited emails
- "general": ordinary correspondence requiring no immediate action

Allowed priorities: "urgent", "action_needed", "fyi", "low".
Allowed suggestedAction: "reply", "delete", "archive", "review", "none".

Emails JSON:
${JSON.stringify(compactPayload)}`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              category: { type: Type.STRING },
              priority: { type: Type.STRING },
              suggestedAction: { type: Type.STRING },
              actionReason: { type: Type.STRING },
            },
            required: ['id', 'category', 'priority', 'suggestedAction', 'actionReason'],
          },
        },
      },
    });

    const parsed = JSON.parse((response.text || '[]').trim());
    const validResults = Array.isArray(parsed)
      ? parsed
          .filter((item: any) => item && typeof item.id === 'string')
          .map((item: any) => ({
            id: item.id,
            category: ALLOWED_CATEGORIES.has(item.category) ? item.category : 'general',
            priority: ALLOWED_PRIORITIES.has(item.priority) ? item.priority : 'fyi',
            suggestedAction: ALLOWED_ACTIONS.has(item.suggestedAction) ? item.suggestedAction : 'review',
            actionReason: typeof item.actionReason === 'string' ? item.actionReason.slice(0, 180) : '',
          }))
      : [];

    res.json({ results: validResults, isAi: true });
  } catch (err: any) {
    console.warn('Gemini sort service error:', err?.message || err);
    res.status(502).json({
      results: [],
      isAi: false,
      error: err?.message || 'AI sort unavailable',
    });
  }
});

async function startServer() {
  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist/index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`Sift Mail server active on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server start error:', err);
  process.exit(1);
});
