# Gear: triage
- Purpose: Turn a request for later into a GitHub issue an agent can pick up without this chat.
- Triggered when: Quan asks to add something to the backlog, to see it, or to answer, change or drop a ticket.
- Input: Quan's request, the code, docs/product.md, docs/decisions.md, existing issues.
- Output: One GitHub issue per change, with an agent brief, one type label (feature, bug-fix, refactoring, full) and one state label (ready-for-agent, needs-quan).
- Gate: none
- Stop conditions: the change exists, is already a ticket or was rejected → show it; a gap only Quan can fill → ask; the issue is created.
- Components: skills/triage
- Delete when: Claude Code keeps a backlog of its own that agents can work from.
