/**
 * Options for the `ng-pwa` generator. Keep in step with `schema.json`.
 */
export interface NgPwaGeneratorOptions {
  /** The name of the project to transform into a PWA. */
  project: string;
  /**
   * The build target to apply the service worker to. Defaults to `build`.
   */
  target?: string;
  /**
   * The title of the application, used in the web app manifest. Defaults to the project name.
   */
  title?: string;
  /**
   * Skip formatting files.
   */
  readonly skipFormat?: boolean;
}
