---
name: execute
description: Harness gear G3. Build ONE task from an approved feature spec as one commit on the feature branch, test-first, verified, with the task's checkbox ticked. Use when /next picks the execute step.
---

# G3 Execute

Build exactly one task, as the approved spec describes it, as one verified commit on the feature branch.

## 1. Be on the feature branch

`/next` has already checked out `feature/<NNN-slug>` and pulled it. Make sure the working tree is clean and the task is the next unchecked one whose dependencies are ticked. Never create a separate branch for a task.

## 2. Load the context

Read the whole feature spec, not just the task line: the decisions, the other `Done when` lines, what is out of scope. Read `docs/product.md`, `docs/decisions.md`, `GLOSSARY.md` if present, and the code you will change.

Before writing anything, state in one short list which files or modules you expect to touch and which you won't.

## 3. Stop and ask when (harness spec §4.7)

- a requirement is ambiguous or missing from the spec;
- the task needs a change outside its scope (other tasks' results, unrelated modules);
- the change would contradict a decision in the spec or `docs/decisions.md`;
- tests can't pass without changing a `Done when` line;
- verification failed 3 times in a row.

Up to ~3 questions → ask in chat with options and your default. More → write `> QUESTION (task Tn): ...` blocks under the relevant spec section and tell Quan where. Never resolve these by guessing. The spec leaves small choices out on purpose (wording, a format, a limit, an odd input): take the simplest one yourself and list it in the commit body, so that G4 can report it.

## 4. Build test-first

Call the Skill tool with `harness:tdd` and follow it: one behaviour at a time, red then green, tested through the public interface that the line's check goes through. Name tests after the behaviour. Cover the failure paths too; the spec doesn't list them.

Keep the change minimal: no features, refactors or options the task doesn't ask for.

Make tests reviewable: write invisible or non-ASCII characters as escapes (`\u00a0`, `\t`), and when a behaviour has several cases (kinds of whitespace, error codes), cover them together in at least one test. (Learned from the first live run: a reviewer could not see literal NBSPs in a test.)

## 5. Keep docs in sync (code follows docs)

- If you learn the spec is wrong, stop and ask; don't silently build something else.
- If the task records a decision that outlives the feature, add it to `docs/decisions.md`.
- When behaviour changes, update `docs/product.md` in the same commit to describe the system as it now is.

## 6. Look at the screens (tasks with `screens:`)

Tests prove behaviour; only a look proves the screen. For every screen the task names:

1. Build it to its wireframe in the spec (layout, content, states, numbered notes) and to `docs/design.md`'s Visual direction, which Quan approved at Gate A through a style tile. Use its tokens as they are; if the section still says _Not chosen yet_, stop and ask (G2.5 should have drawn a style tile).
2. Start the app with the command in the project's `CLAUDE.md` or `package.json`. For each state of the screen, capture it at both widths with `node "${CLAUDE_PLUGIN_ROOT}/scripts/screenshot.mjs" <url> <scratch-dir>/<screen>-<state>`, or with the Playwright MCP (`browser_resize`, `browser_take_screenshot`) when the state needs clicks to reach. Keep these out of the repo; G4 captures the final set.
3. Fill each state with the wireframe's own sample content (its longest numbers and text), so overflow and wrapping show up. Open every image and compare it with the wireframe note by note. Check the browser console has no errors. Fix and capture again until each note is met on both widths.

A screen you can't reach or a note you can't meet is a stop-and-ask, like a check that can't pass.

## 7. Verify — evidence before claims (from superpowers `verification-before-completion`)

Run the project's verify command from `harness.json` yourself, read the full output and the exit code. Only claim the task is done with that fresh evidence in front of you. "Should pass" and earlier runs don't count. Also run the check the task's own line names and read its result (for a UI task, also each wireframe note, from the step 6 images).

The plugin's Stop hook runs the same command whenever you try to stop with code changes. If it blocks you, fix the cause; after 3 failures it lets you stop so Quan can look.

## 8. Finish

1. Tick the task in the spec: `- [x] Tn: ...`.
2. Make **one commit** for the task, code and docs together: `feat(<NNN>/Tn): <what it does>` (or `fix(<NNN>/Tn): ...`). The working tree must be clean afterwards.
3. Push the branch (the draft PR updates itself).
4. Say in one line what now works and what `/next` does next: the next ready task, or G4 when every task is ticked.
