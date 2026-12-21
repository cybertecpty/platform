import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { AppConfigFeatureKind } from './app-config-feature';
import { provideAppConfig } from './provide-app-config';
import { withAppNameTitles } from './with-app-name-titles';

describe('withAppNameTitles', () => {
  const setUp = (routes: Parameters<typeof provideRouter>[0]) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideAppConfig({ appName: "Gamer's Source" }, withAppNameTitles())
      ]
    });

    return { router: TestBed.inject(Router), title: TestBed.inject(Title) };
  };

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('is an AppNameTitles feature', () => {
    expect(withAppNameTitles().kind).toBe(AppConfigFeatureKind.AppNameTitles);
  });

  it('follows the route title with the app name', async () => {
    const { router, title } = setUp([{ path: 'games', title: 'Games', children: [] }]);

    await router.navigateByUrl('/games');

    expect(title.getTitle()).toBe("Games | Gamer's Source");
  });

  it('uses the app name alone for a route with no title', async () => {
    const { router, title } = setUp([{ path: 'games', children: [] }]);

    await router.navigateByUrl('/games');

    expect(title.getTitle()).toBe("Gamer's Source");
  });

  it('uses the title a resolver function returns', async () => {
    const { router, title } = setUp([{ path: 'games', title: () => 'Resolved', children: [] }]);

    await router.navigateByUrl('/games');

    expect(title.getTitle()).toBe("Resolved | Gamer's Source");
  });

  it('uses the title of the deepest route that sets one', async () => {
    const { router, title } = setUp([
      {
        path: 'games',
        title: 'Games',
        children: [{ path: 'detail', title: 'Detail', children: [] }]
      }
    ]);

    await router.navigateByUrl('/games/detail');

    expect(title.getTitle()).toBe("Detail | Gamer's Source");
  });
});
