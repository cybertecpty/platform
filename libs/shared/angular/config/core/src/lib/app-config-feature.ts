import type { AngularProviderFeature } from '@cybertecpty/angular-utils';

export type AppConfigFeature<T extends AppConfigFeatureKind = AppConfigFeatureKind> =
  AngularProviderFeature<T>;

/**
 * Discriminates the app config features that `provideAppConfig` accepts.
 */
export enum AppConfigFeatureKind {
  AppNameTitles = 'AppNameTitles',
  ReleaseManifest = 'ReleaseManifest'
}
