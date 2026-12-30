#!/usr/bin/env node
// What needs Quan in every repo of his that uses the harness (spec §4.13), read from GitHub. It changes nothing.
// Usage: node inbox.mjs [--repo owner/name]…
// Prints JSON { repos, needsQuan, unknown, merged, cleanup, working, ready, notes }; exit 1 with { error } when GitHub can't be read,
// so that an empty list always means that nothing is waiting.
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { FEATURE_BRANCH, QUESTION_RE, RECENT_MINUTES, dependsOn, featureStep, isWorkBranch, lineOf, parseStatus, prsWithComments, sortTickets, waitingLines } from './lib/state.mjs';

const DAY = 24 * 60 * 60 * 1000;
export const MERGED_DAYS = 7;
/** The reason that the agent wrote for Quan, from a ticket or a PR. */
const reasonIn = (body) => body?.match(/^\s*\*\*Waiting for Quan:\*\*[ \t]*(\S.*)$/m)?.[1].trim() ?? null;
const labelsOf = (x) => x.labels.nodes.map((l) => l.name);
const NEEDS = ['ask', 'question', 'gate-a'];

/** What the spec on a branch waits for, as /next sees it, or null without one. */
function specStep(branch, spec, pr) {
  if (!spec) return null;
  if (branch.startsWith(FEATURE_BRANCH)) return featureStep({ branch, spec, pr });
  return QUESTION_RE.test(spec) ? { step: 'question', reason: 'A > QUESTION block in its spec is waiting for Quan.' } : null;
}

/** Approved features on master with a line that no open branch or PR shows: { dir, step, reason, pr }. */
function idleFeatures(r, viewer, waits) {
  const prs = [...r.open.nodes, ...r.done.nodes].filter((p) => p.author?.login === viewer);
  const heads = new Set([...prs.map((p) => p.headRefName), ...r.refs.nodes.map((b) => b.name)]);
  return (r.features?.entries ?? []).flatMap(({ name: dir, object }) => {
    const spec = object?.entries?.find((e) => e.name === 'spec.md')?.object?.text;
    if (!spec || ['done', 'dropped'].includes(parseStatus(spec))) return [];
    const builds = [...heads].filter((h) => lineOf(h)?.dir === dir).map((branch) => {
      const pr = prs.filter((p) => p.headRefName === branch).sort((a, b) => b.number - a.number)[0] ?? null;
      return { branch, line: lineOf(branch).line, pr: pr && { number: pr.number, url: pr.url, state: pr.state ?? 'OPEN', branch } };
    });
    const s = featureStep({ dir, spec, onMaster: true, builds, waits: waits[dir] ?? {} });
    return s?.start ? [{ dir, ...s }] : []; // without a `start`, its branch or PR is in the list already
  });
}

/**
 * One repo, sorted (pure). r = a `repository` of REPO_QUERY; specs = { <branch>: text of its spec }.
 * Every open PR, ticket and branch of Quan's ends up in exactly one group; what fits none is `unknown`, so nothing gets lost.
 * A ticket that is being worked on is shown as its PR or branch.
 */
