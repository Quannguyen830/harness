---
name: spec
description: Harness gear Spec (Full lane). Settle with Quan what has to be decided before the code, keep it in a half-page docs/features/<NNN-slug>/spec.md, open the draft PR, stop at Gate A, and merge that PR once he approves. Use when /next picks the ask or spec step, when Quan approves a spec, or when Quan asks to be grilled on an idea.
---

# Spec

Ask Quan until the costly choices are settled, and write them down as you go. The half page is the only record: he approves it at Gate A, and whoever builds or checks the change reads nothing else.

## Start

- **New request:** the working tree must be clean. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/new-feature.mjs" --playbook <playbook> --slug <two to four English words> "<Quan's request>"`. It creates branch `feature/<NNN-slug>` from the latest `master` and writes `docs/features/<NNN-slug>/spec.md` with `Status: asking`. Commit that file and push right away: `docs(<NNN>): start spec`, with the `Lane:` line `/next` gave you as the body, so that the branch says why it is in the Full lane.
- **Continuing:** you are on the feature's branch; read its `spec.md` and ask what is still open.

Read `docs/product.md` and `docs/decisions.md` first. Don't ask what they already answer.

## Ask (method from mattpocock `grilling`)

Map the request as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the frontier in one round, at most 5 questions, the most load-bearing first. Number each question and give your recommended answer. Then wait for Quan's answers.

```
❓ **Q1** - **<question title>**: <question body, might include multiple choices>

➡️ <your recommended answer>
```

Word each question so "yes" accepts your recommended answer. Quan may answer tersely ("1 yes, 2 B, 3 default"); "default" means your recommendation. A question whose answer depends on another question still open in this round belongs to a later round.

- Ask only what a wrong guess would make costly: the Full criteria that put the work here, a rule in `product.md` or a decision it breaks, and what "done" looks like. A detail one small commit can change is the builder's: pick it later, don't ask.
- Finding _facts_ is your job, never Quan's: look them up. The _decisions_ are his.
- When words won't settle how something should look or behave, show a small throwaway prototype, built outside the repo.
- **A project without code yet:** ask in the first round which **stack** to build on (language, framework, where data is kept), with your recommendation, even when one seems obvious.
- **The project's first screens:** ask which **devices** the app is for: computers, phones or both. Say what each costs to build and check.
- Record both answers in `docs/decisions.md`. Skip a question only when Quan's request or `docs/decisions.md` already answers it; an answer you would pick yourself doesn't count.
- If the feature brings the project's first screens (`docs/design.md` is missing or its Visual direction says _Not chosen yet_), ask once about the **feel**, in plain words: who uses it and where, and 3 contrasting sets of adjectives with your recommendation (e.g. calm and plain · warm and friendly · bold and playful). The wireframe gear turns the answer into style tiles.

After each round, write what is settled into the spec, commit and push, so that another session can go on from there. Chat in Quan's language; write the file in English.

You are done asking when the frontier is empty or Quan says it is clear enough. If that is already so at the start, don't ask.

## Write the half page

Give the spec a short English title. Fill the template's four sections, at most 250 words together, and Data or UI when they apply. Add no other section. Use the project's domain vocabulary.

- **Problem:** one sentence, from the user's point of view.
- **Decisions:** the choices that are costly to change, one line each, with the way not taken and why. A decision that will outlive the feature also gets an entry in `docs/decisions.md`, in the format at the top of that file.
- **Done when:** one line per result Quan can see, in the order to build them, each with the test or command that shows it: ``- [ ] T2: Reloading keeps the list → `npm test` ``. A line is also a task: one PR, built and merged before the next one starts. So each is small enough to review in one sitting and leaves the app working when nothing after it is built. Name what is to be tested when the command alone doesn't say it.
  - **The first line is a part to try**, marked `(try)`, when the feature brings a **new screen** or **content made in bulk** (exercises, templates, sample texts): the smallest piece Quan can really use from start to end, such as one exercise out of ten. He tries it before the rest is built.
  - Tests and docs belong to the line they serve, never to a line of their own.
- **Out of scope:** what Quan ruled out, and what a reader might expect but won't get.
- **Data:** only when the feature adds or changes stored data: a table, a schema, a saved file, browser storage. It doesn't count towards the 250 words. One table per thing stored, with every field, what it holds in plain words and an example value; for a change, only the fields that change, and what happens to data already saved. Quan agrees on the shape here, so leave no field for the builder to add.
- **UI:** only when the feature changes what the user sees; it doesn't count towards the 250 words. One block per screen, named with the project-wide id from `docs/design.md` (a new screen gets a new kebab-case name). Classify each one by what changes for the user: **new** screen; **layout** when structure, content or flow change (a new button, a moved section, a new step); **style** when only spacing, colour or type change within `docs/design.md`. Describe each screen's purpose and states in words; the wireframe gear draws them. Every screen is built by a `Done when` line that names it: `(screens: habit-list)`. Any new or layout screen → add `> Wireframes: pending` under the Status line. Quan can reclassify a screen at Gate A.

Don't invent requirements Quan didn't settle, and leave no placeholders. Too long means it holds choices that are not costly, or it is two features: cut it, or ask Quan to split it. No code, file paths or snippets; they go stale.

## Check and stop at Gate A

1. Set `> Status: draft`. Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/check-spec.mjs" docs/features/<NNN-slug>/spec.md` and fix every problem it reports.
2. Commit on the feature branch: `docs(<NNN>): spec`, and push.
3. Open the feature's **draft** PR (if it doesn't exist yet): `gh pr create --draft --base master --head feature/<NNN-slug> --title "feat(<NNN>): <feature title>" --body-file <file>`, with a body of: the spec's four sections and its Data section if it has one, a link to the spec file on the branch, and the line `🤖 Generated with [Claude Code](https://claude.com/claude-code)`. If the request starts with a ticket (`#12`), start the body with `Part of #12`: the PR of the last line closes the ticket.
4. If the spec has `> Wireframes: pending`, stop here and say in one line that `/next` draws the wireframes next; Gate A comes after them.
5. ⛔ Gate A: give Quan a short summary in chat (in his language): the problem, the decisions with the ways not taken, what is stored and any field he may not expect, how he will see that it is done, and the PR link. Tell him he can comment on any spec line in the PR, and that approving means saying "approved" here or commenting "approved" on the PR. Stop.

## When Quan approves

His approval covers merging the spec PR, and nothing else: PRs with code are merged as `harness:auto` says.

1. Set `> Status: approved`; with style tiles, keep only the chosen one as `harness:feedback` describes. Commit `docs(<NNN>): approve spec` and push.
2. `gh pr diff <number> --name-only` must list files under `docs/` only. If it lists anything else, stop and tell Quan.
3. `gh pr ready <number>`, then `gh pr merge <number> --squash`, then `git push origin --delete feature/<NNN-slug>`. Leave out `--delete-branch`: in a worktree it fails after the merge, because it tries to check out `master`. On a conflict, rebase onto `origin/master`, push with `--force-with-lease` and merge again.

If Quan merged the PR himself, that is his approval. Go on at once, without waiting for another prompt: run `next-state` as `/next` does and build the first line with `harness:auto`. His approval was the go-ahead.
