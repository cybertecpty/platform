import { Component } from '@angular/core';

@Component({
  host: { class: 'flex-center fill-space flex-col text-center' },
  template: `
      <h1>Page not found</h1>
      <p>Sorry, the page you are looking for does not exist.</p>
  `
})
export class PageNotFound {}
