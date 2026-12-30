#!/usr/bin/env node
// Checks a feature spec is internally consistent before Gate A.
// Usage: node check-spec.mjs <path/to/spec.md>   — exits 1 with a list of problems.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSizes, projectSizes } from './lib/screens.mjs';
import { parseStatus, parseTasks, WIREFRAMES_RE } from './lib/state.mjs';

const SECTIONS = ['Problem', 'Decisions', 'Done when', 'Out of scope'];
const OPTIONAL = ['Data', 'UI'];
const MAX_WORDS = 250; // half a page, without the header, comments and optional sections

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

// Style tiles (wireframe gear, D27): each linked tile has its HTML and one picture per screen size, and one tile is recommended or chosen.
function checkTiles(body, dir, sizes) {
  const problems = [];
  const letters = [...new Set([...body.matchAll(/wireframes\/style-tile-([a-z])[.-]/g)].map((m) => m[1]))];
  if (!letters.length) problems.push('style tiles: link at least one wireframes/style-tile-<x>.html');
  for (const x of letters) for (const f of [`style-tile-${x}.html`, ...sizes.map((size) => `style-tile-${x}-${size}.png`)]) {
    if (!body.includes(`wireframes/${f}`)) problems.push(`style tiles do not link wireframes/${f}`);
    else if (dir && !fs.existsSync(path.join(dir, 'wireframes', f))) problems.push(`style tiles link wireframes/${f}, which does not exist`);
  }
  const pick = body.match(/^(Recommended|Chosen):\s*([a-z])\b/im)?.[2]?.toLowerCase();
  if (!pick) problems.push('style tiles: add "Recommended: <x> — <why>" (or "Chosen: <x>" once Quan picks)');
  else if (letters.length && !letters.includes(pick)) problems.push(`style tiles: "${pick}" is recommended or chosen but has no tile`);
  return problems;
}

/** The states a wireframe draws, in order: the ids of its elements with class "state". The first one has no name in its picture's file. */
export function wireframeStates(html) {
  return [...html.matchAll(/<\w+\b[^>]*\bclass="([^"]*)"[^>]*>/g)]
    .filter((m) => m[1].split(/\s+/).includes('state'))
    .map((m) => m[0].match(/\bid="([^"]+)"/)?.[1]).filter(Boolean);
}

// The UI section (wireframe gear, spec §4.3): screen names and kinds, task links, wireframe files.
function checkUi(text, tasks, dir, sizes) {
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

  if (tasks.length > 1 && screens.some((s) => s.kind === 'new') && !tasks[0].tryout) problems.push(`${tasks[0].id} must be a small part Quan can use, marked "(try)": the feature has a new screen, and he tries it before the rest is built`);

  const drawn = screens.filter((s) => s.name && NEEDS_WIREFRAME.includes(s.kind));
  const state = text.match(WIREFRAMES_RE)?.[1]?.toLowerCase() ?? null;
  if (drawn.length && !state) problems.push(`screens ${drawn.map((s) => s.name).join(', ')} need wireframes: add "> Wireframes: pending" to the header`);
  if (!drawn.length && state) problems.push('"> Wireframes:" is set but no screen is new or layout; remove the line');
  if (state && !['pending', 'done'].includes(state)) problems.push(`"> Wireframes: ${state}" must be pending or done`);
  if (tile && !drawn.length) problems.push('style tiles need at least one new or layout screen (the wireframe gear draws them)');
  if (state === 'done') {
    if (tile) problems.push(...checkTiles(tile.body, dir, sizes));
    for (const s of drawn) {
      const files = [`${s.name}.html`, ...sizes.map((size) => `${s.name}-${size}.png`)];
      const html = dir && path.join(dir, 'wireframes', `${s.name}.html`);
      const states = html && fs.existsSync(html) ? wireframeStates(fs.readFileSync(html, 'utf8')) : [];
      for (const state of states.slice(1)) files.push(...sizes.map((size) => `${s.name}-${state}-${size}.png`));
      if (s.kind === 'layout') files.push(...sizes.map((size) => `${s.name}-before-${size}.png`));
      for (const f of files) {
        if (!s.body.includes(`wireframes/${f}`)) problems.push(`screen ${s.name} does not link wireframes/${f}`);
        else if (dir && !fs.existsSync(path.join(dir, 'wireframes', f))) problems.push(`screen ${s.name} links wireframes/${f}, which does not exist`);
      }
      if (!/^1\.\s+\S/m.test(s.body)) problems.push(`screen ${s.name} has no numbered notes (1. ...) for its wireframe badges`);
    }
  }
  return problems;
}

export function checkSpec(text, { dir, sizes = parseSizes(null) } = {}) {
  const problems = [];
  const visible = text.replace(/<!--[\s\S]*?-->/g, '');
  const sections = new Map(visible.split(/^## /m).slice(1).map((s) => { const i = s.indexOf('\n'); return [s.slice(0, i).trim(), s.slice(i + 1).trim()]; }));
  for (const s of SECTIONS) {
    if (!sections.has(s)) problems.push(`missing section "## ${s}"`);
    else if (!sections.get(s)) problems.push(`section "## ${s}" is empty`);
  }
  for (const s of sections.keys()) if (![...SECTIONS, ...OPTIONAL].includes(s)) problems.push(`section "## ${s}" does not belong in the spec; it has only ${SECTIONS.join(', ')} and, when they apply, ${OPTIONAL.join(' and ')}`);
  if (sections.has('Data') && !/^\|.*\|\s*\n\|[\s:|-]+\|\s*\n\|/m.test(sections.get('Data'))) problems.push('"## Data" has no table of fields; list them, or delete the section if nothing stored changes');
  const words = SECTIONS.flatMap((s) => sections.get(s)?.split(/\s+/).filter(Boolean) ?? []).length;
  if (words > MAX_WORDS) problems.push(`${words} words; half a page is at most ${MAX_WORDS}`);
  if (/\n/.test(sections.get('Problem') ?? '')) problems.push('"## Problem" must be one sentence on one line');
  if (!parseStatus(text)) problems.push('missing "> Status:" line');
  if (parseStatus(text) === 'asking') problems.push('"> Status: asking": set it to draft once Quan has settled the choices');
  if (/<(title|problem|choice|reason|result|screen|test or command|thing|field)>/.test(visible)) problems.push('template placeholders left in (e.g. <result>)');

  const tasks = parseTasks(sections.get('Done when') ?? '');
  if (!tasks.length) problems.push('no "Done when" lines (like "- [ ] T1: <result> → `<test or command>`")');
  const ids = new Set(tasks.map((t) => t.id));
  if (ids.size !== tasks.length) problems.push('duplicate task ids');
  if (tasks.slice(1).some((t) => t.tryout)) problems.push('only the first "Done when" line can be marked "(try)"');
  for (const t of tasks) {
    if (!/→\s*\S/.test(t.title)) problems.push(`${t.id} names no check (add "→ <test or command>")`);
  }

  problems.push(...checkUi(text, tasks, dir, sizes));
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) { console.error('usage: check-spec.mjs <spec.md>'); process.exit(2); }
  const dir = path.dirname(file);
  let sizes;
  try { sizes = projectSizes(dir); } catch (e) { console.error(`check-spec: ${e.message}`); process.exit(1); }
  const problems = checkSpec(fs.readFileSync(file, 'utf8'), { dir, sizes });
  if (problems.length) {
    console.error(`check-spec: ${problems.length} problem(s) in ${file}`);
    for (const p of problems) console.error(`  ✗ ${p}`);
    process.exit(1);
  }
  console.log(`check-spec: ok (${file})`);
}
