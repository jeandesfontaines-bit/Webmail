/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface OfflineIndicatorProps {
  cachedCount?: number;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({ cachedCount = 0 }) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 text-amber-600 shrink-0" />
      <span>
        Mode hors ligne
        {cachedCount > 0
          ? ` — ${cachedCount} message${cachedCount > 1 ? 's' : ''} consultable${cachedCount > 1 ? 's' : ''} en cache`
          : ' — Affichage en cache local'}
      </span>
    </div>
  );
};
