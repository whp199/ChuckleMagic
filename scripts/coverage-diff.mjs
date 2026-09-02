#!/usr/bin/env node
// scripts/coverage-diff.mjs — what moved between two coverage reports (0.9.0 W0 0C).
//
//   node scripts/coverage-report.mjs --presets --json before.json
//   … change the engine …
//   node scripts/coverage-report.mjs --presets --json after.json
//   node scripts/coverage-diff.mjs before.json after.json
//
// Prints, per deck, every per-CARD regression (a card executable before and
// not after), every per-ABILITY regression (an ability served before and dead
// after), and the gains in both directions; exits 1 on any regression and 0
// otherwise. The headline totals hide a regression behind a gain — this is
// the "diff per card" NEXT_SESSION §0 asks for, as a script with an exit code
// so a wave gate can run it.
//
// Card-level executability comes from perCard[].bucket (coverage-report writes
// it from 0.9.0 on). A JSON without it falls back to "any ability served" —
// the per-ability measure's verdict, which can disagree with the card bucket
// for a card a whole-card rung claims — and says so.
//
// Decks are paired by name, or by position when both files hold the same
// number of decks under different names (a corpus renamed between runs).

import { readFile } from 'node:fs/promises';

// The executable buckets, copied from coverage-report.mjs BUCKETS (that file
// runs its report on import and cannot be imported for the list). Keep in step.
const EXECUTABLE = new Set(['registry', 'mana', 'manaAbility', 'attackTax', 'keywords', 'landEntry', 'statics',
  'abilityExecutes', 'spellExecutes', 'searchExecutes', 'modalExecutes', 'reorderExecutes', 'choiceExecutes',
  'replacementExecutes']);

const covered = (row) => (row.bucket ? EXECUTABLE.has(row.bucket) : row.served > 0);
const servedAt = (row, i) => (i < (row.by || []).length ? !String(row.by[i]).startsWith('DEAD:') : null);

const usage = (msg) => {
  if (msg) console.log(`coverage-diff: ${msg}`);
  console.log('usage: node scripts/coverage-diff.mjs <before.json> <after.json>');
  process.exit(2);
};

const load = async (path) => {
  let parsed;
  try { parsed = JSON.parse(await readFile(path, 'utf8')); }
  catch (err) { usage(`cannot read ${path}: ${err.message}`); }
  if (!Array.isArray(parsed) || parsed.some(d => !Array.isArray(d.perCard))) usage(`${path} is not a coverage-report --json file`);
  return parsed;
};

const pairDecks = (before, after) => {
  const pairs = [];
  const unmatched = [];
  after.forEach((a, i) => {
    const b = before.find(d => d.deck === a.deck) || (before.length === after.length ? before[i] : null);
    if (b) pairs.push([b, a]); else unmatched.push(a.deck);
  });
  return { pairs, unmatched };
};

const diffDeck = (b, a) => {
  const byName = (deck) => new Map(deck.perCard.map(r => [String(r.name).toLowerCase(), r]));
  const bm = byName(b);
  const am = byName(a);
  const d = { deck: a.deck, cardReg: [], cardGain: [], abReg: [], abGain: [], gone: [], added: [], reshaped: [], fallback: false };
  for (const [key, br] of bm) {
    const ar = am.get(key);
    if (!ar) { d.gone.push(br.name); continue; }
    if (!br.bucket || !ar.bucket) d.fallback = true;
    const was = covered(br);
    const now = covered(ar);
    if (was && !now) d.cardReg.push(`${br.name} (${br.bucket || `${br.served}/${br.total}`} → ${ar.bucket || `${ar.served}/${ar.total}`})`);
    else if (!was && now) d.cardGain.push(`${br.name} (${br.bucket || `${br.served}/${br.total}`} → ${ar.bucket || `${ar.served}/${ar.total}`})`);
    const n = Math.max((br.by || []).length, (ar.by || []).length);
    if ((br.by || []).length !== (ar.by || []).length) d.reshaped.push(`${br.name} (${(br.by || []).length} → ${(ar.by || []).length} abilities)`);
    for (let i = 0; i < n; i++) {
      const bs = servedAt(br, i);
      const as = servedAt(ar, i);
      if (bs === true && as === false) d.abReg.push(`${br.name} #${i + 1} (${br.by[i]} → ${ar.by[i]})`);
      else if (bs === false && as === true) d.abGain.push(`${br.name} #${i + 1} (${br.by[i]} → ${ar.by[i]})`);
    }
  }
  for (const [key, ar] of am) if (!bm.has(key)) d.added.push(ar.name);
  return d;
};

const main = async () => {
  const [beforePath, afterPath, ...rest] = process.argv.slice(2);
  if (!beforePath || !afterPath || rest.length) usage();
  const before = await load(beforePath);
  const after = await load(afterPath);
  const { pairs, unmatched } = pairDecks(before, after);
  const diffs = pairs.map(([b, a]) => diffDeck(b, a));

  const sum = (k) => diffs.reduce((n, d) => n + d[k].length, 0);
  const regressions = sum('cardReg') + sum('abReg');
  console.log(`coverage-diff: ${sum('cardReg')} card regression(s), ${sum('abReg')} ability regression(s), ` +
    `${sum('cardGain')} card gain(s), ${sum('abGain')} ability gain(s) across ${pairs.length} deck(s)` +
    (unmatched.length ? ` — ${unmatched.length} deck(s) in after with no counterpart` : ''));

  const list = (label, items) => {
    if (!items.length) return;
    console.log(`    ${label} (${items.length}):`);
    items.forEach(x => console.log(`      ${x}`));
  };
  pairs.forEach(([b, a], i) => {
    const d = diffs[i];
    console.log(`\n  ${a.deck}${d.fallback ? '  [no per-card bucket in one file — "covered" = any ability served]' : ''}`);
    console.log(`    cards ${b.executable}/${b.uniqueResolved} → ${a.executable}/${a.uniqueResolved} · ` +
      `abilities ${b.abilityServed}/${b.abilityTotal} → ${a.abilityServed}/${a.abilityTotal}`);
    list('CARD REGRESSIONS', d.cardReg);
    list('ABILITY REGRESSIONS', d.abReg);
    list('card gains', d.cardGain);
    list('ability gains', d.abGain);
    list('ability count changed (compared by position up to the shorter list)', d.reshaped);
    list('cards only in before', d.gone);
    list('cards only in after', d.added);
  });
  unmatched.forEach(name => console.log(`\n  ${name}: not in ${beforePath} — skipped`));
  process.exit(regressions > 0 ? 1 : 0);
};

main().catch(err => {
  console.log(`coverage-diff: ${err.message}`);
  process.exit(1);
});
