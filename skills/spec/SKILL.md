---
name: spec
description: Harness gear G2. Turn a finished grill log into docs/features/<NNN-slug>/spec.md, half a page (problem, decisions, done when, out of scope), on the feature branch, open the draft PR, then stop at Gate A. Use when /next picks the spec step.
---

# G2 Spec

Write the half page Quan approves at Gate A. He should be able to read it in a minute and see the choices that are costly to change. After approval it is the contract every task is built and reviewed against.

## Inputs

- `docs/features/<NNN-slug>/grill.md` (must be `Status: done`) — the only source of requirements. Don't invent requirements it doesn't support.
- `docs/product.md` (what exists today), `docs/decisions.md`, `GLOSSARY.md` if present, and the codebase itself (explore it yourself; prefer existing modules and seams).

## Write the spec

Copy `${CLAUDE_PLUGIN_ROOT}/templates/spec.md` to `docs/features/<NNN-slug>/spec.md` and fill its four sections, at most 250 words together. Add no other section. Use the project's domain vocabulary.

- **Problem:** one sentence, from the user's point of view.
- **Decisions:** the choices that are costly to change, one line each, with the way not taken and why. Leave out what a small commit can change later: the builder picks it and reports it in the PR. A decision that will outlive the feature also gets an entry in `docs/decisions.md`, in the format at the top of that file.
- **Done when:** one line per result Quan can see, each with the test or command that shows it: ``- [ ] T2: Reloading keeps the list → `npm test` (after: T1)``. A line is also a task: one commit, small enough to review in one sitting. Name what is to be tested when the command alone doesn't say it.
- **Out of scope:** what the grill ruled out, and what a reader might expect but won't get.
- **UI:** only when the feature changes what the user sees; it doesn't count towards the 250 words. One block per screen, named with the project-wide id from `docs/design.md` (a new screen gets a new kebab-case name). Classify each one by what changes for the user: **new** screen; **layout** when structure, content or flow change (a new button, a moved section, a new step); **style** when only spacing, colour or type change within `docs/design.md`. Describe each screen's purpose and states in words; the wireframe gear draws them. Every screen is built by a `Done when` line that names it: `(screens: habit-list)`. Any new or layout screen → add `> Wireframes: pending` under the Status line. Quan can reclassify a screen at Gate A.

Too long means it holds choices that are not costly, or it is two features: cut it, or ask Quan to split it. Do not write code, file paths or snippets into the spec; they go stale.

## Gaps

If the grill log doesn't settle something the spec needs: up to ~3 such gaps → ask Quan in chat with options and your default; more → write `> QUESTION` blocks under the relevant sections and tell Quan where. Don't guess, and don't leave placeholders.

## Check and stop at Gate A

1. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/check-spec.mjs" docs/features/<NNN-slug>/spec.md` and fix every problem it reports.
2. Keep `> Status: draft`. Commit on the feature branch: `docs(<NNN>): spec`, and push.
3. Open the feature's **draft** PR (if it doesn't exist yet): `gh pr create --draft --base master --head feature/<NNN-slug> --title "feat(<NNN>): <feature title>" --body-file <file>`, with a body of: the spec's four sections, a link to the spec file on the branch, and the line `🤖 Generated with [Claude Code](https://claude.com/claude-code)`. If the grill's `Idea:` starts with a ticket (`#12`), start the body with `Closes #12`. G4 replaces the body later.
4. If the spec has `> Wireframes: pending`, stop here and say in one line that `/next` draws the wireframes next (G2.5); Gate A comes after them.
5. ⛔ Gate A: give Quan a short summary in chat (in his language): the problem, the decisions with the ways not taken, how he will see that it is done, and the PR link. Tell him he can comment on any spec line in the PR, and that approving means saying "approved" here or commenting "approved" on the PR. Stop.
