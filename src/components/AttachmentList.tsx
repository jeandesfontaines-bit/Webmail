/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { EmailAttachment } from '../types';
import {
  formatAttachmentSize,
  getAttachmentCategory,
  AttachmentCategory,
} from '../utils/attachments';
import {
  Paperclip,
  Download,
  Loader2,
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  FileArchive,
  File,
} from 'lucide-react';

interface AttachmentListProps {
  emailId: string;
  attachments?: EmailAttachment[];
  onDownload: (emailId: string, attachment: EmailAttachment) => Promise<void>;
  compact?: boolean;
}

function getAttachmentBadgeStyle(category: AttachmentCategory): {
  bg: string;
  text: string;
  Icon: React.ComponentType<{ className?: string }>;
} {
  switch (category) {
    case 'pdf':
      return { bg: 'bg-rose-50', text: 'text-rose-600', Icon: FileText };
    case 'image':
      return { bg: 'bg-sky-50', text: 'text-sky-600', Icon: ImageIcon };
    case 'spreadsheet':
      return { bg: 'bg-emerald-50', text: 'text-emerald-600', Icon: FileSpreadsheet };
    case 'archive':
      return { bg: 'bg-amber-50', text: 'text-amber-600', Icon: FileArchive };
    case 'document':
      return { bg: 'bg-blue-50', text: 'text-blue-600', Icon: FileText };
    default:
      return { bg: 'bg-neutral-100', text: 'text-neutral-600', Icon: File };
  }
}

export const AttachmentList: React.FC<AttachmentListProps> = ({
  emailId,
  attachments,
  onDownload,
  compact = false,
}) => {
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  if (!attachments || attachments.length === 0) return null;

  const handleDownloadClick = async (att: EmailAttachment) => {
    if (downloadingId) return;
    setDownloadingId(att.id);
    try {
      await onDownload(emailId, att);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <section
      aria-label="Pièces jointes"
      className={`${compact ? 'mx-5 mt-3' : 'mt-5'} rounded-xl border border-neutral-200 bg-neutral-50/70 p-3.5`}
    >
      <div className="flex items-center gap-1.5 text-xs font-semibold text-neutral-700 mb-2.5">
        <Paperclip className="h-3.5 w-3.5 text-neutral-500" />
        <span>
          {attachments.length} pièce{attachments.length > 1 ? 's' : ''} jointe
          {attachments.length > 1 ? 's' : ''}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {attachments.map((att) => {
          const category = getAttachmentCategory(att.mimeType, att.filename);
          const { bg, text, Icon } = getAttachmentBadgeStyle(category);
          const isLoading = downloadingId === att.id;

          return (
            <div
              key={att.id}
              className="flex items-center justify-between gap-2.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 hover:border-blue-300 transition-colors min-w-0"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${bg} ${text}`}
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <p
                    className="text-[13px] font-medium text-neutral-900 truncate"
                    title={att.filename}
                  >
                    {att.filename}
                  </p>
                  <p className="text-[11px] text-neutral-500 tabular-nums">
                    {formatAttachmentSize(att.size)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={Boolean(downloadingId)}
                onClick={() => handleDownloadClick(att)}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-neutral-500 hover:bg-blue-50 hover:text-blue-600 disabled:opacity-50 transition-colors"
                title={`Télécharger ${att.filename}`}
                aria-label={`Télécharger ${att.filename}`}
              >
                {isLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
