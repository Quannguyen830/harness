Feature: `{{feature}}` · Spec: `docs/features/{{feature}}/spec.md`

## Tasks

<!-- One line per task: T<n> — <title> — <commit sha> — covers A1, A2 -->
- T1 — <title> — <sha> — covers A1

## Covers

<!-- One line per acceptance criterion: what the verifier saw on the running app, and the test name if there is one. -->
- A1: <criterion, short> — <evidence; test name>

## Summary

<!-- The smallest view that makes the change clear: a file tree, call tree, diff sketch or pseudocode. Skip prose. -->

## Evidence

<!-- Fresh output of the verify command, and before/after for behaviour (failing → passing test, CLI output, screenshot). -->

## UI

<!-- Only when the spec has a UI section; otherwise delete. One block per screen; the wireframe images already hold every state, so they get one row, then one Actual row per state. Links absolute and pinned to a commit sha:
### `<screen>`
| | Mobile | Desktop |
|---|---|---|
| Wireframe (or Before) | ![](https://github.com/<owner>/<repo>/blob/<sha>/docs/features/<feature>/wireframes/<screen>-mobile.png?raw=true) | ... |
| Actual: <state> | ![](.../screenshots/<screen>-<state>-mobile.png?raw=true) | ... |
-->

## Independent check

- Verifier: <PASS | PASS+NOTES> on `<sha>` — <what was found / fixed>
- Standards: <what was found / fixed>
- Not checked: <or "none">
- Known judgement calls: <or "none">

## Merge danger

**Door:** <one-way | two-way> · **Blast radius:** <one word>

## Docs in sync?

- [ ] Spec still describes what this PR does (no silent deviations)
- [ ] Every task is ticked in the spec
- [ ] `docs/decisions.md` updated if a lasting decision was made
- [ ] `docs/product.md` describes the system after this feature

**Quan:** review, comment `Fit: N — <one sentence>` (1–5), then merge.
