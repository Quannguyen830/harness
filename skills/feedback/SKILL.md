---
name: feedback
description: Harness gear Feedback. Handle Quan's comments on a PR — approval, spec changes (docs first), code changes, questions — verify, push to the same branch, log each correction, and reply with a [harness] comment. Use when /next picks the feedback step.
---

# Feedback

Quan commented on a PR: a spec at Gate A, a `Done when` line or an Auto change before the merge. Handle every unanswered comment so docs, tasks and code are consistent again, on the same branch.

## 1. Collect

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/pr-feedback.mjs" <number>`. It lists every review, comment and inline comment posted after your last `[harness]` reply. You are on the PR's branch, pulled.

## 2. Classify each item

An Auto PR (`auto/` branch) has no spec: where the table says spec, change `docs/product.md` and the PR body instead. In the log, use the branch name as the feature.

| Item | What you do |
|---|---|
| **"approved"** (Gate A) | If the spec has `### Style tiles`, keep only the chosen tile (below). Handle the other items and post your reply (step 5), then follow "When Quan approves" in `harness:spec`, which goes on to build |
| **"Merge it", "approved"** on a PR with code | Handle the other items and post your reply (step 5), then follow "When Quan reviews" in [merging.md](../auto/merging.md) |
| **A style tile letter** ("B", "pick B") | Write that tile's tokens into `docs/design.md`'s Visual direction and set `Recommended:` to `Chosen: <x>`. At approval, delete the other tiles' files and rows; with no pick, the recommended tile is the chosen one |
| Changes *what* the feature should do (a `Done when` line, the scope, a decision) | **Spec first:** edit the spec (and `docs/decisions.md` if it outlives the feature), then the code. If the spec isn't approved yet, editing the spec is all there is |
| On a wireframe (a note line, an image, "move X") | Edit `wireframes/<screen>.html`, render each changed state again with `scripts/screenshot.mjs`, update the screen's notes in the spec. Adding a screen or turning one into new/layout instead: add or edit its UI block and set `> Wireframes: pending`, so `/next` draws it before Gate A |
| Changes *how*, within the spec | Change the code and its tests |
| Confirms or changes a choice listed in the PR's `needs-quan` ticket | Make the change if there is one, then settle the ticket as [waiting-for-quan.md](../triage/waiting-for-quan.md) says |
| A question | Answer it in your reply; change nothing unless the answer shows a defect |
| Ambiguous, or reaches into another feature | Stop and ask (a few in chat; many as `> QUESTION` blocks in the spec) |

On the PR of a `Done when` line (`build/` branch), a spec change goes in that same PR. If it changes a line that is already merged, or adds a result, add a new unticked `Done when` line: `/next` builds it in its own PR. The PR body repeats the spec, so bring it up to date with `gh pr edit`.

## 3. Apply — docs first, then code

1. Edit the docs (`docs/walkthrough.md` too, as step 2 of `harness:auto` says), then the code, test-first where behaviour changes (`harness:tdd`).
2. If code changed, run the `verify` command from `harness.json` and read the result. Don't push on red. Then have the change rechecked as step 3 of `harness:auto` says, with Quan's comment as what failed, and put the new verdict in the PR body.
3. If the code change touches a screen and the PR body has a `## UI` section, capture that screen's states again into `screenshots/` (as [approved-spec.md](../auto/approved-spec.md) describes), push, then point every image link in the body at the new commit sha and run `gh pr edit <number> --body-file <file>`. Links pinned to the old sha keep showing the old screen. Then check that the pictures arrived, as step 6 of `harness:wireframe` describes.

## 4. Log every correction (harness spec §8)

For every item except "approved", style tile picks and plain questions, append one line to `docs/interventions.md` on this branch:

```
| <date> | <feature> | <task or -> | <gear that produced the issue: spec/wireframe/auto> | <type> | <what Quan pointed out> | <what the system should have done> |
```

Type is about whose fault it was: `agent-mistake` (spec was clear, agent got it wrong), `missing-context`, `spec-gap` (spec was vague or missing it), `manual-trigger`, or `changed-mind` (Quan changed his mind: not a harness fault). Pick honestly; this log is how the harness improves. Quan confirms or edits the lines when he reviews.

## 5. Commit, push, reply

1. One commit: `docs(<NNN>): ...` if only docs changed, else `fix(<NNN>): address review — <short summary>`; push.
2. Post **one** PR comment that starts with `[harness]` and lists each item → what changed (or the answer). The comment marks everything before it as handled; never skip it, even when nothing needed changing.
3. Merge a spec Quan just approved, or a PR with code as step 5 of `harness:auto` says; one labelled `needs-quan` goes on waiting for him. Say in one line what `/next` does next (e.g. back to Gate A, or the next line).
