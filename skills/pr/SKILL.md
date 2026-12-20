---
name: pr
description: Harness gear G4. When every task of a feature is committed, have it checked by two fresh agents (a verifier that runs it against the spec and wireframes, and a standards review), fix what they find, fill the PR body, and mark the draft PR ready; then stop at Gate B. Use when /next picks the pr step.
---

# G4 PR

All tasks of the feature are ticked and committed on `feature/<NNN-slug>`. Make the feature PR ready for Quan's review at Gate B, so that his review finds as little as possible.

## 1. Bring the branch up to date

`git fetch`, then `git rebase origin/master` if `master` moved, and `git push --force-with-lease`. On conflicts you can't resolve inside the feature's scope, stop and ask.

## 2. Have it checked

You can't check your own work: you would check what you meant to build. Start both at once:

- **Verifier:** one fresh subagent with the brief in [verifier.md](verifier.md). It runs the feature against the spec and the wireframes.
- **Standards:** the Skill tool with `harness:code-review`, fixed point `master`, the Standards axis only. It reads the code.

Then:

- **Verifier findings:** rerun the command or measurement. Fix every real one inside the feature's scope, test-first where behaviour changes. A difference from the wireframe is fixed even when the verifier calls it a note, unless `docs/design.md` or the page on `master` already has it that way: a wireframe is low fidelity, so it doesn't restyle what exists.
- **Standards findings:** fix every hard violation.
- One commit: `fix(<NNN>): self-review`. If the verdict was `FAIL` or the fix changed what the user sees, start a fresh verifier on the new commit. After three failed rounds, stop and ask.
- Judgement-call smells: fix them if cheap; otherwise list them in the PR body under "Known judgement calls".
- A finding that would change the spec or another feature: stop and ask.

## 3. Verify

Run the `verify` command from `harness.json`, read the result, and keep its output for the Evidence section. Don't continue on red.

## 3b. Capture the screens (spec with a UI section)

For every screen in the spec's UI section, start the app and capture each state at both widths into `docs/features/<NNN-slug>/screenshots/<screen>-<state>` with `node "${CLAUDE_PLUGIN_ROOT}/scripts/screenshot.mjs" <url> <prefix>` (or the Playwright MCP for states that need clicks). For a **style** screen, also capture `master`'s version as `<screen>-before`. Open each image and compare it with the screen's wireframe notes; fix inside the feature's scope what doesn't match. Commit the images: `docs(<NNN>): screenshots`.

## 4. Fill the PR body and mark it ready

Fill `${CLAUDE_PLUGIN_ROOT}/templates/pr.md`:

- **Ticket:** if the grill's `Idea:` starts with a ticket (`#12`), start the body with `Closes #12`; without it the merge leaves the ticket open.
- **Tasks:** each task with its commit and the criteria it covers.
- **Covers:** every acceptance criterion with the verifier's evidence and the test that shows it, if there is one.
- **Summary:** the smallest view that makes the change clear (file tree, call tree, diff sketch or pseudocode).
- **Evidence:** fresh verify output (result lines) and a before/after for behaviour.
- **UI** (only with a UI section): per screen, one wireframe (or before) row, then one actual row per state, mobile and desktop. Replace the `## Wireframes` section G2.5 put in the draft body with this one. Image links must be absolute and pinned to the commit, so they render in the PR: `https://github.com/<owner>/<repo>/blob/<sha>/<path>?raw=true`.
- **Independent check:** the verifier's verdict and the commit it ran on, what it and the standards review found, what was fixed, and what could not be checked.
- **Merge danger:** two-way door if cheap to revert; one-way if it migrates data, deletes things or changes a public contract. Blast radius in one word.
- **Docs in sync?:** tick only what is true.

End the body with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

Then: `gh pr edit <number> --body-file <file>` and `gh pr ready <number>`. Never merge, approve or enable auto-merge.

## 5. Stop at Gate B

Give Quan the PR link and ask him to review, comment `Fit: N — <one sentence>` (1 = faster to do it myself, 3 = got there with a lot of correcting, 5 = exactly what I wanted), and merge.
