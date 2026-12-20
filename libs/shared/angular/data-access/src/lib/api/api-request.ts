import { HttpContext, HttpContextToken } from '@angular/common/http';

/**
 * Marks a request as an API request. The API interceptor only handles requests that carry it, so
 * other relative requests (static assets, a manifest) keep their URL and their errors. This
 * library is the only code that sets it, through `withApiContext`.
 */
export const API_REQUEST = new HttpContextToken<boolean>(() => false);

/**
 * Marks a request's options as an API request, keeping the caller's other options and context.
 *
 * @param options The request options, or `undefined` for none
 * @returns The options with the `API_REQUEST` token set on their context
 */
export function withApiContext<Options extends { context?: HttpContext }>(
  options?: Options
): Options & { context: HttpContext } {
  return {
    ...options,
    context: (options?.context ?? new HttpContext()).set(API_REQUEST, true)
  } as Options & { context: HttpContext };
}
