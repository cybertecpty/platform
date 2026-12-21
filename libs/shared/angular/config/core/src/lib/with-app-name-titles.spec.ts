import { TestBed } from '@angular/core/testing';
import { TitleStrategy } from '@angular/router';
import { AppConfigFeatureKind } from './app-config-feature';
import { AppNameTitleStrategy } from './app-name-title-strategy';
import { provideAppConfig } from './provide-app-config';
import { withAppNameTitles } from './with-app-name-titles';

describe('withAppNameTitles', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('is an AppNameTitles feature', () => {
    expect(withAppNameTitles().kind).toBe(AppConfigFeatureKind.AppNameTitles);
  });

  it('replaces the router title strategy', () => {
    TestBed.configureTestingModule({
      providers: [provideAppConfig({ appName: 'Test App' }, withAppNameTitles())]
    });

    expect(TestBed.inject(TitleStrategy)).toBeInstanceOf(AppNameTitleStrategy);
  });
});
