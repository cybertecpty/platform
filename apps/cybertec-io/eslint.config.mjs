import betterTailwindcss from 'eslint-plugin-better-tailwindcss';
import { join } from 'node:path';
import baseConfig from '../../eslint.config.mjs';

export default [
  ...baseConfig,
  {
    // Tailwind class checks (ADR 0008). `nx lint` runs from each project's folder, so the
    // entry point is an absolute path built from this file's location. Prettier's Tailwind
    // plugin cannot reorder classes in `.astro` files (see ADR 0008), so the class-order rule
    // does it here, and `eslint --fix` repairs it.
    files: ['**/*.astro'],
    plugins: { 'better-tailwindcss': betterTailwindcss },
    settings: {
      'better-tailwindcss': { entryPoint: join(import.meta.dirname, 'src/styles/global.css') }
    },
    rules: {
      'better-tailwindcss/enforce-consistent-class-order': 'error',
      'better-tailwindcss/no-conflicting-classes': 'error',
      'better-tailwindcss/no-duplicate-classes': 'error',
      'better-tailwindcss/no-unknown-classes': 'error'
    }
  }
];
