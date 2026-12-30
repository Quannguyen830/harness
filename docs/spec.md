# Harness — Spec

> Version: 0.5.0 — one number for the spec and the code: this spec describes the plugin at the same version and git tag (D25). `selftest` checks that the two match.
> How the harness works today, in Vietnamese for Quan: [walkthrough.md](walkthrough.md). History of each version: [reports/](reports/).

## 1. What this is

A lightweight, personal agentic harness for building software — and **Quan's foundation for every repo he builds**.

- **Quan is the manager / tech lead.** He decides *what*, defines inputs and outputs, approves the spec (Full lane), and reviews the kinds of change that are costly to get wrong (§4.4).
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
9. **One of each.** Exactly one component per job across the whole machine. If the harness has a skill for asking Quan, no other one is installed.
10. **Code follows docs.** Docs change first; code is derived from them. Docs and code of a feature travel together on one branch.
11. **The harness is the whole package.** Every skill, command, hook, agent and MCP server Quan's projects use comes from the harness. Nothing workflow-related is installed on the machine outside it.
12. **Quan understands every piece.** The harness is only useful if Quan can explain what each step and each file does. Work moves one small step at a time: explain the step, wait for Quan to follow it, then build. `docs/walkthrough.md` (in Vietnamese) describes only how the harness works today, in at most 150 lines: a change to the workflow edits the passage it affects, in the same PR. Reasons go to §12, history to `docs/reports/`. A change Quan can't explain back is not done.

## 3. Architecture

### 3.1 Three layers

```
Layer 1: UPSTREAM        mattpocock-skills, pstack, Anthropic's official plugins, ...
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
| What | One step of the workflow: `/next`, `/inbox`, Spec, Wireframe, Auto, Feedback, Triage | One concrete artifact |
| Kinds | One kind | **skill**, **command**, **hook**, **agent** (subagent), **template**, **script**, **MCP server** |
| Defined by | A contract `gears/<name>.md` (§5) | The file itself, plus a `SOURCES.md` line if borrowed |
| Relation | Assembled from one or more components | May be shared by several gears, or used on its own outside any gear |

Which gear uses which components:

| Gear | Components |
|---|---|
| `/next` | command `next`, scripts `next-state`, `lane`, `init-project` |
| `/inbox` | command `inbox`, script `inbox`; skill `triage` to settle a ticket |
| Auto | skill `auto` (five playbooks and a verifier brief, from pstack; `approved-spec.md` for the Full lane); skill `tdd`; skill `triage` for what waits for Quan; script `merge-pr` with its list of kinds `merging.md`; hook `verify`; for screens script `screenshot`, MCP server `playwright` |
| Spec | skill `spec` (asks with Matt's `grilling` method) + template `spec.md` (half a page) + scripts `new-feature`, `check-spec` |
| Wireframe | skill `wireframe` + script `screenshot` + template `design.md`; skill `frontend-design` for the style tiles |
| Feedback | skill `feedback` + script `pr-feedback`; script `screenshot` to re-render a wireframe |
| Triage | skill `triage` (Matt's, with his agent brief) |
| *(on demand)* | skill `writing-for-agents`; safety hooks |

Rules that follow:

- **Contracts apply to gears:** no step exists without a contract.
- **"One of each" applies to components:** one skill that asks, one brief that checks, on the whole machine.
- **Deleting:** delete a gear by deleting its contract; then delete any component no gear or on-demand use still needs.
- The table above is the starting point; the contracts in `gears/` are the source of truth once built.

## 4. Workflow

### 4.1 The big picture

Work takes one of two lanes. **Auto** (§4.11) is the default and goes straight to a checked PR. **Full** is for a change with something Quan has to settle before the code: he approves a half-page spec first, and then the same Auto gear builds it (D38). §4.1 to §4.10 describe the Full lane.

In the Full lane the unit of work is a **feature**: first a PR with its spec, then one small PR for each `Done when` line, each merged before the next one starts (D46).

```
master ───────────●──────────────●──────────────●──────────────●  last line merged = feature done
        \         / \            / \            / \            /
         spec.md    T1 ─ check     T2 ─ check     T3 ─ check
  feature/001-…     build/001-…/t1 build/001-…/t2 build/001-…/t3
              ▲              ▲              ▲              ▲
     Gate A: Quan approves   └── merged, or Gate B first ──┘
     the spec, which merges it
```

```
Request
 → [Spec]       branch feature/<NNN-slug>; agent asks Quan the costly choices, writes half a page, opens a DRAFT PR
 → [Wireframe]  only if the spec adds or restructures screens: a low-fidelity wireframe per screen
 → ⛔ Gate A     Quan approves the spec (and wireframes) on the draft PR; his approval merges it
 → [Auto]       same steps as the Auto lane for one "Done when" line: build, check by another agent, PR ready
 → [Merge]      the agent merges; the next line starts, until none is left
 → ⛔ Gate B     instead, for a kind of change Quan reviews first (§4.4)
 → [Feedback]   whenever Quan comments on the PR
