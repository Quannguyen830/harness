#!/usr/bin/env node
// Checks a feature spec is internally consistent before Gate A.
// Usage: node check-spec.mjs <path/to/spec.md>   — exits 1 with a list of problems.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseStatus, parseTasks, WIREFRAMES_RE } from './lib/state.mjs';

const REQUIRED_SECTIONS = ['Problem', 'Scope', 'User stories', 'Acceptance criteria', 'Test seams', 'Decisions', 'Tasks'];

export const SCREEN_KINDS = ['new', 'layout', 'style'];
const NEEDS_WIREFRAME = ['new', 'layout'];

/** Screens declared in the spec's "## UI" section: [{ name, kind, body }]. */
export function parseScreens(text) {
  const ui = text.split(/^## UI\s*$/m)[1]?.split(/^## /m)[0];
  if (ui === undefined) return null;
  return ui.split(/^### /m).slice(1).map((block) => {
    const m = block.match(/^Screen\s+`([^`]+)`\s*[—-]+\s*(\w+)/);
    return { name: m?.[1] ?? null, kind: m?.[2]?.toLowerCase() ?? null, heading: block.split(/\r?\n/)[0], body: block, tile: /^Style tiles?\b/i.test(block) };
  });
}

// Style tiles (G2.5, D27): each linked tile has its three files, and one tile is recommended or chosen.
function checkTiles(body, dir) {
  const problems = [];
  const letters = [...new Set([...body.matchAll(/wireframes\/style-tile-([a-z])[.-]/g)].map((m) => m[1]))];
  if (!letters.length) problems.push('style tiles: link at least one wireframes/style-tile-<x>.html');
  for (const x of letters) for (const f of [`style-tile-${x}.html`, `style-tile-${x}-mobile.png`, `style-tile-${x}-desktop.png`]) {
    if (!body.includes(`wireframes/${f}`)) problems.push(`style tiles do not link wireframes/${f}`);
    else if (dir && !fs.existsSync(path.join(dir, 'wireframes', f))) problems.push(`style tiles link wireframes/${f}, which does not exist`);
  }
  const pick = body.match(/^(Recommended|Chosen):\s*([a-z])\b/im)?.[2]?.toLowerCase();
  if (!pick) problems.push('style tiles: add "Recommended: <x> — <why>" (or "Chosen: <x>" once Quan picks)');
  else if (letters.length && !letters.includes(pick)) problems.push(`style tiles: "${pick}" is recommended or chosen but has no tile`);
  return problems;
}

// The UI section (wireframe gear, spec §4.3): screen names and kinds, task links, wireframe files.
function checkUi(text, tasks, dir) {
  const problems = [];
  const blocks = parseScreens(text);
  const tile = blocks?.find((b) => b.tile);
  const screens = blocks?.filter((b) => !b.tile) ?? null;
  const linked = tasks.filter((t) => t.screens.length);
  if (!screens) {
    if (linked.length) problems.push(`tasks name screens (${linked.map((t) => t.id).join(', ')}) but there is no "## UI" section`);
    return problems;
  }
  if (!screens.length) problems.push('"## UI" section declares no screen (### Screen `<name>` — new|layout|style); delete the section if nothing visible changes');
  const names = new Set();
  for (const s of screens) {
    if (!s.name || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.name)) { problems.push(`UI heading "### ${s.heading}" must read: Screen \`<kebab-name>\` — new|layout|style`); continue; }
    if (!SCREEN_KINDS.includes(s.kind)) problems.push(`screen ${s.name} has kind "${s.kind}"; use new, layout or style`);
    if (names.has(s.name)) problems.push(`screen ${s.name} is declared twice`);
    names.add(s.name);
  }
  for (const t of linked) for (const s of t.screens) if (!names.has(s)) problems.push(`${t.id} names unknown screen ${s}`);
  for (const n of names) if (!linked.some((t) => t.screens.includes(n))) problems.push(`screen ${n} is built by no task (add "(screens: ${n})" to a task)`);

  const drawn = screens.filter((s) => s.name && NEEDS_WIREFRAME.includes(s.kind));
  const state = text.match(WIREFRAMES_RE)?.[1]?.toLowerCase() ?? null;
  if (drawn.length && !state) problems.push(`screens ${drawn.map((s) => s.name).join(', ')} need wireframes: add "> Wireframes: pending" to the header`);
  if (!drawn.length && state) problems.push('"> Wireframes:" is set but no screen is new or layout; remove the line');
  if (state && !['pending', 'done'].includes(state)) problems.push(`"> Wireframes: ${state}" must be pending or done`);
  if (tile && !drawn.length) problems.push('style tiles need at least one new or layout screen (G2.5 draws them)');
  if (state === 'done') {
    if (tile) problems.push(...checkTiles(tile.body, dir));
    for (const s of drawn) {
      const files = [`${s.name}.html`, `${s.name}-mobile.png`, `${s.name}-desktop.png`];
      if (s.kind === 'layout') files.push(`${s.name}-before-mobile.png`, `${s.name}-before-desktop.png`);
      for (const f of files) {
        if (!s.body.includes(`wireframes/${f}`)) problems.push(`screen ${s.name} does not link wireframes/${f}`);
        else if (dir && !fs.existsSync(path.join(dir, 'wireframes', f))) problems.push(`screen ${s.name} links wireframes/${f}, which does not exist`);
      }
      if (!/^1\.\s+\S/m.test(s.body)) problems.push(`screen ${s.name} has no numbered notes (1. ...) for its wireframe badges`);
    }
  }
  return problems;
}

