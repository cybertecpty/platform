import { pickByKeys } from './pick-by-keys';

describe('pickByKeys', () => {
  it('picks specified keys from each object in the collection', () => {
    const collection = [
      { a: 1, b: 2, c: 3 },
      { a: 4, b: 5, c: 6 }
    ];
    const result = pickByKeys(collection, 'a', 'c');

    expect(result).toEqual([
      { a: 1, c: 3 },
      { a: 4, c: 6 }
    ]);
  });

  it('returns an empty array if the collection is empty', () => {
    const collection: { a: number; b: number; c: number }[] = [];
    const result = pickByKeys(collection, 'a', 'b');

    expect(result).toEqual([]);
  });

  it('returns empty objects if no keys are specified', () => {
    const collection = [
      { a: 1, b: 2, c: 3 },
      { a: 4, b: 5, c: 6 }
    ];
    const result = pickByKeys(collection);

    expect(result).toEqual([{}, {}]);
  });

  it('handles a collection with objects of varying keys', () => {
    const collection = [{ a: 1, b: 2, c: 3 }, { a: 4 }, { b: 5, c: 6 }];
    const result = pickByKeys(collection, 'a', 'b');

    expect(result).toEqual([{ a: 1, b: 2 }, { a: 4 }, { b: 5 }]);
  });

  it('handles non-object values in the collection gracefully', () => {
    const collection = [{ a: 1 }, null, { b: 2 }] as any[];
    const result = pickByKeys(collection, 'a', 'b');

    expect(result).toEqual([{ a: 1 }, {}, { b: 2 }]);
  });

  it('handles keys that overlap with array indices or non-enumerable properties', () => {
    const collection = [{ '0': 'index', a: 1, b: 2 }];
    const result = pickByKeys(collection, '0', 'a');

    expect(result).toEqual([{ '0': 'index', a: 1 }]);
  });
});
