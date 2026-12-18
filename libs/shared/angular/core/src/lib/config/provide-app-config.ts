import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';
import {
  APP_CONFIG,
  mapFeaturesToProviders,
  type ApiConfigState,
  type AppConfigState
} from '@cybertecpty/angular-utils';
import type { NonNullableProps } from '@cybertecpty/types';
import { isValidHttpUrl } from '@cybertecpty/utils';
import type { SetOptional } from 'type-fest';
import type { AppConfigFeature } from './app-config-feature';

export type PartialAppConfig = SetOptional<
  NonNullableProps<AppConfigState>,
  'api' | 'appCode' | 'release'
>;

export function provideAppConfig(
  partialConfig: PartialAppConfig,
  ...features: AppConfigFeature[]
): EnvironmentProviders {
  // Normalize and validate now, so a misconfiguration fails where the app config is provided
  // instead of when the config is first injected.
  const config = normalizeAppConfig(partialConfig);

  return makeEnvironmentProviders([
    ...mapFeaturesToProviders(...features),
    { provide: APP_CONFIG, useValue: config }
  ]);
}

/**
 * Normalizes the API configuration by ensuring the base URL and path prefix
 * are correctly formatted.
 */
function normalizeApiConfig(config: ApiConfigState | undefined): ApiConfigState {
  let api: ApiConfigState = { baseUrl: null, pathPrefix: null };

  if (config) {
    let { baseUrl, pathPrefix } = config;

    if (baseUrl) {
      if (!isValidHttpUrl(baseUrl)) {
        // Throwing here because this is a critical misconfiguration that will render
        // the app non-functional.
        throw new Error(
          `API base URL "${baseUrl}" is invalid. It must be a valid URL with HTTP or HTTPS scheme.`
        );
      }

      // Remove trailing slash if present
      if (baseUrl.endsWith('/')) {
        baseUrl = baseUrl.slice(0, -1);
      }

      api = { ...api, baseUrl };
    }

    if (pathPrefix) {
      // Ensure pathPrefix starts with a leading slash but does not end with a trailing slash
      if (!pathPrefix.startsWith('/')) {
        pathPrefix = `/${pathPrefix}`;
      }
      if (pathPrefix.endsWith('/')) {
        pathPrefix = pathPrefix.slice(0, -1);
      }

      api = { ...api, pathPrefix };
    }
  }

  return api;
}

/**
 * Normalizes the application code by ensuring it is uppercase and trimmed.
 * If no code is provided, generates one from the project name.
 */
function normalizeAppCode(code: string | undefined, projectName: string): string {
  return (code || projectName.slice(0, 3)).trim().toUpperCase();
}

/**
 * Normalizes and validates the app config, then freezes it. The release is copied before it is
 * frozen, so the caller's object stays mutable.
 */
function normalizeAppConfig(partialConfig: PartialAppConfig): AppConfigState {
  const { release } = partialConfig;

  return Object.freeze({
    ...partialConfig,
    api: Object.freeze(normalizeApiConfig(partialConfig.api)),
    appCode: normalizeAppCode(partialConfig.appCode, partialConfig.appName),
    release: release ? Object.freeze({ ...release }) : null
  });
}
