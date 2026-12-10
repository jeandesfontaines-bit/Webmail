/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { EmailMessage } from '../types';
import {
  trashGmailMessage,
  untrashGmailMessage,
  deleteGmailDraft,
  modifyGmailLabels,
  markGmailMessageAsSpam,
  executeListUnsubscribe,
} from './gmail';

export const SIMULATION_TOAST_LABEL = 'Simulation : Gmail non modifié';
export const EXPIRED_SESSION_ERROR_LABEL =
  'Session Gmail expirée : reconnectez-vous pour synchroniser cette action.';

export interface ManualGmailActionContext {
  accessToken: string | null;
  isLiveGmail: boolean;
  /**
   * Present only to document & test that dryRunMode NEVER blocks manual user actions.
   * dryRunMode applies solely to automatic assistant actions (AI sort, Act mode, auto-purge).
   */
  dryRunMode?: boolean;
}

export interface ManualGmailActionResult {
  syncedWithGmail: boolean;
  simulated: boolean;
  simulationNotice?: string;
  succeededIds: string[];
  failedIds: string[];
  errorMessage?: string;
}

export interface PurgeBatchResult {
  dryRun: boolean;
  simulated: boolean;
  totalEligible: number;
  processedCount: number;
  succeededIds: string[];
  failedIds: string[];
  errorMessage?: string;
  toastMessage: string;
}

export interface LabelCountDelta {
  inboxTotal?: number;
  inboxUnread?: number;
  trashTotal?: number;
  draftTotal?: number;
  sentTotal?: number;
}

function isAuthExpirationError(err: unknown): boolean {
  const msg = (
    err instanceof Error ? err.message : typeof err === 'string' ? err : ''
  ).toLowerCase();

  // Never classify Gmail 403 quota / rate-limit errors as session expiration
  if (
    msg.includes('ratelimit') ||
    msg.includes('rate limit') ||
    msg.includes('quota') ||
    msg.includes('dailylimit') ||
    msg.includes('too many requests')
  ) {
    return false;
  }

  return (
    /\b401\b/.test(msg) ||
    msg.includes('unauthenticated') ||
    msg.includes('invalid credentials') ||
    msg.includes('invalid authentication credentials') ||
    msg.includes('invalid_token') ||
    msg.includes('token expired') ||
    msg.includes('expired token') ||
    msg.includes('autherror') ||
    msg.includes('insufficient authentication scopes')
  );
}

export function formatManualGmailError(
  errors: unknown[],
  actionLabel: string,
  failedCount: number,
  totalCount: number
): string {
  if (errors.some(isAuthExpirationError)) {
    return EXPIRED_SESSION_ERROR_LABEL;
  }
  if (failedCount < totalCount && failedCount > 0) {
    return `Échec Gmail sur ${failedCount}/${totalCount} message(s) : rétabli(s) dans la liste.`;
  }
  const firstMessage = errors
    .map((e) => (e instanceof Error ? e.message : typeof e === 'string' ? e : ''))
    .find((m) => m.trim().length > 0);
  if (firstMessage) {
    return `Impossible de ${actionLabel} dans Gmail (${firstMessage}) — action annulée.`;
  }
  return `Impossible de ${actionLabel} dans Gmail — action annulée.`;
}

function resolveConnectionGuard(
  ctx: ManualGmailActionContext,
  targetIds: string[]
): ManualGmailActionResult | null {
  if (!ctx.isLiveGmail) {
    return {
      syncedWithGmail: false,
      simulated: true,
      simulationNotice: SIMULATION_TOAST_LABEL,
      succeededIds: [],
      failedIds: [],
    };
  }
  if (!ctx.accessToken) {
    return {
      syncedWithGmail: false,
      simulated: false,
      succeededIds: [],
      failedIds: [...targetIds],
      errorMessage: EXPIRED_SESSION_ERROR_LABEL,
    };
  }
  return null;
}

