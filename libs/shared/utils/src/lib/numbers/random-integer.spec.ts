import { randomInteger } from './random-integer';

describe('randomInteger', () => {
  beforeEach(() => {
    vitest.spyOn(Math, 'random');
  });

  afterEach(() => {
    vitest.restoreAllMocks();
  });

  it('returns a number', () => {
    const result = randomInteger(1, 10);
    expect(typeof result).toBe('number');
  });

  it('returns an integer within the specified range [min, max]', () => {
    const min = 5;
    const max = 10;
    const result = randomInteger(min, max);
    expect(Number.isInteger(result)).toBe(true);
    expect(result).toBeGreaterThanOrEqual(min);
    expect(result).toBeLessThanOrEqual(max);
  });

  it('returns min if min and max are the same', () => {
    const min = 5;
    const max = 5;
    const result = randomInteger(min, max);
    expect(result).toBe(min);
  });

  it('returns min when Math.random returns 0', () => {
    vitest.spyOn(Math, 'random').mockReturnValue(0);
    const min = 1;
    const max = 10;
    const result = randomInteger(min, max);
    expect(result).toBe(min);
  });

  it('returns max when Math.random returns a value close to 1', () => {
    vitest.spyOn(Math, 'random').mockReturnValue(0.9999999999);
    const min = 1;
    const max = 10;
    const result = randomInteger(min, max);
    expect(result).toBe(max);
  });

  it('narrows fractional bounds to the integers inside them', () => {
    const random = vitest.spyOn(Math, 'random');

    random.mockReturnValue(0);
    expect(randomInteger(1.5, 3.5)).toBe(2);

    random.mockReturnValue(0.9999999999);
    expect(randomInteger(1.5, 3.5)).toBe(3);
  });

  it('generates multiple values within range', () => {
    const min = 1;
    const max = 5;
    const results = new Set<number>();
    for (let i = 0; i < 100; i++) {
      results.add(randomInteger(min, max));
    }
    for (const result of results) {
      expect(result).toBeGreaterThanOrEqual(min);
      expect(result).toBeLessThanOrEqual(max);
    }
  });
});
