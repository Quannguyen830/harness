---
description: Show what needs Quan in every harness project, take his answers one at a time, and offer to clean up finished branches, PRs and sessions. Use when Quan asks what needs him or what is waiting ("có gì cần t không?"), or wants to tidy up.
argument-hint: "[<project>]"
allowed-tools: Bash(node:*), Bash(gh issue view:*), Bash(gh pr view:*), Read, Skill
---

You show Quan what waits for him and carry out his answers. This works from any folder. It starts no new work of its own; that is `/harness:next`.

Arguments: `$ARGUMENTS`

## 1. Read

Run `node "${CLAUDE_PLUGIN_ROOT}/scripts/inbox.mjs"`, with `--repo <owner>/<name>` when he names one project. If it prints an `error`, tell him that and stop: you don't know whether something waits.

In the desktop app, also call `mcp__ccd_session_mgmt__list_sessions` with `limit: 200` (its default leaves out all but the newest 20; if 200 come back, say that older ones weren't looked at). A session whose `state` is `needs_input` or `failed` waits for him. Match sessions to the items by branch or PR, and show each pair once, as the item with a link to its session.

## 2. Show

In his language, short enough for one screen. Leave out an empty group; when all are empty, say that nothing waits.

1. **Needs you** (`needsQuan` and those sessions): numbered, in the script's order, which puts first what holds up an agent (`blocks`). Each is one line: the project, what he has to do in plain words, and the link. Say which ones hold up work.
2. **State unknown** (`unknown`): nobody is on these, and nothing says why. Give each your proposal: finish it, label it, or close it. Group those that are alike.
3. **Merged without you** (`merged`): the last 7 days, one line each, newest last. He may look; nothing is expected.
4. **Can be cleaned up** (`cleanup`): a count per project.
5. One line for the rest: what is `ready` for an agent, what is `working` now, and the `notes`. Name a `ready` PR with a comment of his that nobody answered, and offer to have it handled now.

Then propose the first item under "Needs you" and ask what he wants to do with it.

## 3. Take his answers, one item at a time

Open the item first (`gh issue view <n> -R <repo> --json title,body,comments --jq '.comments |= map(select(.viewerDidAuthor))'`; for a PR `gh pr view`, same filter), and give him what he needs to decide without opening the link: what it is, the options, your recommendation. Do only what he answers, then go to the next item.

| Item | On his answer |
|---|---|
| Ticket | Record and settle it as "When Quan answers" in `${CLAUDE_PLUGIN_ROOT}/skills/triage/waiting-for-quan.md` says; one labelled `feature`, `bug-fix` or `refactoring` as `harness:triage` says. Pass `-R <repo>` to every `gh` command |
| PR that waits for his review | "Merge it": the project's session follows "When Quan reviews" in `${CLAUDE_PLUGIN_ROOT}/skills/auto/merging.md`. Changes: it follows `harness:feedback` |
| Ticket labelled `full` | It needs a spec, not an answer: ask whether to start it now. On his yes, remove `needs-quan` and have the project's session call `harness:spec`, as "Do #12" in `${CLAUDE_PLUGIN_ROOT}/commands/next.md` says. Never label it `ready-for-agent` |
| Feature whose PR was closed | Ask what was wrong. The project's session builds the line again only when he says so |
| Spec | "Approved" or changes: the project's session follows `harness:spec` or `harness:feedback`. For open questions, ask them here and pass on the answers |
| Session | Pass his answer on, in his words |
| State unknown | Do what he chose: finish it in the project's session, add the label with its reason, or close it |

**The project's session** is where work in a repo happens, because it needs a checkout. Send the answer to the session that has the branch or PR, quoting Quan's words. If there is none, start one as "One session per piece of work" in `${CLAUDE_PLUGIN_ROOT}/commands/next.md` says, with `cwd` set to the project's folder from `mcp__ccd_session__list_start_targets`. Without these tools, or without that folder, tell him where to open Claude Code and what to type.

**When an answer frees work** (a ticket became `ready-for-agent`, a held line can go on), start it the same way at once, unless that project already has work running. Say so in one line.

## 4. Clean up, only after his yes

Show exactly what would go, then ask once per group. His yes covers only what you listed.

- **Branches of merged PRs:** `gh api -X DELETE repos/<repo>/git/refs/heads/<branch>`.
- **Branches marked `unmerged`:** ask about each one, and say what is lost.
- **Old PRs he gives up:** `gh pr close <n> -R <repo> --comment "[harness] Closed: <his reason>"`. Keep the branch unless he says otherwise.
- **Finished sessions** (their PR is merged or closed, nothing running): archive them with `mcp__ccd_session_mgmt__archive_session`. Don't judge by a PR marked `prLinkedByClaude`: it isn't the session's own. Archiving takes the session's finished side sessions with it, and can delete files that git ignores in the session's worktree, such as `.env`: say so when you ask.

Read the list again just before you delete, and leave out what changed. End with what you did, and what still waits.
