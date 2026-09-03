// 0.6.7 M3 and M4 — two clauses whose answer is not on the card.
//
// M3, "each opponent loses life equal to the life they lost this turn" (Warlock
// Class level 3): the amount is a property of the TURN. Tracked in the one
// applier every life change goes through, counted per side, and cleared with the
// turn — exactly like `spellsCastThisTurn`, which 0.4.2 Y5 added for the same
// reason.
//
// M4, "Tap all nonland permanents target opponent controls. They don't untap
// during their controller's next untap step" (Kiora Bests the Sea God, chapter
// II): two printed sentences, one action. The second says "they", meaning the
// ones just tapped, so it folds into the first — the pattern Act of Treason's
// "Untap it." already uses. Emitting the tap without the rider would be a
// half-resolution that logs success, which is what 0.6.0 E1 exists to prevent.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { parseEffectAtoms, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { progressPhase } from '../../services/gameEngine';

const DRAIN = 'Each opponent loses life equal to the life they lost this turn.';
const KIORA_II = "Tap all nonland permanents target opponent controls. They don't untap during their controller's next untap step.";

const card = (name, typeLine, over = {}) => ({
  instanceId: `m3_${name.replace(/\W/g, '')}`, owner: 'ai',
  name, typeLine, rulesText: '', counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40, stack: [], logHistory: [],
  lifeLostThisTurn: { player: 0, ai: 0 },
  ...over
});

describe('M3 — the life-lost tracker', () => {
  const lose = (state, target, amount) =>
    applyMutations(state, [{ type: 'CHANGE_LIFE', target, amount }], 'player', {});

  it('counts a loss against the side that took it', () => {
    const next = lose(baseState(), 'AI', -3);
    expect(next.lifeLostThisTurn).toEqual({ player: 0, ai: 3 });
  });

  it('accumulates across several losses in the turn', () => {
    let s = lose(baseState(), 'AI', -3);
    s = lose(s, 'AI', -2);
    expect(s.lifeLostThisTurn.ai).toBe(5);
  });

  it('a life GAIN does not cancel it — it is a total of losses, not a net', () => {
    // "The life they lost this turn" is a running total. A player who loses 3
    // and gains 3 has still lost 3, and Warlock Class drains for 3.
    let s = lose(baseState(), 'AI', -3);
    s = lose(s, 'AI', +3);
    expect(s.lifeLostThisTurn.ai).toBe(3);
    expect(s.aiLife).toBe(40);
  });

  it('is cleared when the turn changes', () => {
    const played = { ...baseState({ lifeLostThisTurn: { player: 4, ai: 7 } }),
      currentPhase: 'end', activePlayer: 'player', turnNumber: 3,
      playerManaPool: {}, aiManaPool: {}, playerExile: [], aiExile: [] };
    const next = progressPhase(played);
    expect(next.activePlayer).toBe('ai');       // the turn did change
    expect(next.lifeLostThisTurn).toEqual({ player: 0, ai: 0 });
  });
});

describe('M3 — the clause that reads it', () => {
  it('drains the opponent for what they lost', () => {
    const [atom] = parseEffectAtoms(DRAIN);
    expect(atom.kind).toBe('drainEqualLifeLost');
    const muts = toMutations({ effects: [atom] }, {
      controller: 'player', state: baseState({ lifeLostThisTurn: { player: 0, ai: 5 } })
    });
    // The four-seat series, step 1B — the emitter writes the LOWERCASE seat id
    // (the applier reads both spellings; the capitalised token was the two-seat
    // form that charges the human for a third seat). Same life change as before.
    expect(muts).toEqual([{ type: 'CHANGE_LIFE', target: 'ai', amount: -5 }]);
  });

  it('emits NOTHING when they have lost none — a silent zero reads as executable', () => {
    const [atom] = parseEffectAtoms(DRAIN);
    expect(toMutations({ effects: [atom] }, { controller: 'player', state: baseState() })).toEqual([]);
  });

  it('emits nothing when there is no tracker at all rather than guessing', () => {
    const [atom] = parseEffectAtoms(DRAIN);
    expect(toMutations({ effects: [atom] }, { controller: 'player', state: {} })).toEqual([]);
  });
});

