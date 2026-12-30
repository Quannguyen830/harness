# Gear: triage
- Purpose: Turn a request for later into a GitHub issue an agent can pick up without this chat, and what waits for Quan into one he can answer without it.
- Triggered when: Quan asks to add something to the backlog, to see it, or to answer, change or drop a ticket; or a task only Quan can do, or a choice he hasn't confirmed, comes up while building.
- Input: Quan's request, the code, docs/product.md, docs/decisions.md, existing issues.
- Output: One GitHub issue per change, with an agent brief, one type label (feature, bug-fix, refactoring, full) and one state label (ready-for-agent, needs-quan). For what waits for Quan: a needs-quan issue without a type, saying what it is, what to do and how to answer, closed once all of it is answered.
- Gate: none
- Stop conditions: the change exists, is already a ticket or was rejected → show it; a gap only Quan can fill → ask; the issue is created.
- Components: skills/triage
- Delete when: Claude Code keeps a backlog of its own that agents can work from.
