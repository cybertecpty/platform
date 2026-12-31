import { provideHttpClient } from '@angular/common/http';
import type { ApplicationConfig } from '@angular/core';
import { isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import {
  provideAppConfig,
  withApiInterceptor,
  withAppNameTitles,
  withReleaseManifest,
  type PartialAppConfig
} from '@cybertecpty/angular-config-core';
import {
  provideLogger,
  withRouterEventsLogging,
  withStoreEventsLogging
} from '@cybertecpty/angular-logging-core';
import {
  provideMaterial,
  withMatCardOpts,
  withMatDialogOpts,
  withMatFormFieldOpts,
  withMatPaginatorOpts,
  withMatProgressBarOpts,
  withMatSnackBarOpts,
  withMatSvgIcons
} from '@cybertecpty/angular-material-core';
import { appIcons } from './app-icons';
import { appRoutes } from './app.routes';

const appSettings = {
  api: { baseUrl: null, pathPrefix: '/api' },
  appCode: 'GS',
  appName: "Gamer's Source"
} satisfies PartialAppConfig;

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withApiInterceptor()),
    provideRouter(appRoutes),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000'
    }),

    provideLogger(appSettings.appCode, withRouterEventsLogging(), withStoreEventsLogging()),
    provideAppConfig(appSettings, withAppNameTitles(), withReleaseManifest()),
    provideMaterial(
      withMatCardOpts({ appearance: 'outlined' }),
      withMatDialogOpts({
        autoFocus: false,
        maxWidth: '496px',
        minWidth: '304px',
        width: '100%'
      }),
      withMatFormFieldOpts({ appearance: 'outline', color: 'accent' }),
      withMatPaginatorOpts({ formFieldAppearance: 'outline' }),
      withMatProgressBarOpts({ mode: 'indeterminate' }),
      withMatSnackBarOpts({ duration: 3000 }),
      withMatSvgIcons(appIcons)
    )
  ]
};
