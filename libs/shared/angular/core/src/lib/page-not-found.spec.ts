import { TestBed } from '@angular/core/testing';
import { PageNotFound } from './page-not-found';

describe('PageNotFound', () => {
  let element: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PageNotFound]
    }).compileComponents();

    const fixture = TestBed.createComponent(PageNotFound);
    await fixture.whenStable();
    element = fixture.nativeElement as HTMLElement;
  });

  it('shows the page not found heading', () => {
    expect(element.querySelector('h1')?.textContent).toBe('Page not found');
  });

  it('explains that the page does not exist', () => {
    expect(element.querySelector('p')?.textContent).toBe(
      'Sorry, the page you are looking for does not exist.'
    );
  });
});
