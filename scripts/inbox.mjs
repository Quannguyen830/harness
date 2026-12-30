#!/usr/bin/env node
// What needs Quan in every repo of his that uses the harness (spec §4.13), read from GitHub. It changes nothing.
// Usage: node inbox.mjs [--repo owner/name]…
// Prints JSON { repos, needsQuan, unknown, merged, cleanup, working, ready, notes }; exit 1 with { error } when GitHub can't be read,
// so that an empty list always means that nothing is waiting.
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { FEATURE_BRANCH, RECENT_MINUTES, dependsOn, featureStep, isWorkBranch, prsWithComments, sortTickets } from './lib/state.mjs';

const DAY = 24 * 60 * 60 * 1000;
export const MERGED_DAYS = 7;
/** The reason that the agent wrote for Quan, from a ticket or a PR. */
const reasonIn = (body) => body?.match(/^\s*\*\*Waiting for Quan:\*\*[ \t]*(\S.*)$/m)?.[1].trim() ?? null;
const labelsOf = (x) => x.labels.nodes.map((l) => l.name);
const NEEDS = ['ask', 'question', 'gate-a'];

/**
 * One repo, sorted (pure). r = a `repository` of REPO_QUERY; specs = { <branch>: text of its spec }.
 * Every open PR, ticket and branch of Quan's ends up in exactly one group; what fits none is `unknown`, so nothing gets lost.
 * A ticket that is being worked on is shown as its PR or branch.
 */