async function runSettledManualBatch<T>(
  items: T[],
  getId: (item: T) => string,
  worker: (item: T) => Promise<void>,
  actionLabel: string
): Promise<ManualGmailActionResult> {
  if (items.length === 0) {
    return {
      syncedWithGmail: true,
      simulated: false,
      succeededIds: [],
      failedIds: [],
    };
  }

  const settled = await Promise.allSettled(items.map((item) => worker(item)));
  const succeededIds: string[] = [];
  const failedIds: string[] = [];
  const errors: unknown[] = [];

  settled.forEach((outcome, index) => {
    const id = getId(items[index]);
    if (outcome.status === 'fulfilled') {
      succeededIds.push(id);
    } else {
      failedIds.push(id);
      errors.push(outcome.reason);
    }
  });

  if (failedIds.length > 0) {
    return {
      syncedWithGmail: false,
      simulated: false,
      succeededIds,
      failedIds,
      errorMessage: formatManualGmailError(errors, actionLabel, failedIds.length, items.length),
    };
  }

  return {
    syncedWithGmail: true,
    simulated: false,
    succeededIds,
    failedIds: [],
  };
}

/**
 * Pure UI rollback helper: restores failed emails to their exact pre-action state
 * (including re-inserting any draft that was optimistically removed from the list).
 */
export function rollbackFailedManualEmails(
  currentEmails: EmailMessage[],
  previousSnapshots: EmailMessage[],
  failedIds: string[]
): EmailMessage[] {
  if (failedIds.length === 0) return currentEmails;
  const failedSet = new Set(failedIds);
  const snapshotById = new Map<string, EmailMessage>();
  for (const snap of previousSnapshots) {
    if (failedSet.has(snap.id)) {
      snapshotById.set(snap.id, snap);
    }
  }
  if (snapshotById.size === 0) return currentEmails;

  const restoredIds = new Set<string>();
  const updated = currentEmails.map((email) => {
    const snap = snapshotById.get(email.id);
    if (snap) {
      restoredIds.add(email.id);
      return snap;
    }
    return email;
  });

  // Re-insert any email that was optimistically filtered out (e.g. deleted drafts)
  const missingSnapshots = previousSnapshots.filter(
    (snap) => snapshotById.has(snap.id) && !restoredIds.has(snap.id)
  );
  if (missingSnapshots.length === 0) return updated;

  return [...missingSnapshots, ...updated];
}

/**
 * Computes the count delta to apply ONLY for messages that succeeded in a purge batch.
 */
export function computePurgeCountDelta(
  succeededEmails: Array<Pick<EmailMessage, 'status' | 'isRead'>>
): LabelCountDelta {
  const inboxSucceeded = succeededEmails.filter((e) => e.status === 'inbox');
  const unreadSucceeded = inboxSucceeded.filter((e) => !e.isRead).length;
  return {
    inboxTotal: -inboxSucceeded.length,
    inboxUnread: -unreadSucceeded,
    trashTotal: inboxSucceeded.length,
  };
}

/**
 * Computes the inverse count delta to roll back failed archive/unsubscribe items.
 */
export function computeArchiveCountRollbackDelta(
  previousSnapshots: Array<Pick<EmailMessage, 'id' | 'status' | 'isRead'>>,
  failedIds: string[]
): LabelCountDelta {
  const failedSet = new Set(failedIds);
  const failedInbox = previousSnapshots.filter(
    (e) => failedSet.has(e.id) && e.status === 'inbox'
  );
  const failedUnread = failedInbox.filter((e) => !e.isRead).length;
  return {
    inboxTotal: failedInbox.length,
    inboxUnread: failedUnread,
  };
}

/**
 * Computes the inverse count delta to roll back a failed Trash -> Inbox restore.
 */
export function computeRestoreCountRollbackDelta(
  previousSnapshot: Pick<EmailMessage, 'status' | 'isRead'> | null | undefined
): LabelCountDelta {
  if (!previousSnapshot || previousSnapshot.status !== 'trashed') {
    return {};
  }
  return {
    trashTotal: 1,
    inboxTotal: -1,
    inboxUnread: previousSnapshot.isRead ? 0 : -1,
  };
}

export interface ManualTrashDeps {
  trashMessage?: (token: string, messageId: string) => Promise<void>;
  deleteDraft?: (token: string, draftId: string) => Promise<void>;
}

/**
 * Executes a manual user trash/delete action on Gmail whenever connected.
 * Intentionally ignores `dryRunMode` so manual clicks/shortcuts always modify Gmail.
 * Uses Promise.allSettled so partial or total Gmail failures are reported cleanly for UI rollback.
 */
