import { DestroyRef, inject, provideEnvironmentInitializer } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Logger } from '@cybertecpty/logging-utils';
import { Events } from '@ngrx/signals/events';
import { type LoggerFeature, LoggerFeatureKind } from './logger-feature';

export type StoreEventsLoggingFeature = LoggerFeature<LoggerFeatureKind.StoreEventsLogging>;

export function withStoreEventsLogging(): StoreEventsLoggingFeature {
  return {
    kind: LoggerFeatureKind.StoreEventsLogging,
    providers: [
      provideEnvironmentInitializer(() => {
        subscribeToStoreEvents(inject(Logger), inject(Events), inject(DestroyRef));
      })
    ]
  };
}

function subscribeToStoreEvents(logger: Logger, events: Events, destroyRef: DestroyRef): void {
  const eventsLogger = logger.extendScope('store-events');

  events
    .on()
    .pipe(takeUntilDestroyed(destroyRef))
    .subscribe(event => {
      eventsLogger.info(`${event.type}`, event.payload);
    });
}
