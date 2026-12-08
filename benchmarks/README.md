# Benchmarks

One file per run (spec §8.4), named `<YYYY-MM-DD>-<kind>-<project>.md`, where kind is `greenfield` or `replay`.

Generate the numbers with:

```bash
node scripts/collect-logs.mjs <project-dir> [...] --out benchmarks/<file>.md
```

It records the harness version (`git describe`) and the models used, then a scorecard: every §8.3 metric with its value, a 🟢/🟡/🔴 mark from the spec's thresholds, a plain Vietnamese sentence and the change since the previous run. Below it: cost by gear (share of total beside harness faults), cost by feature, tokens by type, a per-project table and interventions by type.

Cost comes from Claude Code's session transcripts (`~/.claude/projects/<project>/`, or `$CLAUDE_CONFIG_DIR/projects/`), read-only. "Since last run" compares with the newest report in the `--out` folder that carries a `<!-- metrics … -->` line; pass `--previous <file>` to pick one. Reports from before D29 carry none.

Under **Notes**, add total time and what two or three transcripts showed: paths that wasted tokens, or right results reached the wrong way. The replay set (pass^3, spec §8.4) has no script yet.

Tag the harness (`git tag v0.x.y`) before a run so the version in the report means something. Compare trends across several runs, never one run.