export function sortRepo(r, viewer, specs = {}, now = Date.now()) {
  const repo = r.nameWithOwner;
  const tickets = r.issues.nodes.map((t) => ({ ...t, labels: labelsOf(t) }));
  const out = { needsQuan: [], unknown: [], merged: [], cleanup: [], working: [], ready: [], notes: [] };
  const days = (at) => Math.floor((now - Date.parse(at)) / DAY);
  const recent = (at) => now - Date.parse(at) < RECENT_MINUTES * 60000;
  const add = (group, x) => out[group].push({ repo, ...x });

  const mine = r.open.nodes.filter((p) => p.author?.login === viewer);
  const others = r.open.nodes.length - mine.length;
  const branches = r.refs.nodes.filter((b) => b.name !== r.defaultBranchRef?.name);
  const tip = new Map(branches.map((b) => [b.name, b.target.committedDate]));
  const answers = new Map(prsWithComments({ viewer: { login: viewer }, repository: { pullRequests: r.open } }).map((p) => [p.number, p.count]));

  const asked = new Set(); // branches of closed PRs that Quan has to say something about
  for (const f of idleFeatures(r, viewer, waitingLines(tickets))) {
    const item = { type: 'feature', title: `${f.dir}/${f.line}`, url: f.pr?.url, since: r.defaultBranchRef.target?.committedDate ?? '', reason: f.reason };
    if (f.step !== 'question') { add('ready', item); continue; }
    asked.add(f.pr.branch);
    add('needsQuan', { ...item, blocks: true });
  }
  for (const [file, doc] of [['product.md', r.product], ['decisions.md', r.decisions]]) {
    if (QUESTION_RE.test(doc?.text ?? '')) add('needsQuan', { type: 'question', title: `docs/${file}`, since: '', blocks: true, reason: `A > QUESTION block in docs/${file} is waiting for Quan.` });
  }

  for (const p of mine) {
    const item = { type: 'pr', number: p.number, title: p.title, url: p.url, branch: p.headRefName, since: p.createdAt };
    const labelled = labelsOf(p).includes('needs-quan');
    const active = recent(tip.get(p.headRefName) ?? p.createdAt);
    const spec = specStep(p.headRefName, specs[p.headRefName], { number: p.number });
    if (answers.has(p.number)) add('ready', { ...item, reason: `${answers.get(p.number)} comment(s) from Quan that the agent has not answered.` });
    else if (labelled && reasonIn(p.body)) add('needsQuan', { ...item, blocks: true, reason: reasonIn(p.body) });
    else if (labelled) add('unknown', { ...item, reason: 'Labelled needs-quan, but its body does not say why.' });
    else if (spec && NEEDS.includes(spec.step)) add('needsQuan', { ...item, type: 'spec', blocks: true, reason: spec.reason });
    else if (active) add('working', { ...item, reason: 'A commit within the last hour.' });
    else add('unknown', { ...item, reason: spec?.reason ?? (!isWorkBranch(p.headRefName) ? 'Not made by the harness workflow, and nothing says whom it waits for.' : p.isDraft ? 'A draft that nobody is working on.' : 'Ready, but neither merged nor marked for Quan.') });
  }

  const openHeads = new Set(mine.map((p) => p.headRefName));
  for (const b of branches) {
    if (openHeads.has(b.name) || asked.has(b.name)) continue;
    const prs = b.associatedPullRequests.nodes;
    if (prs.some((p) => p.state === 'OPEN')) continue; // somebody else's PR
    const item = { type: 'branch', branch: b.name, since: b.target.committedDate };
    const merged = prs.find((p) => p.state === 'MERGED' && p.headRefOid === b.target.oid && p.baseRefName === r.defaultBranchRef.name);
    const closed = prs.find((p) => p.state === 'CLOSED' && p.headRefOid === b.target.oid);
    const spec = prs.length ? null : specStep(b.name, specs[b.name], null);
    if (merged) add('cleanup', { ...item, reason: `PR #${merged.number} is merged.` });
    else if (closed) add('cleanup', { ...item, unmerged: true, reason: `PR #${closed.number} was closed without a merge: deleting the branch drops its work.` });
    else if (spec && NEEDS.includes(spec.step)) add('needsQuan', { ...item, type: 'spec', blocks: true, reason: spec.reason });
    else if (recent(b.target.committedDate)) add('working', { ...item, reason: 'A commit within the last hour.' });
    else add('unknown', { ...item, reason: prs.length ? `Has commits that PR #${prs[0].number} did not bring to ${r.defaultBranchRef.name}.` : `No PR; the last commit is ${days(b.target.committedDate)} day(s) old.` });
  }

  const heads = branches.map((b) => b.name);
  const inWork = heads.filter((h) => openHeads.has(h) || !r.refs.nodes.find((b) => b.name === h).associatedPullRequests.nodes.length);
  const started = [...heads, ...r.done.nodes.map((p) => p.headRefName)];
  const sorted = sortTickets(tickets, started, [...inWork, ...openHeads], [...r.open.nodes, ...r.done.nodes.filter((p) => p.state === 'CLOSED')].map((p) => p.number));
  const ready = new Set(sorted.ready.map((t) => t.number));
  const why = new Map(sorted.waiting.map((t) => [t.issue, t]));
  const held = new Set(tickets.flatMap((t) => dependsOn(t.body)));
  for (const t of tickets) {
    const item = { type: 'ticket', number: t.number, title: t.title, url: t.url, since: t.createdAt };
    const w = why.get(t.number);
    const typed = t.labels.some((l) => ['feature', 'bug-fix', 'refactoring', 'full'].includes(l));
    if (t.labels.includes('needs-quan')) add('needsQuan', { ...item, blocks: typed || held.has(t.number) || /^\W*(Spec line|Try first):/im.test(t.body ?? ''), reason: reasonIn(t.body) ?? 'The ticket does not say in its first line what is missing: read it.' });
    else if (ready.has(t.number)) add('ready', item);
    else if (w?.why === 'depends') add('ready', { ...item, reason: w.reason });
    else if (w) add('unknown', { ...item, reason: w.reason });
    else if (!t.labels.includes('ready-for-agent')) add('unknown', { ...item, reason: 'No state label: neither ready-for-agent nor needs-quan.' });
    // else its branch or PR is already in the list
  }

  for (const p of r.done.nodes) {
    if (p.author?.login !== viewer || p.state !== 'MERGED' || days(p.mergedAt) >= MERGED_DAYS) continue;
    const kinds = p.body?.match(/^Review: later \(([^)]*)\)/m)?.[1];
    if (kinds) add('merged', { type: 'pr', number: p.number, title: p.title, url: p.url, since: p.mergedAt, reason: kinds });
  }

  if (others) out.notes.push(`${repo}: ${others} open PR(s) by other people, not listed.`);
  for (const [what, c] of [['open PRs', r.open], ['tickets', r.issues], ['branches', r.refs], ['finished PRs', r.done]]) if (c.totalCount > c.nodes.length) out.notes.push(`${repo}: only ${c.nodes.length} of ${c.totalCount} ${what} were read.`);
  return out;
}

