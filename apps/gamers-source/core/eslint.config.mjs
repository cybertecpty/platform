import nx from '@nx/eslint-plugin';
import betterTailwindcss from 'eslint-plugin-better-tailwindcss';
import { join } from 'node:path';
import baseConfig from '../../../eslint.config.mjs';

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
    // Tailwind class checks (ADR 0008). `nx lint` runs from each project's folder, so the
    // entry point is an absolute path built from this file's location. Class order in templates
    // is Prettier's job (`tailwindStylesheet` in .prettierrc.json), so that rule stays off here.
    files: ['**/*.html'],
    // The generated `nx-welcome` placeholder styles its inline template with its own
    // component CSS classes, which the unknown-class rule cannot tell from typos.
    ignores: ['**/nx-welcome.ts/**'],
    plugins: { 'better-tailwindcss': betterTailwindcss },
    settings: {
      'better-tailwindcss': { entryPoint: join(import.meta.dirname, 'src/tailwind.css') }
    },
    rules: {
      'better-tailwindcss/no-conflicting-classes': 'error',
      'better-tailwindcss/no-duplicate-classes': 'error',
      'better-tailwindcss/no-unknown-classes': 'error'
    }
  }
];
