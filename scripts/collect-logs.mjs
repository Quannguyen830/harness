#!/usr/bin/env node
// Gathers intervention logs, fit scores, PR stats and session cost from harness projects into one benchmark report (spec §8).
// Usage: node collect-logs.mjs <projectDir> [...more] [--out benchmarks/<file>.md] [--previous <report.md>] [--no-github]
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { feedbackItems, isHarnessComment } from './lib/state.mjs';
import { transcriptDir, readSessions, costs } from './lib/cost.mjs';

export const HARNESS_FAULT = new Set(['agent-mistake', 'missing-context', 'spec-gap', 'manual-trigger']);

/** Quan's thresholds, mirrored from the table in spec §8.3 (a test keeps the two equal). Values in display units. */
export const THRESHOLDS = [
  { key: 'faultsPerFeature', metric: 'Harness faults per feature', good: 0.5, bad: 1.5, better: 'low' },
  { key: 'interventionsPerFeature', metric: 'Interventions per feature', good: 1, bad: 3, better: 'low' },
  { key: 'firstPass', metric: 'First-pass merge', good: 70, bad: 40, better: 'high' },
  { key: 'rework', metric: 'Rework', good: 1, bad: 2, better: 'low' },
  { key: 'fit', metric: 'Fit score (mean)', good: 4.5, bad: 3.5, better: 'high' },
  { key: 'costPerFeature', metric: 'Cost per feature', good: 5, bad: 15, better: 'low' },
  { key: 'gearShare', metric: "One gear's share of cost", good: 30, bad: 45, better: 'low' },
  { key: 'startupChange', metric: 'Startup tokens, change since last run', good: 1, bad: 3, better: 'low' },
];

export function mark(key, value) {
  const t = THRESHOLDS.find((x) => x.key === key);
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (t.better === 'low') return value <= t.good ? '🟢' : value > t.bad ? '🔴' : '🟡';
  return value >= t.good ? '🟢' : value < t.bad ? '🔴' : '🟡';
}

export function parseInterventions(text) {
  return text.split(/\r?\n/)
    .filter((l) => /^\|\s*\d{4}-\d{2}-\d{2}/.test(l))
    .map((l) => {
      const [date, feature, task, gear, type, what, wish] = l.split('|').map((c) => c.trim()).slice(1, 8);
      return { date, feature, task, gear, type, what, wish };
    });
}

export function parseFitScores(features) {
  return features.flatMap(({ dir, spec }) => {
    const m = spec?.match(/^Fit score:\s*([1-5])\s*[—-]?\s*(.*)$/m);
    return m ? [{ feature: dir, score: Number(m[1]), note: m[2].trim() }] : [];
  });
}

export function summarize(rows) {
  const byType = {};
  const byGear = {};
  for (const r of rows) {
    byType[r.type] = (byType[r.type] ?? 0) + 1;
    if (HARNESS_FAULT.has(r.type)) byGear[r.gear] = (byGear[r.gear] ?? 0) + 1;
  }
  const faults = rows.filter((r) => HARNESS_FAULT.has(r.type)).length;
  return { total: rows.length, faults, byType, byGear };
}

/** Approval and fit-score comments are part of the flow, not corrections. */
export const isRoutine = (body) => /^\s*(approved\b|fit\s*:)/i.test(body ?? '');

export function prStats(prs) {
  const task = prs.filter((p) => p.headRefName?.startsWith('feature/'));
  const corrections = (p) => feedbackItems(p).filter((f) => !isRoutine(f.body));
  const firstPass = task.filter((p) => corrections(p).length === 0).length;
  const rework = task.map((p) => corrections(p).length ? (p.comments ?? []).filter((c) => isHarnessComment(c.body)).length : 0);
  return {
    merged: task.length,
    firstPass,
    firstPassRate: task.length ? firstPass / task.length : null,
    avgRework: task.length ? rework.reduce((a, b) => a + b, 0) / task.length : null,
    features: task.map((p) => p.headRefName.match(/^feature\/(\d{3})-/)?.[1]).filter(Boolean),
  };
}