```

### 4.2 How Quan drives it: `/next` and `/next auto`

Quan gives work with `/next <request>` and answers what needs him in `/inbox` (§4.13). Plain `/next` is mostly the agent's: it calls it after a merge, an approval or an answer.

Quan never has to remember which gear comes next. `/next` is the dispatcher gear: it reads the state of the repo and GitHub and calls the one gear that is due.

| Command | What happens | Use it when |
|---|---|---|
| **`/next <request>`** | Chooses the playbook and the lane (§4.11), says which and why, and starts: building right away, or the questions of the Spec gear. Saying "full" forces the Full lane. Always allowed, even while other work is open | You want something new |
| **`/next`** | Runs **one** step, then stops and says what comes next | You want to watch each step |
| **`/next auto`** | Keeps running steps until something needs Quan: a gate, a question, or a stop condition. Never skips a gate | You want to hand over and come back later |

Example: after Gate A on a spec with lines T1–T3, `/next` builds T1, has it checked, merges it and goes on with T2, until a PR or a ticket needs Quan. If a build is interrupted, the next `/next` goes on with its branch.

**Several features can be open at once.** `/next` first works out each open feature's own state:

| State of one feature | Its step | Kind |
|---|---|---|
| A comment on its PR has no `[harness]` reply after it | **Feedback** | work |
| Its PR is ready, not in conflict and not labelled `needs-quan` | **Merge** it, or label it | work |
| An `auto/` branch has no ready PR yet, or its PR conflicts with `master` | **Auto** — finish it | work |
| Spec on `master`; a `build/` branch has no ready PR, or its PR conflicts with `master` | **Build** — finish that line | work |
| Spec on `master`, no PR of it open | **Build** — the first unticked line that no ticket holds back (§4.6) | work |
| Spec has `> Wireframes: pending` and its draft PR exists | **Wireframe** | work |
| Spec written, no draft PR yet; or approved, its PR not merged yet | **Spec** — open it, or merge it | work |
| *(no open work left, fewer than 3 PRs waiting)* a ticket is `ready-for-agent` | **Ticket** — take the oldest (§4.12) | work |
| A `> QUESTION` block is open in its docs, or the PR of its next line was closed without a merge | **question** — remind Quan | needs Quan |
| Spec missing or `Status: asking` | **Ask** — the Spec gear goes on with its questions | needs Quan |
| Spec drafted, not approved | **⛔ Gate A** — point Quan to the draft PR | needs Quan |
| Its PR is labelled `needs-quan` | **⛔ Gate B** — point Quan to the PR to review | needs Quan |

Then it picks: **work before anything that needs Quan**, and within each kind the order of the table, oldest feature first. So `/next auto` finishes every piece of work it can do alone, and only then stops with the list of everything waiting for Quan. With no open feature it asks for the next idea; outside a harness project (no `harness.json`) it offers to run `init-project`. If GitHub can't be read, it stops with `blocked` instead of guessing from half the state.

`/next` switches to the right branch itself (pulling it first) before running a step.

**Sessions (D49).** Quan can give work in any session; the agent starts **one session per ticket or feature**, in its own worktree, and gives him the link.

- A feature's session writes the spec and then builds its lines in order. It uses a subagent only for the independent check.
- **One piece of work at a time in a project.** Different projects can run in parallel.
- **What is taken is read from the branch:** each new branch is pushed at once with a first commit. When a branch had a commit within the last hour (`recentCommit`), another session asks Quan before continuing it; when other work seems to be running (`busy`), nothing new is started.
- Nothing is kept in a session that isn't in its branch, PR or ticket, so any session can take over when one is gone.
- In a terminal, where an agent can't start sessions, the work is done in the session Quan is in.

### 4.3 Gears

| Gear | Triggered when | Input | Output | Stops when |
|---|---|---|---|---|
| Auto | `/next <request>` in the Auto lane, an unfinished `auto/` or `build/` branch, or an approved spec with a line to build | The request or the approved spec, `docs/product.md`, the code | One PR with a verifier's `PASS`, merged or waiting for Quan's review, in the Full lane for one `Done when` line; or an answer or prototype in chat | PR merged or waiting for Quan, or a stop in §4.11 |
| Triage | Quan asks to add, see, answer, change or drop a ticket; or something waits for him while the agent builds | The request, the code, existing issues | One GitHub issue per change: agent brief, one type and one state label | Issue created, or a question for Quan |
| Spec | `/next <request>` in the Full lane, or a spec that is `Status: asking` | The request, `docs/product.md`, `docs/decisions.md`, the codebase | Branch `feature/<NNN-slug>` with `spec.md`, at most half a page (problem, decisions and the ways not taken, done when, out of scope; plus Data when stored data changes and UI with screens); a **draft PR** to `master` | A round of questions asked; or the spec passes `check-spec` and the draft PR is open → Gate A |
| Wireframe | Spec has `> Wireframes: pending`, draft PR open | The spec's UI section, `docs/design.md`, the running app (for screens that exist) | Per new/layout screen: `wireframes/<screen>.html` + one PNG per state and screen size, shown in the spec with numbered notes; three style tiles while no visual direction is chosen; `docs/design.md` lists the screens; `> Wireframes: done` | Every such screen drawn, check-spec passes → Gate A |
| Feedback | A comment on a PR has no `[harness]` reply after it | The comments | Docs first, then code; verify; pushed to the same branch; one `docs/interventions.md` line per comment; one `[harness]` reply | Docs, tasks and code consistent again |

### 4.4 Gates

- **Gate A — approve the spec.** One approval covers the spec and its wireframes (§4.10). The spec is on the draft PR, so Quan reads it on GitHub and can comment on any line; the Feedback gear applies the comments. To approve, Quan says "approved" in chat or comments "approved" on the PR; the agent records `Status: approved` in the spec and pushes. The agent then squash-merges the spec PR, after checking that it holds nothing but docs. If Quan merges it himself, that is his approval. Either way the agent goes on to build the first line, without a second prompt (D48). (GitHub's own "Approve" button is not available: the agent works through Quan's GitHub account, so Quan is the PR's author, and authors cannot approve their own PRs.) Quan never has to edit the file himself.
- **A comment counts as handled** once a `[harness]` reply is posted after it. That gear always ends with such a reply, so pushing commits never hides an unanswered comment. Only comments by Quan's own account count: on a public repo a stranger's text would be read as instructions.
- **A waiting comment is noticed at session start (D48).** The hook that loads the rules also names Quan's open PRs with such a comment, and the agent says so in its first answer, whatever he asked. It says nothing when there is none, and nothing goes wrong without network or `gh`. Nothing watches a PR in between.
- **Gate B — review before the merge, for some kinds of change only (D50).** Every checked PR gets one of three levels, in both lanes and every project with a `harness.json`:

  | Level | When | What happens |
  |---|---|---|
  | `first` | Saved data is changed or deleted; sign-in, permissions, secrets; money or a paid service; deploying or sending; an API others use, unless it is exactly as in the approved spec; a costly choice nobody settled; the check failed or missed something important | It is labelled `needs-quan`, and its first lines say why, where to look and what breaks if it is wrong. Quan merges it or says "merge it" |
  | `later` | The user notices a change, or the agent made a choice that is easy to change | The agent merges; Quan looks when he likes |
  | `none` | None of the above fits | The agent merges |

  The level is set after the code is written and checked, from what the diff touches. The playbook, chosen before any code, says how to work and has no say in it: one bug fix is `none`, another touches sign-in and is `first`. The builder and the verifier each name the kinds they see, the higher level wins, and doubt means `first`. A label is never taken off again by an agent's later judgement. `scripts/merge-pr.mjs` applies this and is the only way an agent merges code: it also wants the exact code the verifier passed, no unanswered comment, the latest `master` underneath and a green `verify`. A PR that changes `harness.json`, and so its own check, always waits. Two agents can still both misjudge a change; then a revert undoes one commit.
- **Work ends in one of two states:** merged, or waiting for Quan with a reason. A ready PR in neither is work for `/next`, so a forgotten label doesn't hide it.
- **How a PR is merged (D46):** always a squash merge, then its branch is deleted, so one PR is one commit on `master`. PRs are never stacked: a squash merge would put the ones on top out of step with `master`. Work that needs a waiting PR waits for its merge, and says so with `Depends on #<n>` in its ticket; meanwhile the agent takes independent work, or stops if there is none.

