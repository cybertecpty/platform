---
name: session-retrospect
description: >
  End-of-session retrospective — capture the durable lessons from this session and route
  each to its correct home (memory / CLAUDE.md / ADR / GitHub issue / study guide). Sweeps the
  whole session, filters durable lessons from transient noise, runs a scoped doc-drift check on
  anything the session changed, and proposes every write for approval before making it. Use
  when asked to retrospect, reflect on the session, do a post-mortem, or "what did you learn".
---

# Session retrospect

Capture the **durable lessons** from this session and route each to the correct home, so the
next session starts faster and repeats fewer mistakes.

**Proposes every write and waits for approval.** Never silently writes files.

## What it is / is not

- **IS:** a whole-session sweep for lessons visible only in aggregate (a repeated mistake, a
  convention learned the hard way, a workflow friction worth encoding), routed to a durable home.
- **IS NOT** a tidy of the existing memory pool (dedup, prune, fix stale facts). This one
  _captures new_ lessons. If the pool needs tidying, recommend a manual consolidation pass
  (step 6) separately.

## The bar

Most of a session is transient troubleshooting and **must not** be recorded. Keep a candidate
only if it is **durable** — it would change how a _future_ session works:

- A repo convention / constraint / gotcha not yet written down.
- A working-style preference or correction the user gave.
- An architectural decision with a real alternative that was weighed.
- Pending/deferred work that must outlive this session.
- A reusable reference (URL, dashboard, issue, command incantation).

Drop everything else. When in doubt, **drop it** — a noisy pool is worse than a sparse one.

## The learning-lesson bar

A second, separate bar applies to **learning lessons**, which go to the study guides in
`docs/learning/`. Do not mix it with "The bar" above. "The bar" asks "would this change how a
_future session works_?". This one asks "is this a **concept worth learning**, whether or not the
user asked about it?".

Keep a candidate if it is a transferable concept: a language or framework rule, a gotcha, a
pattern, or vocabulary. Any such lesson from the session qualifies, including one the user never
asked about. Drop:

- Facts that apply only to this codebase (a file, a project layout, a local convention). The
  guides are code-agnostic.
- Transient troubleshooting (a one-off error, a flaky run, a machine quirk).

A learning lesson can also pass "The bar" (a gotcha that is both a concept and a repo rule). Then
route the agent-facing part by the table below and the concept to the guide, as two entries.

## Routing

| Lesson kind                                             | Home                                             | Memory pointer?                             |
| ------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------- |
| Repo convention / agent working rule                    | `CLAUDE.md` or `docs/agents/conventions.md`      | optional one-liner                          |
| Architectural decision (alternative weighed)            | new ADR in `docs/adr/` + index row               | optional                                    |
| Open / pending / deferred work                          | a GitHub issue (see below)                       | short pointer only                          |
| Local setup / run instructions                          | co-located `README.md`                           | optional                                    |
| Personal working-style preference, identity, correction | **memory only** (`feedback` / `user`)            | this is its home                            |
| External resource pointer                               | memory (`reference`) and/or the doc that uses it | yes                                         |
| Learning lesson (transferable concept)                  | study guide in `docs/learning/` (see below)      | no, unless it also has an agent-facing part |

Constraints (do not violate):

- Repo-relevant conventions/decisions/pending-work land in a checked-in doc, **not** memory
  alone. Memory keeps a one-line pointer.
- Personal/transient facts stay **memory-only** — never committed to the repo.
- If memory and a committed doc disagree, the **committed doc wins** — fix the memory.
- Before a new memory file, check `MEMORY.md` + the likely file and propose an **update** instead.

Memory location: the running session's own memory dir, from the session context
(`{claude-home}/projects/{project-slug}/memory/`). One fact per file with frontmatter
(`type: user | feedback | project | reference`); index line in that dir's `MEMORY.md`.
Prefix project-scoped names `platform-…`.

## Learning lessons → a study guide

