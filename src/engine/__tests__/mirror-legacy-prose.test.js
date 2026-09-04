// The (player, ai) log translation, and the prose it kept getting wrong.
//
// TRIAGE PASS, 0.9.2 — reported by the wave-3 adversarial review of `5bb24cc`
// (P3), where it was recorded as pre-existing and left alone; and paid for
// once already by step 4B, whose fix round 1 had to route ONE rung's log line
// around it (`theSeat`, engine/resolution.js) after the wrong seat was named
// in `davros-villainous-ai-facing`.
//
// WHY IT IS A TWO-SEAT DEFECT, not a prompt-only cosmetic. `swapLogLine` is
// documented as "text only; never written back to the state", and that is
// true of `promptViewOf`. It is NOT true of the other caller: `chairUpdate`
// (services/tableSeats.js) runs an update on a seat's VIEW, relabels every
// line the view appended, and writes the result INTO `logHistory`. Two seats
// reach that path in the shipped "let an AI play my seat" mode, where every
// write for the human's chair goes through `chairUpdate(prev, 'player',
// 'ai', …)`. A mistranslated line is then what the game log says.
//
// THE MECHANISM. The legacy branch swapped the LABELS first and the PROSE
// second, so each pass fed the other:
//
//   'the AI …'     → 'the PLAYER …' (label pass) → matched by the prose pass'
//                    case-insensitive `the player` → back to 'the AI …'.
//                    A NO-OP: the line kept naming the seat it named in the
//                    view, which is the other seat in the real state.
//   'the PLAYER …' → 'the AI …' (label pass) → matched by the prose pass'
//                    `the AI` → 'the player …'. Swapped TWICE, and inverted.
//
// The legacy branch now takes the prose out first, which restores the
// property the mirror is defined by: it is its own inverse.
//
// FIRST FIX PASS, 0.9.2 — the triage pass's commit message said "this closes
// it for every line". It did not: the NON-legacy branch had its own copy of
// the same mistake, and the adversarial rules review found it. That branch
// took `\bthe AI\b` out as PROSE before the pair swap — which was a NO-OP for
// every pair it was safe for (no pair but one has bare `AI` in a label, and
// `\bAI\b` does not match inside `AI2`) and WRONG for the only pair it
// touched: (ai, ai2) and friends, which is every pod AI decision, because a
// deciding seat's view puts it in the `ai` CHAIR. In a pod `the AI` is not
// two-seat prose at all — it is `theSeat('ai')`, the LABEL form for the seat
// `ai`, exactly as `theSeat('ai2')` is `AI2`. Freezing it named a seat that
// did not act, and destroyed identity besides: a first pass turning `AI2`
// into `AI` made the second pass protect it, so the ai2 identity was lost
// permanently and the function was not its own inverse for any pair naming
// `ai`. The guard is gone; the article is ordinary text either side of the
// token, so `the AI` ⇄ `the AI2` round-trips.
//
// STILL OPEN and carried to wave 5, pod-only: `the player` under a
// non-legacy pair naming `player` — see the note on `swapLogLine` itself.
// Pinned below as a KNOWN-WRONG negative control so the day it is fixed the
// test fails and says so, rather than the gap being rediscovered a third time.

import { describe, it, expect } from 'vitest';
import { swapLogLine, mirrorLogLine } from '../mirror';
import { chairUpdate } from '../../services/tableSeats';
import { twoSeatState } from './seats-statics.fixture';

