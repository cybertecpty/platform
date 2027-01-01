import { provideEnvironmentInitializer } from '@angular/core';
import { registerMatSvgIcons } from '@cybertecpty/angular-material-utils';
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
        registerMatSvgIcons(icons);
      })
    ]
  };
}
