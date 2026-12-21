import type { Route } from '@angular/router';
import { PageNotFound } from '@cybertecpty/angular-core';

export const appRoutes: Route[] = [
  // IMPORTANT: leave this route last
  {
    path: '**',
    pathMatch: 'full',
    component: PageNotFound,
    title: 'Page not found'
  }
];
