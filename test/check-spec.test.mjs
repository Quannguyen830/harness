import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkSpec } from '../scripts/check-spec.mjs';

const good = `# Spec: Streaks
> Status: draft

## Problem
p
## Scope
s
## User stories
u
## Acceptance criteria
- A1 (US1): WHEN a habit is ticked, THE app SHALL extend the streak.
- A2 (US1): IF a day is missed, THEN THE app SHALL reset the streak.
## Test seams
- CLI: catches all; misses nothing
## Decisions
## Tasks
- [ ] T1: Streak model (covers: A1)
- [ ] T2: Reset rule and update docs/product.md (covers: A2) (after: T1)
`;

test('a consistent spec passes', () => {
  assert.deepEqual(checkSpec(good), []);
});

test('the untouched template fails on placeholders', () => {
  const problems = checkSpec(fs.readFileSync('templates/spec.md', 'utf8'));
  assert.ok(problems.some((p) => p.includes('placeholders')));
});

test('uncovered criterion, unknown cover, unknown dep are reported', () => {
  const bad = good
    .replace('(covers: A2) (after: T1)', '(covers: A9) (after: T7)');
  const problems = checkSpec(bad);
  assert.ok(problems.includes('A2 is covered by no task'));
  assert.ok(problems.includes('T2 covers unknown A9'));
  assert.ok(problems.includes('T2 depends on unknown T7'));
});

test('cycles and missing sections are reported', () => {
  const cyc = good.replace('- [ ] T1: Streak model (covers: A1)', '- [ ] T1: Streak model (covers: A1) (after: T2)').replace('## Test seams\n', '');
  const problems = checkSpec(cyc);
  assert.ok(problems.some((p) => p.startsWith('dependency cycle')));
  assert.ok(problems.includes('missing section "## Test seams"'));
});

test('product.md must be updated by some task', () => {
  assert.ok(checkSpec(good.replace(' and update docs/product.md', '')).some((p) => p.includes('product.md')));
});

// UI section and wireframes (gear wireframe)
const ui = (state, blocks) => good
  .replace('> Status: draft', `> Status: draft${state ? `\n> Wireframes: ${state}` : ''}`)
  .replace('## Decisions', `## UI\n${blocks}\n## Decisions`)
  .replace('(covers: A1)', '(covers: A1) (screens: habit-list)')
  .replace('(covers: A2) (after: T1)', '(covers: A2) (after: T1) (screens: settings)');
const drawnNew = '### Screen `habit-list` — new\n| ![m](wireframes/habit-list-mobile.png) | ![d](wireframes/habit-list-desktop.png) |\nSource: [h](wireframes/habit-list.html)\n1. Header\n';

test('a spec with a drawn new screen and a style screen passes', () => {
  assert.deepEqual(checkSpec(ui('done', `${drawnNew}### Screen \`settings\` — style\nTighter spacing.\n`)), []);
});

test('new or layout screens need "> Wireframes:", and style-only specs must not have it', () => {
  assert.ok(checkSpec(ui(null, '### Screen `habit-list` — new\nx\n### Screen `settings` — layout\ny\n')).some((p) => p.includes('need wireframes: add "> Wireframes: pending"')));
  assert.deepEqual(checkSpec(ui('pending', '### Screen `habit-list` — new\nx\n### Screen `settings` — style\ny\n')), []);
  assert.ok(checkSpec(ui('pending', '### Screen `habit-list` — style\nx\n### Screen `settings` — style\ny\n')).some((p) => p.includes('remove the line')));
});

test('done wireframes must be linked, exist, and have notes; layout screens need before images', () => {
  const problems = checkSpec(ui('done', '### Screen `habit-list` — new\nnothing yet\n### Screen `settings` — layout\n![](wireframes/settings-mobile.png)\n'), { dir: 'does-not-exist' });
  assert.ok(problems.includes('screen habit-list does not link wireframes/habit-list.html'));
  assert.ok(problems.includes('screen settings does not link wireframes/settings-before-desktop.png'));
  assert.ok(problems.includes('screen settings links wireframes/settings-mobile.png, which does not exist'));
  assert.ok(problems.includes('screen habit-list has no numbered notes (1. ...) for its wireframe badges'));
});

test('style tiles are not screens; when done each links its files and one is recommended or chosen', () => {
  const row = (x) => `| ${x.toUpperCase()} | ![m](wireframes/style-tile-${x}-mobile.png) | ![d](wireframes/style-tile-${x}-desktop.png) | [s](wireframes/style-tile-${x}.html) |\n`;
  const tiles = (pick, ...xs) => `### Style tiles\n${xs.map(row).join('')}${pick}\n`;
  const rest = `${drawnNew}### Screen \`settings\` — style\ny\n`;
  assert.deepEqual(checkSpec(ui('done', tiles('Recommended: b — calm', 'a', 'b', 'c') + rest)), []);
  assert.deepEqual(checkSpec(ui('done', tiles('Chosen: b', 'b') + rest)), []);
  assert.ok(checkSpec(ui('done', tiles('', 'a', 'b') + rest)).some((p) => p.includes('add "Recommended: <x>')));
  assert.ok(checkSpec(ui('done', tiles('Chosen: c', 'a', 'b') + rest)).includes('style tiles: "c" is recommended or chosen but has no tile'));
  assert.ok(checkSpec(ui('done', '### Style tiles\n![m](wireframes/style-tile-a-mobile.png)\nRecommended: a\n' + rest)).includes('style tiles do not link wireframes/style-tile-a.html'));
  assert.ok(checkSpec(ui(null, tiles('Recommended: a', 'a') + '### Screen `habit-list` — style\nx\n### Screen `settings` — style\ny\n')).some((p) => p.includes('style tiles need at least one new or layout screen')));
});

test('bad screen names, kinds and task links are reported', () => {
  const problems = checkSpec(ui('pending', '### Screen `Habit List` — new\nx\n### Screen `settings` — modal\ny\n'));
  assert.ok(problems.some((p) => p.includes('must read: Screen `<kebab-name>`')));
  assert.ok(problems.includes('screen settings has kind "modal"; use new, layout or style'));
  assert.ok(problems.includes('T1 names unknown screen habit-list'));
  assert.ok(checkSpec(good.replace('(covers: A1)', '(covers: A1) (screens: x)')).some((p) => p.includes('no "## UI" section')));
  assert.ok(checkSpec(ui('done', `${drawnNew}### Screen \`settings\` — style\ny\n`).replace(' (screens: settings)', '')).includes('screen settings is built by no task (add "(screens: settings)" to a task)'));
});