### 4.5 Docs in a project, and keeping them in sync with code

```
docs/
  product.md               # the CURRENT truth about the system (living doc)
  walkthrough.md           # for Quan, in Vietnamese: how to run the app and what it does now (D44)
  decisions.md             # project-wide decision log, append-only
  design.md                # visual direction and the list of screens (projects with a UI, §4.10)
  interventions.md         # intervention log for this project (§8)
  features/
    001-streaks/
      spec.md              # half a page: problem, decisions, done when (= the tasks), out of scope
      wireframes/          # <screen>.html + PNGs, only for features with a UI
      screenshots/         # the built screens, only for features with a UI
```

- Feature specs are **history**; `product.md` is **the present**. A task that changes behaviour updates `product.md` in the same commit.
- `product.md` is for agents; **`walkthrough.md` is for Quan**: how to run the app, what it does now, what the latest PRs added, and what the agent chose alone with how to change it. At most 150 lines. The first change that gives the project something to run creates it, a change he can notice updates it in the same PR, and the verifier checks it.
- Decisions that outlive a feature go into `decisions.md`; feature-local decisions stay in that feature's `spec.md`.
- **Everything reaches `master` through a PR**: the approved spec in its own, then each line with its code and docs. No docs are committed straight to `master`.
- **Spec first:** when a comment changes *what* the feature should do (a `Done when` line, the scope, a decision), the Feedback gear edits the spec first and then the code, in the same PR. A change to a line that is already merged becomes a new line. When it only changes *how* (code within the spec), the spec stays as it is.
- Automatic semantic doc/code checks are out of scope for now.

