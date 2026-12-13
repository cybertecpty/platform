import { isPrimitive } from './is-primitive';

describe('isPrimitive', () => {
  it('should return true for a string', () => {
    expect(isPrimitive('hello')).toBe(true);
  });

  it('should return true for a number', () => {
    expect(isPrimitive(42)).toBe(true);
  });

  it('should return true for a boolean', () => {
    expect(isPrimitive(false)).toBe(true);
  });

  it('should return true for null', () => {
    expect(isPrimitive(null)).toBe(true);
  });

  it('should return true for undefined', () => {
    expect(isPrimitive(undefined)).toBe(true);
  });

  it('should return true for a symbol', () => {
    expect(isPrimitive(Symbol('symbol'))).toBe(true);
  });

  it('should return false for an object', () => {
    expect(isPrimitive({})).toBe(false);
  });

  it('should return false for an array', () => {
    expect(isPrimitive([])).toBe(false);
  });

  it('should return false for a function', () => {
    expect(isPrimitive(() => ({}))).toBe(false);
  });
});
