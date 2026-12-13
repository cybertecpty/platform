import { concatMerge } from './concat-merge';

describe('concatMerge', () => {
  it('concatenates arrays in the target and source objects', () => {
    const target = { a: [1, 2], b: 'string' };
    const source = { a: [3, 4] };

    const result = concatMerge(target, source);

    expect(result).toEqual({
      a: [1, 2, 3, 4],
      b: 'string'
    });
  });

  it('overwrites non-array properties in the target with values from the source', () => {
    const target = { a: [1, 2], b: 'original' };
    const source = { b: 'new value' };

    const result = concatMerge(target, source);

    expect(result).toEqual({
      a: [1, 2],
      b: 'new value'
    });
  });

  it('adds new properties from the source to the target', () => {
    const target = { a: [1, 2] };
    const source = { b: [3, 4] };

    const result = concatMerge(target, source);

    expect(result).toEqual({
      a: [1, 2],
      b: [3, 4]
    });
  });

  it('handles nested objects and concatenate arrays within them', () => {
    const target = { a: { b: [1, 2] } };
    const source = { a: { b: [3, 4] } };

    const result = concatMerge(target, source);

    expect(result).toEqual({
      a: {
        b: [1, 2, 3, 4]
      }
    });
  });

  it('handles empty objects and arrays', () => {
    const target = {};
    const source = { a: [] };

    const result = concatMerge(target, source);

    expect(result).toEqual({
      a: []
    });
  });

  it('does not modify the target or source objects', () => {
    const target = { a: [1, 2] };
    const source = { a: [3, 4] };

    const result = concatMerge(target, source);

    expect(result).toEqual({
      a: [1, 2, 3, 4]
    });
    expect(target).toEqual({ a: [1, 2] });
    expect(source).toEqual({ a: [3, 4] });
  });

  it('returns the target if the source is empty', () => {
    const target = { a: [1, 2] };
    const source = {};

    const result = concatMerge(target, source);

    expect(result).toEqual({ a: [1, 2] });
  });

  it('returns the source if the target is empty', () => {
    const target = {};
    const source = { a: [3, 4] };

    const result = concatMerge(target, source);

    expect(result).toEqual({ a: [3, 4] });
  });
});
