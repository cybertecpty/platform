#!/usr/bin/env node
'use strict';

// PreToolUse hook (Bash | PowerShell): enforces the bot PR flow from
// docs/agents/conventions.md §1 so it doesn't rely on the agent remembering it.
//
// - `git push origin ...` is denied: agent pushes go through the `cybertec-bot` remote.
// - Bot-owned `gh pr` writes (create, merge, comment, edit, close, reopen, ready) are
//   denied unless `gh` is on `cybertec-bot`, or the same command switches to it first.
//
// Reads the hook payload on stdin, prints a PreToolUse decision on stdout. Anything it
// doesn't recognise is allowed through untouched. Set CLAUDE_BOT_GUARD=off to bypass.

const { execFileSync } = require('node:child_process');

const BOT_ACCOUNT = 'cybertec-bot';
const GH_PR_WRITE = /\bgh\s+pr\s+(create|merge|comment|edit|close|reopen|ready)\b/;
const GH_SWITCH_TO_BOT = new RegExp(
  `\\bgh\\s+auth\\s+switch\\b[^;&|\\n]*--user[\\s=]+${BOT_ACCOUNT}\\b`
);
// Any option before `push` may take the next word as its value, so no list of those that do is
// needed. A value can't start with `-`, which leaves one way to match and no runaway backtracking.
const GIT_PUSH = /\bgit\s+(?:-\S+\s+(?:[^-\s]\S*\s+)?)*push\b([^;&|\n]*)/g;

// A `#` starts a comment only at the start of a word.
const COMMENT_START = String.raw`(?<![^\s;&|()])#`;

// A quoted string that stays on one line.
const SINGLE_QUOTED_LINE = /'[^'\n]*'/.source;
const DOUBLE_QUOTED_LINE = /"(?:\\.|[^"\\\n])*"/.source;

// One of those strings, or a quote that opens none.
const LINE_STRING_OR_QUOTE = [
  SINGLE_QUOTED_LINE,
  /'(?![^'\n]*')/.source,
  DOUBLE_QUOTED_LINE,
  /"(?!(?:\\.|[^"\\\n])*")/.source
].join('|');

// The rest of the opening line, including the lines a trailing backslash continues it onto. A
// backslash inside a comment continues nothing, and a `#` inside a string starts no comment.
const OPENING_LINE_REST = String.raw`(?:\\(?:\r\n|(?!\r\n)[\s\S])|${LINE_STRING_OR_QUOTE}|(?!${COMMENT_START})[^\\\n'"])*(?:${COMMENT_START}[^\n]*)?`;

// Text that is data, not commands: heredoc bodies, PowerShell here-strings, quoted strings and
// comments. A PR body that mentions `git push origin` must not trip the guard.
const heredoc = tag =>
  String.raw`(?<!<)<<(?!<)-?\s*\\?(?<${tag}Quote>['"]?)(?<${tag}>\w[\w-]*)\k<${tag}Quote>(?<${tag}Rest>${OPENING_LINE_REST})\n(?:[^\n]*\n)*?[^\S\n]*\k<${tag}>[ \t\r]*(?=\n|$)`;

// A string that runs onto more lines must also close where an argument can end. Otherwise one
// misread quote would swallow the commands below it.
const quoted = (quote, lineChar, anyChar) =>
  `${quote}(?:(?:${lineChar})*${quote}|(?:${anyChar})*${quote}(?![^\\s;&|)]))`;

// `$(…)` on one line, whose own quotes don't end the string around it.
const SUBSTITUTION = String.raw`\$\((?:${SINGLE_QUOTED_LINE}|${DOUBLE_QUOTED_LINE}|\\.|[^()'"\\\n])*\)`;
// A heredoc inside a string is taken whole. Each position matches one way only, so an unclosed
// string can't make the search backtrack exponentially.
const NESTED_HEREDOC = String.raw`(?=(?<nested>${heredoc('body')}))\k<nested>`;
const DOUBLE_QUOTED = quoted(
  '"',
  String.raw`${SUBSTITUTION}|\\.|(?!${SUBSTITUTION})[^"\\\n]`,
  String.raw`${NESTED_HEREDOC}|${SUBSTITUTION}|\\[\s\S]|(?!${heredoc('ahead')}|${SUBSTITUTION})[^"\\]`
);

