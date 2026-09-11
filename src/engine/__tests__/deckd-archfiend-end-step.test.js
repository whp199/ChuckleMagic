// Deck D — Archfiend of Despair's end-step drain: "At the beginning of each
// end step, each opponent loses life equal to the life that player lost this
// turn." The Warlock Class level-3 atom (0.6.7 M3) with Archfiend's wording;
// "each end step" is every seat's, and the amount is each opponent's OWN row
// of the turn tracker, read at resolution.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { parseEffectAtoms, compileAbilities, stackedEffectRequired } from '../abilities';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { applyMutations } from '../mutations';
import { fourSeatState, twoSeatState, eliminated, lifeOf, archfiend, top, human } from './deckd.fixture';

const ARCH_DRAIN = 'Each opponent loses life equal to the life that player lost this turn.';
const WARLOCK_DRAIN = 'Each opponent loses life equal to the life they lost this turn.';

describe('the clause', () => {
  it('both printed wordings are the one atom', () => {
    expect(parseEffectAtoms(ARCH_DRAIN)).toEqual([{ kind: 'drainEqualLifeLost', raw: ARCH_DRAIN.replace(/\.$/, '') }]);
    expect(parseEffectAtoms(WARLOCK_DRAIN)).toEqual([{ kind: 'drainEqualLifeLost', raw: WARLOCK_DRAIN.replace(/\.$/, '') }]);
  });

  it("compiles as Archfiend's third ability, reminder text dropped, and uses the stack", () => {
    const abilities = compileAbilities(archfiend('ai2'));
    const drain = abilities.find(a => a.kind === 'triggered');
    expect(drain.trigger).toBe('At the beginning of each end step');
    expect(drain.effects).toEqual([{ kind: 'drainEqualLifeLost', raw: 'each opponent loses life equal to the life that player lost this turn' }]);
    expect(drain.confidence).toBe('parsed');
    expect(stackedEffectRequired(drain)).toBe(true);
  });
});

describe('on a four-seat board', () => {
  const board = (over = {}) => fourSeatState({
    ai2Battlefield: [archfiend('ai2')],
    lifeLostThisTurn: { player: 3, ai: 0, ai2: 2, ai3: 5 },
    ...over
  });

  it("triggers on an OPPONENT's end step and drains each opponent for what that player lost", () => {
    const stacked = emitEvent(board(), { type: 'endStep', controller: 'ai' }, {}).state;
    expect(stacked.stack.map(i => [i.card.name, i.controller])).toEqual([['Archfiend of Despair End Step Trigger', 'ai2']]);
    const res = resolveScriptedItem(stacked, top(stacked), {});
    expect(res.handled).toBe(true);
    expect(lifeOf(res.state)).toEqual({ player: 37, ai: 40, ai2: 40, ai3: 35 });
    expect(res.state.stack).toEqual([]);
  });

  it("triggers on its controller's own end step too", () => {
    const stacked = emitEvent(board(), { type: 'endStep', controller: 'ai2' }, {}).state;
    expect(stacked.stack).toHaveLength(1);
    expect(lifeOf(resolveScriptedItem(stacked, top(stacked), {}).state)).toEqual({ player: 37, ai: 40, ai2: 40, ai3: 35 });
  });

  it('a seat that lost nothing this turn is not touched; a departed seat is not read', () => {
    const gone = eliminated(board({ lifeLostThisTurn: { player: 0, ai: 0, ai2: 9, ai3: 5 } }), 'ai3');
    const stacked = emitEvent(gone, { type: 'endStep', controller: 'ai' }, {}).state;
    const res = resolveScriptedItem(stacked, top(stacked), {});
    expect(lifeOf(res.state)).toEqual({ player: 40, ai: 40, ai2: 40, ai3: 40 });
  });

  it('the drain itself is a loss: the tracker grows, so nothing is double-read within one resolution', () => {
    const stacked = emitEvent(board(), { type: 'endStep', controller: 'ai' }, {}).state;
    const res = resolveScriptedItem(stacked, top(stacked), {});
    expect(res.state.lifeLostThisTurn).toEqual({ player: 6, ai: 0, ai2: 2, ai3: 10 });
  });

  it('composes with the static: a blocked gain does not shrink the drain', () => {
    let s = board({ lifeLostThisTurn: { player: 0, ai: 0, ai2: 0, ai3: 0 } });
    s = applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'player', amount: -4 }], 'player', {});
    s = applyMutations(s, [{ type: 'CHANGE_LIFE', target: 'player', amount: 4 }], 'player', {});
    expect(s.playerLife).toBe(36);
    const stacked = emitEvent(s, { type: 'endStep', controller: 'player' }, {}).state;
    expect(resolveScriptedItem(stacked, top(stacked), {}).state.playerLife).toBe(32);
  });

  it("a human-controlled Archfiend resolves without a request — there is no decision in it", () => {
    const s = human(fourSeatState({ playerBattlefield: [archfiend('player')], lifeLostThisTurn: { player: 1, ai: 2, ai2: 3, ai3: 4 } }), 'player');
    const stacked = emitEvent(s, { type: 'endStep', controller: 'ai3' }, {}).state;
    const res = resolveScriptedItem(stacked, top(stacked), {});
    expect(res.requests).toBeUndefined();
    expect(lifeOf(res.state)).toEqual({ player: 40, ai: 38, ai2: 37, ai3: 36 });
  });
});

describe('at two seats — the value the two-seat game gets', () => {
  it("the AI's Archfiend drains the human at the human's end step", () => {
    const s = twoSeatState({ aiBattlefield: [archfiend('ai')], lifeLostThisTurn: { player: 7, ai: 3 }, activePlayer: 'player' });
    const stacked = emitEvent(s, { type: 'endStep', controller: 'player' }, {}).state;
    expect(stacked.stack).toHaveLength(1);
    expect(lifeOf(resolveScriptedItem(stacked, top(stacked), {}).state)).toEqual({ player: 33, ai: 40 });
  });
});
