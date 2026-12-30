import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { wireframeStates } from '../scripts/check-spec.mjs';
import { parseSizes, projectSizes } from '../scripts/lib/screens.mjs';

test('design.md names the screen sizes; without the line both are meant', () => {
  assert.deepEqual(parseSizes('# Design\n\n> Screen sizes: desktop\n'), ['desktop']);
  assert.deepEqual(parseSizes('> Screen sizes: desktop, mobile\r\n'), ['mobile', 'desktop']);
  assert.deepEqual(parseSizes('# Design\n'), ['mobile', 'desktop']);
  assert.deepEqual(parseSizes(null), ['mobile', 'desktop']);
  assert.deepEqual(parseSizes(fs.readFileSync('templates/design.md', 'utf8')), ['mobile', 'desktop']);
});

test('an unknown or empty size is an error, not a silent default', () => {
  assert.throws(() => parseSizes('> Screen sizes: tablet'), /must name mobile, desktop/);
  assert.throws(() => parseSizes('> Screen sizes:\n\ndesktop'), /must name/);
});

test('the example wireframe declares its states the way check-spec reads them', () => {
  assert.deepEqual(wireframeStates(fs.readFileSync('skills/wireframe/example.html', 'utf8')), ['has-habits', 'empty']);
});

test('check-spec asks a desktop-only project for desktop pictures only', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'screens-'));
  try {
    const dir = path.join(root, 'docs/features/001-a');
    fs.mkdirSync(path.join(dir, 'wireframes'), { recursive: true });
    for (const f of ['today.html', 'today-desktop.png']) fs.writeFileSync(path.join(dir, 'wireframes', f), 'x');
    fs.writeFileSync(path.join(dir, 'spec.md'), `# Spec: A
> Status: draft
> Wireframes: done

## Problem
One.

## Decisions
- One.

## Done when
- [ ] T1: It opens → \`npm test\` (screens: today)

## Out of scope
- Phones

## UI
### Screen \`today\` — new
![d](wireframes/today-desktop.png) [s](wireframes/today.html)
1. Header
`);
    const check = () => spawnSync('node', ['scripts/check-spec.mjs', path.join(dir, 'spec.md')], { encoding: 'utf8' });
    assert.match(check().stderr, /does not link wireframes\/today-mobile\.png/, 'no design.md: both sizes');
    fs.writeFileSync(path.join(root, 'docs/design.md'), '> Screen sizes: desktop\n');
    assert.deepEqual(projectSizes(dir), ['desktop']);
    assert.equal(check().status, 0, check().stderr);
    fs.writeFileSync(path.join(dir, 'wireframes/today.html'), '<section class="state box" id="has-data"></section><section id="empty" class="state"></section>');
    assert.match(check().stderr, /1 problem.*\n.*does not link wireframes\/today-empty-desktop\.png/, 'each further state needs its own picture');
    fs.writeFileSync(path.join(root, 'docs/design.md'), '> Screen sizes: tablet\n');
    assert.match(check().stderr, /must name mobile, desktop/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