const pct = (x) => (x === null ? 'n/a' : `${Math.round(x * 100)}%`);
const usd = (x) => (x === null || x === undefined ? 'n/a' : `$${x.toFixed(2)}`);
const dec = (x) => (x === null || x === undefined ? 'n/a' : x.toFixed(1));
const kTok = (x) => (x === null || x === undefined ? 'n/a' : `${(x / 1000).toFixed(1)}k`);
const sumBy = (xs, f) => xs.reduce((a, x) => a + f(x), 0);
const hasCost = (p) => Boolean(p.cost?.sessions);

/** The scorecard numbers, in display units, across all projects. */
export function metrics(projects, previous = null) {
  const all = summarize(projects.flatMap((p) => p.rows));
  const withPrs = projects.filter((p) => p.prs);
  const merged = sumBy(withPrs, (p) => p.prs.merged);
  const per = (n) => (merged ? n / merged : null);
  const fits = projects.flatMap((p) => p.fits);
  const costed = projects.filter(hasCost).flatMap((p) => {
    const ids = p.prs ? p.prs.features : Object.keys(p.cost.byFeature).filter((f) => f !== 'none');
    return ids.filter((id) => p.cost.byFeature[id]).map((id) => p.cost.byFeature[id]);
  });
  const startups = projects.filter(hasCost).map((p) => p.cost.startup).filter((x) => x !== null);
  const startup = startups.length ? sumBy(startups, (x) => x) / startups.length : null;
  return {
    merged,
    faults: all.faults,
    interventions: all.total,
    firstPassCount: sumBy(withPrs, (p) => p.prs.firstPass),
    fitCount: fits.length,
    costedFeatures: costed.length,
    faultsPerFeature: per(all.faults),
    interventionsPerFeature: per(all.total),
    firstPass: merged ? (100 * sumBy(withPrs, (p) => p.prs.firstPass)) / merged : null,
    rework: merged ? sumBy(withPrs, (p) => (p.prs.avgRework ?? 0) * p.prs.merged) / merged : null,
    fit: fits.length ? sumBy(fits, (f) => f.score) / fits.length : null,
    costPerFeature: costed.length ? sumBy(costed, (x) => x) / costed.length : null,
    startup,
    startupChange: startup !== null && previous?.startup ? (startup - previous.startup) / 1000 : null,
  };
}

export function previousMetrics(text) {
  const m = text?.match(/<!-- metrics (\{.*\}) -->/);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch { return null; }
}

function since(key, value, previous, fmt) {
  const before = previous?.[key];
  if (value === null || before === null || before === undefined) return '—';
  if (Math.abs(value - before) < 1e-9) return `= ${fmt(before)}`;
  return `${value < before ? '↓' : '↑'} from ${fmt(before)}`;
}

function scorecard(m, previous) {
  const none = 'Chưa có dữ liệu';
  const row = (key, label, value, fmt, sentence) =>
    `| ${mark(key, value)} | ${label} | ${fmt(value)} | ${value === null ? none : sentence} | ${since(key, value, previous, fmt)} |`;
  const fp = (x) => (x === null ? 'n/a' : `${Math.round(x)}%`);
  const startupChange = m.startupChange === null ? '—' : `${m.startupChange >= 0 ? '+' : ''}${m.startupChange.toFixed(1)}k`;
  return [
    '| | Metric | Value | What it means | Since last run |',
    '|---|---|---|---|---|',
    row('faultsPerFeature', 'Harness faults per feature', m.faultsPerFeature, dec, `Mỗi feature harness bắt bạn sửa lỗi của nó ${dec(m.faultsPerFeature)} lần`),
    row('interventionsPerFeature', 'Interventions per feature', m.interventionsPerFeature, dec, `Mỗi feature bạn nhúng tay ${dec(m.interventionsPerFeature)} lần, kể cả đổi ý`),
    row('firstPass', 'First-pass merge', m.firstPass, fp, `${m.firstPassCount}/${m.merged} PR merge mà không cần comment sửa sau Gate A`),
    row('rework', 'Rework', m.rework, dec, `Mỗi PR qua trung bình ${dec(m.rework)} vòng comment → sửa`),
    row('fit', 'Fit score (mean)', m.fit, dec, `Điểm fit trung bình ${dec(m.fit)}/5, trên ${m.fitCount} feature có điểm`),
    row('costPerFeature', 'Cost per feature', m.costPerFeature, usd, `Một feature tốn trung bình ${usd(m.costPerFeature)} từ grill tới merge (${m.costedFeatures} feature)`),
    `| ${mark('startupChange', m.startupChange)} | Startup tokens | ${kTok(m.startup)} | ${m.startup === null ? none : `Mỗi session tốn khoảng ${kTok(m.startup)} token context trước khi làm gì`} | ${startupChange} |`,
  ];
}

