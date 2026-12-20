---
name: implement
description: >
  Implement a platform ticket or spec test-first, review it, and stop before committing. Use when
  asked to implement an issue (`/implement {n}`). Replaces `mattpocock-skills:implement` for this
  repo: it never commits without approval and always ends with the command to open the worktree in
  VS Code.
disable-model-invocation: true
---

# Implement a ticket

A repo-specific version of `mattpocock-skills:implement`, with two changes: **no commit without the
maintainer's approval**, and **a VS Code command at the end**. Do the check, claim and worktree
steps in `.claude/skills/commit-push-pr` ("Before you start") first, and implement inside the
worktree, never on `develop` in the main clone.

1. **Fetch the ticket.** If a reference is given, read it from the issue tracker
   (`docs/agents/issue-tracker.md`) and state its title before starting. If the reference is
   ambiguous, ask.
2. **Build it.** Call the Skill tool with `tdd` where possible, at pre-agreed seams. Run
   typechecking regularly and single test files regularly. Run the full suite once at the end.
3. **Review it.** Call the Skill tool with `code-review`. Fix what holds up; report the rest.
4. **Do not commit.** Leave the changes uncommitted in the worktree. Never commit, push or open a
   PR until the maintainer says so. A request to implement is not one, and neither is this skill's
   invocation. When asked to commit, use the bot flow in `.claude/skills/commit-push-pr`.
5. **End with the open command.** Always give the maintainer the command to open the worktree in
   VS Code, in its own `powershell` block with the worktree's absolute path:

   ```powershell
   code -n "{worktree path}"
   ```

   Offer `code -r "{worktree path}"` (reuse the current window) alongside it.

6. **Ask for approval to commit.** Close with the one question: may you commit?
