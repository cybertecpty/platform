/**
 * The options that make a generated component one file, with its template and styles beside its
 * class. The styles are CSS, the only style language a component can hold inline without further
 * build and test configuration. `schema.json` of `ng-comp` and `ng-lib` states the same defaults
 * for the CLI; a direct call skips it, so the generators apply these.
 */
export const SINGLE_FILE_COMPONENT_OPTIONS = {
  inlineStyle: true,
  inlineTemplate: true,
  style: 'css'
} as const;
