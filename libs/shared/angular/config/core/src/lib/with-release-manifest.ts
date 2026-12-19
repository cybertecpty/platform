import { isPlatformServer } from '@angular/common';
import { inject, PLATFORM_ID, provideAppInitializer } from '@angular/core';
import { AppConfigStore } from '@cybertecpty/angular-config-utils';
import { injectBaseUrl } from '@cybertecpty/angular-utils';
import { Logger } from '@cybertecpty/logging-utils';
import { ReleaseManifest } from '@cybertecpty/types';
import { type AppConfigFeature, AppConfigFeatureKind } from './app-config-feature';

export type ReleaseManifestFeature = AppConfigFeature<AppConfigFeatureKind.ReleaseManifest>;

/** How long startup waits for the manifest before it gives up and leaves the release unset. */
const RELEASE_MANIFEST_TIMEOUT_MS = 5000;

/**
 * Loads `release-manifest.json` at startup into the app config's `release`, resolved against the
 * document's base URL so an app served under a sub-path finds its own manifest. A manifest that is
 * missing, unreachable or invalid leaves `release` as `null` and logs a warning when a `Logger`
 * is provided, so a version lookup never blocks bootstrap. The server platform makes no request.
 */
export function withReleaseManifest(): ReleaseManifestFeature {
  return {
    kind: AppConfigFeatureKind.ReleaseManifest,
    providers: [
      provideAppInitializer(async () => {
        // `inject` only works before the first `await`.
        const appConfigStore = inject(AppConfigStore);
        const isServer = isPlatformServer(inject(PLATFORM_ID));

        if (isServer) {
          return;
        }

        const baseUrl = injectBaseUrl();
        const logger = inject(Logger, { optional: true })?.extendScope('release-manifest');

        try {
          const response = await fetch(new URL('release-manifest.json', baseUrl).href, {
            cache: 'no-store',
            signal: AbortSignal.timeout(RELEASE_MANIFEST_TIMEOUT_MS)
          });

          if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
          }

          appConfigStore.setRelease(ReleaseManifest.parse(await response.json()));
        } catch (error) {
          logger?.warn('Release manifest unavailable; the release stays unset', error);
        }
      })
    ]
  };
}
