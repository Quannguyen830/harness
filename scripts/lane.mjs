#!/usr/bin/env node
// Turns the Full criteria a request meets into its lane and the line its first commit carries (spec §4.11).
// The agent judges which criteria fit, by the table in commands/next.md; this file only applies the rule.
// Usage: node lane.mjs [data] [api] [costly-choice] [unclear-done] [asked]
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** One of these is enough for the Full lane. `asked` = Quan said "full". */
export const FULL_CRITERIA = ['data', 'api', 'costly-choice', 'unclear-done', 'asked'];

export function laneFor(met) {
  const unknown = met.filter((c) => !FULL_CRITERIA.includes(c));
  if (unknown.length) throw new Error(`unknown criterion: ${unknown.join(', ')} (use ${FULL_CRITERIA.join(', ')})`);
  const criteria = FULL_CRITERIA.filter((c) => met.includes(c));
  const lane = criteria.length ? 'full' : 'auto';
  return { lane, criteria, line: `Lane: ${lane} (${criteria.join(', ') || 'no Full criterion fits'})` };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { console.log(JSON.stringify(laneFor(process.argv.slice(2)))); } catch (e) { console.error(`lane: ${e.message}`); process.exit(2); }
}
