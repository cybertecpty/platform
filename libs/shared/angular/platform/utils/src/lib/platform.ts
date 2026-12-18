import { isPlatformBrowser, isPlatformServer } from '@angular/common';
import { computed, inject, InjectionToken, PLATFORM_ID, Service, signal } from '@angular/core';

/**
 * Injection token that can be used to provide the user-agent string
 * of the current platform when running on the server using SSR.
 * Defaults to an empty string.
 */
export const PLATFORM_USER_AGENT = new InjectionToken<string>('PLATFORM_USER_AGENT', {
  providedIn: 'root',
  factory: () => ''
});

/**
 * Service that provides information about the current platform (browser or server)
 * that app runs on and details about the user agent.  On the browser platform, the
 * user agent is taken from the `navigator.userAgent` property. On the server platform,
 * the user agent should be provided using the `PLATFORM_USER_AGENT` injection token.
 * See comments for the providePlatformUserAgent function for instructions
 * on how to set this up for server-side rendering (SSR) applications. Without
 * that provider the server user agent is empty, so every detection flag is false.
 *
 * Flags are computed from the request header on the server and from the browser
 * on the client, so they can differ between the two (for example an iPad in
 * desktop mode). Use them in the browser, or behind `isBrowser()`, rather than
 * to shape server-rendered markup, to avoid hydration mismatches.
 *
 * Example usage:
 *
 * ```typescript
 * import { Component } from '@angular/core';
 * import { Platform } from '@cybertecpty/angular-platform-utils';
 *
 * @Component({ ... })
 * export class MyComponent {
 *   readonly #platform = inject(Platform);
 * }
 * ```
 */
@Service()
export class Platform {
  readonly #platformId = inject(PLATFORM_ID);
  readonly #serverUserAgent = inject(PLATFORM_USER_AGENT);

  readonly isBrowser = signal(isPlatformBrowser(this.#platformId)).asReadonly();
  readonly isServer = signal(isPlatformServer(this.#platformId)).asReadonly();

  readonly #userAgent = signal(
    this.isServer()
      ? this.#serverUserAgent.toLowerCase()
      : typeof navigator !== 'undefined'
        ? navigator.userAgent.toLowerCase()
        : ''
  );

  /**
   * The user-agent string for the current platform, in lower case.
   */
  readonly userAgent = this.#userAgent.asReadonly();

  /**
   * Whether the current user agent is Android.
   */
  readonly isAndroid = computed(() => {
    const ua = this.userAgent();

    return /android/.test(ua);
  });

  /**
   * Whether the current user agent is Chrome.
   * This includes other Chromium-based browsers (e.g. Opera, Samsung Internet),
   * but excludes Microsoft Edge.
   */
  readonly isChrome = computed(() => {
    const ua = this.userAgent();

    return /chrome|chromium|crios/.test(ua) && !/edg/.test(ua);
  });

  /**
   * Whether the current user agent is running on a
   * desktop device, i.e. not mobile.
   */
  readonly isDesktop = computed(() => !this.isMobile());

  /**
   * Whether the current user agent is Microsoft Edge.
   */
  readonly isEdge = computed(() => {
    const ua = this.userAgent();

    return /edg/.test(ua);
  });

  /**
   * Whether the current user agent is Firefox.
   */
  readonly isFirefox = computed(() => {
    const ua = this.userAgent();

    return /firefox|fxios/.test(ua);
  });

  /**
   * Whether the current user agent is iOS.
   * On the server, iPadOS in desktop mode (a Macintosh UA) is not detected,
   * because that needs the browser-only `navigator.maxTouchPoints`.
   */
  readonly isIOS = computed(() => {
    const ua = this.userAgent();

    // Classic iOS tokens
    const traditionalIOS = /(iphone|ipad|ipod)/.test(ua);

    // iPadOS 13+ reports a Macintosh UA; only the touch-point count tells it apart.
    // That is unknowable during SSR, so an iPad is reported as non-iOS on the server.
    const maxTouchPoints = this.isBrowser() ? (navigator.maxTouchPoints ?? 0) : 0;

    const ipadOSQuirk = /macintosh/.test(ua) && /applewebkit/.test(ua) && maxTouchPoints > 1;

    return traditionalIOS || ipadOSQuirk;
  });

  /**
   * Whether the current user agent is running on a mobile device.
   * This is true for Android and iOS devices.
   */
  readonly isMobile = computed(() => this.isAndroid() || this.isIOS());

  /**
   * Whether the current user agent is Safari.
   * Note that this excludes Chrome, Edge, Opera, Firefox on iOS and Android browsers.
   */
  readonly isSafari = computed(() => {
    const ua = this.userAgent();
    // Exclude Chrome variants, Firefox on iOS, Edge, Opera and Android
    return /safari/.test(ua) && !/(chrome|chromium|crios|fxios|edg|android|opr|opios)/.test(ua);
  });

  /**
   * A label for the current platform, one of:
   * - 'server' for server-side rendering (SSR) platforms
   * - 'ios' for iOS devices
   * - 'android' for Android devices
   * - 'browser' for all other browser platforms
   */
  readonly platformLabel = computed(() => {
    if (this.isServer()) return 'server' as const;
    if (this.isIOS()) return 'ios' as const;
    if (this.isAndroid()) return 'android' as const;
    return 'browser' as const;
  });

  /**
   * Sets the user-agent string. This is useful for testing purposes.
   * @param ua The user-agent string to set.
   */
  setUserAgent(ua: string) {
    this.#userAgent.set(ua.toLowerCase());
  }
}
