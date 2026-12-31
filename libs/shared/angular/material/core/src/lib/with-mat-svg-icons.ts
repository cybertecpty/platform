import { inject, provideEnvironmentInitializer } from '@angular/core';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { MaterialFeatureKind, type MaterialFeature } from './material-feature';

export type MatSvgIconsFeature = MaterialFeature<MaterialFeatureKind.SvgIcons>;

/**
 * Registers SVG icons, keyed by the name that `<mat-icon svgIcon>` uses.
 */
export function withMatSvgIcons(icons: Record<string, string>): MatSvgIconsFeature {
  return {
    kind: MaterialFeatureKind.SvgIcons,
    providers: [
      provideEnvironmentInitializer(() => {
        const domSanitizer = inject(DomSanitizer);
        const matIconRegistry = inject(MatIconRegistry);

        for (const [iconName, svg] of Object.entries(icons)) {
          matIconRegistry.addSvgIconLiteral(iconName, domSanitizer.bypassSecurityTrustHtml(svg));
        }
      })
    ]
  };
}
