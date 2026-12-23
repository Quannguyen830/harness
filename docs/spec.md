# Harness — Spec

> Version: 0.4.0 — one number for the spec and the code: this spec describes the plugin at the same version and git tag (D25). `selftest` checks that the two match.
> History of each version, in Vietnamese for Quan: [walkthrough.md](walkthrough.md) §2.

## 1. What this is

A lightweight, personal agentic harness for building software — and **Quan's foundation for every repo he builds**.

- **Quan is the manager / tech lead.** He decides *what*, defines inputs and outputs, and approves at gates (Full lane) or by the result (Auto lane, §4.11).
- **Agents (Claude Code) decide *how* and execute.**
- **Positioning:** less documentation, more control during execution. Reliability over speed.

The harness does **not** invent new agent machinery. It **curates** existing skills, templates and tools, copies them into one repo, and wires them into one explicit workflow that Quan understands and can override piece by piece.

**Plan of use:** build it, validate it on the habit-tracker dogfood, then run every other repo on top of it.

## 2. Principles

1. **Personal standard.** Built for Quan's workflow. Public as a reference; no promise to support other people's workflows.
2. **Curate, don't invent.** Borrow first. Write our own only where a borrowed piece clearly hurts.
3. **Gears with contracts.** Each gear (workflow step) does one job and declares its trigger, input, output, gate, stop conditions and the components it uses.
4. **Design for deletion.** When models or Claude Code cover a gear, delete the gear. Delete gears; never add toggles.
5. **Docs are required, but minimal.** The spec is the source of truth. As long as the spec exists, the system can be rebuilt.
6. **Humans at gates, not everywhere.** Work with a clear goal, or small enough to undo with a revert, has no gate before the code (§4.11). The agent stops and asks when uncertain. A few questions go straight to chat; a long list goes into the doc (§4.7).
7. **Reliability over speed.** Judged by how often the harness gets things wrong and where it gets stuck (§8).
8. **Separation.** The harness lives in its own repo. Projects use it, never change it.
9. **One of each.** Exactly one component per job across the whole machine. If the harness has a grill skill, no other grill skill is installed.
10. **Code follows docs.** Docs change first; code is derived from them. Docs and code of a feature travel together on one branch.
11. **The harness is the whole package.** Every skill, command, hook, agent and MCP server Quan's projects use comes from the harness. Nothing workflow-related is installed on the machine outside it.
12. **Quan understands every piece.** The harness is only useful if Quan can explain what each step and each file does. Work moves one small step at a time: explain the step, wait for Quan to follow it, then build. Every version updates `docs/walkthrough.md` (a guided tour in Vietnamese) together with the code; a change Quan can't explain back is not done.

## 3. Architecture

### 3.1 Three layers

```
Layer 1: UPSTREAM        mattpocock-skills, superpowers, Spec Kit, Anthropic's official plugins, ...
            │  Quan picks pieces; they are copied in and recorded in SOURCES.md
            ▼
Layer 2: HARNESS         this repo — the ONLY Claude Code plugin Quan installs
            │  every skill, command, hook and MCP server his projects use lives here
            ▼
Layer 3: PROJECTS        real repos — code, docs/, a small CLAUDE.md, and project-only extras
```

- **Upstream is a shop, not an install.** Nothing from layer 1 is installed on the machine. Quan decides what to take, and when.
- **Packaging:** the harness repo is a **Claude Code plugin** and its own one-plugin marketplace. Like a VS Code extension: installed once, Claude Code keeps one copy in its plugin cache, every session in every repo loads that copy.
- **Change propagation:** edit the harness → merge → `claude plugin update harness@harness` → every project uses the new version. Projects hold no copies. Versions are git tags, so a change can be rolled back.
- **Separation (principle 8):** Claude Code runs the plugin from its cache, outside the project, so an agent working in a project cannot change the harness.
- **Project-only extras:** a project may add its own skills or rules in its `.claude/` and `CLAUDE.md` when they only make sense there. They may add to the harness, never replace a harness component.

### 3.2 What lives where

| Place | Holds |
|---|---|
| **Harness** (this repo) | All workflow: skills, commands, hooks, agents, templates, scripts, MCP server declarations |
| **`~/.claude`** (the machine) | Only what belongs to the machine and the person: sign-in, permissions, model choice, personal preferences (language, tone), and the line that enables the harness plugin |
| **Project repo** | Code, `docs/`, `harness.json`, project `CLAUDE.md`, project-only extras |

How a piece gets into the harness depends on its kind:

| Kind | How |
|---|---|
| Skill, command, hook, agent, template (text or script files) | **Copied** into the repo; license and changes recorded in `SOURCES.md` |
| MCP server (an external program, e.g. Playwright) | **Declared** in the plugin's `.mcp.json`. It can't be copied, so this is the one exception to "copy, don't depend" |
| Built-in Claude Code feature (e.g. `/code-review`, `/simplify`) | Can't be removed. The harness adds no duplicate; where it needs a better version (e.g. a spec-aware review), its gear names that version explicitly |

### 3.3 Gears and components

The harness has two concepts. A gear is a **step**; a component is a **thing** Claude Code can load.

| | Gear | Component |
|---|---|---|
| What | One step of the workflow: `/next`, Grill, Spec, Execute, PR, Feedback | One concrete artifact |
| Kinds | One kind | **skill**, **command**, **hook**, **agent** (subagent), **template**, **script**, **MCP server** |
| Defined by | A contract `gears/<name>.md` (§5) | The file itself, plus a `SOURCES.md` line if borrowed |
| Relation | Assembled from one or more components | May be shared by several gears, or used on its own outside any gear |

