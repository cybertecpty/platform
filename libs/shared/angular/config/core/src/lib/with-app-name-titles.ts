import { TitleStrategy } from '@angular/router';
import { type AppConfigFeature, AppConfigFeatureKind } from './app-config-feature';
import { AppNameTitleStrategy } from './app-name-title-strategy';

export type AppNameTitlesFeature = AppConfigFeature<AppConfigFeatureKind.AppNameTitles>;

/**
 * Sets the document title to the route's `title` followed by the app name from the app config, and
 * to the app name alone for a route with no title. The app must also provide the router.
 *
 * @example
 * provideAppConfig(appSettings, withAppNameTitles())
 */
export function withAppNameTitles(): AppNameTitlesFeature {
  return {
    kind: AppConfigFeatureKind.AppNameTitles,
    providers: [{ provide: TitleStrategy, useClass: AppNameTitleStrategy }]
  };
}
