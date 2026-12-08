/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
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

app.use(express.json());

// Initialize Gemini API client with required User-Agent
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// AI Draft Generation Endpoint powered by Gemini 3.8 Flash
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

    let responseText = '';
    const modelsToTry = ['gemini-3.8-flash', 'gemini-flash-latest'];

    for (const model of modelsToTry) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
        });
        if (response.text && response.text.trim()) {
          responseText = response.text.trim();
          break;
        }
      } catch (genErr: any) {
        console.warn(`Model ${model} attempt error:`, genErr?.message || genErr);
      }
    }

    if (!responseText) {
      return res.json({ draft: null, isAi: false, reason: 'AI_FALLBACK_APPLIED' });
    }

    res.json({ draft: responseText, isAi: true });
  } catch (err: any) {
    console.warn('Gemini draft service notice:', err?.message || err);
    res.json({ draft: null, isAi: false, error: err?.message || 'Failed' });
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
