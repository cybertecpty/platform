import { DOCUMENT } from '@angular/common';
import { Service, inject } from '@angular/core';
import { type NavigationExtras, Router } from '@angular/router';
import { injectLogger } from '@cybertecpty/angular-logging-utils';
import { convertUrlSearchParamsToRecord } from '@cybertecpty/utils';
import { isString } from 'lodash-es';

export interface NavigationRoute {
  fragment?: string;
  linkParams: string[];
  queryParams?: Record<string, string>;
}

@Service()
export class Url {
  readonly #document = inject(DOCUMENT);
  readonly #logger = injectLogger('Url');
  readonly #router = inject(Router);

  readonly #origin = this.#document.location.origin;

  /**
   * Builds an absolute URL on the current origin from either a route string or Angular router link parameters.
   * @throws When a route string is absolute or protocol-relative and resolves to a different origin.
   */
  buildUrl(route: string): URL;
  buildUrl(linkParams: Array<string>, extras?: NavigationExtras): URL;
  buildUrl(routeOrLinkParams: string | Array<string>, extras?: NavigationExtras): URL {
    const route = isString(routeOrLinkParams)
      ? routeOrLinkParams
      : this.#router.serializeUrl(this.#router.createUrlTree(routeOrLinkParams, extras));
    const url = new URL(route, `${this.#origin}/`);

    if (url.origin !== this.#origin) {
      throw new Error(`Route "${route}" does not resolve to the current origin`);
    }

    return url;
  }

  /**
   * Returns true when the provided URL is absolute and matches the current document origin.
   */
  isFullUrl(url: string | URL): boolean {
    const normalizedUrl = isString(url) ? this.#parseUrl(url) : url;

    return normalizedUrl?.origin === this.#origin;
  }

  /**
   * Converts a same-origin absolute URL to a navigation route object that can be used with Angular router navigation methods.
   * Returns null if the provided URL cannot be parsed or does not match the current document origin.
   */
  toNavigationRoute(url: URL | string): NavigationRoute | null {
    const normalizedUrl = isString(url) ? this.#parseUrl(url) : url;

    if (!normalizedUrl || normalizedUrl.origin !== this.#origin) {
      this.#logger.warn(
        'Unable to convert URL to a navigation route: not a same-origin absolute URL'
      );
      return null;
    }

    const { pathname, searchParams, hash } = normalizedUrl;

    return {
      linkParams: ['/', ...pathname.split('/').filter(Boolean).map(this.#decodeSegment)],
      fragment: hash ? hash.substring(1) : undefined,
      queryParams: convertUrlSearchParamsToRecord(searchParams)
    };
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
