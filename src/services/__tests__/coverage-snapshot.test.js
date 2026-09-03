// The coverage-report snapshot (four-seat series, step 0A; §2.3 item 5).
//
// `scripts/coverage-report.mjs` scores the engine against three corpora —
// the merged playtest decks, the seven shipping presets, and the EDHREC
// top-1000 — on two-key PROBE boards that are never taught `seats`. Those
// probes keep working only because every helper derives from the FOUR
// SEATLESS DEFAULTS pinned in seats-vocabulary.test.js. The three totals
// below were MEASURED on the tree this step lands in (the 0.8.4 tree at
// `849c5e8` plus step 0A, from the card cache alone — no network), and they
// equal the numbers PROJECT_STATE §1 and NEXT_SESSION §0 carry for 0.8.4.
// They may move in exactly ONE step of the series: 3D, where the
// `eachPlayer` fix ("each player" reaches the caster — CR 101.1) is allowed
// to move them UP with the per-card diff reviewed in that step's report. Any
// other step that moves them has changed a rung's answer on a seatless probe
// — a misroute, not a gain — and must find out why before touching this
// file.
//
// The report itself cannot run inside the suite (it needs the git-ignored
// deck file and the card cache, and takes minutes), so the pin is a literal,
// and the check against the engine is the integrator's: run the three
// commands NEXT_SESSION §0 lists with `--json`, then
//
//     COVERAGE_JSON_DIR=/tmp npx vitest run coverage-snapshot
//
// and the second test below reads `merged.json` / `presets.json` / `top.json`
// from that directory and compares their totals with the pin. A step that
// moves the numbers on purpose (3D) edits the literal here AND the two
// documents in the same commit; the documents are not read by this test, so
// a documentation edit can never break the suite.

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Step 3D — re-measured on the 0.9.0 tree plus this step (the merged and
// top-1000 totals below are the 0.9.0 tree's own — NEXT_SESSION §0's — which
// this step leaves untouched: 0 regressions, 0 gains in either corpus); the
// presets moved by the one card the "each player" fix reaches, Plague
// Spitter (Mind Flayarrrs): silent → executes, both of its "deals 1 damage
// to each creature and each player" triggers served — 426 → 427 cards,
// 764 → 766 abilities.
export const COVERAGE_SNAPSHOT = Object.freeze({
  merged:  { cards: '270/310', abilities: '471/577' },     // deck-playtest.txt --merge
  presets: { cards: '427/553', abilities: '766/1015' },    // --presets (the seven decks summed)
  top1000: { cards: '736/1000', abilities: '1319/1781' }   // --top 1000
});

/** The report's `--json` output is one entry per deck; a corpus total is the sum over its entries. */
export const totalsOf = (entries) => {
  const sum = (key) => entries.reduce((n, e) => n + (e[key] || 0), 0);
  return {
    cards: `${sum('executable')}/${sum('uniqueResolved')}`,
    abilities: `${sum('abilityServed')}/${sum('abilityTotal')}`
  };
};

const JSON_DIR = globalThis.process?.env?.COVERAGE_JSON_DIR || '';
const JSON_FILES = { merged: 'merged.json', presets: 'presets.json', top1000: 'top.json' };

describe('0A — the coverage-report totals are a snapshot that only 3D may move', () => {
  it('the three corpora, as literals (measured on the tree this step lands in)', () => {
    expect(COVERAGE_SNAPSHOT).toEqual({
      merged:  { cards: '270/310', abilities: '471/577' },
      presets: { cards: '427/553', abilities: '766/1015' },
      top1000: { cards: '736/1000', abilities: '1319/1781' }
    });
  });

  it('totalsOf sums the per-deck entries the report writes', () => {
    expect(totalsOf([
      { deck: 'a', uniqueResolved: 78, executable: 71, abilityTotal: 116, abilityServed: 102 },
      { deck: 'b', uniqueResolved: 75, executable: 52, abilityTotal: 145, abilityServed: 97 }
    ])).toEqual({ cards: '123/153', abilities: '199/261' });
  });

  // Registered only when the integrator asks for it, so the ordinary run
  // reports no skipped test and the health-check row in PROJECT_STATE §1
  // stays a plain "passed + expected fail" count.
  if (JSON_DIR) {
    it('the --json output in $COVERAGE_JSON_DIR matches the pin (the integrator\'s gate)', () => {
      const compared = [];
      for (const [corpus, file] of Object.entries(JSON_FILES)) {
        const full = path.join(JSON_DIR, file);
        if (!existsSync(full)) continue;
        const entries = JSON.parse(readFileSync(full, 'utf8'));
        expect(totalsOf(entries), `${corpus} (${file})`).toEqual(COVERAGE_SNAPSHOT[corpus]);
        compared.push(corpus);
      }
      expect(compared.length, `no merged.json / presets.json / top.json under ${JSON_DIR}`).toBeGreaterThan(0);
    });
  }
});
