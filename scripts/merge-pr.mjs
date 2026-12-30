#!/usr/bin/env node
// The only way an agent merges a PR with code (spec §4.4). Decides from the kinds of change whether Quan reviews it first;
// if not, checks everything a machine can check and squash-merges it. The kinds are explained in skills/auto/merging.md.
// Usage: node merge-pr.mjs <number> --builder <kinds|none> --verifier <kinds|none> --verdict <PASS|PASS+NOTES|FAIL> --checked <sha> [--approved]
//   Docs only (nothing outside docs/ and *.md at the root): --builder is enough.
//   --approved: Quan himself said to merge this PR. It skips the level and the verdict, nothing else.
// Run it in the PR's checkout. Prints JSON { action: merged | waits | refused, level, reasons }; exit 0, 0, 1.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fetchUnaddressed } from './lib/state.mjs';

/** Quan reviews the PR before the merge if one of these fits. */
export const FIRST = ['data', 'access', 'money', 'outside', 'api', 'costly-choice', 'unchecked', 'unsure'];
/** The PR is merged; Quan sees it when he likes. */
export const LATER = ['visible', 'choice'];
export const WAIT_PARTS = ['**Waiting for Quan:**', '**Read closely:**', '**If it is wrong:**'];

export function parseKinds(text) {
  const kinds = (text ?? '').split(/[,\s]+/).filter((k) => k && k !== 'none');
  const unknown = kinds.filter((k) => ![...FIRST, ...LATER].includes(k));
  if (unknown.length) throw new Error(`unknown kind: ${unknown.join(', ')} (use none, ${[...FIRST, ...LATER].join(', ')})`);
  return kinds;
}

/** The higher level of what the builder and the verifier found. */
export function levelFor(...found) {
  const kinds = [...FIRST, ...LATER].filter((k) => found.some((f) => f.includes(k)));
  const level = kinds.some((k) => FIRST.includes(k)) ? 'first' : kinds.length ? 'later' : 'none';
  return { level, kinds, line: `Review: ${level}${kinds.length ? ` (${kinds.join(', ')})` : ''}` };
}

/** Put the `Review:` line in a PR body, replacing an older one; the inbox reads it there. */
export function withReviewLine(body, line) {
  const rest = (body ?? '').replace(/^Review: (first|later|none)\b.*\r?\n?/gm, '').trimEnd();
  const at = rest.lastIndexOf('🤖 Generated with');
  return at >= 0 ? `${rest.slice(0, at)}${line}\n\n${rest.slice(at)}\n` : `${rest}\n\n${line}\n`;
}

/** A diff without what a rebase changes (line numbers, blob ids), so that two versions of one change can be compared. */
export const normalDiff = (diff) => diff.split('\n').filter((l) => !/^index [0-9a-f]+\.\.[0-9a-f]+/.test(l)).map((l) => l.replace(/^@@ .*$/, '@@')).join('\n');

/**
 * What to do, from facts (pure). `reasons` say why it waits or what has to be fixed first.
 * facts = { harnessProject, pr, viewer, branch, head, clean, upToDate, codeChanged, checkedSame, builder, verifier, verdict, approved, unanswered, verify }
 */
export function mergeDecision(f) {
  const { pr } = f;
  const refuse = (reasons, level) => ({ action: 'refused', level, reasons });
  if (!f.harnessProject) return refuse(['No harness.json here: Quan merges in this repo.']);
  const wrong = [
    pr.state !== 'OPEN' && `PR #${pr.number} is ${pr.state.toLowerCase()}.`,
    pr.author !== f.viewer && 'Somebody else opened this PR.',
    pr.base !== 'master' && `It goes to ${pr.base}, not master.`,
    !/^(auto|build)\//.test(pr.branch) && `${pr.branch} is not an auto/ or build/ branch. A spec PR is merged by harness:spec once Quan approves it.`,
  ].filter(Boolean);
  if (wrong.length) return refuse(wrong);

  if (!f.builder && !f.approved) return refuse(['Say what kind of change it is: --builder <kinds|none>.']);
  if (f.codeChanged && !f.verifier && !f.approved) return refuse(['The change has code: the verifier has to name its kinds too (--verifier <kinds|none>).']);
  const passed = !f.codeChanged || /^PASS(\+NOTES)?$/.test(f.verdict ?? '');
  const { level, kinds, line } = levelFor(f.builder ?? [], f.verifier ?? [], passed || f.approved ? [] : ['unchecked']);
  if (!f.approved && (level === 'first' || pr.needsQuan)) {
    const reasons = [level === 'first' ? `Quan reviews it first: ${kinds.filter((k) => FIRST.includes(k)).join(', ')}.` : 'It already waits for Quan (needs-quan), and only he ends that.'];
    const missing = WAIT_PARTS.filter((p) => !(pr.body ?? '').includes(p));
    if (missing.length) reasons.push(`The body has no ${missing.join(', ')}: add what is missing.`);
    return { action: 'waits', level: 'first', line: level === 'first' ? line : undefined, reasons };
  }

  const open = [
    pr.isDraft && 'It is a draft: finish it and mark it ready.',
    f.unanswered > 0 && `${f.unanswered} comment(s) from Quan have no [harness] reply.`,
    f.head !== pr.head && 'This checkout is not at the last commit of the PR: check out its branch, pull and push.',
    !f.clean && 'There are uncommitted changes.',
    !f.upToDate && 'master moved: rebase onto origin/master, push and try again.',
    f.codeChanged && !f.approved && !f.checkedSame && 'The code is not what the verifier checked: have it checked again.',
    pr.mergeable !== 'MERGEABLE' && `GitHub says it is ${String(pr.mergeable).toLowerCase()}, not mergeable.`,
    pr.failing?.length && `Checks on GitHub are not green: ${pr.failing.join(', ')}.`,
  ].filter(Boolean);
  if (open.length) return refuse(open, level);
  if (!f.verify) return refuse(['harness.json has no verify command, so nothing shows that master stays green: set one, or name the kind unchecked.'], level);
  return { action: 'merge', level, line: f.builder ? line : undefined, reasons: [] };
}