Pick the guide by topic: `dotnet.md` (C#, ASP.NET Core), `typescript.md`, `angular.md`, `node.md` (Node.js).
If no
guide fits, propose a new guide and **ask first**; do not create one unprompted.

Each proposed entry follows the target guide's own "How entries are written" section. Read it
before drafting, because the guides are the authority:

- One concept per entry, with a short generic example.
- "Check yourself" questions with the answers folded away.
- Anything unverified is marked as such.

A guide entry must **not** contain repo code, file names, ADRs, PRs or issues. Use made-up types
such as `Order` or `Product`, so the entry stays correct as the code changes.

De-dup: search the target guide for an existing entry on the concept and propose **extending**
it, not adding a second one.

## Pending work → a GitHub issue

Deferred work becomes a GitHub issue on `cybertecpty/platform` (see
[`docs/agents/issue-tracker.md`](../../../docs/agents/issue-tracker.md)). Don't add it to
a project board. Prefer the `mattpocock-skills:to-tickets` skill for anything that is more than a single well-scoped issue (vertical slices + blocking edges); use
a single `gh issue create` create call otherwise. An issue _is_ the durable record —
creating it here is the completed action, no later commit step.

## Workflow

### 1. Sweep the session

Review from the top. Collect raw candidates — mistakes and their root cause, corrections the
user gave, conventions/gotchas hit, decisions taken, work left open. Don't filter yet.

**Scoped drift check (only if a repo was modified this session).** For each doc that
_describes_ something this session changed (`CLAUDE.md`, `docs/agents/*.md`, `README.md`,
`docs/adr/`), re-verify the claims **about what changed** against the actual filesystem/git,
read-only — the way `audit-drift` does, but scoped to this session's changes only. Any drift
joins the candidate list. If the session touched no repo, skip.

### 2. Filter against the bar

Discard transient candidates. For survivors, write a one-line statement in the user's terms
(for feedback/project kinds, add "why" + "how to apply").

### 3. Route and de-dup

For each survivor, find its home from the table. For memory lessons, read `MEMORY.md` (+ the
related file) to decide new vs. update. For repo-doc lessons, locate the exact file + section.
For a learning lesson, pick the guide by topic and search it for an existing entry to extend. For
pending work, decide issue type and a proposed Priority. Note lessons needing writes in
**two** places (a convention → doc _and_ a memory pointer).

### 4. Present the plan, get approval

Show a compact table **before writing anything**:

| #   | Lesson (one line) | Destination | New/Update |
| --- | ----------------- | ----------- | ---------- |

Also list what you considered and **dropped**, so the user can pull anything back. Then ask
for approval (`AskUserQuestion` if a routing choice is genuinely ambiguous, else a plain
"approve all / edit which?"). **Do not write until approved.**

### 5. Write the approved entries

- **Memory files** — write the file, then add/refresh its one-line pointer in `MEMORY.md`.
- **Repo docs** (`CLAUDE.md` / `docs/agents/*` / ADR / `README.md` / `docs/learning/*`) — checked-in changes.
  Edit them, then ship via the bot flow: if on a protected branch, branch off `develop`,
  commit as `cybertec-bot`, push via `cybertec-bot`, open a PR
  (`.claude/skills/commit-push-pr`). **Never** append to a branch/PR opened earlier this
  session without first confirming it is still open (`gh pr view {n} --json state,mergedAt`)
  — a merged PR's branch is auto-deleted and a later push silently strands a ref.
- **Pending-work issues** — create with `gh issue create` (or `to-tickets`).

### 6. Close out

Summarize what was written and where — commit hash / branch / PR for doc edits, number+URL
for issues. Recommend a **manual memory consolidation** **only** on a concrete trigger: the pool
exceeds ~20 files, `MEMORY.md` is past ~70% of budget, this retrospect added/updated 3+
memories, or the sweep noticed stale/duplicative/contradictory entries. Otherwise say nothing.

The pass (a separate step, not part of this one): read every memory file; merge duplicates;
delete or trim facts the repo, an ADR or git history now records; fix anything a committed doc
contradicts (the doc wins); propose the changes in a table and wait for approval before
writing.

## Guardrails

- Propose before writing — always. No silent file creation.
- High bar — prefer dropping a marginal lesson over recording noise.
- No duplicates — update existing entries.
- Study-guide entries are proposed in the plan table like any other write, and written only after
  approval. The "dropped" list shows what was left out. Nothing goes into a guide unprompted.
- Respect the memory/doc split — conventions to checked-in docs, personal facts to memory only.
- Stay in your lane — this skill captures; it does not refactor code, tidy the whole memory
  pool, or start the next phase of work.
