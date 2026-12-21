import { inject, Injectable } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { type RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { AppConfigStore } from '@cybertecpty/angular-config-utils';

/**
 * Sets the document title to the route's title followed by the app name, as `Games | Gamer's Source`.
 * A navigation whose routes set no title gets the app name alone.
 */
@Injectable()
export class AppNameTitleStrategy extends TitleStrategy {
  private readonly appConfigStore = inject(AppConfigStore);
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const routeTitle = this.buildTitle(snapshot);
    const appName = this.appConfigStore.appName();

    this.title.setTitle(routeTitle ? `${routeTitle} | ${appName}` : (appName ?? ''));
  }
}
