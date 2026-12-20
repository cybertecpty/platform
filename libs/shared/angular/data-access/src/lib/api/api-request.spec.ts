import { HttpContext, HttpContextToken } from '@angular/common/http';
import { API_REQUEST, withApiContext } from './api-request';

describe('API_REQUEST', () => {
  it('is not set on a request context by default', () => {
    expect(new HttpContext().get(API_REQUEST)).toBe(false);
  });
});

describe('withApiContext', () => {
  it('returns options with a new marked context when none are given', () => {
    expect(withApiContext().context.get(API_REQUEST)).toBe(true);
  });

  it('marks the context of the given options and keeps their other members', () => {
    const other = new HttpContextToken<string>(() => 'default');
    const options = { context: new HttpContext().set(other, 'custom'), params: { page: '2' } };

    const result = withApiContext(options);

    expect(result.context.get(API_REQUEST)).toBe(true);
    expect(result.context.get(other)).toBe('custom');
    expect(result.params).toEqual({ page: '2' });
  });

  it('leaves the context of the given options unmarked', () => {
    const context = new HttpContext();

    withApiContext({ context });

    expect(context.get(API_REQUEST)).toBe(false);
  });
});
