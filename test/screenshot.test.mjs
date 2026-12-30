import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { toUrl, outputs, PLAYWRIGHT } from '../scripts/screenshot.mjs';

test('local files become file URLs; URLs pass through', () => {
  assert.equal(toUrl('http://localhost:3000/habits'), 'http://localhost:3000/habits');
  assert.ok(toUrl('wireframes/habit-list.html').startsWith('file://'));
  assert.ok(toUrl('wireframes/habit-list.html').endsWith('/wireframes/habit-list.html'));
  assert.equal(path.isAbsolute(new URL(toUrl('x.html')).pathname.replace(/^\/([A-Za-z]:)/, '$1')), true);
});

test('one prefix gives one file per screen size; Playwright is pinned', () => {
  assert.deepEqual(outputs('w/habit-list', ['desktop']).map((o) => o.file), ['w/habit-list-desktop.png']);
  assert.deepEqual(outputs('w/habit-list', ['mobile', 'desktop']).map((o) => o.file), ['w/habit-list-mobile.png', 'w/habit-list-desktop.png']);
  assert.match(PLAYWRIGHT, /^playwright@\d+\.\d+\.\d+$/);
});
