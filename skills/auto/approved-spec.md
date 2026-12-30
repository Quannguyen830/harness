# Building from an approved spec (Full lane)

Quan has approved `docs/features/<NNN-slug>/spec.md`, and it is on `master`. Each `Done when` line is one small PR, merged before the next one starts. You build **one line**, the one `/next` names, with the same steps as in the Auto lane and these differences.

**Step 1, check the request.** Quan settled the choices, so don't ask about a rule the spec already changes. Read the whole spec: the decisions, every `Done when` line, what is out of scope.

**Step 2, build.**

- Branch `build/<NNN-slug>/t<n>` from the latest `origin/master` (the `start` from `/next`), or go on with the one that exists. A branch whose PR was merged or closed is finished: another try gets the next free number, `t<n>-2`, then `t<n>-3`. Start a new one with an empty commit and push it right away, so that other sessions see the line is taken: `git commit --allow-empty -m "chore(<NNN>/T<n>): start"`.
- The feature's lines belong to this session, one after another. Once one is merged, build the next here at once, until a PR or a ticket waits for Quan.
- Build the line and nothing of the next ones. Merged on its own, it leaves the app working: nothing half-built is in the user's way. Run the check the line names first.
- Commit as `feat(<NNN>/T<n>): <what it does>` (or `fix`, `refactor`), with code, tests and docs, and tick the line `- [x]`. Push after each commit, so that another session can go on from there.
- Stop and ask also when the work needs a change to a decision, a `Done when` line, a stored field in `## Data` or the scope. Up to 3 questions go in chat; more go as `> QUESTION` blocks under the spec section they concern.
- **A line only Quan can finish** (his judgement, his account, his key): do your part of it in this PR and leave the line unticked. Open its ticket as [waiting-for-quan.md](../triage/waiting-for-quan.md) says, with the `Spec line:` line, so that `/next` goes on with the next one. If you have no part in it, open only the ticket; if its ticket exists without that line, add it.
- **A line with `(try)`** is a part Quan uses before the rest is built. When its PR is open, open the ticket that holds the other lines, as [waiting-for-quan.md](../triage/waiting-for-quan.md) says, and link it. Only then go to step 5, and go no further with this feature.
- **A line with `(screens: …)`:** build the screen to its wireframe (layout, content, states, numbered notes) and to `docs/design.md`'s Visual direction, whose tokens you use as they are. If that says _Not chosen yet_, stop and ask. Capture every state at each screen size `docs/design.md` names, with `node "${CLAUDE_PLUGIN_ROOT}/scripts/screenshot.mjs" <url> <prefix>` (or the Playwright MCP when a state needs clicks), filled with the wireframe's own sample content, and compare the images with the wireframe note by note.

**Before step 3, for a line with screens:** commit the final captures as `docs/features/<NNN-slug>/screenshots/<screen>-<state>`: `docs(<NNN>): screenshots`. For a **style** screen, also capture `master`'s version as `<screen>-before`.

**Step 3, have it checked.** Fill the Full lane part of the verifier's brief too. A finding that would change the spec: stop and ask.

**Step 4, the PR.** Title `feat(<NNN>/T<n>): <what it does>`. Rebase with `git push --force-with-lease`. In the body:

- If the spec's `Request:` starts with a ticket (`#12`), the first line is `Closes #12` when this PR leaves no line unticked, else `Part of #12`.
- `## Why` links the spec and says in plain words which line this is, and how many are left.
- `## What changed` includes every small choice the spec left open.
- `## Verification` shows the line's evidence, or names the ticket it waits for.
- For a line with screens, add `## UI`: per screen a table with one column per screen size, for each state one row for the wireframe (or before) and one for the built screen. Links are absolute and pinned to the commit: `https://github.com/<owner>/<repo>/blob/<sha>/<path>?raw=true`. It doesn't count towards the 40 lines. After every edit of the body, check that the pictures arrived, as step 6 of `harness:wireframe` describes.
