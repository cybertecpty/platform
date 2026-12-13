import { firstValueFrom, of } from 'rxjs';
import { assertNonNullableProps } from './assert-non-nullable-props';

describe('assertNonNullableProps', () => {
  it('throws error if object contains nullable property', async () => {
    return await expect(
      firstValueFrom(of({ bad: null, good: 'abc' }).pipe(assertNonNullableProps('bad')))
    ).rejects.toEqual(
      new Error(
        `Attempting to use nullable value for "bad" property where non-nullable value is expected!`
      )
    );
  });

  it('does not throw error if desired property is non-nullable', async () => {
    return await expect(
      firstValueFrom(of({ bad: null, good: 'abc' }).pipe(assertNonNullableProps('good')))
    ).resolves.toMatchObject({ bad: null, good: 'abc' });
  });
});
