import { EnvironmentInjector, runInInjectionContext } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatIconRegistry } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { registerMatSvgIcons } from './register-mat-svg-icons';

const getIcon = (iconName: string) =>
  firstValueFrom(TestBed.inject(MatIconRegistry).getNamedSvgIcon(iconName));

const register = (icons: Record<string, string>) => {
  runInInjectionContext(TestBed.inject(EnvironmentInjector), () => {
    registerMatSvgIcons(icons);
  });
};

describe('registerMatSvgIcons', () => {
  it('registers every icon under its name', async () => {
    register({ home: '<svg id="home-svg"></svg>', search: '<svg id="search-svg"></svg>' });

    expect((await getIcon('home')).id).toBe('home-svg');
    expect((await getIcon('search')).id).toBe('search-svg');
  });

  it('lets the last registration of a name win', async () => {
    register({ home: '<svg id="first-svg"></svg>' });
    register({ home: '<svg id="last-svg"></svg>' });

    expect((await getIcon('home')).id).toBe('last-svg');
  });
});
