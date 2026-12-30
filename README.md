# harness

Quan's personal agentic harness for building software with Claude Code, packaged as a Claude Code plugin.
Spec (source of truth): [docs/spec.md](docs/spec.md).
New here (Quan): start with the guided tour [docs/walkthrough.md](docs/walkthrough.md).

Status: v0.5.0 — two lanes (straight to a checked PR, or a half-page spec Quan approves first), wireframes before code, and a backlog on GitHub Issues. See [docs/reports/2026-12-23-v0.5.md](docs/reports/2026-12-23-v0.5.md).

```
upstream skills (mattpocock, pstack, ...)  →  harness (this repo)  →  your projects
```

## Install (once per machine)

```bash
claude plugin marketplace add Quannguyen830/harness
claude plugin install harness@harness
```

For development, load the working copy instead: `claude --plugin-dir D:/Driver_D/harness`.

## Start a project

In the project repo (empty or existing):

```bash
node <harness>/scripts/init-project.mjs --verify "npm test"
```

It creates `harness.json`, `CLAUDE.md` and `docs/` (never overwriting). Commit them, open Claude Code there and type `/next <request>`.
Inside a Claude session `/next` will offer to run it for you (`${CLAUDE_PLUGIN_ROOT}` is the plugin path).

| Command | What happens |
|---|---|
| `/next <request>` | Start new work. Auto lane (default): straight to a checked PR on `auto/<playbook>/<slug>`. Full lane (stored data changes shape, an API for others is added or breaks, a wrong choice would be costly to undo, nobody can say when it is done, or you say "full"): a feature on `feature/<NNN-slug>`, starting with questions and a half-page spec you approve; then built like Auto |
| "Add to the backlog: …" | Write a GitHub issue with an agent brief; nothing is built yet. `/next` takes the oldest ready one when no open work is left |
| `/inbox` | See what needs you in all your harness projects, answer it there, and clean up what is finished |
| `/next` | Run the one step that is due (across all open features), then stop |
| `/next auto` | Do every step that needs no one, then stop with the list of what waits for Quan (spec approval, PR review, questions) |

## Develop

```bash
npm test               # unit tests (node:test, no dependencies)
npm run selftest       # structural invariants (spec §9)
claude plugin validate .
```

Machine prerequisites: Claude Code, git, gh, Node 22+.
