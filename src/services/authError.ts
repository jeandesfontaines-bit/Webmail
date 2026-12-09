/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type AuthErrorKind =
  | 'cancelled'
  | 'popup_blocked'
  | 'storage_partitioned'
  | 'unauthorized_domain'
  | 'network'
  | 'unknown';

export interface ClassifiedAuthError {
  kind: AuthErrorKind;
  code: string;
  message: string;
  isUserCancellation: boolean;
  suggestNewTab: boolean;
}

export function classifyGoogleAuthError(
  error: unknown,
  isEmbeddedIframe: boolean = false
): ClassifiedAuthError {
  const errObj = (error && typeof error === 'object' ? error : {}) as {
    code?: string;
    message?: string;
  };
  const code = typeof errObj.code === 'string' ? errObj.code : '';
  const rawMessage = typeof errObj.message === 'string' ? errObj.message : '';

  if (
    code === 'auth/popup-closed-by-user' ||
    code === 'auth/cancelled-popup-request'
  ) {
    return {
      kind: 'cancelled',
      code,
      isUserCancellation: true,
      suggestNewTab: isEmbeddedIframe,
      message: isEmbeddedIframe
        ? "La fenêtre de connexion Google a été fermée avant la fin. Si l'aperçu intégré bloque la connexion, ouvrez Sift Mail dans un nouvel onglet."
        : 'Connexion Google annulée.',
    };
  }

  if (
    code === 'auth/missing-initial-state' ||
    rawMessage.includes('missing initial state') ||
    rawMessage.includes('sessionStorage')
  ) {
    return {
      kind: 'storage_partitioned',
      code: code || 'auth/missing-initial-state',
      isUserCancellation: false,
      suggestNewTab: true,
      message:
        'Le navigateur bloque le stockage de session dans cet aperçu intégré. Ouvrez Sift Mail dans un nouvel onglet pour connecter Gmail.',
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      kind: 'popup_blocked',
      code,
      isUserCancellation: false,
      suggestNewTab: isEmbeddedIframe,
      message:
        'La fenêtre de connexion a été bloquée par votre navigateur. Autorisez les pop-ups pour ce site ou ouvrez Sift Mail dans un nouvel onglet.',
    };
  }

  if (code === 'auth/unauthorized-domain') {
    return {
      kind: 'unauthorized_domain',
      code,
      isUserCancellation: false,
      suggestNewTab: false,
      message:
        "Ce domaine n'est pas autorisé pour la connexion Google. Utilisez l'URL principale de l'application.",
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      kind: 'network',
      code,
      isUserCancellation: false,
      suggestNewTab: false,
      message:
        'Impossible de contacter Google. Vérifiez votre connexion internet et réessayez.',
    };
  }

  return {
    kind: 'unknown',
    code: code || 'auth/unknown',
    isUserCancellation: false,
    suggestNewTab: isEmbeddedIframe,
    message:
      'Impossible de finaliser la connexion Google. Veuillez réessayer.',
  };
}
