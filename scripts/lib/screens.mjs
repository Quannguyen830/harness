// The screen sizes a project is built for (spec §4.10), named once in docs/design.md: "> Screen sizes: desktop".
// screenshot.mjs draws only these and check-spec.mjs asks only for these.
import fs from 'node:fs';
import path from 'node:path';

export const VIEWPORTS = { mobile: '390,844', desktop: '1280,800' };

/** The sizes a design.md names; every size when it names none (projects from before this line). Throws on an unknown size. */
export function parseSizes(design) {
  const line = design?.match(/^>[ \t]*Screen sizes:(.*)$/im)?.[1];
  if (line === undefined) return Object.keys(VIEWPORTS);
  const named = line.toLowerCase().split(/[,\s]+/).filter(Boolean);
  const unknown = named.filter((s) => !(s in VIEWPORTS));
  if (!named.length || unknown.length) throw new Error(`docs/design.md: "> Screen sizes:" must name ${Object.keys(VIEWPORTS).join(', ')} or both, not "${line.trim()}"`);
  return Object.keys(VIEWPORTS).filter((s) => named.includes(s));
}

/** The sizes of the project that holds `from`: reads the nearest docs/design.md at or above it. */
export function projectSizes(from) {
  for (let dir = path.resolve(from); ; dir = path.dirname(dir)) {
    const file = path.join(dir, 'docs', 'design.md');
    if (fs.existsSync(file)) return parseSizes(fs.readFileSync(file, 'utf8'));
    if (dir === path.dirname(dir)) return parseSizes(null);
  }
}
