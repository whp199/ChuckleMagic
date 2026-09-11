// Deck D — "Your opponents can't gain life." (Archfiend of Despair; Erebos,
// God of the Dead) and "Players can't gain life." (Everlasting Torment).
//
// A prohibition, not a replacement: every GAIN for a forbidden seat does not
// happen — a gain atom, lifelink on non-combat damage, lifelink in combat —
// and every LOSS, every payment and the turn's loss tracker are untouched.
// Read off the board by the three life writers through lifeGain.js.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { resolveCombatDamage } from '../../services/combatResolve';
import { lifeGainBlockers, cantGainLife } from '../lifeGain';
import { lifeGainProhibitionOf } from '../lifeGainShape';
import { staticClauseServed, ownsStaticGrant } from '../statics';
import {
  fourSeatState, twoSeatState, eliminated, lifeOf,
  archfiend, erebos, torment, nighthawk, bear, perm
} from './deckd.fixture';

const gain = (state, target, amount, controller = target) =>
  applyMutations(state, [{ type: 'CHANGE_LIFE', target, amount }], controller, {});

describe('the sentence reader', () => {
  it('reads the three printed audiences and nothing else', () => {
    expect(lifeGainProhibitionOf("Your opponents can't gain life.")).toEqual({ audience: 'opponents' });
    expect(lifeGainProhibitionOf("Players can't gain life.")).toEqual({ audience: 'all' });
    expect(lifeGainProhibitionOf("You can't gain life.")).toEqual({ audience: 'you' });
    expect(lifeGainProhibitionOf("Your opponents can't gain life during your turn.")).toBeNull();
    expect(lifeGainProhibitionOf("Damage can't be prevented.")).toBeNull();
    expect(lifeGainProhibitionOf('')).toBeNull();
  });

  it('is claimed by the statics scan for the coverage report, one sentence of a multi-line card', () => {
    expect(staticClauseServed(archfiend('ai2'), "Your opponents can't gain life.")).toBe(true);
    expect(staticClauseServed(erebos('ai2'), "Your opponents can't gain life.")).toBe(true);
    expect(staticClauseServed(torment('ai2'), "Players can't gain life.")).toBe(true);
    // The sibling sentence on the same card is somebody else's question.
    expect(staticClauseServed(torment('ai2'), "Damage can't be prevented.")).toBe(false);
    expect(ownsStaticGrant(archfiend('ai2'))).toBe(true);
  });
});

describe('who is forbidden, on a four-seat board', () => {
  it('Archfiend forbids every opponent and never its controller', () => {
    const s = fourSeatState({ ai2Battlefield: [archfiend('ai2')] });
    expect(lifeGainBlockers(s, 'player')).toEqual([{ name: 'Archfiend of Despair', controller: 'ai2' }]);
    expect(cantGainLife(s, 'ai')).toBe(true);
    expect(cantGainLife(s, 'ai3')).toBe(true);
    expect(cantGainLife(s, 'ai2')).toBe(false);
  });

  it('"Players can\'t gain life." forbids everyone, its controller included', () => {
    const s = fourSeatState({ ai3Battlefield: [torment('ai3')] });
    ['player', 'ai', 'ai2', 'ai3'].forEach(seat => expect(cantGainLife(s, seat)).toBe(true));
  });

  it('"You can\'t gain life." forbids only its controller', () => {
    const s = fourSeatState({ aiBattlefield: [perm('ai', 'curse', 'Probe Curse', 'Enchantment', { rulesText: "You can't gain life." })] });
    expect(cantGainLife(s, 'ai')).toBe(true);
    ['player', 'ai2', 'ai3'].forEach(seat => expect(cantGainLife(s, seat)).toBe(false));
  });

  it('a phased-out Archfiend forbids nobody; a departed one is gone with its seat', () => {
    expect(cantGainLife(fourSeatState({ ai2Battlefield: [archfiend('ai2', { phasedOut: true })] }), 'player')).toBe(false);
    const gone = eliminated(fourSeatState({ ai2Battlefield: [] }), 'ai2');
    expect(cantGainLife(gone, 'player')).toBe(false);
  });

  it('an Archfiend that has lost all its abilities forbids nobody', () => {
    const silence = perm('ai', 'silence', 'Probe Silence', 'Enchantment — Aura',
      { attachedTo: 'ai2_archfiend', rulesText: 'Enchant creature\nEnchanted creature loses all abilities.' });
    const s = fourSeatState({ ai2Battlefield: [archfiend('ai2')], aiBattlefield: [silence] });
    expect(cantGainLife(s, 'player')).toBe(false);
    expect(gain(s, 'ai', 5).aiLife).toBe(45);
  });

  it('no board at all forbids nobody', () => {
    expect(cantGainLife(null, 'player')).toBe(false);
    expect(lifeGainBlockers({}, 'player')).toEqual([]);
  });
});

