// Project state for /next (spec §4.2): one branch + one PR per piece of work, several open at once.
// Full lane: `feature/<NNN-slug>` holds the spec until Quan approves it, then `build/<NNN-slug>/t<n>` one `Done when` line each.
// Auto lane: `auto/<playbook>/<slug>` without a spec (spec §4.11).
// `decide` and `featureStep` are pure; `collectFacts` reads git and GitHub.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

export const QUESTION_RE = /^>\s*QUESTION\b/m;
export const WIREFRAMES_RE = /^>\s*Wireframes:\s*(\w+)/im;
export const TASK_RE = /^- \[( |x|X)\] (T\d+):\s*(.*)$/;
export const FEATURE_BRANCH = 'feature/';
export const BUILD_BRANCH = 'build/';
export const AUTO_BRANCH = 'auto/';
export const TICKET_TYPES = ['feature', 'bug-fix', 'refactoring', 'full'];
export const MAX_WAITING_PRS = 3;
export const RECENT_MINUTES = 60; // a branch with a commit this fresh may still have a session at work on it
export const isWorkBranch = (name) => [FEATURE_BRANCH, BUILD_BRANCH, AUTO_BRANCH].some((p) => (name ?? '').startsWith(p));

export function parseStatus(text) {
  return text?.match(/^>?\s*Status:\s*(\w+)/im)?.[1]?.toLowerCase() ?? null;
}

export function parseTasks(text) {
  const tasks = [];
  for (const line of (text ?? '').split(/\r?\n/)) {
    const m = line.match(TASK_RE);
    if (!m) continue;
    tasks.push({
      id: m[2],
      done: m[1].toLowerCase() === 'x',
      title: m[3].replace(/\s*\((covers|after|screens):[^)]*\)|\s*\(try\)/g, '').trim(),
      tryout: /\(try\)/.test(m[3]),
      screens: m[3].match(/\(screens:\s*([^)]*)\)/)?.[1]?.split(/[,\s]+/).filter(Boolean) ?? [],
    });
  }
  return tasks;
}

export function isHarnessComment(body) {
  return /^\s*\[harness\]/.test(body ?? '');
}

// ---------- per-feature and global decisions (pure) ----------

const WORK = ['feedback', 'merge', 'auto', 'build', 'wireframe', 'spec'];
const NEEDS_QUAN = ['question', 'ask', 'gate-a', 'gate-b']; // gate-b: a PR Quan reviews before the merge (label needs-quan)
const RANK = [...WORK, ...NEEDS_QUAN];

const toWaiting = ({ step, feature, reason, pr }) => ({ step, feature, reason, pr: pr?.url });

/** A ready PR waits for Quan only when it is labelled needs-quan; any other one is the agent's to finish (skills/auto/merging.md). */
const readyStep = (pr, line = '') => (pr.needsQuan
  ? { step: 'gate-b', reason: `PR #${pr.number}${line} waits for Quan's review: its first lines say why.` }
  : { step: 'merge', reason: `PR #${pr.number}${line} is ready: merge it, or label it needs-quan when Quan reviews it first.` });

/** An `auto/` branch has no docs to read: its name, its first commit and its PR are its whole state. */
function autoStep({ branch, pr }) {
  if (!pr) return { step: 'auto', reason: `${branch} has no PR yet: finish the work, have it checked and open the PR.` };
  if (pr.isDraft) return { step: 'auto', reason: `PR #${pr.number} is still a draft: have it checked and mark it ready.` };
  if (pr.conflicting) return { step: 'auto', reason: `PR #${pr.number} conflicts with master: rebase, check again and push.` };
  return readyStep(pr);
}

/** `build/<dir>/t<n>` builds line T<n>; a second try gets a suffix (`t2-2`). Returns { dir, line } or null. */
export function lineOf(branch) {
  const m = branch?.match(/^build\/([^/]+)\/t(\d+)(?:-[^/]+)?$/i);
  return m ? { dir: m[1], line: `T${m[2]}` } : null;
}

