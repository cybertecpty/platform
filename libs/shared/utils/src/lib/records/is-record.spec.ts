import { isRecord } from './is-record';

describe('isRecord', () => {
  it.each([
    ['an empty object', {}],
    ['an object with members', { a: 1 }],
    ['an object with a null prototype', Object.create(null)],
    ['a class instance', new Date()]
  ])('returns true for %s', (_name, value) => {
    expect(isRecord(value)).toBe(true);
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an array', [1, 2]],
    ['a string', 'text'],
    ['a number', 1],
    ['a boolean', true],
    ['a function', () => undefined]
  ])('returns false for %s', (_name, value) => {
    expect(isRecord(value)).toBe(false);
  });
});
