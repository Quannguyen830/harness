#!/usr/bin/env node
// SessionStart hook (spec §3.2): in a harness project, print the workflow rules so Claude Code adds them to context.
// The rules live in the plugin (templates/rules.md), so a harness update reaches every project without touching its CLAUDE.md.
// Then it names the PRs where a comment from Quan waits for an answer (spec D48); it says nothing when there is none or GitHub can't be read.
// No-op outside harness projects (no harness.json at the repo root).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fetchPrsWithComments } from '../scripts/lib/state.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const RULES = path.join(HERE, '..', 'templates', 'rules.md');

export function projectRoot(cwd) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return cwd;
  }
}

/** The text to add to context, or '' outside a harness project. */
export function rulesFor(cwd) {
  const root = projectRoot(cwd);
  if (!fs.existsSync(path.join(root, 'harness.json'))) return '';
  return fs.readFileSync(RULES, 'utf8');
}

/** The note about waiting comments, or '' when no PR has one. */
export function commentsNote(prs) {
  if (!prs.length) return '';
  const list = prs.map((p) => `- PR #${p.number} ${JSON.stringify(p.title)}: ${p.count} comment${p.count > 1 ? 's' : ''}, ${p.url}`);
  return `\n## Comments from Quan that wait for an answer\n${list.join('\n')}\n\nName these PRs in your first answer, whatever Quan asks, and offer to handle them with \`harness:feedback\`. Then do what he asked.\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let input = {};
  try { input = JSON.parse(fs.readFileSync(0, 'utf8') || '{}'); } catch { /* no or bad stdin */ }
  const cwd = input.cwd || process.cwd();
  const rules = rulesFor(cwd);
  let note = '';
  if (rules) try { note = commentsNote(fetchPrsWithComments(projectRoot(cwd))); } catch { /* offline, no gh, or no GitHub remote */ }
  process.stdout.write(rules + note);
}
