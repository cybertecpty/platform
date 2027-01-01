import { Component, inject, input, linkedSignal, model } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import {
  MAT_FORM_FIELD_DEFAULT_OPTIONS,
  MatFormField,
  MatLabel,
  MatPrefix,
  MatSuffix,
  type MatFormFieldAppearance
} from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { registerMatSvgIcons } from '@cybertecpty/angular-material-utils';
import close from '@material-symbols/svg-400/outlined/close.svg' with { loader: 'text' };
import search from '@material-symbols/svg-400/outlined/search.svg' with { loader: 'text' };
import { debounce, of, Subject, timer } from 'rxjs';

const DEBOUNCE_MS = 300;
const MIN_TERM_LENGTH = 2;

interface Edit {
  text: string;
  immediate: boolean;
}

const toTerm = (text: string): string => {
  const trimmed = text.trim();
  return trimmed.length < MIN_TERM_LENGTH ? '' : trimmed;
};

/**
 * A Material field for entering a search term. The term is emitted after a pause in typing, or at
 * once on Enter and on clearing.
 */
@Component({
  selector: 'ct-mat-search-field',
  imports: [MatFormField, MatIcon, MatIconButton, MatInput, MatLabel, MatPrefix, MatSuffix],
  template: `
    <mat-form-field class="w-full" [appearance]="appearance()" subscriptSizing="dynamic">
      <mat-label>{{ label() }}</mat-label>
      <mat-icon matIconPrefix svgIcon="ct-search" />
      <input
        #searchInput
        matInput
        type="text"
        enterkeyhint="search"
        [attr.maxlength]="maxLength()"
        [value]="text()"
        (input)="edit(searchInput.value)"
        (keydown.enter)="edit(searchInput.value, true)"
      />
      @if (text()) {
        <button
          matIconButton
          matIconSuffix
          type="button"
          aria-label="Clear"
          (click)="edit('', true); searchInput.focus()"
        >
          <mat-icon svgIcon="ct-close" />
        </button>
      }
    </mat-form-field>
  `,
  host: { class: 'block' }
})
export class MatSearchField {
  readonly appearance = input<MatFormFieldAppearance>(
    inject(MAT_FORM_FIELD_DEFAULT_OPTIONS, { optional: true })?.appearance ?? 'fill'
  );
  readonly label = input('Search');
  readonly maxLength = input(100);
  readonly term = model('');

  /** Keeps what the user typed when the new term is only its trimmed or emptied form. */
  protected readonly text = linkedSignal<string, string>({
    source: this.term,
    computation: (term, previous) =>
      previous && toTerm(previous.value) === term ? previous.value : term
  });

  private readonly edits = new Subject<Edit>();

  constructor() {
    registerMatSvgIcons({ 'ct-close': close, 'ct-search': search });

    this.edits
      .pipe(
        debounce(({ immediate }) => (immediate ? of(0) : timer(DEBOUNCE_MS))),
        takeUntilDestroyed()
      )
      .subscribe(({ text }) => {
        // The page may have replaced the text while the edit was waiting.
        if (text === this.text()) {
          this.term.set(toTerm(text));
        }
      });
  }

  protected edit(text: string, immediate = false): void {
    this.text.set(text);
    this.edits.next({ text, immediate });
  }
}
