import nx from '@nx/eslint-plugin';
import { join } from 'node:path';
import baseConfig, { tailwindClassBlocks } from '../../../eslint.config.mjs';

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
  // Tailwind class checks (ADR 0008). The entry point is an absolute path built from this file's
  // location, because `nx lint` runs from each project's folder. Class order in templates is
  // Prettier's job (`tailwindStylesheet` in .prettierrc.json).
  ...tailwindClassBlocks(join(import.meta.dirname, 'src/tailwind.css'))
];
