// Deck D — Phial of Galadriel's "If you would gain life while you have 5 or
// less life, you gain twice that much life instead", and the unconditional
// doublers with it (Rhox Faithmender). A CR 614 replacement on the gaining
// player's own event, read by the three life writers: the CHANGE_LIFE applier,
// the lifelink hit writer, the combat ledger. Each source applies once.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { resolveCombatDamage } from '../../services/combatResolve';
import { replaceLifeGain } from '../lifeGain';
import { lifeGainDoublerOf } from '../lifeGainShape';
import { hasReplacementEffect } from '../replacements';
import { fourSeatState, twoSeatState, phial, faithmender, nighthawk, archfiend, bear, PHIAL_TEXT } from './deckd.fixture';

const gain = (state, target, amount) => applyMutations(state, [{ type: 'CHANGE_LIFE', target, amount }], target, {});

describe('the reader', () => {
  it('reads the gated and the unconditional doubler and claims them', () => {
    expect(lifeGainDoublerOf(PHIAL_TEXT.split('\n')[1])).toEqual({ maxLife: 5 });
    expect(lifeGainDoublerOf('If you would gain life, you gain twice that much life instead.')).toEqual({ maxLife: null });
    // EDHREC cluster 160 — the additive form is read too (Cleric Class, Angel of Vitality).
    expect(lifeGainDoublerOf('If you would gain life, you gain that much life plus 1 instead.')).toEqual({ maxLife: null, plus: 1 });
    expect(hasReplacementEffect({ rulesText: PHIAL_TEXT.split('\n')[1] })).toBe(true);
    expect(hasReplacementEffect(faithmender('ai'))).toBe(true);
  });

  it('replaceLifeGain reads the life total as the event would happen', () => {
    const low = fourSeatState({ ai2Battlefield: [phial('ai2')], ai2Life: 5 });
    expect(replaceLifeGain(low, 'ai2', 3)).toEqual({ amount: 6, lines: ['[Replacement] "Phial of Galadriel": AI2 gains 6 life instead of 3.'] });
    expect(replaceLifeGain({ ...low, ai2Life: 6 }, 'ai2', 3)).toEqual({ amount: 3, lines: [] });
    expect(replaceLifeGain(low, 'ai', 3).amount).toBe(3);
    expect(replaceLifeGain(low, 'ai2', -3).amount).toBe(-3);
  });
});

describe('the CHANGE_LIFE applier', () => {
  it('doubles at 5 or less, not at 6; the turn tracker records the doubled amount', () => {
    const at5 = gain(fourSeatState({ ai2Battlefield: [phial('ai2')], ai2Life: 5 }), 'ai2', 3);
    expect(at5.ai2Life).toBe(11);
    expect(at5.lifeGainedThisTurn.ai2).toBe(6);
    expect(at5.logHistory.join('\n')).toMatch(/AI2 gains 6 life instead of 3\./);
    expect(gain(fourSeatState({ ai2Battlefield: [phial('ai2')], ai2Life: 6 }), 'ai2', 3).ai2Life).toBe(9);
  });

  it('two doublers are four times; a phased-out one is nothing', () => {
    const s = fourSeatState({ ai2Battlefield: [phial('ai2'), faithmender('ai2')], ai2Life: 2 });
    expect(gain(s, 'ai2', 2).ai2Life).toBe(10);
    const phased = fourSeatState({ ai2Battlefield: [phial('ai2', { phasedOut: true })], ai2Life: 2 });
    expect(gain(phased, 'ai2', 2).ai2Life).toBe(4);
  });

  it("an opponent's prohibition beats the doubling: nothing is gained", () => {
    const s = fourSeatState({ ai2Battlefield: [phial('ai2')], ai2Life: 3, aiBattlefield: [archfiend('ai')] });
    expect(gain(s, 'ai2', 4).ai2Life).toBe(3);
  });

  it('a loss is never doubled', () => {
    expect(gain(fourSeatState({ ai2Battlefield: [phial('ai2')], ai2Life: 5 }), 'ai2', -2).ai2Life).toBe(3);
  });
});

describe('lifelink', () => {
  it('non-combat lifelink damage gains twice as much at low life', () => {
    const hawk = nighthawk('ai2');
    const s = fourSeatState({ ai2Battlefield: [phial('ai2'), hawk], ai2Life: 4, aiBattlefield: [bear('ai', 'victim')] });
    const after = applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: 'ai_victim', amount: 2, sourceCard: hawk, sourceSide: 'ai2' }], 'ai2', {});
    expect(after.ai2Life).toBe(8);
    expect(after.lifeGainedThisTurn.ai2).toBe(4);
    expect(after.logHistory.join('\n')).toMatch(/AI2 gains 4 life from "Vampire Nighthawk"'s lifelink\./);
  });

  it('combat lifelink at low life gains twice as much; the ledger says so', () => {
    const hawk = { ...nighthawk('player'), attacking: true, tapped: true, attackingPlayer: 'ai2' };
    const s = fourSeatState({
      playerBattlefield: [hawk, phial('player')], playerLife: 3,
      currentPhase: 'declareBlockers', activePlayer: 'player', priorityPlayer: 'ai', attackersDeclared: true, blocksDeclared: true
    });
    const batch = resolveCombatDamage(s).steps[0];
    expect(batch.state.playerLife).toBe(7);
    expect(batch.state.ai2Life).toBe(38);
    expect(batch.state.lifeGainedThisTurn.player).toBe(4);
    expect(batch.state.logHistory.join('\n')).toMatch(/Combat: \[Replacement\] "Phial of Galadriel": PLAYER gains 4 life instead of 2\./);
  });

  it("at two seats the human's Phial doubles a Rhox Faithmender's combat lifelink at low life — twice over", () => {
    const rhino = { ...faithmender('player'), attacking: true, tapped: true, attackingPlayer: 'ai' };
    const s = twoSeatState({ playerBattlefield: [rhino, phial('player')], playerLife: 5, currentPhase: 'declareBlockers', activePlayer: 'player', priorityPlayer: 'ai', attackersDeclared: true, blocksDeclared: true });
    const batch = resolveCombatDamage(s).steps[0];
    expect(batch.state.playerLife).toBe(9);
    expect(batch.state.aiLife).toBe(39);
  });
});
