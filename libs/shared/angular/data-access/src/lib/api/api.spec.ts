import { HttpContext, HttpContextToken, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Api, isApiError } from './api';
import { API_REQUEST } from './api-request';

describe('Api', () => {
  let httpTesting: HttpTestingController;

  afterEach(() => {
    httpTesting.verify();
    TestBed.resetTestingModule();
  });

  const setUp = () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    httpTesting = TestBed.inject(HttpTestingController);

    return TestBed.inject(Api);
  };

  it('sends a DELETE request to the path as given', () => {
    const service = setUp();

    service.delete('/users/1').subscribe();

    expect(httpTesting.expectOne({ method: 'DELETE', url: '/users/1' }).request.url).toBe(
      '/users/1'
    );
  });

  it('sends a GET request and returns the response body', () => {
    const service = setUp();
    let result: unknown;

    service.get<{ id: number }>('/users/1').subscribe(user => (result = user));

    httpTesting.expectOne({ method: 'GET', url: '/users/1' }).flush({ id: 1 });
    expect(result).toEqual({ id: 1 });
  });

  it.each(['patch', 'post', 'put'] as const)('sends a %s request with its body', method => {
    const service = setUp();

    service[method]('/users', { name: 'Jane' }).subscribe();

    const request = httpTesting.expectOne({ method: method.toUpperCase(), url: '/users' });
    expect(request.request.body).toEqual({ name: 'Jane' });
    request.flush(null);
  });

  it('forwards request options', () => {
    const service = setUp();

    service.get('/users', { params: { page: '2' } }).subscribe();

    const request = httpTesting.expectOne('/users?page=2');
    expect(request.request.params.get('page')).toBe('2');
    request.flush(null);
  });

  it.each(['delete', 'get', 'patch', 'post', 'put'] as const)(
    'marks a %s request as an API request',
    method => {
      const service = setUp();

      (method === 'delete' || method === 'get'
        ? service[method]('/users')
        : service[method]('/users', {})
      ).subscribe();

      const request = httpTesting.expectOne({ method: method.toUpperCase(), url: '/users' });
      expect(request.request.context.get(API_REQUEST)).toBe(true);
      request.flush(null);
    }
  );

  it('keeps the other tokens of a context the caller passes', () => {
    const service = setUp();
    const other = new HttpContextToken<string>(() => 'default');

    service.get('/users', { context: new HttpContext().set(other, 'custom') }).subscribe();

    const request = httpTesting.expectOne('/users');
    expect(request.request.context.get(other)).toBe('custom');
    expect(request.request.context.get(API_REQUEST)).toBe(true);
    request.flush(null);
  });
});

describe('isApiError', () => {
  it('accepts an object with a status, title and type', () => {
    expect(isApiError({ status: 404, title: 'Not Found', type: 'about:blank' })).toBe(true);
  });

  it.each([
    ['null', null],
    ['a string', 'Not Found'],
    ['an Error', new Error('failed')],
    ['an object without a status', { title: 'Not Found', type: 'about:blank' }],
    ['an object with a string status', { status: '404', title: 'Not Found', type: 'about:blank' }],
    ['an object without a title', { status: 404, type: 'about:blank' }],
    ['an object without a type', { status: 404, title: 'Not Found' }]
  ])('rejects %s', (_name, value) => {
    expect(isApiError(value)).toBe(false);
  });
});
