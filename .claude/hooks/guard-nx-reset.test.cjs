'use strict';

// Run with `node --test .claude/hooks/*.test.cjs`.

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { evaluate } = require('./guard-nx-reset.cjs');

const decision = command => evaluate(command).decision;

describe('evaluate', () => {
  it('allows other nx commands and the clean scripts', () => {
    assert.equal(decision('pnpm exec nx build utils'), 'allow');
    assert.equal(decision('pnpm clean:nx'), 'allow');
    assert.equal(decision('git reset --hard'), 'allow');
  });

  it('denies nx reset through each package runner, with or without flags', () => {
    for (const command of [
      'nx reset',
      'pnpm nx reset',
      'pnpm exec nx reset >/dev/null 2>&1',
      'npx nx reset --only-cache',
      'npx nx@latest reset',
      'nx.cmd reset',
      'pnpm exec nx --verbose reset',
      'pnpm exec nx clear-cache',
      'pnpm exec nx reset --only-workspace-data',
      'cd ../platform-x && pnpm exec nx reset; pnpm exec nx build utils'
    ]) {
      assert.equal(decision(command), 'deny', command);
    }
  });

  it('points at the clean script and the conventions section', () => {
    const { reason } = evaluate('nx reset');
    assert.match(reason, /pnpm clean:nx/);
    assert.match(reason, /§5/);
    assert.match(reason, /from the main clone/);
  });

  it('allows a reset of the daemon only', () => {
    assert.equal(decision('pnpm exec nx reset --only-daemon'), 'allow');
  });

  it('judges each reset in a command on its own flags', () => {
    assert.equal(decision('nx reset --only-daemon; nx reset'), 'deny');
    assert.equal(decision('nx reset --only-daemon --only-cache'), 'deny');
  });

  it('sees a reset between double-quoted apostrophes', () => {
    assert.equal(decision(`echo "don't"; nx reset; echo "can't"`), 'deny');
  });

  it('allows a multi-line message that mentions nx reset', () => {
    assert.equal(decision('git commit -m "docs: caches\n\nnever run nx reset here"'), 'allow');
  });

  it('allows a command that only mentions nx reset', () => {
    assert.equal(decision('git commit -m "docs: never run nx reset"'), 'allow');
    assert.equal(decision("git grep -n 'nx reset'"), 'allow');
  });
});