describe('swapLogLine — the (player, ai) prose survives exactly one swap', () => {
  it.each([
    ['the AI attacks', 'the player attacks'],
    ['the player draws a card.', 'the AI draws a card.'],
    ['the AI attacks the player', 'the player attacks the AI'],
    ["look at the AI's hand and choose 1 card(s)", "look at the player's hand and choose 1 card(s)"],
    // The label pass still runs, and still runs on the line the prose pass
    // has been taken out of.
    ['PLAYER casts "Bolt". AI passes priority.', 'AI casts "Bolt". PLAYER passes priority.'],
    ['the AI faces the villainous choice and takes "x".', 'the player faces the villainous choice and takes "x".'],
    // The 4B case, from the other side: a line that carried the bare label
    // inside the prose form used to be swapped twice and arrive inverted.
    ['the PLAYER faces the villainous choice', 'the AI faces the villainous choice']
  ])('%s → %s', (line, expected) => {
    expect(swapLogLine(line, 'player', 'ai')).toBe(expected);
    expect(mirrorLogLine(line)).toBe(expected);
  });

  it('is its own inverse, which "the AI …" was not', () => {
    for (const line of [
      'the AI attacks the player',
      'the player attacks the AI',
      'the AI draws a card.',
      'PLAYER discards 1 card(s): "Grizzly Bears". AI passes priority.',
      // ADDED by the second fix pass, 0.9.2 — the two shapes the adversarial
      // rules review found still broken after the triage pass claimed the
      // involution was restored. A sentence-initial `The AI` came back
      // lower-case (`the player …`), so a second pass could not restore the
      // bytes. Sentence-initial prose is two-seat reachable: resolution.js
      // pushes "`${Who}` mills N; …" with `Who === 'The AI'` into
      // `logHistory`, and `chairUpdate` relabels it in place.
      'The AI shrugs at the player.',
      'The player shrugs at the AI.',
      'The AI attacks. The player blocks.',
      'The AI mills 3; you lose life equal to their total mana value'
    ]) {
      expect(mirrorLogLine(mirrorLogLine(line))).toBe(line);
    }
  });

  it('carries the ARTICLE’s case across the swap, and normalises nothing else', () => {
    // Second fix pass, 0.9.2. The article is the only token whose case varies
    // in anything this engine emits (`the AI` / `The AI` / `the player` /
    // `The player`), so that is exactly what the placeholder carries.
    expect(swapLogLine('The AI mills 3.', 'player', 'ai')).toBe('The player mills 3.');
    expect(swapLogLine('The player mills 3.', 'player', 'ai')).toBe('The AI mills 3.');
    // NEGATIVE CONTROL, deliberately asserting the limit rather than an
    // ideal: a line SHOUTING the prose still normalises to the sentence-case
    // form, and is therefore NOT round-tripped. Nothing writes one — if a
    // caller ever does, this assertion is the thing that has to change, and
    // it says so here rather than in a bug report.
    expect(swapLogLine('THE AI shrugs.', 'player', 'ai')).toBe('The player shrugs.');
    // The other standing normalisation, unchanged since the triage pass: the
    // bare LABEL token inside the prose form comes back as prose.
    expect(swapLogLine('the PLAYER faces the villainous choice', 'player', 'ai'))
      .toBe('the AI faces the villainous choice');
  });

  it('leaves every other pair’s prose alone — unless the pair NAMES that seat', () => {
    // CHANGED by the first fix pass, 0.9.2, and this is the behaviour change
    // the deleted prose guard was hiding. This case asserted
    // 'the AI draws. AI2 draws.' — the SAME seat (`ai`) named two different
    // ways in one line, because the guard froze the prose mention and swapped
    // the label mention. It was wrong: (ai2, ai) is a pair that names `ai`,
    // so BOTH mentions are that seat and both must move. 0.8.0's answer is
    // not a defence here — 0.8.0 had no third seat, and this branch was
    // unreachable. See the header for why `the AI` is a label form in a pod.
    expect(swapLogLine('the AI draws. AI draws.', 'ai2', 'ai')).toBe('the AI2 draws. AI2 draws.');
    // A pair naming NEITHER seat still leaves both prose forms alone — the
    // case the guard was written for, which never needed it.
    expect(swapLogLine('the player draws. the AI draws.', 'player', 'ai2')).toBe('the player draws. the AI draws.');
    expect(swapLogLine('AI2 attacks AI3. AI passes.', 'ai', 'ai3')).toBe('AI2 attacks AI. AI3 passes.');
  });
});

describe('applied state — a line written on the human chair’s view names the human chair', () => {
  // The shape the shipped "let an AI play my seat" mode runs every write in:
  // the machinery thinks as `ai` for the seat `player`, and `chairUpdate`
  // relabels what it wrote on the way back into the real state.
  const twoSeatAiInChair = () => twoSeatState({
    seats: { player: { kind: 'ai', personaId: 'nissa' }, ai: { kind: 'ai', personaId: 'jace' } },
    logHistory: ['PLAYER casts "Bolt".']
  });

  it('two seats: the prose form is translated, not returned unchanged', () => {
    const after = chairUpdate(twoSeatAiInChair(), 'player', 'ai', view => ({
      ...view,
      // What the rung writes on the view, where the acting seat IS `ai`.
      logHistory: [...view.logHistory, 'the AI faces the villainous choice and takes "that player discards a card".']
    }));
    expect(after.logHistory).toEqual([
      'PLAYER casts "Bolt".',
      // …and in the real state that seat is the human's chair.
      'the player faces the villainous choice and takes "that player discards a card".'
    ]);
  });

  it('two seats: a bare label written on the view is unaffected by the change', () => {
    const after = chairUpdate(twoSeatAiInChair(), 'player', 'ai', view => ({
      ...view,
      logHistory: [...view.logHistory, 'AI sacrifices "PLAYER Beast 1".']
    }));
    expect(after.logHistory[1]).toBe('PLAYER sacrifices "AI Beast 1".');
  });

  it('the identity chair is untouched, so a normal two-player game cannot see any of this', () => {
    const state = twoSeatState({ logHistory: ['the AI attacks the player'] });
    const after = chairUpdate(state, 'ai', 'ai', view => ({
      ...view, logHistory: [...view.logHistory, 'the AI attacks the player']
    }));
    expect(after.logHistory).toEqual(['the AI attacks the player', 'the AI attacks the player']);
  });
});

