import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { FIRST, WAIT_PARTS, levelFor, mergeDecision, mergePr, parseArgs, parseKinds, withReviewLine } from '../scripts/merge-pr.mjs';

test('the higher level of builder and verifier wins', () => {
  assert.equal(levelFor([], []).line, 'Review: none');
  assert.equal(levelFor(['visible'], []).line, 'Review: later (visible)');
  assert.equal(levelFor(['visible'], ['data']).line, 'Review: first (data, visible)');
  assert.deepEqual(parseKinds('none'), []);
  assert.deepEqual(parseKinds('data, visible'), ['data', 'visible']);
  assert.throws(() => parseKinds('dta'), /unknown kind: dta/);
});

test('the Review line goes above the signature and replaces an older one', () => {
  const body = withReviewLine('## Why\nx\n\n🤖 Generated with [Claude Code](u)', 'Review: later (visible)');
  assert.equal(body, '## Why\nx\n\nReview: later (visible)\n\n🤖 Generated with [Claude Code](u)\n');
  const again = withReviewLine(body, 'Review: none');
  assert.equal(again.match(/^Review:/gm).length, 1);
  assert.match(again, /Review: none/);
});

test('no kind is ever dropped from the command line', () => {
  const kinds = (...a) => parseArgs(['7', '--verifier', ...a]).verifier;
  for (const a of [['visible', 'data'], ['visible,', 'data'], ['visible, data'], ['visible,data']]) assert.deepEqual(kinds(...a, '--verdict', 'PASS'), ['visible', 'data']);
  assert.deepEqual(kinds('none'), []);
  for (const a of [[], [''], [','], ['none', 'data'], ['none', '--builder=data'], ['none', '--verifier', 'data'], ['none', '--approved', 'x'], ['none', '--checked', 'HEAD'], ['none', '--verdict', 'PASS', 'data']]) assert.throws(() => kinds(...a), undefined, a.join(' '));
  assert.throws(() => parseArgs([]), /usage/);
});

const good = (over = {}, pr = {}) => ({
  harnessProject: true, viewer: 'quan', head: 'abc', uncommitted: '', upToDate: true, codeChanged: true, checkedSame: true,
  builder: [], verifier: [], verdict: 'PASS', approved: false, unanswered: 0, verify: 'npm test', ...over,
  pr: { number: 7, state: 'OPEN', author: 'quan', base: 'master', branch: 'auto/bug-fix/x', head: 'abc', isDraft: false, mergeable: 'MERGEABLE', needsQuan: false, body: '', failing: [], ...pr },
});

test('mergeDecision merges a checked PR that needs nothing from Quan', () => {
  assert.deepEqual(mergeDecision(good()), { action: 'merge', level: 'none', line: 'Review: none', reasons: [] });
  assert.equal(mergeDecision(good({ verdict: 'PASS+NOTES', builder: ['visible'] })).level, 'later');
});

test('mergeDecision never merges a review-first kind, whoever named it', () => {
  for (const kind of FIRST) {
    for (const who of ['builder', 'verifier']) assert.equal(mergeDecision(good({ [who]: [kind] })).action, 'waits', `${kind} by the ${who}`);
  }
  assert.equal(mergeDecision(good({ verdict: 'FAIL' })).action, 'waits');
  assert.equal(mergeDecision(good({ verdict: undefined })).action, 'waits');
  assert.match(mergeDecision(good({ configChanged: true })).reasons[0], /harness\.json/, 'a PR cannot loosen its own check');
  const labelled = mergeDecision(good({}, { needsQuan: true }));
  assert.equal(labelled.action, 'waits', 'a later run cannot lower the level');
  assert.equal(labelled.line, undefined, 'and keeps the reason that is in the body');
});

test('a PR that waits has to say why, where to look and what breaks', () => {
  assert.match(mergeDecision(good({ builder: ['money'] })).reasons[1], /Waiting for Quan.*Read closely.*If it is wrong/);
  assert.equal(mergeDecision(good({ builder: ['money'] }, { body: WAIT_PARTS.join(' x\n') })).reasons.length, 1);
});

test('mergeDecision refuses when something is not in order', () => {
  const refused = (over, pr, re) => { const d = mergeDecision(good(over, pr)); assert.equal(d.action, 'refused'); assert.match(d.reasons.join('\n'), re); };
  refused({ harnessProject: false }, {}, /Quan merges in this repo/);
  refused({}, { state: 'MERGED' }, /is merged/);
  refused({}, { author: 'stranger' }, /Somebody else/);
  refused({}, { base: 'develop' }, /not master/);
  refused({}, { branch: 'feature/001-a' }, /harness:spec/);
  refused({}, { isDraft: true }, /draft/);
  refused({}, { mergeable: 'CONFLICTING' }, /conflicting/);
  refused({}, { failing: ['ci'] }, /not green: ci/);
  refused({ unanswered: 2 }, {}, /2 comment/);
  refused({ head: 'old' }, {}, /last commit/);
  refused({ uncommitted: '?? shot.png' }, {}, /shot\.png/);
  refused({ upToDate: false }, {}, /rebase/);
  refused({ checkedSame: false }, {}, /checked again/);
  refused({ verify: '' }, {}, /verify command/);
  refused({ builder: undefined }, {}, /--builder/);
  refused({ verifier: undefined }, {}, /--verifier/);
});

