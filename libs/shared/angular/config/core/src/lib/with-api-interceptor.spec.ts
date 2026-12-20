import {
  HttpClient,
  HttpContext,
  provideHttpClient,
  withInterceptors,
  type HttpInterceptorFn
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  APP_CONFIG,
  type ApiConfigState,
  type AppConfigState
} from '@cybertecpty/angular-config-utils';
import { API_REQUEST } from '@cybertecpty/angular-data-access';
import { provideMockLogger } from '@cybertecpty/angular-logging-testing';
import { Logger } from '@cybertecpty/logging-utils';
import type { ApiError } from '@cybertecpty/types';
import { throwError } from 'rxjs';
import { withApiInterceptor } from './with-api-interceptor';

const createAppConfig = (api: ApiConfigState): AppConfigState => ({
  api,
  appCode: null,
  appName: null,
  release: null
});

const PROBLEM_JSON = 'application/problem+json';

describe('withApiInterceptor', () => {
  let httpTesting: HttpTestingController;

  afterEach(() => {
    httpTesting.verify();
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  const setUp = (
    api: ApiConfigState = { baseUrl: null, pathPrefix: null },
    ...innerInterceptors: HttpInterceptorFn[]
  ) => {
    TestBed.configureTestingModule({
      providers: [
        { provide: APP_CONFIG, useValue: createAppConfig(api) },
        provideMockLogger(),
        provideHttpClient(withApiInterceptor(), withInterceptors(innerInterceptors)),
        provideHttpClientTesting()
      ]
    });
    httpTesting = TestBed.inject(HttpTestingController);

    return TestBed.inject(HttpClient);
  };

  const getApi = (http: HttpClient, path = '/users/1') => {
    let caught: unknown;

    http.get(path, { context: new HttpContext().set(API_REQUEST, true) }).subscribe({
      error: (error: unknown) => (caught = error)
    });

    return () => caught;
  };

  describe('URL building', () => {
    it.each([
      ['no base URL or prefix', { baseUrl: null, pathPrefix: null }, '/users'],
      [
        'a base URL',
        { baseUrl: 'https://api.example.com', pathPrefix: null },
        'https://api.example.com/users'
      ],
      ['a path prefix', { baseUrl: null, pathPrefix: '/api' }, '/api/users'],
      [
        'a base URL and a path prefix',
        { baseUrl: 'https://api.example.com', pathPrefix: '/api' },
        'https://api.example.com/api/users'
      ]
    ])('prefixes an API request with %s', (_name, api, expectedUrl) => {
      const http = setUp(api);

      getApi(http, '/users');

      expect(httpTesting.expectOne(expectedUrl).request.method).toBe('GET');
    });

    it('adds the leading slash that the path lacks', () => {
      const http = setUp({ baseUrl: 'https://api.example.com', pathPrefix: '/api' });

      getApi(http, 'users');

      expect(httpTesting.expectOne('https://api.example.com/api/users').request.method).toBe('GET');
    });

    it('leaves a request that is not marked as an API request unchanged', () => {
      const http = setUp({ baseUrl: 'https://api.example.com', pathPrefix: '/api' });

      http.get('/assets/data.json').subscribe();

      expect(httpTesting.expectOne('/assets/data.json').request.method).toBe('GET');
    });

    it('leaves the error of a request that is not marked as an API request unchanged', () => {
      const http = setUp();
      let caught: unknown;

      http.get('/assets/data.json').subscribe({ error: (error: unknown) => (caught = error) });
      httpTesting.expectOne('/assets/data.json').flush(null, { status: 404, statusText: 'x' });

      expect(caught).toMatchObject({ name: 'HttpErrorResponse' });
    });
  });

  describe('errors', () => {
    const fail = (init: {
      body?: unknown;
      contentType?: string;
      network?: boolean;
      status?: number;
    }) => {
      const http = setUp({ baseUrl: 'https://api.example.com', pathPrefix: '/api' });
      const getCaught = getApi(http, '/collections/1');
      const request = httpTesting.expectOne('https://api.example.com/api/collections/1');

      if (init.network) {
        request.error(new ProgressEvent('error'));
      } else {
        request.flush(init.body ?? null, {
          headers: init.contentType ? { 'Content-Type': init.contentType } : {},
          status: init.status ?? 500,
          statusText: 'Error'
        });
      }

      return getCaught() as ApiError;
    };

    describe('a problem details response', () => {
      it('errors with its members as an ApiError', () => {
        const body = {
          detail: 'The collection does not exist.',
          instance: '/api/collections/1',
          status: 404,
          title: 'Not Found',
          traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
          type: 'https://tools.ietf.org/html/rfc9110#section-15.5.5'
        };

        expect(fail({ body, contentType: PROBLEM_JSON, status: 404 })).toEqual(body);
      });

      it('passes a validation errors map through', () => {
        const errors = { email: ['Required.'], 'items[0].name': ['Too long.', 'Invalid.'] };

        const result = fail({
          body: { errors, status: 400, title: 'Bad Request', type: 'about:blank' },
          contentType: PROBLEM_JSON,
          status: 400
        });

        expect(result.errors).toEqual(errors);
      });

      it('parses a body that arrived as a string', () => {
        const result = fail({
          body: JSON.stringify({ status: 500, title: 'Boom', traceId: 'abc', type: 'about:blank' }),
          contentType: `${PROBLEM_JSON}; charset=utf-8`,
          status: 500
        });

        expect(result).toEqual({ status: 500, title: 'Boom', traceId: 'abc', type: 'about:blank' });
      });

      it('drops an errors member that is not a map of string lists', () => {
        const result = fail({
          body: { errors: { email: 'Required.' }, status: 400, title: 'Bad Request', type: 't' },
          contentType: PROBLEM_JSON,
          status: 400
        });

        expect(result).toEqual({ status: 400, title: 'Bad Request', type: 't' });
      });

      it('drops optional members of the wrong type', () => {
        const result = fail({
          body: {
            detail: 1,
            instance: 2,
            status: 400,
            title: 'Bad Request',
            traceId: 3,
            type: 't'
          },
          contentType: PROBLEM_JSON,
          status: 400
        });

        expect(result).toEqual({ status: 400, title: 'Bad Request', type: 't' });
      });
    });

    describe('a response that is not problem details', () => {
      it.each([
        ['an HTML page', '<html>Bad Gateway</html>', 'text/html'],
        ['a JSON body with another content type', { status: 502 }, 'application/json'],
        ['no body', null, undefined]
      ])('errors with a fallback for %s', (_name, body, contentType) => {
        const result = fail({ body, contentType, status: 502 });

        expect(result).toEqual({
          instance: '/api/collections/1',
          status: 502,
          title: 'Bad Gateway',
          type: 'https://tools.ietf.org/html/rfc9110#section-15.6.3'
        });
      });

      it.each([
        ['problem details with no title', { status: 404, type: 't' }],
        ['problem details with no status', { title: 'Not Found', type: 't' }],
        ['problem details with no type', { status: 404, title: 'Not Found' }],
        ['a JSON array', [1, 2]],
        ['a string that is not JSON', 'not json']
      ])('errors with a fallback for %s', (_name, body) => {
        const result = fail({ body, contentType: PROBLEM_JSON, status: 404 });

        expect(result).toMatchObject({ status: 404, title: 'Not Found' });
        expect(result.traceId).toBeUndefined();
      });

      it('uses about:blank for a status the backend has no type for', () => {
        const result = fail({ status: 418 });

        expect(result).toMatchObject({ status: 418, title: 'Unknown Error', type: 'about:blank' });
      });
    });

    it('errors with a status 0 ApiError and no trace id when the request got no response', () => {
      const result = fail({ network: true });

      expect(result).toEqual({
        instance: '/api/collections/1',
        status: 0,
        title: 'Network Error',
        type: 'urn:problem:network-error'
      });
    });

    it('errors with an invalid response ApiError when a success status has an unreadable body', () => {
      const http = setUp({ baseUrl: null, pathPrefix: '/api' });
      const getCaught = getApi(http, '/collections/1');

      httpTesting
        .expectOne('/api/collections/1')
        .error(new ProgressEvent('error'), { status: 200, statusText: 'OK' });

      expect(getCaught()).toEqual({
        instance: '/api/collections/1',
        status: 200,
        title: 'Invalid Response',
        type: 'urn:problem:invalid-response'
      });
    });

    it('rethrows an error that is not an HttpErrorResponse as it is', () => {
      const failure = new Error('boom');
      const http = setUp({ baseUrl: null, pathPrefix: null }, () => throwError(() => failure));
      const getCaught = getApi(http);

      expect(getCaught()).toBe(failure);
    });
  });

  describe('logging', () => {
    it('logs a server failure as an error with its trace id', () => {
      const error = vi.spyOn(Logger.prototype, 'error');
      const warn = vi.spyOn(Logger.prototype, 'warn');
      const http = setUp();

      getApi(http);
      httpTesting
        .expectOne('/users/1')
        .flush(
          { status: 500, title: 'Boom', traceId: 'abc', type: 'about:blank' },
          { headers: { 'Content-Type': PROBLEM_JSON }, status: 500, statusText: 'x' }
        );

      expect(error).toHaveBeenCalledWith(
        'API request failed',
        expect.objectContaining({ status: 500, traceId: 'abc' })
      );
      expect(warn).not.toHaveBeenCalled();
    });

    it('logs an unreadable success response as an error', () => {
      const error = vi.spyOn(Logger.prototype, 'error');
      const warn = vi.spyOn(Logger.prototype, 'warn');
      const http = setUp();

      getApi(http);
      httpTesting
        .expectOne('/users/1')
        .error(new ProgressEvent('error'), { status: 200, statusText: 'OK' });

      expect(error).toHaveBeenCalledWith(
        'API request failed',
        expect.objectContaining({ status: 200 })
      );
      expect(warn).not.toHaveBeenCalled();
    });

    it('logs a client failure as a warning', () => {
      const error = vi.spyOn(Logger.prototype, 'error');
      const warn = vi.spyOn(Logger.prototype, 'warn');
      const http = setUp();

      getApi(http);
      httpTesting.expectOne('/users/1').flush(null, { status: 404, statusText: 'Not Found' });

      expect(warn).toHaveBeenCalledWith(
        'API request failed',
        expect.objectContaining({ status: 404 })
      );
      expect(error).not.toHaveBeenCalled();
    });
  });
});
