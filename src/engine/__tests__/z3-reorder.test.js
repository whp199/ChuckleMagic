// 0.4.3 Z3 — "look at the top N, then put them back in any order" (Ponder).
//
// Ponder is [reorderTop, shuffle?, draw] and only the reorder was unreadable;
// the shuffle and the draw already emitted. That is what makes it dangerous:
// the moment `reorderTop` PARSES, the ordinary compiled-spell rung would emit
// the shuffle and the draw, report success, and silently skip the only part of
// the card the player cares about — the 0.3.4 V1 tutor failure exactly, where
// Vampiric Tutor paid 2 life and never searched.
//
// So a card carrying a reorderTop that the reorder rung will not take must
// fall through WHOLE.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, soleReorderSpec } from '../abilities';
import { resolveScriptedItem } from '../resolution';

const PONDER = 'Look at the top three cards of your library, then put them back in any order. You may shuffle. Draw a card.';

const sorcery = (name, rulesText) => ({
  instanceId: 'player_s1', owner: 'player', name, typeLine: 'Sorcery', rulesText
});

const libCard = (id, name, owner = 'player') => ({
  instanceId: id, owner, name, typeLine: 'Basic Land', cmc: 0, counters: {}
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [],
  playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [],
  playerLife: 40, aiLife: 40,
  stack: [], logHistory: [],
  ...over
});

describe('the atom', () => {
  it('reads Ponder as reorder + shuffle + draw', () => {
    const effects = compileAbilities(sorcery('Ponder', PONDER)).flatMap(a => a.effects || []);
    expect(effects.map(e => e.kind)).toEqual(['reorderTop', 'shuffle', 'draw']);
    expect(effects[0].amount).toBe(3);
    expect(effects[1].optional).toBe(true);
  });

  it('hands the rung the riders to run AFTERWARDS', () => {
    const spec = soleReorderSpec(compiledSpellEffects(sorcery('Ponder', PONDER)));
    expect(spec.amount).toBe(3);
    expect(spec.thenEffects.map(e => e.kind)).toEqual(['shuffle', 'draw']);
  });
});

describe('the guard — no other rung may skip the decision', () => {
  it('refuses a reorder paired with something the rung cannot service', () => {
    // "Destroy target creature" alongside a reorder: the reorder rung will not
    // take it, so NOBODY may — otherwise the destroy resolves and the reorder
    // vanishes.
    const weird = sorcery('Nonesuch',
      'Look at the top three cards of your library, then put them back in any order. Destroy target creature.');
    expect(compiledSpellEffects(weird)).toEqual([]);
  });

  it('Brainstorm stays refused — its put-back is from HAND, a different shape', () => {
    const brainstorm = sorcery('Brainstorm',
      'Draw three cards, then put two cards from your hand on top of your library in any order.');
    expect(compiledSpellEffects(brainstorm)).toEqual([]);
  });
});

describe('resolution', () => {
  const ponderItem = (controller) => ({
    instanceId: 'stack_1', controller,
    card: { ...sorcery('Ponder', PONDER), instanceId: `${controller}_s1`, owner: controller }
  });

  it('asks the PLAYER, and holds back the optional shuffle', () => {
    const state = baseState({
      playerLibrary: [libCard('L1', 'Island'), libCard('L2', 'Swamp'), libCard('L3', 'Mountain'), libCard('L4', 'Forest')]
    });
    const item = ponderItem('player');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});

    expect(res.handled).toBe(true);
    const req = res.requests[0];
    expect(req.type).toBe('reorderTop');
    expect(req.count).toBe(3);
    expect(req.mayShuffle).toBe(true);
    // The shuffle is a SECOND decision and must not ride along: shuffling away
    // the order the player just chose makes choosing it pointless. Found by
    // driving it — the first version emitted the shuffle unconditionally.
    expect(req.thenMutations.some(m => m.type === 'SHUFFLE_LIBRARY')).toBe(false);
    expect(req.thenMutations.some(m => m.type === 'DRAW_CARDS')).toBe(true);
  });

  it('the AI answers deterministically: keeps the order, does not shuffle', () => {
    const state = baseState({
      aiLibrary: [libCard('A1', 'Swamp', 'ai'), libCard('A2', 'Forest', 'ai'), libCard('A3', 'Island', 'ai')]
    });
    const item = ponderItem('ai');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});

    expect(res.handled).toBe(true);
    expect(res.requests).toBeUndefined();
    // Drew the top card, order otherwise untouched.
    expect(res.state.aiHand.map(c => c.name)).toEqual(['Swamp']);
    expect(res.state.aiLibrary.map(c => c.name)).toEqual(['Forest', 'Island']);
    expect(res.state.aiGraveyard.map(c => c.name)).toEqual(['Ponder']);
  });

  it('does not fall over on a library shorter than the look', () => {
    const state = baseState({ playerLibrary: [libCard('L1', 'Island')] });
    const item = ponderItem('player');
    const res = resolveScriptedItem({ ...state, stack: [item] }, item, {});
    expect(res.requests[0].count).toBe(3);   // the component clamps to what exists
  });
});
