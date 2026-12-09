/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600/10 hover:bg-blue-600/15 px-2.5 sm:px-3 text-xs font-semibold text-blue-700 transition-colors shrink-0 whitespace-nowrap"
        title="Installer Sift Mail sur cet appareil"
        aria-label="Installer l'application Sift Mail"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span className="hidden sm:inline">Installer l'app</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white hover:bg-neutral-50 px-2.5 text-xs font-semibold text-neutral-700 transition-colors shrink-0 whitespace-nowrap"
          title="Installer Sift Mail sur iOS"
        >
          <Share className="h-3.5 w-3.5 text-blue-600 shrink-0" />
          <span className="hidden sm:inline">Installer</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 backdrop-blur-[2px] p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <h3 id="ios-install-title" className="text-[15px] font-bold text-neutral-900">
                  Installer sur iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                  aria-label="Fermer le guide d'installation"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-[13px] text-neutral-600 list-decimal list-inside leading-relaxed">
                <li>
                  Touchez le bouton <strong className="text-neutral-900">Partager</strong> dans la barre Safari.
                </li>
                <li>
                  Faites défiler et sélectionnez{' '}
                  <strong className="text-neutral-900">Sur l'écran d'accueil</strong>.
                </li>
                <li>
                  Touchez <strong className="text-neutral-900">Ajouter</strong> pour lancer Sift Mail en mode app.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-lg bg-blue-600 hover:bg-blue-700 py-2 text-[13px] font-semibold text-white transition-colors"
              >
                Compris
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
