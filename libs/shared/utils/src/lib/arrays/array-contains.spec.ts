import { Primitive } from 'type-fest';
import { arrayContains } from './array-contains';

describe('arrayContains', () => {
  it('should return true if any search values are present in the array', () => {
    const array = [1, 2, 3, 'hello', true];
    expect(arrayContains(array, 2, 'hello')).toBe(true);
  });

  it('should return false if none of the search values are present in the array', () => {
    const array = [1, 2, 3, 'hello', true];
    expect(arrayContains(array, 4, 'world')).toBe(false);
  });

  it('should return true if the array contains at least one search value', () => {
    const array = [1, 2, 3, 'hello', true];
    expect(arrayContains(array, true, 'world')).toBe(true);
  });

  it('should return false if the array is empty', () => {
    const array: Primitive[] = [];
    expect(arrayContains(array, 1)).toBe(false);
  });

  it('should return false if no search values are provided', () => {
    const array = [1, 2, 3];
    expect(arrayContains(array)).toBe(false);
  });
});
