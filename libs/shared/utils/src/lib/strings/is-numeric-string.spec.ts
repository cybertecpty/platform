import { isNumericString } from './is-numeric-string';

describe('isNumericString', () => {
  it('should return true if the string is a number', () => {
    expect(isNumericString('123')).toBe(true);
    expect(isNumericString('0')).toBe(true);
    expect(isNumericString('0.1')).toBe(true);
    expect(isNumericString('1.1')).toBe(true);
    expect(isNumericString('1.0')).toBe(true);
    expect(isNumericString('-0.45')).toBe(true);
    expect(isNumericString('1.1.')).toBe(false);
    expect(isNumericString('.1.1')).toBe(false);
    expect(isNumericString('1..1')).toBe(false);
    expect(isNumericString('123a45')).toBe(false);
    expect(isNumericString('')).toBe(false);
  });
});
