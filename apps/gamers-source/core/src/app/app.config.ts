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
    provideAppConfig(appSettings, withAppNameTitles(), withReleaseManifest())
  ]
};
