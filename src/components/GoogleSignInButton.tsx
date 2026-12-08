/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { User } from 'firebase/auth';
import { LogOut, RefreshCw } from 'lucide-react';

interface GoogleSignInButtonProps {
  user: User | null;
  isLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  compact?: boolean;
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  user,
  isLoading,
  onSignIn,
  onSignOut,
  compact = false,
}) => {
  if (user) {
    return (
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <div
          className="flex items-center gap-1.5 sm:gap-2 rounded-xl border border-stone-200 bg-white px-2 sm:px-2.5 py-1 shadow-2xs"
          title={user.email || undefined}
        >
          <div className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-stone-900 text-[10px] font-semibold text-stone-100">
            {user.displayName?.[0] || user.email?.[0]?.toUpperCase() || 'U'}
            {compact && (
              <span className="sm:hidden absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full bg-emerald-500 ring-1 ring-white" />
            )}
          </div>
          <span
            className={`${
              compact ? 'hidden sm:inline' : 'inline'
            } max-w-[140px] truncate text-xs font-medium text-stone-700 sm:max-w-[200px]`}
          >
            {user.email}
          </span>
          <span
            className={`${
              compact ? 'hidden sm:inline-flex' : 'inline-flex'
            } items-center rounded-md bg-emerald-50 border border-emerald-200/80 px-1.5 py-0.2 text-[10px] font-semibold text-emerald-800`}
          >
            Live
          </span>
        </div>
        <button
          onClick={onSignOut}
          className="inline-flex h-7 sm:h-8 items-center gap-1 rounded-xl border border-stone-200 bg-white px-2 sm:px-2.5 text-xs font-medium text-stone-600 hover:bg-stone-50 hover:text-stone-900 focus:outline-hidden transition-colors shrink-0"
          title="Sign out of Gmail"
          aria-label="Sign out of Gmail"
        >
          <LogOut className="h-3.5 w-3.5 text-stone-400" />
          <span className="hidden sm:inline">Disconnect</span>
        </button>
      </div>
    );
  }

  return (
    <button
      onClick={onSignIn}
      disabled={isLoading}
      className={`inline-flex items-center justify-center rounded-xl border border-stone-300 bg-white text-xs font-medium text-stone-800 shadow-2xs hover:bg-stone-50 focus:outline-hidden focus:ring-2 focus:ring-stone-400 disabled:opacity-60 transition-all whitespace-nowrap shrink-0 ${
        compact ? 'h-7 sm:h-8 px-2.5 sm:px-3' : 'h-8 px-3'
      }`}
      aria-label="Sign in with Google"
    >
      <div className="flex items-center gap-1.5 sm:gap-2">
        {isLoading ? (
          <RefreshCw className="h-3.5 w-3.5 animate-spin text-stone-900 shrink-0" />
        ) : (
          <div className="h-4 w-4 shrink-0">
            <svg
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              style={{ display: 'block', width: '16px', height: '16px' }}
            >
              <path
                fill="#EA4335"
                d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
              ></path>
              <path
                fill="#4285F4"
                d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
              ></path>
              <path
                fill="#FBBC05"
                d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
              ></path>
              <path
                fill="#34A853"
                d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
              ></path>
              <path fill="none" d="M0 0h48v48H0z"></path>
            </svg>
          </div>
        )}
        {compact ? (
          <>
            <span className="sm:hidden">{isLoading ? '...' : 'Connexion'}</span>
            <span className="hidden sm:inline">
              {isLoading ? 'Connecting...' : 'Sign in with Google'}
            </span>
          </>
        ) : (
          <span>{isLoading ? 'Connecting...' : 'Sign in with Google'}</span>
        )}
      </div>
    </button>
  );
};