export function report({ projects, harnessVersion, date, previous = null }) {
  const m = metrics(projects, previous);
  const all = summarize(projects.flatMap((p) => p.rows));
  const costed = projects.filter(hasCost);
  const merge = (pick) => costed.reduce((acc, p) => { for (const [k, v] of Object.entries(pick(p.cost))) acc[k] = (acc[k] ?? 0) + v; return acc; }, {});
  const total = sumBy(costed, (p) => p.cost.total);
  const models = Object.entries(merge((c) => c.byModel)).sort((a, b) => b[1] - a[1]);

  const lines = [
    `# Benchmark ${date}`, '',
    `Harness version: \`${harnessVersion}\``, '',
    `Models: ${models.length ? models.map(([k, v]) => `${k} (${usd(v)})`).join(', ') : 'no session transcripts found'}`, '',
    '## Scorecard', '',
    'Marks use the thresholds in spec §8.3. Compare cost only with runs on the same model.', '',
    ...scorecard(m, previous),
  ];

  lines.push('', '## Where the cost goes', '', '| Gear | Cost | Share | | Harness faults |', '|---|---|---|---|---|');
  const byGear = merge((c) => c.byGear);
  const gears = [...new Set([...Object.keys(byGear), ...Object.keys(all.byGear)])].sort((a, b) => (byGear[b] ?? 0) - (byGear[a] ?? 0));
  for (const g of gears) {
    const share = total && byGear[g] !== undefined ? (100 * byGear[g]) / total : null;
    lines.push(`| ${g} | ${usd(byGear[g] ?? null)} | ${share === null ? 'n/a' : `${Math.round(share)}%`} | ${mark('gearShare', share)} | ${all.byGear[g] ?? 0} |`);
  }
  if (!gears.length) lines.push('| none | | | | |');

  lines.push('', '## Cost by feature', '', '| Project | Feature | Cost | Merged | Fit |', '|---|---|---|---|---|');
  for (const p of costed) {
    for (const [id, v] of Object.entries(p.cost.byFeature).sort()) {
      const name = id === 'none' ? 'not on a feature branch' : (p.features?.find((f) => f.startsWith(`${id}-`)) ?? id);
      const fit = p.fits.find((f) => f.feature.startsWith(`${id}-`))?.score ?? '';
      lines.push(`| ${p.name} | ${name} | ${usd(v)} | ${p.prs?.features.includes(id) ? 'yes' : ''} | ${fit} |`);
    }
  }

  const tokens = merge((c) => Object.fromEntries(Object.entries(c.tokens).map(([k, v]) => [k, v.tokens])));
  const tokenUsd = merge((c) => Object.fromEntries(Object.entries(c.tokens).map(([k, v]) => [k, v.usd])));
  const labels = { input: 'Input', output: 'Output', cacheWrite: 'Cache write', cacheRead: 'Cache read' };
  lines.push('', '## Tokens by type', '', 'Cache reads are cheap (0.1× input), so the biggest token count is rarely the biggest cost.', '', '| Type | Tokens | Cost |', '|---|---|---|');
  for (const [k, label] of Object.entries(labels)) lines.push(`| ${label} | ${(tokens[k] ?? 0).toLocaleString('en-US')} | ${usd(tokenUsd[k] ?? 0)} |`);
  const estimated = sumBy(costed, (p) => p.cost.estimated);
  if (estimated) lines.push('', `${estimated} of ${sumBy(costed, (p) => p.cost.sessions)} sessions had no recorded cost; their cost is estimated.`);

  lines.push('', '## By project', '', '| Project | Interventions | Harness faults | Feature PRs merged | First-pass merge | Rework (G5 rounds/PR) | Fit scores | Cost |', '|---|---|---|---|---|---|---|---|');
  for (const p of projects) {
    const ps = summarize(p.rows);
    const st = p.prs ?? { merged: 'n/a', firstPassRate: null, avgRework: null };
    lines.push(`| ${p.name} | ${ps.total} | ${ps.faults} | ${st.merged} | ${pct(st.firstPassRate)} | ${dec(st.avgRework)} | ${p.fits.map((f) => `${f.feature}: ${f.score}`).join(', ') || 'n/a'} | ${hasCost(p) ? usd(p.cost.total) : 'n/a'} |`);
  }

  lines.push('', '## Interventions by type', '', ...(Object.keys(all.byType).length ? Object.entries(all.byType).map(([t, n]) => `- ${t}: ${n}`) : ['- none']));
  lines.push('', '## Notes', '', '<!-- Quan: total time, what two or three transcripts showed (wasted paths, right result the wrong way), one sentence on fit. -->', '');
  const carry = Object.fromEntries(['faultsPerFeature', 'interventionsPerFeature', 'firstPass', 'rework', 'fit', 'costPerFeature', 'startup'].map((k) => [k, m[k]]));
  lines.push(`<!-- metrics ${JSON.stringify(carry)} -->`, '');
  return lines.join('\n');
}

