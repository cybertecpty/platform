#!/usr/bin/env node
'use strict';

// PreToolUse hook (Bash | PowerShell): denies `nx reset`. Every worktree shares the main clone's
// Nx cache, and a reset that deletes the cache but not its database leaves builds that report a
// cache hit and restore nothing (docs/agents/conventions.md §5).
//
// Reads the hook payload on stdin, prints a PreToolUse decision on stdout.

const { stripLiterals } = require('./guard-bot-identity.cjs');

const NX_RESET = /\bnx(?:\.cmd|@[\w.-]+)?(?:\s+-\S+)*\s+(?:reset|clear-cache)\b([^;&|\n]*)/g;

/** Whether the flags of an `nx reset` leave the cache and its database alone. */
function isDaemonOnly(flags) {
  return /--only-?daemon\b/i.test(flags) && !/--only-?(cache|workspace-?data)\b/i.test(flags);
}

/**
 * Decides whether a shell command may run.
 * @param {string} command the Bash / PowerShell command
 * @returns {{ decision: 'allow' | 'deny', reason?: string }}
 */
function evaluate(command) {
  const resets = [...stripLiterals(command).matchAll(NX_RESET)];
  if (resets.every(([, flags]) => isDaemonOnly(flags))) return { decision: 'allow' };
  return {
    decision: 'deny',
    reason:
      '`nx reset` can delete the Nx cache that all worktrees share and keep its database, so later ' +
      'builds restore nothing. Run `pnpm clean:nx` from the main clone instead (docs/agents/conventions.md §5).'
  };
}

function main() {
  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => (input += chunk));
  process.stdin.on('end', () => {
    const command = JSON.parse(input).tool_input?.command;
    if (typeof command !== 'string') return;

    const { decision, reason } = evaluate(command);
    if (decision === 'allow') return;
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: decision,
          permissionDecisionReason: reason
        }
      })
    );
  });
}

if (require.main === module) main();

module.exports = { evaluate };
