import type { ApplicationConfig } from '@angular/core';
import { isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { provideAppConfig, withReleaseManifest } from '@cybertecpty/angular-config-core';
import {
  provideLogger,
  withRouterEventsLogging,
  withStoreEventsLogging
} from '@cybertecpty/angular-logging-core';
import { appRoutes } from './app.routes';

export const appCode = 'GS';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000'
    }),

    provideLogger(appCode, withRouterEventsLogging(), withStoreEventsLogging()),
    provideAppConfig(
      { api: { baseUrl: null, pathPrefix: '/api' }, appCode, appName: "Gamer's Source" },
      withReleaseManifest()
    )
  ]
};
