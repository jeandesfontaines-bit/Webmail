/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { AppSettings, CustomRule, EmailCategory } from '../types';
import { X, Sliders, ShieldCheck, Trash2, Plus, AlertCircle, Play, Pause, Square } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (newSettings: AppSettings) => void;
  onRunPurgeOlderThan7Days: (onProgress: (progress: number, count: number) => void, shouldStopRef: { current: boolean }) => Promise<void>;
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
  if (!isOpen) return null;

  const [dryRunMode, setDryRunMode] = useState<boolean>(settings.dryRunMode);
  const [autoUnsubscribe, setAutoUnsubscribe] = useState<boolean>(settings.autoUnsubscribe);
  const [whitelistInput, setWhitelistInput] = useState<string>('');
  const [whitelist, setWhitelist] = useState<string[]>(settings.whitelist);

  const [domainInput, setDomainInput] = useState<string>('');
  const [targetCategory, setTargetCategory] = useState<EmailCategory>('assura');
  const [customRules, setCustomRules] = useState<CustomRule[]>(settings.customRules);

  // Purge state
  const [isPurging, setIsPurging] = useState<boolean>(false);
  const [purgeProgress, setPurgeProgress] = useState<number>(0);
  const [purgedCount, setPurgedCount] = useState<number>(0);
  const shouldStopPurgeRef = React.useRef<boolean>(false);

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
      action: 'archive',
    };
    setCustomRules([...customRules, newRule]);
    setDomainInput('');
  };

  const handleRemoveRule = (id: string) => {
    setCustomRules(customRules.filter((r) => r.id !== id));
  };

  const handleSave = () => {
    onSaveSettings({
      dryRunMode,
      autoUnsubscribe,
      whitelist,
      customRules,
    });
    showToast('Paramètres et règles enregistrés avec succès.');
    onClose();
  };

  const handleStartPurge = async () => {
    setIsPurging(true);
    setPurgeProgress(0);
    setPurgedCount(0);
    shouldStopPurgeRef.current = false;

    try {
      await onRunPurgeOlderThan7Days((progress, count) => {
        setPurgeProgress(progress);
        setPurgedCount(count);
      }, shouldStopPurgeRef);
      showToast(`Purge terminée : ${purgedCount} messages traités.`);
    } catch (err: any) {
      showToast(`Erreur lors de la purge : ${err.message || 'Erreur'}`);
    } finally {
      setIsPurging(false);
    }
  };

  const handleStopPurge = () => {
    shouldStopPurgeRef.current = true;
    setIsPurging(false);
    showToast('Purge interrompue par l\'utilisateur.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-stone-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-4 bg-stone-50/50">
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-stone-700" />
            <h3 className="text-sm font-bold text-stone-900">Réglages, Sécurité & Règles IA</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-200 hover:text-stone-700 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1 text-xs">
          {/* Mode Test (Dry-Run) Switch */}
          <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-4">
            <div>
              <div className="font-semibold text-stone-900 flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-amber-600" />
                <span>Mode Test (Dry-Run)</span>
              </div>
              <p className="mt-0.5 text-stone-500">
                Applique uniquement les libellés 🧪 Test Spam et 🧪 Test Poubelle sans rien supprimer ni archiver tant que le mode réel n'est pas activé.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={dryRunMode}
                onChange={(e) => setDryRunMode(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-stone-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-stone-900"></div>
            </label>
          </div>

          {/* Auto-Unsubscribe Switch */}
          <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-4">
            <div>
              <div className="font-semibold text-stone-900">Désabonnement automatique (One-Click)</div>
              <p className="mt-0.5 text-stone-500">
                Déclenche automatiquement les requêtes List-Unsubscribe lors du tri des newsletters et publicités.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={autoUnsubscribe}
                onChange={(e) => setAutoUnsubscribe(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-9 h-5 bg-stone-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-stone-900"></div>
            </label>
          </div>

          {/* Whitelist Manager */}
          <div className="space-y-2">
            <div className="font-semibold text-stone-900">Liste blanche (Expéditeurs prioritaires)</div>
            <p className="text-stone-500">Tout expéditeur ou domaine présent ici passe directement en Prioritaires (Action Requise).</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={whitelistInput}
                onChange={(e) => setWhitelistInput(e.target.value)}
                placeholder="ex: boss@entreprise.com ou client.fr"
                className="flex-1 rounded-lg border border-stone-200 px-3 py-2 text-xs focus:outline-hidden focus:border-stone-400"
              />
              <button
                type="button"
                onClick={handleAddWhitelist}
                className="rounded-lg bg-stone-900 px-3 py-2 text-white font-medium hover:bg-stone-800 transition-colors"
              >
                Ajouter
              </button>
            </div>
            {whitelist.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {whitelist.map((item) => (
                  <span
                    key={item}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-stone-100 border border-stone-200 px-2.5 py-1 text-stone-800"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveWhitelist(item)}
                      className="text-stone-400 hover:text-rose-600"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Custom Rules Manager */}
          <div className="space-y-2">
            <div className="font-semibold text-stone-900">Règles de routage personnalisées</div>
            <p className="text-stone-500">Associez un domaine ou expéditeur à un dossier spécifique.</p>
            <div className="flex gap-2">
              <input
                type="text"
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                placeholder="ex: mybank.ch"
                className="flex-1 rounded-lg border border-stone-200 px-3 py-2 text-xs focus:outline-hidden focus:border-stone-400"
              />
              <select
                value={targetCategory}
                onChange={(e) => setTargetCategory(e.target.value as EmailCategory)}
                className="rounded-lg border border-stone-200 px-3 py-2 text-xs bg-white"
              >
                <option value="assura">🏥 Assura</option>
                <option value="yuh">💳 Yuh</option>
                <option value="icloud">🍎 iCloud</option>
                <option value="info">📄 Info / Lu</option>
              </select>
              <button
                type="button"
                onClick={handleAddRule}
                className="rounded-lg bg-stone-900 px-3 py-2 text-white font-medium hover:bg-stone-800 transition-colors"
              >
                Créer la règle
              </button>
            </div>
            {customRules.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {customRules.map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between rounded-lg bg-stone-50 border border-stone-200 p-2 text-stone-800"
                  >
                    <span>
                      Domaine : <strong>{rule.domain}</strong> → Dossier : <strong>{rule.targetCategory}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRule(rule.id)}
                      className="text-stone-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Historical Purge (> 7 days) */}
          <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-rose-950">Purge de l'historique (&gt; 7 jours)</div>
                <p className="mt-0.5 text-rose-800/80">
                  Nettoie par lots de 20 e-mails les anciens messages non essentiels pour garder une boîte légère.
                </p>
              </div>
              {!isPurging ? (
                <button
                  type="button"
                  onClick={handleStartPurge}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold px-3.5 py-2 transition-colors shadow-2xs shrink-0 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Lancer la purge</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleStopPurge}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold px-3.5 py-2 transition-colors shadow-2xs shrink-0 cursor-pointer"
                >
                  <Square className="h-4 w-4" />
                  <span>Arrêter ({purgeProgress}%)</span>
                </button>
              )}
            </div>

            {isPurging && (
              <div className="space-y-1">
                <div className="flex justify-between text-[11px] text-rose-900 font-medium">
                  <span>Progression : {purgeProgress}%</span>
                  <span>{purgedCount} messages traités</span>
                </div>
                <div className="h-2 w-full bg-rose-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-rose-600 transition-all duration-300"
                    style={{ width: `${purgeProgress}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-stone-100 px-6 py-3.5 bg-stone-50/50">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-stone-300 bg-white px-4 py-2 font-medium text-stone-700 hover:bg-stone-50 transition-colors"
          >
            Annuler
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="rounded-lg bg-stone-900 px-4 py-2 font-semibold text-white hover:bg-stone-800 transition-colors shadow-2xs cursor-pointer"
          >
            Enregistrer les modifications
          </button>
        </div>
      </div>
    </div>
  );
};
