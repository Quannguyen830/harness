#!/usr/bin/env node
// The only way an agent merges a PR with code (spec §4.4). Decides from the kinds of change whether Quan reviews it first;
// if not, checks everything a machine can check and squash-merges it. The kinds are explained in skills/auto/merging.md.
// Usage: node merge-pr.mjs <number> --builder <kinds|none> --verifier <kinds|none> --verdict <PASS|PASS+NOTES|FAIL> --checked <sha> [--approved]
//   Kinds are separated by commas or spaces. Docs only (README.md; Markdown, HTML and pictures in docs/): --builder is enough.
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

const FLAGS = { '--builder': 'kinds', '--verifier': 'kinds', '--verdict': 'one', '--checked': 'one', '--root': 'one', '--approved': 'none' };

/** Read the command line. Anything not understood is an error: a kind that is silently dropped would merge a PR Quan has to review. */
export function parseArgs(args) {
  const [number, ...rest] = args;
  if (!/^\d+$/.test(number ?? '')) throw new Error('usage: merge-pr.mjs <number> --builder <kinds|none> --verifier <kinds|none> --verdict <verdict> --checked <sha> [--approved]');
  const opts = { number };
  while (rest.length) {
    const flag = rest.shift();
    const type = Object.hasOwn(FLAGS, flag) ? FLAGS[flag] : null;
    const name = flag.slice(2);
    if (!type) throw new Error(`not understood: ${flag}`);
    if (name in opts) throw new Error(`${flag} is given twice`);
    const values = [];
    while (rest.length && !rest[0].startsWith('--')) values.push(rest.shift());
    const text = values.join(' ').trim();
    if (type === 'none' ? values.length : !text || (type === 'one' && values.length > 1)) throw new Error(`${flag} ${type === 'none' ? 'takes no value' : type === 'one' ? 'needs one value' : 'needs a value: kinds, or none'}`);
    if (type === 'kinds' && /\bnone\b/.test(text) && text !== 'none') throw new Error(`${flag}: none cannot be combined with a kind`);
    opts[name] = type === 'none' ? true : type === 'kinds' ? parseKinds(text) : text;
    if (type === 'kinds' && !opts[name].length && text !== 'none') throw new Error(`${flag} needs a value: kinds, or none`);
  }
  if (opts.checked && !/^[0-9a-f]{7,40}$/.test(opts.checked)) throw new Error('--checked needs the sha of the commit the verifier ran on');
  return opts;
}