export function checkSpec(text, { dir } = {}) {
  const problems = [];
  for (const s of REQUIRED_SECTIONS) {
    if (!new RegExp(`^## ${s}\\s*$`, 'm').test(text)) problems.push(`missing section "## ${s}"`);
  }
  if (!parseStatus(text)) problems.push('missing "> Status:" line');
  if (/<(title|trigger|system|response|seam|screen)>/.test(text)) problems.push('template placeholders left in (e.g. <title>)');

  const criteria = [...text.matchAll(/^- (A\d+)\b/gm)].map((m) => m[1]);
  if (!criteria.length) problems.push('no acceptance criteria (lines starting "- A1")');
  const dupA = criteria.filter((a, i) => criteria.indexOf(a) !== i);
  if (dupA.length) problems.push(`duplicate acceptance ids: ${[...new Set(dupA)].join(', ')}`);

  const tasks = parseTasks(text);
  if (!tasks.length) problems.push('no tasks (lines like "- [ ] T1: ...")');
  const ids = new Set(tasks.map((t) => t.id));
  if (ids.size !== tasks.length) problems.push('duplicate task ids');

  const covered = new Set();
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^- \[[ xX]\] (T\d+):.*\(covers:\s*([^)]*)\)/);
    if (!m) continue;
    const cov = m[2].split(/[,\s]+/).filter(Boolean);
    for (const a of cov) {
      if (!criteria.includes(a)) problems.push(`${m[1]} covers unknown ${a}`);
      covered.add(a);
    }
  }
  for (const t of tasks) {
    if (!text.match(new RegExp(`^- \\[[ xX]\\] ${t.id}:.*\\(covers:`, 'm'))) problems.push(`${t.id} covers no acceptance item`);
    for (const d of t.after) if (!ids.has(d)) problems.push(`${t.id} depends on unknown ${d}`);
  }
  for (const a of criteria) if (!covered.has(a)) problems.push(`${a} is covered by no task`);

  // dependency cycles
  const deps = Object.fromEntries(tasks.map((t) => [t.id, t.after]));
  const state = {};
  const visit = (id, trail) => {
    if (state[id] === 'done') return;
    if (state[id] === 'active') { problems.push(`dependency cycle: ${[...trail, id].join(' → ')}`); return; }
    state[id] = 'active';
    for (const d of deps[id] ?? []) if (deps[d]) visit(d, [...trail, id]);
    state[id] = 'done';
  };
  for (const t of tasks) visit(t.id, []);

  problems.push(...checkUi(text, tasks, dir));

  if (tasks.length && !/product\.md/i.test(text.split(/^## Tasks\s*$/m)[1] ?? '')) {
    problems.push('no task mentions docs/product.md (the last task should update it)');
  }
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) { console.error('usage: check-spec.mjs <spec.md>'); process.exit(2); }
  const problems = checkSpec(fs.readFileSync(file, 'utf8'), { dir: path.dirname(file) });
  if (problems.length) {
    console.error(`check-spec: ${problems.length} problem(s) in ${file}`);
    for (const p of problems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  console.log(`check-spec: ok (${file})`);
}
