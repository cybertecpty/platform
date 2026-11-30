import type { Schema } from '@angular/pwa/pwa/schema';

/**
 * Options for the `ng-pwa` generator. Keep in step with `schema.json`.
 */
export interface NgPwaGeneratorOptions extends Schema {
  /**
   * Skip formatting files.
   */
  readonly skipFormat?: boolean;
}
