import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { type RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { AppConfigStore } from '@cybertecpty/angular-config-utils';
import { type AppConfigFeature, AppConfigFeatureKind } from './app-config-feature';

export type AppNameTitlesFeature = AppConfigFeature<AppConfigFeatureKind.AppNameTitles>;

/**
 * Sets the document title to the route's title followed by the app name, as `Games | Gamer's Source`.
 * A navigation whose routes set no title gets the app name alone.
 */
@Injectable()
class AppNameTitleStrategy extends TitleStrategy {
  private readonly appConfigStore = inject(AppConfigStore);
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const routeTitle = this.buildTitle(snapshot);
    const appName = this.appConfigStore.appName();

    this.title.setTitle(routeTitle ? `${routeTitle} | ${appName}` : (appName ?? ''));
  }
}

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
