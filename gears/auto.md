# Gear: auto
- Purpose: Build one change, from Quan's request (Auto lane) or the spec he approved (Full lane), to a PR checked by an agent that didn't write it.
- Triggered when: /next <request> takes the Auto lane, /next takes a `ready-for-agent` ticket, an `auto/` or `build/` branch has no PR yet, a feature's spec is on master with a `Done when` line to build, or a PR of either lane conflicts with master.
- Input: Quan's request, a ticket and its brief, or the approved spec with its wireframes; docs/product.md, the code.
- Output: One ready PR with code, tests and synced docs (docs/walkthrough.md too when what the user sees or does changes), and a PASS from a verifier that didn't write the code; in the Full lane the PR builds one `Done when` line and starts from master, and for screens the built screenshots beside the wireframes. One needs-quan ticket per task only Quan can do and per part he tries first, and at most one per PR for choices he hasn't confirmed. A question or idea: an answer or a throwaway prototype in chat.
- Gate: Gate B (Quan merges the PR)
- Stop conditions: PR ready → Quan merges; without a spec, the request breaks a recorded decision or a rule in product.md → ask once before any code; an action a revert can't undo, or a choice only Quan can make → ask; a Full criterion turns out to fit → offer the Full lane; the approved spec would have to change → ask; three failed checks → ask; the PR of a `(try)` line is open → the rest of the feature waits until Quan has tried it.
- Components: skills/auto, skills/tdd, skills/triage, scripts/screenshot.mjs
- Delete when: Claude Code picks a way of working per task and has its own work checked independently.