/**
 * What to do, from facts (pure). `reasons` say why it waits or what has to be fixed first.
 * facts = { harnessProject, pr, viewer, branch, head, uncommitted, upToDate, codeChanged, configChanged, checkedSame, builder, verifier, verdict, approved, unanswered, verify }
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
  const unchecked = !f.approved && (!passed || f.configChanged); // a PR that changes harness.json changes its own check
  const { level, kinds, line } = levelFor(f.builder ?? [], f.verifier ?? [], unchecked ? ['unchecked'] : []);
  if (!f.approved && (level === 'first' || pr.needsQuan)) {
    const reasons = [level === 'first' ? `Quan reviews it first: ${kinds.filter((k) => FIRST.includes(k)).join(', ')}.${f.configChanged ? ' It changes harness.json, which holds the check itself.' : ''}` : 'It already waits for Quan (needs-quan), and only he ends that.'];
    const missing = WAIT_PARTS.filter((p) => !(pr.body ?? '').includes(p));
    if (missing.length) reasons.push(`The body has no ${missing.join(', ')}: add what is missing.`);
    return { action: 'waits', level: 'first', line: level === 'first' ? line : undefined, reasons };
  }

  const open = [
    pr.isDraft && 'It is a draft: finish it and mark it ready.',
    f.unanswered > 0 && `${f.unanswered} comment(s) from Quan have no [harness] reply.`,
    f.head !== pr.head && 'This checkout is not at the last commit of the PR: check out its branch, pull and push.',
    f.uncommitted && `Uncommitted files (commit, ignore or delete them):\n${f.uncommitted}`,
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
const DOC_TYPES = ['md', 'html', 'png', 'jpg', 'svg'];
const NOT_DOCS = ['--', ':(top)', ':(top,exclude)README.md', ...DOC_TYPES.map((e) => `:(top,exclude,glob)docs/**/*.${e}`)];
const isDoc = (file) => file === 'README.md' || (file.startsWith('docs/') && DOC_TYPES.some((e) => file.endsWith(`.${e}`)));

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

  /** Is the code at HEAD what the verifier checked, at most moved onto a newer master? Replays the checked commit there and compares. */
  const sameAsChecked = () => {
    const base = tryGit('merge-base', 'origin/master', 'HEAD');
    const old = opts.checked && tryGit('merge-base', 'origin/master', opts.checked);
    if (!base || !old) return false;
    const r = spawnSync('git', ['merge-tree', '--write-tree', '--name-only', '--no-messages', '-z', `--merge-base=${old}`, base, opts.checked], { cwd: root, encoding: 'utf8' });
    const [tree, ...conflicts] = (r.stdout ?? '').split('\0').filter(Boolean);
    if (![0, 1].includes(r.status) || !conflicts.every(isDoc)) return false; // somebody resolved a conflict in code after the check
    return /^[0-9a-f]{40,}$/.test(tree ?? '') && tryGit('diff', '--quiet', tree, 'HEAD', ...NOT_DOCS) !== null;
  };

  const collect = (untracked = 'normal') => {
    git('fetch', '-q', 'origin');
    let pr = readPr(root, number, gh);
    for (let i = 0; pr.mergeable === 'UNKNOWN' && pr.state === 'OPEN' && i < 5; i++) { wait(2000); pr = readPr(root, number, gh); } // GitHub works it out after a push
    const unchanged = (...paths) => tryGit('diff', '--quiet', 'origin/master...HEAD', ...paths) !== null;
    return {
      harnessProject, pr, verify, ...opts,
      viewer: gh(root, ['api', 'user', '--jq', '.login']).trim(),
      head: git('rev-parse', 'HEAD'),
      uncommitted: git('status', '--porcelain', `--untracked-files=${untracked}`),
      upToDate: tryGit('merge-base', '--is-ancestor', 'origin/master', 'HEAD') !== null,
      codeChanged: !unchanged(...NOT_DOCS),
      configChanged: !unchanged('--', 'harness.json'),
      checkedSame: sameAsChecked(),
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

  const v = spawnSync(verify, { cwd: root, shell: true, encoding: 'utf8', timeout: 8 * 60 * 1000, maxBuffer: 256 * 1024 * 1024 });
  if (v.status !== 0) return { action: 'refused', level: d.level, url: facts.pr.url, reasons: [`"${verify}" failed on the latest master with this change:\n${`${v.stdout ?? ''}${v.stderr ?? ''}`.trim().split('\n').slice(-20).join('\n')}`] };
  facts = collect('no'); // master, the PR or its comments may have changed while verify ran; files that verify wrote don't matter
  d = mergeDecision(facts);
  if (d.action !== 'merge') return { ...d, action: 'refused', url: facts.pr.url, reasons: ['Something changed while verify ran: run this again.', ...d.reasons] };
  writeLine(facts.pr, d.line);
  gh(root, ['pr', 'merge', String(number), '--squash', '--match-head-commit', facts.pr.head]);
  tryGit('push', '-q', 'origin', '--delete', facts.pr.branch); // GitHub may have deleted it already
  tryGit('fetch', '-q', 'origin'); // the next work starts from origin/master
  return { action: 'merged', level: d.level, url: facts.pr.url, reasons: [] };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { number, root, ...opts } = parseArgs(process.argv.slice(2));
    const result = mergePr(root ?? process.cwd(), number, opts);
    console.log(JSON.stringify(result, null, 2));
    process.exitCode = result.action === 'refused' ? 1 : 0;
  } catch (e) { console.error(`merge-pr: ${String(e.stderr || e.message).trim()}`); process.exitCode = 2; }
}