export async function executeManualTrashEmails(
  targetEmails: Array<Pick<EmailMessage, 'id' | 'status' | 'gmailDraftId'>>,
  ctx: ManualGmailActionContext,
  deps: ManualTrashDeps = {}
): Promise<ManualGmailActionResult> {
  const guard = resolveConnectionGuard(
    ctx,
    targetEmails.map((e) => e.id)
  );
  if (guard) return guard;

  const trashFn = deps.trashMessage || trashGmailMessage;
  const deleteDraftFn = deps.deleteDraft || deleteGmailDraft;
  const allDrafts = targetEmails.length > 0 && targetEmails.every((e) => e.status === 'draft');

  return runSettledManualBatch(
    targetEmails,
    (email) => email.id,
    (email) => {
      if (email.status === 'draft' && email.gmailDraftId) {
        return deleteDraftFn(ctx.accessToken!, email.gmailDraftId);
      }
      return trashFn(ctx.accessToken!, email.id);
    },
    allDrafts ? 'supprimer le brouillon' : 'déplacer vers la Corbeille'
  );
}

/**
 * Executes historical purge (> 7 days) in batches of 20 using executeManualTrashEmails (allSettled).
 * Always respects `dryRunMode` (purge is an automatic batch action).
 * Returns exact `succeededIds` and `failedIds` so the caller only updates state & counts for succeeded messages.
 */
export async function executePurgeOlderThan7Days(
  oldEmails: Array<Pick<EmailMessage, 'id' | 'status' | 'gmailDraftId' | 'isRead'>>,
  ctx: {
    accessToken: string | null;
    isLiveGmail: boolean;
    dryRunMode: boolean;
  },
  options: {
    batchSize?: number;
    onProgress?: (progress: number, count: number) => void;
    shouldStopRef?: { current: boolean };
  } = {},
  deps: ManualTrashDeps = {}
): Promise<PurgeBatchResult> {
  const batchSize = options.batchSize ?? 20;
  const totalEligible = oldEmails.length;

  if (totalEligible === 0) {
    options.onProgress?.(100, 0);
    return {
      dryRun: ctx.dryRunMode,
      simulated: !ctx.isLiveGmail,
      totalEligible: 0,
      processedCount: 0,
      succeededIds: [],
      failedIds: [],
      toastMessage: ctx.dryRunMode
        ? 'Simulation de purge terminée : 0 message identifié (Gmail non modifié).'
        : 'Purge terminée : aucun message à purger.',
    };
  }

  let processedCount = 0;
  const succeededIds: string[] = [];
  const failedIds: string[] = [];
  let firstError: string | undefined;
  let simulated = false;

  for (let i = 0; i < oldEmails.length; i += batchSize) {
    if (options.shouldStopRef?.current) break;
    const batch = oldEmails.slice(i, i + batchSize);

    if (ctx.dryRunMode) {
      processedCount += batch.length;
    } else {
      const batchResult = await executeManualTrashEmails(
        batch,
        {
          accessToken: ctx.accessToken,
          isLiveGmail: ctx.isLiveGmail,
          dryRunMode: false,
        },
        deps
      );

      if (batchResult.simulated) {
        simulated = true;
        succeededIds.push(...batch.map((e) => e.id));
      } else {
        succeededIds.push(...batchResult.succeededIds);
        failedIds.push(...batchResult.failedIds);
        if (!firstError && batchResult.errorMessage) {
          firstError = batchResult.errorMessage;
        }
      }
      processedCount += batch.length;
    }

    const progress = Math.round((processedCount / totalEligible) * 100);
    options.onProgress?.(progress, processedCount);
  }

  let toastMessage: string;
  if (ctx.dryRunMode) {
    toastMessage = `Simulation de purge terminée : ${processedCount} message(s) identifié(s) (Gmail non modifié).`;
  } else if (simulated) {
    toastMessage = `Simulation de purge : ${succeededIds.length} message(s) déplacé(s) localement (Gmail non modifié).`;
  } else if (failedIds.length > 0 && succeededIds.length > 0) {
    toastMessage = `Purge terminée : ${succeededIds.length} purgé${succeededIds.length > 1 ? 's' : ''}, ${failedIds.length} échec${failedIds.length > 1 ? 's' : ''}.`;
  } else if (failedIds.length > 0) {
    toastMessage =
      firstError === EXPIRED_SESSION_ERROR_LABEL
        ? `Purge annulée : 0 purgé, ${failedIds.length} échec${failedIds.length > 1 ? 's' : ''} — ${EXPIRED_SESSION_ERROR_LABEL}`
        : `Purge échouée : 0 purgé, ${failedIds.length} échec${failedIds.length > 1 ? 's' : ''}.`;
  } else {
    toastMessage = `Purge terminée : ${succeededIds.length} purgé${succeededIds.length > 1 ? 's' : ''}.`;
  }

  return {
    dryRun: ctx.dryRunMode,
    simulated,
    totalEligible,
    processedCount,
    succeededIds,
    failedIds,
    errorMessage: firstError,
    toastMessage,
  };
}

