import {
  httpResource,
  type HttpResourceOptions,
  type HttpResourceRef,
  type HttpResourceRequest
} from '@angular/common/http';
import type { ResourceParamsContext } from '@angular/core';
import { withApiContext } from './api-request';

/** The URL or request that an `apiResource` fetches, or `undefined` to stay idle. */
type ApiResourceRequest = (ctx: ResourceParamsContext) => HttpResourceRequest | string | undefined;

/**
 * Creates an `httpResource` for a reactive read, marked as an API request like the `Api` methods,
 * so the API interceptor gives it the URL prefix, the `ApiError` errors and the logging. Takes the
 * same arguments as `httpResource`: an API path or a request object, and options. Call it in an
 * injection context, and use `Api` for a request that changes something.
 *
 * @example
 * readonly orders = apiResource(() => `/orders?status=${this.status()}`);
 */
export function apiResource<TResult = unknown>(
  request: ApiResourceRequest,
  options: HttpResourceOptions<TResult, unknown> & { defaultValue: NoInfer<TResult> }
): HttpResourceRef<TResult>;
export function apiResource<TResult = unknown>(
  request: ApiResourceRequest,
  options?: HttpResourceOptions<TResult, unknown>
): HttpResourceRef<TResult | undefined>;
export function apiResource<TResult = unknown>(
  request: ApiResourceRequest,
  options?: HttpResourceOptions<TResult, unknown>
): HttpResourceRef<TResult | undefined> {
  return httpResource<TResult>(ctx => {
    const value = request(ctx);

    if (value === undefined) {
      return undefined;
    }

    return withApiContext<HttpResourceRequest>(typeof value === 'string' ? { url: value } : value);
  }, options);
}
