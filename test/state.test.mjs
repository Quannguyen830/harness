import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decide, featureStep, sortTickets, ticketOf, parseTasks, parseStatus, feedbackItems, unanswered, lastHarnessReplyAt } from '../scripts/lib/state.mjs';

const GRILL_DONE = '# Grill\nStatus: done\n';
const spec = (status, tasks, extra = '') => `# Spec\n> Status: ${status}\n\n## Tasks\n${tasks.join('\n')}\n${extra}`;
const pr = (over = {}) => ({ number: 7, url: 'https://x/pull/7', isDraft: true, unansweredAt: null, ...over });
const feature = (over = {}) => ({ dir: '001-streaks', branch: 'feature/001-streaks', grill: GRILL_DONE, spec: null, pr: null, ...over });
const base = (over = {}) => ({ harnessProject: true, idea: null, otherDocs: [], features: [], staleBranch: null, ...over });

test('parseTasks reads ids, done state, deps, screens', () => {
  assert.deepEqual(parseTasks('- [x] T1: Model (covers: A1)\n- [ ] T2: UI (covers: A2) (after: T1) (screens: habit-list, settings)\nnoise'), [
    { id: 'T1', done: true, title: 'Model', after: [], screens: [] },
    { id: 'T2', done: false, title: 'UI', after: ['T1'], screens: ['habit-list', 'settings'] },
  ]);
});

test('parseStatus handles quoted and plain lines', () => {
  assert.equal(parseStatus('> Status: Approved'), 'approved');
  assert.equal(parseStatus('Status: done'), 'done');
  assert.equal(parseStatus('nothing'), null);
});

test('featureStep walks one feature through its life', () => {
  assert.equal(featureStep(feature({ grill: null })).step, 'grill');
  assert.equal(featureStep(feature({ grill: '# G\nStatus: in-progress' })).step, 'grill');
  assert.equal(featureStep(feature()).step, 'spec');
  assert.match(featureStep(feature({ spec: spec('draft', ['- [ ] T1: a']) })).reason, /no draft PR/);
  assert.equal(featureStep(feature({ spec: spec('draft', ['- [ ] T1: a']), pr: pr() })).step, 'gate-a');
  const s = featureStep(feature({ spec: spec('approved', ['- [x] T1: a', '- [ ] T2: b (after: T1)', '- [ ] T3: c (after: T2)']), pr: pr() }));
  assert.deepEqual([s.step, s.task], ['execute', 'T2']);
  assert.equal(featureStep(feature({ spec: spec('approved', ['- [x] T1: a']), pr: pr() })).step, 'pr');
  const b = featureStep(feature({ spec: spec('approved', ['- [x] T1: a']), pr: pr({ isDraft: false }) }));
  assert.equal(b.step, 'gate-b');
  assert.match(b.reason, /fit score/);
  assert.doesNotMatch(featureStep(feature({ spec: spec('approved', ['- [x] T1: a'], 'Fit score: 4 — ok\n'), pr: pr({ isDraft: false }) })).reason, /fit score/);
});

test('wireframes pending: drawn after the draft PR opens, before Gate A, even after approval', () => {
  const ui = (status, wf) => spec(status, ['- [ ] T1: a (screens: habit-list)'], '').replace('> Status', `> Wireframes: ${wf}
> Status`);
  assert.equal(featureStep(feature({ spec: ui('draft', 'pending') })).step, 'spec', 'G2 opens the draft PR first');
  const w = featureStep(feature({ spec: ui('draft', 'pending'), pr: pr() }));
  assert.equal(w.step, 'wireframe');
  assert.equal(featureStep(feature({ spec: ui('approved', 'pending'), pr: pr() })).step, 'wireframe', 'no task runs on undrawn screens');
  assert.equal(featureStep(feature({ spec: ui('draft', 'done'), pr: pr() })).step, 'gate-a');
  const r = decide(base({ features: [feature({ dir: '001-a', spec: ui('draft', 'pending'), pr: pr() }), feature({ dir: '002-b', grill: null })] }));
  assert.deepEqual([r.step, r.kind], ['wireframe', 'work']);
});

