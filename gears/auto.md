# Gear: auto
- Purpose: Take a change with a clear goal, or a small one that is easy to undo, outside the Full lane's cases, from request to a checked PR without a spec or gates.
- Triggered when: /next <request> matches one of the five playbooks, /next takes a `ready-for-agent` ticket, or an `auto/` branch has no PR yet or conflicts with master.
- Input: Quan's request, or a ticket and its brief, docs/product.md, the code.
- Output: One PR from `auto/<playbook>/<slug>` with code, tests and synced docs, and a PASS from a verifier that didn't write the code. A question or idea: an answer or a throwaway prototype in chat.
- Gate: none before the code; Quan merges the PR
- Stop conditions: PR open → Quan merges; the request breaks a recorded decision or a rule in product.md → ask once before any code; an action a revert can't undo, or a choice only Quan can make → ask; the work is big and its goal unclear → offer the Full lane; three failed checks → ask.
- Components: skills/auto, skills/tdd
- Delete when: Claude Code picks a way of working per task and has its own work checked independently.
