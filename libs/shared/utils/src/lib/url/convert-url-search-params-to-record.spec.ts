import { faker } from '@faker-js/faker';
import { convertUrlSearchParamsToRecord } from './convert-url-search-params-to-record';

describe('convertUrlSearchParamsToRecord', () => {
  it('should convert url search params to record', () => {
    const url = new URL(faker.internet.url());

    url.searchParams.set('test1', 'abc');
    url.searchParams.set('test2', 'def');
    url.searchParams.set('test3', 'ghi');

    const expected = { test1: 'abc', test2: 'def', test3: 'ghi' };
    const result = convertUrlSearchParamsToRecord(url.searchParams);

    expect(result).toEqual(expected);
  });
});
