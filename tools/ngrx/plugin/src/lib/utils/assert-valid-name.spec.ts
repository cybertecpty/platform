import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertValidName, NAME_PATTERN } from './assert-valid-name';

describe('assertValidName', () => {
  it.each(['book-search', 'books', 'book2', 'book-2fa'])('accepts %s', name => {
    expect(() => assertValidName(name)).not.toThrow();
  });

  it.each(['2fa', '-book', 'book-', 'Book', 'book search', 'book--search', ''])(
    'rejects "%s"',
    name => {
      expect(() => assertValidName(name)).toThrow(`Invalid name "${name}".`);
    }
  );

  it.each(['signal-store', 'signal-store-feature'])(
    'uses the same pattern as the %s schema',
    generator => {
      const schemaPath = join(__dirname, '../generators', generator, 'schema.json');
      const { pattern } = JSON.parse(readFileSync(schemaPath, 'utf-8')).properties.name as {
        pattern: string;
      };

      expect(NAME_PATTERN.source).toBe(pattern);
    }
  );
});
