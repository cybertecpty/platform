import { inject, InjectionToken } from '@angular/core';
import type { ReleaseManifest } from '@cybertecpty/types';
import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';

export interface ApiConfigState {
  /**
   * URL scheme, hostname and port for the API server, or `null` if not set.
   * This should be normalized to exclude any trailing slash.
   * @example "https://api.example.com"
   */
  readonly baseUrl: string | null;
  /**
   * Prefix to be prepended to every API path, or `null` if not set.
   * This should be normalized to include a leading slash
   * but exclude any trailing slash.
   * @example "/api"
   */
  readonly pathPrefix: string | null;
}

export interface AppConfigState {
  readonly api: ApiConfigState;
  /**
   * A short two or three letter code for the application, such as "INV" for an invoice application.
   * This is used to prefix log messages and other identifiers.  `null` if not set.
   */
  readonly appCode: string | null;
  readonly appName: string | null;
  readonly release: ReleaseManifest | null;
}

export const APP_CONFIG = new InjectionToken<AppConfigState>('APP_CONFIG');

export const AppConfigStore = signalStore(
  { providedIn: 'root' },
  withState(() => inject(APP_CONFIG)),
  withMethods(store => ({
    setRelease(release: ReleaseManifest) {
      patchState(store, () => ({ release }));
    }
  }))
);
