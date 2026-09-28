// FIRST FIX PASS, 0.9.2 — the THIRD copy of the keep-sacrifice answer.
//
// The triage pass exported `keepSacrificePolicy` and routed the modal's
// Cancel through it, and its report said the AI, the auto-answer and Cancel
// then "all give the one answer". The adversarial rules review checked that
// claim and found it false: `answerFor` — the automation that answers a
// prompt parked on a seat an AI is playing — still carried its own copy.
//
// It was NOT the shipped defect. Its size and its MEANING were both right
// (`sacrificeCountFor` makes `len - going` equal `min(len, keep)`, so the two
// arms select the same number of the same kind of thing), so unlike the
// Cancel copy it never gave up nothing. What differed was the RANKING:
//
//   answerFor              `rankForAi`  — CMC descending    (engine/cardPick)
//   keepSacrificePolicy    `byPowerDesc` — power descending (engine/resolution)
//
// So the same model, answering the same request, gave up a different creature
// depending on WHICH CHAIR it sat in: this arm is reached only when an AI
// plays the human's chair, and every other seat is answered inline by the
// engine's policy. That is the kind of split the funnel rule exists to stop,
// and it is what a future reader would have trusted the report about.
//
// Pinned in the TEXT because `Tabletop.jsx` has no DOM runner (the project's
// existing convention — block-refusal-source, pending-slots-source,
// triage-two-seat-source). What the policy DOES is pinned on applied state in
// engine/__tests__/keep-sacrifice-cancel.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { keepSacrificePolicy } from '../../engine/resolution';

const SRC = readFileSync(fileURLToPath(new URL('../Tabletop.jsx', import.meta.url)), 'utf8');
// Comment-only lines go: the subject is discussed at length in the comments
// above the code, in the words that would otherwise match.
const CODE = SRC.split('\n').filter(l => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

describe('the auto-answer reads the engine’s keep-sacrifice policy', () => {
  it('answers through `keepSacrificePolicy`, handed the request itself', () => {
    expect(CODE).toMatch(
      // EDHREC — the pool takes the request's nontoken flag (Accursed Marauder),
      // and (cluster 155) its "greatest" restriction (Crackling Doom).
      /const pool = sacrificePool\(s\.playerBattlefield, req\.filter \|\| 'creature', \{ nontoken: !!req\.nontoken, exceptId: req\.exceptId \|\| null, staticsMap:computeStatics\(s\), greatest: req\.greatest, state: s \}\);\s*handleCompleteKeepSacrifice\(keepSacrificePolicy\(pool, req\)\);/
    );
  });

  it('keeps no third copy — the CMC ranking is gone from this arm', () => {
    // The expression that was here. `worst`/`best` still serve the other
    // prompts in `answerFor` (cast cost, ability cost, brainstorm, card
    // pick), which is why they are not deleted — only this arm changes.
    expect(CODE).not.toMatch(/handleCompleteKeepSacrifice\(sacrificing \? worst\(pool, n\) : best\(pool, n\)\)/);
    expect(CODE).toMatch(/const best = \(pool, n\) => rankForAi\(pool \|\| \[\]\)/);
  });
});

describe('the two rankings really did disagree — so the split was not cosmetic', () => {
  // A pool where CMC order and POWER order are opposites: the cheapest
  // creature is the biggest. `sacrifice: 1` means the answer names what GOES.
  const pool = [
    { instanceId: 'big', name: 'Big', power: '7', toughness: '7', cmc: 1 },
    { instanceId: 'mid', name: 'Mid', power: '4', toughness: '4', cmc: 4 },
    { instanceId: 'small', name: 'Small', power: '1', toughness: '1', cmc: 8 }
  ];
  const rankForAi = (p) => [...p].sort((a, b) => (b.cmc || 0) - (a.cmc || 0));

  it('the OLD expression gave up the biggest creature on the board', () => {
    // The old arm, re-implemented verbatim as a negative control: `worst` is
    // the tail of the CMC ranking, which here is the 7/7.
    const n = Math.min(1, pool.length);
    const old = rankForAi(pool).slice(-n).map(c => c.instanceId);
    expect(old).toEqual(['big']);
  });

  it('the engine’s policy gives up the weakest, as it does for every other seat', () => {
    expect(keepSacrificePolicy(pool, { sacrifice: 1, keep: null })).toEqual(['small']);
  });

  it('and on the KEEP printing the two agree on the COUNT, which is why this was never the shipped defect', () => {
    // 3 creatures, keep up to 2 → exactly one goes, both readings.
    expect(keepSacrificePolicy(pool, { keep: 2, sacrifice: null })).toHaveLength(2);
    const n = Math.min(2, pool.length);
    expect(rankForAi(pool).slice(0, n)).toHaveLength(2);
  });
});