### 4.6 Tasks and their state

- The `Done when` lines of the feature's `spec.md` are its tasks: ``- [ ] T3: <result> → `<test or command>` ``.
- **One line = one small PR** that leaves the app working when merged on its own. It ticks its line (`- [x]`), so a task is done when its PR is merged, and the feature when every line is ticked on `master`.
- **Branches:** `feature/<NNN-slug>` for the spec, `build/<NNN-slug>/t<n>` for line T`<n>` (`t<n>-2` for another try, never the same name again). That name is how `/next` finds the parts of a feature. The prefix differs because git can't hold `feature/001-x` and `feature/001-x/t1` side by side.
- They are built in the order they are written, each after the merge of the one before.
- **A line only Quan can finish** is held by its `needs-quan` ticket, through `Spec line: <NNN-slug>/T<n>` in the ticket. `/next` skips it while the ticket is open and goes on with the next line.
- **Try one part early (D47):** when a feature brings a new screen, or content made in bulk, its first line is a small part Quan can really use, marked `(try)`, such as one exercise out of ten. With its PR the agent opens a `needs-quan` ticket that says how to try it; `Try first: <NNN-slug>` in the ticket holds every other line. Quan agrees and the build goes on, or he wants changes, and that part is changed and tried again. `check-spec` asks for the mark when there is a new screen; content in bulk is the agent's to spot.
- A feature Quan gives up on gets `> Status: dropped`.

### 4.7 Stop-and-ask rule

While building, the short list in §4.11 applies to both lanes. With an approved spec the agent also stops when a decision in the spec, a `Done when` line or the scope would have to change. After three failed checks its PR waits for Quan with what still fails (§4.4).

**How to ask:**

- **Up to ~3 questions:** ask in chat, each with options and the agent's recommended default.
- **A longer list:** write them into the doc, directly under the section they concern, then tell Quan in chat where they are. Quan may answer in chat ("T3: B"); the agent folds every answer into the doc and removes the `> QUESTION` block.

```markdown
> QUESTION (task T3): Should a missed day reset the streak to 0 or pause it?
> Options: A) reset  B) pause — default: A
```

### 4.8 Asking in rounds

- The agent asks only what a wrong guess would make costly, and writes each answer into the spec. If nothing is open, it doesn't ask.
- **Two questions are never skipped** unless the request or `docs/decisions.md` answers them: the stack, for a project without code, and the devices, for its first screens (D42).
- **Stored data is agreed field by field** in the spec's `## Data` section, so Quan sees at Gate A what will be hard to change later.
- Each round asks at most **5 questions** so Quan can answer quickly. There is **no limit on rounds**: a vague idea simply takes more rounds, and a vague question is split into smaller ones in later rounds.
- When a question is about how something should look or behave, the agent may build a throwaway prototype instead of asking in words.

### 4.9 Example: one feature, end to end

1. `/next I want a habit tracker` → branch `feature/001-habit-tracker`; the agent asks Quan about the costly choices.
2. Once they are settled, it finishes the half-page spec with lines T1–T3, opens a draft PR and stops at Gate A.
3. Quan comments on two lines of the spec; `/next` applies them. Quan approves, and the spec PR is merged.
4. `/next` → T1 on its own branch, a check by an agent that didn't write it, a PR. It stores habits as the spec says, so the agent merges it and goes on with T2. Meanwhile Quan can start `/next export to CSV` as a second feature.
5. T2 deletes old check-ins, so its PR waits at Gate B and says what to look at. Quan leaves one comment; `/next` applies it and has the change checked again. He says "merge it", and T3 follows.

### 4.10 Features with a UI

In the Full lane, Quan sees and approves every screen before code builds it; a screen alone doesn't put work in the Full lane (D37). The unit is the **screen**, not the task:

- **Screens have project-wide names** (`habit-list`), listed in `docs/design.md` with a link to their latest wireframe. Specs, wireframes, tasks (`(screens: habit-list)`) and screenshots use the same name, so a later feature changing a screen reuses it.
- **Screen sizes:** `docs/design.md` names the sizes the app is built for, `> Screen sizes: mobile, desktop` or one of them (390px and 1280px wide). Wireframes, screenshots, `check-spec` and the verifier cover only those; without the line, both (D41).
- **The Spec gear classifies each screen** in the spec's `## UI` section by what changes for the user:

