import { TestBed } from '@angular/core/testing';
import { MAT_CARD_CONFIG } from '@angular/material/card';
import { MAT_DIALOG_DEFAULT_OPTIONS } from '@angular/material/dialog';
import { provideMaterial } from './provide-material';
import { withMatCardOpts, withMatDialogOpts } from './with-mat-opts';

describe('provideMaterial', () => {
  it('adds the providers of every feature it is given', () => {
    TestBed.configureTestingModule({
      providers: [
        provideMaterial(
          withMatCardOpts({ appearance: 'outlined' }),
          withMatDialogOpts({ autoFocus: false })
        )
      ]
    });

    expect(TestBed.inject(MAT_CARD_CONFIG)).toEqual({ appearance: 'outlined' });
    expect(TestBed.inject(MAT_DIALOG_DEFAULT_OPTIONS)).toMatchObject({ autoFocus: false });
  });

  it('configures nothing without a feature', () => {
    TestBed.configureTestingModule({ providers: [provideMaterial()] });

    expect(TestBed.inject(MAT_CARD_CONFIG, null, { optional: true })).toBeNull();
  });
});
