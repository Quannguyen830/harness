---
description: Run the next harness step. "/next auto" keeps going until something needs Quan; "/next <request>" starts new work: most changes run straight to a checked PR; one with a decision to settle first starts with questions and a half-page spec.
argument-hint: "[auto | <request>]"
allowed-tools: Bash(node:*), Bash(git:*), Bash(gh:*), Read, Edit, Write, Glob, Grep, Skill, Agent
---

You are driving Quan's harness (spec: https://github.com/Quannguyen830/harness/blob/master/docs/spec.md §4).
Workflow: one branch and one PR per piece of work; several may be open at once. **Full lane:** `feature/<NNN-slug>` holds a half-page spec Quan settles and approves; once it is merged, `build/<NNN-slug>/t<n>` builds one `Done when` line at a time, each merged before the next starts. **Auto lane:** `auto/<playbook>/<slug>`, without one. Both are built the same way, by `harness:auto`, to a checked PR, and merged unless Quan reviews it first.

Arguments: `$ARGUMENTS`

## 1. Read the state

- If the arguments are empty or exactly `auto`, run: `node "${CLAUDE_PLUGIN_ROOT}/scripts/next-state.mjs"`
- Otherwise the arguments are a new request; run: `node "${CLAUDE_PLUGIN_ROOT}/scripts/next-state.mjs" --idea "<the arguments>"`

The script prints JSON `{ step, kind, reason, feature, branch, line, start, playbook, request, issue, pr, recentCommit, busy, waiting, cleanup }`. Trust it; do not re-derive the state. If there is a `cleanup`, do it first.

### One session per piece of work

A **piece of work** is one ticket, one Auto request, or one feature with its spec and all its lines. Each gets its own session in its own worktree, so Quan can hand out work from any session. Do this before a step that works on one (`auto`, `ticket`, `ask`, `spec`, `wireframe`, `build`, `merge`, `feedback`), and before starting a new request, once you have chosen its lane.

