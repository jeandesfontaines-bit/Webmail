/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  User,
  signOut,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { classifyGoogleAuthError, ClassifiedAuthError } from './authError';

// Initialize Firebase App singleton safely
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

export const GMAIL_SCOPES = [
  'https://www.googleapis.com/auth/gmail.modify',
];

const provider = new GoogleAuthProvider();
for (const scope of GMAIL_SCOPES) {
  provider.addScope(scope);
}
// Prompt account selection
provider.setCustomParameters({
  prompt: 'select_account',
});

// Flag to indicate if we are in the middle of a sign-in flow.
let isSigningIn = false;
// Cache the access token in memory only. NEVER localStorage / sessionStorage.
let cachedAccessToken: string | null = null;

export type GoogleSignInResult =
  | { ok: true; user: User; accessToken: string }
  | { ok: false; error: ClassifiedAuthError };

const isRunningInIframe = (): boolean => {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
};

export const initAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

export const googleSignIn = async (): Promise<GoogleSignInResult> => {
  if (isSigningIn) {
    return {
      ok: false,
      error: classifyGoogleAuthError(
        { code: 'auth/cancelled-popup-request' },
        isRunningInIframe()
      ),
    };
  }

  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      return {
        ok: false,
        error: {
          kind: 'unknown',
          code: 'auth/missing-access-token',
          isUserCancellation: false,
          suggestNewTab: isRunningInIframe(),
          message:
            "Impossible de récupérer le jeton d'accès Gmail. Veuillez réessayer.",
        },
      };
    }

    cachedAccessToken = credential.accessToken;
    return { ok: true, user: result.user, accessToken: cachedAccessToken };
  } catch (error: unknown) {
    const classified = classifyGoogleAuthError(error, isRunningInIframe());
    if (classified.kind === 'unknown') {
      console.warn('Google Sign-in notice:', error);
    }
    return { ok: false, error: classified };
  } finally {
    isSigningIn = false;
  }
};

export const getCachedAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const setCachedAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

export const logout = async () => {
  await signOut(auth);
  cachedAccessToken = null;
};
