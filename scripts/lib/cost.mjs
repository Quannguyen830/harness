// Cost of harness work, read from Claude Code's session transcripts (spec §8.3 "Where cost comes from").
// Read-only: never writes under ~/.claude.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const GEARS = new Set(['grill', 'spec', 'wireframe', 'execute', 'pr', 'feedback', 'next']);

/** Claude Code keeps a project's transcripts under projects/<absolute path with every non-alphanumeric as '-'>. */
export function transcriptDir(projectDir, claudeHome = process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude')) {
  return path.join(claudeHome, 'projects', path.resolve(projectDir).replace(/[^A-Za-z0-9]/g, '-'));
}

/** feature/004-slug (or the old task/004-T1-slug) → '004'; any other branch → null. */
export const featureOf = (branch) => branch?.match(/^(?:feature|task)\/(\d{3})-/)?.[1] ?? null;

/** harness:<gear> → gear; a helper skill (tdd, code-review, ...) or none → null. */
export function gearOf(skill) {
  const name = skill?.match(/^harness:(.+)$/)?.[1];
  return GEARS.has(name) ? name : null;
}

function tokensOf(u = {}) {
  const c = u.cache_creation ?? {};
  const w1h = c.ephemeral_1h_input_tokens ?? 0;
  return {
    input: u.input_tokens ?? 0,
    output: u.output_tokens ?? 0,
    cacheWrite5m: c.ephemeral_5m_input_tokens ?? Math.max((u.cache_creation_input_tokens ?? 0) - w1h, 0),
    cacheWrite1h: w1h,
    cacheRead: u.cache_read_input_tokens ?? 0,
  };
}

/** Price relative to fresh input; the same ratios hold across Claude models. */
export const weight = (t) => t.input + 5 * t.output + 1.25 * t.cacheWrite5m + 2 * t.cacheWrite1h + 0.1 * t.cacheRead;

const jsonlFiles = (dir) => {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isFile() && e.name.endsWith('.jsonl')) return [p];
    if (e.isDirectory()) return jsonlFiles(path.join(p, 'subagents'));
    return [];
  });
};

/** One entry per session: its recorded cost (null if none) and its API requests in time order, subagents included. */
export function readSessions(dir) {
  const sessions = new Map();
  const get = (id) => sessions.get(id) ?? sessions.set(id, { id, cost: null, requests: [], seen: new Set() }).get(id);
  for (const file of jsonlFiles(dir)) {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      if (!line.trim()) continue;
      let e;
      try { e = JSON.parse(line); } catch { continue; }
      if (!e.sessionId) continue;
      if (e.type === 'cost-state' && typeof e.totalCostUSD === 'number') {
        const s = get(e.sessionId);
        s.cost = Math.max(s.cost ?? 0, e.totalCostUSD);
      } else if (e.type === 'assistant' && e.message?.usage && e.message.model !== '<synthetic>') { // synthetic = written by Claude Code, not the API
        const s = get(e.sessionId);
        const id = e.message.id ?? e.uuid;
        if (s.seen.has(id)) continue; // one request is written once per content block
        s.seen.add(id);
        s.requests.push({
          id, time: e.timestamp ?? '', model: e.message.model ?? 'unknown', branch: e.gitBranch ?? '',
          skill: e.attributionSkill, sidechain: Boolean(e.isSidechain), tokens: tokensOf(e.message.usage),
        });
      }
    }
  }
  return [...sessions.values()].map(({ seen, ...s }) => ({ ...s, requests: s.requests.sort((a, b) => a.time.localeCompare(b.time)) }));
}

const add = (obj, key, v) => { obj[key] = (obj[key] ?? 0) + v; };
const median = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/**
 * USD by feature, gear, model and token type. Each session's recorded cost is split across its requests by weight;
 * a session with no recorded cost is priced at the average USD per weight of the sessions that have one.
 * startup = median context size of the first request of the 10 latest sessions.
 */
export function costs(sessions) {
  const recorded = sessions.filter((s) => s.cost !== null && s.requests.length);
  const recordedWeight = recorded.reduce((a, s) => a + s.requests.reduce((b, r) => b + weight(r.tokens), 0), 0);
  const rate = recordedWeight ? recorded.reduce((a, s) => a + s.cost, 0) / recordedWeight : 0;
  const out = {
    total: 0, estimated: 0, sessions: 0, byFeature: {}, byGear: {}, byModel: {},
    tokens: { input: { tokens: 0, usd: 0 }, output: { tokens: 0, usd: 0 }, cacheWrite: { tokens: 0, usd: 0 }, cacheRead: { tokens: 0, usd: 0 } },
    startup: null,
  };
  const firsts = [];
  for (const s of sessions) {
    if (!s.requests.length) continue;
    out.sessions += 1;
    const w = s.requests.reduce((a, r) => a + weight(r.tokens), 0);
    const perWeight = s.cost !== null && w ? s.cost / w : rate;
    if (s.cost === null) out.estimated += 1;
    const main = s.requests.find((r) => !r.sidechain) ?? s.requests[0];
    firsts.push({ time: main.time, context: main.tokens.input + main.tokens.cacheWrite5m + main.tokens.cacheWrite1h + main.tokens.cacheRead });
    let gear = null;
    for (const r of s.requests) {
      gear = gearOf(r.skill) ?? gear;
      const usd = weight(r.tokens) * perWeight;
      out.total += usd;
      add(out.byFeature, featureOf(r.branch) ?? 'none', usd);
      add(out.byGear, gear ?? 'outside a gear', usd);
      add(out.byModel, r.model, usd);
      const t = r.tokens;
      const parts = { input: [t.input, t.input], output: [t.output, 5 * t.output], cacheWrite: [t.cacheWrite5m + t.cacheWrite1h, 1.25 * t.cacheWrite5m + 2 * t.cacheWrite1h], cacheRead: [t.cacheRead, 0.1 * t.cacheRead] };
      for (const [k, [n, pw]] of Object.entries(parts)) { out.tokens[k].tokens += n; out.tokens[k].usd += pw * perWeight; }
    }
  }
  out.startup = median(firsts.sort((a, b) => b.time.localeCompare(a.time)).slice(0, 10).map((f) => f.context));
  return out;
}