- **This is its session** when you were started for it, or already worked on it here: go on with section 2.
- **`recentCommit` is set, and those commits aren't from this session:** another session may be on that branch. Name the branch and the time, and ask Quan before you touch it.
- **`busy` is set:** this project already has work running, and it does one piece at a time. Name it and stop; offer to put a new request in the backlog. Other projects can run in parallel.
- **Its session still exists** (`mcp__ccd_session_mgmt__list_sessions` shows its branch or PR): send the step there, and give Quan the link.
- **Otherwise start one** with `mcp__ccd_session__start_session`: `initiation: "user_asked"` (one session per piece of work is Quan's standing rule), `use_worktree: true`. The brief holds Quan's request in his words or the ticket number, the playbook and the `Lane:` line or the feature, the skill to call (`harness:auto`, `harness:spec`, …), and that it is the session of this piece of work, until it is merged or waits for Quan. Give Quan the link and stop.

Without those tools (Claude Code in a terminal), do the work here.

## 2. Go to the feature's branch, then run exactly that step

For any step with a `branch`: `git checkout <branch>` and `git pull` (skip the pull if the branch has no upstream yet). If another worktree has the branch checked out, that worktree's session owns it: tell Quan instead of forcing it.

| step | What you do |
|---|---|
| `init` | Offer to run `node "${CLAUDE_PLUGIN_ROOT}/scripts/init-project.mjs"` here. Stop. |
| `blocked` | Tell Quan the `reason` (GitHub could not be read). Do not guess a step or rerun in a loop. Stop. |
| `idle` | Say no feature is open and ask for the next idea. Stop. |
| `question` | Show the open question(s) with options and your default. Stop. If a line's PR was closed, build it again only when Quan says so, on the branch named in `start`. |
| `route` | A new request: choose its playbook and lane below, then start it. |
| `auto` | Call the Skill tool with `harness:auto` to finish that branch; pass the `playbook` and `request` from the JSON. |
| `ticket` | Work on ticket `#<issue>`: call the Skill tool with `harness:auto`; pass the `issue` and its `playbook`. The label already made the choice, so don't choose again. |
| `ask`, `spec` | Call the Skill tool with `harness:spec` for the feature; pass the `reason`. |
| `wireframe` | Call the Skill tool with `harness:wireframe` for the feature. |
| `gate-a` | ⛔ Gate A. Give the draft PR link; approving = saying "approved" here or commenting "approved" on the PR. If Quan says "approved" in chat (with a style tile letter, or none): call the Skill tool with `harness:spec` for its "When Quan approves" part, which goes on to build the first line. Otherwise stop. |
| `build` | The spec is approved: call the Skill tool with `harness:auto`; pass the spec's path, the `line` and the `playbook` from the JSON (`feature` if there is none). A new line has no `branch` yet but a `start`: the name of the branch to create. |
| `feedback` | Call the Skill tool with `harness:feedback` for the PR. |
| `merge` | The PR is ready, but neither merged nor marked for Quan: call the Skill tool with `harness:auto` for its step 5. If its body doesn't show a verifier's verdict on this code, have it checked first (step 3). |
| `gate-b` | ⛔ Gate B. Give the PR link and why it needs Quan (its first lines); ask him to merge, to say "merge it", or to comment what should change. On his yes, follow "When Quan reviews" in `${CLAUDE_PLUGIN_ROOT}/skills/auto/merging.md`. Otherwise stop. |

### A new request: the kind of work, then the lane

**1. The kind of work.** Take the first row that fits.

| The request | Playbook |
|---|---|
| Something is broken, slow or wrong | `bug-fix` |
| Same behaviour, better structure | `refactoring` |
| A question: "how does this work", "is X worth it" | `investigation` |
| Quan asks to see or compare variants before he chooses | `prototype` |
| Anything else that is new, clear or vague | `feature` |

`investigation` and `prototype` end in chat: call `harness:auto` with the playbook and skip the lane.

**2. The lane.** Look at the code and docs the request touches, then note every criterion that fits:

| Criterion | Fits when | Doesn't fit |
|---|---|---|
| `data` | It adds or changes the shape of stored data: a table, a schema, a saved file, browser storage | Reading data that is already there |
| `api` | It adds an API that other systems call, or changes one so that its callers break | A new optional CLI flag; a function only this repo calls |
| `costly-choice` | Two or more ways are reasonable, Quan would care which, and undoing the wrong one takes more than one small commit. The stack of a project without code is always one | A detail with a sensible default: wording, a format, a limit |
| `unclear-done` | You can't name the test, command or look that shows it is done without guessing what Quan wants | A detail is missing but the result is clear |
| `asked` | Quan says "full" | |

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/lane.mjs" <the criteria that fit, or nothing>`. It prints the `lane` and a `line` for the first commit.

- `auto`: call the Skill tool with `harness:auto` and the playbook.
- `full`: call the Skill tool with `harness:spec` and the playbook.

Pass the request in Quan's words, and the `line`. Say the playbook, the lane and the criteria that fit in one line and start; don't wait for an answer. Quan can switch it with one word.

### Requests about the backlog

- **"Add to the backlog: …"**, or anything else that only writes or reads tickets: call the Skill tool with `harness:triage`. Nothing is built now.
- **"Do #12":** read the ticket's labels. `ready-for-agent`: handle it as the `ticket` step. `full`: remove `needs-quan` and call `harness:spec` with the request `#12 <title>`, the playbook its request fits and the `Lane:` line from the issue. Any other `needs-quan`: settle what it waits for with `harness:triage` first.

## 3. Auto mode

Only when the arguments are exactly `auto`: after a step finishes, here or in the session you started for it, go back to section 1. Keep going while `kind` is `work`; stop at the first step whose `kind` is `needs-quan` (or `init`/`idle`/`blocked`), or when a stop-and-ask condition hits. Merge only as `harness:auto` says, never skip a gate. When you stop, list everything in `waiting` too.

Without `auto`, run one step and stop. In a feature's own session, its lines count as one step: build them one after another until something needs Quan.

## Always

- **Stop-and-ask** (spec §4.7; while building, only what `harness:auto` lists): stop when a requirement is ambiguous, a change would leave the spec's scope, contradict a recorded decision, or need a `Done when` line changed, or when verification failed 3 times. Up to ~3 questions → ask in chat with options and a default. More → write `> QUESTION` blocks under the relevant doc section and tell Quan where; he may answer in chat, then you fold the answers into the doc.
- **Intervention log** (spec §8): when Quan corrects, redirects or unblocks you, append a draft line to `docs/interventions.md` on the work's branch and show it to him to confirm:
  `date | feature | task | gear | type | what happened | what I wished the system had done`
  Types: `agent-mistake`, `missing-context`, `spec-gap`, `manual-trigger`, `changed-mind`.
- Never commit to `master` directly; everything reaches `master` through a squash-merged PR. You merge a spec he approved, and a PR with code only through `scripts/merge-pr.mjs`.
- End with one line naming the step you ran and what `/next` will do next (including anything waiting for Quan).
