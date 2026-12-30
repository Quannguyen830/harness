# A ticket for what waits for Quan

Open one without being asked, in three cases:

- **A task only Quan can do:** a `Done when` line that needs his judgement, his account or his key. One ticket per task.
- **Choices you made alone in a PR** that he hasn't confirmed. One ticket per PR, listing them all. A choice counts when he would notice it while using the app, or could have a reason to want it otherwise: wording, a limit, what is shown first, a paid model. Choices only a reader of the code would see stay in the PR body. No such choice, no ticket.
- **A part to try:** the PR of a spec line marked `(try)`. It holds the rest of the feature until Quan agrees. List the choices of that PR in it too, instead of in a second ticket.

A PR that Quan reviews before the merge gets no ticket for that: it carries the label itself, and its body says why.

Quan reads it weeks later, without this chat or the spec open. Write it in plain English, and describe the task in full wherever you name a code such as "T6". Leave out keys and private details: a public repo's issues are public.

## Open or update

1. Look for a ticket on the same task, PR or choice: `gh issue list --state all --author @me --search "<words>" --json number,title,state,labels`. An open one: edit its body. A choice Quan already confirmed in a closed one is settled: leave it out.
2. Otherwise create it with `gh issue create --label needs-quan`, titled with what he has to do ("Confirm four choices about …", "Read the ten exercises …"). It has no type label, because there is nothing to build yet.
3. Link it in the PR body under `## What changed`, and in chat.

When a later commit changes the choices of a PR, bring its ticket up to date.

## The body

```markdown
**Waiting for Quan:** <what he has to do, in one sentence>. <What is blocked until then, or "Nothing is blocked.">

Spec line: <NNN-slug>/T<n>

## What it is

<What this is about and why only he can settle it. For choices: the PR they come from.>

## What to do

1. <a step he can follow as written: a link to open, a command to copy>

## How to answer

<An example answer.> Tell the agent in chat; if you comment here, tell the agent that you did.
```

The `Spec line:` line is only for a task from a spec: `/next` reads it, and skips that line while the ticket is open. A part to try has `Try first: <NNN-slug>` in its place, which holds every line that is left. Its `## What to do` starts with the commands that run the app after the merge, says what to use from start to end, and asks two or three questions about it: what was unclear, what is missing, what he can do without. For choices, `## What to do` is a table instead: `| Choice, and why | To change it |`, one row each.

## When Quan answers

Record each answer in the body, so that what is still open stays visible.

- **A part to try:** if he agrees, close the ticket and go on with the next line. If he wants changes, keep it open: change the spec first, the later lines too when his answer reaches them, then the part, in one PR on `build/<NNN-slug>/t1-2` (`t1-3` for a third round: `/next` doesn't see new work on a branch whose PR was merged), and ask him to try again.
- **Everything is answered and nothing has to change:** comment what he said, then `gh issue close <n>`. `/next` then picks up the `Done when` line of a task from a spec, and its PR ticks it.
- **Something has to change:** if the PR is still open, change it there as `harness:feedback` does, then close the ticket. If it is merged, turn the ticket into work once everything is answered: add the brief ([AGENT-BRIEF.md](AGENT-BRIEF.md)), the type label and the `Lane:` line, and swap `needs-quan` for `ready-for-agent`. The PR that makes the change closes it.
