// End-to-end walk through the deterministic layer of workflow v2 on a real git repo:
// the spec in one PR, then one PR per line, two features open at once, verify hook on task commits.
// GitHub is simulated by injecting PRs; the LLM steps are performed by the test itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { initProject } from '../scripts/init-project.mjs';
import { createFeature } from '../scripts/new-feature.mjs';
import { checkSpec } from '../scripts/check-spec.mjs';
import { collectFacts, decide } from '../scripts/lib/state.mjs';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const write = (root, rel, text) => { fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true }); fs.writeFileSync(path.join(root, rel), text); };
const read = (root, rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const commitAll = (root, msg) => { git(root, 'add', '-A'); git(root, 'commit', '-q', '-m', msg); };
const templateDir = path.resolve('templates');
const hook = path.resolve('hooks/verify.mjs');
const fireHook = (cwd) => {
  const r = spawnSync(process.execPath, [hook], { input: JSON.stringify({ cwd }), encoding: 'utf8' });
  return r.stdout ? JSON.parse(r.stdout) : null;
};

const SPEC = `# Spec: Word count CLI

> Status: draft
> Playbook: feature
> Request: word count CLI
> Created: 2026-11-18

## Problem
Quan can't count the words of a text file from the terminal.

## Decisions
- Words are split on any whitespace, because that needs no language rules. Not a tokenizer: too heavy.

## Done when
- [ ] T1: The CLI prints the number of words in a file → \`node --test\`
- [ ] T2: A missing file exits 1 with an error → \`node --test\`

## Out of scope
- Directories, stdin
`;

test('workflow v2 on a real repo: feature branch, draft PR, two features, merge', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-e2e-'));
  git(root, 'init', '-q', '-b', 'master');
  git(root, 'config', 'user.email', 'e2e@test');
  git(root, 'config', 'user.name', 'e2e');
  write(root, 'package.json', JSON.stringify({ type: 'module', scripts: { test: 'node --test' } }));

  const prs = new Map(); // headRefName → simulated PR
  const state = (idea = null) => decide(collectFacts(root, { idea, github: () => [...prs.values()], fetch: false }));

  // init
  assert.equal(state().step, 'init');
  initProject(root, {});
  assert.equal(JSON.parse(read(root, 'harness.json')).verify, 'npm test');
  commitAll(root, 'chore: init harness project');
  assert.equal(state().step, 'idle');

  // Full lane: a new idea creates feature/001-... from master
  assert.equal(state('word count CLI').step, 'route');
  const f1 = createFeature(root, 'Word count CLI', { templateDir, branch: true });
  assert.equal(f1.branch, 'feature/001-word-count-cli');
  assert.equal(git(root, 'branch', '--show-current'), f1.branch);
  assert.deepEqual([state().step, state().feature], ['ask', '001-word-count-cli']);
  const specPath = `docs/features/${f1.dir}/spec.md`;
  assert.match(read(root, specPath), /^> Status: asking$/m);
  commitAll(root, 'docs(001): start spec');

  // settled: until the draft PR exists the step is "spec"
  write(root, specPath, SPEC);
  assert.deepEqual(checkSpec(SPEC), []);
  commitAll(root, 'docs(001): spec');
  assert.deepEqual([state().step, state().playbook, state().request], ['spec', 'feature', 'word count CLI']);
  assert.match(state().reason, /no draft PR/);
  prs.set(f1.branch, { number: 1, url: 'u/1', headRefName: f1.branch, state: 'OPEN', isDraft: true, unansweredAt: null });
  assert.equal(state().step, 'gate-a');

  // a second idea while feature 1 waits at Gate A: allowed, numbered 002, branched from master
  assert.equal(state('export to CSV').step, 'route');
  const f2 = createFeature(root, 'export to CSV', { templateDir, branch: true });
  assert.equal(f2.dir, '002-export-csv');
  assert.ok(!fs.existsSync(path.join(root, specPath)), 'feature 2 starts from master, without feature 1 docs');
  commitAll(root, 'docs(002): start spec');
  let s = state();
  assert.equal(s.kind, 'needs-quan');
  assert.deepEqual(s.waiting.map((w) => w.feature).sort(), ['001-word-count-cli', '002-export-csv'].filter((f) => f !== s.feature));

  // Gate A via a PR comment: unanswered → feedback outranks everything
  prs.get(f1.branch).unansweredAt = '2026-11-18T10:00:00Z';
  assert.deepEqual([state().step, state().feature], ['feedback', '001-word-count-cli']);
  git(root, 'checkout', '-q', f1.branch);
  write(root, specPath, read(root, specPath).replace('> Status: draft', '> Status: approved'));
  commitAll(root, 'docs(001): approve spec');
  prs.get(f1.branch).unansweredAt = null; // the [harness] reply was posted

  // approved: its PR is merged first, then lines are built from master
  assert.deepEqual([state().step, state().kind], ['spec', 'work']);
  const squash = (branch, number, title) => {
    git(root, 'checkout', '-q', 'master');
    git(root, 'merge', '-q', '--squash', branch);
    git(root, 'commit', '-q', '-m', `${title} (#${number})`);
    prs.get(branch).state = 'MERGED';
  };
  squash(f1.branch, 1, 'feat(001): spec');
  assert.equal(state().feature, '001-word-count-cli', 'its old branch, still here, does not confuse the state');

  // build: work beats needs-Quan; T1 and T2 each on a branch and a PR of their own
  s = state();
  assert.deepEqual([s.step, s.feature, s.kind, s.line, s.start], ['build', '001-word-count-cli', 'work', 'T1', 'build/001-word-count-cli/t1']);
  git(root, 'checkout', '-q', '-b', s.start);
  assert.ok(s.waiting.some((w) => w.feature === '002-export-csv' && w.step === 'ask'));
  write(root, 'count.js', 'export const count = (t) => t.split(/\\s+/).filter(Boolean).length;\n');
  write(root, 'count.test.js', "import { test } from 'node:test';\nimport assert from 'node:assert';\nimport { count } from './count.js';\ntest('A1', () => assert.equal(count('a b  c'), 2));\n");
  const blocked = fireHook(root);
  assert.equal(blocked?.decision, 'block', 'verify hook blocks a failing test');
  write(root, 'count.test.js', read(root, 'count.test.js').replace('), 2)', '), 3)'));
  assert.equal(fireHook(root), null, 'green tests let the agent stop');
  write(root, specPath, read(root, specPath).replace('- [ ] T1:', '- [x] T1:'));
  commitAll(root, 'feat(001/T1): count words in a file');
  assert.deepEqual([state().step, state().branch], ['build', 'build/001-word-count-cli/t1']);
  const open = (number, branch) => prs.set(branch, { number, url: `u/${number}`, headRefName: branch, state: 'OPEN', isDraft: false, unansweredAt: null });
  open(2, 'build/001-word-count-cli/t1');
  assert.deepEqual([state().step, state().kind], ['merge', 'work']);
  prs.get('build/001-word-count-cli/t1').needsQuan = true;
  s = state();
  assert.deepEqual([s.step, s.feature], ['ask', '002-export-csv'], 'T2 waits for the merge of T1');
  assert.ok(s.waiting.some((w) => w.step === 'gate-b' && w.pr === 'u/2'));
  squash('build/001-word-count-cli/t1', 2, 'feat(001/T1): count words in a file');
  s = state();
  assert.deepEqual([s.line, s.start], ['T2', 'build/001-word-count-cli/t2']);
  git(root, 'checkout', '-q', '-b', s.start);
  write(root, 'docs/product.md', '# Product\n\nA CLI that counts words in a file.\n');
  write(root, specPath, read(root, specPath).replace('- [ ] T2:', '- [x] T2:'));
  commitAll(root, 'feat(001/T2): error on missing file');

  const t2 = 'build/001-word-count-cli/t2';
  open(3, t2);

  // a comment on the ready PR → feedback → merged
  prs.get(t2).unansweredAt = '2026-11-18T12:00:00Z';
  assert.deepEqual([state().step, state().branch], ['feedback', t2]);
  prs.get(t2).unansweredAt = null;
  squash(t2, 3, 'feat(001/T2): error on missing file');

  // feature 1 is gone from the open list; standing on its branch triggers a cleanup hint
  git(root, 'checkout', '-q', t2);
  s = state();
  assert.deepEqual([s.step, s.feature], ['ask', '002-export-csv']);
  assert.match(s.cleanup, /already merged/);
  assert.equal(s.waiting, undefined);
  assert.ok(read(root, 'docs/product.md').includes('counts words'));
});

