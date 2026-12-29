import { vi } from 'vitest';
import { dryRunEnabled, isInteractive, verboseEnabled } from './env';

describe('isInteractive', () => {
  const isTTY = process.stdout.isTTY;

  afterEach(() => {
    process.stdout.isTTY = isTTY;
    vi.unstubAllEnvs();
  });

  it.each([
    { interactive: 'true', tty: true, ci: 'false', expected: true },
    { interactive: 'false', tty: true, ci: 'false', expected: false },
    { interactive: 'true', tty: false, ci: 'false', expected: false },
    { interactive: 'true', tty: true, ci: 'true', expected: false }
  ])(
    'returns $expected with NX_INTERACTIVE=$interactive, a TTY of $tty and CI=$ci',
    ({ interactive, tty, ci, expected }) => {
      vi.stubEnv('NX_INTERACTIVE', interactive);
      vi.stubEnv('CI', ci);
      process.stdout.isTTY = tty;

      expect(isInteractive()).toBe(expected);
    }
  );

  it('returns false when stdout does not say whether it is a TTY', () => {
    vi.stubEnv('NX_INTERACTIVE', 'true');
    vi.stubEnv('CI', 'false');
    // Node leaves `isTTY` undefined on a pipe, though its type says `boolean`.
    process.stdout.isTTY = undefined as unknown as boolean;

    expect(isInteractive()).toBe(false);
  });
});

describe('env', () => {
  const ENV_KEYS = ['NX_DRY_RUN', 'NX_VERBOSE_LOGGING'] as const;
  const saved: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};

  beforeEach(() => {
    for (const key of ENV_KEYS) {
      saved[key] = process.env[key];
      delete process.env[key];
    }
  });

  afterEach(() => {
    for (const key of ENV_KEYS) {
      const value = saved[key];

      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  describe.each([
    ['dryRunEnabled', 'NX_DRY_RUN', dryRunEnabled],
    ['verboseEnabled', 'NX_VERBOSE_LOGGING', verboseEnabled]
  ] as const)('%s', (_label, envVar, predicate) => {
    it(`returns true when ${envVar} is exactly "true"`, () => {
      process.env[envVar] = 'true';

      expect(predicate()).toBe(true);
    });

    // Nx's generate middleware writes "false"/"undefined" when the flag is absent;
    // anything but the exact string "true" must read as off.
    it.each(['false', 'undefined', '1', 'TRUE', ' true '])(
      `returns false when ${envVar} is "%s"`,
      value => {
        process.env[envVar] = value;

        expect(predicate()).toBe(false);
      }
    );

    it(`returns false when ${envVar} is unset`, () => {
      delete process.env[envVar];

      expect(predicate()).toBe(false);
    });

    it('is not affected by the other flag being set', () => {
      const otherVar = ENV_KEYS.find(key => key !== envVar) as string;
      process.env[otherVar] = 'true';

      expect(predicate()).toBe(false);
    });
  });
});
