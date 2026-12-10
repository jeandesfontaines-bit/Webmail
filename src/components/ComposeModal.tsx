/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ComposeMessagePayload } from '../types';
import { parseAndValidateRecipients } from '../utils/emailValidation';
import {
  ComposeWindowSize,
  OpenComposeWindowSize,
  ComposeDimensions,
  WindowPosition,
  clampComposePosition,
  clampComposeDimensions,
  toggleCompactComposeSize,
  toggleExpandComposeSize,
} from '../utils/composeWindow';
import { ConfirmModal } from './ConfirmModal';
import {
  X,
  Send,
  Trash2,
  FileText,
  AlertCircle,
  Check,
  Minus,
  ChevronUp,
  Maximize2,
  Minimize2,
  GripHorizontal,
  LogIn,
} from 'lucide-react';

const COMPOSE_AUTOSAVE_KEY = 'sift_mail_compose_autosave_v1';

interface SavedComposeDraft {
  to: string;
  subject: string;
  body: string;
  updatedAt: number;
}

function loadAutosavedDraft(): SavedComposeDraft | null {
  try {
    const raw = localStorage.getItem(COMPOSE_AUTOSAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedComposeDraft>;
    const to = typeof parsed.to === 'string' ? parsed.to : '';
    const subject = typeof parsed.subject === 'string' ? parsed.subject : '';
    const body = typeof parsed.body === 'string' ? parsed.body : '';
    if (!to.trim() && !subject.trim() && !body.trim()) return null;
    return {
      to,
      subject,
      body,
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function clearAutosavedDraft() {
  try {
    localStorage.removeItem(COMPOSE_AUTOSAVE_KEY);
  } catch {}
}

export function formatComposeHeaderTitle(
  to: string,
  subject: string,
  isCompact: boolean
): string {
  const trimmedTo = to.trim();
  const trimmedSubject = subject.trim();
  if (!isCompact) {
    return 'Nouveau message';
  }
  if (trimmedTo) {
    return `Nouveau message — ${trimmedTo}`;
  }
  if (trimmedSubject) {
    return `Nouveau message — ${trimmedSubject}`;
  }
  return 'Nouveau message';
}

interface ComposeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSend: (payload: ComposeMessagePayload) => void;
  onSaveDraft: (payload: ComposeMessagePayload) => void;
  senderEmail?: string;
  isAuthenticated: boolean;
  isAuthLoading?: boolean;
  onSignIn: () => void;
}

export const ComposeModal: React.FC<ComposeModalProps> = ({
  isOpen,
  onClose,
  onSend,
  onSaveDraft,
  senderEmail,
  isAuthenticated,
  isAuthLoading = false,
  onSignIn,
}) => {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saved' | 'restored'>('idle');
  const [discardConfirmMode, setDiscardConfirmMode] = useState<'none' | 'close' | 'trash'>('none');

  const [windowSize, setWindowSize] = useState<ComposeWindowSize>('normal');
  const lastOpenSizeRef = useRef<OpenComposeWindowSize>('normal');
  const [customDimensions, setCustomDimensions] = useState<ComposeDimensions | null>(null);
  const [position, setPosition] = useState<WindowPosition | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isResizing, setIsResizing] = useState<boolean>(false);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );

  const toInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const titleZoneRef = useRef<HTMLDivElement>(null);

  const isCompact = isDesktop && windowSize === 'compact';
  const isExpanded = isDesktop && windowSize === 'expanded';
  const isCustomSize = isDesktop && windowSize === 'custom' && customDimensions !== null;
  const hasUnsavedContent = Boolean(to.trim() || subject.trim() || body.trim());

  // Track desktop vs mobile breakpoint (mobile stays full-screen, no drag/resize)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleViewportResize = () => {
      const desktopNow = window.innerWidth >= 768;
      setIsDesktop(desktopNow);
      if (!desktopNow) {
        setPosition(null);
      } else {
        setCustomDimensions((prev) =>
          prev
            ? clampComposeDimensions({
                width: prev.width,
                height: prev.height,
                viewportWidth: window.innerWidth,
                viewportHeight: window.innerHeight,
              })
            : null
        );
        setPosition((prev) => {
          if (!prev || !containerRef.current) return prev;
          const rect = containerRef.current.getBoundingClientRect();
          return clampComposePosition({
            x: prev.x,
            y: prev.y,
            windowWidth: rect.width,
            windowHeight: rect.height,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
          });
        });
      }
    };
    window.addEventListener('resize', handleViewportResize);
    return () => window.removeEventListener('resize', handleViewportResize);
  }, []);

  // Re-clamp dragged position whenever windowSize or customDimensions changes
  useEffect(() => {
    if (!isOpen || !isDesktop || !position) return;
    const frameId = window.requestAnimationFrame(() => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setPosition((prev) => {
        if (!prev) return null;
        const clamped = clampComposePosition({
          x: prev.x,
          y: prev.y,
          windowWidth: rect.width,
          windowHeight: rect.height,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
        });
        return clamped.x === prev.x && clamped.y === prev.y ? prev : clamped;
      });
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [isOpen, isDesktop, windowSize, customDimensions, position]);

  // Restore any auto-saved draft when opening the composer if fields are currently empty
  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setDiscardConfirmMode('none');
    setWindowSize('normal');
    lastOpenSizeRef.current = 'normal';
    setCustomDimensions(null);

    if (!to.trim() && !subject.trim() && !body.trim()) {
      const saved = loadAutosavedDraft();
      if (saved) {
        setTo(saved.to);
        setSubject(saved.subject);
        setBody(saved.body);
        setAutosaveStatus('restored');
      } else {
        setAutosaveStatus('idle');
      }
    }

    const timer = window.setTimeout(() => toInputRef.current?.focus(), 40);
    return () => window.clearTimeout(timer);
    // Intentionally triggered when opening composer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Debounced localStorage auto-save every 1.5s while composing
  useEffect(() => {
    if (!isOpen) return;

    if (!hasUnsavedContent) {
      clearAutosavedDraft();
      setAutosaveStatus('idle');
      return;
    }

    const timer = window.setTimeout(() => {
      try {
        const payload: SavedComposeDraft = {
          to,
          subject,
          body,
          updatedAt: Date.now(),
        };
        localStorage.setItem(COMPOSE_AUTOSAVE_KEY, JSON.stringify(payload));
        setAutosaveStatus('saved');
      } catch {}
    }, 1500);

    return () => window.clearTimeout(timer);
  }, [isOpen, to, subject, body, hasUnsavedContent]);

  const resetForm = useCallback(() => {
    setTo('');
    setSubject('');
    setBody('');
    setError(null);
    setAutosaveStatus('idle');
    setDiscardConfirmMode('none');
    setWindowSize('normal');
    lastOpenSizeRef.current = 'normal';
    setCustomDimensions(null);
    setPosition(null);
    clearAutosavedDraft();
  }, []);

  const requestClose = useCallback(() => {
    if (hasUnsavedContent) {
      setWindowSize(lastOpenSizeRef.current);
      setDiscardConfirmMode('close');
      return;
    }
    resetForm();
    onClose();
  }, [hasUnsavedContent, resetForm, onClose]);

  const requestTrashDiscard = useCallback(() => {
    if (hasUnsavedContent) {
      setDiscardConfirmMode('trash');
      return;
    }
    resetForm();
    onClose();
  }, [hasUnsavedContent, resetForm, onClose]);

  const handleConfirmDiscard = useCallback(() => {
    resetForm();
    onClose();
  }, [resetForm, onClose]);

  // Handle Escape only when focus is inside the docked composer
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || discardConfirmMode !== 'none') return;
      const target = e.target as Node | null;
      if (target && containerRef.current?.contains(target)) {
        e.preventDefault();
        e.stopPropagation();
        requestClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, discardConfirmMode, requestClose]);

  const handleToggleCompact = useCallback(() => {
    if (!isDesktop) return;
    setWindowSize((prev) => {
      const next = toggleCompactComposeSize(prev, lastOpenSizeRef.current);
      if (next !== 'compact') {
        lastOpenSizeRef.current = next;
      }
      return next;
    });
  }, [isDesktop]);

  const handleToggleExpand = useCallback(() => {
    if (!isDesktop) return;
    setWindowSize((prev) => {
      const next = toggleExpandComposeSize(prev);
      lastOpenSizeRef.current = next;
      return next;
    });
  }, [isDesktop]);

  // Pointer-event drag on title bar (desktop only); short click (<4px) toggles Compact ONLY on the title zone
  const handleTitleBarPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDesktop || e.button !== 0) return;
      const el = containerRef.current;
      if (!el) return;

      const clickedInsideTitleZone = Boolean(
        titleZoneRef.current && titleZoneRef.current.contains(e.target as Node)
      );

      const rect = el.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const originX = rect.left;
      const originY = rect.top;
      const width = rect.width;
      const height = rect.height;
      let didDrag = false;

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;
        if (!didDrag && Math.hypot(dx, dy) < 4) return;

        if (!didDrag) {
          didDrag = true;
          setIsDragging(true);
        }

        setPosition(
          clampComposePosition({
            x: originX + dx,
            y: originY + dy,
            windowWidth: width,
            windowHeight: height,
            viewportWidth: window.innerWidth,
            viewportHeight: window.innerHeight,
          })
        );
      };

      const handlePointerUp = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerUp);
        setIsDragging(false);

        if (!didDrag && clickedInsideTitleZone) {
          handleToggleCompact();
        }
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerUp);
    },
    [isDesktop, handleToggleCompact]
  );

  // Free corner resize via Pointer Events (top-left when docked, bottom-right when floating)
  const handleResizePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      e.preventDefault();
      if (!isDesktop || isCompact || e.button !== 0) return;
      const el = containerRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const startX = e.clientX;
      const startY = e.clientY;
      const startWidth = rect.width;
      const startHeight = rect.height;
      const floatingAtStart = position !== null;

      setIsResizing(true);

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const dx = moveEvent.clientX - startX;
        const dy = moveEvent.clientY - startY;

        // Docked bottom-right: top-left handle grows width when dragging left (-dx) and height when dragging up (-dy)
        // Floating: bottom-right handle grows width when dragging right (+dx) and height when dragging down (+dy)
        const rawWidth = floatingAtStart ? startWidth + dx : startWidth - dx;
        const rawHeight = floatingAtStart ? startHeight + dy : startHeight - dy;

        const clamped = clampComposeDimensions({
          width: rawWidth,
          height: rawHeight,
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
        });

        setCustomDimensions(clamped);
        setWindowSize('custom');
        lastOpenSizeRef.current = 'custom';
      };

      const handlePointerUp = () => {
        window.removeEventListener('pointermove', handlePointerMove);
        window.removeEventListener('pointerup', handlePointerUp);
        window.removeEventListener('pointercancel', handlePointerUp);
        setIsResizing(false);
      };

      window.addEventListener('pointermove', handlePointerMove);
      window.addEventListener('pointerup', handlePointerUp);
      window.addEventListener('pointercancel', handlePointerUp);
    },
    [isDesktop, isCompact, position]
  );

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setError("Connectez votre compte Gmail avant d'envoyer un message.");
      return;
    }

    const validation = parseAndValidateRecipients(to);
    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();

    if (!validation.valid) {
      setError(validation.error || 'Veuillez saisir une adresse e-mail valide.');
      toInputRef.current?.focus();
      return;
    }

    if (!trimmedBody) {
      setError('Le corps du message ne peut pas être vide.');
      return;
    }

    onSend({
      to: validation.recipients.join(', '),
      subject: trimmedSubject || '(Sans objet)',
      body: trimmedBody,
    });
    resetForm();
    onClose();
  };

  const handleSaveAsDraft = () => {
    if (!hasUnsavedContent) {
      setError("Saisissez au moins un champ avant d'enregistrer un brouillon.");
      return;
    }

    const trimmedTo = to.trim();
    if (trimmedTo) {
      const validation = parseAndValidateRecipients(trimmedTo);
      if (!validation.valid) {
        setError(validation.error || 'Veuillez corriger les adresses destinataires.');
        toInputRef.current?.focus();
        return;
      }
    }

    onSaveDraft({
      to: trimmedTo ? parseAndValidateRecipients(trimmedTo).recipients.join(', ') : '',
      subject: subject.trim() || '(Sans objet)',
      body: body.trim(),
    });
    resetForm();
    onClose();
  };

  const headerTitle = formatComposeHeaderTitle(to, subject, isCompact);

  // Compute desktop size classes across Compact / Normal / Expanded / Custom
  const desktopSizeClasses = isCompact
    ? 'md:w-[480px] md:max-w-[calc(100vw-2rem)] md:h-auto'
    : isCustomSize
    ? ''
    : isExpanded
    ? 'md:w-[min(760px,92vw)] md:h-[min(70vh,660px)] md:min-h-[460px]'
    : 'md:w-[480px] md:max-w-[calc(100vw-2rem)] md:h-[46vh] md:min-h-[400px] md:max-h-[calc(100vh-4rem)]';

  const isFloating = isDesktop && position !== null;

  const containerPositionClasses = isFloating
    ? 'fixed z-50 md:rounded-xl md:border md:border-neutral-200'
    : 'fixed inset-0 z-50 md:inset-auto md:bottom-0 md:right-4 lg:right-8 md:rounded-t-xl md:border md:border-b-0 md:border-neutral-200';

  const dynamicStyle: React.CSSProperties | undefined =
    isFloating || isCustomSize
      ? {
          ...(isFloating && position ? { left: position.x, top: position.y } : {}),
          ...(isCustomSize && customDimensions
            ? { width: customDimensions.width, height: customDimensions.height }
            : {}),
        }
      : undefined;

  return (
    <>
      {/* Non-blocking Gmail-style compose window: 100% opaque bg-white, z-50, draggable & freely resizable on desktop; full-screen on mobile */}
      <div
        ref={containerRef}
        role="dialog"
        aria-modal="false"
        aria-labelledby="compose-modal-title"
        data-compose-size={windowSize}
        style={dynamicStyle}
        className={`${containerPositionClasses} ${desktopSizeClasses} bg-white shadow-2xl flex flex-col overflow-hidden ${
          isDragging || isResizing ? 'select-none ring-2 ring-blue-500/30' : ''
        }`}
      >
        {/* Free Resize Handle (desktop only, when open): top-left when docked, bottom-right when floating */}
        {isDesktop && !isCompact && (
          <div
            role="separator"
            aria-label="Redimensionner la fenêtre de rédaction"
            data-testid="compose-resize-handle"
            data-resize-corner={isFloating ? 'bottom-right' : 'top-left'}
            onPointerDown={handleResizePointerDown}
            title="Glisser pour redimensionner"
            className={`hidden md:flex absolute z-20 h-4 w-4 items-center justify-center cursor-nwse-resize group ${
              isFloating ? 'bottom-0 right-0' : 'top-0 left-0'
            }`}
          >
            <span
              aria-hidden="true"
              className={`block h-2 w-2 border-neutral-300 group-hover:border-blue-500 transition-colors ${
                isFloating
                  ? 'border-r-2 border-b-2 rounded-br-[2px]'
                  : 'border-l-2 border-t-2 rounded-tl-[2px]'
              }`}
            />
          </div>
        )}

        {/* Draggable Header Bar (desktop) */}
        <div
          onPointerDown={handleTitleBarPointerDown}
          data-testid="compose-titlebar"
          className={`flex items-center justify-between gap-2 bg-neutral-50 px-4 py-2.5 shrink-0 select-none ${
            isDesktop ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : ''
          } ${isCompact ? '' : 'border-b border-neutral-200'}`}
          title={isDesktop ? 'Glisser pour déplacer la fenêtre' : undefined}
        >
          <div className="flex-1 min-w-0 flex items-center gap-2">
            {/* Click-to-collapse triggers ONLY on this title zone (with 4px drag threshold) */}
            <div
              ref={titleZoneRef}
              data-testid="compose-title-zone"
              className={`inline-flex max-w-full min-w-0 items-center gap-2 ${
                isDesktop ? 'cursor-pointer' : ''
              }`}
              title={
                isDesktop
                  ? isCompact
                    ? 'Cliquer pour rouvrir • Glisser pour déplacer'
                    : 'Cliquer pour réduire • Glisser pour déplacer'
                  : undefined
              }
            >
              {isDesktop && (
                <GripHorizontal
                  className="h-3.5 w-3.5 text-neutral-400 shrink-0"
                  aria-hidden="true"
                />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h2
                    id="compose-modal-title"
                    className="text-[13.5px] font-semibold text-neutral-900 tracking-tight truncate"
                  >
                    {headerTitle}
                  </h2>
                  {autosaveStatus !== 'idle' && !isCompact && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700 shrink-0">
                      <Check className="h-3 w-3 shrink-0" />
                      {autosaveStatus === 'restored' ? 'Restauré' : 'Sauvegardé'}
                    </span>
                  )}
                </div>
                {!isCompact && isAuthenticated && senderEmail && (
                  <p className="text-[11.5px] text-neutral-500 truncate">De : {senderEmail}</p>
                )}
              </div>
            </div>
          </div>

          <div
            className="flex items-center gap-1 shrink-0"
            onPointerDown={(e) => e.stopPropagation()}
          >
            {/* Compact toggle (desktop only) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleToggleCompact();
              }}
              className="hidden md:inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900 transition-colors"
              aria-label={
                isCompact
                  ? 'Rouvrir la fenêtre de rédaction'
                  : 'Réduire la fenêtre de rédaction'
              }
              title={isCompact ? 'Rouvrir' : 'Réduire'}
            >
              {isCompact ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <Minus className="h-4 w-4" />
              )}
            </button>

            {/* Expand / Normal toggle (desktop only) */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handleToggleExpand();
              }}
              className="hidden md:inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900 transition-colors"
              aria-label={
                isExpanded
                  ? 'Revenir à la taille normale'
                  : 'Agrandir la fenêtre de rédaction'
              }
              title={isExpanded ? 'Taille normale' : 'Agrandir'}
            >
              {isExpanded ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
            </button>

            {/* Close button */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                requestClose();
              }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-200 hover:text-neutral-900 transition-colors"
              aria-label="Fermer la fenêtre de rédaction"
              title="Fermer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Form Body (opaque bg-white throughout) */}
        {!isCompact && (
          <form
            onSubmit={handleSubmit}
            className="flex flex-col flex-1 min-h-0 bg-white"
            noValidate
          >
            {/* Explicit disconnected-Gmail banner */}
            {!isAuthenticated && (
              <div
                role="status"
                className="flex flex-wrap items-center justify-between gap-2.5 border-b border-amber-200 bg-amber-50 px-4 py-2.5 shrink-0"
              >
                <div className="flex items-center gap-2 min-w-0 text-[12.5px] text-amber-900">
                  <AlertCircle className="h-4 w-4 text-amber-600 shrink-0" />
                  <span className="leading-snug">
                    Compte Gmail non connecté — connectez-vous pour envoyer ce message.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isAuthLoading}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 px-3 py-1.5 text-[12px] font-semibold text-white shadow-xs transition-colors disabled:opacity-60 shrink-0 whitespace-nowrap"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>{isAuthLoading ? 'Connexion...' : 'Connecter Gmail'}</span>
                </button>
              </div>
            )}

            <div className="divide-y divide-neutral-200 px-4 bg-white shrink-0">
              {/* Recipient (supports comma-separated multi-recipients) */}
              <div className="flex items-center gap-3 py-2 bg-white">
                <label
                  htmlFor="compose-to"
                  className="w-12 shrink-0 text-[13px] font-medium text-neutral-500"
                >
                  À
                </label>
                <input
                  ref={toInputRef}
                  id="compose-to"
                  type="text"
                  inputMode="email"
                  autoComplete="email"
                  value={to}
                  onChange={(e) => {
                    setTo(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="destinataire@exemple.ch, autre@domaine.fr"
                  className="flex-1 bg-white text-[13.5px] text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden"
                />
              </div>

              {/* Subject */}
              <div className="flex items-center gap-3 py-2 bg-white">
                <label
                  htmlFor="compose-subject"
                  className="w-12 shrink-0 text-[13px] font-medium text-neutral-500"
                >
                  Objet
                </label>
                <input
                  id="compose-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="Sujet du message"
                  className="flex-1 bg-white text-[13.5px] font-medium text-neutral-900 placeholder:text-neutral-400 focus:outline-hidden"
                />
              </div>
            </div>

            {/* Body */}
            <div className="px-4 py-3 flex-1 min-h-[120px] border-t border-neutral-200 bg-white flex flex-col overflow-y-auto">
              <label htmlFor="compose-body" className="sr-only">
                Corps du message
              </label>
              <textarea
                id="compose-body"
                value={body}
                onChange={(e) => {
                  setBody(e.target.value);
                  if (error) setError(null);
                }}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    handleSubmit(e);
                  }
                }}
                placeholder="Rédigez votre message..."
                className="w-full h-full flex-1 resize-none bg-white text-sm text-neutral-900 leading-relaxed placeholder:text-neutral-400 focus:outline-hidden"
              />
            </div>

            {/* Validation error */}
            {error && (
              <div
                role="alert"
                className="mx-4 mb-2.5 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[13px] font-medium text-rose-700 shrink-0"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Footer: opaque bg-neutral-50 */}
            <div className="flex items-center justify-between gap-2 border-t border-neutral-200 bg-neutral-50 px-4 py-2.5 shrink-0">
              <button
                type="button"
                onClick={requestTrashDiscard}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-neutral-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                title="Abandonner le message"
                aria-label="Abandonner le message"
              >
                <Trash2 className="h-4 w-4" />
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveAsDraft}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-neutral-600 hover:bg-neutral-200 hover:text-neutral-900 transition-colors whitespace-nowrap"
                >
                  <FileText className="h-3.5 w-3.5 text-neutral-500" />
                  <span>Brouillon</span>
                </button>

                <button
                  type="submit"
                  disabled={!isAuthenticated}
                  title={
                    isAuthenticated
                      ? 'Envoyer le message (Cmd+Entrée)'
                      : 'Connectez votre compte Gmail pour envoyer'
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-[13px] font-semibold transition-colors whitespace-nowrap ${
                    isAuthenticated
                      ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm focus:outline-hidden focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2'
                      : 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
                  }`}
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>Envoyer</span>
                </button>
              </div>
            </div>
          </form>
        )}
      </div>

      {/* Discard Confirmation Guard (destructive confirmation modal, z-[60]) */}
      <ConfirmModal
        isOpen={discardConfirmMode !== 'none'}
        title={
          discardConfirmMode === 'trash'
            ? 'Abandonner ce brouillon ?'
            : 'Fermer sans envoyer ?'
        }
        message={
          discardConfirmMode === 'trash'
            ? 'Le message en cours de rédaction sera définitivement supprimé.'
            : 'Vous avez un message en cours de rédaction. Voulez-vous abandonner ce brouillon et fermer la fenêtre ?'
        }
        confirmLabel={
          discardConfirmMode === 'trash'
            ? 'Abandonner le brouillon'
            : 'Abandonner et fermer'
        }
        cancelLabel="Continuer la rédaction"
        type="danger"
        onConfirm={handleConfirmDiscard}
        onCancel={() => setDiscardConfirmMode('none')}
      />
    </>
  );
};
