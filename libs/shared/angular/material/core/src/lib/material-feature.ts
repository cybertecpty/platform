import type { AngularProviderFeature } from '@cybertecpty/angular-utils';

export type MaterialFeature<T extends MaterialFeatureKind = MaterialFeatureKind> =
  AngularProviderFeature<T>;

/**
 * Discriminates the Material features that `provideMaterial` accepts.
 */
export enum MaterialFeatureKind {
  CardOpts = 'CardOpts',
  DialogOpts = 'DialogOpts',
  FormFieldOpts = 'FormFieldOpts',
  PaginatorOpts = 'PaginatorOpts',
  ProgressBarOpts = 'ProgressBarOpts',
  SnackBarOpts = 'SnackBarOpts',
  SvgIcons = 'SvgIcons'
}
