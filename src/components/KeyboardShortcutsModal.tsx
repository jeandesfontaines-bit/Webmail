/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { X, Keyboard } from 'lucide-react';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const KeyboardShortcutsModal: React.FC<KeyboardShortcutsModalProps> = ({
  isOpen,
  onClose,
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shortcutGroups = [
    {
      title: 'Navigation',
      shortcuts: [
        { keys: ['↓', 'ou', 'j'], description: 'Sélectionner le message suivant' },
        { keys: ['↑', 'ou', 'k'], description: 'Sélectionner le message précédent' },
        { keys: ['Esc'], description: 'Fermer une fenêtre ou effacer la recherche' },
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-neutral-200 bg-white p-6 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-neutral-200 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600">
              <Keyboard className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="shortcuts-modal-title"
                className="text-base font-bold tracking-tight text-neutral-900"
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
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900 transition-colors"
            aria-label="Fermer les raccourcis clavier"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5 max-h-[60vh] overflow-y-auto pr-1">
          {shortcutGroups.map((group) => (
            <div key={group.title}>
              <h3 className="text-xs font-semibold text-neutral-500 mb-2">
                {group.title}
              </h3>
              <div className="rounded-xl border border-neutral-200 bg-neutral-50 divide-y divide-neutral-200 overflow-hidden text-[13px]">
                {group.shortcuts.map((sc, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between px-4 py-2.5 bg-white"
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
                            className="inline-flex min-w-[26px] items-center justify-center rounded-md border border-neutral-200 bg-neutral-50 px-2 py-0.5 text-xs font-sans font-semibold text-neutral-800"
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

        <div className="mt-5 pt-4 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500">
          <span>Les raccourcis se désactivent automatiquement dans les champs de saisie.</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-[13px] font-semibold text-white transition-colors shrink-0 ml-3"
          >
            Compris
          </button>
        </div>
      </div>
    </div>
  );
};