test('docs need no verifier, and Quan\'s own yes skips the level but not the rest', () => {
  assert.equal(mergeDecision(good({ codeChanged: false, verifier: undefined, verdict: undefined, checkedSame: false })).action, 'merge');
  const yes = { approved: true, builder: undefined, verifier: undefined, verdict: undefined, checkedSame: false };
  assert.equal(mergeDecision(good(yes, { needsQuan: true })).action, 'merge');
  assert.equal(mergeDecision(good({ ...yes, upToDate: false }, { needsQuan: true })).action, 'refused');
});

// ---------- on a real repo, with GitHub played by a function ----------

function repo(t, verify = 'node -e 0') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'merge-pr-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const origin = path.join(dir, 'origin.git');
  const root = path.join(dir, 'work');
  execFileSync('git', ['init', '-q', '--bare', '-b', 'master', origin]);
  execFileSync('git', ['clone', '-q', origin, root], { stdio: 'ignore' });
  const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const commit = (file, text, msg = file) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), text); git('add', '-A'); git('commit', '-qm', msg); return git('rev-parse', 'HEAD'); };
  git('config', 'user.name', 't'); git('config', 'user.email', 't@t'); git('config', 'core.autocrlf', 'false'); git('checkout', '-q', '-B', 'master');
  commit('harness.json', JSON.stringify({ verify })); commit('app.js', 'one\n');
  git('push', '-q', '-u', 'origin', 'master');
  git('checkout', '-q', '-b', 'auto/feature/x');
  const calls = [];
  const state = { labels: [], body: '## Why\nx', onVerify: null };
  const gh = (r, args, input) => {
    calls.push(args.join(' '));
    if (args[0] === 'api') return 'quan\n';
    if (args[1] === 'view') return JSON.stringify({ number: 7, url: 'u/7', state: 'OPEN', isDraft: false, author: { login: 'quan' }, baseRefName: 'master', headRefName: 'auto/feature/x', headRefOid: git('rev-parse', 'origin/auto/feature/x'), mergeable: 'MERGEABLE', labels: state.labels, body: state.body, statusCheckRollup: [] });
    if (args.includes('--add-label')) state.labels = [{ name: 'needs-quan' }];
    if (args.includes('--body-file')) state.body = input;
    return '';
  };
  const merge = (opts) => mergePr(root, 7, opts, { gh, unanswered: () => 0, wait: () => {} });
  return { root, git, commit, calls, state, merge, merged: () => calls.some((c) => c.startsWith('pr merge')) };
}

test('merges the checked commit, writes the level and deletes the branch', (t) => {
  const r = repo(t);
  const sha = r.commit('app.js', 'two\n');
  r.git('push', '-q', '-u', 'origin', 'HEAD');
  assert.equal(r.merge({ builder: ['visible'], verifier: [], verdict: 'PASS', checked: sha }).action, 'merged');
  assert.ok(r.calls.includes(`pr merge 7 --squash --match-head-commit ${sha}`));
  assert.match(r.state.body, /^Review: later \(visible\)$/m);
  assert.equal(r.git('ls-remote', '--heads', 'origin', 'auto/feature/x'), '');
});

test('code after the check is refused; docs after it, or a clean rebase, are not', (t) => {
  const r = repo(t);
  const sha = r.commit('app.js', 'two\n');
  r.commit('new.js', 'x\n');
  r.git('push', '-q', '-u', 'origin', 'HEAD');
  const opts = { builder: [], verifier: [], verdict: 'PASS', checked: sha };
  assert.match(r.merge(opts).reasons.join(), /checked again/);
  r.git('reset', '-q', '--hard', sha);
  r.commit('docs/product.md', 'x\n');
  r.git('checkout', '-q', 'master'); r.commit('other.js', 'x\n'); r.git('push', '-q');
  r.git('checkout', '-q', 'auto/feature/x'); r.git('push', '-q', '-f');
  assert.match(r.merge(opts).reasons.join(), /rebase/);
  r.git('rebase', '-q', 'master'); r.git('push', '-q', '-f');
  assert.ok(!r.merged());
  assert.equal(r.merge(opts).action, 'merged');
});

