import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { injectBaseUrl } from './inject-base-url';

describe('injectBaseUrl', () => {
  const baseUrlFor = (baseURI: string): URL => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: DOCUMENT, useValue: { baseURI } }]
    });

    return TestBed.runInInjectionContext(injectBaseUrl);
  };

  it('returns the document base URI as a URL', () => {
    expect(baseUrlFor('https://app.example.test:4200/')).toEqual(
      new URL('https://app.example.test:4200/')
    );
  });

  it('keeps the sub-path of a base href', () => {
    expect(baseUrlFor('https://app.example.test/apps/gamers/').pathname).toBe('/apps/gamers/');
  });
});
