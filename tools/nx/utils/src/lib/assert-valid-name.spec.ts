import { assertValidName } from './assert-valid-name';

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
});
