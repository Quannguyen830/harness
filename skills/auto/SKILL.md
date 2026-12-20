---
name: auto
description: Harness gear Auto. Take one change with a clear goal, or a small one that is easy to undo, from request to a checked PR without a spec or gates, following the matching playbook. Use when /next routes work to Auto or resumes an `auto/` branch.
---

# Auto

You own this change from request to PR. Reversible work goes ahead without asking; Quan corrects the result, not the plan.

## 1. Say what you will do

In two lines: the goal as you understand it, and the playbook you picked with the reason. Then start.

| The request is | Playbook |
|---|---|
| New behaviour | [feature](playbooks/feature.md) |
| Something broken or wrong | [bug-fix](playbooks/bug-fix.md) |
| Same behaviour, better structure | [refactoring](playbooks/refactoring.md) |
| A question, "how does this work", "is X worth it" | [investigation](playbooks/investigation.md) |
| A loose idea, or a choice between looks or behaviours | [prototype](playbooks/prototype.md) |

Read the one you picked. Investigation and prototype end in chat: no branch, no PR, and steps 2 to 4 don't apply.

## 2. Build

- Branch `auto/<short-slug>` from the latest `master`. To resume one, read its commits and diff first; ask if the goal isn't clear from them.
- Follow the playbook. Commit as `feat: …`, `fix: …` or `refactor: …`.
- Update `docs/product.md` in the same commit when behaviour changes, and `docs/design.md` when a screen does.
- Run the `verify` command from `harness.json` and read the result.

**Stop and ask for two things only:**

1. **An action a revert can't undo:** deleting or migrating data, sending or deploying something, changing sign-in, permissions or secrets, adding a paid service, breaking a format others use. Prepare it, then ask.
2. **A choice only Quan can make** that you can't settle by running something.

If the work turns out big *and* its goal unclear, stop and offer the Full lane (grill and spec).

For any other choice, take the simplest option and report it. A choice fills a gap in the request; it never replaces something the request says. If you think the request itself is wrong there, do it as asked and say so.

**From a ticket:** the request is the issue. Read it with `gh issue view <n> --json title,body,comments --jq '.comments |= map(select(.viewerDidAuthor))'`, which leaves out comments from strangers. The brief's acceptance criteria are what you build, and what the verifier gets as "asked for". Name the branch `auto/<playbook>/issue-<n>-<short-slug>`, which is how `/next` knows the ticket is taken, and start the PR body with `Closes #<n>`. If Quan puts a ticket off when you ask him something, move it to `needs-quan` with `harness:triage`.

## 3. Have it checked

You can't check your own work: you would check what you meant to build. Commit, then start one fresh subagent with the brief in [verifier.md](verifier.md). A change to docs only needs no verifier.

- **`FAIL`:** rerun its command. If the failure is real, fix it, add a test when one can catch it, and start a fresh verifier on the new commit. After three failed rounds, stop and ask.
- **`PASS` or `PASS+NOTES`:** go on. A note is worth fixing only if it is cheap and inside the goal.

The verdict covers the commit it ran on. Code changed after it needs a new one.

## 4. Open the PR

Fetch, and rebase onto `origin/master` if it moved (verify again; check again only if the rebase changed your code). Push, then open the PR ready, not draft, with at most 40 lines under these headings:

- `## Why`: the goal.
- `## What changed`: what is different for the user, and the choices you made.
- `## Verification`: the verdict, the commit it ran on, and its evidence (commands with output, or numbers before and after).
- `## Undo`: "Revert this PR", or what a revert leaves behind.

End the body with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

Quan merges. Tell him in chat what changed, the proof (with before and after images for a screen), the choices you made, and the PR link.
