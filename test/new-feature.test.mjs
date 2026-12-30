import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { slugify, nextNumber, createFeature } from '../scripts/new-feature.mjs';

test('slugify keeps five ascii words, strips Vietnamese marks', () => {
  assert.equal(slugify('Theo dõi thói quen hằng ngày của tôi nhé'), 'theo-doi-thoi-quen-hang');
  assert.equal(slugify('Add CSV export!'), 'add-csv-export');
  assert.equal(slugify('a CLI that counts words in a text file'), 'cli-counts-words-text-file');
  assert.equal(slugify('!!!'), 'feature');
});

test('nextNumber continues after the highest folder', () => {
  assert.equal(nextNumber([]), '001');
  assert.equal(nextNumber(['001-a', '007-b', 'notes.md']), '008');
});

test('createFeature writes spec.md from the template', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-nf-'));
  const r = createFeature(root, 'Habit tracker\nwith streaks for $& days', { playbook: 'refactoring', date: '2026-11-15', templateDir: path.resolve('templates') });
  assert.equal(r.dir, '001-habit-tracker-streaks-days');
  const text = fs.readFileSync(r.spec, 'utf8');
  assert.match(text, /^# Spec: Habit tracker$/m);
  assert.match(text, /^> Status: asking$/m);
  assert.match(text, /^> Playbook: refactoring$/m);
  assert.ok(text.includes('> Request: Habit tracker with streaks for $& days\n'), 'on one line, taken literally');
  assert.match(text, /^> Created: 2026-11-15$/m);
  assert.equal(createFeature(root, 'second', { templateDir: path.resolve('templates') }).dir, '002-second');
});

import { execFileSync } from 'node:child_process';

test('numbers continue across feature branches, and a branch is created', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-nfb-'));
  const g = (...a) => execFileSync('git', a, { cwd: root, stdio: 'ignore' });
  g('init', '-q', '-b', 'master'); g('config', 'user.email', 't@t'); g('config', 'user.name', 't');
  fs.writeFileSync(path.join(root, 'x'), '1'); g('add', '-A'); g('commit', '-q', '-m', 'i');
  g('branch', 'feature/004-old-idea');
  const r = createFeature(root, 'export to CSV', { templateDir: path.resolve('templates'), branch: true });
  assert.equal(r.dir, '005-export-csv');
  assert.equal(execFileSync('git', ['branch', '--show-current'], { cwd: root, encoding: 'utf8' }).trim(), 'feature/005-export-csv');
});

test('a worktree can start a feature while the main folder has master checked out, from the latest origin/master', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-nfw-'));
  const g = (cwd, ...a) => execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const [origin, main, other, tree] = ['origin', 'main', 'other', 'tree'].map((d) => path.join(tmp, d));
  const commit = (cwd, m) => g(cwd, '-c', 'user.email=t@t', '-c', 'user.name=t', 'commit', '-q', '--allow-empty', '-m', m);
  fs.mkdirSync(origin); g(origin, 'init', '-q', '--bare', '-b', 'master');
  g(tmp, 'clone', '-q', origin, 'main'); g(main, 'checkout', '-q', '-B', 'master'); commit(main, 'one'); g(main, 'push', '-q', 'origin', 'master');
  g(main, 'worktree', 'add', '-q', '--detach', tree);
  g(tmp, 'clone', '-q', origin, 'other'); commit(other, 'two'); g(other, 'push', '-q', 'origin', 'master');
  const r = createFeature(tree, 'export to CSV', { templateDir: path.resolve('templates'), branch: true });
  assert.equal(g(tree, 'branch', '--show-current'), r.branch);
  assert.equal(g(tree, 'log', '-1', '--format=%s'), 'two');
  assert.equal(g(main, 'branch', '--show-current'), 'master');
});
