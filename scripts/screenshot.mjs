#!/usr/bin/env node
// Screenshots one page, full page, at each screen size docs/design.md names (both when it names none).
// Usage: node screenshot.mjs <html-file-or-url>[#<state>] <out-prefix>
//   writes <out-prefix>-mobile.png (390 wide) and <out-prefix>-desktop.png (1280 wide).
// Uses the Playwright CLI at a pinned version and the Chrome or Edge already installed;
// falls back to Playwright's own Chromium if neither works.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { projectSizes, VIEWPORTS } from './lib/screens.mjs';

export const PLAYWRIGHT = 'playwright@1.49.1';
const CHANNELS = ['chrome', 'msedge', null];

/** "today.html#empty" → ["today.html", "empty"]: a wireframe shows the state its #hash names. */
export function splitState(source) {
  const m = source.match(/^(.*\.html?)#([\w-]+)$/i);
  return m ? [m[1], m[2]] : [source, null];
}

export function toUrl(source) {
  if (/^(https?|file):\/\//.test(source)) return source;
  const [file, state] = splitState(source);
  return pathToFileURL(path.resolve(file)).href + (state ? `#${state}` : '');
}

export function outputs(prefix, sizes) {
  return sizes.map((name) => ({ name, file: `${prefix}-${name}.png` }));
}

const q = (s) => `"${String(s).replace(/"/g, '\\"')}"`;

function shoot(url, size, file, channel) {
  const args = ['-y', PLAYWRIGHT, 'screenshot', '--full-page', `--viewport-size=${size}`];
  if (channel) args.push('--channel', channel);
  args.push(q(url), q(file));
  // shell: true because npx is a .cmd file on Windows.
  const r = spawnSync('npx', args, { shell: true, encoding: 'utf8', timeout: 180000 });
  return r.status === 0 && fs.existsSync(file);
}

export function screenshot(source, prefix, sizes) {
  const url = toUrl(source);
  fs.mkdirSync(path.dirname(path.resolve(prefix)), { recursive: true });
  for (const channel of CHANNELS) {
    const shots = outputs(prefix, sizes);
    if (shots.every(({ name, file }) => shoot(url, VIEWPORTS[name], file, channel))) return shots.map((s) => s.file);
  }
  return null;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [source, prefix] = process.argv.slice(2);
  if (!source || !prefix) { console.error('usage: screenshot.mjs <html-file-or-url> <out-prefix>'); process.exit(2); }
  if (!/^https?:\/\//.test(source) && !fs.existsSync(splitState(source)[0])) { console.error(`screenshot: ${source} not found`); process.exit(2); }
  let sizes;
  try { sizes = projectSizes(process.cwd()); } catch (e) { console.error(`screenshot: ${e.message}`); process.exit(2); }
  const files = screenshot(source, prefix, sizes);
  if (!files) {
    console.error(`screenshot: failed for ${source}. Install a browser with "npx ${PLAYWRIGHT} install chromium", or check the URL is up.`);
    process.exit(1);
  }
  for (const f of files) console.log(`screenshot: wrote ${f}`);
}
