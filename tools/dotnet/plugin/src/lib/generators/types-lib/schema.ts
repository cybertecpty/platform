/**
 * Options for the `types-lib` generator. Keep in step with `schema.json`.
 */
export interface TypesLibGeneratorOptions {
  /** The domain path, such as `billing/checkout`. */
  domain: string;
  /** The app that owns the lib (ADR 0023). */
  app?: string;
  /** The backend app project that serves the domain's endpoints. */
  host?: string;
  skipFormat?: boolean;
}
