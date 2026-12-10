/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type EmailPriority = 'urgent' | 'action_needed' | 'fyi' | 'low';

export type EmailCategory =
  | 'urgent_action'
  | 'needs_reply'
  | 'newsletter'
  | 'notification'
  | 'spam'
  | 'general'
  | 'assura'
  | 'yuh'
  | 'icloud'
  | 'info';

export type GmailFolder = 'inbox' | 'drafts' | 'sent' | 'trash';

export interface EmailMessage {
  id: string;
  threadId: string;
  gmailDraftId?: string;
  senderName: string;
  senderEmail: string;
  recipientEmail: string;
  subject: string;
  snippet: string;
  body: string;
  isBodyLoaded?: boolean;
  date: string; // ISO date string
  isRead: boolean;
  isStarred: boolean;
  priority: EmailPriority;
  category: EmailCategory;
  tags: string[];
  suggestedAction?: 'reply' | 'delete' | 'archive' | 'review' | 'none';
  actionReason?: string;
  spamConfidence?: number; // 0 to 1
  suggestedDraftReply?: string;
  status: 'inbox' | 'trashed' | 'archived' | 'replied' | 'sent' | 'draft';
  isIcloudForward?: boolean;
  rfcMessageId?: string;
  references?: string;
  listUnsubscribe?: string;
  listUnsubscribePost?: string;
  attachments?: EmailAttachment[];
}

export interface EmailAttachment {
  id: string;
  filename: string;
  mimeType: string;
  size: number;
  attachmentId: string;
}

export interface CustomRule {
  id: string;
  domain: string;
  targetCategory: EmailCategory;
  action: 'archive' | 'delete' | 'label' | 'none';
}

export type ListDensity = 'comfortable' | 'compact';

export interface AppSettings {
  dryRunMode: boolean;
  autoUnsubscribe: boolean;
  whitelist: string[];
  customRules: CustomRule[];
  listDensity?: ListDensity;
}

export interface DigestSummary {
  greeting: string;
  totalUnread: number;
  urgentCount: number;
  needsReplyCount: number;
  spamCount: number;
  newsletterCount: number;
  estimatedMinutesToClear: number;
  minutesSaved: number;
  keyHighlights: string[];
  actionItems: {
    id: string;
    emailId: string;
    sender: string;
    subject: string;
    deadline?: string;
    description: string;
    priority: EmailPriority;
  }[];
}

export type AssistantMode = 'suggest' | 'act';

export interface AssistantActionRecord {
  id: string;
  timestamp: string;
  type: 'trash_spam' | 'archive_newsletter' | 'label_message' | 'create_draft' | 'send_reply';
  title: string;
  details: string;
  targetEmailIds: string[];
  isUndone: boolean;
  canUndo: boolean;
}

export interface ReplyDraftState {
  emailId: string;
  recipient: string;
  subject: string;
  tone: 'concise' | 'professional' | 'friendly' | 'custom';
  body: string;
  isSent: boolean;
  isDraftSaved: boolean;
}

export type AiSortPhase = 'idle' | 'rules' | 'ai_classifying' | 'done' | 'error';

export interface AiSortStatus {
  phase: AiSortPhase;
  processed: number;
  total: number;
  rulesAppliedCount: number;
  aiClassifiedCount: number;
  source: 'gemini' | 'rules_only' | 'idle';
  message: string;
  lastRunAt?: string;
}

export interface ComposeMessagePayload {
  to: string;
  subject: string;
  body: string;
}

export interface GmailLabelCounts {
  profileMessagesTotal: number;
  profileThreadsTotal: number;
  inboxTotal: number;
  inboxUnread: number;
  trashTotal: number;
  draftTotal: number;
  sentTotal: number;
  spamTotal: number;
}


