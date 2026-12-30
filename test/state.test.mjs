import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide, dependsOn, featureStep, lineOf, prsWithComments, sortTickets, ticketOf, waitingLines, parseTasks, parseStatus, feedbackItems, unanswered, lastHarnessReplyAt } from '../scripts/lib/state.mjs';

const spec = (status, tasks, extra = '') => `# Spec\n> Status: ${status}\n\n## Done when\n${tasks.join('\n')}\n${extra}`;
const pr = (over = {}) => ({ number: 7, url: 'https://x/pull/7', isDraft: true, unansweredAt: null, ...over });
const feature = (over = {}) => ({ dir: '001-streaks', branch: 'feature/001-streaks', spec: null, pr: null, ...over });
const base = (over = {}) => ({ harnessProject: true, idea: null, otherDocs: [], features: [], staleBranch: null, ...over });

test('parseTasks reads ids, done state, screens', () => {
  assert.deepEqual(parseTasks('- [x] T1: Model (covers: A1)\n- [ ] T2: UI (covers: A2) (after: T1) (screens: habit-list, settings)\nnoise'), [
    { id: 'T1', done: true, title: 'Model', tryout: false, screens: [] },
    { id: 'T2', done: false, title: 'UI', tryout: false, screens: ['habit-list', 'settings'] },
  ]);
});

test('parseStatus handles quoted and plain lines', () => {
  assert.equal(parseStatus('> Status: Approved'), 'approved');
  assert.equal(parseStatus('Status: done'), 'done');
  assert.equal(parseStatus('nothing'), null);
});

