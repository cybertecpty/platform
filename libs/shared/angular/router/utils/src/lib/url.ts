import { Service, inject } from '@angular/core';
import { type NavigationExtras, Router } from '@angular/router';
import { injectLogger } from '@cybertecpty/angular-logging-utils';
import { injectBaseUrl } from '@cybertecpty/angular-utils';
import { convertUrlSearchParamsToRecord } from '@cybertecpty/utils';
import { isString } from 'lodash-es';

export interface NavigationRoute {
  fragment?: string;
  linkParams: string[];
  queryParams?: Record<string, string>;
}

@Service()
export class Url {
  readonly #logger = injectLogger('Url');
  readonly #router = inject(Router);

  readonly #baseUrl = injectBaseUrl();
  readonly #origin = this.#baseUrl.origin;
  /** The directory the base URL resolves relative URLs against, e.g. `/` or `/apps/gamers/`. */
  readonly #basePath = this.#baseUrl.pathname.slice(0, this.#baseUrl.pathname.lastIndexOf('/') + 1);

  /**
   * Builds an absolute URL under the document's base href from either a route string or Angular
   * router link parameters. A leading slash means the app root, not the origin root, so
   * `/teams` under `<base href="/apps/gamers/">` gives `/apps/gamers/teams`.
   * @throws When a route string is absolute or protocol-relative and resolves to a different origin.
   */
  buildUrl(route: string): URL;
  buildUrl(linkParams: Array<string>, extras?: NavigationExtras): URL;
  buildUrl(routeOrLinkParams: string | Array<string>, extras?: NavigationExtras): URL {
    const route = isString(routeOrLinkParams)
      ? routeOrLinkParams
      : this.#router.serializeUrl(this.#router.createUrlTree(routeOrLinkParams, extras));
    // A single leading slash is app-relative; `//host` and absolute URLs stay as written so the
    // origin check below still rejects them.
    const appRelativeRoute = /^\/(?!\/)/.test(route) ? route.slice(1) : route;
    const url = new URL(appRelativeRoute, this.#baseUrl);

    if (url.origin !== this.#origin) {
      throw new Error(`Route "${route}" does not resolve to the current origin`);
    }

    return url;
  }

  /**
   * Returns true when the provided URL is absolute, matches the current document origin and lies
   * under the document's base path.
   */
  isFullUrl(url: string | URL): boolean {
    const normalizedUrl = isString(url) ? this.#parseUrl(url) : url;

    return !!normalizedUrl && this.#isWithinBase(normalizedUrl);
  }

  /**
   * Converts an absolute URL under the document's base href to a navigation route object that can
   * be used with Angular router navigation methods. The link parameters are relative to the base
   * path, so a URL from `buildUrl` round-trips.
   * Returns null if the provided URL cannot be parsed, or is on another origin or outside the base path.
   */
  toNavigationRoute(url: URL | string): NavigationRoute | null {
    const normalizedUrl = isString(url) ? this.#parseUrl(url) : url;

    if (!normalizedUrl || !this.#isWithinBase(normalizedUrl)) {
      this.#logger.warn(
        'Unable to convert URL to a navigation route: not an absolute URL under the base href'
      );
      return null;
    }

    const { pathname, searchParams, hash } = normalizedUrl;

    const appPath = pathname.slice(this.#basePath.length - 1);

    return {
      linkParams: ['/', ...appPath.split('/').filter(Boolean).map(this.#decodeSegment)],
      fragment: hash ? hash.substring(1) : undefined,
      queryParams: convertUrlSearchParamsToRecord(searchParams)
    };
  }

  /**
   * True when the URL is on the document origin and its path is the base path or below it.
   */
  #isWithinBase(url: URL): boolean {
    return (
      url.origin === this.#origin &&
      (url.pathname.startsWith(this.#basePath) || `${url.pathname}/` === this.#basePath)
    );
  }

  /**
   * Decodes one percent-encoded path segment, because the router encodes link params itself.
   * A malformed escape is kept as written.
   */
  #decodeSegment(segment: string): string {
    try {
      return decodeURIComponent(segment);
    } catch {
      return segment;
    }
  }

  /**
   * Parses absolute URL strings while treating relative or malformed strings as non-matches.
   */
  #parseUrl(url: string): URL | null {
    try {
      return new URL(url);
    } catch {
      // Relative or malformed strings are not full URLs for same-origin checks.
      return null;
    }
  }
}