function readProject(dir) {
  const read = (p) => (fs.existsSync(path.join(dir, p)) ? fs.readFileSync(path.join(dir, p), 'utf8') : '');
  const featuresDir = path.join(dir, 'docs', 'features');
  const features = fs.existsSync(featuresDir)
    ? fs.readdirSync(featuresDir).filter((d) => /^\d{3}-/.test(d)).map((d) => ({ dir: d, spec: read(`docs/features/${d}/spec.md`) }))
    : [];
  return {
    name: path.basename(path.resolve(dir)),
    rows: parseInterventions(read('docs/interventions.md')),
    fits: parseFitScores(features),
    features: features.map((f) => f.dir),
    cost: costs(readSessions(transcriptDir(dir))),
  };
}

function mergedPrs(dir) {
  const json = execFileSync('gh', ['pr', 'list', '--state', 'merged', '--limit', '200', '--json', 'number,headRefName,reviews,comments'], {
    cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(json);
}

/** The newest other report in the folder that carries metrics, for "since last run". */
function latestReport(outFile) {
  const dir = path.dirname(outFile);
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.md') && path.join(dir, f) !== path.normalize(outFile)).sort().reverse();
  for (const f of files) {
    const m = previousMetrics(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (m) return { file: f, metrics: m };
  }
  return null;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const take = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : null; };
  const out = take('--out');
  const previousFile = take('--previous');
  const noGithub = args.includes('--no-github');
  const dirs = args.filter((a) => !a.startsWith('--'));
  if (!dirs.length) { console.error('usage: collect-logs.mjs <projectDir...> [--out file] [--previous report.md] [--no-github]'); process.exit(2); }
  const harnessRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
  let harnessVersion = 'unknown';
  try { harnessVersion = execFileSync('git', ['describe', '--tags', '--always', '--dirty'], { cwd: harnessRoot, encoding: 'utf8' }).trim(); } catch { /* keep unknown */ }
  const projects = dirs.map((d) => {
    const p = readProject(d);
    if (!noGithub) { try { p.prs = prStats(mergedPrs(d)); } catch { /* no GitHub: leave n/a */ } }
    return p;
  });
  const prev = previousFile ? { file: previousFile, metrics: previousMetrics(fs.readFileSync(previousFile, 'utf8')) } : out ? latestReport(out) : null;
  if (prev) console.error(`since last run: compared with ${prev.file}`);
  const md = report({ projects, harnessVersion, date: new Date().toISOString().slice(0, 10), previous: prev?.metrics ?? null });
  if (out) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, md); console.log(`wrote ${out}`); } else console.log(md);
}