test('a PR that waits gets the label and stays unmerged, also on the next run', (t) => {
  const r = repo(t);
  const sha = r.commit('app.js', 'two\n');
  r.git('push', '-q', '-u', 'origin', 'HEAD');
  const first = r.merge({ builder: ['visible'], verifier: ['data'], verdict: 'PASS', checked: sha });
  assert.deepEqual([first.action, r.state.labels[0].name], ['waits', 'needs-quan']);
  assert.match(r.state.body, /^Review: first \(data, visible\)$/m);
  assert.equal(r.merge({ builder: [], verifier: [], verdict: 'PASS', checked: sha }).action, 'waits');
  assert.match(r.state.body, /^Review: first \(data, visible\)$/m);
  assert.ok(!r.merged());
  assert.equal(r.merge({ approved: true }).action, 'merged');
  assert.match(r.state.body, /^Review: first \(data, visible\)$/m);
});

test('a red verify is refused', (t) => {
  const r = repo(t, 'node -e "console.log(\'boom\');process.exit(1)"');
  const sha = r.commit('app.js', 'two\n');
  r.git('push', '-q', '-u', 'origin', 'HEAD');
  const d = r.merge({ builder: [], verifier: [], verdict: 'PASS', checked: sha });
  assert.equal(d.action, 'refused');
  assert.match(d.reasons.join(), /boom/);
  assert.ok(!r.merged());
});

test('a checked line that moved to an identical block needs a new check', (t) => {
  const r = repo(t);
  const block = (x) => `function f() {\n  a();\n  b();\n${x}  c();\n  d();\n}\n`;
  const file = (first, second) => block(first) + '//\n'.repeat(12) + block(second);
  r.git('checkout', '-q', 'master'); r.commit('z.js', file('', '')); r.git('push', '-q');
  r.git('checkout', '-q', '-B', 'auto/feature/x', 'master');
  const sha = r.commit('z.js', file('  wipe();\n', ''));
  r.commit('z.js', file('', '  wipe();\n'), 'move');
  r.git('push', '-q', '-u', 'origin', 'HEAD');
  assert.match(r.merge({ builder: [], verifier: [], verdict: 'PASS', checked: sha }).reasons.join(), /checked again/);
});

test('files that verify writes do not stop the merge, and code in docs/ needs the verifier', (t) => {
  const r = repo(t, 'node -e "require(\'fs\').writeFileSync(\'out.txt\',\'x\')"');
  const sha = r.commit('docs/site.js', 'x\n');
  r.git('push', '-q', '-u', 'origin', 'HEAD');
  assert.match(r.merge({ builder: [] }).reasons.join(), /--verifier/);
  assert.equal(r.merge({ builder: [], verifier: [], verdict: 'PASS', checked: sha }).action, 'merged');
});

test('a conflict in code that was resolved after the check needs a new check, whichever side was kept', (t) => {
  const r = repo(t);
  r.git('rm', '-q', 'app.js');
  const sha = r.commit('new.js', 'x\n');
  r.git('checkout', '-q', 'master'); r.commit('app.js', 'edited\n'); r.git('push', '-q');
  r.git('checkout', '-q', 'auto/feature/x');
  assert.throws(() => r.git('rebase', '-q', 'master'), undefined, 'modify/delete conflict');
  r.git('add', 'app.js'); // keeps the file: the checked deletion is gone
  r.git('-c', 'core.editor=true', 'rebase', '--continue');
  r.git('push', '-q', '-u', 'origin', 'HEAD');
  assert.match(r.merge({ builder: [], verifier: [], verdict: 'PASS', checked: sha }).reasons.join(), /checked again/);
});

test('a conflict in the docs that was resolved after the check is no matter', (t) => {
  const r = repo(t);
  r.git('checkout', '-q', 'master'); r.commit('docs/product.md', 'old\n'); r.git('push', '-q');
  r.git('checkout', '-q', '-B', 'auto/feature/x', 'master');
  r.commit('app.js', 'two\n');
  const sha = r.commit('docs/product.md', 'mine\n');
  r.git('checkout', '-q', 'master'); r.commit('docs/product.md', 'theirs\n'); r.git('push', '-q');
  r.git('checkout', '-q', 'auto/feature/x');
  assert.throws(() => r.git('rebase', '-q', 'master'));
  fs.writeFileSync(path.join(r.root, 'docs/product.md'), 'both\n'); r.git('add', '-A'); r.git('-c', 'core.editor=true', 'rebase', '--continue');
  r.git('push', '-q', '-u', 'origin', 'HEAD');
  assert.equal(r.merge({ builder: [], verifier: [], verdict: 'PASS', checked: sha }).action, 'merged');
});
