import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { APP_CONFIG } from '@cybertecpty/angular-config-utils';
import type { ReleaseManifest } from '@cybertecpty/types';
import { AppConfigFeatureKind, type AppConfigFeature } from './app-config-feature';
import { provideAppConfig, type PartialAppConfig } from './provide-app-config';

const releaseFixture: ReleaseManifest = {
  author: 'Jane Doe (jane@example.com)',
  project: 'gamers-source-core',
  releaseDate: '2026-12-01T10:00:00.000Z',
  sourceCommit: 'abc123def4',
  version: '1.2.3'
};

describe('provideAppConfig', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  const resolveConfig = (config: PartialAppConfig, ...features: AppConfigFeature[]) => {
    TestBed.configureTestingModule({ providers: [provideAppConfig(config, ...features)] });

    return TestBed.inject(APP_CONFIG);
  };

  describe('app code', () => {
    it('upper-cases and trims the given code', () => {
      const config = resolveConfig({ appName: 'Inventory', appCode: ' inv ' });

      expect(config.appCode).toBe('INV');
    });

    it('derives the code from the first three letters of the app name when none is given', () => {
      const config = resolveConfig({ appName: 'Inventory' });

      expect(config.appCode).toBe('INV');
    });

    it('derives the code from the letters and digits of the app name only', () => {
      const config = resolveConfig({ appName: "A Gamer's Source" });

      expect(config.appCode).toBe('AGA');
    });

    it('derives the code when the given code is only whitespace', () => {
      const config = resolveConfig({ appName: 'Inventory', appCode: '  ' });

      expect(config.appCode).toBe('INV');
    });

    it.each([
      ['too short', 'I'],
      ['too long', 'INVE'],
      ['not letters or digits', 'IN:']
    ])('throws when the config is provided with a code that is %s', (_label, appCode) => {
      expect(() => provideAppConfig({ appName: 'Inventory', appCode })).toThrow(
        `App code "${appCode}" is invalid`
      );
    });

    it('throws when the config is provided with no usable code and an app name without letters', () => {
      expect(() => provideAppConfig({ appName: '!!' })).toThrow('App code "" is invalid');
    });
  });

  describe('api', () => {
    it('defaults to no base URL and no path prefix', () => {
      const config = resolveConfig({ appName: 'Inventory' });

      expect(config.api).toEqual({ baseUrl: null, pathPrefix: null });
    });

    it('removes a trailing slash from the base URL', () => {
      const config = resolveConfig({
        appName: 'Inventory',
        api: { baseUrl: 'https://api.example.com/', pathPrefix: null }
      });

      expect(config.api.baseUrl).toBe('https://api.example.com');
    });

    it('removes every trailing slash from the base URL', () => {
      const config = resolveConfig({
        appName: 'Inventory',
        api: { baseUrl: 'https://api.example.com//', pathPrefix: null }
      });

      expect(config.api.baseUrl).toBe('https://api.example.com');
    });

    it('keeps a base URL that has no trailing slash as given', () => {
      const config = resolveConfig({
        appName: 'Inventory',
        api: { baseUrl: 'http://localhost:5121', pathPrefix: null }
      });

      expect(config.api.baseUrl).toBe('http://localhost:5121');
    });

    it('leaves an empty base URL unset', () => {
      const config = resolveConfig({
        appName: 'Inventory',
        api: { baseUrl: '', pathPrefix: null }
      });

      expect(config.api.baseUrl).toBeNull();
    });

    it.each([
      ['a relative path', '/api'],
      ['a non-HTTP scheme', 'ftp://api.example.com'],
      ['text that is not a URL', 'not a url']
    ])('throws when the config is provided for a base URL that is %s', (_label, baseUrl) => {
      expect(() =>
        provideAppConfig({ appName: 'Inventory', api: { baseUrl, pathPrefix: null } })
      ).toThrow(`API base URL "${baseUrl}" is invalid`);
    });

    it.each([
      ['api', '/api'],
      ['/api', '/api'],
      ['/api/', '/api'],
      ['api/', '/api'],
      ['//api//', '/api'],
      ['/v1/api/', '/v1/api']
    ])('normalizes the path prefix "%s" to "%s"', (pathPrefix, expected) => {
      const config = resolveConfig({
        appName: 'Inventory',
        api: { baseUrl: null, pathPrefix }
      });

      expect(config.api.pathPrefix).toBe(expected);
    });

    it.each(['/', '//'])('leaves a path prefix of "%s" unset', pathPrefix => {
      const config = resolveConfig({
        appName: 'Inventory',
        api: { baseUrl: null, pathPrefix }
      });

      expect(config.api.pathPrefix).toBeNull();
    });

    it('leaves an empty path prefix unset', () => {
      const config = resolveConfig({
        appName: 'Inventory',
        api: { baseUrl: null, pathPrefix: '' }
      });

      expect(config.api.pathPrefix).toBeNull();
    });
  });

  describe('release', () => {
    it('defaults to no release', () => {
      const config = resolveConfig({ appName: 'Inventory' });

      expect(config.release).toBeNull();
    });

    it('keeps a release that is given', () => {
      const config = resolveConfig({ appName: 'Inventory', release: releaseFixture });

      expect(config.release).toEqual(releaseFixture);
    });
  });

  describe('freezing', () => {
    it('freezes the config', () => {
      const config = resolveConfig({ appName: 'Inventory' });

      expect(Object.isFrozen(config)).toBe(true);
    });

    it('freezes the api config', () => {
      const config = resolveConfig({ appName: 'Inventory' });

      expect(Object.isFrozen(config.api)).toBe(true);
    });

    it('freezes the release without freezing the caller’s object', () => {
      const release = { ...releaseFixture };

      const config = resolveConfig({ appName: 'Inventory', release });

      expect(Object.isFrozen(config.release)).toBe(true);
      expect(Object.isFrozen(release)).toBe(false);
    });

    it('rejects a change to the config', () => {
      const config = resolveConfig({ appName: 'Inventory' }) as { appName: string };

      expect(() => {
        config.appName = 'Changed';
      }).toThrow(TypeError);
    });
  });

  it('keeps the app name as given', () => {
    const config = resolveConfig({ appName: "Gamer's Source" });

    expect(config.appName).toBe("Gamer's Source");
  });

  it("provides each feature's providers", () => {
    const FEATURE_TOKEN = new InjectionToken<string>('FEATURE_TOKEN');
    const feature: AppConfigFeature = {
      kind: AppConfigFeatureKind.ReleaseManifest,
      providers: [{ provide: FEATURE_TOKEN, useValue: 'from-feature' }]
    };

    resolveConfig({ appName: 'Inventory' }, feature);

    expect(TestBed.inject(FEATURE_TOKEN)).toBe('from-feature');
  });
});