test('auto lane on a real repo: an auto/ branch is found with its playbook and request, then left alone once its PR is merged', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-e2e-auto-'));
  git(root, 'init', '-q', '-b', 'master');
  git(root, 'config', 'user.email', 'e2e@test');
  git(root, 'config', 'user.name', 'e2e');
  write(root, 'harness.json', '{}');
  commitAll(root, 'init');
  const prs = [];
  const state = () => decide(collectFacts(root, { github: () => prs, fetch: false }));

  git(root, 'checkout', '-q', '-b', 'auto/bug-fix/label');
  git(root, 'commit', '-q', '--allow-empty', '-m', 'chore: start label', '-m', 'Request: the label is cut off, fix it');
  git(root, 'commit', '-q', '--allow-empty', '-m', 'fix: label');
  git(root, 'checkout', '-q', 'master');
  const { step, branch, playbook, request } = state();
  assert.deepEqual([step, branch, playbook, request], ['auto', 'auto/bug-fix/label', 'bug-fix', 'the label is cut off, fix it']);
  assert.equal(state().recentCommit, '0 min ago', 'another session may still be on it');
  git(root, 'branch', 'auto/bug-fix/empty');
  assert.equal(decide(collectFacts(root, { idea: 'x', github: () => prs, fetch: false })).busy.length, 1, 'the commits of master are not work on a branch');
  git(root, 'branch', '-D', 'auto/bug-fix/empty');
  git(root, 'checkout', '-q', 'auto/bug-fix/label');
  prs.push({ number: 1, url: 'https://x/pull/1', headRefName: 'auto/bug-fix/label', state: 'OPEN', isDraft: false, conflicting: false, unansweredAt: null });
  assert.deepEqual([state().step, state().kind], ['merge', 'work']);
  prs[0].needsQuan = true;
  assert.deepEqual([state().step, state().kind], ['gate-b', 'needs-quan']);
  prs[0].state = 'MERGED';
  assert.equal(state().step, 'idle');
  assert.match(state().cleanup, /auto\/bug-fix\/label/);
});

