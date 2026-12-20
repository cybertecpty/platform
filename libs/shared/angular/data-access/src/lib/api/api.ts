import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { ApiError } from '@cybertecpty/types';
import type { Observable } from 'rxjs';
import { withApiContext } from './api-request';

/**
 * Request options that each method forwards to `HttpClient`.
 *
 * `Parameters` on an overloaded method resolves to its last overload, which is the one that
 * observes the JSON body. That matches the `Observable<Response>` these methods return, so
 * `observe` and `responseType` are deliberately not configurable here.
 */
type DeleteOptions = Parameters<HttpClient['delete']>[1];
type GetOptions = Parameters<HttpClient['get']>[1];
type PatchOptions = Parameters<HttpClient['patch']>[2];
type PostOptions = Parameters<HttpClient['post']>[2];
type PutOptions = Parameters<HttpClient['put']>[2];

/**
 * Sends HTTP requests to the application's API server.
 *
 * Each method takes an API path such as `/users/42`, with or without its leading slash, and marks
 * the request as an API request. Use `apiResource` for a reactive read. Pass a path, not a full URL.
 *
 * The URL prefix, error normalization and logging come from the API interceptor, which the app
 * registers with `withApiInterceptor()` from `angular-config-core`. Without it a request goes out
 * with the bare path and a failure errors with an `HttpErrorResponse`.
 *
 * With the interceptor, a failed request errors with an `ApiError` (ADR 0024), never an
 * `HttpErrorResponse`. Narrow a caught value with `isApiError`.
 */
@Service()
export class Api {
  readonly #httpClient = inject(HttpClient);

  delete<Response = unknown>(path: string, options?: DeleteOptions): Observable<Response> {
    return this.#httpClient.delete<Response>(path, withApiContext(options));
  }

  get<Response = unknown>(path: string, options?: GetOptions): Observable<Response> {
    return this.#httpClient.get<Response>(path, withApiContext(options));
  }

  patch<Response = unknown>(
    path: string,
    body: unknown,
    options?: PatchOptions
  ): Observable<Response> {
    return this.#httpClient.patch<Response>(path, body, withApiContext(options));
  }

  post<Response = unknown>(
    path: string,
    body: unknown,
    options?: PostOptions
  ): Observable<Response> {
    return this.#httpClient.post<Response>(path, body, withApiContext(options));
  }

  put<Response = unknown>(path: string, body: unknown, options?: PutOptions): Observable<Response> {
    return this.#httpClient.put<Response>(path, body, withApiContext(options));
  }
}

/**
 * Narrows a caught value to an `ApiError`, which the API interceptor throws for every failed API request. RxJS
 * errors are untyped, so a `catchError` or `error` callback needs this before reading its members.
 *
 * @param value The caught value
 * @returns Whether it has the members every `ApiError` carries
 */
export function isApiError(value: unknown): value is ApiError {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const { status, title, type } = value as Record<string, unknown>;

  return typeof status === 'number' && typeof title === 'string' && typeof type === 'string';
}
