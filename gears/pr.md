# Gear: pr
- Purpose: Have the finished feature checked against its spec by agents that didn't write it, and make the feature PR ready for Quan.
- Triggered when: Every task of an open feature is ticked and its PR is still a draft.
- Input: The feature branch, the feature spec, fresh verify output.
- Output: A verifier's PASS, with its findings fixed and committed; PR body filled from templates/pr.md; PR marked ready for review.
- Gate: Gate B (Quan reviews, comments the fit score, merges)
- Stop conditions: PR ready → Gate B; verify fails, three failed checks, or a finding that would change the spec → stop and ask; rebase conflict outside the feature's scope → stop and ask.
- Components: skills/pr, skills/code-review, scripts/screenshot.mjs, templates/pr.md
- Delete when: Claude Code has a feature checked independently against a spec and opens PRs in this shape on its own.
