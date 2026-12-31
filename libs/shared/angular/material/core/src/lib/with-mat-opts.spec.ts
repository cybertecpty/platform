import type { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_CARD_CONFIG } from '@angular/material/card';
import { MAT_DIALOG_DEFAULT_OPTIONS } from '@angular/material/dialog';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { MAT_PAGINATOR_DEFAULT_OPTIONS } from '@angular/material/paginator';
import { MAT_PROGRESS_BAR_DEFAULT_OPTIONS } from '@angular/material/progress-bar';
import { MAT_SNACK_BAR_DEFAULT_OPTIONS } from '@angular/material/snack-bar';
import type { MaterialFeature } from './material-feature';
import { MaterialFeatureKind } from './material-feature';
import { provideMaterial } from './provide-material';
import {
  withMatCardOpts,
  withMatDialogOpts,
  withMatFormFieldOpts,
  withMatPaginatorOpts,
  withMatProgressBarOpts,
  withMatSnackBarOpts
} from './with-mat-opts';

const injectConfigured = (feature: MaterialFeature, token: InjectionToken<unknown>) => {
  TestBed.configureTestingModule({ providers: [provideMaterial(feature)] });

  return TestBed.inject(token);
};

describe('withMatCardOpts', () => {
  it('provides the options as the card config', () => {
    const feature = withMatCardOpts({ appearance: 'outlined' });

    expect(feature.kind).toBe(MaterialFeatureKind.CardOpts);
    expect(injectConfigured(feature, MAT_CARD_CONFIG)).toEqual({ appearance: 'outlined' });
  });
});

describe('withMatDialogOpts', () => {
  it('provides the options over the dialog config defaults', () => {
    const feature = withMatDialogOpts({ width: '100%' });

    expect(feature.kind).toBe(MaterialFeatureKind.DialogOpts);
    expect(injectConfigured(feature, MAT_DIALOG_DEFAULT_OPTIONS)).toMatchObject({
      width: '100%',
      role: 'dialog',
      restoreFocus: true
    });
  });
});

describe('withMatFormFieldOpts', () => {
  it('provides the options as the form field defaults', () => {
    const feature = withMatFormFieldOpts({ appearance: 'outline' });

    expect(feature.kind).toBe(MaterialFeatureKind.FormFieldOpts);
    expect(injectConfigured(feature, MAT_FORM_FIELD_DEFAULT_OPTIONS)).toEqual({
      appearance: 'outline'
    });
  });
});

describe('withMatPaginatorOpts', () => {
  it('provides the options as the paginator defaults', () => {
    const feature = withMatPaginatorOpts({ pageSize: 10 });

    expect(feature.kind).toBe(MaterialFeatureKind.PaginatorOpts);
    expect(injectConfigured(feature, MAT_PAGINATOR_DEFAULT_OPTIONS)).toEqual({ pageSize: 10 });
  });
});

describe('withMatProgressBarOpts', () => {
  it('provides the options as the progress bar defaults', () => {
    const feature = withMatProgressBarOpts({ mode: 'indeterminate' });

    expect(feature.kind).toBe(MaterialFeatureKind.ProgressBarOpts);
    expect(injectConfigured(feature, MAT_PROGRESS_BAR_DEFAULT_OPTIONS)).toEqual({
      mode: 'indeterminate'
    });
  });
});

describe('withMatSnackBarOpts', () => {
  it('provides the options as the snack bar defaults', () => {
    const feature = withMatSnackBarOpts({ duration: 3000 });

    expect(feature.kind).toBe(MaterialFeatureKind.SnackBarOpts);
    expect(injectConfigured(feature, MAT_SNACK_BAR_DEFAULT_OPTIONS)).toEqual({ duration: 3000 });
  });
});
