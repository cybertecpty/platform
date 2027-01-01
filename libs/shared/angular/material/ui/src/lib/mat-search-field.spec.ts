import { inputBinding, outputBinding, signal, type Binding } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import {
  MAT_FORM_FIELD_DEFAULT_OPTIONS,
  type MatFormFieldAppearance
} from '@angular/material/form-field';
import { MatSearchField } from './mat-search-field';

let fixture: ComponentFixture<MatSearchField>;

const render = (...bindings: Binding[]) => {
  fixture = TestBed.createComponent(MatSearchField, { bindings });
  fixture.detectChanges();
};

/** Renders the field as a page that binds the term both ways. */
const renderPage = (initialTerm = '') => {
  const term = signal(initialTerm);
  const emitted: string[] = [];
  render(
    inputBinding('term', term),
    outputBinding<string>('termChange', value => {
      emitted.push(value);
      term.set(value);
    })
  );
  return { term, emitted };
};

const query = <T extends Element>(selector: string) =>
  (fixture.nativeElement as HTMLElement).querySelector<T>(selector);

const input = () => query<HTMLInputElement>('input')!;

const clearButton = () => query<HTMLButtonElement>('button[aria-label="Clear"]');

const type = (text: string) => {
  input().value = text;
  input().dispatchEvent(new Event('input'));
  fixture.detectChanges();
};

const pressEnter = () => {
  input().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  fixture.detectChanges();
};

const pause = (ms = 300) => {
  vi.advanceTimersByTime(ms);
  fixture.detectChanges();
};

describe('MatSearchField', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('emits the typed term after a 300 ms pause in typing', () => {
    const { emitted } = renderPage();

    type('ze');
    pause(299);
    type('zel');
    pause(299);
    expect(emitted).toEqual([]);

    pause(1);
    expect(emitted).toEqual(['zel']);
  });

  it('emits the term at once on Enter, and not again after the pause', () => {
    const { emitted } = renderPage();

    type('zelda');
    pressEnter();
    expect(emitted).toEqual(['zelda']);

    pause();
    expect(emitted).toEqual(['zelda']);
  });

  it('emits an empty term at once on clearing, and drops the pending one', () => {
    const { emitted } = renderPage();
    type('zelda');
    pause();
    type('zelda 2');

    clearButton()!.click();
    fixture.detectChanges();

    expect(emitted).toEqual(['zelda', '']);
    expect(input().value).toBe('');
    expect(document.activeElement).toBe(input());

    pause();
    expect(emitted).toEqual(['zelda', '']);
  });

  it('removes leading and trailing spaces without changing what is shown', () => {
    const { emitted } = renderPage();

    type('  zelda ');
    pause();

    expect(emitted).toEqual(['zelda']);
    expect(input().value).toBe('  zelda ');
  });

  it('emits an empty term for fewer than two characters, and keeps the typed text', () => {
    const { emitted } = renderPage();
    type('ze');
    pause();

    type(' z ');
    pause();

    expect(emitted).toEqual(['ze', '']);
    expect(input().value).toBe(' z ');
  });

  it('does not emit the same term twice in a row', () => {
    const { emitted } = renderPage();
    type('zelda');
    pause();

    type('zelda ');
    pause();
    pressEnter();

    expect(emitted).toEqual(['zelda']);
  });

  it('emits a term again when it is retyped after the page emptied the field', () => {
    const { term, emitted } = renderPage();
    type('zelda');
    pause();

    term.set('');
    fixture.detectChanges();
    type('zelda');
    pause();

    expect(emitted).toEqual(['zelda', 'zelda']);
  });

  it('shows a term the page sets as given, and does not send it back', () => {
    const { term, emitted } = renderPage(' a ');
    expect(input().value).toBe(' a ');

    term.set('b');
    fixture.detectChanges();
    pause();

    expect(input().value).toBe('b');
    expect(emitted).toEqual([]);
  });

  it('drops a pending term when the page replaces the text', () => {
    const { term, emitted } = renderPage();
    type('zelda');

    term.set('mario');
    fixture.detectChanges();
    pause();

    expect(input().value).toBe('mario');
    expect(emitted).toEqual([]);
  });

  it('shows the clear button only when there is text', () => {
    renderPage();
    expect(clearButton()).toBeNull();

    type('z');

    expect(clearButton()).not.toBeNull();
  });

  it('labels the field "Search" unless the page gives a label', () => {
    render();
    expect(query('mat-label')!.textContent).toBe('Search');

    render(inputBinding('label', () => 'Find a game'));
    expect(query('mat-label')!.textContent).toBe('Find a game');
  });

  it('limits typing to 100 characters unless the page sets another limit', () => {
    render();
    expect(input().maxLength).toBe(100);

    render(inputBinding('maxLength', () => 20));
    expect(input().maxLength).toBe(20);
  });

  it("follows the app's appearance unless the page sets one", () => {
    TestBed.configureTestingModule({
      providers: [{ provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { appearance: 'outline' } }]
    });
    const hasAppearance = (appearance: MatFormFieldAppearance) =>
      query(`.mat-form-field-appearance-${appearance}`) !== null;

    render();
    expect(hasAppearance('outline')).toBe(true);

    render(inputBinding('appearance', () => 'fill'));
    expect(hasAppearance('fill')).toBe(true);
  });

  it('registers its own icons', () => {
    renderPage();
    type('z');

    const icons = (fixture.nativeElement as HTMLElement).querySelectorAll('mat-icon svg');

    expect(icons).toHaveLength(2);
  });
});
