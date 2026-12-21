/**
 * An API error as the frontend sees it: an RFC 9457 problem details document, or a fallback built
 * with the same members when the response was not one (ADR 0024).
 */
export interface ApiError {
  /** Human-readable explanation of this occurrence. */
  readonly detail?: string;
  /**
   * Validation failures only: request member name as declared in C#, so PascalCase (nested with `.`
   * and `[n]`), to the messages about it. An error about the whole object has the empty key.
   */
  readonly errors?: Readonly<Record<string, readonly string[]>>;
  /** The request path that failed. Absent on a fallback that has no response URL. */
  readonly instance?: string;
  /** The HTTP status code, or `0` when the request got no HTTP response. */
  readonly status: number;
  /** Short summary, the same for every occurrence of `type`. */
  readonly title: string;
  /** The W3C trace id of the request. Absent when the response never reached the backend. */
  readonly traceId?: string;
  /** Identifies the error class. Clients branch on it, never on `title` or `detail`. */
  readonly type: string;
}