// ─── FIRST FIX PASS, 0.9.2 — the NON-legacy branch ──────────────────────────

describe('swapLogLine — a pair that names `ai` relabels `the AI` like any label', () => {
  it.each([
    // The rules review's own repro: a line ai2 wrote in the `ai` chair.
    ['the AI destroys "Bear".', 'ai', 'ai2', 'the AI2 destroys "Bear".'],
    ['the AI2 destroys "Bear".', 'ai', 'ai2', 'the AI destroys "Bear".'],
    // The bare label was always right and still is.
    ['AI destroys "Bear".', 'ai', 'ai2', 'AI2 destroys "Bear".'],
    ['AI2 destroys "Bear".', 'ai', 'ai2', 'AI destroys "Bear".'],
    // A third seat named in the same line is not in the pair and does not move.
    ['AI2 attacks AI3.', 'ai', 'ai2', 'AI attacks AI3.'],
    ['the AI attacks AI3.', 'ai', 'ai2', 'the AI2 attacks AI3.'],
    // …and a pair naming neither `ai` nor `player` leaves `the AI` alone,
    // because there `the AI` really does name the seat `ai`, which is not in
    // the pair. This is the case the deleted guard was written for, and it
    // never needed the guard: `AI2`/`AI3` cannot match inside `the AI`.
    ['the AI destroys "Bear".', 'ai2', 'ai3', 'the AI destroys "Bear".'],
    ['AI2 destroys "Bear".', 'ai2', 'ai3', 'AI3 destroys "Bear".']
  ])('(%s) %s ⇄ %s → %s', (line, a, b, expected) => {
    expect(swapLogLine(line, a, b)).toBe(expected);
  });

  it('is its own inverse for a pair naming `ai` — the property the guard broke', () => {
    for (const line of [
      'the AI destroys "Bear".',
      'the AI2 destroys "Bear".',
      'AI destroys "Bear".',
      'AI2 attacks AI3.',
      'the AI attacks AI3 and AI2 blocks.',
      // Quoted rules text rides along untouched: no bare `AI` token in it.
      '[Trigger] "X": the AI faces the villainous choice and takes "that player sacrifices a creature".'
    ]) {
      expect(swapLogLine(swapLogLine(line, 'ai', 'ai2'), 'ai', 'ai2')).toBe(line);
    }
  });

  it('the ai2 identity is no longer lost: AI2 → AI → AI2, not AI → AI', () => {
    const once = swapLogLine('the AI2 shrugs.', 'ai', 'ai2');
    expect(once).toBe('the AI shrugs.');
    // Before the fix this second pass returned 'the AI shrugs.' — the guard
    // protected the `AI` the first pass had just created, and `ai2` could
    // never be recovered.
    expect(swapLogLine(once, 'ai', 'ai2')).toBe('the AI2 shrugs.');
  });

  it('applied state: a line ai2 writes in the `ai` chair comes back naming AI2', () => {
    const pod = {
      seats: { player: { kind: 'human' }, ai: { kind: 'ai' }, ai2: { kind: 'ai' }, ai3: { kind: 'ai' } },
      turnOrder: ['player', 'ai', 'ai2', 'ai3'],
      logHistory: [], stack: [], playerBattlefield: [], aiBattlefield: [],
      ai2Battlefield: [], ai3Battlefield: []
    };
    const after = chairUpdate(pod, 'ai2', 'ai', view => ({
      ...view,
      logHistory: [...view.logHistory, 'the AI faces the villainous choice.']
    }));
    // Before the fix this read 'the AI …' — the seat that did not act.
    expect(after.logHistory).toEqual(['the AI2 faces the villainous choice.']);
  });

  it('KNOWN WRONG, carried to wave 5: `the player` under (ai2, player) still names the human', () => {
    // `\bPLAYER\b` is case-SENSITIVE, so `theSeat('player')`'s prose survives
    // the swap and names the seat that did not act. Not fixable in this
    // function — see the note on `swapLogLine`. Asserted as it IS so that the
    // day `theSeat` stops mixing prose and labels in a pod, this fails loudly.
    expect(swapLogLine('the player faces the villainous choice.', 'ai2', 'player'))
      .toBe('the player faces the villainous choice.');
    // The LABEL form of the same seat is translated correctly today.
    expect(swapLogLine('PLAYER faces the villainous choice.', 'ai2', 'player'))
      .toBe('AI2 faces the villainous choice.');
  });
});
