import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { FULL_CRITERIA, laneFor } from '../scripts/lane.mjs';

// What the agent notes for each request is its judgement; these cases fix what follows from it.
const CASES = [
  ['the page remembers the texts it counted, in browser storage', ['data'], 'full'],
  ['POST /count for another app to call', ['api'], 'full'],
  ['count very large files: streaming or worker threads', ['costly-choice'], 'full'],
  ['make the counter page more useful for writers', ['unclear-done'], 'full'],
  ['add a --version flag, "full"', ['asked'], 'full'],
  ['add a --help flag', [], 'auto'],
  ['the label runs out of its box below 300px', [], 'auto'],
];

for (const [request, met, lane] of CASES) {
  test(`${lane}: ${request}`, () => {
    const r = laneFor(met);
    assert.equal(r.lane, lane);
    assert.equal(r.line, lane === 'full' ? `Lane: full (${met[0]})` : 'Lane: auto (no Full criterion fits)');
  });
}

test('several criteria: all are named, once, in a fixed order', () => {
  assert.equal(laneFor(['unclear-done', 'data', 'data']).line, 'Lane: full (data, unclear-done)');
});

test('an unknown criterion is an error, never a silent Auto', () => {
  const r = spawnSync(process.execPath, ['scripts/lane.mjs', 'schema'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.match(r.stderr, /unknown criterion: schema/);
  assert.equal(r.stdout, '');
});

test("the table in /next lists exactly the script's criteria", () => {
  const table = fs.readFileSync('commands/next.md', 'utf8').split('**2. The lane.**')[1].split('Run `node')[0];
  assert.deepEqual([...table.matchAll(/^\| `([a-z-]+)` \|/gm)].map((m) => m[1]), FULL_CRITERIA);
});
