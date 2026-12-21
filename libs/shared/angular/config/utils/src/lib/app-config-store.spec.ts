import { TestBed } from '@angular/core/testing';
import type { ReleaseManifest } from '@cybertecpty/types';
import { APP_CONFIG, AppConfigStore, type AppConfigState } from './app-config-store';

const appConfigFixture: AppConfigState = {
  api: { baseUrl: 'https://api.example.com', pathPrefix: '/api' },
  appCode: 'GS',
  appName: "Gamer's Source",
  release: null
};

const releaseFixture: ReleaseManifest = {
  author: 'Jane Doe (jane@example.com)',
  project: 'gamers-source-core',
  releaseDate: '2026-12-01T10:00:00.000Z',
  sourceCommit: 'abc123def4',
  version: '1.2.3'
};

describe('AppConfigStore', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  const setUp = (config: AppConfigState = appConfigFixture) => {
    TestBed.configureTestingModule({ providers: [{ provide: APP_CONFIG, useValue: config }] });

    return TestBed.inject(AppConfigStore);
  };

  it('starts with the state of the provided app config', () => {
    const store = setUp();

    expect(store.api()).toEqual(appConfigFixture.api);
    expect(store.appCode()).toBe('GS');
    expect(store.appName()).toBe("Gamer's Source");
    expect(store.release()).toBeNull();
  });

  it('starts with a release that the provided app config already holds', () => {
    const store = setUp({ ...appConfigFixture, release: releaseFixture });

    expect(store.release()).toEqual(releaseFixture);
  });

  it('sets the release', () => {
    const store = setUp();

    store.setRelease(releaseFixture);

    expect(store.release()).toEqual(releaseFixture);
  });

  it('leaves the rest of the state unchanged when it sets the release', () => {
    const store = setUp();

    store.setRelease(releaseFixture);

    expect(store.api()).toEqual(appConfigFixture.api);
    expect(store.appCode()).toBe('GS');
    expect(store.appName()).toBe("Gamer's Source");
  });

  it('throws when no app config is provided', () => {
    expect(() => TestBed.inject(AppConfigStore)).toThrow(/APP_CONFIG/);
  });
});
