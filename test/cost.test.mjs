import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { transcriptDir, readSessions, featureOf, gearOf, costs } from '../scripts/lib/cost.mjs';

const usage = ({ input = 0, output = 0, w1h = 0, read = 0 }) => ({
  input_tokens: input, output_tokens: output, cache_read_input_tokens: read,
  cache_creation_input_tokens: w1h, cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: w1h },
});
const req = (session, id, time, branch, skill, u, extra = {}) => JSON.stringify({
  type: 'assistant', sessionId: session, timestamp: `2026-12-01T00:00:0${time}Z`, gitBranch: branch,
  ...(skill ? { attributionSkill: skill } : {}), message: { id, model: 'claude-opus-5-5', usage: usage(u) }, ...extra,
});

function fixture() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cost-'));
  fs.writeFileSync(path.join(dir, 's1.jsonl'), [
    req('s1', 'r1', 1, 'feature/004-page', 'harness:next', { input: 1000 }),
    req('s1', 'r2', 2, 'feature/004-page', 'harness:execute', { output: 400 }),
    req('s1', 'r2', 2, 'feature/004-page', 'harness:execute', { output: 400 }), // same request, second content block
    req('s1', 'r3', 3, 'feature/004-page', 'harness:tdd', { w1h: 500 }),
    JSON.stringify({ type: 'cost-state', sessionId: 's1', totalCostUSD: 0.5 }),
    JSON.stringify({ type: 'cost-state', sessionId: 's1', totalCostUSD: 1.0 }),
  ].join('\n'));
  fs.mkdirSync(path.join(dir, 's1', 'subagents'), { recursive: true });
  fs.writeFileSync(path.join(dir, 's1', 'subagents', 'agent-a.jsonl'),
    req('s1', 'r4', 4, 'feature/004-page', 'harness:code-review', { read: 10000 }, { isSidechain: true }));
  fs.writeFileSync(path.join(dir, 's2.jsonl'), [
    req('s2', 'r5', 5, 'master', null, { read: 10000 }),
    JSON.stringify({ type: 'assistant', sessionId: 's2', timestamp: '2026-12-01T00:00:06Z', message: { id: 'x', model: '<synthetic>', usage: usage({}) } }),
  ].join('\n'));
  return dir;
}

test('transcript folder is the project path with every other character as a dash', () => {
  assert.equal(transcriptDir('D:\\Driver_D\\harness-sandbox', 'C:\\home\\.claude'),
    path.join('C:\\home\\.claude', 'projects', 'D--Driver-D-harness-sandbox'));
});

test('branches map to features; helper skills have no gear of their own', () => {
  assert.equal(featureOf('feature/004-local-page'), '004');
  assert.equal(featureOf('task/001-T1-word-counter'), '001');
  assert.equal(featureOf('master'), null);
  assert.equal(gearOf('harness:execute'), 'execute');
  assert.equal(gearOf('harness:next'), 'next');
  assert.equal(gearOf('harness:tdd'), null);
  assert.equal(gearOf(undefined), null);
});

test('sessions: subagents join their session, repeated requests count once, last recorded cost wins', () => {
  const sessions = readSessions(fixture());
  const s1 = sessions.find((s) => s.id === 's1');
  assert.equal(s1.cost, 1.0);
  assert.deepEqual(s1.requests.map((r) => r.id), ['r1', 'r2', 'r3', 'r4']);
  assert.equal(sessions.find((s) => s.id === 's2').cost, null);
});

test('cost: split by token weight inside a session, helpers count toward the calling gear, unrecorded sessions estimated', () => {
  const c = costs(readSessions(fixture()));
  // s1 weights: r1 1000, r2 400×5 = 2000, r3 500×2 = 1000, r4 10000×0.1 = 1000 → $1 over 5000.
  assert.equal(c.total.toFixed(2), '1.20');
  assert.equal(c.estimated, 1);
  assert.equal(c.byFeature['004'].toFixed(2), '1.00');
  assert.equal(c.byFeature.none.toFixed(2), '0.20');
  assert.equal(c.byGear.next.toFixed(2), '0.20');
  assert.equal(c.byGear.execute.toFixed(2), '0.80');
  assert.equal(c.byGear['outside a gear'].toFixed(2), '0.20');
  assert.equal(c.byModel['claude-opus-5-5'].toFixed(2), '1.20');
  assert.equal(c.tokens.cacheRead.tokens, 20000);
  assert.equal(c.startup, 5500); // median of first-request context: 1000 and 10000
});

test('no transcripts: zero cost, nothing to report', () => {
  const c = costs(readSessions(path.join(os.tmpdir(), 'no-such-transcripts')));
  assert.equal(c.total, 0);
  assert.equal(c.startup, null);
});