describe('M4 — tap all, and keep them down', () => {
  const board = () => [
    card('Bear', 'Creature — Bear', { instanceId: 'm4_bear' }),
    card('Ring', 'Artifact', { instanceId: 'm4_ring' }),
    card('Swamp', 'Basic Land — Swamp', { instanceId: 'm4_land' })
  ];

  it('parses as two atoms, because that is how the oracle prints it', () => {
    expect(parseEffectAtoms(KIORA_II).map(e => e.kind))
      .toEqual(['tapAllTargetOpponent', 'skipNextUntap']);
  });

  it('taps every NONLAND permanent and leaves the land alone', () => {
    const muts = toMutations({ effects: parseEffectAtoms(KIORA_II) }, {
      controller: 'player', state: baseState({ aiBattlefield: board() })
    });
    expect(muts.map(m => m.cardId)).toEqual(['m4_bear', 'm4_ring']);
    expect(muts.every(m => m.tapped === true)).toBe(true);
  });

  it('the rider rides the SAME mutation — the two halves cannot be split', () => {
    const muts = toMutations({ effects: parseEffectAtoms(KIORA_II) }, {
      controller: 'player', state: baseState({ aiBattlefield: board() })
    });
    expect(muts.every(m => m.skipNextUntap === true)).toBe(true);
  });

  it('a bare tap with no rider does NOT stamp the flag', () => {
    const muts = toMutations({ effects: parseEffectAtoms('Tap all nonland permanents target opponent controls') }, {
      controller: 'player', state: baseState({ aiBattlefield: board() })
    });
    expect(muts.some(m => m.skipNextUntap)).toBe(false);
  });

  it('the flag survives onto the permanent', () => {
    const state = baseState({ aiBattlefield: board() });
    const next = applyMutations(state, toMutations(
      { effects: parseEffectAtoms(KIORA_II) }, { controller: 'player', state }), 'player', {});
    const bear = next.aiBattlefield.find(c => c.instanceId === 'm4_bear');
    expect(bear.tapped).toBe(true);
    expect(bear.skipNextUntap).toBe(true);
    expect(next.aiBattlefield.find(c => c.instanceId === 'm4_land').tapped).toBe(false);
  });
});

describe('M4 — the untap step consumes the flag exactly once', () => {
  // "NEXT untap step", not "every". The flag is consumed and cleared in the
  // same pass, so a permanent that skipped one untap is an ordinary permanent
  // at the following one. Getting this wrong in the other direction would lock
  // a permanent down permanently, which no card here says.
  const atUntap = (aiBattlefield) => progressPhase({
    ...baseState({ aiBattlefield }),
    currentPhase: 'end', activePlayer: 'player', turnNumber: 4,
    playerManaPool: {}, aiManaPool: {}, playerExile: [], aiExile: []
  });

  it('a flagged permanent stays tapped and loses the flag', () => {
    const bear = card('Bear', 'Creature — Bear',
      { instanceId: 'm4_u1', tapped: true, skipNextUntap: true });
    const next = atUntap([bear]);
    // ASSERTED, not guarded with an early return: a `return` here would make
    // this test pass silently if the phase machinery ever stopped landing on
    // the AI's untap, and a test that can pass without asserting is the trap
    // this milestone already hit once.
    expect(next.activePlayer).toBe('ai');
    expect(next.currentPhase).toBe('untap');
    const after = next.aiBattlefield.find(c => c.instanceId === 'm4_u1');
    expect(after.tapped).toBe(true);
    expect(after.skipNextUntap).toBe(false);
  });

  it('an unflagged permanent untaps as always', () => {
    const bear = card('Bear', 'Creature — Bear', { instanceId: 'm4_u2', tapped: true });
    const next = atUntap([bear]);
    expect(next.activePlayer).toBe('ai');
    expect(next.aiBattlefield.find(c => c.instanceId === 'm4_u2').tapped).toBe(false);
  });
});
