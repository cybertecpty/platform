import { ViewportRuler } from '@angular/cdk/scrolling';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { ActiveBreakpoint, provideMediaBreakpoints, ViewportStore } from './viewport-store';

describe('ViewportStore', () => {
  let size: { width: number; height: number };
  let change: Subject<Event>;

  const setup = (providers: unknown[] = []) => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ViewportRuler,
          useValue: { getViewportSize: () => size, change: () => change }
        },
        ...(providers as never[])
      ]
    });
    return TestBed.inject(ViewportStore);
  };

  const resize = (width: number, height: number) => {
    size = { width, height };
    change.next(new Event('resize'));
  };

  beforeEach(() => {
    size = { width: 500, height: 300 };
    change = new Subject();
  });

  it('reads the initial size', () => {
    const store = setup();
    expect(store.size()).toEqual({ width: 500, height: 300 });
    expect(store.ready()).toBe(true);
    expect(store.activeBreakpoint()).toBe('base');
    expect(store.isBase()).toBe(true);
    expect(store.aspectRatio()).toBe(500 / 300);
    expect(store.orientation()).toBe('landscape');
  });

  it('is not ready at 0x0 (as on the server)', () => {
    size = { width: 0, height: 0 };
    const store = setup();
    expect(store.ready()).toBe(false);
    expect(store.aspectRatio()).toBe(0);
    expect(store.isBase()).toBe(true);
  });

  it('updates when the ruler emits', () => {
    const store = setup();
    resize(640, 400);
    expect(store.width()).toBe(640);
    expect(store.isSm()).toBe(true);
    expect(store.isMd()).toBe(false);
  });

  it('reports portrait when taller than wide', () => {
    const store = setup();
    resize(300, 500);
    expect(store.orientation()).toBe('portrait');
  });

  it.each<[number, ActiveBreakpoint]>([
    [639, 'base'],
    [640, 'sm'],
    [768, 'md'],
    [1024, 'lg'],
    [1280, 'xl'],
    [1536, '2xl']
  ])('resolves width %i to %s', (width, expected) => {
    const store = setup();
    resize(width, 800);
    expect(store.activeBreakpoint()).toBe(expected);
  });

  it('uses overridden breakpoints', () => {
    const store = setup([
      provideMediaBreakpoints({ sm: 100, md: 200, lg: 300, xl: 400, '2xl': 500 })
    ]);
    expect(store.activeBreakpoint()).toBe('2xl');
  });

  it('stops listening when destroyed', () => {
    const store = setup();
    TestBed.resetTestingModule();
    resize(900, 600);
    expect(store.width()).toBe(500);
  });
});
