import {
  HttpErrorResponse,
  withInterceptors,
  type HttpFeature,
  type HttpFeatureKind,
  type HttpInterceptorFn
} from '@angular/common/http';
import { inject } from '@angular/core';
import { AppConfigStore, type ApiConfigState } from '@cybertecpty/angular-config-utils';
import { API_REQUEST } from '@cybertecpty/angular-data-access';
import { Logger } from '@cybertecpty/logging-utils';
import type { ApiError } from '@cybertecpty/types';
import { getUrlPathname, isRecord } from '@cybertecpty/utils';
import { catchError, throwError } from 'rxjs';
import type { UnknownRecord } from 'type-fest';

/**
 * Registers `apiInterceptor` in the app's `provideHttpClient` call, so API requests get the API
 * URL prefix and normalized errors. It reads the API settings from `provideAppConfig`, which the
 * app must also provide, or the first API request fails for want of `APP_CONFIG`.
 *
 * Interceptors run in registration order and an error passes back through them in reverse, so one
 * registered after this sees the raw `HttpErrorResponse` and one registered before it sees the
 * `ApiError`. Register it before any interceptor that inspects the raw error (token refresh, retry).
 *
 * @example
 * provideHttpClient(withApiInterceptor())
 */
export function withApiInterceptor(): HttpFeature<HttpFeatureKind.Interceptors> {
  return withInterceptors([apiInterceptor]);
}

const PROBLEM_JSON = 'application/problem+json';

const RFC_9110 = 'https://tools.ietf.org/html/rfc9110';

/** `type` of an error for a request that got no HTTP response (offline, CORS, DNS, timeout). */
const NETWORK_ERROR_TYPE = 'urn:problem:network-error';

/** `type` of an error for a success status whose body `HttpClient` could not read. */
const INVALID_RESPONSE_TYPE = 'urn:problem:invalid-response';

interface StatusProblem {
  readonly title: string;
  readonly type: string;
}

/**
 * The `type` and `title` ASP.NET Core writes for a status, with the status phrase as the title
 * for every status, so a fallback error matches what the backend would have sent.
 */
const STATUS_PROBLEMS: Readonly<Record<number, StatusProblem>> = {
  400: { title: 'Bad Request', type: `${RFC_9110}#section-15.5.1` },
  401: { title: 'Unauthorized', type: `${RFC_9110}#section-15.5.2` },
  403: { title: 'Forbidden', type: `${RFC_9110}#section-15.5.4` },
  404: { title: 'Not Found', type: `${RFC_9110}#section-15.5.5` },
  405: { title: 'Method Not Allowed', type: `${RFC_9110}#section-15.5.6` },
  406: { title: 'Not Acceptable', type: `${RFC_9110}#section-15.5.7` },
  408: { title: 'Request Timeout', type: `${RFC_9110}#section-15.5.9` },
  409: { title: 'Conflict', type: `${RFC_9110}#section-15.5.10` },
  410: { title: 'Gone', type: `${RFC_9110}#section-15.5.11` },
  413: { title: 'Content Too Large', type: `${RFC_9110}#section-15.5.14` },
  415: { title: 'Unsupported Media Type', type: `${RFC_9110}#section-15.5.16` },
  422: { title: 'Unprocessable Content', type: `${RFC_9110}#section-15.5.21` },
  500: { title: 'Internal Server Error', type: `${RFC_9110}#section-15.6.1` },
  501: { title: 'Not Implemented', type: `${RFC_9110}#section-15.6.2` },
  502: { title: 'Bad Gateway', type: `${RFC_9110}#section-15.6.3` },
  503: { title: 'Service Unavailable', type: `${RFC_9110}#section-15.6.4` },
  504: { title: 'Gateway Timeout', type: `${RFC_9110}#section-15.6.5` }
};

/**
 * Handles every API request, which `Api` and `apiResource` mark with
 * `API_REQUEST`. It prefixes the request's path with the API base URL and path prefix from
 * `AppConfigStore`, and turns a failure into an `ApiError` (ADR 0024), logging it with its `traceId` when a `Logger` is
 * provided: a warning for a client error (status 400 to 499), an error for 500 and above, for
 * status 0 and for a success status whose body could not be read.
 *
 * Any other request passes through unchanged. Needs `provideAppConfig`; register it with
 * `withApiInterceptor()`.
 */
const apiInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.context.get(API_REQUEST)) {
    return next(request);
  }

  const apiUrl = buildApiUrl(inject(AppConfigStore).api(), request.url);
  const logger = inject(Logger, { optional: true })?.extendScope('api');

  return next(request.clone({ url: apiUrl })).pipe(
    catchError((error: unknown) => {
      if (!(error instanceof HttpErrorResponse)) {
        return throwError(() => error);
      }

      const apiError = toApiError(error);
      const { instance, status, traceId, type } = apiError;
      const context = { instance, status, traceId, type };

      if (status === 0 || status >= 500 || status < 400) {
        logger?.error('API request failed', context);
      } else {
        logger?.warn('API request failed', context);
      }

      return throwError(() => apiError);
    })
  );
};

/**
 * Builds the URL of an API request: the API base URL, then the path prefix, then the path.
 *
 * The config already normalizes `baseUrl` (no trailing slash) and `pathPrefix` (leading slash, no
 * trailing slash), so only the path itself needs its leading slash ensured. A `null` base URL or
 * path prefix is skipped.
 */
function buildApiUrl({ baseUrl, pathPrefix }: ApiConfigState, path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;

  return `${baseUrl ?? ''}${pathPrefix ?? ''}${normalizedPath}`;
}

/**
 * @param status An HTTP status code
 * @returns The `type` and `title` for the status, or `about:blank` for a status with none
 */
function getStatusProblem(status: number): StatusProblem {
  return STATUS_PROBLEMS[status] ?? { title: 'Unknown Error', type: 'about:blank' };
}

/** Reads a validation `errors` map, or `undefined` when it is not a map of string lists. */
function readErrors(value: unknown): ApiError['errors'] {
  if (!isRecord(value)) {
    return undefined;
  }

  const lists = Object.values(value);

  return lists.every(list => Array.isArray(list) && list.every(item => typeof item === 'string'))
    ? (value as Record<string, readonly string[]>)
    : undefined;
}

/** Reads the problem details body of an error response, or `undefined` when it has none. */
function readProblem(error: HttpErrorResponse): ApiError | undefined {
  if (!error.headers?.get('Content-Type')?.includes(PROBLEM_JSON)) {
    return undefined;
  }

  let body: unknown = error.error;

  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return undefined;
    }
  }

  if (!isRecord(body)) {
    return undefined;
  }

  const { status, title, type } = body;

  if (typeof status !== 'number' || typeof title !== 'string' || typeof type !== 'string') {
    return undefined;
  }

  const detail = readString(body, 'detail');
  const errors = readErrors(body['errors']);
  const instance = readString(body, 'instance');
  const traceId = readString(body, 'traceId');

  return {
    ...(detail !== undefined && { detail }),
    ...(errors !== undefined && { errors }),
    ...(instance !== undefined && { instance }),
    status,
    title,
    ...(traceId !== undefined && { traceId }),
    type
  };
}

function readString(record: UnknownRecord, key: string): string | undefined {
  const value = record[key];

  return typeof value === 'string' ? value : undefined;
}

/**
 * Turns a failed `HttpClient` request into the one error shape callers handle (ADR 0024).
 *
 * A problem details response is passed through. Anything else becomes a fallback with the real
 * status, the status phrase as its title, and the same `type` the backend would have written: a
 * gateway's HTML error page, a request that got no HTTP response (status `0`), which has no
 * `traceId`, or a success status whose body `HttpClient` could not read (an HTML page served with
 * `200`), which gets the `invalid-response` type.
 *
 * @param error The failed request
 * @returns The normalized error
 */
function toApiError(error: HttpErrorResponse): ApiError {
  const problem = readProblem(error);

  if (problem) {
    return problem;
  }

  const instance = getUrlPathname(error.url);

  if (error.status === 0) {
    return {
      ...(instance !== undefined && { instance }),
      status: 0,
      title: 'Network Error',
      type: NETWORK_ERROR_TYPE
    };
  }

  if (error.status < 400) {
    return {
      ...(instance !== undefined && { instance }),
      status: error.status,
      title: 'Invalid Response',
      type: INVALID_RESPONSE_TYPE
    };
  }

  const { title, type } = getStatusProblem(error.status);

  return { ...(instance !== undefined && { instance }), status: error.status, title, type };
}
