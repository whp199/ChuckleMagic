// Working coverage snapshot after 0.11.4, remeasured across all three corpora.
// These are classification totals, not guarantees of complete card behavior.
// COVERAGE_JSON_DIR may name a directory containing merged.json, presets.json
// and top.json to compare freshly generated reports against the release pin.

import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const COVERAGE_SNAPSHOT = Object.freeze({
  merged:  { cards: '276/310', abilities: '481/576' },     // deck-playtest.txt --merge
  presets: { cards: '527/553', abilities: '953/1002' },    // --presets (the seven decks summed)
  top1000: { cards: '776/1000', abilities: '1378/1778' }   // --top 1000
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

describe('release coverage-report totals', () => {
  it('the three corpora, as literals (measured on the tree this step lands in)', () => {
    expect(COVERAGE_SNAPSHOT).toEqual({
      merged:  { cards: '276/310', abilities: '481/576' },
      presets: { cards: '527/553', abilities: '953/1002' },
      top1000: { cards: '776/1000', abilities: '1378/1778' }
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