test('a ticket on a real repo: picked, taken by its branch, not picked again when its PR is closed unmerged', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'harness-e2e-ticket-'));
  git(root, 'init', '-q', '-b', 'master');
  git(root, 'config', 'user.email', 'e2e@test');
  git(root, 'config', 'user.name', 'e2e');
  write(root, 'harness.json', '{}');
  commitAll(root, 'init');
  const prs = [];
  const issues = [{ number: 12, title: 'label is cut', url: 'https://x/issues/12', labels: ['bug-fix', 'ready-for-agent'] }];
  const state = () => decide(collectFacts(root, { github: () => prs, issues: () => issues, fetch: false }));

  assert.deepEqual([state().step, state().issue], ['ticket', 12]);
  issues[0].body = 'Depends on #11';
  prs.push({ number: 11, url: 'u', headRefName: 'fix-typo', state: 'OPEN', isDraft: false, unansweredAt: null });
  assert.deepEqual([state().step, state().waiting.map((w) => w.issue)], ['idle', [12]], 'a PR on any branch holds the ticket, and is not taken for a feature');
  prs.pop();
  git(root, 'checkout', '-q', '-b', 'auto/bug-fix/issue-12-label');
  git(root, 'commit', '-q', '--allow-empty', '-m', 'chore: start issue-12-label', '-m', 'Request: #12 label is cut');
  const resumed = state();
  assert.deepEqual([resumed.step, resumed.branch, resumed.playbook, resumed.request], ['auto', 'auto/bug-fix/issue-12-label', 'bug-fix', '#12 label is cut']);
  prs.push({ number: 13, url: 'https://x/pull/13', headRefName: 'auto/bug-fix/issue-12-label', state: 'OPEN', isDraft: false, conflicting: false, unansweredAt: null });
  assert.equal(state().step, 'merge');
  prs[0].state = 'CLOSED';
  assert.deepEqual([state().step, state().waiting[0].issue], ['idle', 12]);
  prs[0].state = 'MERGED';
  issues.pop();
  assert.deepEqual([state().step, state().waiting], ['idle', undefined]);
});
