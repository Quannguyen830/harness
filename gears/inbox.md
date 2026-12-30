# Gear: inbox
- Purpose: Show Quan everything that needs him across his harness projects, take his answers, and keep finished work from piling up.
- Triggered when: Quan types /inbox, or asks what needs him or what can be cleaned up.
- Input: Quan's GitHub repos that have a harness.json: his open PRs and issues, branches, recently merged PRs; the desktop app's sessions.
- Output: One list: what needs him (what blocks an agent first), what has an unknown state, what was merged without him, what can be cleaned up. Each answer recorded in its ticket or PR, and the freed work started in its own session.
- Gate: none (his answers here can pass Gate A and Gate B of the project they belong to)
- Stop conditions: GitHub can't be read → say so, never show an empty list; closing, deleting or archiving → ask first.
- Components: commands/inbox.md, scripts/inbox.mjs, scripts/lib/state.mjs, skills/triage
- Delete when: Claude Code shows what waits for its user across repos and sessions.
