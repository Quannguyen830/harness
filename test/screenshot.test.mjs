import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { toUrl, splitState, outputs, PLAYWRIGHT } from '../scripts/screenshot.mjs';

test('local files become file URLs; URLs pass through', () => {
  assert.equal(toUrl('http://localhost:3000/habits'), 'http://localhost:3000/habits');
  assert.ok(toUrl('wireframes/habit-list.html').startsWith('file://'));
  assert.ok(toUrl('wireframes/habit-list.html').endsWith('/wireframes/habit-list.html'));
  assert.equal(path.isAbsolute(new URL(toUrl('x.html')).pathname.replace(/^\/([A-Za-z]:)/, '$1')), true);
});

test('a wireframe state is a #hash on the file', () => {
  assert.ok(toUrl('w/today.html#empty').endsWith('/w/today.html#empty'));
  assert.deepEqual(splitState('w/today.html#empty'), ['w/today.html', 'empty']);
  assert.deepEqual(splitState('w/today.html'), ['w/today.html', null]);
});

test('one prefix gives one file per screen size; Playwright is pinned', () => {
  assert.deepEqual(outputs('w/habit-list', ['desktop']).map((o) => o.file), ['w/habit-list-desktop.png']);
  assert.deepEqual(outputs('w/habit-list', ['mobile', 'desktop']).map((o) => o.file), ['w/habit-list-mobile.png', 'w/habit-list-desktop.png']);
  assert.match(PLAYWRIGHT, /^playwright@\d+\.\d+\.\d+$/);
});
