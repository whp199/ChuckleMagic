// 0.7.23 ZO — Esix, Fractal Bloom: "The first time you would create one or
// more tokens during each of your turns, you may instead choose a creature
// other than Esix and create that many tokens that are copies of that
// creature."
//
// Reported live: Deep Forest Hermit's four Squirrels arrived with no offer to
// make them four Hermits — the deck's whole plan. A CR 614 replacement with a
// choice: replaceMutation hands the applier an ESIX_REPLACE carrying the
// original token mutation; the applier stamps Esix used for the turn, asks
// the player through the card-pick channel (both battlefields), or picks the
// AI's best creature. Declining keeps the printed tokens.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { hasReplacementEffect, tokenCopyReplacerOf } from '../replacements';
import { poolFor } from '../cardPick';
import { tokenCopySpec } from '../tokens';
import { turnOrdinal } from '../phases';

const ESIX = (side) => ({ instanceId: `${side}_esix`, owner: side, name: 'Esix, Fractal Bloom', typeLine: 'Legendary Creature — Fractal',
  rulesText: 'Flying\nThe first time you would create one or more tokens during each of your turns, you may instead choose a creature other than Esix and create that many tokens that are copies of that creature.',
  power: '4', toughness: '4', counters: 0, tapped: false });
const HERMIT = (side) => ({ instanceId: `${side}_hermit`, owner: side, name: 'Deep Forest Hermit', typeLine: 'Creature — Elf Druid',
  rulesText: 'Vanishing 3 (This creature enters with three time counters on it. At the beginning of your upkeep, remove a time counter from it. When the last is removed, sacrifice it.)\nWhen this creature enters, create four 1/1 green Squirrel creature tokens.\nSquirrels you control get +1/+1.',
  power: '1', toughness: '1', counters: { time: 3 }, cmc: 4 });
const SQUIRRELS = (controller) => ({ type: 'CREATE_TOKEN', controller, name: 'Squirrel Token', typeLine: 'Token Creature — Squirrel', power: 1, toughness: 1, color: 'green', amount: 4 });
const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40, stack: [], logHistory: [], turnNumber: 5, activePlayer: 'player', ...over
});

describe('ZO — the reader', () => {
  it('is a replacement the report can see, live only on its controller\'s turn and unused', () => {
    expect(hasReplacementEffect(ESIX('player'))).toBe(true);
    expect(tokenCopyReplacerOf(state({ playerBattlefield: [ESIX('player')] }), 'player')?.name).toBe('Esix, Fractal Bloom');
    expect(tokenCopyReplacerOf(state({ playerBattlefield: [ESIX('player')], activePlayer: 'ai' }), 'player')).toBeNull();
    const used = state(); expect(tokenCopyReplacerOf({ ...used, playerBattlefield: [{ ...ESIX('player'), esixUsedTurn: turnOrdinal(used) }] }, 'player')).toBeNull();
  });
});

