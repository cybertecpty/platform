import nx from '@nx/eslint-plugin';
import { join } from 'node:path';
import baseConfig, { hostClassSelector, tailwindClassChecks } from '../../../eslint.config.mjs';

// The entry point is an absolute path built from this file's location, because `nx lint` runs
// from each project's folder.
const tailwindEntryPoint = join(import.meta.dirname, 'src/tailwind.css');

export default [
  ...nx.configs['flat/angular'],
  ...nx.configs['flat/angular-template'],
  ...baseConfig,
  {
    files: ['**/*.ts'],
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        {
          type: 'attribute',
          prefix: 'gs',
          style: 'camelCase'
        }
      ],
      '@angular-eslint/component-selector': [
        'error',
        {
          type: 'element',
          prefix: 'gs',
          style: 'kebab-case'
        }
      ]
    }
  },
  {
    // Tailwind class checks (ADR 0008). Class order in templates is Prettier's job
    // (`tailwindStylesheet` in .prettierrc.json), so that rule stays off here.
    ...tailwindClassChecks,
    files: ['**/*.html'],
    settings: { 'better-tailwindcss': { entryPoint: tailwindEntryPoint } }
  },
  {
    // The same checks for `host` classes on `@Component` and `@Directive`.
    ...tailwindClassChecks,
    files: ['**/*.ts'],
    settings: {
      'better-tailwindcss': { entryPoint: tailwindEntryPoint, selectors: [hostClassSelector] }
    }
  }
];
