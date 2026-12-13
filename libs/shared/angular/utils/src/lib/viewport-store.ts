import { ViewportRuler } from '@angular/cdk/scrolling';
import type { Provider } from '@angular/core';
import { computed, inject, InjectionToken } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { Dimensions, MediaBreakpoint, MediaBreakpoints } from '@cybertecpty/types';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withProps,
  withState
} from '@ngrx/signals';

/** Default Tailwind CSS breakpoints. Override with `provideMediaBreakpoints`. */
export const DEFAULT_BREAKPOINTS: MediaBreakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536
};

export const MEDIA_BREAKPOINTS = new InjectionToken<MediaBreakpoints>('MEDIA_BREAKPOINTS', {
  factory: () => DEFAULT_BREAKPOINTS
});

/** Allows apps to override the breakpoint map. */
export function provideMediaBreakpoints(breakpoints: MediaBreakpoints): Provider {
  return { provide: MEDIA_BREAKPOINTS, useValue: breakpoints };
}

/** Order used to resolve the highest matched breakpoint. */
export const BREAKPOINTS_ORDER: ReadonlyArray<MediaBreakpoint> = ['sm', 'md', 'lg', 'xl', '2xl'];

/** The highest matched breakpoint, or 'base' below `sm`. */
export type ActiveBreakpoint = MediaBreakpoint | 'base';

/** Store state: current viewport dimensions in pixels. */
export type ViewportState = Dimensions;

export const initialViewportState: ViewportState = { height: 0, width: 0 };

/**
 * Reactive viewport size plus derived aspect ratio, orientation and breakpoint matches.
 * Size comes from the CDK `ViewportRuler`, which is SSR-safe (reports 0x0 on the server).
 */
export const ViewportStore = signalStore(
  { providedIn: 'root' },
  withState(initialViewportState),
  withProps(() => ({
    breakpoints: inject(MEDIA_BREAKPOINTS),
    _ruler: inject(ViewportRuler)
  })),
  withComputed(({ breakpoints, height, width }) => {
    const matches = computed(() => ({
      sm: width() >= breakpoints.sm,
      md: width() >= breakpoints.md,
      lg: width() >= breakpoints.lg,
      xl: width() >= breakpoints.xl,
      '2xl': width() >= breakpoints['2xl']
    }));

    const activeBreakpoint = computed<ActiveBreakpoint>(
      () => [...BREAKPOINTS_ORDER].reverse().find(key => matches()[key]) ?? 'base'
    );

    return {
      activeBreakpoint,
      // Avoid divide-by-zero via Math.max(1, height())
      aspectRatio: computed(() => width() / Math.max(1, height())),
      isBase: computed(() => activeBreakpoint() === 'base'),
      isLg: computed(() => matches().lg),
      isMd: computed(() => matches().md),
      isSm: computed(() => matches().sm),
      isXl: computed(() => matches().xl),
      is2xl: computed(() => matches()['2xl']),
      matches,
      orientation: computed<'landscape' | 'portrait'>(() =>
        width() >= height() ? 'landscape' : 'portrait'
      ),
      ready: computed(() => width() > 0 && height() > 0),
      size: computed<Dimensions>(() => ({ width: width(), height: height() }))
    };
  }),
  withHooks(store => ({
    onInit() {
      const read = () => patchState(store, store._ruler.getViewportSize());
      read();
      store._ruler.change().pipe(takeUntilDestroyed()).subscribe(read);
    }
  }))
);