describe('ZO — the player is asked', () => {
  it('parks a two-board pick with the printed tokens riding along, and stamps Esix used', () => {
    const s = state({ playerBattlefield: [ESIX('player'), HERMIT('player')], aiBattlefield: [{ ...HERMIT('ai'), instanceId: 'ai_bear', name: 'Bear', typeLine: 'Creature — Bear', rulesText: '', power: '2', toughness: '2' }] });
    const next = applyMutations(s, [SQUIRRELS('player')], 'player', {});
    expect(next.playerBattlefield.filter(c => /Squirrel/.test(c.name))).toHaveLength(0);
    expect(next.pendingCardPick).toMatchObject({ action: 'esixCopy', min: 0, count: 1, sourceCardName: 'Esix, Fractal Bloom' });
    expect(next.pendingCardPick.rider.original).toMatchObject({ type: 'CREATE_TOKEN', amount: 4, esixResolved: true });
    expect(poolFor(next, next.pendingCardPick).map(c => c.name).sort()).toEqual(['Bear', 'Deep Forest Hermit']);
    expect(next.playerBattlefield.find(c => c.name === 'Esix, Fractal Bloom').esixUsedTurn).toBe(turnOrdinal(s));
  });
  it('the copy: four Hermits instead of four Squirrels; the decline: four Squirrels', () => {
    const s = state({ playerBattlefield: [ESIX('player'), HERMIT('player')] });
    const asked = applyMutations(s, [SQUIRRELS('player')], 'player', {});
    const original = asked.pendingCardPick.rider.original;
    const copied = applyMutations({ ...asked, pendingCardPick: null },
      [{ ...tokenCopySpec(HERMIT('player'), { controller: 'player', amount: original.amount }), esixResolved: true }], 'player', {});
    const hermits = copied.playerBattlefield.filter(c => c.name === 'Deep Forest Hermit');
    expect(hermits).toHaveLength(5);
    expect(hermits.filter(c => c.isToken)).toHaveLength(4);
    // a copy enters with what its text says it enters with — three time counters
    expect(hermits.filter(c => c.isToken).every(c => c.counters?.time === 3)).toBe(true);
    expect(copied.pendingCardPick).toBeFalsy();
    const declined = applyMutations({ ...asked, pendingCardPick: null }, [original], 'player', {});
    expect(declined.playerBattlefield.filter(c => /Squirrel/.test(c.name))).toHaveLength(4);
    expect(declined.pendingCardPick).toBeFalsy();
  });
  it('the SECOND token creation of the turn is not replaced, nor one on the opponent\'s turn', () => {
    const s = state({ playerBattlefield: [ESIX('player'), HERMIT('player')] });
    const asked = applyMutations(s, [SQUIRRELS('player')], 'player', {});
    const again = applyMutations({ ...asked, pendingCardPick: null }, [SQUIRRELS('player')], 'player', {});
    expect(again.playerBattlefield.filter(c => /Squirrel/.test(c.name))).toHaveLength(4);
    expect(again.pendingCardPick).toBeFalsy();
    const theirs = applyMutations(state({ playerBattlefield: [ESIX('player'), HERMIT('player')], activePlayer: 'ai' }), [SQUIRRELS('player')], 'player', {});
    expect(theirs.playerBattlefield.filter(c => /Squirrel/.test(c.name))).toHaveLength(4);
  });
  it('with no creature other than Esix, the printed tokens are made', () => {
    const only = applyMutations(state({ playerBattlefield: [ESIX('player')] }), [SQUIRRELS('player')], 'player', {});
    expect(only.playerBattlefield.filter(c => /Squirrel/.test(c.name))).toHaveLength(4);
    expect(only.pendingCardPick).toBeFalsy();
  });
});

describe('ZO — the AI picks its best creature', () => {
  it('copies the biggest non-Esix creature on either board, once per turn', () => {
    const s = state({ activePlayer: 'ai', aiBattlefield: [ESIX('ai'), HERMIT('ai')],
      playerBattlefield: [{ ...HERMIT('player'), instanceId: 'player_titan', name: 'Titan', typeLine: 'Creature — Giant', rulesText: '', power: '6', toughness: '6' }] });
    const next = applyMutations(s, [SQUIRRELS('ai')], 'ai', {});
    expect(next.aiBattlefield.filter(c => c.name === 'Titan' && c.isToken)).toHaveLength(4);
    expect(next.aiBattlefield.filter(c => /Squirrel/.test(c.name))).toHaveLength(0);
    expect(next.logHistory.join('\n')).toMatch(/AI creates 4 token copies of "Titan" instead of 4 "Squirrel Token"/);
    const again = applyMutations(next, [SQUIRRELS('ai')], 'ai', {});
    expect(again.aiBattlefield.filter(c => /Squirrel/.test(c.name))).toHaveLength(4);
  });
});