/** All repos in one list. What blocks an agent comes first, then the oldest. */
export function joinRepos(parts) {
  const all = { needsQuan: [], unknown: [], merged: [], cleanup: [], working: [], ready: [], notes: [] };
  for (const p of parts) for (const k of Object.keys(all)) all[k].push(...p[k]);
  const byAge = (a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : 0);
  for (const k of Object.keys(all)) if (k !== 'notes') all[k].sort(byAge);
  all.needsQuan.sort((a, b) => Number(b.blocks) - Number(a.blocks));
  return all;
}

// ---------- impure side ----------

const REPOS_QUERY = `query($after: String) { viewer { login repositories(first: 100, after: $after, ownerAffiliations: OWNER, isArchived: false) {
  pageInfo { hasNextPage endCursor } nodes { nameWithOwner config: object(expression: "HEAD:harness.json") { __typename } } } } }`;

const REPO_QUERY = `query($owner: String!, $repo: String!, $me: String!) { repository(owner: $owner, name: $repo) {
  nameWithOwner defaultBranchRef { name target { ... on Commit { committedDate } } }
  features: object(expression: "HEAD:docs/features") { ... on Tree { entries { name object { ... on Tree { entries { name object { ... on Blob { text } } } } } } } }
  product: object(expression: "HEAD:docs/product.md") { ... on Blob { text } }
  decisions: object(expression: "HEAD:docs/decisions.md") { ... on Blob { text } }
  open: pullRequests(states: OPEN, last: 50) { totalCount nodes {
    number title url body createdAt isDraft headRefName author { login } labels(first: 20) { nodes { name } }
    comments(last: 50) { nodes { body createdAt author { login } } }
    reviews(last: 50) { nodes { state body submittedAt author { login } } }
    reviewThreads(last: 50) { nodes { comments(last: 20) { nodes { body createdAt path author { login } } } } } } }
  done: pullRequests(states: [MERGED, CLOSED], first: 100, orderBy: { field: UPDATED_AT, direction: DESC }) { totalCount nodes { number title url body state mergedAt headRefName author { login } } }
  issues(states: OPEN, first: 100, filterBy: { createdBy: $me }) { totalCount nodes { number title url body createdAt labels(first: 20) { nodes { name } } } }
  refs(refPrefix: "refs/heads/", first: 100) { totalCount nodes { name target { oid ... on Commit { committedDate } }
    associatedPullRequests(first: 5, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { number state headRefOid baseRefName } } } }
} }`;

