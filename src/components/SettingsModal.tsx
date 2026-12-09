/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { AppSettings, CustomRule, EmailCategory, ListDensity } from '../types';
import { X, Sliders, ShieldCheck, Trash2, Square, Rows3 } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (newSettings: AppSettings) => void;
  onRunPurgeOlderThan7Days: (
    onProgress: (progress: number, count: number) => void,
    shouldStopRef: { current: boolean }
  ) => Promise<void>;
  showToast: (msg: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  onRunPurgeOlderThan7Days,
  showToast,
}) => {
  const [dryRunMode, setDryRunMode] = useState<boolean>(settings.dryRunMode);
  const [autoUnsubscribe, setAutoUnsubscribe] = useState<boolean>(settings.autoUnsubscribe);
  const [listDensity, setListDensity] = useState<ListDensity>(
    settings.listDensity || 'comfortable'
  );
  const [whitelistInput, setWhitelistInput] = useState<string>('');
  const [whitelist, setWhitelist] = useState<string[]>(settings.whitelist);

  const [domainInput, setDomainInput] = useState<string>('');
  const [targetCategory, setTargetCategory] = useState<EmailCategory>('assura');
  const [ruleAction, setRuleAction] = useState<CustomRule['action']>('archive');
  const [customRules, setCustomRules] = useState<CustomRule[]>(settings.customRules);

  const [isPurging, setIsPurging] = useState<boolean>(false);
  const [purgeProgress, setPurgeProgress] = useState<number>(0);
  const [purgedCount, setPurgedCount] = useState<number>(0);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState<boolean>(false);
  const shouldStopPurgeRef = React.useRef<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setDryRunMode(settings.dryRunMode);
      setAutoUnsubscribe(settings.autoUnsubscribe);
      setListDensity(settings.listDensity || 'comfortable');
      setWhitelist(settings.whitelist);
      setCustomRules(settings.customRules);
      setWhitelistInput('');
      setDomainInput('');
      setShowDiscardConfirm(false);
    }
  }, [isOpen, settings]);

  const hasUnsavedChanges = useMemo(() => {
    const savedDensity = settings.listDensity || 'comfortable';
    return (
      dryRunMode !== settings.dryRunMode ||
      autoUnsubscribe !== settings.autoUnsubscribe ||
      listDensity !== savedDensity ||
      whitelistInput.trim().length > 0 ||
      domainInput.trim().length > 0 ||
      JSON.stringify(whitelist) !== JSON.stringify(settings.whitelist) ||
      JSON.stringify(customRules) !== JSON.stringify(settings.customRules)
    );
  }, [
    dryRunMode,
    autoUnsubscribe,
    listDensity,
    whitelistInput,
    domainInput,
    whitelist,
    customRules,
    settings,
  ]);

  const requestClose = useCallback(() => {
    if (hasUnsavedChanges) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  }, [hasUnsavedChanges, onClose]);

  useEffect(() => {
    if (!isOpen || showDiscardConfirm) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        requestClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, showDiscardConfirm, requestClose]);

  if (!isOpen) return null;

  const handleAddWhitelist = () => {
    if (!whitelistInput.trim()) return;
    const emailOrDomain = whitelistInput.trim().toLowerCase();
    if (!whitelist.includes(emailOrDomain)) {
      setWhitelist([...whitelist, emailOrDomain]);
    }
    setWhitelistInput('');
  };

  const handleRemoveWhitelist = (item: string) => {
    setWhitelist(whitelist.filter((w) => w !== item));
  };

  const handleAddRule = () => {
    if (!domainInput.trim()) return;
    const newRule: CustomRule = {
      id: `rule-${Date.now()}`,
      domain: domainInput.trim().toLowerCase(),
      targetCategory,
      action: ruleAction,
    };
    setCustomRules([...customRules, newRule]);
    setDomainInput('');
  };

  const formatCategoryLabel = (cat: EmailCategory): string => {
    switch (cat) {
      case 'assura':
        return 'Assura';
      case 'yuh':
        return 'Yuh';
      case 'icloud':
        return 'iCloud';
      case 'info':
        return 'Info & Reçus';
      case 'urgent_action':
        return 'Prioritaires';
      case 'needs_reply':
        return 'À répondre';
      case 'newsletter':
        return 'Newsletters';
      case 'spam':
        return 'Spams';
      case 'notification':
        return 'Notifications';
      default:
        return 'Général';
    }
  };

  const formatActionLabel = (act: CustomRule['action']): string => {
    switch (act) {
      case 'delete':
        return 'Supprimer';
      case 'archive':
        return 'Archiver';
      case 'label':
        return 'Classer seulement';
      default:
        return 'Aucune action';
    }
  };

  const handleRemoveRule = (id: string) => {
    setCustomRules(customRules.filter((r) => r.id !== id));
  };

  const handleSave = () => {
    onSaveSettings({
      dryRunMode,
      autoUnsubscribe,
      listDensity,
      whitelist,
      customRules,
    });
    showToast('Paramètres et règles enregistrés.');
    onClose();
  };

  const handleStartPurge = async () => {
    setIsPurging(true);
    setPurgeProgress(0);
    setPurgedCount(0);
    shouldStopPurgeRef.current = false;

    let finalCount = 0;
    try {
      await onRunPurgeOlderThan7Days((progress, count) => {
        finalCount = count;
        setPurgeProgress(progress);
        setPurgedCount(count);
      }, shouldStopPurgeRef);
      showToast(`Purge terminée : ${finalCount} message(s) traité(s).`);
    } catch (err: any) {
      showToast(`Erreur lors de la purge : ${err.message || 'Erreur'}`);
    } finally {
      setIsPurging(false);
    }
  };

  const handleStopPurge = () => {
    shouldStopPurgeRef.current = true;
    setIsPurging(false);
    showToast("Purge interrompue par l'utilisateur.");
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/45 backdrop-blur-[2px] p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        onClick={requestClose}
      >
        <div
          className="w-full max-w-2xl rounded-2xl bg-white border border-neutral-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-neutral-200 px-6 py-4 bg-neutral-50">
            <div className="flex items-center gap-2.5">
              <Sliders className="h-4 w-4 text-blue-600" />
              <h3 id="settings-modal-title" className="text-[15px] font-bold text-neutral-900">
                Règles & Réglages
              </h3>
            </div>
            <button
              type="button"
              onClick={requestClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-900 transition-colors"
              aria-label="Fermer les réglages"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

        {/* Content */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1 text-[13px]">
          {/* Densité de la liste */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <div>
              <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                <Rows3 className="h-4 w-4 text-blue-600" />
                <span>Densité de la liste</span>
              </div>
              <p className="mt-0.5 text-neutral-500">
                Choisissez entre un affichage aéré avec badges ou une vue compacte plus dense.
              </p>
            </div>
            <div
              role="group"
              aria-label="Densité de la liste des messages"
              className="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5 shrink-0 self-start sm:self-center"
            >
              <button
                type="button"
                aria-pressed={listDensity === 'comfortable'}
                onClick={() => setListDensity('comfortable')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  listDensity === 'comfortable'
                    ? 'bg-blue-600 text-white'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Confort
              </button>
              <button
                type="button"
                aria-pressed={listDensity === 'compact'}
                onClick={() => setListDensity('compact')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  listDensity === 'compact'
                    ? 'bg-blue-600 text-white'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Compact
              </button>
            </div>
          </div>

          {/* Mode Test (Dry-Run) */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <div>
              <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-blue-600" />
                <span>Mode Test (Dry-Run)</span>
              </div>
              <p className="mt-0.5 text-neutral-500">
                Prévisualise le tri sans supprimer ni archiver vos messages dans Gmail.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={dryRunMode}
                onChange={(e) => setDryRunMode(e.target.checked)}
                className="sr-only peer"
                aria-label="Activer le mode test Dry-Run"
              />
              <div className="w-10 h-5 bg-neutral-300 rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
            </label>
          </div>

          {/* Auto-Unsubscribe */}
          <div className="flex items-center justify-between gap-4 rounded-xl border border-neutral-200 bg-neutral-50 p-4">
            <div>
              <div className="font-semibold text-neutral-900">Désabonnement automatique</div>
              <p className="mt-0.5 text-neutral-500">
                Déclenche les requêtes List-Unsubscribe lors du tri des newsletters et publicités.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={autoUnsubscribe}
                onChange={(e) => setAutoUnsubscribe(e.target.checked)}
                className="sr-only peer"
                aria-label="Activer le désabonnement automatique"
              />
              <div className="w-10 h-5 bg-neutral-300 rounded-full peer peer-checked:after:translate-x-5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600" />
            </label>
          </div>

          {/* Whitelist */}
          <div className="space-y-2">
            <div className="font-semibold text-neutral-900">
              Liste blanche (Expéditeurs prioritaires)
            </div>
            <p className="text-neutral-500">
              Tout expéditeur ou domaine listé ici passe automatiquement en Prioritaires.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={whitelistInput}
                onChange={(e) => setWhitelistInput(e.target.value)}
                placeholder="ex: boss@entreprise.ch ou client.fr"
                aria-label="Ajouter un expéditeur ou domaine prioritaire"
                className="flex-1 rounded-lg border border-neutral-200 px-3 py-2 text-[13px] text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-blue-500 focus:ring-2 focus:ring-blue-600/15"
              />
              <button
                type="button"
                onClick={handleAddWhitelist}
                className="rounded-lg bg-blue-600/10 hover:bg-blue-600/15 px-3.5 py-2 text-blue-700 font-semibold transition-colors whitespace-nowrap"
              >
                Ajouter
              </button>
            </div>
            {whitelist.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {whitelist.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-100 border border-neutral-200 px-2.5 py-1 text-neutral-800"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveWhitelist(item)}
                      className="text-neutral-400 hover:text-rose-600"
                      aria-label={`Retirer ${item} de la liste blanche`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Custom Rules */}
          <div className="space-y-2">
            <div className="font-semibold text-neutral-900">Règles de routage par domaine</div>
            <p className="text-neutral-500">Associez un domaine à une catégorie spécifique.</p>
            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="ex: mybank.ch"
                aria-label="Domaine à associer"
                className="flex-1 min-w-[160px] rounded-lg border border-neutral-200 px-3 py-2 text-[13px] text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden focus:border-blue-500 focus:ring-2 focus:ring-blue-600/15"
              />
              <select
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value as EmailCategory)}
                aria-label="Catégorie cible"
                className="rounded-lg border border-neutral-200 px-3 py-2 text-[13px] bg-white text-neutral-800"
              >
                <option value="assura">Assura</option>
                <option value="yuh">Yuh</option>
                <option value="icloud">iCloud</option>
                <option value="info">Info & Reçus</option>
                <option value="urgent_action">Prioritaires</option>
                <option value="needs_reply">À répondre</option>
                <option value="newsletter">Newsletters</option>
                <option value="spam">Spams</option>
                <option value="general">Général</option>
              </select>
              <select
                value={ruleAction}
                onChange={(e) => setRuleAction(e.target.value as CustomRule['action'])}
                aria-label="Action automatique"
                className="rounded-lg border border-neutral-200 px-3 py-2 text-[13px] bg-white text-neutral-800"
              >
                <option value="archive">Archiver</option>
                <option value="delete">Supprimer</option>
                <option value="label">Classer seulement</option>
              </select>
              <button
                type="button"
                onClick={handleAddRule}
                className="rounded-lg bg-blue-600/10 hover:bg-blue-600/15 px-3.5 py-2 text-blue-700 font-semibold transition-colors whitespace-nowrap"
              >
                Créer la règle
              </button>
            </div>
            {customRules.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {customRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between gap-2 rounded-lg bg-neutral-50 border border-neutral-200 px-3 py-2 text-neutral-800"
                  >
                    <span className="truncate">
                      <strong>{rule.domain}</strong> →{' '}
                      <strong>{formatCategoryLabel(rule.targetCategory)}</strong>{' '}
                      <span className="text-neutral-500">
                        ({formatActionLabel(rule.action)})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRule(rule.id)}
                      className="text-neutral-400 hover:text-rose-600 shrink-0"
                      aria-label={`Supprimer la règle ${rule.domain}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Historical Purge */}
          <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-4 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="font-semibold text-rose-950">Purge de l'historique (&gt; 7 jours)</div>
                <p className="mt-0.5 text-rose-800/80">
                  Nettoie par lots les anciens messages non prioritaires.
                </p>
              </div>
              {!isPurging ? (
                <button
                  type="button"
                  onClick={handleStartPurge}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold px-3.5 py-2 transition-colors shrink-0"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Lancer la purge</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopPurge}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold px-3.5 py-2 transition-colors shrink-0"
                >
                  <Square className="h-4 w-4" />
                  <span>Arrêter ({purgeProgress}%)</span>
                </button>
              )}
            </div>

            {isPurging && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs tabular-nums text-rose-900 font-medium">
                  <span>Progression : {purgeProgress}%</span>
                  <span>{purgedCount} traités</span>
                </div>
                <div className="h-2 w-full bg-rose-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-rose-600 transition-all duration-200"
                    style={{ width: `${purgeProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-neutral-200 px-6 py-3.5 bg-neutral-50">
          <button
            type="button"
            onClick={requestClose}
            className="rounded-lg px-4 py-2 text-[13px] font-medium text-neutral-600 hover:bg-neutral-200/70 hover:text-neutral-900 transition-colors"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded-lg bg-blue-600 hover:bg-blue-700 px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition-colors"
          >
            Enregistrer
          </button>
        </div>
      </div>
    </div>

    <ConfirmModal
      isOpen={showDiscardConfirm}
      title="Ignorer les modifications ?"
      message="Vous avez modifié vos réglages sans les enregistrer. Voulez-vous fermer sans sauvegarder ?"
      confirmLabel="Ignorer et fermer"
      cancelLabel="Continuer l'édition"
      type="warning"
      onConfirm={() => {
        setShowDiscardConfirm(false);
        onClose();
      }}
      onCancel={() => setShowDiscardConfirm(false)}
    />
  </>
  );
};
