'use strict';

// Run with `node --test .claude/hooks/*.test.cjs`.

const assert = require('node:assert/strict');
const { describe, it } = require('node:test');
const { evaluate } = require('./guard-bot-identity.cjs');

const asBot = () => 'cybertec-bot';
const asMaintainer = () => 'djmcgrath101';
const unknown = () => undefined;
const unreachable = () => assert.fail('gh account should not be looked up');

describe('evaluate', () => {
  it('allows commands that are neither pushes nor gh pr writes', () => {
    assert.equal(evaluate('git status', unreachable).decision, 'allow');
    assert.equal(evaluate('gh pr view 12 --json state', unreachable).decision, 'allow');
  });

  it('denies an explicit push to origin', () => {
    assert.equal(evaluate('git push origin feat/x', unreachable).decision, 'deny');
    assert.equal(evaluate('git push -u origin HEAD', unreachable).decision, 'deny');
    assert.equal(evaluate('git -C /c/repo push origin x', unreachable).decision, 'deny');
  });

  it('denies a push to origin chained after other commands', () => {
    assert.equal(
      evaluate('git commit -F msg.txt; git push origin x', unreachable).decision,
      'deny'
    );
  });

  it('allows a push to the bot remote or an implicit upstream', () => {
    assert.equal(evaluate('git push cybertec-bot feat/x', unreachable).decision, 'allow');
    assert.equal(
      evaluate('git push --set-upstream cybertec-bot HEAD', unreachable).decision,
      'allow'
    );
    assert.equal(evaluate('git push', unreachable).decision, 'allow');
  });

  it('allows a gh pr write when gh is on the bot account', () => {
    assert.equal(evaluate('gh pr create --base develop', asBot).decision, 'allow');
  });

  it('denies a gh pr write when gh is on the maintainer account', () => {
    const result = evaluate('gh pr merge 12 --auto --squash', asMaintainer);
    assert.equal(result.decision, 'deny');
    assert.match(result.reason, /gh auth switch --user cybertec-bot/);
  });

  it('allows a gh pr write preceded by a switch to the bot in the same command', () => {
    const command = 'gh auth switch --user cybertec-bot; gh pr create --fill';
    assert.equal(evaluate(command, unreachable).decision, 'allow');
  });

  it('does not count a switch that comes after the gh pr write', () => {
    const command = 'gh pr create --fill; gh auth switch --user cybertec-bot';
    assert.equal(evaluate(command, asMaintainer).decision, 'deny');
  });

  it('asks when the active gh account cannot be read', () => {
    assert.equal(evaluate('gh pr comment 12 --body-file b.md', unknown).decision, 'ask');
  });

  it('ignores commands mentioned inside a heredoc body', () => {
    const command = [
      "cat > body.txt << 'EOF'",
      '- denies `git push origin …` and `gh pr create` as the maintainer',
      'EOF',
      'git status'
    ].join('\n');
    assert.equal(evaluate(command, unreachable).decision, 'allow');
  });

  it('ignores commands mentioned inside a PowerShell here-string', () => {
    const command = "git commit -m @'\nnever git push origin\n'@";
    assert.equal(evaluate(command, unreachable).decision, 'allow');
  });

  it('ignores commands mentioned inside quoted arguments', () => {
    const command = 'gh issue create --title "stop running git push origin"';
    assert.equal(evaluate(command, unreachable).decision, 'allow');
  });

  it('still checks commands that follow a heredoc', () => {
    const command = "cat > m.txt << 'EOF'\nhello\nEOF\ngit push origin x";
    assert.equal(evaluate(command, unreachable).decision, 'deny');
  });

  it('sees a push between double-quoted apostrophes', () => {
    const command = `echo "don't"; git push origin x; echo "can't"`;
    assert.equal(evaluate(command, unreachable).decision, 'deny');
  });

  it('ignores commands mentioned inside a multi-line quoted message', () => {
    for (const command of [
      'git commit -m "docs: pushing\n\nnever git push origin x"',
      "git commit -m 'docs: pushing\n\nnever git push origin x'"
    ]) {
      assert.equal(evaluate(command, unreachable).decision, 'allow', command);
    }
  });

  it('ignores commands in a quoted heredoc substitution that itself has quotes', () => {
    const command = [
      `git commit -m "$(cat <<'EOF'`,
      'never "git push origin" here',
      'EOF',
      ')"'
    ].join('\n');
    assert.equal(evaluate(command, unreachable).decision, 'allow');
  });

  it('does not let a quote in a comment or an escaped quote open a string', () => {
    for (const command of [
      "# don't\ngit push origin x\n# can't",
      "git status # don't\ngit push origin x # can't",
      "<# don't #>\ngit push origin x\n<# can't #>",
      "echo don\\'t; git push origin x; echo can\\'t",
      'echo `"; git push origin x; echo `"'
    ]) {
      assert.equal(evaluate(command, unreachable).decision, 'deny', command);
    }
  });

  it('does not let a misread quote hide a push', () => {
    for (const command of [
      'cd "C:\\repo\\"\ngit push origin x\nWrite-Host "done"',
      'echo "a `" b"\ngit push origin x\necho "c"',
      "echo $'don\\'t'\ngit push origin x\necho 'a'",
      `x="$(grep '"' f)"; git push origin x; echo "y"`
    ]) {
      assert.equal(evaluate(command, unreachable).decision, 'deny', command);
    }
  });

  it('reads heredocs with other delimiter forms and line endings', () => {
    for (const [opener, end, newline] of [
      ["<<'END-MSG'", 'END-MSG', '\n'],
      ['<<\\EOF', 'EOF', '\n'],
      ['<<EOF', 'EOF', '\r\n']
    ]) {
      const heredoc = [`cat ${opener}`, "don't", end];
      const push = [...heredoc, 'git push origin x', "echo 'a'"].join(newline);
      assert.equal(evaluate(push, unreachable).decision, 'deny', push);
    }
  });

  it('gives up quickly on an unclosed string full of heredocs', () => {
    const command = 'echo "' + 'cat <<E\nx\nE\n'.repeat(22);
    const start = Date.now();
    evaluate(command, unreachable);
    assert.ok(Date.now() - start < 1000);
  });

  it('denies a push on the opening line of a heredoc', () => {
    for (const command of [
      'cat <<EOF > f; git push origin x\nhi\nEOF',
      'cat <<EOF > "a b" && git push origin x\nhi\nEOF'
    ]) {
      assert.equal(evaluate(command, unreachable).decision, 'deny', command);
    }
  });

  it('denies a push to a quoted origin', () => {
    for (const command of ['git push "origin" x', "git push 'origin' x"]) {
      assert.equal(evaluate(command, unreachable).decision, 'deny', command);
    }
  });

  it('denies a push to origin after an option that takes a value', () => {
    assert.equal(evaluate('git push -o ci.skip origin x', unreachable).decision, 'deny');
    assert.equal(evaluate('git push -o ci.skip cybertec-bot x', unreachable).decision, 'allow');
  });

  it('denies a push to origin with other git options before push', () => {
    assert.equal(evaluate('git --no-pager push origin x', unreachable).decision, 'deny');
    assert.equal(evaluate('git --no-pager push cybertec-bot x', unreachable).decision, 'allow');
  });

  it('gives up quickly on a long run of git options with no push', () => {
    const command = 'git ' + '-c '.repeat(40) + 'status';
    const start = Date.now();
    evaluate(command, unreachable);
    assert.ok(Date.now() - start < 1000);
  });

  it('denies a push to an ANSI-C quoted origin', () => {
    assert.equal(evaluate("git push $'origin' x", unreachable).decision, 'deny');
  });

  it('denies a push on a continued heredoc opening line', () => {
    for (const newline of ['\n', '\r\n']) {
      const command = ['cat <<EOF && \\', 'git push origin x', 'body', 'EOF'].join(newline);
      assert.equal(evaluate(command, unreachable).decision, 'deny', command);
    }
  });

  it('does not continue a heredoc opening line from inside a comment', () => {
    const command = ['cat <<EOF # \\', 'hi', 'EOF', 'git push origin x', 'cat <<EOF', 'hi', 'EOF'];
    assert.equal(evaluate(command.join('\n'), unreachable).decision, 'deny');
  });

  it('ends a heredoc with an empty body at its first terminator', () => {
    const command = ['cat <<EOF', 'EOF', 'git push origin x', 'cat <<EOF', 'hi', 'EOF'];
    assert.equal(evaluate(command.join('\n'), unreachable).decision, 'deny');
  });

  it('denies a push to a locale quoted origin', () => {
    assert.equal(evaluate('git push $"origin" x', unreachable).decision, 'deny');
  });

  it('denies a push after a git option with a separate value', () => {
    assert.equal(evaluate('git --work-tree . push origin x', unreachable).decision, 'deny');
    assert.equal(evaluate('git --work-tree . push cybertec-bot x', unreachable).decision, 'allow');
  });

  it('continues a heredoc opening line past a quoted #', () => {
    for (const target of ['"a #b"', "'a #b'"]) {
      const command = [`cat <<EOF > ${target} && \\`, 'git push origin x', 'body', 'EOF'];
      assert.equal(evaluate(command.join('\n'), unreachable).decision, 'deny', target);
    }
  });

  it('gives up quickly on an unterminated heredoc with many quotes on its opening line', () => {
    const command = 'cat <<EOF ' + `"a" 'b' `.repeat(40) + '\n\n'.repeat(2000);
    const start = Date.now();
    evaluate(command, unreachable);
    assert.ok(Date.now() - start < 1000);
  });

  it('does not read a here-string as a heredoc', () => {
    const command = ['cat <<<word', 'git push origin x', 'word'].join('\n');
    assert.equal(evaluate(command, unreachable).decision, 'deny');
  });

  it('leaves maintainer-only gh pr actions alone', () => {
    assert.equal(evaluate('gh pr review 12 --approve', unreachable).decision, 'allow');
  });
});