| Kind | What changes | Before Gate A | At Gate B |
|---|---|---|---|
| `new` | The screen doesn't exist yet | Wireframe | Wireframe beside the built screen |
| `layout` | Structure, content or flow of an existing screen | Today's screen ("before") beside the wireframe, notes only on what changes | Wireframe beside the built screen |
| `style` | Spacing, colour or type, within `docs/design.md` | Nothing | Before beside after |

  Quan can reclassify a screen at Gate A with a comment.
- **A wireframe** is a low-fidelity HTML file (grey boxes, real content, numbered badges) rendered to one PNG per state and screen size by `scripts/screenshot.mjs`. The spec shows the images and one note line per block, saying what the user does with it (D43), so Quan comments on a single line of the PR; the Feedback gear edits the HTML and renders again. Look and feel are not in the wireframe: the first feature with screens also gets three full-colour **style tiles** (palette, type scale, basic parts, drawn with `frontend-design` from Quan's answers on feel), one recommended; Quan picks one at that Gate A by commenting its letter, its tokens go into `docs/design.md`, and later features follow it (D27). Images are committed to the project repo (D28).
- **At Gate A the agent asks which blocks Quan can do without.** A block the spec doesn't need is dropped before he sees it.
- **The Auto gear** builds each screen to its wireframe, looks at it at every screen size of the app before the line counts as done, and puts the final screenshots beside the wireframes in the PR body. The verifier measures the built screen against the wireframe itself. Video and GIFs are not used yet.

### 4.11 The Auto lane

For work with nothing Quan has to settle first. A measured example: the `--chars` flag took the Full lane 7 min 56 s and plain Claude Code about 1 min, for the same behaviour.

| | Auto (default) | Full |
|---|---|---|
| When | None of the Full criteria fits | At least one fits: stored **data** changes shape; an **API** for other systems is added or breaks; there are two or more ways and the wrong one is **costly** to undo; it is **unclear when it is done**. Or Quan says "full" |
| Branch | `auto/<playbook>/<slug>` | `feature/<NNN-slug>`, then `build/<NNN-slug>/t<n>` |
| Written down | Code, tests, `product.md`, `walkthrough.md`, PR body | Also a half-page spec, and wireframes for screens |
| Quan's stops | Gate B, for some kinds of change | Gate A, then the same |

1. **Choose once, in two steps.** First the kind of work: `feature`, `bug-fix`, `refactoring`, `investigation` or `prototype`. Then, for the three that change code, the lane: the agent notes which Full criteria fit (`commands/next.md` says when each does and doesn't), and `scripts/lane.mjs` turns them into the lane and a line for the branch's first commit, such as `Lane: full (data, unclear-done)`. It says so in one line and starts.
2. **Check it against what is decided.** A request that breaks a decision, or a rule in `product.md`, without showing that Quan knows gets one question before any code. With Quan's yes it stays in Auto and the doc changes in the same PR.
3. **Follow the playbook.** The branch name holds the playbook and its empty first commit holds Quan's request and the `Lane:` line, so `/next` can resume it in any session without choosing again. `investigation` and `prototype` end in chat, with no branch or PR.
4. **Have it checked.** One fresh subagent that didn't write the code runs the change as a user would and answers `PASS`, `PASS+NOTES` or `FAIL`. It gets the request, not the builder's conclusions. A result that differs from the request's words is a `FAIL`, even a deliberate one. Playwright calls stop after 2 minutes (`.mcp.json`), because one trial hung for 30. A pass ends the checking: its notes go into the PR for Quan. After a fix, a fresh verifier rechecks only what changed (D39).
5. **Open the PR** with the goal, what changed, the verifier's evidence and how to undo it, and merge it unless Quan reviews it first (§4.4).

After step 2 the agent asks only before **an action a revert can't undo** (data, sending, deploying, permissions, secrets, paid services, formats others use) or for **a choice only Quan can make**. Anything else it decides and reports.

**With an approved spec** the same steps apply to one `Done when` line at a time, each on its own branch from `master`. The verifier also checks the decisions and the wireframes of the line's screens, and on the last line the whole feature (`skills/auto/approved-spec.md`).

The steps come from pstack's playbooks (`SOURCES.md`), with the parts that call other pstack skills or need Cursor taken out.

### 4.12 The backlog

Work for later lives in GitHub Issues. Quan only talks in Claude Code; the agent writes the issues. He says "add to the backlog: X", and the agent checks whether X exists or was rejected, reproduces a bug, asks what is missing, and creates the issue.

- **One type**, for a ticket with something to build: `feature`, `bug-fix`, `refactoring` (the playbook) or `full`. It is chosen once, when the ticket is written.
- **One state:** `ready-for-agent`, or `needs-quan` with the reason at the top of the issue. A `full` ticket is always `needs-quan`: its questions need him.
- **Picking:** once no open work is left to do alone, `/next` takes the oldest `ready-for-agent` ticket. With **3 PRs waiting for Quan** it stops instead, so that a long backlog doesn't become a pile of conflicting PRs.
- **Waiting for other work:** a ticket with `Depends on #<n>` is left alone until that PR is merged or that ticket is closed.
- **Taken** is read from the branch, `auto/<playbook>/issue-<n>-<slug>`, so there is no "in progress" label to forget.
- **Done:** the PR says `Closes #<n>`, and the merge closes the issue. If the PR is closed without a merge, the ticket waits for Quan instead of being tried again.
- **Only Quan's issues, and only his comments on them, reach an agent.** A repo may be public, and a stranger's text would be read as instructions.

The skill comes from Matt's `triage`. His five states serve a project where strangers report issues; here Quan answers in chat, so two are enough. `to-tickets` isn't taken: a spec's `Done when` lines already split big work.

**What waits for Quan gets a ticket too (D45), and the agent opens it without being asked:**

- one for each task only he can do, such as judging content or adding a key;
- one for the first part of a feature he should try before the rest is built (§4.6);
- at most one per PR, for the choices the agent made alone that he would notice or might want otherwise. Details only a reader of the code would see stay in the PR body.

Each stands on its own: what it is, what to do step by step, how to answer, and for a choice how to change it. The PR and the chat link it, and an existing ticket is updated instead of duplicated. It carries `needs-quan` and no type, because there is nothing to build yet. The merge doesn't wait for his answer. Once everything is answered the ticket closes, or becomes `ready-for-agent` when a merged choice has to change. The format is in `skills/triage/waiting-for-quan.md`.

### 4.13 The inbox

`/inbox` is the one command Quan has to remember. It covers every GitHub repo of his that has a `harness.json`, in one list from `scripts/inbox.mjs`:

| Group | What is in it |
|---|---|
| Needs Quan | `needs-quan` tickets and PRs with their reason, specs with a question or at Gate A, a line whose PR was closed, sessions that wait for him. What blocks an agent comes first, then the oldest |
| State unknown | Whatever fits no other group: a PR without a label or a reason, a branch without a PR, a wrongly labelled ticket. A forgotten label can't hide work |
| Merged without him | PRs of level `later` (§4.4) from the last 7 days |
| Can be cleaned up | Branches of merged or closed PRs, finished sessions |

- **He answers there,** one item at a time. The agent records the answer in the ticket or PR, and work that it frees starts at once in its own session.
- **Nothing is closed, deleted or archived without his yes** to that list.
- **If GitHub can't be read, it says so.** An empty list means that nothing waits; when a list was cut off, a note says so. Only what he wrote is read; PRs by others are counted, not shown.
- **`/next` is for work, `/inbox` for what stops it.** `/next` knows one project and picks the next step; the inbox knows them all and picks nothing.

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
| mattpocock-skills 1.3.1 (MIT) | `grilling` (the Spec gear's questions); `tdd` | In v0.2 |
| mattpocock-skills 1.3.1 (MIT) | `writing-for-agents` (editing the harness itself) | **v0.3** |
| GitHub Spec Kit (MIT) | One spec template per feature; its structure was replaced by the half-page spec (D37) | In v0.2, cut in v0.5 |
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
    walkthrough.md       # how the harness works today, for Quan (Vietnamese)
    reports/             # build and review reports
  gears/                 # contracts only: next.md, spec.md, wireframe.md, auto.md, feedback.md, triage.md
  # components, organised by kind (the standard Claude Code plugin layout):
  skills/                # auto/, spec/, wireframe/, feedback/, triage/, tdd/, ...
  commands/              # next.md
  hooks/                 # hooks.json, verify.mjs, safety hooks
  agents/                # empty until a gear needs a subagent
  templates/             # spec.md, design.md, rules.md, project scaffold files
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

**Session rules hook:** ships in the plugin. At session start in a harness project it prints `templates/rules.md` (where docs live, branch and PR rules, stop-and-ask) into Claude's context. It then names the PRs where a comment from Quan waits (§4.4). Because the rules live in the plugin, a harness update reaches every project at once; projects created before v0.4 should cut their `CLAUDE.md` down to the project-specific part.

**Stop hook (verify):** ships in the plugin. It runs the project's `verify` command from `harness.json` when code changed; in a repo without `harness.json` it does nothing. After three failures in a row it lets the agent stop and tells Quan.

**Safety hooks:** ship in the plugin and apply in every repo: block dangerous shell commands, block reading or leaking secrets. They match text in Bash commands, so they catch careless mistakes; they are not a security boundary, and they do not see the PowerShell tool (D32).

Machine prerequisites (not vendored): Claude Code, git, gh, Node.

## 8. Measurement

### 8.1 Feedback channels

The agent logs every intervention, so Quan never has to remember to:

1. **In chat during a run:** when Quan corrects, redirects or unblocks the agent, it drafts a log line; Quan confirms or edits it.
2. **PR comments (Gate A, Gate B, in between):** the Feedback gear logs each comment as a line.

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
| `spec-gap` | Spec was vague or missing something (the Spec gear didn't ask) | yes |
| `manual-trigger` | Quan had to kick off something that should have run on its own | yes |
| `changed-mind` | Quan changed his mind | no |

Add new types when they appear.

### 8.3 No metrics, no benchmark (D30)

The harness is judged on real projects by the intervention log. Cost of a session: Claude Code's `/cost`.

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

**v0.5: Two lanes, wireframes, backlog** — done (2026-12-23).
- **Auto lane** (§4.11): `/next <request>` takes work with nothing to settle straight to a checked PR. The lane follows four criteria (D37).
- **Full lane** (§4.1): Quan approves half a page, then the change is built the same way as in Auto (D38). An agent that didn't write the code checks it; a recheck covers only the fix (D39).
- **Wireframes** (§4.10): Quan approves new and restructured screens at Gate A before code.
- **Backlog** on GitHub Issues (§4.12).
- **Cut** (D30, D31, D38): skills, scripts, a hook and a benchmark that weren't used, and the Full lane's own steps.
- **Exit criteria, met in `harness-sandbox`:** one feature with a new screen and one changing a screen went through wireframes, approval and build (2026-12-05); `--chars` took about 3 minutes in the Auto lane, verifier included, against nearly 8 before (D33); ticket #11 went from the backlog through the new Full lane to a ready PR (2026-12-23).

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
| `code-review` plugin | **Done:** uninstalled | Duplicates built-in `/code-review` |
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
- No unattended loop that skips a gate. `/next auto` stops at every gate.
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
- Before building, explain the step in plain words and wait for Quan; after building, edit the passage of `docs/walkthrough.md` it changes (principle 12).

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
| D15 | (Replaced by D46.) **One branch and one PR per feature** (`feature/<NNN-slug>`): grill, spec, every task commit and fixes travel together; nothing is committed straight to `master`. | 2026-11-18 |
| D16 | (Partly replaced by D46.) Gate A = review of the spec on the **draft** feature PR (approve on GitHub or "approved" in chat). Each task is one commit that ticks its checkbox. | 2026-11-18 |
| D17 | **Several features may be open at once**; `/next` picks the most urgent step across them (§4.2). Replaces "finish the open feature first". | 2026-11-18 |
| D18 | (Replaced by D38.) Fit score (5/3/1 scale, §8.1) is given as a comment at Gate B and recorded in the spec inside the feature PR. Reviewed after a few features; deleted if it adds nothing. | 2026-11-18 |
| D19 | (Replaced by D38.) G4 = self-review with Matt's `code-review` (standards + spec), then mark the PR ready. | 2026-11-18 |
| D20 | **The harness is the whole package** (principle 11): every workflow component and MCP server comes from it; `~/.claude` keeps only machine and personal settings (§3.2). | 2026-11-18 |
| D21 | (Partly superseded by D30.) Bring in `prototype`, `writing-for-agents`, `code-review` (Matt), `frontend-design`, `find-docs`, Playwright MCP and three safety hooks. Figma is not kept. | 2026-11-18 |
| D22 | Matt's issue-tracker flow is wanted, but only after the basic workflow is validated on the dogfood. | 2026-11-18 |
| D23 | Gate A approval is "approved" in chat or as a PR comment (GitHub's Approve is impossible on one's own PR). A PR comment is handled once a `[harness]` reply follows it. `/next` does all work it can before stopping for anything that needs Quan. | 2026-11-18 |
| D24 | Principle 12: Quan understands every piece. Smaller steps, explained first; each version ships with an updated `docs/walkthrough.md` (how: D40). | 2026-11-18 |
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
| D38 | **Full = approve half a page, then build like Auto.** The two lanes had two ways to build, check and write a PR for the same kind of work. Now the lane decides only whether Quan approves a spec first; the playbook, the independent verifier and the PR body are shared. The Grill and Spec gears became one, which writes the answers straight into the spec, so there is no `grill.md`. Removed: gears Grill, Execute and PR; skills `grill`, `execute`, `pr`, `code-review`; templates `grill.md`, `pr.md`; the fit score (replaces D18 and D19; it had only been given in sandbox runs) and `(after: …)`, since lines are built in order. The verifier's brief takes over the wireframe checks proposed in harness#33 (D36). Everything removed is in git at `01c75f3`. | 2026-12-23 |
| D39 | **A pass ends the checking, and a recheck covers only the fix.** On harness-sandbox#11 the checks took 10.5 of 18 build minutes: the first round passed, its notes were fixed anyway, and that forced two more full rounds. The price: small flaws reach Quan as notes instead of being fixed at once. | 2026-12-23 |
| D40 | **The walkthrough describes only the present**, in at most 150 lines. Each version used to add a section, so it reached 434 lines that mixed how the harness works with history and reasons, and Quan could no longer follow it. The old text is in git at `e63f2a4`. | 2026-12-28 |
| D41 | **Only the screen sizes the app is built for.** `docs/design.md` names them and the scripts read them there. The first real project is for computers only, and `check-spec` still failed it for missing phone wireframes. It is one line in the project's own design doc, not a flag on each script, so no run can forget it. | 2026-12-30 |
| D42 | **Always ask the stack and the devices, and show stored data field by field.** In the first real project nobody asked about phones or the stack, because the agent took its own defaults for answers, and the fields of its exercises were chosen without Quan. A choice that is costly to undo isn't settled by a good default. Data gets its own optional section because a table of fields doesn't fit in half a page of decisions. | 2026-12-30 |
| D43 | **One picture per state, and every block says what it is for.** Quan approved screens whose states were drawn side by side, then found them crowded and could not tell what some blocks did, so several open PRs had to be reworked. `check-spec` reads the states from the wireframe and asks for a picture of each. The PR body also links the spec first and is checked after each edit, because embedded pictures were lost there. The price is more image files (D28). | 2026-12-30 |
| D44 | **Every project with something to run has a walkthrough for Quan** (§4.5). In the first real project code shipped faster than he could follow. That project then kept one through a line in its own `CLAUDE.md`; now the harness does it everywhere. Present only and at most 150 lines, as in D40. | 2026-12-30 |
| D45 | **What waits for Quan gets its own ticket, unasked** (§4.12). In the first real project he couldn't tell what needed him: his tasks were codes in a spec ("T6"), and choices the agent made alone were buried in merged PRs. Only choices he would notice get a ticket, since one for every PR would soon go unread. The price is a longer issue list. | 2026-12-30 |
| D46 | **One small PR per `Done when` line, merged before the next starts; never a stack; squash merge.** Replaces D15. In the first real project one PR of 96 files was too large to review, and splitting it into a stack broke when its first PR was squash-merged. Approving the spec merges it, so every line starts from `master`. The way not taken: a stack with merge commits, which keeps building while PRs wait but fills the history. The price: the agent waits for Quan between lines. | 2026-12-30 |
| D47 | **Quan uses one part before the rest is built** (§4.6). In the first real project he approved the pictures, and only on first use saw that the exercises lacked context, after ten of them and every screen were built. The way not taken: a clickable draft at Gate A, which is thrown away and still isn't the real app. Only for new screens and bulk content, where being wrong is repeated many times. | 2026-12-30 |
| D48 | **Waiting PR comments are named at session start, and "approved" is the go-ahead to build.** In the first real project comments were only picked up once Quan said so in chat. No watching between sessions: it works only while the session that opened the PR lives. PR comments by strangers no longer reach an agent, as for issues (D35). | 2026-12-30 |
| D49 | **One session per ticket or feature, in its own worktree, one at a time per project** (§4.2). In the first real project everything ended up in one session, and in a test two sessions fixed the same PR comment and one threw its work away. The last commit of a pushed branch shows that it is taken, because it needs no lock that a dead session would leave behind. The price: a session that goes quiet for an hour looks finished. | 2026-12-30 |
| D50 | **The agent merges its own PRs, except the kinds Quan reviews first** (§4.4). Replaces the "only Quan merges" part of D6, D16 and D33. In the first real project he had to merge every PR of a spec he had already approved, and small PRs (D46) would have multiplied that. Screens are merged before he looks: he approved the wireframe and tried the first part (D47). A script does the merge, so that the checks don't depend on an agent remembering them. No switch per project. The harness repo has no `harness.json`: there Quan merges everything, because he has to understand every change (principle 12). | 2026-12-30 |
| D51 | **One inbox over all projects** (§4.13), as its own gear next to `/next`. After the first real project Quan had 12 tickets in 2 repos and 15 open PRs in 7, and couldn't tell which session to go back to. The way not taken: a board of our own, which would have to be kept in step with GitHub. Quan's repos on GitHub are the list of projects, so nothing has to be registered. The harness repo has no `harness.json`, so it isn't covered. | 2026-12-30 |

Still open:

- Stop conditions beyond §4.7 — add as the intervention log shows them.
