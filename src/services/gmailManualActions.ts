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
}

export interface ManualTrashDeps {
  trashMessage?: (token: string, messageId: string) => Promise<void>;
  deleteDraft?: (token: string, draftId: string) => Promise<void>;
}

/**
 * Executes a manual user trash/delete action on Gmail whenever connected.
 * Intentionally ignores `dryRunMode` so manual clicks/shortcuts always modify Gmail.
 */
export async function executeManualTrashEmails(
  targetEmails: Array<Pick<EmailMessage, 'id' | 'status' | 'gmailDraftId'>>,
  ctx: ManualGmailActionContext,
  deps: ManualTrashDeps = {}
): Promise<ManualGmailActionResult> {
  if (!ctx.accessToken || !ctx.isLiveGmail) {
    return {
      syncedWithGmail: false,
      simulated: true,
      simulationNotice: SIMULATION_TOAST_LABEL,
    };
  }

  const trashFn = deps.trashMessage || trashGmailMessage;
  const deleteDraftFn = deps.deleteDraft || deleteGmailDraft;

  const promises = targetEmails.map((email) => {
    if (email.status === 'draft' && email.gmailDraftId) {
      return deleteDraftFn(ctx.accessToken!, email.gmailDraftId);
    }
    return trashFn(ctx.accessToken!, email.id);
  });

  await Promise.all(promises);
  return { syncedWithGmail: true, simulated: false };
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
  if (!ctx.accessToken || !ctx.isLiveGmail) {
    return {
      syncedWithGmail: false,
      simulated: true,
      simulationNotice: SIMULATION_TOAST_LABEL,
    };
  }

  const modifyFn = deps.modifyLabels || modifyGmailLabels;
  await Promise.all(emailIds.map((id) => modifyFn(ctx.accessToken!, id, [], ['INBOX'])));
  return { syncedWithGmail: true, simulated: false };
}

export interface ManualRestoreDeps {
  untrashMessage?: (token: string, messageId: string) => Promise<void>;
}

export async function executeManualRestoreEmail(
  emailId: string,
  ctx: ManualGmailActionContext,
  deps: ManualRestoreDeps = {}
): Promise<ManualGmailActionResult> {
  if (!ctx.accessToken || !ctx.isLiveGmail) {
    return {
      syncedWithGmail: false,
      simulated: true,
      simulationNotice: SIMULATION_TOAST_LABEL,
    };
  }

  const untrashFn = deps.untrashMessage || untrashGmailMessage;
  await untrashFn(ctx.accessToken, emailId);
  return { syncedWithGmail: true, simulated: false };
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
  if (!ctx.accessToken || !ctx.isLiveGmail) {
    return {
      syncedWithGmail: false,
      simulated: true,
      simulationNotice: SIMULATION_TOAST_LABEL,
    };
  }

  const markSpamFn = deps.markAsSpam || markGmailMessageAsSpam;
  const trashFn = deps.trashMessage || trashGmailMessage;

  await Promise.all(
    emailIds.map((id) =>
      markSpamFn(ctx.accessToken!, id).catch(() => trashFn(ctx.accessToken!, id))
    )
  );
  return { syncedWithGmail: true, simulated: false };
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
  const unsubFn = deps.unsubscribe || executeListUnsubscribe;
  if (unsubscribeHeader) {
    await unsubFn(unsubscribeHeader, unsubscribePostHeader);
  }

  if (!ctx.accessToken || !ctx.isLiveGmail) {
    return {
      syncedWithGmail: false,
      simulated: true,
      simulationNotice: SIMULATION_TOAST_LABEL,
    };
  }

  const modifyFn = deps.modifyLabels || modifyGmailLabels;
  await Promise.all(emailIds.map((id) => modifyFn(ctx.accessToken!, id, [], ['INBOX'])));
  return { syncedWithGmail: true, simulated: false };
}
