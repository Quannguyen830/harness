import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkSpec } from '../scripts/check-spec.mjs';

const good = `# Spec: Streaks
> Status: draft

## Problem
A habit tracker without streaks gives no reason to come back tomorrow.

## Decisions
- A missed day resets the streak, because that is what a streak means. Not a pause: it hides missed days.

## Done when
- [ ] T1: Ticking a habit extends its streak → \`npm test\`
- [ ] T2: A missed day resets it → \`npm test\`

## Out of scope
- Reminders
`;

test('a consistent half-page spec passes', () => {
  assert.deepEqual(checkSpec(good), []);
  assert.deepEqual(checkSpec(good.replaceAll('\n', '\r\n')), [], 'also with Windows line endings');
});

test('the untouched template fails on placeholders only, so its sections are the right ones', () => {
  const problems = checkSpec(fs.readFileSync('templates/spec.md', 'utf8'));
  assert.ok(problems.some((p) => p.includes('placeholders')));
  assert.deepEqual(problems.filter((p) => /section|words|no "Done when"/.test(p)), []);
});

test('missing, empty and extra sections are reported', () => {
  assert.ok(checkSpec(good.replace('## Decisions', '## Choices')).includes('missing section "## Decisions"'));
  assert.ok(checkSpec(good.replace('- Reminders', '')).includes('section "## Out of scope" is empty'));
  assert.ok(checkSpec(`${good}\n## User stories\nx\n`).some((p) => p.startsWith('section "## User stories" does not belong')));
});

test('more than half a page is reported; the UI section and comments do not count', () => {
  const long = 'word '.repeat(260);
  assert.ok(checkSpec(good.replace('- Reminders', `- ${long}`)).some((p) => /words; half a page/.test(p)));
  assert.deepEqual(checkSpec(good.replace('- Reminders', `- Reminders\n<!-- ${long} -->`)), []);
  assert.ok(!checkSpec(`${good}\n## UI\n${long}\n`).some((p) => /words; half a page/.test(p)));
});

test('stored data has its own section with a table of fields, outside the half page', () => {
  const data = (body) => checkSpec(`${good}\n## Data\n${body}\n`);
  const table = '### habit\n| Field | What it holds | Example |\n|---|---|---|\n| `name` | What Quan calls it | Read |';
  assert.deepEqual(data(table), []);
  assert.deepEqual(data(`${table}\n${'word '.repeat(260)}`), []);
  assert.deepEqual(checkSpec(`${good}\n## Data\n${table}\n`.replaceAll('\n', '\r\n')), []);
  assert.ok(data('A habit has a name.').some((p) => p.startsWith('"## Data" has no table of fields')));
  assert.ok(data(table.replace('`name`', '`<field>`')).some((p) => p.includes('placeholders')));
});

test('the problem is one line, and every "Done when" line names its check', () => {
  assert.ok(checkSpec(good.replace('tomorrow.', 'tomorrow.\nAnd more.')).some((p) => p.includes('one sentence')));
  assert.ok(checkSpec(good.replace('resets it → `npm test`', 'resets it')).some((p) => p.startsWith('T2 names no check')));
});

test('a spec whose choices are still open is not ready for Gate A', () => {
  assert.ok(checkSpec(good.replace('Status: draft', 'Status: asking')).some((p) => p.includes('Status: asking')));
});

// UI section and wireframes (gear wireframe)
const ui = (state, blocks) => good
  .replace('> Status: draft', `> Status: draft${state ? `\n> Wireframes: ${state}` : ''}`)
  .replace('## Out of scope', `## UI\n${blocks}\n## Out of scope`)
  .replace('streak → `npm test`', 'streak → `npm test` (try) (screens: habit-list)')
  .replace('resets it → `npm test`', 'resets it → `npm test` (screens: settings)');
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
  assert.ok(checkSpec(good.replace('resets it → `npm test`', 'resets it → `npm test` (screens: x)')).some((p) => p.includes('no "## UI" section')));
  assert.ok(checkSpec(ui('done', `${drawnNew}### Screen \`settings\` — style\ny\n`).replace(' (screens: settings)', '')).includes('screen settings is built by no task (add "(screens: settings)" to a task)'));
});

test('a feature with a new screen starts with a part Quan can try', () => {
  const screens = '### Screen `habit-list` — new\nx\n### Screen `settings` — style\ny\n';
  const problem = (text) => checkSpec(text).filter((p) => p.includes('(try)'));
  assert.deepEqual(problem(ui('pending', screens)), []);
  assert.match(problem(ui('pending', screens).replace(' (try)', ''))[0], /^T1 must be a small part Quan can use/);
  assert.deepEqual(problem(ui('pending', screens.replace('— new', '— layout')).replace(' (try)', '')), [], 'a changed screen does not need it');
  assert.deepEqual(problem(good), [], 'neither does a feature without screens');
  assert.match(problem(good.replace('resets it →', 'resets it (try) →'))[0], /only the first/);
});
