/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { X, Keyboard } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [shouldRender, setShouldRender] = useState<boolean>(isOpen);
  const [isVisible, setIsVisible] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      const raf = window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => setIsVisible(true));
      });
      return () => window.cancelAnimationFrame(raf);
    } else {
      setIsVisible(false);
      const timer = window.setTimeout(() => setShouldRender(false), 200);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const active = document.activeElement;
        if (
          active instanceof HTMLInputElement ||
          active instanceof HTMLTextAreaElement ||
          active instanceof HTMLSelectElement ||
          (active instanceof HTMLElement && active.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  const shortcutGroups = [
    {
      title: 'Navigation',
      shortcuts: [
        { keys: ['↓', 'ou', 'j'], description: 'Sélectionner le message suivant' },
        { keys: ['↑', 'ou', 'k'], description: 'Sélectionner le message précédent' },
        { keys: ['Esc'], description: 'Fermer un panneau ou effacer la recherche' },
      ],
    },
    {
      title: 'Actions rapides',
      shortcuts: [
        { keys: ['c', 'ou', 'n'], description: 'Rédiger un nouveau message' },
        { keys: ['e'], description: 'Archiver le message sélectionné' },
        { keys: ['d'], description: 'Déplacer vers la corbeille' },
      ],
    },
    {
      title: 'Recherche & Aide',
      shortcuts: [
        { keys: ['/'], description: 'Rechercher dans la liste des messages' },
        { keys: ['?'], description: 'Afficher les raccourcis clavier' },
      ],
    },
  ];

  return (
    <>
      {/* Discreet click-outside backdrop */}
      <div
        className={`fixed inset-0 z-40 transition-opacity duration-200 ${
          isVisible
            ? 'bg-neutral-950/20 opacity-100'
            : 'bg-neutral-950/0 opacity-0 pointer-events-none'
        }`}
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Right-Side Sliding Shortcuts Drawer (matches ActivityLogDrawer & SettingsModal) */}
      <aside
        role="dialog"
        aria-modal="false"
        aria-labelledby="shortcuts-modal-title"
        className={`fixed inset-y-0 right-0 z-40 w-[420px] max-w-[92vw] h-full bg-white border-l border-neutral-200 shadow-xl flex flex-col transform transition-transform duration-200 ease-out ${
          isVisible ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Sticky Drawer Header */}
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 bg-white shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/10 text-blue-600 shrink-0">
              <Keyboard className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="shortcuts-modal-title"
                className="text-[15px] font-bold tracking-tight text-neutral-900 truncate"
              >
                Raccourcis clavier
              </h2>
              <p className="text-xs text-neutral-500">
                Triez et répondez plus rapidement au clavier
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors shrink-0"
            aria-label="Fermer les raccourcis clavier"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {shortcutGroups.map((group) => (
            <div key={group.title}>
              <h3 className="text-xs font-semibold text-neutral-500 mb-2">{group.title}</h3>
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 divide-y divide-neutral-200 overflow-hidden text-[13px]">
                {group.shortcuts.map((sc, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 bg-white"
                  >
                    <span className="text-neutral-700 font-medium">{sc.description}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {sc.keys.map((k, kIdx) =>
                        k === 'ou' ? (
                          <span key={kIdx} className="text-xs text-neutral-400 px-0.5">
                            ou
                          </span>
                        ) : (
                          <kbd
                            key={kIdx}
                            className="inline-flex min-w-[26px] items-center justify-center rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-xs font-mono font-semibold text-neutral-800"
                          >
                            {k}
                          </kbd>
                        )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Sticky Footer */}
        <div className="border-t border-neutral-200 px-5 py-3.5 bg-neutral-50 flex items-center justify-between gap-3 text-xs text-neutral-500 shrink-0">
          <span>Désactivés automatiquement dans les champs de saisie.</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-1.5 text-[13px] font-semibold text-white transition-colors shrink-0"
          >
            Fermer
          </button>
        </div>
      </aside>
    </>
  );
};
