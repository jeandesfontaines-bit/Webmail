/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  AiSortStatus,
  AppSettings,
  EmailCategory,
  EmailMessage,
  EmailPriority,
} from '../types';
import { classifyEmail } from './assistant';

export interface RuleSortOutput {
  updatedEmails: EmailMessage[];
  matchedRuleIds: Set<string>;
  rulesAppliedCount: number;
}

/**
 * Pure deterministic pass: applies user whitelist, custom domain rules,
 * built-in domain routing (Assura, Yuh, iCloud), and local NLP classification.
 */
export function applyLocalSortingRules(
  emails: EmailMessage[],
  settings: AppSettings
): RuleSortOutput {
  const matchedRuleIds = new Set<string>();
  let rulesAppliedCount = 0;

  const updatedEmails = emails.map((email) => {
    if (email.status !== 'inbox') {
      return email;
    }

    const senderEmailLower = (email.senderEmail || '').toLowerCase();
    const senderNameLower = (email.senderName || '').toLowerCase();
    const subjectLower = (email.subject || '').toLowerCase();

    // 1. User Whitelist → Immediate Urgent Priority
    const isWhitelisted = settings.whitelist.some((w) => {
      const term = w.trim().toLowerCase();
      return term.length > 0 && (senderEmailLower.includes(term) || senderNameLower.includes(term));
    });

    if (isWhitelisted) {
      matchedRuleIds.add(email.id);
      rulesAppliedCount += 1;
      return {
        ...email,
        category: 'urgent_action' as EmailCategory,
        priority: 'urgent' as EmailPriority,
        suggestedAction: 'reply' as const,
        actionReason: 'Expéditeur présent dans votre liste blanche prioritaire.',
      };
    }

    // 2. User Custom Domain Rules
    const customRule = settings.customRules.find((rule) => {
      const domain = rule.domain.trim().toLowerCase();
      return domain.length > 0 && senderEmailLower.includes(domain);
    });

    if (customRule) {
      matchedRuleIds.add(email.id);
      rulesAppliedCount += 1;
      return {
        ...email,
        category: customRule.targetCategory,
        suggestedAction:
          customRule.action === 'delete'
            ? ('delete' as const)
            : customRule.action === 'archive'
            ? ('archive' as const)
            : email.suggestedAction,
        actionReason: `Règle personnalisée appliquée (${customRule.domain} → ${customRule.targetCategory}).`,
      };
    }

    // 3. Built-in Swiss / Personal domain routing (Assura, Yuh, iCloud)
    if (senderEmailLower.includes('assura.ch') || subjectLower.includes('assura')) {
      matchedRuleIds.add(email.id);
      rulesAppliedCount += 1;
      return {
        ...email,
        category: 'assura' as EmailCategory,
        actionReason: email.actionReason || 'Décompte ou message Assura classé automatiquement.',
      };
    }

    if (senderEmailLower.includes('yuh.com')) {
      matchedRuleIds.add(email.id);
      rulesAppliedCount += 1;
      return {
        ...email,
        category: 'yuh' as EmailCategory,
        actionReason: email.actionReason || 'Notification bancaire Yuh classée automatiquement.',
      };
    }

    if (email.isIcloudForward || senderEmailLower.includes('@icloud.com')) {
      matchedRuleIds.add(email.id);
      rulesAppliedCount += 1;
      return {
        ...email,
        category: 'icloud' as EmailCategory,
        isIcloudForward: true,
      };
    }

    // 4. Local heuristic classification baseline
    const heuristic = classifyEmail(email);
    return {
      ...email,
      category: heuristic.category,
      priority: heuristic.priority,
      spamConfidence: heuristic.spamConfidence,
      suggestedAction: heuristic.suggestedAction,
      actionReason: email.actionReason || heuristic.actionReason,
    };
  });

  return {
    updatedEmails,
    matchedRuleIds,
    rulesAppliedCount,
  };
}

interface AiClassificationItem {
  id: string;
  category: EmailCategory;
  priority: EmailPriority;
  suggestedAction: 'reply' | 'delete' | 'archive' | 'review' | 'none';
  actionReason: string;
}