describe('the CHANGE_LIFE applier', () => {
  it('a gain for a forbidden seat does not happen and says which permanent forbade it', () => {
    const s = fourSeatState({ ai2Battlefield: [archfiend('ai2')] });
    const after = gain(s, 'player', 5);
    expect(after.playerLife).toBe(40);
    expect(after.lifeGainedThisTurn.player).toBe(0);
    expect(after.logHistory.at(-1)).toBe('PLAYER can\'t gain life ("Archfiend of Despair") — +5 life does not happen.');
  });

  it('the controller still gains; a LOSS still lands and is still counted', () => {
    const s = fourSeatState({ ai2Battlefield: [archfiend('ai2')] });
    expect(gain(s, 'ai2', 5).ai2Life).toBe(45);
    const lost = gain(s, 'player', -3);
    expect(lost.playerLife).toBe(37);
    expect(lost.lifeLostThisTurn.player).toBe(3);
  });

  it('a gain that did not happen does not offset the turn\'s losses (the drain reads the tracker)', () => {
    let s = fourSeatState({ ai2Battlefield: [archfiend('ai2')] });
    s = gain(s, 'ai', -4);
    s = gain(s, 'ai', 4);
    expect(s.aiLife).toBe(36);
    expect(s.lifeLostThisTurn.ai).toBe(4);
  });

  it('Erebos on the AI side forbids the human at two seats — the value the two-seat game gets', () => {
    const s = twoSeatState({ aiBattlefield: [erebos('ai')] });
    expect(gain(s, 'player', 3).playerLife).toBe(40);
    expect(gain(s, 'ai', 3).aiLife).toBe(43);
  });
});

describe('lifelink', () => {
  it('non-combat lifelink damage by a forbidden seat gains nothing, and the damage still lands', () => {
    const hawk = nighthawk('ai');
    const s = fourSeatState({ aiBattlefield: [hawk], ai2Battlefield: [archfiend('ai2'), bear('ai2', 'victim')] });
    const after = applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: 'ai2_victim', amount: 2, sourceCard: hawk, sourceSide: 'ai' }], 'ai', {});
    expect(after.aiLife).toBe(40);
    expect(after.ai2Graveyard.map(c => c.name)).toEqual(['Bear victim']);
    expect(after.logHistory.join('\n')).toMatch(/AI can't gain life \("Archfiend of Despair"\) — "Vampire Nighthawk"'s lifelink gains nothing\./);
  });

  it("Archfiend's own controller's lifelink still gains", () => {
    const hawk = nighthawk('ai2');
    const s = fourSeatState({ ai2Battlefield: [archfiend('ai2'), hawk], aiBattlefield: [bear('ai', 'victim')] });
    const after = applyMutations(s, [{ type: 'DAMAGE_CREATURE', cardId: 'ai_victim', amount: 2, sourceCard: hawk, sourceSide: 'ai2' }], 'ai2', {});
    expect(after.ai2Life).toBe(42);
  });

  it('combat lifelink for a forbidden attacker lands as nothing: the ledger says so, the trackers agree', () => {
    const hawk = { ...nighthawk('player'), attacking: true, tapped: true, attackingPlayer: 'ai2' };
    const s = fourSeatState({
      playerBattlefield: [hawk], ai2Battlefield: [archfiend('ai2')],
      currentPhase: 'declareBlockers', activePlayer: 'player', priorityPlayer: 'ai', attackersDeclared: true, blocksDeclared: true
    });
    const batch = resolveCombatDamage(s).steps[0];
    expect(batch.state.playerLife).toBe(40);
    expect(batch.state.ai2Life).toBe(38);
    expect(batch.state.lifeGainedThisTurn.player).toBe(0);
    expect(batch.state.lifeLostThisTurn.ai2).toBe(2);
    expect(batch.state.logHistory.join('\n')).toMatch(/Combat: Player can't gain life \("Archfiend of Despair"\) — 2 life from lifelink does not happen\./);
    expect(batch.state.logHistory.join('\n')).not.toMatch(/Player gains/);
  });

  it('combat lifelink for a seat nobody forbids still gains (the two-seat regression)', () => {
    const hawk = { ...nighthawk('player'), attacking: true, tapped: true, attackingPlayer: 'ai' };
    const s = twoSeatState({
      playerBattlefield: [hawk], currentPhase: 'declareBlockers', activePlayer: 'player', priorityPlayer: 'ai',
      attackersDeclared: true, blocksDeclared: true
    });
    const batch = resolveCombatDamage(s).steps[0];
    expect(lifeOf(batch.state)).toEqual({ player: 42, ai: 38 });
  });
});
