import { assertNonNullableProps } from './assert-non-nullable-props';

describe('assertNonNullableProps', () => {
  it.each([
    ['null', { name: null }],
    ['undefined', { name: undefined }],
    ['missing', {}]
  ])('throws when a named property is %s', (_case, obj: { name?: string | null }) => {
    expect(() => assertNonNullableProps(obj, 'name')).toThrow(
      'Attempting to use nullable value for "name" property where non-nullable value is expected!'
    );
  });

  it('checks every named property', () => {
    expect(() => assertNonNullableProps({ id: 'a', name: null }, 'id', 'name')).toThrow('"name"');
  });

  it.each([
    ['a string', 'lib'],
    ['an empty string', ''],
    ['zero', 0],
    ['false', false]
  ])('returns true when the named property is %s', (_case, name) => {
    expect(assertNonNullableProps({ name }, 'name')).toBe(true);
  });

  it('ignores properties that are not named', () => {
    expect(assertNonNullableProps({ id: null, name: 'lib' }, 'name')).toBe(true);
  });
});
