import { createEnvironmentInjector, EnvironmentInjector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MatIconRegistry } from '@angular/material/icon';
import { firstValueFrom } from 'rxjs';
import { MaterialFeatureKind } from './material-feature';
import { provideMaterial } from './provide-material';
import { withMatSvgIcons } from './with-mat-svg-icons';

const getIcon = (iconName: string) =>
  firstValueFrom(TestBed.inject(MatIconRegistry).getNamedSvgIcon(iconName));

describe('withMatSvgIcons', () => {
  it('registers every icon under its name', async () => {
    const feature = withMatSvgIcons({
      home: '<svg id="home-svg"></svg>',
      search: '<svg id="search-svg"></svg>'
    });
    TestBed.configureTestingModule({ providers: [provideMaterial(feature)] });

    expect(feature.kind).toBe(MaterialFeatureKind.SvgIcons);
    expect((await getIcon('home')).id).toBe('home-svg');
    expect((await getIcon('search')).id).toBe('search-svg');
  });

  it('registers icons provided to a child environment injector', async () => {
    createEnvironmentInjector(
      [provideMaterial(withMatSvgIcons({ lazy: '<svg id="lazy-svg"></svg>' }))],
      TestBed.inject(EnvironmentInjector)
    );

    expect((await getIcon('lazy')).id).toBe('lazy-svg');
  });
});
