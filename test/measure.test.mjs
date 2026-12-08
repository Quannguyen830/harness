import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInterventions, parseFitScores, summarize, prStats, report, THRESHOLDS, mark, previousMetrics } from '../scripts/collect-logs.mjs';
import { parseSources } from '../scripts/upstream-diff.mjs';
import fs from 'node:fs';

const log = `| date | feature | task | gear | type | what | wish |
|---|---|---|---|---|---|---|
| 2026-11-20 | 001-streaks | T1 | execute | agent-mistake | wrong reset | follow A2 |
| 2026-11-20 | 001-streaks | T2 | spec | spec-gap | timezone unclear | ask in grill |
| 2026-11-21 | 001-streaks | T2 | execute | changed-mind | wants pause | - |
`;

test('parse and summarize interventions', () => {
  const rows = parseInterventions(log);
  assert.equal(rows.length, 3);
  const s = summarize(rows);
  assert.equal(s.faults, 2);
  assert.deepEqual(s.byGear, { execute: 1, spec: 1 });
});

test('fit scores from specs', () => {
  assert.deepEqual(parseFitScores([{ dir: '001-a', spec: 'x\nFit score: 4 — solid\n' }, { dir: '002-b', spec: 'none' }]),
    [{ feature: '001-a', score: 4, note: 'solid' }]);
});

test('PR stats: first-pass and rework', () => {
  const prs = [
    { headRefName: 'feature/001-a', reviews: [], comments: [{ body: 'approved', createdAt: '2026-01-01' }, { body: '[harness] ok', createdAt: '2026-01-01T01:00:00Z' }, { body: 'Fit: 5 — great', createdAt: '2026-01-03' }] },
    { headRefName: 'feature/002-b', reviews: [{ state: 'CHANGES_REQUESTED', body: 'x', submittedAt: '2026-01-01' }], comments: [{ body: '[harness] done', createdAt: '2026-01-02' }] },
    { headRefName: 'feat/other', reviews: [], comments: [] },
  ];
  assert.deepEqual(prStats(prs), { merged: 2, firstPass: 1, firstPassRate: 0.5, avgRework: 0.5, features: ['001', '002'] });
});

test('marks: lower-is-better and higher-is-better metrics, boundaries count as the better band', () => {
  assert.equal(mark('faultsPerFeature', 0.5), '🟢');
  assert.equal(mark('faultsPerFeature', 1.5), '🟡');
  assert.equal(mark('faultsPerFeature', 1.6), '🔴');
  assert.equal(mark('firstPass', 70), '🟢');
  assert.equal(mark('firstPass', 39), '🔴');
  assert.equal(mark('costPerFeature', null), '—');
});

test('thresholds in the script match the table in spec §8.3', () => {
  const spec = fs.readFileSync('docs/spec.md', 'utf8');
  for (const t of THRESHOLDS) {
    const row = spec.split(/\r?\n/).find((l) => l.startsWith(`| ${t.metric} |`));
    assert.ok(row, `spec §8.3 has no threshold row for "${t.metric}"`);
    const [good, , bad] = row.split('|').slice(2, 5).map((c) => Number(c.match(/[\d.]+/)[0]));
    assert.deepEqual({ good, bad }, { good: t.good, bad: t.bad }, t.metric);
  }
});

const cost = {
  total: 13, estimated: 0, sessions: 9, byFeature: { '001': 4, '002': 8, none: 1 }, byGear: { execute: 9, spec: 3, next: 1 },
  byModel: { 'claude-opus-5-5': 13 }, startup: 20000,
  tokens: { input: { tokens: 100, usd: 1 }, output: { tokens: 50000, usd: 6 }, cacheWrite: { tokens: 200000, usd: 4 }, cacheRead: { tokens: 3000000, usd: 2 } },
};
const project = {
  name: 'habits', rows: parseInterventions(log), fits: [{ feature: '001-a', score: 4 }],
  prs: { merged: 2, firstPass: 1, firstPassRate: 0.5, avgRework: 0.5, features: ['001', '002'] }, cost,
};

test('report: scorecard with marks, a sentence per metric, cost by gear and tokens by type', () => {
  const md = report({ projects: [project], harnessVersion: 'v0.5.0', date: '2026-12-08' });
  assert.match(md, /v0\.5\.0/);
  assert.match(md, /\| 🟡 \| Harness faults per feature \| 1\.0 \|/);
  assert.match(md, /\| 🟡 \| Interventions per feature \| 1\.5 \|/);
  assert.match(md, /\| 🟡 \| First-pass merge \| 50% \|/);
  assert.match(md, /\| 🟢 \| Rework \| 0\.5 \|/);
  assert.match(md, /\| 🟡 \| Fit score \(mean\) \| 4\.0 \|/);
  assert.match(md, /\| 🟡 \| Cost per feature \| \$6\.00 \|/);
  assert.match(md, /Mỗi feature harness bắt bạn sửa lỗi của nó 1\.0 lần/);
  assert.match(md, /\| execute \| \$9\.00 \| 69% \| 🔴 \| 1 \|/);
  assert.match(md, /\| Cache read \| 3,000,000 \| \$2\.00 \|/);
  assert.match(md, /claude-opus-5-5/);
  assert.doesNotMatch(md, /error rate/i);
});

test('report: change since the previous run, and metrics carried forward for the next one', () => {
  const first = report({ projects: [project], harnessVersion: 'v0.5.0', date: '2026-12-08' });
  const prev = previousMetrics(first);
  assert.equal(prev.startup, 20000);
  const second = report({ projects: [{ ...project, cost: { ...cost, startup: 22500 } }], harnessVersion: 'v0.5.1', date: '2026-12-09', previous: { ...prev, faultsPerFeature: 1.5 } });
  assert.match(second, /\| 🟡 \| Startup tokens \| 22\.5k \|.*\| \+2\.5k \|/);
  assert.match(second, /\| Harness faults per feature \| 1\.0 \|.*\| ↓ from 1\.5 \|/);
  assert.equal(previousMetrics('# old report without metrics'), null);
});

test('every SOURCES.md row names a GitHub upstream path', () => {
  for (const r of parseSources(fs.readFileSync('SOURCES.md', 'utf8'))) {
    assert.ok(r.repo && r.upstreamPath, `${r.component} lacks repo (path) in SOURCES.md`);
  }
});