Which gear uses which components:

| Gear | Components |
|---|---|
| `/next` | command `next`, scripts `next-state`, `init-project` |
| Auto | skill `auto` (five playbooks and a verifier brief, from pstack); skill `tdd` |
| G1 Grill | skill `grill` (from `grilling`) + template `grill.md` |
| G2 Spec | skill `spec` + template `spec.md` (half a page) + script `check-spec` |
| G2.5 Wireframe | skill `wireframe` + script `screenshot` + template `design.md`; skill `frontend-design` for the style tiles |
| G3 Execute | skill `execute` + skill `tdd` + hook `verify`; for UI tasks script `screenshot`, MCP server `playwright` |
| G4 PR | skill `pr` + skill `code-review` (self-review against the spec) + template `pr.md`; script `screenshot` for UI |
| G5 Feedback | skill `feedback` + script `pr-feedback`; script `screenshot` to re-render a wireframe |
| Triage | skill `triage` (Matt's, with his agent brief) |
| *(on demand)* | skill `writing-for-agents`; safety hooks |

Rules that follow:

- **Contracts apply to gears:** no step exists without a contract.
- **"One of each" applies to components:** one grill skill, one review skill on the whole machine.
- **Deleting:** delete a gear by deleting its contract; then delete any component no gear or on-demand use still needs.
- The table above is the starting point; the contracts in `gears/` are the source of truth once built.

## 4. Workflow

### 4.1 The big picture

Work takes one of two lanes. **Auto** (§4.11) is the default and goes straight to a checked PR. **Full**, described in §4.1 to §4.10, is for a change with something Quan has to settle before the code.

In the Full lane the unit of work is a **feature**: one branch, one PR, docs and code together.

```
master ─────────────────────────────────────────────────────────●  merge = feature done
        \                                                       /
feature/001-streaks:  grill.md ─ spec.md ─ T1 ─ T2 ─ T3 ─ (fixes)
                                    ▲                          ▲
                             Gate A: draft PR,           Gate B: PR ready,
                             Quan reviews the spec       Quan reviews, gives fit score, merges
```

```
Idea
 → [G1 Grill]    branch feature/<NNN-slug>; agent interviews Quan        → grill.md
 → [G2 Spec]     agent writes spec + tasks; opens a DRAFT PR to master    → spec.md
 → [G2.5 Wireframe] only if the spec adds or restructures screens:
                 agent draws a low-fidelity wireframe per screen           → wireframes/
 → ⛔ Gate A      Quan reviews the spec (and wireframes) on the draft PR and approves
 → [G3 Execute]  one task = one commit on the same branch, repeated per task
 → [G4 PR]       agent self-reviews the branch against the spec, marks the PR ready
 → ⛔ Gate B      Quan reviews, comments the fit score, merges
 → [G5 Feedback] whenever Quan comments on the PR (at Gate A, Gate B, or in between)
```

### 4.2 How Quan drives it: `/next` and `/next auto`

Quan never has to remember which gear comes next. `/next` is the dispatcher gear: it reads the state of the repo and GitHub and calls the one gear that is due.

| Command | What happens | Use it when |
|---|---|---|
| **`/next <request>`** | Chooses the playbook and the lane (§4.11), says which and why, and starts: the Auto playbook, or a new feature with G1 Grill. Saying "full" forces the Full lane. Always allowed, even while other work is open | You want something new |
| **`/next`** | Runs **one** step, then stops and says what comes next | You want to watch each step |
| **`/next auto`** | Keeps running steps until something needs Quan: a gate, a question, or a stop condition. Never merges, never skips a gate | You want to hand over and come back later |

Example: after Gate A on a spec with tasks T1–T3, `/next` builds T1 and stops; `/next auto` builds T1, T2, T3, self-reviews, marks the PR ready, and stops at Gate B.

**Several features can be open at once**, each on its own branch. `/next` first works out each open feature's own state:

| State of one feature | Its step | Kind |
|---|---|---|
| A comment on its PR has no `[harness]` reply after it | **G5 Feedback** | work |
| An `auto/` branch has no PR yet, or its PR conflicts with `master` | **Auto** — finish it | work |
| Spec approved, an unchecked task is ready | **G3 Execute** that task | work |
| All tasks checked, PR still draft — or ready but in conflict with `master` | **G4 PR** (rebase first) | work |
| Spec has `> Wireframes: pending` and its draft PR exists | **G2.5 Wireframe** | work |
| Grill done, no spec (or no draft PR yet) | **G2 Spec** | work |
| *(no open work left, fewer than 3 PRs waiting)* a ticket is `ready-for-agent` | **Ticket** — take the oldest (§4.12) | work |
| A `> QUESTION` block is open in its docs | **question** — remind Quan | needs Quan |
| Grill missing or not `Status: done` | **G1 Grill** — continue the interview | needs Quan |
| Spec drafted, not approved | **⛔ Gate A** — point Quan to the draft PR | needs Quan |
| PR ready for review | **⛔ Gate B** — point Quan to the PR, ask for the fit score (not for an Auto PR) | needs Quan |

Then it picks: **work before anything that needs Quan**, and within each kind the order of the table, oldest feature first. So `/next auto` finishes every piece of work it can do alone, and only then stops with the list of everything waiting for Quan. With no open feature it asks for the next idea; outside a harness project (no `harness.json`) it offers to run `init-project`. If GitHub can't be read, it stops with `blocked` instead of guessing from half the state.

`/next` switches to the right feature branch itself (pulling it first) before running a step.

### 4.3 Gears

| Gear | Triggered when | Input | Output | Stops when |
|---|---|---|---|---|
| Auto | `/next <request>` in the Auto lane, or an unfinished `auto/` branch | The request, `docs/product.md`, the code | One PR from `auto/<playbook>/<slug>` with a verifier's `PASS`; or an answer or prototype in chat | PR open → Quan merges, or a stop in §4.11 |
| Triage | Quan asks to add, see, answer, change or drop a ticket | The request, the code, existing issues | One GitHub issue per change: agent brief, one type and one state label | Issue created, or a question for Quan |
| G1 Grill | `/next <request>` in the Full lane, or an open feature's grill is unfinished | Idea (free text), `docs/product.md`, `docs/decisions.md` | Branch `feature/<NNN-slug>` with `grill.md`: rounds, decisions, open questions | Quan says the idea is clear enough → `Status: done` |
| G2 Spec | Grill done, no spec | `grill.md`, `docs/product.md`, the codebase | `spec.md`, at most half a page (problem, decisions and the ways not taken, done when, out of scope; plus UI with screens) committed on the branch; a **draft PR** to `master` | Spec passes `check-spec`, draft PR opened → Gate A |
| G2.5 Wireframe | Spec has `> Wireframes: pending`, draft PR open | The spec's UI section, `docs/design.md`, the running app (for screens that exist) | Per new/layout screen: `wireframes/<screen>.html` + mobile and desktop PNGs, shown in the spec with numbered notes; three style tiles while no visual direction is chosen; `docs/design.md` lists the screens; `> Wireframes: done` | Every such screen drawn, check-spec passes → Gate A |
| G3 Execute | Spec approved, a task is ready | One task + spec | One commit `feat(Tn): ...` on the feature branch with code, tests, synced docs and the task's checkbox ticked; verify passes | Task done and verified, or a stop condition hits |
| G4 PR | All tasks checked, PR still draft | The feature branch, the spec | Self-review with `code-review` (standards + spec) and fixes; PR body filled from `pr.md`; PR marked ready for review | PR ready → Gate B |
| G5 Feedback | A comment on the feature PR has no `[harness]` reply after it | The comments | Docs first, then code; verify; pushed to the same branch; one `docs/interventions.md` line per comment; one `[harness]` reply | Docs, tasks and code consistent again |

### 4.4 Gates

- **Gate A — approve the spec.** One approval covers the spec and its wireframes (§4.10). The spec is on the draft PR, so Quan reads it on GitHub and can comment on any line; G5 applies the comments. To approve, Quan says "approved" in chat or comments "approved" on the PR; the agent records `Status: approved` in the spec and pushes. (GitHub's own "Approve" button is not available: the agent works through Quan's GitHub account, so Quan is the PR's author, and authors cannot approve their own PRs.) Quan never has to edit the file himself.
- **A comment counts as handled** once a `[harness]` reply is posted after it. G5 always ends with such a reply, so pushing task commits never hides an unanswered comment.
- **Gate B — accept the feature.** Quan reviews the ready PR (GitHub's "changes since last review" helps), comments if needed (G5 applies), writes the fit score as a comment (`Fit: 4 — <one sentence>`), and merges. The agent records the fit score in the spec before the merge. **Merging is the only way a feature reaches `master`, and only Quan merges.**

### 4.5 Docs in a project, and keeping them in sync with code

```
docs/
  product.md               # the CURRENT truth about the system (living doc)
  decisions.md             # project-wide decision log, append-only
  design.md                # visual direction and the list of screens (projects with a UI, §4.10)
  interventions.md         # intervention log for this project (§8)
  features/
    001-streaks/
      grill.md
      spec.md              # half a page: problem, decisions, done when (= the tasks), out of scope; fit score
      wireframes/          # <screen>.html + PNGs (G2.5), only for features with a UI
      screenshots/         # the built screens (G4), only for features with a UI
```

- Feature specs are **history**; `product.md` is **the present**. A task that changes behaviour updates `product.md` in the same commit.
- Decisions that outlive a feature go into `decisions.md`; feature-local decisions stay in that feature's `spec.md`.
- **Everything reaches `master` through the feature PR** — grill, spec, code, docs, fit score together. No docs are committed straight to `master`.
- **Spec first:** when a comment changes *what* the feature should do (a `Done when` line, the scope, a decision), G5 edits the spec first and then the code, in the same PR. When it only changes *how* (code within the spec), the spec stays as it is.
- Automatic semantic doc/code checks are out of scope for now.

### 4.6 Tasks and their state

- The `Done when` lines of the feature's `spec.md` are its tasks: ``- [ ] T3: <result> → `<test or command>` (after: T1)``.
- G3 ticks the task (`- [x]`) in the same commit as its code, so **a task is done when its commit is on the feature branch**, and the feature is done when its PR is merged.
- Tasks run in order of their dependencies; `/next auto` runs them one after another without waiting for Quan.
- A feature is closed when its PR is merged; the fit score is in its spec.

### 4.7 Stop-and-ask rule

In the Full lane, the agent must stop and ask when (the Auto lane has its own, shorter list, §4.11):

- a requirement is ambiguous or missing from the spec;
- a change would touch files outside the task's scope;
- a change would contradict a recorded decision;
- tests cannot pass without changing a `Done when` line;
- verification (the Stop hook, §7) fails three times in a row on the same task.

**How to ask:**

- **Up to ~3 questions:** ask in chat, each with options and the agent's recommended default.
- **A longer list:** write them into the doc, directly under the section they concern, then tell Quan in chat where they are. Quan may answer in chat ("T3: B"); the agent folds every answer into the doc and removes the `> QUESTION` block.

```markdown
> QUESTION (task T3): Should a missed day reset the streak to 0 or pause it?
> Options: A) reset  B) pause — default: A
```

### 4.8 Grill rounds

- Each round asks at most **5 questions** so Quan can answer quickly. There is **no limit on rounds**: a vague idea simply takes more rounds, and a vague question is split into smaller ones in later rounds.
- When a question is about how something should look or behave, the agent may build a throwaway prototype instead of asking in words.

### 4.9 Example: one feature, end to end

1. `/next I want a habit tracker` → branch `feature/001-habit-tracker`; the agent grills Quan (G1) until he says "clear enough".
2. `/next` → the agent writes the spec with tasks T1–T3 (G2), opens a draft PR and stops at Gate A.
3. Quan comments on two lines of the spec; `/next` applies them (G5). Quan approves.
4. `/next auto` → T1, T2, T3 as three commits (G3), self-review (G4), PR marked ready; stops at Gate B. Meanwhile Quan can start `/next export to CSV` as a second feature.
5. Quan reviews, leaves one comment and `Fit: 4 — ...`; `/next` applies the comment (G5) and records the fit score. Quan merges.

### 4.10 Features with a UI

In the Full lane, Quan sees and approves every screen before code builds it; a screen alone doesn't put work in the Full lane (D37). The unit is the **screen**, not the task:

- **Screens have project-wide names** (`habit-list`), listed in `docs/design.md` with a link to their latest wireframe. Specs, wireframes, tasks (`(screens: habit-list)`) and screenshots use the same name, so a later feature changing a screen reuses it.
- **G2 classifies each screen** in the spec's `## UI` section by what changes for the user:

| Kind | What changes | Before Gate A | At Gate B |
|---|---|---|---|
| `new` | The screen doesn't exist yet | Wireframe | Wireframe beside the built screen |
| `layout` | Structure, content or flow of an existing screen | Today's screen ("before") beside the wireframe, notes only on what changes | Wireframe beside the built screen |
| `style` | Spacing, colour or type, within `docs/design.md` | Nothing | Before beside after |

  Quan can reclassify a screen at Gate A with a comment.
- **A wireframe** is a low-fidelity HTML file (grey boxes, real content, every state, numbered badges) rendered to a 390px and a 1280px PNG by `scripts/screenshot.mjs`. The spec shows both images and one note line per badge, so Quan comments on a single line of the PR; G5 edits the HTML and renders again. Look and feel are not in the wireframe: the first feature with screens also gets three full-colour **style tiles** from G2.5 (palette, type scale, basic parts, drawn with `frontend-design` from the grill's answers on feel), one recommended; Quan picks one at that Gate A by commenting its letter, its tokens go into `docs/design.md`, and later features follow it (D27). Images are committed to the project repo (D28).
- **G3** builds each screen to its wireframe and looks at it (screenshots at both widths, no console errors) before the task counts as done. **G4** commits the final screenshots and puts them beside the wireframes in the PR body. Video and GIFs are not used yet.

### 4.11 The Auto lane

For work with nothing Quan has to settle first. A measured example: the `--chars` flag took the Full lane 7 min 56 s and plain Claude Code about 1 min, for the same behaviour.

| | Auto (default) | Full |
|---|---|---|
| When | None of the Full criteria fits | At least one fits: stored **data** changes shape; an **API** for other systems is added or breaks; there are two or more ways and the wrong one is **costly** to undo; it is **unclear when it is done**. Or Quan says "full" |
| Branch | `auto/<playbook>/<slug>` | `feature/<NNN-slug>` |
| Written down | Code, tests, `product.md`, PR body | Also grill log, spec, wireframes |
| Quan's stops | Merge | Gate A, Gate B |

1. **Choose once, in two steps.** First the kind of work: `feature`, `bug-fix`, `refactoring`, `investigation` or `prototype`. Then, for the three that change code, the lane: the agent notes which Full criteria fit (`commands/next.md` says when each does and doesn't), and `scripts/lane.mjs` turns them into the lane and a line for the branch's first commit, such as `Lane: full (data, unclear-done)`. It says so in one line and starts.
2. **Check it against what is decided.** A request that breaks a decision, or a rule in `product.md`, without showing that Quan knows gets one question before any code. With Quan's yes it stays in Auto and the doc changes in the same PR.
3. **Follow the playbook.** The branch name holds the playbook and its empty first commit holds Quan's request and the `Lane:` line, so `/next` can resume it in any session without choosing again. `investigation` and `prototype` end in chat, with no branch or PR.
4. **Have it checked.** One fresh subagent that didn't write the code runs the change as a user would and answers `PASS`, `PASS+NOTES` or `FAIL`. It gets the request, not the builder's conclusions. A result that differs from the request's words is a `FAIL`, even a deliberate one. Playwright calls stop after 2 minutes (`.mcp.json`), because one trial hung for 30. The verdict covers one commit; code changed later needs a new one.
5. **Open the PR** with the goal, what changed, the verifier's evidence and how to undo it. Quan merges.

After step 2 the agent asks only before **an action a revert can't undo** (data, sending, deploying, permissions, secrets, paid services, formats others use) or for **a choice only Quan can make**. Anything else it decides and reports.

The steps come from pstack's playbooks (`SOURCES.md`), with the parts that call other pstack skills or need Cursor taken out.

### 4.12 The backlog

Work for later lives in GitHub Issues. Quan only talks in Claude Code; the agent writes the issues. He says "add to the backlog: X", and the agent checks whether X exists or was rejected, reproduces a bug, asks what is missing, and creates the issue.

- **One type:** `feature`, `bug-fix`, `refactoring` (the playbook) or `full`. It is chosen once, when the ticket is written.
- **One state:** `ready-for-agent`, or `needs-quan` with the reason at the top of the issue. A `full` ticket is always `needs-quan`: its grill needs him.
- **Picking:** once no open work is left to do alone, `/next` takes the oldest `ready-for-agent` ticket. With **3 PRs waiting for Quan** it stops instead, so that a long backlog doesn't become a pile of conflicting PRs.
- **Taken** is read from the branch, `auto/<playbook>/issue-<n>-<slug>`, so there is no "in progress" label to forget.
- **Done:** the PR says `Closes #<n>`, and the merge closes the issue. If the PR is closed without a merge, the ticket waits for Quan instead of being tried again.
- **Only Quan's issues, and only his comments on them, reach an agent.** A repo may be public, and a stranger's text would be read as instructions.

The skill comes from Matt's `triage`. His five states serve a project where strangers report issues; here Quan answers in chat, so two are enough. `to-tickets` isn't taken: a spec's task list already splits big work.

## 5. Gear contract

Each gear is one file, `gears/<name>.md`:

```markdown
# Gear: <name>
- Purpose: <one line>
- Triggered when: <the project state that makes /next pick this gear>
- Input: <artifact>
- Output: <artifact>
- Gate: <none | Gate A | Gate B>
- Stop conditions: <list>
- Components: <skill/command/hook/agent/template/script paths this gear uses>
- Delete when: <the condition under which this gear is no longer needed>
```

No gear exists without a contract. Where each borrowed component came from is recorded once, in `SOURCES.md`, not in the contract.

## 6. Sourcing policy

- **Copy, don't depend.** Copy the borrowed piece into the harness so it can be overridden freely. Keep the upstream license. (Exception: MCP servers are declared, §3.2.)
- **Record everything** in `SOURCES.md`: `component | upstream URL (path) | version/commit | license | local changes`.
- **Check the license first.** No license → don't copy.
- **Take the smallest piece.** One template or one skill, never a whole framework.
- **One of each.** Before adding a component, check nothing in the harness already does that job.
- **Pull upstream on purpose.** Compare with the version in `SOURCES.md` by hand; never auto-update.

| Source | What the harness takes | Status |
|---|---|---|
| mattpocock-skills 1.3.1 (MIT) | `grilling` (G1); `tdd`; PR template structure | In v0.2 |
| mattpocock-skills 1.3.1 (MIT) | `code-review` (G4 self-review), `writing-for-agents` (editing the harness itself) | **v0.3** |
| GitHub Spec Kit (MIT) | One spec template per feature; its structure was replaced by the half-page spec (D37) | In v0.2, cut in v0.5 |
| Superpowers 7.0.2 (MIT) | Only the "evidence before claims" rule from `verification-before-completion` (G3). Not its TDD | In v0.2 |
| Anthropic official plugins (Apache-2.0) | `frontend-design` skill | **v0.3** |
| Microsoft Playwright MCP (Apache-2.0) | Playwright MCP server (declared in `.mcp.json`, not copied) | **v0.3** |
| pstack by Lauren Tan (MIT) | Five playbooks and the rule that only a non-author's run counts (Auto lane) | v0.5 |
| karanb192/claude-code-hooks (MIT) | Safety hooks `block-dangerous-commands`, `protect-secrets` (`case-insensitive-guard` dropped, D31) | **v0.3** |
| mattpocock-skills `triage` at 6634aff (MIT) | The backlog on GitHub Issues and the agent brief (§4.12) | v0.5 |
| mattpocock-skills `to-tickets`, `wayfinder` | Tasks as issues instead of spec checkboxes | Later, if spec checkboxes fall short |
| BMAD-METHOD (MIT) | Story-file idea for task context | Later, if the log shows missing-context pain |
| Plannotator (Apache-2.0) | Review aid for Gate A and Gate B | Later, if Gate B reviews get heavy |
| Vibe Kanban (Apache-2.0) | Board | Later |

## 7. Repo layout

```
harness/
  .claude-plugin/        # plugin + marketplace manifests
  .mcp.json              # MCP servers the harness provides (Playwright)
  CLAUDE.md              # how agents work in this repo; points to docs/spec.md
  AGENTS.md              # one line: see CLAUDE.md
  docs/
    spec.md              # this document
    walkthrough.md       # guided tour for Quan (Vietnamese), updated every version
    reports/             # build and review reports
  gears/                 # contracts only: next.md, auto.md, grill.md, spec.md, wireframe.md, execute.md, pr.md, feedback.md
  # components, organised by kind (the standard Claude Code plugin layout):
  skills/                # auto/, grill/, spec/, execute/, pr/, feedback/, tdd/, code-review/, ...
  commands/              # next.md
  hooks/                 # hooks.json, verify.mjs, safety hooks
  agents/                # empty until a gear needs a subagent
  templates/             # grill.md, spec.md, pr.md, design.md, project scaffold files
  scripts/               # next-state, init-project, new-feature, check-spec, screenshot, pr-feedback, selftest
  test/                  # node:test suites, including an end-to-end flow
  SOURCES.md
  vendor-licenses/
```

**What `scripts/init-project` creates in a project** (nothing else — everything else comes from the plugin):

| In the project | What it is |
|---|---|
| `CLAUDE.md` | Only this project's own rules (stack, commands, style). The workflow rules are not copied here |
| `harness.json` | Project settings the harness needs, starting with the verify command (e.g. `{ "verify": "npm test" }`) |
| `docs/` | `product.md`, `decisions.md`, `interventions.md`, empty `features/` |

**Session rules hook:** ships in the plugin. At session start in a harness project it prints `templates/rules.md` (where docs live, branch and PR rules, stop-and-ask) into Claude's context. Because the rules live in the plugin, a harness update reaches every project at once; projects created before v0.4 should cut their `CLAUDE.md` down to the project-specific part.

**Stop hook (verify):** ships in the plugin. It runs the project's `verify` command from `harness.json` when code changed; in a repo without `harness.json` it does nothing. After three failures in a row it lets the agent stop and tells Quan.

**Safety hooks:** ship in the plugin and apply in every repo: block dangerous shell commands, block reading or leaking secrets. They match text in Bash commands, so they catch careless mistakes; they are not a security boundary, and they do not see the PowerShell tool (D32).

Machine prerequisites (not vendored): Claude Code, git, gh, Node.

## 8. Measurement

### 8.1 Feedback channels

The agent logs every intervention, so Quan never has to remember to:

1. **In chat during a run:** when Quan corrects, redirects or unblocks the agent, it drafts a log line; Quan confirms or edits it.
2. **PR comments (Gate A, Gate B, in between):** G5 logs each comment as a line.
3. **Fit score at Gate B:** Quan comments `Fit: N — <one sentence>` on the feature PR.

**Fit score** answers: "did I get what I wanted, for the effort I put in?" It catches what the intervention counts miss (zero interventions but the wrong product).

| Score | Meaning |
|---|---|
| 5 | Exactly what I wanted, I barely touched it |
| 3 | Got there, but with a lot of correcting |
| 1 | Faster to do it myself |

Read it as a trend over several features, never one. If after a few features it says nothing the other metrics don't, delete it.

### 8.2 Intervention log

Lives in the project at `docs/interventions.md` (projects never write into the harness). Quan reads it directly: repeated lines for one gear show what to fix or delete next.

```
date | feature | task | gear | type | what happened | what I wished the system had done
```

Types are split by **whose fault it was**:

| Type | Meaning | Harness fault? |
|---|---|---|
| `agent-mistake` | Agent got it wrong although the spec was clear | yes |
| `missing-context` | Agent lacked information it should have had | yes |
| `spec-gap` | Spec was vague or missing something (G1/G2 didn't dig deep enough) | yes |
| `manual-trigger` | Quan had to kick off something that should have run on its own | yes |
| `changed-mind` | Quan changed his mind | no |

Add new types when they appear.

### 8.3 No metrics, no benchmark (D30)

The harness is judged on real projects by the intervention log and the fit score. Cost of a session: Claude Code's `/cost`.

## 9. Milestones

**v0.1: Skeleton** — done (2026-11-15). **v0.2: Close the loop** — done; a live agent ran one feature end to end in `harness-sandbox` (v0.2.1).

**v0.3: Workflow v2 + the whole package** — done (2026-11-18); two features ran live in `harness-sandbox`, both merged, the second after a rebase.
- Feature branch + one feature PR (§4.1); spec on a draft PR at Gate A; several open features; `/next` picks across features (§4.2); fit score at Gate B.
- G4 becomes "self-review and mark ready" with Matt's `code-review`; G1 may use `prototype`.
- Bring in `find-docs`, `frontend-design`, `writing-for-agents`, the three safety hooks, and the Playwright MCP server (§6).
- Update selftest, the end-to-end test and a live smoke run in `harness-sandbox` for the new flow.
- **Exit criteria:** in `harness-sandbox`, a live agent takes one feature through grill → spec on a draft PR → approval → `/next auto` → ready PR → a comment applied → merge with fit score, while a second feature is open.

**v0.4: Machine cleanup** — done (2026-11-18).
- Workflow rules reach projects from the plugin at session start (§7); one version number for spec and plugin (D25).
- Install the harness plugin on the machine; remove from the machine everything the harness now provides or that duplicates a built-in (list in §9.1). The global `~/.claude/CLAUDE.md` shrinks to personal preferences.
- Every change to `~/.claude` is listed first and approved by Quan item by item. Nothing is changed before that review.
- **Exit criteria:** a fresh Claude Code session in any repo loads only the harness for workflow jobs (one of each).

**v0.5: UI workflow** — exit criteria met in the sandbox (2026-12-05, [run notes](https://github.com/Quannguyen830/harness/blob/036209b/benchmarks/2026-12-05-v0.5-ui-features.md)); release pending.
- Gear G2.5 Wireframe: screens Quan approves at Gate A before code (§4.10); G3 and G4 look at the built screens.
- **Exit criteria:** in `harness-sandbox`, a live agent takes one feature with a new screen and one changing an existing screen through wireframes → approval → build → PR with screenshots.

- **Auto lane** (§4.11): `/next <request>` takes clear or small work straight to a checked PR. **Exit criteria:** `--chars` takes under 4 minutes in the sandbox, verifier included, and passes the same tests as the Full lane's version.

**Then: dogfood.** The habit tracker, with Quan driving.

**After validation:** the harness becomes the base for all of Quan's other repos.

**Later, only when the intervention log shows real pain:** kanban board · contracts for special task types (data migration, architecture decisions; UI is §4.10) · eval and guardrails · decision-first review view · subagents · memory · automatic doc/code sync checks · triggering `/next` automatically from new PR comments.

### 9.1 Machine cleanup list (v0.4, approved item by item on 2026-11-18)

Backups of removed files: `~/.claude/backups/harness-v0.4-2026-11-18/`.

| On the machine | Action | Why |
|---|---|---|
| `harness` plugin | **Done:** installed from GitHub (`claude plugin marketplace add Quannguyen830/harness`) | It was only loaded with `--plugin-dir` until now |
| `mattpocock-skills` plugin | **Done:** uninstalled | The skills Quan uses are in the harness |
| `superpowers`, `feature-dev`, `github` plugins (disabled) | **Kept, disabled** (Quan's call; disabled plugins load nothing) | Unused |
| `code-review` plugin | **Done:** uninstalled | Duplicates built-in `/code-review`; the harness uses Matt's spec-aware one in G4 |
| `code-simplifier` plugin | **Done:** uninstalled | Duplicates built-in `/simplify` |
| `context7` plugin + `~/.claude/rules/context7.md` + `~/.claude/skills/find-docs` | **Done:** uninstalled; both files moved to the backup | Three docs-lookup tools; the harness carried `find-docs` until D30 |
| `frontend-design`, `playwright` plugins | **Done:** uninstalled | Now provided by the harness |
| `figma` plugin | **Done:** uninstalled | Not used |
| 3 safety hook plugins | **Done:** uninstalled (the harness runs the same code) | Now provided by the harness |
| `auto-stage`, `git-safety`, `protect-tests`, `config-guard` (disabled) | **Kept, disabled** (Quan's call) | Conflict with the workflow or block work on the harness; `protect-tests` may come back if the log shows weakened tests |
| `claude-code-hooks` marketplace | **Kept** (the 4 disabled hooks come from it) | — |
| `~/.claude/CLAUDE.md` | **Done:** cut to personal preferences (old copy in the backup and `CLAUDE.md.bak`) | Workflow rules live in the harness |

## 10. Non-goals (v0.x)

- No UI for the harness itself (projects' UIs are covered by §4.10).
- No unattended loop that merges or skips a gate. `/next auto` stops at every gate. (The Auto lane has no Gate A, and Quan still merges.)
- No multi-user or corporate features.
- No support for other people's workflows.
- No custom agent runtime.
- No automatic upstream updates.

## 11. Rules for agents working in this repo

- Read `docs/spec.md` before doing anything.
- Do not add a gear without a contract in `gears/` and Quan's approval.
- Every borrowed file gets a `SOURCES.md` entry.
- One component per job: check for an existing one before adding.
- Prefer deleting over adding options.
- Ask questions as in §4.7: a few in chat, a long list in the doc.
- Keep changes small: one gear per PR.
- Never change `~/.claude` without Quan's item-by-item approval.
- Before building, explain the step in plain words and wait for Quan; after building, update `docs/walkthrough.md` (principle 12).

## 12. Decisions and open questions

| # | Decision | Date |
|---|---|---|
| D1 | The harness is a **Claude Code plugin**, installed once and enabled machine-wide. Projects hold no copies. | 2026-11-14 |
| D2 | G1 starts from Matt's grill skill (mattpocock-skills 1.3.1, MIT). | 2026-11-14 |
| D3 | One entry command, **`/next`**, picks the gear from project state. | 2026-11-14 |
| D4 | ~~Task state ticked by the task's own PR~~ — superseded by D16. | 2026-11-14 |
| D5 | Docs are per **feature** (`docs/features/<NNN-slug>/grill.md`, `spec.md`), plus living `product.md` and append-only `decisions.md`. | 2026-11-14 |
| D6 | `/next auto` is opt-in; it never merges and never skips a gate. | 2026-11-14 |
| D7 | The plugin's Stop hook runs the project's verify command from `harness.json`. | 2026-11-14 |
| D8 | The agent drafts intervention-log lines from chat and PR comments; Quan confirms. | 2026-11-14 |
| D9 | Questions: a few in chat, a long list in the doc. | 2026-11-14 |
| D10 | Decision-first review view: not now; revisit Plannotator if Gate B reviews get heavy. | 2026-11-14 |
| D11 | Intervention log lives in each project; ~~the harness collects it~~ (D30). Types are split by whose fault it was. ~~Headline metric is error rate~~ — superseded by D29, then D30. | 2026-11-14 |
| D12 | Three layers: upstream → harness → projects. Upstream changes come in only by Quan's choice. | 2026-11-14 |
| D13 | One component per job machine-wide. | 2026-11-14 |
| D14 | **Gear** = workflow step with a contract; **component** = skill, command, hook, agent, template, script or MCP server. Repo is organised by component kind; `gears/` holds only contracts. | 2026-11-14 |
| D15 | **One branch and one PR per feature** (`feature/<NNN-slug>`): grill, spec, every task commit and fixes travel together; nothing is committed straight to `master`. | 2026-11-18 |
| D16 | Gate A = review of the spec on the **draft** feature PR (approve on GitHub or "approved" in chat). Each task is one commit that ticks its checkbox. | 2026-11-18 |
| D17 | **Several features may be open at once**; `/next` picks the most urgent step across them (§4.2). Replaces "finish the open feature first". | 2026-11-18 |
| D18 | Fit score (5/3/1 scale, §8.1) is given as a comment at Gate B and recorded in the spec inside the feature PR. Reviewed after a few features; deleted if it adds nothing. | 2026-11-18 |
| D19 | G4 = self-review with Matt's `code-review` (standards + spec), then mark the PR ready. | 2026-11-18 |
| D20 | **The harness is the whole package** (principle 11): every workflow component and MCP server comes from it; `~/.claude` keeps only machine and personal settings (§3.2). | 2026-11-18 |
| D21 | (Partly superseded by D30.) Bring in `prototype`, `writing-for-agents`, `code-review` (Matt), `frontend-design`, `find-docs`, Playwright MCP and three safety hooks. Figma is not kept. | 2026-11-18 |
| D22 | Matt's issue-tracker flow is wanted, but only after the basic workflow is validated on the dogfood. | 2026-11-18 |
| D23 | Gate A approval is "approved" in chat or as a PR comment (GitHub's Approve is impossible on one's own PR). A PR comment is handled once a `[harness]` reply follows it. `/next` does all work it can before stopping for anything that needs Quan. | 2026-11-18 |
| D24 | Principle 12: Quan understands every piece. Smaller steps, explained first; each version ships with an updated `docs/walkthrough.md`. | 2026-11-18 |
| D25 | One version number: the spec carries the plugin's version (`plugin.json`), bumped together at each release and tagged `vX.Y.Z`. The old separate spec numbering (spec v0.3 → code v0.2, spec v0.4 → code v0.3) ends at 0.4.0. | 2026-11-18 |
| D26 | **UI features get wireframes before code** (§4.10): gear G2.5 draws a low-fidelity HTML wireframe, rendered to mobile and desktop PNGs, for every new or layout screen; Gate A approves spec and wireframes together. Screens have project-wide names in `docs/design.md`. Screenshots in the PR; no video yet. | 2026-11-29 |
| D27 | **The visual direction is picked at Gate A, like a stack or schema; the system proposes, Quan picks by sight** (he is not a designer): the first UI feature's grill asks about the feel in plain words, G2.5 draws 3 full-colour style tiles with `frontend-design` and recommends one, Quan comments a letter (approving alone takes the recommendation). The chosen tokens go into `docs/design.md`; G3 only follows them. Wireframes and tiles are approved in the feature's own draft PR, not a separate design PR. (Before: the first UI task chose the look and Quan saw it at Gate B, after the code.) | 2026-12-06 |
| D28 | **Wireframe PNGs and screenshots stay in the project repo** for now (4–8 files of 20–60 KB per UI feature). Revisit when `docs/features` passes ~50 MB or cloning gets noticeably slow; then move images to an image host and keep only links. | 2026-12-06 |
| D29 | ~~Measure cost beside quality, with thresholds and a replay set~~ — superseded by D30 before any of it was merged as code. | 2026-12-08 |
| D30 | **Cut what Quan's work doesn't use.** Removed skills `codebase-design`, `domain-modeling`, `find-docs`, `diagnosing-bugs`, `prototype`; scripts `upstream-diff`, `collect-logs`; `benchmarks/`, the metrics and the replay set. None of the skills was ever called in a logged session, and one user's few features can't give a benchmark that means anything. Everything is in git at `036209b` if the log shows it is missed. | 2026-12-19 |
| D31 | **Drop the `case-insensitive-guard` hook.** It never blocked anything in the hook log (2026-09 to 2026-12), is the longest safety hook (520 lines), and 34 of its 79 upstream tests fail on Windows. Committed files can be restored from git. Last version at `036209b`. | 2026-12-19 |
| D32 | **Safety hooks: fewer, narrower Bash rules.** 10 of the 11 blocks found in the session transcripts were wrong: rules matched across separate commands, or never checked for `.env` at all. Each rule now stays inside one command, `process.env` is not a `.env` file, and the guessing rules (`xargs`, `find -exec`) are gone, so `find … -exec cat` on a `.env` is no longer caught. Dangerous text inside a commit message or heredoc can still be blocked: ignoring quoted text would let `bash -c "…"` through. | 2026-12-19 |
| D33 | **Two lanes.** Auto is the default for work with a clear goal, or small enough to undo with a revert: no grill, spec or Gate A; a pstack playbook, then a check by an agent that didn't write the code; Quan merges. Full keeps G1 to G5 for big work with an unclear goal. Why: small work paid for the whole workflow with no better result (§4.11). Playbooks are adapted from pstack instead of written here. `bug-fix` and `prototype` return as playbooks, not as the skills D30 removed. Later, each with Quan's yes: the agent merges Auto work itself; `interrogate` for risky changes. | 2026-12-19 |
| D34 | **One choice per request, kept on the branch.** `/next` picks the playbook and the lane from one table instead of a lane first and a playbook later. An `auto/<playbook>/<slug>` branch carries the request in its first commit, because a resumed branch had to guess both. Two limits on Auto, after a routing trial sent a React rewrite (against "zero dependencies") and a page storing text (against "text is never stored") straight to code: a request that breaks a recorded rule gets one question first, and a new screen takes the Full lane for its wireframe. So do sign-in, payments and new places for people's data: a later trial sent Google sign-in to Auto. | 2026-12-20 |
| D35 | **A backlog on GitHub Issues, from Matt's `triage`** (§4.12); replaces D22's wait for the dogfood. Four type labels that name the playbook or the Full lane, two states. `/next` takes the oldest ready ticket when no open work is left, and pauses at 3 PRs waiting for Quan. Only issues and comments written by Quan are read. | 2026-12-20 |
| D37 | **The lane follows four criteria, and the spec is half a page.** Quan's idea, after "big and unclear" sent the same request to different places and overlapped with the `prototype` row. Any one of data, API, costly choice or unclear "done" means Full; the first commit names which. A new screen, sign-in and payments no longer mean Full by themselves (replaces that part of D34). Two readings are fixed: a new optional CLI flag is not an API change, and a detail with a sensible default is not a costly choice. The spec keeps what Quan decides on at Gate A (problem, decisions and the ways not taken, done when, out of scope; UI with screens) and drops user stories, EARS criteria and test seams; its `Done when` lines are the tasks. D36 is the verifier in harness#33, not merged. Next, separately: Full builds with the Auto playbooks instead of its own steps. | 2026-12-23 |

Still open:

- Stop conditions beyond §4.7 — add as the intervention log shows them.
