import { assertInInjectionContext, inject } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';

/**
 * Registers SVG icons, keyed by the name that `<mat-icon svgIcon>` uses. Call it in an injection
 * context. The markup is trusted as-is.
 */
export function registerMatSvgIcons(icons: Record<string, string>): void {
  assertInInjectionContext(registerMatSvgIcons);

  const domSanitizer = inject(DomSanitizer);
  const matIconRegistry = inject(MatIconRegistry);

  for (const [iconName, svg] of Object.entries(icons)) {
    matIconRegistry.addSvgIconLiteral(iconName, domSanitizer.bypassSecurityTrustHtml(svg));
  }
}