// ---------- impure side ----------

const run = (root, cmd, args, input) => execFileSync(cmd, args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] });
const FIELDS = 'number,url,state,isDraft,author,baseRefName,headRefName,headRefOid,mergeable,labels,body,statusCheckRollup';
const NOT_DOCS = ['--', '.', ':(exclude)docs', ':(exclude,glob)*.md'];

function readPr(root, number, gh) {
  const p = JSON.parse(gh(root, ['pr', 'view', String(number), '--json', FIELDS]));
  const failing = (p.statusCheckRollup ?? []).filter((c) => !['SUCCESS', 'NEUTRAL', 'SKIPPED'].includes(c.conclusion || c.state)).map((c) => c.name ?? c.context);
  return { number: p.number, url: p.url, state: p.state, isDraft: p.isDraft, author: p.author?.login, base: p.baseRefName, branch: p.headRefName, head: p.headRefOid, mergeable: p.mergeable, needsQuan: (p.labels ?? []).some((l) => l.name === 'needs-quan'), body: p.body ?? '', failing };
}

export function mergePr(root, number, opts = {}, { gh = (r, a, i) => run(r, 'gh', a, i), unanswered = (r, n) => fetchUnaddressed(r, n).items.length, wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms) } = {}) {
  const git = (...a) => run(root, 'git', a).trimEnd();
  const tryGit = (...a) => { try { return git(...a); } catch { return null; } };
  const config = path.join(root, 'harness.json');
  const harnessProject = fs.existsSync(config);
  if (!harnessProject) return mergeDecision({ harnessProject });
  const verify = JSON.parse(fs.readFileSync(config, 'utf8')).verify?.trim();

  const collect = () => {
    git('fetch', '-q', 'origin');
    let pr = readPr(root, number, gh);
    for (let i = 0; pr.mergeable === 'UNKNOWN' && pr.state === 'OPEN' && i < 5; i++) { wait(2000); pr = readPr(root, number, gh); } // GitHub works it out after a push
    const diffOf = (sha) => { const base = tryGit('merge-base', 'origin/master', sha); return base && tryGit('diff', '--binary', '--no-color', '--no-ext-diff', base, sha, ...NOT_DOCS); };
    const mine = diffOf('HEAD');
    const checked = opts.checked ? diffOf(opts.checked) : null;
    return {
      harnessProject, pr, verify, ...opts,
      viewer: gh(root, ['api', 'user', '--jq', '.login']).trim(),
      head: git('rev-parse', 'HEAD'),
      clean: git('status', '--porcelain') === '',
      upToDate: tryGit('merge-base', '--is-ancestor', 'origin/master', 'HEAD') !== null,
      codeChanged: mine !== '',
      checkedSame: checked !== null && mine !== null && normalDiff(checked) === normalDiff(mine),
      unanswered: unanswered(root, number),
    };
  };
  const writeLine = (pr, line) => { if (line) gh(root, ['pr', 'edit', String(number), '--body-file', '-'], withReviewLine(pr.body, line)); };

  let facts = collect();
  let d = mergeDecision(facts);
  if (d.action === 'waits') {
    try { gh(root, ['label', 'create', 'needs-quan', '--color', '7B2D8B', '--description', 'Waits for Quan: an answer, or something only Quan can do']); } catch { /* it exists */ }
    gh(root, ['pr', 'edit', String(number), '--add-label', 'needs-quan']);
    writeLine(facts.pr, d.line);
  }
  if (d.action !== 'merge') return { ...d, url: facts.pr.url };

  const v = spawnSync(verify, { cwd: root, shell: true, encoding: 'utf8', timeout: 10 * 60 * 1000, maxBuffer: 256 * 1024 * 1024 });
  if (v.status !== 0) return { action: 'refused', level: d.level, url: facts.pr.url, reasons: [`"${verify}" failed on the latest master with this change:\n${`${v.stdout ?? ''}${v.stderr ?? ''}`.trim().split('\n').slice(-20).join('\n')}`] };
  facts = collect(); // master, the PR or its comments may have changed while verify ran
  d = mergeDecision(facts);
  if (d.action !== 'merge') return { ...d, action: 'refused', url: facts.pr.url, reasons: ['Something changed while verify ran: run this again.', ...d.reasons] };
  writeLine(facts.pr, d.line);
  gh(root, ['pr', 'merge', String(number), '--squash', '--match-head-commit', facts.pr.head]);
  tryGit('push', '-q', 'origin', '--delete', facts.pr.branch); // GitHub may have deleted it already
  return { action: 'merged', level: d.level, url: facts.pr.url, reasons: [] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const kinds = (n) => (args.includes(n) ? parseKinds(opt(n)) : undefined);
  try {
    if (!/^\d+$/.test(args[0] ?? '')) throw new Error('usage: merge-pr.mjs <number> --builder <kinds|none> --verifier <kinds|none> --verdict <verdict> --checked <sha> [--approved]');
    const result = mergePr(opt('--root') ?? process.cwd(), args[0], { builder: kinds('--builder'), verifier: kinds('--verifier'), verdict: opt('--verdict'), checked: opt('--checked'), approved: args.includes('--approved') });
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.action === 'refused' ? 1 : 0;
  } catch (e) { console.error(`merge-pr: ${String(e.stderr || e.message).trim()}`); process.exitCode = 2; }
}