// An escaped quote or `#` outside a string opens nothing.
const ESCAPE = /\\[\s\S]|`["'#]/.source;
const LITERAL = [
  heredoc('bare'),
  /@'\r?\n[\s\S]*?\n'@/.source,
  /@"\r?\n[\s\S]*?\n"@/.source,
  /\$'(?:\\[\s\S]|[^'\\])*'/.source,
  quoted("'", "[^'\\n]", "[^']"),
  // `$"…"` is read like `"…"`.
  String.raw`\$?${DOUBLE_QUOTED}`,
  // Comments, so an apostrophe in one opens no string.
  /<#[\s\S]*?#>/.source,
  String.raw`${COMMENT_START}[^\n]*`
].join('|');

// One pattern, so whichever starts first in the command wins.
const ESCAPE_OR_LITERAL = new RegExp(`(?<escape>${ESCAPE})|${LITERAL}`, 'g');

// A quoted word such as `"origin"` means the same as the bare word, so it has to be matched.
const QUOTED_WORD = /^\$?(["'])([\w./:@-]+)\1$/;

/** Returns what stands in for one match of `ESCAPE_OR_LITERAL`. */
function replaceLiteral(match, { escape, bareRest }) {
  if (escape) return match;
  // The rest of a heredoc's opening line is still command text.
  if (bareRest !== undefined) return `""${stripLiterals(bareRest)}`;
  return QUOTED_WORD.exec(match)?.[2] ?? '""';
}

/**
 * Blanks out heredoc bodies, strings and comments, and unquotes single words, so only command
 * text is matched.
 */
function stripLiterals(command) {
  return command.replace(ESCAPE_OR_LITERAL, (match, ...args) => replaceLiteral(match, args.at(-1)));
}

/**
 * Whether any word of a `git push` argument string is `origin`. The remote's position isn't worked
 * out, since that needs to know which options take a value.
 */
function namesOrigin(args) {
  return args.split(/\s+/).includes('origin');
}

/**
 * Decides whether a shell command may run.
 * @param {string} command the Bash / PowerShell command
 * @param {() => string | undefined} getActiveAccount lazily resolves the active gh account
 * @returns {{ decision: 'allow' | 'deny' | 'ask', reason?: string }}
 */
function evaluate(rawCommand, getActiveAccount) {
  const command = stripLiterals(rawCommand);
  for (const match of command.matchAll(GIT_PUSH)) {
    if (namesOrigin(match[1])) {
      return {
        decision: 'deny',
        reason:
          'Agent pushes go through the `cybertec-bot` remote, never `origin` ' +
          '(docs/agents/conventions.md §1). Use `git push cybertec-bot {branch}`.'
      };
    }
  }

  const write = GH_PR_WRITE.exec(command);
  if (!write) return { decision: 'allow' };

  const switchToBot = GH_SWITCH_TO_BOT.exec(command);
  if (switchToBot && switchToBot.index < write.index) return { decision: 'allow' };

  const account = getActiveAccount();
  if (account === BOT_ACCOUNT) return { decision: 'allow' };
  if (account === undefined) {
    return {
      decision: 'ask',
      reason: `Could not read the active gh account; \`gh pr ${write[1]}\` must run as ${BOT_ACCOUNT}.`
    };
  }
  return {
    decision: 'deny',
    reason:
      `\`gh pr ${write[1]}\` must run as ${BOT_ACCOUNT}, but gh is on ${account}. ` +
      `Run \`gh auth switch --user ${BOT_ACCOUNT}\` first (docs/agents/conventions.md §1).`
  };
}

/** Reads the active github.com account from `gh auth status`, or undefined. */
function activeGhAccount() {
  try {
    const out = execFileSync('gh', ['auth', 'status', '--active', '--hostname', 'github.com'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 10_000
    });
    return /account\s+(\S+)/.exec(out)?.[1];
  } catch {
    return undefined;
  }
}

function main() {
  if (process.env.CLAUDE_BOT_GUARD === 'off') return;

  let input = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => (input += chunk));
  process.stdin.on('end', () => {
    const command = JSON.parse(input).tool_input?.command;
    if (typeof command !== 'string') return;

    const { decision, reason } = evaluate(command, activeGhAccount);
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

module.exports = { evaluate, stripLiterals };
