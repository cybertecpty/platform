import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { NavigationExtras, Router, UrlTree } from '@angular/router';
import { provideMockLogger } from '@cybertecpty/angular-logging-testing';
import { Logger } from '@cybertecpty/logging-utils';
import { Url } from './url';

describe('Url', () => {
  let documentMock: Pick<Document, 'location'>;
  let routerMock: Pick<Router, 'createUrlTree' | 'serializeUrl'>;

  const urlTree = {} as UrlTree;

  const setup = (location?: Partial<Location>): Url => {
    documentMock = {
      location: {
        origin: 'https://app.example.test:4200',
        ...location
      } as Location
    };
    routerMock = {
      createUrlTree: vitest.fn(() => urlTree),
      serializeUrl: vitest.fn(() => '/teams/alpha?debug=true')
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        Url,
        provideMockLogger(),
        {
          provide: DOCUMENT,
          useValue: documentMock
        },
        {
          provide: Router,
          useValue: routerMock
        }
      ]
    });

    return TestBed.inject(Url);
  };

  it('creates service instance', () => {
    const service = setup();

    expect(service).toBeTruthy();
  });

  afterEach(() => {
    vitest.restoreAllMocks();
  });

  describe('buildUrl', () => {
    it('returns an absolute URL for a route string', () => {
      const service = setup();

      expect(service.buildUrl('/test/123')).toEqual(
        new URL('https://app.example.test:4200/test/123')
      );
    });

    it('returns an absolute URL for a route string without a leading slash', () => {
      const service = setup();

      expect(service.buildUrl('test/123')).toEqual(
        new URL('https://app.example.test:4200/test/123')
      );
    });

    it('returns an absolute URL for router link params and navigation extras', () => {
      const service = setup();

      const extras: NavigationExtras = {
        queryParams: {
          debug: true
        }
      };

      expect(service.buildUrl(['teams', 'alpha'], extras)).toEqual(
        new URL('https://app.example.test:4200/teams/alpha?debug=true')
      );
      expect(routerMock.createUrlTree).toHaveBeenCalledWith(['teams', 'alpha'], extras);
      expect(routerMock.serializeUrl).toHaveBeenCalledWith(urlTree);
    });

    it.each(['//evil.example.test/phish', 'https://evil.example.test/phish'])(
      'throws when the route string %s resolves to another origin',
      route => {
        const service = setup();

        expect(() => service.buildUrl(route)).toThrow('does not resolve to the current origin');
      }
    );

    it('omits the port segment when the current location has no port', () => {
      const service = setup({ origin: 'https://app.example.test' });

      expect(service.buildUrl('/test/123')).toEqual(new URL('https://app.example.test/test/123'));
    });
  });

  describe('isFullUrl', () => {
    it('returns true when a string URL starts with the current origin', () => {
      const service = setup();

      const testUrl = 'https://app.example.test:4200/test/123';

      expect(service.isFullUrl(testUrl)).toBe(true);
    });

    it('returns true when a URL object starts with the current origin', () => {
      const service = setup();

      expect(service.isFullUrl(new URL('https://app.example.test:4200/test/123'))).toBe(true);
    });

    it('returns false if the string URL is missing the current origin', () => {
      const service = setup();

      expect(service.isFullUrl('/test/123')).toBe(false);
    });

    it('returns false if the URL object uses a different origin', () => {
      const service = setup();

      expect(service.isFullUrl(new URL('https://other.example.test:4200/test/123'))).toBe(false);
    });

    it('returns false if the string URL only starts with the current origin text', () => {
      const service = setup();

      const testUrl = 'https://app.example.test:4200@other.example.test/test/123';

      expect(service.isFullUrl(testUrl)).toBe(false);
    });
  });

  describe('toNavigationRoute', () => {
    it('converts a same-origin URL string to a navigation route', () => {
      const service = setup();

      expect(
        service.toNavigationRoute('https://app.example.test:4200/teams/alpha?debug=true#members')
      ).toEqual({
        linkParams: ['/', 'teams', 'alpha'],
        fragment: 'members',
        queryParams: { debug: 'true' }
      });
    });

    it('accepts a URL object and leaves the fragment undefined when there is none', () => {
      const service = setup();

      expect(
        service.toNavigationRoute(new URL('https://app.example.test:4200/teams/alpha'))
      ).toEqual({ linkParams: ['/', 'teams', 'alpha'], fragment: undefined, queryParams: {} });
    });

    it('decodes path segments so the router does not encode them twice', () => {
      const service = setup();

      expect(
        service.toNavigationRoute('https://app.example.test:4200/teams/my%20team/a%2Fb')?.linkParams
      ).toEqual(['/', 'teams', 'my team', 'a/b']);
    });

    it('keeps a malformed percent escape as written', () => {
      const service = setup();

      expect(
        service.toNavigationRoute('https://app.example.test:4200/teams/100%')?.linkParams
      ).toEqual(['/', 'teams', '100%']);
    });

    it('returns only the root link param for the root path', () => {
      const service = setup();

      expect(service.toNavigationRoute('https://app.example.test:4200/')?.linkParams).toEqual([
        '/'
      ]);
    });

    it.each(['https://other.example.test:4200/login', '/teams/alpha', 'not a url'])(
      'returns null and warns for %s',
      url => {
        const service = setup();
        const warn = vitest.spyOn(Logger.prototype, 'warn');

        expect(service.toNavigationRoute(url)).toBeNull();
        expect(warn).toHaveBeenCalledTimes(1);
      }
    );
  });
});
