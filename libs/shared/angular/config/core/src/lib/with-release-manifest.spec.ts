import { ApplicationInitStatus, type Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppConfigStore } from '@cybertecpty/angular-config-utils';
import { createMockLogger } from '@cybertecpty/logging-testing';
import { Logger } from '@cybertecpty/logging-utils';
import { provideAppConfig } from './provide-app-config';
import { withReleaseManifest } from './with-release-manifest';

const manifest = {
  author: 'Jane Doe (jane@example.com)',
  project: 'gamers-source',
  releaseDate: '2026-12-01T10:00:00.000Z',
  sourceCommit: 'abc123def4',
  version: '1.2.3'
};

describe('withReleaseManifest', () => {
  const fetchMock = vitest.fn<typeof fetch>();

  beforeEach(() => {
    vitest.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    fetchMock.mockReset();
    vitest.unstubAllGlobals();
    TestBed.resetTestingModule();
  });

  const setUp = async (extraProviders: Provider[] = []) => {
    TestBed.configureTestingModule({
      providers: [
        ...extraProviders,
        provideAppConfig({ appName: 'Test App' }, withReleaseManifest())
      ]
    });
    await TestBed.inject(ApplicationInitStatus).donePromise;

    return TestBed.inject(AppConfigStore);
  };

  const respondWith = (body: unknown, init?: ResponseInit) =>
    fetchMock.mockResolvedValue(new Response(JSON.stringify(body), init));

  it('stores the release from the manifest', async () => {
    respondWith(manifest);

    const store = await setUp();

    expect(store.release()).toEqual(manifest);
  });

  it('requests the manifest without using the HTTP cache', async () => {
    respondWith(manifest);

    await setUp();

    expect(fetchMock).toHaveBeenCalledExactlyOnceWith('/release-manifest.json', {
      cache: 'no-store',
      signal: expect.any(AbortSignal)
    });
  });

  it('gives up on a request that does not settle, so startup is not blocked', async () => {
    const { logger, scopedLogger } = createMockLogger();
    const timeout = new AbortController();
    vitest.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
    fetchMock.mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () =>
            reject(new DOMException('The operation timed out.', 'TimeoutError'))
          );
        })
    );
    TestBed.configureTestingModule({
      providers: [
        { provide: Logger, useValue: logger },
        provideAppConfig({ appName: 'Test App' }, withReleaseManifest())
      ]
    });
    const initialized = TestBed.inject(ApplicationInitStatus).donePromise;

    timeout.abort(new DOMException('The operation timed out.', 'TimeoutError'));
    await initialized;

    expect(TestBed.inject(AppConfigStore).release()).toBeNull();
    expect(scopedLogger.warn).toHaveBeenCalledOnce();
  });

  it('leaves the release unset and logs a warning when the manifest is not found', async () => {
    const { logger, scopedLogger } = createMockLogger();
    respondWith({}, { status: 404 });

    const store = await setUp([{ provide: Logger, useValue: logger }]);

    expect(store.release()).toBeNull();
    expect(logger.extendScope).toHaveBeenCalledExactlyOnceWith('release-manifest');
    expect(scopedLogger.warn).toHaveBeenCalledOnce();
  });

  it('leaves the release unset when the request fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));

    const store = await setUp();

    expect(store.release()).toBeNull();
  });

  it('leaves the release unset when the response is not JSON', async () => {
    fetchMock.mockResolvedValue(new Response('<!doctype html>', { status: 200 }));

    const store = await setUp();

    expect(store.release()).toBeNull();
  });

  it('leaves the release unset when the manifest does not match the schema', async () => {
    respondWith({ ...manifest, version: '' });

    const store = await setUp();

    expect(store.release()).toBeNull();
  });
});
