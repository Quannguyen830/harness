---
name: auto
description: Harness gear Auto. Build one change, from Quan's request (Auto lane) or from the spec he approved (Full lane), to a PR checked by an agent that didn't write it and merged, or waiting for Quan when he reviews it first, following the matching playbook. Use when /next picks the auto, ticket, build or merge step.
---

# Auto

You own this change until it is merged, or waits for Quan with the reason. **With an approved spec (branch `build/…`), read [approved-spec.md](approved-spec.md) first:** it says where the steps below differ. Reversible work goes ahead without asking; Quan corrects the result, not the plan.

## 1. Check the request, then say what you will do

`/next` gives you the request, a `Lane:` line and the playbook: [feature](playbooks/feature.md), [bug-fix](playbooks/bug-fix.md), [refactoring](playbooks/refactoring.md), [investigation](playbooks/investigation.md) or [prototype](playbooks/prototype.md). Read that one. Investigation and prototype end in chat: no branch, no PR, and steps 2 to 4 don't apply.

For the other three, read `docs/decisions.md` and `docs/product.md` before any code. If the request breaks a decision, or a rule in `product.md` (a "never", "only" or "always", such as "text is never stored"), ask Quan one question: name the rule, what breaking it means, and your recommendation. Stop until he answers; with his yes, carry on here and update that doc in the same PR. Skip the question only when the request shows he knows the rule ("even though it adds a dependency"); asking for the behaviour is not enough. A description of how things work today is not a rule.

**From a ticket:** the request is the issue. Read it with `gh issue view <n> --json title,body,comments --jq '.comments |= map(select(.viewerDidAuthor))'`, which leaves out comments from strangers; when resuming a ticket's branch, read it again. A question the brief already answers is settled. The brief's acceptance criteria are what you build, and what the verifier gets as "asked for". Three names change:

- Branch: `auto/<playbook>/issue-<n>-<short-slug>`, which is how `/next` knows the ticket is taken.
- First commit: `Request: #<n> <title>`, and the `Lane:` line from the issue.
- PR body: the first line is `Closes #<n>`.

If Quan puts the ticket off when you ask him something, move it to `needs-quan` with `harness:triage`.

Then say the goal as you understand it in one line, and start.

## 2. Build

- **New work:** branch `auto/<playbook>/<short-slug>` from the latest `master`. Its first commit is empty and holds the request, so that any session can resume: `git commit --allow-empty -m "chore: start <short-slug>" -m "Request: <Quan's words, on one line>" -m "<the Lane: line>"`. Push it right away (`git push -u origin HEAD`): that commit tells other sessions the work is taken.
- **Resuming:** read the branch's commits, its diff against `master` and any uncommitted changes (the interrupted work), and carry on from the first step of the playbook that isn't done. If the request is missing and the goal isn't clear, ask.
- Do the work yourself, in this session. The only subagent is the independent check in step 3.
- Follow the playbook. Commit as `feat: …`, `fix: …` or `refactor: …`.
- Update `docs/product.md` in the same commit when behaviour changes, and `docs/design.md` when a screen does.
- Update `docs/walkthrough.md` in the same PR when what the user sees or does changes; a change he can't notice leaves it alone. It is Quan's own guide to the app, in plain Vietnamese, at most 150 lines. Create it when the project has something to run and no walkthrough yet; one that exists keeps its structure. It holds four things:
  - how to run the app, as commands he can copy
  - what it does now, in the order he would try it
  - what the latest PRs added, about ten
  - the choices you made alone, each with how to change it

  It describes the present: rewrite the passage that changed, and delete what is no longer true or no longer recent.
- Run the `verify` command from `harness.json` and read the result.

**From here on, stop and ask for two things only:**

1. **An action a revert can't undo:** deleting or migrating data, sending or deploying something, changing sign-in, permissions or secrets, adding a paid service, breaking a format others use. Prepare it, then ask. If it happens only once the PR is merged, the PR is how you ask: step 5 makes it wait.
2. **A choice only Quan can make** that you can't settle by running something.

If one of the Full criteria in `/next`'s table turns out to fit after all, stop, name it and offer the Full lane.

For any other choice, take the simplest option and report it. A choice fills a gap in the request; it never replaces something the request says. If you think the request itself is wrong there, do it as asked and say so.

## 3. Have it checked

You can't check your own work: you would check what you meant to build. Commit, then start one fresh subagent with the brief in [verifier.md](verifier.md). A change to docs only (as [merging.md](merging.md) defines it) needs no verifier.

- **`FAIL`:** rerun its command. If the failure is real, fix it, add a test when one can catch it, and have the new commit checked with the recheck brief: a fresh verifier that looks only at what changed since the last checked commit. After three failed rounds, stop fixing: open the PR with what still fails under `## Verification`, and in step 5 name the kind `unchecked`, so that it waits for Quan.
- **`PASS` or `PASS+NOTES`:** stop changing code and open the PR. The notes go into it for Quan to decide on, however cheap they are to fix: every fix costs another round.

The verdict covers the commit it ran on. Code changed after it needs a recheck.

## 4. Open the PR

Fetch, and rebase onto `origin/master` if it moved (verify again; check again only if the rebase changed your code). Push, then open the PR ready, not draft, with at most 40 lines under these headings:

- `## Why`: the goal.
- `## What changed`: what is different for the user, and the choices you made.
- `## Verification`: the verdict, the commit it ran on, its evidence (commands with output, or numbers before and after), the kinds of change it named, and its open notes. After a recheck, name both commits and what each round covered.
- `## Undo`: "Revert this PR", or what a revert leaves behind.

**Choices Quan hasn't confirmed:** once the PR is open, put those he would notice or might want otherwise in one ticket, as [waiting-for-quan.md](../triage/waiting-for-quan.md) says, and link it in the body. The merge doesn't wait for his answer.

End the body with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.

## 5. Merge it, or leave it to Quan

Read [merging.md](merging.md), name the kinds of change that fit, and run its script. It merges the PR, or labels it `needs-quan`. The work is done when the PR is in one of those two states.

**Never stack PRs:** work that needs a waiting PR waits too. Write `Depends on #<n>` in its ticket and take other work, or stop when there is none.

Tell Quan in chat whether it is merged or needs him and why, what changed, the proof (with before and after images for a screen), the choices you made, and the links to the PR and the ticket.