export function sortRepo(r, viewer, specs = {}, now = Date.now()) {
  const repo = r.nameWithOwner;
  const out = { needsQuan: [], unknown: [], merged: [], cleanup: [], working: [], ready: [], notes: [] };
  const days = (at) => Math.floor((now - Date.parse(at)) / DAY);
  const recent = (at) => now - Date.parse(at) < RECENT_MINUTES * 60000;
  const add = (group, x) => out[group].push({ repo, ...x });

  const mine = r.open.nodes.filter((p) => p.author?.login === viewer);
  const others = r.open.nodes.length - mine.length;
  const branches = r.refs.nodes.filter((b) => b.name !== r.defaultBranchRef?.name);
  const tip = new Map(branches.map((b) => [b.name, b.target.committedDate]));
  const answers = new Map(prsWithComments({ viewer: { login: viewer }, repository: { pullRequests: r.open } }).map((p) => [p.number, p.count]));

  for (const p of mine) {
    const item = { type: 'pr', number: p.number, title: p.title, url: p.url, branch: p.headRefName, since: p.createdAt };
    const labelled = labelsOf(p).includes('needs-quan');
    const active = recent(tip.get(p.headRefName) ?? p.createdAt);
    const spec = specs[p.headRefName] ? featureStep({ branch: p.headRefName, spec: specs[p.headRefName], pr: { number: p.number } }) : null;
    if (answers.has(p.number)) add('ready', { ...item, reason: `${answers.get(p.number)} comment(s) from Quan that the agent has not answered.` });
    else if (labelled && reasonIn(p.body)) add('needsQuan', { ...item, blocks: true, reason: reasonIn(p.body) });
    else if (labelled) add('unknown', { ...item, reason: 'Labelled needs-quan, but its body does not say why.' });
    else if (spec && NEEDS.includes(spec.step)) add('needsQuan', { ...item, type: 'spec', blocks: true, reason: spec.reason });
    else if (active) add('working', { ...item, reason: 'A commit within the last hour.' });
    else add('unknown', { ...item, reason: spec?.reason ?? (!isWorkBranch(p.headRefName) ? 'Not made by the harness workflow, and nothing says whom it waits for.' : p.isDraft ? 'A draft that nobody is working on.' : 'Ready, but neither merged nor marked for Quan.') });
  }

  const openHeads = new Set(mine.map((p) => p.headRefName));
  for (const b of branches) {
    if (openHeads.has(b.name)) continue;
    const prs = b.associatedPullRequests.nodes;
    if (prs.some((p) => p.state === 'OPEN')) continue; // somebody else's PR
    const item = { type: 'branch', branch: b.name, since: b.target.committedDate };
    const merged = prs.find((p) => p.state === 'MERGED' && p.headRefOid === b.target.oid);
    const closed = prs.find((p) => p.state === 'CLOSED' && p.headRefOid === b.target.oid);
    const spec = !prs.length && specs[b.name] ? featureStep({ branch: b.name, spec: specs[b.name], pr: null }) : null;
    if (merged) add('cleanup', { ...item, reason: `PR #${merged.number} is merged.` });
    else if (closed) add('cleanup', { ...item, unmerged: true, reason: `PR #${closed.number} was closed without a merge: deleting the branch drops its work.` });
    else if (recent(b.target.committedDate)) add('working', { ...item, reason: 'A commit within the last hour.' });
    else if (spec && NEEDS.includes(spec.step)) add('needsQuan', { ...item, type: 'spec', blocks: true, reason: spec.reason });
    else add('unknown', { ...item, reason: prs.length ? `Has commits that are not in PR #${prs[0].number}.` : `No PR; the last commit is ${days(b.target.committedDate)} day(s) old.` });
  }

  const tickets = r.issues.nodes.map((t) => ({ ...t, labels: labelsOf(t) }));
  const heads = branches.map((b) => b.name);
  const inWork = heads.filter((h) => openHeads.has(h) || !r.refs.nodes.find((b) => b.name === h).associatedPullRequests.nodes.length);
  const started = [...heads, ...r.done.nodes.map((p) => p.headRefName)];
  const sorted = sortTickets(tickets, started, [...inWork, ...openHeads], r.open.nodes.map((p) => p.number));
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
  for (const [what, c] of [['open PRs', r.open], ['tickets', r.issues], ['branches', r.refs]]) if (c.totalCount > c.nodes.length) out.notes.push(`${repo}: only ${c.nodes.length} of ${c.totalCount} ${what} were read.`);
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
  nameWithOwner defaultBranchRef { name }
  open: pullRequests(states: OPEN, last: 50) { totalCount nodes {
    number title url body createdAt isDraft headRefName author { login } labels(first: 20) { nodes { name } }
    comments(last: 50) { nodes { body createdAt author { login } } }
    reviews(last: 50) { nodes { state body submittedAt author { login } } }
    reviewThreads(last: 50) { nodes { comments(last: 20) { nodes { body createdAt path author { login } } } } } } }
  done: pullRequests(states: [MERGED, CLOSED], first: 100, orderBy: { field: UPDATED_AT, direction: DESC }) { nodes { number title url body state mergedAt headRefName author { login } } }
  issues(states: OPEN, first: 100, filterBy: { createdBy: $me }) { totalCount nodes { number title url body createdAt labels(first: 20) { nodes { name } } } }
  refs(refPrefix: "refs/heads/", first: 100) { totalCount nodes { name target { oid ... on Commit { committedDate } }
    associatedPullRequests(first: 5, orderBy: { field: CREATED_AT, direction: DESC }) { nodes { number state headRefOid } } } }
} }`;

const ghGraphql = async (query, vars = {}) => {
  const args = ['api', 'graphql', '-f', `query=${query}`, ...Object.entries(vars).filter(([, v]) => v != null).flatMap(([k, v]) => ['-f', `${k}=${v}`])];
  const { stdout } = await promisify(execFile)('gh', args, { encoding: 'utf8', timeout: 45000, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, GH_PROMPT_DISABLED: '1' } });
  return JSON.parse(stdout).data;
};

/** The specs on `feature/` branches that aren't merged, which say whether Quan or the agent is next. */
async function readSpecs(r, graphql) {
  const branches = r.refs.nodes.filter((b) => b.name.startsWith(FEATURE_BRANCH) && !b.associatedPullRequests.nodes.some((p) => p.state !== 'OPEN')).map((b) => b.name);
  if (!branches.length) return {};
  const [owner, repo] = r.nameWithOwner.split('/');
  const fields = branches.map((b, i) => `s${i}: object(expression: ${JSON.stringify(`refs/heads/${b}:docs/features/${b.slice(FEATURE_BRANCH.length)}/spec.md`)}) { ... on Blob { text } }`);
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
  const missing = only.filter((o) => !repos.includes(o));
  if (missing.length) throw new Error(`not a repo of ${viewer} with a harness.json: ${missing.join(', ')}`);
  const chosen = only.length ? repos.filter((r) => only.includes(r)) : repos;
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
    console.log(JSON.stringify({ error: `GitHub could not be read, so nothing is known about what is waiting: ${String(e.stderr || e.message).trim().split('\n')[0]}` }));
    process.exitCode = 1;
  }
}
