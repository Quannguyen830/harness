# Gear: feedback
- Purpose: Handle every unanswered comment on a spec, build or Auto PR: approval, spec changes (docs first), code changes, questions.
- Triggered when: A comment on an open spec, build or Auto PR has no [harness] reply after it (Quan's own comments only; the session start hook names such PRs).
- Input: The unanswered comments (scripts/pr-feedback.mjs), the feature spec, the branch.
- Output: Docs first, then code; verify passes; pushed to the same branch; one interventions.md line per correction; one [harness] reply.
- Gate: none (the PR returns to Gate A or Gate B, or is merged as the Auto gear says)
- Stop conditions: All items handled and replied to; an item is ambiguous or reaches into another feature → stop and ask.
- Components: skills/feedback, scripts/pr-feedback.mjs, scripts/screenshot.mjs
- Delete when: Claude Code applies PR review feedback with docs-first discipline and logging on its own.