const ghGraphql = async (query, vars = {}) => {
  const args = ['api', 'graphql', '-f', `query=${query}`, ...Object.entries(vars).filter(([, v]) => v != null).flatMap(([k, v]) => ['-f', `${k}=${v}`])];
  const { stdout } = await promisify(execFile)('gh', args, { encoding: 'utf8', timeout: 45000, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GH_PROMPT_DISABLED: '1' } });
  return JSON.parse(stdout).data;
};

/** The specs on `feature/` and `build/` branches that aren't merged, which say whether Quan or the agent is next. */
async function readSpecs(r, graphql) {
  const dirOf = (name) => (name.startsWith(FEATURE_BRANCH) ? name.slice(FEATURE_BRANCH.length) : lineOf(name)?.dir);
  const branches = r.refs.nodes.filter((b) => dirOf(b.name) && !b.associatedPullRequests.nodes.some((p) => p.state !== 'OPEN')).map((b) => b.name);
  if (!branches.length) return {};
  const [owner, repo] = r.nameWithOwner.split('/');
  const fields = branches.map((b, i) => `s${i}: object(expression: ${JSON.stringify(`refs/heads/${b}:docs/features/${dirOf(b)}/spec.md`)}) { ... on Blob { text } }`);
  const { repository } = await graphql(`query($owner: String!, $repo: String!) { repository(owner: $owner, name: $repo) { ${fields.join('\n')} } }`, { owner, repo });
  return Object.fromEntries(branches.map((b, i) => [b, repository[`s${i}`]?.text ?? null]));
}

export async function collectInbox({ graphql = ghGraphql, only = [], now = Date.now() } = {}) {
  let viewer;
  const repos = [];
  for (let after = null; ;) {
    const v = (await graphql(REPOS_QUERY, { after })).viewer;
    viewer = v.login;
    repos.push(...v.repositories.nodes.filter((r) => r.config).map((r) => r.nameWithOwner));
    if (!v.repositories.pageInfo.hasNextPage) break;
    after = v.repositories.pageInfo.endCursor;
  }
  const wanted = only.map((o) => o.toLowerCase());
  const chosen = only.length ? repos.filter((r) => wanted.includes(r.toLowerCase())) : repos;
  const missing = only.filter((o) => !chosen.some((r) => r.toLowerCase() === o.toLowerCase()));
  if (missing.length) throw Object.assign(new Error(`Not a repo of ${viewer} with a harness.json: ${missing.join(', ')}. The others are: ${repos.join(', ')}`), { unknownRepo: true });
  const parts = await Promise.all(chosen.map(async (name) => {
    const [owner, repo] = name.split('/');
    const { repository } = await graphql(REPO_QUERY, { owner, repo, me: viewer });
    return sortRepo(repository, viewer, await readSpecs(repository, graphql), now);
  }));
  return { repos: chosen, ...joinRepos(parts) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const only = [];
  while (args.length) {
    if (args[0] !== '--repo' || !args[1]) { console.error('usage: inbox.mjs [--repo owner/name]…'); process.exit(2); }
    only.push(args[1]);
    args.splice(0, 2);
  }
  try { console.log(JSON.stringify(await collectInbox({ only }), null, 2)); } catch (e) {
    console.log(JSON.stringify({ error: e.unknownRepo ? e.message : `GitHub could not be read, so nothing is known about what is waiting: ${String(e.stderr || e.message).trim().split('\n')[0]}` }));
    process.exitCode = 1;
  }
}
