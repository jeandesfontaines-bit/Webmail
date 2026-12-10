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

function isAuthExpirationError(err: unknown): boolean {
  const msg = (
    err instanceof Error ? err.message : typeof err === 'string' ? err : ''
  ).toLowerCase();
  return (
    msg.includes('401') ||
    msg.includes('403') ||
    msg.includes('unauthenticated') ||
    msg.includes('invalid credentials') ||
    msg.includes('token') ||
    msg.includes('expired') ||
    msg.includes('auth')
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