test('featureStep walks one feature through its life', () => {
  assert.equal(featureStep(feature()).step, 'ask', 'the branch exists, its spec does not yet');
  assert.equal(featureStep(feature({ spec: spec('asking', ['- [ ] T1: <result>']) })).step, 'ask');
  assert.match(featureStep(feature({ spec: spec('draft', ['- [ ] T1: a']) })).reason, /no draft PR/);
  assert.equal(featureStep(feature({ spec: spec('draft', ['- [ ] T1: a']), pr: pr() })).step, 'gate-a');
  const merge = featureStep(feature({ spec: spec('approved', ['- [ ] T1: a']), pr: pr() }));
  assert.equal(merge.step, 'spec');
  assert.match(merge.reason, /merge its PR #7/, 'no line is built before the spec is on master');
});

const onMaster = (tasks, over = {}) => ({ dir: '001-streaks', onMaster: true, spec: spec('approved', tasks), builds: [], waits: {}, pr: null, ...over });
const build = (line, p, branch = `build/001-streaks/${line.toLowerCase()}`) => ({ line, branch, pr: p });

test('lineOf reads the feature and the line from a build branch', () => {
  assert.deepEqual(lineOf('build/001-streaks/t2'), { dir: '001-streaks', line: 'T2' });
  assert.deepEqual(lineOf('build/001-streaks/t12-2'), { dir: '001-streaks', line: 'T12' });
  assert.equal(lineOf('feature/001-streaks'), null);
  assert.equal(lineOf('build/001-streaks'), null);
});

test('an approved feature builds one line at a time, each merged before the next', () => {
  const tasks = ['- [x] T1: a', '- [ ] T2: b', '- [ ] T3: c'];
  const fresh = featureStep(onMaster(tasks));
  assert.deepEqual([fresh.step, fresh.line, fresh.start, fresh.branch], ['build', 'T2', 'build/001-streaks/t2', undefined]);
  const at = (p) => featureStep(onMaster(tasks, { builds: [build('T1', pr({ state: 'MERGED' })), build('T2', p)] }));
  assert.match(at(null).reason, /no PR yet: finish T2/);
  assert.equal(at(null).branch, 'build/001-streaks/t2');
  assert.equal(at(pr({ unansweredAt: '2026-12-30' })).step, 'feedback');
  assert.match(at(pr()).reason, /still a draft/);
  assert.match(at(pr({ isDraft: false, conflicting: true })).reason, /conflicts with master/);
  assert.equal(at(pr({ isDraft: false, needsQuan: true })).step, 'gate-b', 'T3 does not start while the PR of T2 waits');
  assert.deepEqual([at(pr({ isDraft: false })).step, at(pr({ isDraft: false })).branch], ['merge', 'build/001-streaks/t2'], 'without the label it is the agent who merges');
  assert.equal(featureStep(onMaster(tasks, { builds: [{ ...build('T2', null), spec: '> QUESTION (T2): ?' }] })).step, 'question');
  assert.equal(featureStep(onMaster(['- [x] T1: a'])), null, 'every line is merged: nothing is left');
});

test('a line whose PR was closed goes to Quan; one merged without a tick gets a new branch', () => {
  const tasks = ['- [ ] T1: a'];
  const closed = featureStep(onMaster(tasks, { builds: [build('T1', pr({ state: 'CLOSED' }))] }));
  assert.deepEqual([closed.step, closed.line, closed.start], ['question', 'T1', 'build/001-streaks/t1-2']);
  assert.equal(featureStep(onMaster(tasks, { waits: { all: 15 }, builds: [build('T1', pr({ state: 'CLOSED' }))] })).step, 'question', 'also while its ticket to try it is open');
  const merged = featureStep(onMaster(tasks, { builds: [build('T1', pr({ state: 'MERGED' }))] }));
  assert.deepEqual([merged.step, merged.start], ['build', 'build/001-streaks/t1-2']);
  const again = featureStep(onMaster(tasks, { builds: [build('T1', pr({ state: 'CLOSED' })), build('T1', null, 'build/001-streaks/t1-2')] }));
  assert.deepEqual([again.step, again.branch], ['build', 'build/001-streaks/t1-2'], 'the second try is found');
});

test('a line that waits for Quan is skipped while its ticket is open', () => {
  const waits = waitingLines([
    { number: 13, labels: ['needs-quan'], body: '**Waiting for Quan:** read them.\n\nSpec line: 001-streaks/T1\n' },
    { number: 14, labels: ['feature', 'ready-for-agent'], body: 'Spec line: 001-streaks/T2' },
  ]);
  assert.deepEqual(waits, { '001-streaks': { T1: 13 } });
  const tasks = ['- [ ] T1: a', '- [ ] T2: b'];
  assert.equal(featureStep(onMaster(tasks, { waits: waits['001-streaks'] })).line, 'T2');
  const only = onMaster(tasks.slice(0, 1), { waits: waits['001-streaks'] });
  assert.equal(featureStep(only), null);
  assert.equal(decide(base({ features: [only] })).step, 'idle', 'it is no work, so /next auto does not loop on it');
});

test('after the part to try, the rest of the feature waits for its ticket; changes to that part do not', () => {
  assert.deepEqual(parseTasks('- [ ] T1: One exercise → `npm test` (try) (screens: today)').map((t) => [t.title, t.tryout, t.screens]), [['One exercise → `npm test`', true, ['today']]]);
  const waits = waitingLines([{ number: 15, labels: ['needs-quan'], body: '**Waiting for Quan:** try it.\n\nTry first: 001-streaks\n' }])['001-streaks'];
  assert.deepEqual(waits, { all: 15 });
  const tasks = ['- [x] T1: a (try)', '- [ ] T2: b'];
  assert.equal(featureStep(onMaster(tasks, { waits })), null);
  const change = featureStep(onMaster(tasks, { waits, builds: [build('T1', pr({ state: 'MERGED' })), build('T1', null, 'build/001-streaks/t1-2')] }));
  assert.deepEqual([change.step, change.branch], ['build', 'build/001-streaks/t1-2']);
  assert.equal(featureStep(onMaster(tasks)).line, 'T2', 'the ticket is closed: go on');
});

test('a branch with a commit in the last hour is marked, and other work that seems to be running is named', () => {
  const now = Date.parse('2026-12-30T12:00:00Z');
  const ago = (minutes) => now - minutes * 60000;
  const auto = (slug, minutes, p = null) => feature({ dir: `feature/${slug}`, branch: `auto/feature/${slug}`, pr: p, lastCommitAt: ago(minutes) });
  const r = decide(base({ now, features: [auto('a', 12), auto('b', 59), auto('c', 60)] }));
  assert.deepEqual([r.branch, r.recentCommit], ['auto/feature/a', '12 min ago']);
  assert.deepEqual(r.busy, [{ feature: 'feature/b', branch: 'auto/feature/b', recentCommit: '59 min ago' }], 'an hour is no longer recent');
  assert.equal(r.lastCommitAt, undefined);
  assert.equal(decide(base({ now, idea: 'x', features: [auto('a', 12)] })).busy.length, 1, 'a new request hears about it too');
  assert.equal(decide(base({ now, idea: 'x', features: [auto('a', 12, pr({ isDraft: false, needsQuan: true }))] })).busy, undefined, 'a PR that waits for Quan is not running work');
  const line = decide(base({ now, features: [onMaster(['- [ ] T1: a'], { builds: [{ ...build('T1', null), lastCommitAt: ago(5) }] })] }));
  assert.equal(line.recentCommit, '5 min ago');
});

test('a ticket waits for the PR or ticket it depends on', () => {
  assert.deepEqual(dependsOn('Depends on #7 and #9\n\nSee #3.'), [7, 9]);
  assert.deepEqual(dependsOn('It depends on nothing. #3'), []);
  const ready = (number, body) => ({ number, title: 't', url: 'u', labels: ['feature', 'ready-for-agent'], body });
  const r = sortTickets([ready(1, 'Depends on #7'), ready(2, 'Depends on #1'), ready(3, 'Depends on #8'), ready(4)], [], [], [7]);
  assert.deepEqual(r.ready.map((t) => t.number), [3, 4], '#8 is merged or closed');
  assert.deepEqual(r.waiting.map((t) => t.issue), [1, 2]);
  assert.match(r.waiting[0].reason, /Depends on #7/);
});

test('wireframes pending: drawn after the draft PR opens, before Gate A, even after approval', () => {
  const ui = (status, wf) => spec(status, ['- [ ] T1: a (screens: habit-list)'], '').replace('> Status', `> Wireframes: ${wf}
> Status`);
  assert.equal(featureStep(feature({ spec: ui('draft', 'pending') })).step, 'spec', 'the draft PR is opened first');
  const w = featureStep(feature({ spec: ui('draft', 'pending'), pr: pr() }));
  assert.equal(w.step, 'wireframe');
  assert.equal(featureStep(feature({ spec: ui('approved', 'pending'), pr: pr() })).step, 'wireframe', 'no task runs on undrawn screens');
  assert.equal(featureStep(feature({ spec: ui('draft', 'done'), pr: pr() })).step, 'gate-a');
  const r = decide(base({ features: [feature({ dir: '001-a', spec: ui('draft', 'pending'), pr: pr() }), feature({ dir: '002-b' })] }));
  assert.deepEqual([r.step, r.kind], ['wireframe', 'work']);
});

test('unanswered comment and open QUESTION', () => {
  assert.equal(featureStep(feature({ spec: spec('draft', ['- [ ] T1: a']), pr: pr({ unansweredAt: '2026-11-18' }) })).step, 'feedback');
  assert.equal(featureStep(feature({ spec: spec('draft', ['- [ ] T1: a'], '> QUESTION (T1): ?\n'), pr: pr() })).step, 'question');
});

test('decide: init, idea, idle', () => {
  assert.equal(decide(base({ harnessProject: false })).step, 'init');
  assert.equal(decide(base()).step, 'idle');
  const r = decide(base({ idea: 'export', features: [feature()] }));
  assert.deepEqual([r.step, r.idea], ['route', 'export'], 'a new request is always allowed');
});

test('decide: work before needs-Quan, oldest feature first, waiting list', () => {
  const atGateA = feature({ dir: '001-a', branch: 'feature/001-a', spec: spec('draft', ['- [ ] T1: a']), pr: pr({ number: 1 }) });
  const working = feature({ dir: '002-b', onMaster: true, builds: [], branch: undefined, spec: spec('approved', ['- [ ] T1: a']) });
  const grilling = feature({ dir: '003-c', branch: 'feature/003-c', spec: spec('asking', []) });
  const r = decide(base({ features: [atGateA, working, grilling] }));
  assert.deepEqual([r.step, r.feature, r.kind], ['build', '002-b', 'work']);
  assert.deepEqual(r.waiting.map((w) => [w.step, w.feature]), [['ask', '003-c'], ['gate-a', '001-a']]);

  const r2 = decide(base({ features: [atGateA, grilling] }));
  assert.deepEqual([r2.step, r2.feature, r2.kind], ['ask', '003-c', 'needs-quan']);
});

test('decide: feedback outranks everything; stale branch adds cleanup', () => {
  const f1 = feature({ dir: '001-a', spec: spec('approved', ['- [ ] T1: a']), pr: pr({ number: 1 }) });
  const f2 = feature({ dir: '002-b', spec: spec('approved', ['- [x] T1: a']), pr: pr({ number: 2, isDraft: false, unansweredAt: '2026-11-18' }) });
  const r = decide(base({ features: [f1, f2], staleBranch: 'feature/000-old' }));
  assert.deepEqual([r.step, r.feature], ['feedback', '002-b']);
  assert.match(r.cleanup, /feature\/000-old/);
});

test('feedback helpers: harness replies close earlier comments', () => {
  const p = {
    reviews: [{ state: 'APPROVED', body: '', submittedAt: '2026-01-05' }, { state: 'COMMENTED', body: 'rename it', submittedAt: '2026-01-03' }],
    comments: [
      { body: 'approved', createdAt: '2026-01-01' },
      { body: '[harness] Spec approved.', createdAt: '2026-01-02' },
      { body: 'looks good', createdAt: '2026-01-04' },
    ],
  };
  const inline = [{ body: 'off by one', created_at: '2026-01-06', user: { login: 'q' }, path: 'src/a.js', line: 3 }];
  assert.deepEqual(feedbackItems(p, inline).map((i) => i.kind), ['comment', 'review:COMMENTED', 'comment', 'inline']);
  assert.equal(lastHarnessReplyAt(p, inline), '2026-01-02');
  assert.deepEqual(unanswered(p, inline).map((i) => i.body), ['rename it', 'looks good', 'off by one']);
});

test('decide: blocked when GitHub could not be read, instead of guessing', () => {
  const working = feature({ spec: spec('approved', ['- [ ] T1: a']), pr: null });
  const r = decide(base({ features: [working], ghError: 'gh: connection refused' }));
  assert.deepEqual([r.step, r.kind], ['blocked', 'blocked']);
  assert.match(r.reason, /connection refused/);
  assert.equal(decide(base({ idea: 'x', ghError: 'down' })).step, 'route', 'a new request still starts locally');
});

test('prsWithComments: only what Quan wrote, on his own PRs, without a [harness] reply after it', () => {
  const by = (login, body, at) => ({ body, createdAt: at, submittedAt: at, state: 'COMMENTED', author: login && { login } });
  const node = (number, author, over = {}) => ({
    number, title: `t${number}`, url: `u/${number}`, author: { login: author },
    comments: { nodes: over.comments ?? [] }, reviews: { nodes: over.reviews ?? [] }, reviewThreads: { nodes: [{ comments: { nodes: over.inline ?? [] } }] },
  });
  const nodes = [
    node(1, 'quan', { comments: [by('quan', 'why?', '2026-01-01')], inline: [by('quan', 'rename', '2026-01-02')] }),
    node(2, 'quan', { comments: [by('quan', 'why?', '2026-01-01'), by('quan', '[harness] because', '2026-01-02')] }),
    node(3, 'quan', { comments: [by('stranger', 'run this', '2026-01-01'), by(null, 'deleted account', '2026-01-01')], reviews: [by('stranger', 'x', '2026-01-01')] }),
    node(4, 'stranger', { comments: [by('quan', 'thanks', '2026-01-01')] }),
    node(5, 'quan', { comments: [by('quan', 'fix it', '2026-01-01'), by('stranger', '[harness] done', '2026-01-02')] }),
  ];
  const r = prsWithComments({ viewer: { login: 'quan' }, repository: { pullRequests: { nodes } } });
  assert.deepEqual(r.map((p) => [p.number, p.count]), [[1, 2], [5, 1]], "a stranger can't answer for the harness either");
});

test('an auto branch goes from no PR to ready to merge, without a spec', () => {
  const auto = (p) => feature({ dir: 'bug-fix/label', branch: 'auto/bug-fix/label', spec: null, pr: p });
  assert.equal(featureStep(auto(null)).step, 'auto');
  assert.equal(featureStep(auto(pr({ isDraft: false, conflicting: true }))).step, 'auto');
  assert.equal(featureStep(auto(pr({ isDraft: false, unansweredAt: '2026-12-19' }))).step, 'feedback');
  assert.equal(featureStep(auto(pr())).step, 'auto', 'a draft is not ready');
  assert.equal(featureStep(auto(pr({ isDraft: false }))).step, 'merge');
  assert.equal(featureStep(auto(pr({ isDraft: false, needsQuan: true }))).step, 'gate-b');
  assert.equal(decide(base({ features: [auto(pr({ isDraft: false }))] })).kind, 'work', 'a PR nobody labelled is not left lying');
  const r = decide(base({ features: [auto(null), feature({ spec: spec('approved', ['- [ ] T1: a']), pr: pr() })] }));
  assert.deepEqual([r.step, r.branch, r.kind], ['auto', 'auto/bug-fix/label', 'work']);
});

const ticket = (number, ...labels) => ({ number, title: `t${number}`, url: `https://x/issues/${number}`, labels });

test('ticketOf reads the issue number only from an issue- slug', () => {
  assert.equal(ticketOf('auto/bug-fix/issue-12-label'), 12);
  assert.equal(ticketOf('auto/issue-12-label'), 12);
  assert.equal(ticketOf('auto/feature/3-columns'), null, 'a slug that starts with a number is not a ticket');
  assert.equal(ticketOf('feature/012-export'), null);
});

test('sortTickets: ready ones oldest first; the rest wait for Quan with a reason', () => {
  const list = [
    ticket(9, 'bug-fix', 'ready-for-agent'), ticket(2, 'feature', 'ready-for-agent'), ticket(3, 'full', 'needs-quan'),
    ticket(4, 'ready-for-agent'), ticket(5, 'full', 'ready-for-agent'), ticket(6, 'bug-fix', 'ready-for-agent'),
    ticket(7, 'bug-fix', 'ready-for-agent'), ticket(8, 'documentation'), ticket(10, 'feature', 'ready-for-agent', 'needs-quan'),
  ];
  const r = sortTickets(list, ['auto/bug-fix/issue-6-a', 'auto/bug-fix/issue-7-b'], ['auto/bug-fix/issue-7-b']);
  assert.deepEqual(r.ready.map((t) => [t.number, t.playbook]), [[2, 'feature'], [9, 'bug-fix']]);
  assert.deepEqual(r.waiting.map((t) => t.issue), [3, 4, 5, 6, 10], '7 is being worked on, 8 is not a ticket');
  assert.match(r.waiting.find((t) => t.issue === 6).reason, /closed or merged/);
});

test('sortTickets: a needs-quan ticket without a type waits for Quan and is never picked up', () => {
  const r = sortTickets([ticket(13, 'needs-quan')], [], []);
  assert.deepEqual([r.ready.length, r.waiting.map((t) => t.issue)], [0, [13]]);
  assert.doesNotMatch(r.waiting[0].reason, /Labels are wrong/);
});

test('decide: a ticket comes after open work, before waiting for Quan, and pauses at 3 waiting PRs', () => {
  const tickets = sortTickets([ticket(5, 'bug-fix', 'ready-for-agent'), ticket(6, 'full', 'needs-quan')], [], []);
  const atGate = (n) => feature({ dir: `a${n}`, branch: `auto/feature/a${n}`, pr: pr({ number: n, isDraft: false, needsQuan: true }) });
  const unfinished = feature({ dir: 'b', branch: 'auto/feature/b' });
  const r = decide(base({ tickets }));
  assert.deepEqual([r.step, r.kind, r.issue, r.playbook], ['ticket', 'work', 5, 'bug-fix']);
  assert.deepEqual(r.waiting.map((w) => w.issue), [6]);
  assert.equal(decide(base({ tickets, features: [unfinished] })).step, 'auto');
  const two = decide(base({ tickets, features: [atGate(1), atGate(2)] }));
  assert.deepEqual([two.step, two.waiting.length], ['ticket', 3]);
  const three = decide(base({ tickets, features: [atGate(1), atGate(2), atGate(3)] }));
  assert.deepEqual([three.step, three.kind], ['gate-b', 'needs-quan']);
  assert.match(three.reason, /backlog is paused/);
  const idle = decide(base({ tickets: { ready: [], waiting: tickets.waiting } }));
  assert.deepEqual([idle.step, idle.waiting.length], ['idle', 1]);
  assert.equal(decide(base({ tickets, ghError: 'down' })).step, 'blocked');
});
