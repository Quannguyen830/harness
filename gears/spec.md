# Gear: spec
- Purpose: Settle with Quan what has to be decided before the code, and keep it in a half-page spec he can approve in a minute, whose `Done when` lines are the tasks.
- Triggered when: /next <request> takes the Full lane; an open feature's spec.md is Status: asking, or it has no draft PR yet; Quan approves it.
- Input: Quan's request or ticket, docs/product.md, docs/decisions.md, the codebase.
- Output: Branch `feature/<NNN-slug>` with spec.md (Status: draft) that passes check-spec, its first line a part to try when it brings a new screen or bulk content; a draft PR to master, squash-merged once Quan approves, after which the first line is built at once.
- Gate: Gate A (Quan approves by saying or commenting "approved")
- Stop conditions: A round of questions asked → wait for Quan; draft PR open → Gate A; the approved PR holds more than docs → ask.
- Components: skills/spec, templates/spec.md, scripts/new-feature.mjs, scripts/check-spec.mjs
- Delete when: Claude Code asks only the questions that matter and records the answers in an approvable page on its own.