export interface ManualArchiveDeps {
  modifyLabels?: (
    token: string,
    messageId: string,
    addLabelIds: string[],
    removeLabelIds: string[]
  ) => Promise<void>;
}

export async function executeManualArchiveEmails(
  emailIds: string[],
  ctx: ManualGmailActionContext,
  deps: ManualArchiveDeps = {}
): Promise<ManualGmailActionResult> {
  const guard = resolveConnectionGuard(ctx, emailIds);
  if (guard) return guard;

  const modifyFn = deps.modifyLabels || modifyGmailLabels;
  return runSettledManualBatch(
    emailIds,
    (id) => id,
    (id) => modifyFn(ctx.accessToken!, id, [], ['INBOX']),
    'archiver'
  );
}

export interface ManualRestoreDeps {
  untrashMessage?: (token: string, messageId: string) => Promise<void>;
}

export async function executeManualRestoreEmail(
  emailId: string,
  ctx: ManualGmailActionContext,
  deps: ManualRestoreDeps = {}
): Promise<ManualGmailActionResult> {
  const guard = resolveConnectionGuard(ctx, [emailId]);
  if (guard) return guard;

  const untrashFn = deps.untrashMessage || untrashGmailMessage;
  return runSettledManualBatch(
    [emailId],
    (id) => id,
    (id) => untrashFn(ctx.accessToken!, id),
    'restaurer le message'
  );
}

export interface ManualSpamDeps {
  markAsSpam?: (token: string, messageId: string) => Promise<void>;
  trashMessage?: (token: string, messageId: string) => Promise<void>;
}

export async function executeManualMarkSpamEmails(
  emailIds: string[],
  ctx: ManualGmailActionContext,
  deps: ManualSpamDeps = {}
): Promise<ManualGmailActionResult> {
  const guard = resolveConnectionGuard(ctx, emailIds);
  if (guard) return guard;

  const markSpamFn = deps.markAsSpam || markGmailMessageAsSpam;
  const trashFn = deps.trashMessage || trashGmailMessage;

  return runSettledManualBatch(
    emailIds,
    (id) => id,
    (id) =>
      markSpamFn(ctx.accessToken!, id).catch((spamErr) => {
        if (isAuthExpirationError(spamErr)) {
          throw spamErr;
        }
        return trashFn(ctx.accessToken!, id);
      }),
    'signaler comme spam'
  );
}

export interface ManualUnsubscribeDeps {
  unsubscribe?: (header: string, postHeader?: string) => Promise<boolean>;
  modifyLabels?: (
    token: string,
    messageId: string,
    addLabelIds: string[],
    removeLabelIds: string[]
  ) => Promise<void>;
}

export async function executeManualUnsubscribeEmails(
  emailIds: string[],
  unsubscribeHeader: string | undefined,
  unsubscribePostHeader: string | undefined,
  ctx: ManualGmailActionContext,
  deps: ManualUnsubscribeDeps = {}
): Promise<ManualGmailActionResult> {
  const guard = resolveConnectionGuard(ctx, emailIds);
  if (guard) {
    if (guard.simulated && unsubscribeHeader) {
      const unsubFn = deps.unsubscribe || executeListUnsubscribe;
      await unsubFn(unsubscribeHeader, unsubscribePostHeader).catch(() => false);
    }
    return guard;
  }

  const unsubFn = deps.unsubscribe || executeListUnsubscribe;
  if (unsubscribeHeader) {
    await unsubFn(unsubscribeHeader, unsubscribePostHeader).catch(() => false);
  }

  const modifyFn = deps.modifyLabels || modifyGmailLabels;
  return runSettledManualBatch(
    emailIds,
    (id) => id,
    (id) => modifyFn(ctx.accessToken!, id, [], ['INBOX']),
    'désabonner et archiver'
  );
}
