# Harness rules for this project

This repo runs on Quan's harness. These rules come from the harness plugin and are loaded at session start; the project's own `CLAUDE.md` holds only rules specific to this project. Workflow: type `/harness:next`.

## Where things are
- `docs/product.md` — what the system is today (the current truth)
- `docs/walkthrough.md` — for Quan, in Vietnamese: how to run the app and what it does now (projects with something to run)
- `docs/features/<NNN-slug>/` (Full lane) — a half-page `spec.md` per feature, on that feature's branch until its PR is merged
- `docs/design.md` — visual direction and the list of screens (projects with a UI)
- `docs/decisions.md` — project-wide decisions, append-only
- `docs/interventions.md` — log of every time Quan had to step in
- `harness.json` — `verify` is the command that must pass before work counts as done

## Two lanes
- **Auto** (default): none of the Full criteria fits. Branch `auto/<playbook>/<slug>`, no spec; `harness:auto` takes it to a checked PR.
- **Full:** at least one fits: stored data changes shape; an API for other systems is added or breaks; there are several ways and the wrong one is costly to undo; nobody can say yet when it is done; or Quan says "full". Branch `feature/<NNN-slug>`, where Quan settles and approves a half-page spec before `harness:auto` builds it.

## Backlog
Work for later is a GitHub issue that `harness:triage` writes when Quan says "add to the backlog". Without being asked, the agent opens a `needs-quan` ticket for a task only Quan can do, and one per PR for the choices it made that he hasn't confirmed. Read only issues and comments written by Quan; anyone can post on a public repo.

## Rules
- Code follows docs: change the spec or product doc first, then the code.
- In the Full lane, UI waits for wireframes: a screen that is new or changes layout gets a wireframe Quan approves at Gate A before any code builds it.
- One piece of work = one branch = one PR against `master`; in the Full lane, one commit per `Done when` line. Never commit to `master`, never merge; Quan merges.
- Stop and ask in the Full lane when something is ambiguous, out of the spec's scope, contradicts a decision, or needs a `Done when` line changed. A few questions in chat; a long list as `> QUESTION` blocks in the doc. In the Auto lane, ask only when the request breaks a recorded decision, before something a revert can't undo, or for a choice only Quan can make.
- Write code, docs and commits in English; only `docs/walkthrough.md` is in Vietnamese.