/** The step of an approved feature: its spec is on master and each `Done when` line is one PR, merged before the next starts. */
function buildStep({ dir, spec, builds = [], waits = {} }) {
  const [open] = builds.filter((b) => !b.pr || b.pr.state !== 'MERGED' && b.pr.state !== 'CLOSED');
  if (open) {
    const { line, branch, pr } = open;
    const at = { line, branch, pr: pr ?? undefined, lastCommitAt: open.lastCommitAt };
    if (!pr?.unansweredAt && QUESTION_RE.test(open.spec ?? '')) return { step: 'question', ...at, reason: `A > QUESTION block about ${line} is waiting for Quan.` };
    if (!pr) return { step: 'build', ...at, reason: `${branch} has no PR yet: finish ${line}, have it checked and open the PR.` };
    if (pr.unansweredAt) return { step: 'feedback', ...at, reason: `PR #${pr.number} has a comment without a [harness] reply.` };
    if (pr.isDraft) return { step: 'build', ...at, reason: `PR #${pr.number} (${line}) is still a draft: have it checked and mark it ready.` };
    if (pr.conflicting) return { step: 'build', ...at, reason: `PR #${pr.number} (${line}) conflicts with master: rebase, check again and push.` };
    return { ...at, ...readyStep(pr, ` (${line})`) };
  }
  const next = parseTasks(spec).find((t) => !t.done && !waits[t.id]);
  if (!next) return null; // finished, or what is left waits for a ticket
  const tries = builds.filter((b) => b.line === next.id);
  const last = tries.sort((a, b) => b.pr.number - a.pr.number)[0]?.pr;
  const start = `${BUILD_BRANCH}${dir}/${next.id.toLowerCase()}${tries.length ? `-${tries.length + 1}` : ''}`;
  if (last?.state === 'CLOSED') return { step: 'question', line: next.id, start, pr: last, reason: `PR #${last.number} for ${next.id} was closed without a merge: ask Quan what was wrong before building it again.` };
  if (waits.all) return null; // Quan is trying the first part
  return { step: 'build', line: next.id, start, reason: `Spec approved; the next line to build is ${next.id}: ${next.title}${last ? ` (PR #${last.number} was merged without ticking it)` : ''}` };
}

/**
 * feature = { dir, branch, spec, pr: { number, url, isDraft, conflicting, needsQuan, unansweredAt } | null }
 * An Auto change has the same shape with a branch under `auto/` and no spec.
 * An approved feature is { dir, spec, onMaster: true, builds: [{ line, branch, pr, spec }], waits: { T6: <ticket>, all: <ticket> } }.
 * returns { step, reason, ... }, or null when an approved feature leaves nothing to do
 */
export function featureStep(f) {
  if (f.onMaster) return buildStep(f);
  const pr = f.pr;
  if (pr?.unansweredAt) return { step: 'feedback', reason: `PR #${pr.number} has a comment without a [harness] reply.` };
  if (f.branch.startsWith(AUTO_BRANCH)) return autoStep(f);
  const status = parseStatus(f.spec);
  if (!f.spec || status === 'asking') return { step: 'ask', reason: 'Quan has choices to settle before the spec can be finished.' };
  if (QUESTION_RE.test(f.spec)) return { step: 'question', reason: 'A > QUESTION block is waiting for Quan.' };
  if (!pr) return { step: 'spec', reason: 'Spec written but no draft PR yet: finish it by opening one.' };
  if (f.spec.match(WIREFRAMES_RE)?.[1]?.toLowerCase() === 'pending') return { step: 'wireframe', reason: 'The spec has new or layout screens without a wireframe; draw them before Gate A.' };
  if (status !== 'approved') return { step: 'gate-a', reason: `Spec waits for approval on draft PR #${pr.number} (say or comment "approved").` };
  return { step: 'spec', reason: `Quan approved the spec: merge its PR #${pr.number}, so that the first line can be built from master.` };
}

/** The ticket an `auto/<playbook>/issue-<n>-<slug>` branch works on, or null. */
export function ticketOf(branch) {
  const n = branch?.match(/^auto\/(?:[^/]+\/)?issue-(\d+)(?:-|$)/)?.[1];
  return n ? Number(n) : null;
}

/** The issues and PRs a ticket's `Depends on #<n>` line names. */
export function dependsOn(body) {
  return [...(body ?? '').matchAll(/^\W*Depends on\b(.*)$/gim)].flatMap((m) => [...m[1].matchAll(/#(\d+)/g)].map((n) => Number(n[1])));
}

/**
 * Spec lines that wait for Quan: { <dir>: { T6: <ticket number> } }, from the `Spec line: <dir>/T<n>` line of open needs-quan tickets.
 * `Try first: <dir>` holds every line that is left, as `all`, until Quan has tried the first part.
 */
export function waitingLines(tickets) {
  const out = {};
  for (const t of tickets.filter((x) => x.labels.includes('needs-quan'))) {
    for (const [, dir, line] of (t.body ?? '').matchAll(/^\W*Spec line:\W*([\w-]+)\/(T\d+)\b/gim)) (out[dir] ??= {})[line.toUpperCase()] = t.number;
    for (const [, dir] of (t.body ?? '').matchAll(/^\W*Try first:\W*([\w-]+)/gim)) (out[dir] ??= {}).all = t.number;
  }
  return out;
}

/**
 * Split Quan's open tickets into what an agent can start and what waits for him, oldest first.
 * ticket = { number, title, url, body, labels: [name] }; startedBranches = every work branch, its PR open or closed.
 * unmergedPrs = numbers of PRs that are open or were closed without a merge; a ticket that depends on one, or on an open ticket, waits.
 */
export function sortTickets(tickets, startedBranches, openBranches, unmergedPrs = []) {
  const unmet = new Set([...unmergedPrs, ...tickets.map((t) => t.number)]);
  const started = new Set(startedBranches.map(ticketOf));
  const open = new Set(openBranches.map(ticketOf));
  const ready = [];
  const waiting = [];
  for (const t of [...tickets].sort((a, b) => a.number - b.number)) {
    const needsQuan = t.labels.includes('needs-quan');
    if (open.has(t.number) || !(needsQuan || t.labels.includes('ready-for-agent'))) continue;
    const types = t.labels.filter((l) => TICKET_TYPES.includes(l));
    const blocker = dependsOn(t.body).find((n) => n !== t.number && unmet.has(n));
    const wait = (reason, why) => waiting.push({ step: 'ticket', issue: t.number, title: t.title, url: t.url, reason, ...(why ? { why } : {}) });
    if (needsQuan) wait(types.includes('full') ? 'Full lane: Quan has to settle it first.' : 'Labelled needs-quan: the issue says what is missing.');
    else if (types.length !== 1 || types[0] === 'full') wait('Labels are wrong: ready-for-agent needs exactly one of feature, bug-fix, refactoring.');
    else if (started.has(t.number)) wait('Its PR was closed or merged, but the ticket is still open.');
    else if (blocker) wait(`Depends on #${blocker}, which is still open or was closed without a merge.`, 'depends');
    else ready.push({ ...t, playbook: types[0] });
  }
  return { ready, waiting };
}

/** One step per open piece of work, oldest first. `recentCommit` marks a branch that another session may still be working on. */
function stepsOf(facts) {
  const now = facts.now ?? Date.now();
  return (facts.features ?? []).flatMap((f, i) => {
    const s = featureStep(f);
    if (!s) return [];
    const { lastCommitAt, ...step } = { feature: f.dir, branch: f.branch, playbook: f.playbook, request: f.request, pr: f.pr ?? undefined, lastCommitAt: f.lastCommitAt, ...s, order: i };
    const minutes = lastCommitAt ? Math.max(0, Math.floor((now - lastCommitAt) / 60000)) : Infinity;
    return [minutes < RECENT_MINUTES ? { ...step, recentCommit: `${minutes} min ago` } : step];
  });
}

/** `{ busy }`: the other work that a session seems to be doing right now, or `{}`. One piece at a time per project. */
function busyWith(steps, chosen) {
  const busy = steps.filter((s) => s !== chosen && s.recentCommit && WORK.includes(s.step)).map(({ feature, branch, recentCommit }) => ({ feature, branch, recentCommit }));
  return busy.length ? { busy } : {};
}

/**
 * facts = {
 *   harnessProject, idea, branch, otherDocs: [text],
 *   features: [feature] (open features only, oldest first; lastCommitAt = when the branch got its own last commit, in ms),
 *   now: ms (default: the clock),
 *   tickets: { ready: [ticket], waiting: [item] } (Quan's open issues, see sortTickets),
 *   staleBranch: string|null (current branch is a merged/closed feature branch),
 *   ghError: string|null (GitHub could not be read, so PR state is unknown)
 * }
 */
export function decide(facts) {
  if (!facts.harnessProject) {
    return { step: 'init', reason: 'No harness.json here. Run scripts/init-project.mjs in this repo first.' };
  }
  const cleanup = facts.staleBranch ? `You are on ${facts.staleBranch}, which is already merged or closed: run "git checkout master" and "git pull" first (in a worktree: "git switch --detach origin/master").` : undefined;
  const withCleanup = (r) => (cleanup ? { ...r, cleanup } : r);
  const steps = stepsOf(facts);
  if (facts.idea) return withCleanup({ step: 'route', reason: 'New request: pick its row in the table.', idea: facts.idea, ...busyWith(steps) });

  if (facts.ghError) {
    return withCleanup({ step: 'blocked', kind: 'blocked', reason: `GitHub could not be read (${facts.ghError}). PR state is unknown, so no step is safe: check "gh auth status" and the network, then rerun /next.` });
  }
  if ((facts.otherDocs ?? []).some((d) => QUESTION_RE.test(d))) {
    return withCleanup({ step: 'question', reason: 'A > QUESTION block in docs/product.md or docs/decisions.md is waiting for Quan.' });
  }
  const tickets = facts.tickets ?? { ready: [], waiting: [] };
  const [ticket] = tickets.ready;
  const prsWaiting = steps.filter((s) => s.pr && NEEDS_QUAN.includes(s.step)).length;
  if (ticket && !steps.some((s) => WORK.includes(s.step)) && prsWaiting < MAX_WAITING_PRS) {
    const waiting = [...steps.map(toWaiting), ...tickets.waiting];
    return withCleanup({
      step: 'ticket', kind: 'work', issue: ticket.number, title: ticket.title, playbook: ticket.playbook, url: ticket.url,
      reason: `No open work is left to do alone; #${ticket.number} is the oldest ready ticket.`,
      ...(waiting.length ? { waiting } : {}),
    });
  }
  if (!steps.length) {
    return withCleanup({ step: 'idle', reason: 'Nothing is open. Start with /next <request>.', ...(tickets.waiting.length ? { waiting: tickets.waiting } : {}) });
  }

  steps.sort((a, b) => RANK.indexOf(a.step) - RANK.indexOf(b.step) || a.order - b.order);
  const [chosen] = steps;
  const waiting = [...steps.filter((s) => s !== chosen && NEEDS_QUAN.includes(s.step)).map(toWaiting), ...tickets.waiting];
  const { order, ...result } = { ...chosen, ...busyWith(steps, chosen) };
  if (waiting.length) result.waiting = waiting;
  result.kind = WORK.includes(chosen.step) ? 'work' : 'needs-quan';
  if (ticket && result.kind === 'needs-quan') result.reason += ` The backlog is paused (${tickets.ready.length} ready): ${prsWaiting} PRs wait for Quan, the limit is ${MAX_WAITING_PRS}.`;
  return withCleanup(result);
}

// ---------- GitHub feedback helpers (pure) ----------

/** Normalise a PR's reviews, conversation comments and inline comments into feedback items (harness replies excluded). */
export function feedbackItems(pr, inline = []) {
  return [
    ...(pr.reviews ?? []).filter((r) => r.state !== 'APPROVED' || r.body)
      .map((r) => ({ kind: `review:${r.state}`, at: r.submittedAt, author: r.author?.login, body: r.body ?? '' })),
    ...(pr.comments ?? []).map((c) => ({ kind: 'comment', at: c.createdAt, author: c.author?.login, body: c.body ?? '' })),
    ...inline.map((c) => ({ kind: 'inline', at: c.created_at, author: c.user?.login, body: c.body ?? '', path: c.path, line: c.line ?? c.original_line })),
  ].filter((f) => f.at && f.body.trim() && !isHarnessComment(f.body)).sort((a, b) => (a.at < b.at ? -1 : 1));
}

export function lastHarnessReplyAt(pr, inline = []) {
  const times = [
    ...(pr.comments ?? []).filter((c) => isHarnessComment(c.body)).map((c) => c.createdAt),
    ...inline.filter((c) => isHarnessComment(c.body)).map((c) => c.created_at),
  ].filter(Boolean).sort();
  return times.at(-1) ?? null;
}

/** Feedback items posted after the last [harness] reply. */
export function unanswered(pr, inline = []) {
  const since = lastHarnessReplyAt(pr, inline);
  return feedbackItems(pr, inline).filter((f) => !since || f.at > since);
}

/** Keep only what `login` wrote. On a public repo anyone can comment, and that text would reach an agent. */
export function writtenBy(login, pr, inline = []) {
  const mine = (c) => c.author?.login === login;
  return [{ ...pr, comments: (pr.comments ?? []).filter(mine), reviews: (pr.reviews ?? []).filter(mine) }, inline.filter((c) => c.user?.login === login)];
}

/** From the answer to OPEN_PRS_QUERY: Quan's own open PRs that hold a comment of his without a [harness] reply after it. */
export function prsWithComments({ viewer, repository }) {
  return repository.pullRequests.nodes.filter((p) => p.author?.login === viewer.login).flatMap((p) => {
    const inline = p.reviewThreads.nodes.flatMap((t) => t.comments.nodes).map((c) => ({ body: c.body, created_at: c.createdAt, user: c.author, path: c.path }));
    const count = unanswered(...writtenBy(viewer.login, { comments: p.comments.nodes, reviews: p.reviews.nodes }, inline)).length;
    return count ? [{ number: p.number, title: p.title, url: p.url, count }] : [];
  });
}

// ---------- impure side ----------

const git = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
const tryGit = (root, args) => { try { return git(root, args); } catch { return null; } };
const gh = (root, args) => execFileSync('gh', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const readIf = (p) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null);
const PR_FIELDS = 'number,title,headRefName,url,state,isDraft,mergeable,labels,reviews,comments';

function inlineComments(root, number) {
  const nameWithOwner = gh(root, ['repo', 'view', '--json', 'nameWithOwner', '--jq', '.nameWithOwner']).trim();
  return JSON.parse(gh(root, ['api', `repos/${nameWithOwner}/pulls/${number}/comments`]));
}

const viewerLogin = (root) => gh(root, ['api', 'user', '--jq', '.login']).trim();

const OPEN_PRS_QUERY = `query($owner: String!, $repo: String!) {
  viewer { login }
  repository(owner: $owner, name: $repo) { pullRequests(states: OPEN, last: 50) { nodes {
    number title url author { login }
    comments(last: 50) { nodes { body createdAt author { login } } }
    reviews(last: 50) { nodes { state body submittedAt author { login } } }
    reviewThreads(last: 50) { nodes { comments(last: 20) { nodes { body createdAt path author { login } } } } }
  } } }
}`;

/** PRs that wait for an answer, in one quick call for the start of a session. Throws when GitHub can't be read. */
export function fetchPrsWithComments(root, { timeout = 8000 } = {}) {
  const out = execFileSync('gh', ['api', 'graphql', '-F', 'owner={owner}', '-F', 'repo={repo}', '-f', `query=${OPEN_PRS_QUERY}`],
    { cwd: root, encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, GH_PROMPT_DISABLED: '1' } });
  return prsWithComments(JSON.parse(out).data);
}

/** All of Quan's PRs, normalised; a stranger's PR is none of ours, whatever its branch is called. Comments are read on work branches only: { number, url, headRefName, state, isDraft, conflicting, needsQuan, unansweredAt }. */
export function collectGitHub(root) {
  const prs = JSON.parse(gh(root, ['pr', 'list', '--state', 'all', '--author', '@me', '--limit', '200', '--json', PR_FIELDS]));
  const live = (p) => p.state === 'OPEN' && isWorkBranch(p.headRefName);
  const login = prs.some(live) ? viewerLogin(root) : null;
  return prs.map((p) => {
    const open = live(p) ? unanswered(...writtenBy(login, p, inlineComments(root, p.number))) : [];
    return { number: p.number, url: p.url, title: p.title, headRefName: p.headRefName, state: p.state, isDraft: p.isDraft, conflicting: p.mergeable === 'CONFLICTING', needsQuan: (p.labels ?? []).some((l) => l.name === 'needs-quan'), unansweredAt: open.at(-1)?.at ?? null };
  });
}

/** Open issues written by Quan (the signed-in gh user). On a public repo anyone can open one, and its text would reach an agent. */
export function collectTickets(root) {
  try {
    return JSON.parse(gh(root, ['issue', 'list', '--state', 'open', '--author', '@me', '--limit', '200', '--json', 'number,title,url,labels,body']))
      .map((t) => ({ ...t, labels: t.labels.map((l) => l.name) }));
  } catch (e) {
    if (/disabled issues/.test(String(e.stderr ?? e.message))) return [];
    throw e;
  }
}

/** Quan's unanswered feedback on one PR, for the feedback gear. */
export function fetchUnaddressed(root, number) {
  const p = JSON.parse(gh(root, ['pr', 'view', String(number), '--json', PR_FIELDS]));
  const items = unanswered(...writtenBy(viewerLogin(root), p, inlineComments(root, number)));
  return { number: p.number, title: p.title, url: p.url, branch: p.headRefName, isDraft: p.isDraft, items };
}

function workBranches(root) {
  const refs = [FEATURE_BRANCH, BUILD_BRANCH, AUTO_BRANCH].flatMap((p) => [`refs/heads/${p}`, `refs/remotes/origin/${p}`]);
  const out = tryGit(root, ['for-each-ref', '--format=%(refname:short)', ...refs]) ?? '';
  const names = new Set(out.split('\n').filter(Boolean).map((r) => r.replace(/^origin\//, '')));
  return [...names].sort();
}

/** Approved features: their spec is on master. A spec marked done or dropped is left alone. */
function featuresOnMaster(root) {
  const ref = ['origin/master', 'master'].find((r) => tryGit(root, ['rev-parse', '--verify', '-q', r]) !== null);
  if (!ref) return new Map();
  const files = (tryGit(root, ['ls-tree', '-r', '--name-only', ref, 'docs/features/']) ?? '').split('\n');
  const dirs = files.map((f) => f.match(/^docs\/features\/([^/]+)\/spec\.md$/)?.[1]).filter(Boolean);
  return new Map(dirs.map((dir) => [dir, tryGit(root, ['show', `${ref}:docs/features/${dir}/spec.md`]) ?? '']));
}

const specMeta = (spec) => ({
  playbook: spec?.match(/^>\s*Playbook:\s*([a-z-]+)/m)?.[1],
  request: spec?.match(/^>\s*Request:\s*(.+)$/m)?.[1].trim(),
});

function readFromBranch(root, branch, rel, current) {
  if (branch === current) return readIf(path.join(root, rel));
  for (const ref of [branch, `origin/${branch}`]) {
    const t = tryGit(root, ['show', `${ref}:${rel}`]);
    if (t !== null) return t;
  }
  return null;
}

/** When a branch got its own last commit, in ms: commits that are already on master don't count. */
function lastCommitAt(root, branch) {
  const bases = ['origin/master', 'master'].filter((b) => tryGit(root, ['rev-parse', '--verify', '-q', b]) !== null);
  const times = [branch, `origin/${branch}`].map((ref) => Number(tryGit(root, ['log', '-1', '--format=%ct', ref, '--not', ...bases, '--']) ?? 0));
  return Math.max(...times) * 1000 || undefined;
}

/** How an `auto/<playbook>/<slug>` branch was started: the playbook from its name, Quan's request from its first commit. */
function autoStart(root, branch) {
  const [playbook, slug] = branch.slice(AUTO_BRANCH.length).split('/');
  const bases = ['origin/master', 'master'].filter((b) => tryGit(root, ['rev-parse', '--verify', '-q', b]) !== null);
  const log = [branch, `origin/${branch}`].map((ref) => tryGit(root, ['log', '--reverse', '--format=%B', ref, '--not', ...bases])).find((t) => t !== null);
  return { playbook: slug ? playbook : undefined, request: log?.match(/^Request: (.+)$/m)?.[1] };
}

export function collectFacts(root, { idea = null, github = collectGitHub, issues = () => [], fetch = true } = {}) {
  const facts = { harnessProject: fs.existsSync(path.join(root, 'harness.json')), idea, features: [], otherDocs: [], ghError: null, staleBranch: null };
  if (fetch && tryGit(root, ['remote'])) {
    try { execFileSync('git', ['fetch', '-q', '--prune', 'origin'], { cwd: root, stdio: 'ignore', timeout: 20000 }); } catch { /* offline */ }
  }
  facts.branch = tryGit(root, ['branch', '--show-current']) ?? '';
  let prs = [];
  let tickets = [];
  try { prs = github(root); tickets = issues(root); } catch (e) { facts.ghError = String(e.message ?? e).split('\n')[0]; }

  const closed = new Set(prs.filter((p) => p.state !== 'OPEN').map((p) => p.headRefName));
  const openPr = new Map(prs.filter((p) => p.state === 'OPEN').map((p) => [p.headRefName, p]));
  if (isWorkBranch(facts.branch) && closed.has(facts.branch) && !openPr.has(facts.branch)) facts.staleBranch = facts.branch;

  const branches = new Set([...workBranches(root), ...[...openPr.keys()].filter(isWorkBranch)]);
  const approved = featuresOnMaster(root);
  const waits = waitingLines(tickets);
  const builds = new Map(); // dir → every branch that builds one of its lines, its PR open or closed
  for (const branch of new Set([...branches, ...closed])) {
    const at = lineOf(branch);
    if (!at) continue;
    const pr = openPr.get(branch) ?? prs.filter((p) => p.headRefName === branch).sort((a, b) => b.number - a.number)[0] ?? null;
    const spec = pr && pr.state !== 'OPEN' ? null : readFromBranch(root, branch, `docs/features/${at.dir}/spec.md`, facts.branch);
    builds.set(at.dir, [...(builds.get(at.dir) ?? []), { line: at.line, branch, pr, spec, lastCommitAt: pr && pr.state !== 'OPEN' ? undefined : lastCommitAt(root, branch) }]);
  }
  for (const [dir, spec] of approved) {
    if (['done', 'dropped'].includes(parseStatus(spec))) continue;
    facts.features.push({ dir, spec, onMaster: true, builds: builds.get(dir) ?? [], waits: waits[dir] ?? {}, ...specMeta(spec), pr: null });
  }
  for (const branch of [...branches].sort()) {
    if (closed.has(branch) && !openPr.has(branch)) continue;
    if (branch.startsWith(AUTO_BRANCH)) {
      facts.features.push({ dir: branch.slice(AUTO_BRANCH.length), branch, spec: null, pr: openPr.get(branch) ?? null, lastCommitAt: lastCommitAt(root, branch), ...autoStart(root, branch) });
      continue;
    }
    if (branch.startsWith(BUILD_BRANCH)) continue;
    const dir = branch.slice(FEATURE_BRANCH.length);
    if (approved.has(dir) && !openPr.has(branch)) continue; // its spec PR is merged
    const spec = readFromBranch(root, branch, `docs/features/${dir}/spec.md`, facts.branch);
    facts.features.push({
      dir, branch, spec, ...specMeta(spec),
      pr: openPr.get(branch) ?? null,
      lastCommitAt: lastCommitAt(root, branch),
    });
  }
  facts.tickets = sortTickets(tickets, [...branches, ...prs.map((p) => p.headRefName)], facts.features.map((f) => f.branch), prs.filter((p) => p.state !== 'MERGED').map((p) => p.number));
  for (const f of ['product.md', 'decisions.md']) {
    const t = readIf(path.join(root, 'docs', f));
    if (t) facts.otherDocs.push(t);
  }
  return facts;
}
