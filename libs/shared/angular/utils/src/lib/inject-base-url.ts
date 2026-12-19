import { DOCUMENT } from '@angular/common';
import { inject } from '@angular/core';

/**
 * Returns the document's base URL: `document.baseURI`, which follows `<base href>` and falls back
 * to the page address. Resolve app-relative URLs against it so an app served under a sub-path
 * stays under that path. Call it in an injection context.
 */
export function injectBaseUrl(): URL {
  return new URL(inject(DOCUMENT).baseURI);
}
