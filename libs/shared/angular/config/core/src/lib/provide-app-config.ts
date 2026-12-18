import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';
import {
  APP_CONFIG,
  type ApiConfigState,
  type AppConfigState
} from '@cybertecpty/angular-config-utils';
import { mapFeaturesToProviders } from '@cybertecpty/angular-utils';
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
    const { baseUrl, pathPrefix } = config;

    if (baseUrl) {
      if (!isValidHttpUrl(baseUrl)) {
        // Throwing here because this is a critical misconfiguration that will render
        // the app non-functional.
        throw new Error(
          `API base URL "${baseUrl}" is invalid. It must be a valid URL with HTTP or HTTPS scheme.`
        );
      }

      api = { ...api, baseUrl: baseUrl.replace(/\/+$/, '') };
    }

    if (pathPrefix) {
      // Ensure pathPrefix starts with a leading slash but does not end with a trailing slash.
      // A prefix that is only slashes is no prefix.
      const segments = pathPrefix.replace(/^\/+|\/+$/g, '');

      if (segments) {
        api = { ...api, pathPrefix: `/${segments}` };
      }
    }
  }

  return api;
}

/**
 * Normalizes the application code by ensuring it is uppercase and trimmed.
 * If no code is provided, generates one from the letters and digits of the app name.
 *
 * @throws When the result is not two or three letters or digits, because the code prefixes log
 * namespaces and other identifiers
 */
function normalizeAppCode(code: string | undefined, appName: string): string {
  const normalized = (code?.trim() || appName.replace(/[^a-z0-9]/gi, '').slice(0, 3)).toUpperCase();

  if (!/^[A-Z0-9]{2,3}$/.test(normalized)) {
    throw new Error(
      `App code "${normalized}" is invalid. It must be two or three letters or digits; set appCode explicitly.`
    );
  }

  return normalized;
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
