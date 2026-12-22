import type { Route } from '@angular/router';
import { PageNotFound } from '@cybertecpty/angular-core';

export const appRoutes: Route[] = [
  // Keeps `/` from matching the wildcard until the app has a home page.
  {
    path: '',
    pathMatch: 'full',
    children: []
  },
  // IMPORTANT: leave this route last
  {
    path: '**',
    pathMatch: 'full',
    component: PageNotFound,
    title: 'Page not found'
  }
];