/**
 * Runs real inbox triage: deterministic rules first, then real Gemini classification batches
 * via POST /api/ai/sort-emails, reporting genuine status at each real step (no fake timers).
 */
export async function runRealAiInboxSort(
  emails: EmailMessage[],
  settings: AppSettings,
  onStatus: (status: AiSortStatus) => void
): Promise<{ emails: EmailMessage[]; status: AiSortStatus }> {
  const inboxEmails = emails.filter((e) => e.status === 'inbox');
  const total = inboxEmails.length;

  if (total === 0) {
    const emptyStatus: AiSortStatus = {
      phase: 'done',
      processed: 0,
      total: 0,
      rulesAppliedCount: 0,
      aiClassifiedCount: 0,
      source: 'rules_only',
      message: 'Aucun message actif à trier.',
      lastRunAt: new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }),
    };
    onStatus(emptyStatus);
    return { emails, status: emptyStatus };
  }

  onStatus({
    phase: 'rules',
    processed: 0,
    total,
    rulesAppliedCount: 0,
    aiClassifiedCount: 0,
    source: 'rules_only',
    message: `Application des règles (${total} messages)...`,
  });

  const { updatedEmails, matchedRuleIds, rulesAppliedCount } = applyLocalSortingRules(
    emails,
    settings
  );

  const candidatesForAi = updatedEmails.filter(
    (e) => e.status === 'inbox' && !matchedRuleIds.has(e.id)
  );

  let aiClassifiedCount = 0;
  let usedGemini = false;
  const aiResultMap = new Map<string, AiClassificationItem>();
  const batchSize = 15;

  if (candidatesForAi.length > 0) {
    for (let i = 0; i < candidatesForAi.length; i += batchSize) {
      const batch = candidatesForAi.slice(i, i + batchSize);
      onStatus({
        phase: 'ai_classifying',
        processed: rulesAppliedCount + i,
        total,
        rulesAppliedCount,
        aiClassifiedCount,
        source: 'gemini',
        message: `Analyse Gemini (${rulesAppliedCount + i}/${total})...`,
      });

      try {
        const res = await fetch('/api/ai/sort-emails', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            emails: batch.map((e) => ({
              id: e.id,
              senderName: e.senderName,
              senderEmail: e.senderEmail,
              subject: e.subject,
              snippet: e.snippet,
            })),
          }),
        });

        if (res.ok) {
          const data = await res.json();
          if (data.isAi && Array.isArray(data.results)) {
            usedGemini = true;
            for (const item of data.results as AiClassificationItem[]) {
              aiResultMap.set(item.id, item);
              aiClassifiedCount += 1;
            }
          }
        }
      } catch (err) {
        console.warn('AI sort batch unavailable, keeping local rules classification:', err);
        break;
      }
    }
  }

  const finalEmails = updatedEmails.map((email) => {
    const aiResult = aiResultMap.get(email.id);
    if (!aiResult) return email;
    return {
      ...email,
      category: aiResult.category,
      priority: aiResult.priority,
      suggestedAction: aiResult.suggestedAction,
      actionReason: aiResult.actionReason || email.actionReason,
    };
  });

  const nowTime = new Date().toLocaleTimeString('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const summaryMessage = usedGemini
    ? `Tri Gemini terminé : ${aiClassifiedCount} analysés par IA, ${rulesAppliedCount} via règles${settings.dryRunMode ? ' (Dry-Run)' : ''}.`
    : `Règles appliquées sur ${total} message${total > 1 ? 's' : ''} (tri local actif${settings.dryRunMode ? ', Dry-Run' : ''}).`;

  const doneStatus: AiSortStatus = {
    phase: 'done',
    processed: total,
    total,
    rulesAppliedCount,
    aiClassifiedCount,
    source: usedGemini ? 'gemini' : 'rules_only',
    message: summaryMessage,
    lastRunAt: nowTime,
  };

  onStatus(doneStatus);
  return { emails: finalEmails, status: doneStatus };
}
