import { HttpContext, HttpContextToken, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { API_REQUEST } from './api-request';
import { apiResource } from './api-resource';

describe('apiResource', () => {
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
  };

  it('marks a request given as a path as an API request', () => {
    setUp();

    TestBed.runInInjectionContext(() => apiResource(() => '/orders'));
    TestBed.tick();

    const request = httpTesting.expectOne('/orders');
    expect(request.request.context.get(API_REQUEST)).toBe(true);
    request.flush([]);
  });

  it('marks a request object as an API request and keeps its other members', () => {
    setUp();
    const other = new HttpContextToken<string>(() => 'default');

    TestBed.runInInjectionContext(() =>
      apiResource(() => ({
        body: { name: 'Jane' },
        context: new HttpContext().set(other, 'custom'),
        method: 'POST',
        url: '/search'
      }))
    );
    TestBed.tick();

    const request = httpTesting.expectOne({ method: 'POST', url: '/search' });
    expect(request.request.body).toEqual({ name: 'Jane' });
    expect(request.request.context.get(other)).toBe('custom');
    expect(request.request.context.get(API_REQUEST)).toBe(true);
    request.flush([]);
  });

  it('makes no request while the request function returns undefined', () => {
    setUp();

    const resource = TestBed.runInInjectionContext(() => apiResource(() => undefined));
    TestBed.tick();

    expect(resource.status()).toBe('idle');
  });

  it('requests again when a signal the request reads changes', () => {
    setUp();
    const status = signal('open');

    TestBed.runInInjectionContext(() => apiResource(() => `/orders?status=${status()}`));
    TestBed.tick();
    httpTesting.expectOne('/orders?status=open').flush([]);

    status.set('closed');
    TestBed.tick();

    const request = httpTesting.expectOne('/orders?status=closed');
    expect(request.request.context.get(API_REQUEST)).toBe(true);
    request.flush([]);
  });

  it('exposes the response and the default value', async () => {
    setUp();

    const resource = TestBed.runInInjectionContext(() =>
      apiResource<string[]>(() => '/orders', { defaultValue: [] })
    );
    expect(resource.value()).toEqual([]);

    TestBed.tick();
    httpTesting.expectOne('/orders').flush(['a']);

    await vi.waitFor(() => {
      TestBed.tick();
      expect(resource.value()).toEqual(['a']);
    });
  });
});
