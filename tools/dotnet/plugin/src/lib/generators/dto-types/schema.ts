/**
 * Options for the `dto-types` generator. Keep in step with `schema.json`.
 */
export interface DtoTypesGeneratorOptions {
  /** The name of the types lib project. */
  project: string;
  /** The backend app project that serves the domain's endpoints. */
  host: string;
  skipFormat?: boolean;
}
