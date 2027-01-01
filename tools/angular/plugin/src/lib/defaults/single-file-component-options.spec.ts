import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SINGLE_FILE_COMPONENT_OPTIONS } from './single-file-component-options';

describe('SINGLE_FILE_COMPONENT_OPTIONS', () => {
  it.each(['component', 'library'])('matches the defaults in the %s schema.json', generator => {
    const path = join(__dirname, '../generators', generator, 'schema.json');
    const { properties } = JSON.parse(readFileSync(path, 'utf-8')) as {
      properties: Record<string, { default?: unknown }>;
    };

    for (const [option, value] of Object.entries(SINGLE_FILE_COMPONENT_OPTIONS)) {
      expect(properties[option]?.default).toBe(value);
    }
  });
});
