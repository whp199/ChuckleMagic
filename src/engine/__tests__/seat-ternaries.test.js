// The seat-ternary tripwire (four-seat series, step 0A; §0.2 graft 4, §0.4 M6).
//
// A bare two-seat collapse — `side === 'player' ? 'playerX' : 'aiX'`,
// `['player', 'ai']`, `opponentOf(side)`, `startsWith('ai')` — is a bug
// waiting for a third seat: it routes every extra seat's card into one of two
// piles and never crashes. This test reads every non-test source file under
// `src/`, counts those patterns per file, and compares the counts with
// `seat-ternaries.allowlist.json`. A count may only go DOWN: a step that
// lowers a file's count lowers its allowlist entry in the same commit (the
// files below their allowance are printed for exactly that), and a file that
// is not in the list may not contain any at all.
//
// The CAPITALISED pair — `'Player' : 'AI'` / `'AI' : 'Player'`, the legacy
// CHANGE_LIFE self-target tokens — is counted under its own key so its
// allowance can be driven to zero for the engine files by the end of wave 1
// (in a third seat's view that token charges the HUMAN).
//
// The allowlist is one deliberately shared file: every step edits only its
// own files' keys, and the integrator takes the MINIMUM per key when merging.
// The counts are plain substring counts of the patterns below over the CODE
// lines of a file (a line that is only a `//` or `*` comment is skipped, so
// a doc comment that quotes the old shape does not inflate an allowance),
// nothing cleverer, so a step can reproduce them by eye. The one hit in
// `src/engine/seats.js` is the definition of `DEFAULT_ORDER` itself — the
// place the two-seat default is allowed to be spelled out.
//
// To regenerate the allowlist from the tree after lowering counts:
//
//     SEAT_TERNARIES_WRITE=1 npx vitest run seat-ternaries
//
// which rewrites the JSON with the measured counts (a ratchet is only ever
// tightened this way — check the diff shows numbers going DOWN).

import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const ALLOWLIST_PATH = fileURLToPath(new URL('./seat-ternaries.allowlist.json', import.meta.url));

export const TERNARY_PATTERNS = [
  "=== 'player' ? '",
  "=== 'ai' ? '",
  "'ai' : 'player'",
  "'player' : 'ai'",
  "['player', 'ai']",
  'opponentOf(',
  "startsWith('ai')",
  "startsWith('player')"
];
export const CAPITALISED_PATTERNS = [
  "'Player' : 'AI'",
  "'AI' : 'Player'"
];

const countOf = (text, needle) => {
  let n = 0;
  let i = text.indexOf(needle);
  while (i !== -1) { n += 1; i = text.indexOf(needle, i + needle.length); }
  return n;
};

const sourceFiles = (dir, out = []) => {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      sourceFiles(full, out);
    } else if (/\.(js|jsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
};

/** The file with its comment-only lines removed; a trailing comment on a code line still counts. */
const codeLines = (text) => text.split('\n').filter(line => {
  const t = line.trim();
  return !(t.startsWith('//') || t.startsWith('*') || t.startsWith('/*'));
}).join('\n');

/** `{ 'src/engine/x.js': { ternaries, capitalised } }` for every file with a non-zero count. */
export const measure = () => {
  const counts = {};
  for (const file of sourceFiles(path.join(ROOT, 'src')).sort()) {
    const text = codeLines(readFileSync(file, 'utf8'));
    const ternaries = TERNARY_PATTERNS.reduce((n, p) => n + countOf(text, p), 0);
    const capitalised = CAPITALISED_PATTERNS.reduce((n, p) => n + countOf(text, p), 0);
    if (ternaries || capitalised) counts[path.relative(ROOT, file).split(path.sep).join('/')] = { ternaries, capitalised };
  }
  return counts;
};

describe('0A — the seat-ternary allowlist may only shrink', () => {
  const counts = measure();
  if (globalThis.process?.env?.SEAT_TERNARIES_WRITE === '1') {
    writeFileSync(ALLOWLIST_PATH, `${JSON.stringify(counts, null, 2)}\n`);
  }
  const allowlist = JSON.parse(readFileSync(ALLOWLIST_PATH, 'utf8'));

  it('no file exceeds its allowance, and no file outside the list collapses to two seats', () => {
    const problems = [];
    for (const [file, c] of Object.entries(counts)) {
      const allowed = allowlist[file];
      if (!allowed) {
        problems.push(`${file}: ${c.ternaries} ternaries / ${c.capitalised} capitalised, not in the allowlist — use the seat vocabulary (engine/seats.js), or add the file with its counts and say why`);
        continue;
      }
      if (c.ternaries > (allowed.ternaries || 0)) {
        problems.push(`${file}: ${c.ternaries} two-seat ternaries, allowed ${allowed.ternaries || 0} — a count may only go down`);
      }
      if (c.capitalised > (allowed.capitalised || 0)) {
        problems.push(`${file}: ${c.capitalised} capitalised 'Player'/'AI' pairs, allowed ${allowed.capitalised || 0} — write the lowercase seat id`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('prints the files below their allowance so a step can lower the number in the same commit', () => {
    const below = [];
    for (const [file, allowed] of Object.entries(allowlist)) {
      const c = counts[file] || { ternaries: 0, capitalised: 0 };
      if (c.ternaries < (allowed.ternaries || 0) || c.capitalised < (allowed.capitalised || 0)) {
        below.push(`  "${file}": { "ternaries": ${c.ternaries}, "capitalised": ${c.capitalised} }   (allowed ${allowed.ternaries || 0} / ${allowed.capitalised || 0})`);
      }
    }
    if (below.length) {
      console.log(`[seat-ternaries] ${below.length} file(s) below the allowlist — lower these entries in seat-ternaries.allowlist.json:\n${below.join('\n')}`);
    }
    // Never a failure: shrinking is the point. The assertion is that the
    // measurement ran over a real tree.
    expect(Object.keys(counts).length).toBeGreaterThan(0);
  });

  it('every allowlist entry has the two integer counts', () => {
    for (const [file, allowed] of Object.entries(allowlist)) {
      expect(allowed, file).toEqual({ ternaries: expect.any(Number), capitalised: expect.any(Number) });
      expect(Number.isInteger(allowed.ternaries) && allowed.ternaries >= 0, file).toBe(true);
      expect(Number.isInteger(allowed.capitalised) && allowed.capitalised >= 0, file).toBe(true);
    }
  });
});
