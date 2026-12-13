import { firstValueFrom, of } from 'rxjs';
import { assertNonNullable } from './assert-non-nullable';

describe('assertNonNullable', () => {
  it('throws error if null value attempts to pass through stream', async () => {
    return await expect(firstValueFrom(of(null).pipe(assertNonNullable()))).rejects.toEqual(
      new Error('Attempting to use nullable value where non-nullable value is expected!')
    );
  });

  it('throws error if undefined value attempts to pass through stream', async () => {
    return await expect(firstValueFrom(of(undefined).pipe(assertNonNullable()))).rejects.toEqual(
      new Error('Attempting to use nullable value where non-nullable value is expected!')
    );
  });

  it('does not throw error if value is non-nullable', async () => {
    return await expect(firstValueFrom(of('').pipe(assertNonNullable()))).resolves.toBe('');
  });
});