test('unanswered comment and open QUESTION', () => {
  assert.equal(featureStep(feature({ spec: spec('draft', ['- [ ] T1: a']), pr: pr({ unansweredAt: '2026-11-18' }) })).step, 'feedback');
  assert.equal(featureStep(feature({ spec: spec('draft', ['- [ ] T1: a'], '> QUESTION (T1): ?\n'), pr: pr() })).step, 'question');
});

test('decide: init, idea, idle', () => {
  assert.equal(decide(base({ harnessProject: false })).step, 'init');
  assert.equal(decide(base()).step, 'idle');
  const r = decide(base({ idea: 'export', features: [feature({ grill: null })] }));
  assert.deepEqual([r.step, r.idea], ['route', 'export'], 'a new request is always allowed');
});

test('decide: work before needs-Quan, oldest feature first, waiting list', () => {
  const atGateA = feature({ dir: '001-a', branch: 'feature/001-a', spec: spec('draft', ['- [ ] T1: a']), pr: pr({ number: 1 }) });
  const working = feature({ dir: '002-b', branch: 'feature/002-b', spec: spec('approved', ['- [ ] T1: a']), pr: pr({ number: 2 }) });
  const grilling = feature({ dir: '003-c', branch: 'feature/003-c', grill: null });
  const r = decide(base({ features: [atGateA, working, grilling] }));
  assert.deepEqual([r.step, r.feature, r.task, r.kind], ['execute', '002-b', 'T1', 'work']);
  assert.deepEqual(r.waiting.map((w) => [w.step, w.feature]), [['grill', '003-c'], ['gate-a', '001-a']]);

  const r2 = decide(base({ features: [atGateA, grilling] }));
  assert.deepEqual([r2.step, r2.feature, r2.kind], ['grill', '003-c', 'needs-quan']);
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
      { body: 'Fit: 4 — good', createdAt: '2026-01-04' },
    ],
  };
  const inline = [{ body: 'off by one', created_at: '2026-01-06', user: { login: 'q' }, path: 'src/a.js', line: 3 }];
  assert.deepEqual(feedbackItems(p, inline).map((i) => i.kind), ['comment', 'review:COMMENTED', 'comment', 'inline']);
  assert.equal(lastHarnessReplyAt(p, inline), '2026-01-02');
  assert.deepEqual(unanswered(p, inline).map((i) => i.body), ['rename it', 'Fit: 4 — good', 'off by one']);
});

test('a ready PR that conflicts with master goes back to the pr step', () => {
  const s = featureStep(feature({ spec: spec('approved', ['- [x] T1: a']), pr: pr({ isDraft: false, conflicting: true }) }));
  assert.equal(s.step, 'pr');
  assert.match(s.reason, /conflicts with master/);
});

test('decide: blocked when GitHub could not be read, instead of guessing', () => {
  const working = feature({ spec: spec('approved', ['- [ ] T1: a']), pr: null });
  const r = decide(base({ features: [working], ghError: 'gh: connection refused' }));
  assert.deepEqual([r.step, r.kind], ['blocked', 'blocked']);
  assert.match(r.reason, /connection refused/);
  assert.equal(decide(base({ idea: 'x', ghError: 'down' })).step, 'route', 'a new request still starts locally');
});

test('an auto branch goes from no PR to ready to merge, without a grill or spec', () => {
  const auto = (p) => feature({ dir: 'bug-fix/label', branch: 'auto/bug-fix/label', grill: null, spec: null, pr: p });
  assert.equal(featureStep(auto(null)).step, 'auto');
  assert.equal(featureStep(auto(pr({ isDraft: false, conflicting: true }))).step, 'auto');
  assert.equal(featureStep(auto(pr({ isDraft: false, unansweredAt: '2026-12-19' }))).step, 'feedback');
  const ready = featureStep(auto(pr({ isDraft: false })));
  assert.equal(ready.step, 'gate-b');
  assert.doesNotMatch(ready.reason, /fit score/);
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

test('decide: a ticket comes after open work, before waiting for Quan, and pauses at 3 waiting PRs', () => {
  const tickets = sortTickets([ticket(5, 'bug-fix', 'ready-for-agent'), ticket(6, 'full', 'needs-quan')], [], []);
  const atGate = (n) => feature({ dir: `a${n}`, branch: `auto/feature/a${n}`, grill: null, pr: pr({ number: n, isDraft: false }) });
  const unfinished = feature({ dir: 'b', branch: 'auto/feature/b', grill: null });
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
