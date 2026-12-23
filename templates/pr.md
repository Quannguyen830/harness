Feature: `{{feature}}` · Spec: `docs/features/{{feature}}/spec.md`

## Done when

<!-- One line per `Done when` line of the spec, with the result of its check. -->
- T1: <result> — <sha> — <check and its result>

## Choices

<!-- What the spec left open and the builder decided, one line each; or "none". -->
- <choice>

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

## Self-review

- Standards: <what was found / fixed>
- Spec: <what was found / fixed>
- Known judgement calls: <or "none">

## Merge danger

**Door:** <one-way | two-way> · **Blast radius:** <one word>

## Docs in sync?

- [ ] Spec still describes what this PR does (no silent deviations)
- [ ] Every task is ticked in the spec
- [ ] `docs/decisions.md` updated if a lasting decision was made
- [ ] `docs/product.md` describes the system after this feature

**Quan:** review, comment `Fit: N — <one sentence>` (1–5), then merge.
