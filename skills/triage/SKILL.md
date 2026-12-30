---
name: triage
description: Harness gear Triage. Turn a request Quan wants done later into a GitHub issue with one type, one state and an agent brief. Use when Quan says "add to the backlog", asks what is in the backlog, or answers, changes or drops a ticket; or when a task or choice has to wait for him.
---

# Triage

A **ticket** is a GitHub issue that `/next` can pick up later, in a session that never saw this chat. Everything it needs goes into the issue.

Quan talks here; you write to GitHub. His request to add, change or drop a ticket covers those writes, in this project's own repo only. A public repo's issues are public: leave out secrets and private details, and tell Quan if the request needs them.

**A task only Quan can do, or choices you made alone in a PR,** get a ticket without his asking: write and settle those as [waiting-for-quan.md](waiting-for-quan.md) says.

## Labels

Every open ticket carries one type and one state. Only a ticket from [waiting-for-quan.md](waiting-for-quan.md) has no type.

| Type | The work |
|---|---|
| `feature`, `bug-fix`, `refactoring` | Auto lane; the label is the name of the playbook |
| `full` | Full lane: Quan settles and approves a spec before any code |

| State | Meaning |
|---|---|
| `ready-for-agent` | The brief is complete; `/next` takes it without asking |
| `needs-quan` | Waits for Quan: an answer, something only he can do, or the questions of a `full` ticket |

Create a label the repo lacks with `gh label create`. `full` always goes with `needs-quan`.

## Add a ticket

1. **Choose the type** with the two steps `/next` uses for a new request (`${CLAUDE_PLUGIN_ROOT}/commands/next.md`): lane `full` gives the type `full`, lane `auto` the name of the playbook. A question, or a wish to compare variants, is no ticket: offer to answer or prototype it now. A request that holds several independent changes becomes several tickets.
2. **Look for it first.** Search the code and `docs/product.md` by concept, not only by Quan's wording; and the issues, closed ones included (`gh issue list --state all --author @me --search "<words>"`). If it exists, is already a ticket or was rejected, show Quan what you found and stop. If it breaks a decision in `docs/decisions.md`, or a rule `docs/product.md` states, without saying so, ask him now and write his answer in the brief, so that building it needs no question.
3. **Verify a bug.** Reproduce it from Quan's description. The brief says what you ran and what you saw. If it won't reproduce, ask Quan for what is missing.
4. **Fill the gaps.** Ask in chat, up to 3 questions with your recommended answers, only for what the brief can't be written without. Skip this for `full`: the spec gear asks.
5. **Create the issue:** `gh issue create --title "<what changes>" --label <type> --label <state> --body-file <file>`. The body is Quan's request in his words, the `Lane:` line, then the brief as [AGENT-BRIEF.md](AGENT-BRIEF.md) describes. A `full` ticket needs only the request, the `Lane:` line and what you found. For `needs-quan`, start the body with `**Waiting for Quan:** <what>`.
6. Tell Quan the link, the type, the state, and why.

## Answer, change or drop a ticket

Read it with `gh issue view <n> --json title,body,labels,comments --jq '.comments |= map(select(.viewerDidAuthor))'`, so that only Quan's own comments reach you. Don't ask again what it already settles. A ticket without a type label is settled as [waiting-for-quan.md](waiting-for-quan.md) says; for the others:

- **Answered or changed:** edit the body so that the brief stays complete on its own, then set the state. When nothing is missing, swap `needs-quan` for `ready-for-agent`.
- **Dropped:** comment the reason, then `gh issue close <n> --reason "not planned"`. Step 2 finds that reason next time.
- **Its PR was closed without a merge:** ask Quan what was wrong, put the answer in the brief, and start the ticket again, on a new branch name, only when he says so.

## Show the backlog

`gh issue list --author @me --json number,title,labels,url`, as two lists, oldest first: what waits for Quan and why, then what is ready. Name any ticket whose labels break the rule above.
