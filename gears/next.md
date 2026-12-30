# Gear: next
- Purpose: Pick and run the one workflow step that is due, so Quan only ever types /next.
- Triggered when: Quan types /next, /next auto, or /next <request>. For a new request it chooses the playbook, then the lane by the Full criteria.
- Input: Project state: docs/features/*, docs/*.md, the specs on master, git branches feature/*, build/* and auto/*, open PRs on GitHub, Quan's open issues with a ticket label.
- Output: The chosen step's output (from the gear it calls), plus one line on what comes next; each ticket or feature in its own session and worktree.
- Gate: none (it stops at Gate A and Gate B; it never passes them)
- Stop conditions: init, idle, 3 PRs waiting for Quan while only tickets are left, blocked (GitHub unreadable), question, gate-a, gate-b (a PR labelled needs-quan; a ready one without the label goes to the Auto gear to be merged), done; other work is running in this project, or another session committed to the branch within the hour → ask; any stop-and-ask condition; in auto mode the same list ends the loop.
- Components: commands/next.md, scripts/next-state.mjs, scripts/lane.mjs, scripts/lib/state.mjs, scripts/init-project.mjs, templates/project/
- Delete when: Claude Code can route a declared workflow from project state on its own.
