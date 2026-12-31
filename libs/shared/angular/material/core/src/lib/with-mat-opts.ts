import type { MatCardConfig } from '@angular/material/card';
import { MAT_CARD_CONFIG } from '@angular/material/card';
import { MAT_DIALOG_DEFAULT_OPTIONS, MatDialogConfig } from '@angular/material/dialog';
import type { MatFormFieldDefaultOptions } from '@angular/material/form-field';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import type { MatPaginatorDefaultOptions } from '@angular/material/paginator';
import { MAT_PAGINATOR_DEFAULT_OPTIONS } from '@angular/material/paginator';
import type { MatProgressBarDefaultOptions } from '@angular/material/progress-bar';
import { MAT_PROGRESS_BAR_DEFAULT_OPTIONS } from '@angular/material/progress-bar';
import type { MatSnackBarConfig } from '@angular/material/snack-bar';
import { MAT_SNACK_BAR_DEFAULT_OPTIONS } from '@angular/material/snack-bar';
import type { MaterialFeature } from './material-feature';
import { MaterialFeatureKind } from './material-feature';

export type MatCardOptsFeature = MaterialFeature<MaterialFeatureKind.CardOpts>;
export type MatDialogOptsFeature = MaterialFeature<MaterialFeatureKind.DialogOpts>;
export type MatFormFieldOptsFeature = MaterialFeature<MaterialFeatureKind.FormFieldOpts>;
export type MatPaginatorOptsFeature = MaterialFeature<MaterialFeatureKind.PaginatorOpts>;
export type MatProgressBarOptsFeature = MaterialFeature<MaterialFeatureKind.ProgressBarOpts>;
export type MatSnackBarOptsFeature = MaterialFeature<MaterialFeatureKind.SnackBarOpts>;

/**
 * Creates a feature for configuring the default options
 * for the Angular Material card component.
 *
 * @param opts The card options to use.
 * @returns The card options feature.
 * @see MatCardConfig - https://material.angular.dev/components/card/api#MatCardConfig
 *
 * @example
 * ```ts
 * import { withMatCardOpts } from '@cybertecpty/angular-material-core';
 *
 * export const appConfig: ApplicationConfig = {
 *  providers: [
 *     provideMaterial(withMatCardOpts({ appearance: 'outlined' }))
 *  ]
 * }
 * ```
 */
export function withMatCardOpts(opts: MatCardConfig): MatCardOptsFeature {
  return {
    kind: MaterialFeatureKind.CardOpts,
    providers: [
      {
        provide: MAT_CARD_CONFIG,
        useValue: opts
      }
    ]
  };
}

/**
 * Creates a feature for configuring the default options
 * for the Angular Material dialog component.
 *
 * @param opts The dialog options to use.
 * @returns The dialog options feature.
 * @see MatDialogConfig - https://material.angular.dev/components/dialog/api#MatDialogConfig
 *
 * @example
 * ```ts
 * import { withMatDialogOpts } from '@cybertecpty/angular-material-core';
 *
 * export const appConfig: ApplicationConfig = {
 *  providers: [
 *     provideMaterial(withMatDialogOpts({ disableClose: true }))
 *  ]
 * }
 * ```
 */
export function withMatDialogOpts(opts: MatDialogConfig): MatDialogOptsFeature {
  return {
    kind: MaterialFeatureKind.DialogOpts,
    providers: [
      {
        provide: MAT_DIALOG_DEFAULT_OPTIONS,
        // Material uses these in place of its own defaults, so they must be complete.
        useValue: { ...new MatDialogConfig(), ...opts }
      }
    ]
  };
}

/**
 * Creates a feature for configuring the default options
 * for the Angular Material form field component.
 *
 * @param opts The form field options to use.
 * @returns The form field options feature.
 * @see MatFormFieldDefaultOptions - https://material.angular.dev/components/form-field/api#MatFormFieldDefaultOptions
 *
 * @example
 * ```ts
 * import { withMatFormFieldOpts } from '@cybertecpty/angular-material-core';
 *
 * export const appConfig: ApplicationConfig = {
 *  providers: [
 *     provideMaterial(withMatFormFieldOpts({ appearance: 'outline' }))
 *  ]
 * }
 * ```
 */
export function withMatFormFieldOpts(opts: MatFormFieldDefaultOptions): MatFormFieldOptsFeature {
  return {
    kind: MaterialFeatureKind.FormFieldOpts,
    providers: [
      {
        provide: MAT_FORM_FIELD_DEFAULT_OPTIONS,
        useValue: opts
      }
    ]
  };
}

/**
 * Creates a feature for configuring the default options
 * for the Angular Material paginator component.
 *
 * @param opts The paginator options to use.
 * @returns The paginator options feature.
 * @see MatPaginatorDefaultOptions - https://material.angular.dev/components/paginator/api#MatPaginatorDefaultOptions
 *
 * @example
 * ```ts
 * import { withMatPaginatorOpts } from '@cybertecpty/angular-material-core';
 *
 * export const appConfig: ApplicationConfig = {
 *  providers: [
 *     provideMaterial(withMatPaginatorOpts({ pageSize: 10 }))
 *  ]
 * }
 * ```
 */
export function withMatPaginatorOpts(opts: MatPaginatorDefaultOptions): MatPaginatorOptsFeature {
  return {
    kind: MaterialFeatureKind.PaginatorOpts,
    providers: [
      {
        provide: MAT_PAGINATOR_DEFAULT_OPTIONS,
        useValue: opts
      }
    ]
  };
}

/**
 * Creates a feature for configuring the default options
 * for the Angular Material progress bar component.
 *
 * @param opts The progress bar options to use.
 * @returns The progress bar options feature.
 * @see MatProgressBarDefaultOptions - https://material.angular.dev/components/progress-bar/api#MatProgressBarDefaultOptions
 *
 * @example
 * ```ts
 * import { withMatProgressBarOpts } from '@cybertecpty/angular-material-core';
 *
 * export const appConfig: ApplicationConfig = {
 *  providers: [
 *     provideMaterial(withMatProgressBarOpts({ mode: 'indeterminate' }))
 *  ]
 * }
 * ```
 */
export function withMatProgressBarOpts(
  opts: MatProgressBarDefaultOptions
): MatProgressBarOptsFeature {
  return {
    kind: MaterialFeatureKind.ProgressBarOpts,
    providers: [
      {
        provide: MAT_PROGRESS_BAR_DEFAULT_OPTIONS,
        useValue: opts
      }
    ]
  };
}

/**
 * Creates a feature for configuring the default options
 * for the Angular Material snack bar component.
 *
 * @param opts The snackbar options to use.
 * @returns The snackbar options feature.
 * @see MatSnackBarDefaultOptions - https://material.angular.dev/components/snack-bar/api#MatSnackBarDefaultOptions
 *
 * @example
 * ```ts
 * import { withMatSnackBarOpts } from '@cybertecpty/angular-material-core';
 *
 * export const appConfig: ApplicationConfig = {
 *  providers: [
 *     provideMaterial(withMatSnackBarOpts({ duration: 3000 }))
 *  ]
 * }
 * ```
 */
export function withMatSnackBarOpts(opts: MatSnackBarConfig): MatSnackBarOptsFeature {
  return {
    kind: MaterialFeatureKind.SnackBarOpts,
    providers: [
      {
        provide: MAT_SNACK_BAR_DEFAULT_OPTIONS,
        useValue: opts
      }
    ]
  };
}
