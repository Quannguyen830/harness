# Building from an approved spec (Full lane)

Quan has approved `docs/features/<NNN-slug>/spec.md`. You take the same steps as in the Auto lane, with these differences.

**Step 1, check the request.** Quan settled the choices, so don't ask about a rule the spec already changes. Read the whole spec: the decisions, every `Done when` line, what is out of scope.

**Step 2, build.**

- You are on `feature/<NNN-slug>`, which already has its draft PR. Never start another branch.
- The `Done when` lines are the units, in order. Start at the first unticked one. Each is one commit, `feat(<NNN>/T<n>): <what it does>` (or `fix`, `refactor`), with its code, tests, docs and the line ticked `- [x]`; run the check the line names first. Push after each, so that another session can go on from there.
- Stop and ask also when the work needs a change to a decision, a `Done when` line, a stored field in `## Data` or the scope. Up to 3 questions go in chat; more go as `> QUESTION` blocks under the spec section they concern.
- **A line only Quan can finish** (his judgement, his account, his key): do your part of it, open its ticket as [waiting-for-quan.md](../triage/waiting-for-quan.md) says, leave the line unticked and go on with the next. When only such lines are left, take steps 3 and 4 for what is built. If that is already done, name the tickets and stop.
- **A line with `(screens: …)`:** build the screen to its wireframe (layout, content, states, numbered notes) and to `docs/design.md`'s Visual direction, whose tokens you use as they are. If that says _Not chosen yet_, stop and ask. Capture every state at each screen size `docs/design.md` names, with `node "${CLAUDE_PLUGIN_ROOT}/scripts/screenshot.mjs" <url> <prefix>` (or the Playwright MCP when a state needs clicks), filled with the wireframe's own sample content, and compare the images with the wireframe note by note.

**Before step 3, with a UI section:** commit the final captures as `docs/features/<NNN-slug>/screenshots/<screen>-<state>`: `docs(<NNN>): screenshots`. For a **style** screen, also capture `master`'s version as `<screen>-before`.

**Step 3, have it checked.** Fill the Full lane part of the verifier's brief too. A finding that would change the spec: stop and ask.

**Step 4, the PR.** It exists as a draft: write the body with the same headings, `gh pr edit <number> --body-file <file>`, then `gh pr ready <number>`. Rebase with `git push --force-with-lease`. In the body:

- If the spec's `Request:` starts with a ticket (`#12`), the first line is `Closes #12`.
- `## Why` links the spec.
- `## What changed` includes every small choice the spec left open.
- `## Verification` has one line per `Done when` line with its evidence, or the ticket it waits for.
- With a UI section, add `## UI` in place of the draft's `## Wireframes`: per screen a table with one column per screen size, for each state one row for the wireframe (or before) and one for the built screen. Links are absolute and pinned to the commit: `https://github.com/<owner>/<repo>/blob/<sha>/<path>?raw=true`. It doesn't count towards the 40 lines. After every edit of the body, check that the pictures arrived, as step 6 of `harness:wireframe` describes.
