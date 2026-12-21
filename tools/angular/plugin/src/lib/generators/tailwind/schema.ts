/**
 * Options for the `ng-tailwind` generator. Keep in step with `schema.json`.
 */
export interface NgTailwindGeneratorOptions {
  /** The name of the app project to set up for Tailwind CSS. */
  project: string;
  /**
   * Skip formatting files.
   */
  skipFormat?: boolean;
}
