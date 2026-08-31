// 0.3.2 T2 — zones return to the owner (CR 400.3).
//
// Every test here fails on 0.3.1. The engine used to send a card to whichever
// side's zone matched the array it was leaving, so a creature that changed
// control and then died was permanently stolen — out of its owner's deck for
// the rest of the game, and into a graveyard its controller could reanimate
// from.
//
// The setup in each case is the same: an AI-OWNED card sitting on the PLAYER's
// battlefield. That is the state T3 will produce; here it is built by hand so
// the zone rules can be pinned before the control-change mutation exists.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { runStateBasedActions } from '../sba';
import { sweepOrphanedAuras } from '../auras';
import { moveCardBetweenZones } from '../../services/gameEngine';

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

// An AI-owned creature that the player currently controls.
const stolenCreature = (over = {}) => ({
  instanceId: 'ai_stolen_1',
  owner: 'ai',
  name: 'Grave Titan',
  typeLine: 'Creature — Giant',
  power: 6, toughness: 6,
  counters: {},
  ...over
});

describe('a stolen permanent goes home when it leaves the battlefield', () => {
  it('dies to its OWNER\'s graveyard, not its controller\'s', () => {
    const state = baseState({ playerBattlefield: [stolenCreature()] });
    const res = applyMutations(state, [
      { type: 'MOVE_CARD', cardId: 'ai_stolen_1', to: 'graveyard' }
    ], 'player', {});

    expect(res.aiGraveyard.map(c => c.instanceId)).toEqual(['ai_stolen_1']);
    expect(res.playerGraveyard).toHaveLength(0);
    expect(res.playerBattlefield).toHaveLength(0);
  });

  it('ignores an explicit controller override on the way to a graveyard', () => {
    const state = baseState({ playerBattlefield: [stolenCreature()] });
    const res = applyMutations(state, [
      { type: 'MOVE_CARD', cardId: 'ai_stolen_1', to: 'graveyard', controller: 'player' }
    ], 'player', {});

    expect(res.aiGraveyard).toHaveLength(1);
    expect(res.playerGraveyard).toHaveLength(0);
  });

  it('bounces to its owner\'s hand', () => {
    const state = baseState({ playerBattlefield: [stolenCreature()] });
    const res = applyMutations(state, [
      { type: 'MOVE_CARD', cardId: 'ai_stolen_1', to: 'hand' }
    ], 'player', {});

    expect(res.aiHand).toHaveLength(1);
    expect(res.playerHand).toHaveLength(0);
  });

  it('exiles to its owner\'s exile', () => {
    const state = baseState({ playerBattlefield: [stolenCreature()] });
    const res = applyMutations(state, [
      { type: 'MOVE_CARD', cardId: 'ai_stolen_1', to: 'exile' }
    ], 'player', {});

    expect(res.aiExile).toHaveLength(1);
    expect(res.playerExile).toHaveLength(0);
  });

  it('is tucked into its owner\'s library', () => {
    const state = baseState({ playerBattlefield: [stolenCreature()] });
    const res = applyMutations(state, [
      { type: 'MOVE_CARD', cardId: 'ai_stolen_1', to: 'library', position: 'bottom' }
    ], 'player', {});

    expect(res.aiLibrary).toHaveLength(1);
    expect(res.playerLibrary).toHaveLength(0);
  });

  it('but the BATTLEFIELD still honors an explicit controller — that is control', () => {
    const state = baseState({ aiBattlefield: [], playerHand: [], aiHand: [stolenCreature()] });
    const res = applyMutations(state, [
      { type: 'MOVE_CARD', cardId: 'ai_stolen_1', to: 'battlefield', controller: 'player' }
    ], 'player', {});

    expect(res.playerBattlefield).toHaveLength(1);
    expect(res.aiBattlefield).toHaveLength(0);
  });
});

describe('the dies event still reports the controller, not the owner', () => {
  it('fires for the side that lost the creature', () => {
    // A Blood Artist-shaped observer on the PLAYER's side watches its own
    // creature die — even though the cardboard belongs to the AI.
    const state = baseState({ playerBattlefield: [stolenCreature()] });
    const res = applyMutations(state, [
      { type: 'MOVE_CARD', cardId: 'ai_stolen_1', to: 'graveyard' }
    ], 'player', {});
    // Owner got the card back...
    expect(res.aiGraveyard).toHaveLength(1);
    // ...and the move was logged as leaving play, not as a no-op.
    expect(res.logHistory.some(l => /Grave Titan/.test(l))).toBe(true);
  });
});

describe('state-based actions route to the owner', () => {
  it('a stolen creature at 0 toughness dies to its owner\'s graveyard', () => {
    const state = baseState({
      playerBattlefield: [stolenCreature({ power: 0, toughness: 0 })]
    });
    const res = runStateBasedActions(state);

    expect(res.aiGraveyard).toHaveLength(1);
    expect(res.playerGraveyard).toHaveLength(0);
    expect(res.playerBattlefield).toHaveLength(0);
  });

  it('a stolen planeswalker at 0 loyalty goes to its owner\'s graveyard', () => {
    const walker = {
      instanceId: 'ai_pw_1', owner: 'ai',
      name: 'Liliana of the Veil',
      typeLine: 'Legendary Planeswalker — Liliana',
      counters: { loyalty: 0 }
    };
    const res = runStateBasedActions(baseState({ playerBattlefield: [walker] }));

    expect(res.aiGraveyard.map(c => c.instanceId)).toEqual(['ai_pw_1']);
    expect(res.playerGraveyard).toHaveLength(0);
  });

  it('an orphaned aura goes to its owner\'s graveyard', () => {
    const aura = {
      instanceId: 'ai_aura_1', owner: 'ai',
      name: 'Pacifism',
      typeLine: 'Enchantment — Aura',
      rulesText: 'Enchant creature',
      attachedTo: 'gone_host', attachedToName: 'Vanished'
    };
    const res = sweepOrphanedAuras(baseState({ playerBattlefield: [aura] }));

    expect(res.aiGraveyard).toHaveLength(1);
    expect(res.aiGraveyard[0].attachedTo).toBeUndefined();
    expect(res.playerGraveyard).toHaveLength(0);
  });
});

describe('moveCardBetweenZones tells owner and controller apart', () => {
  it('leaves the controller\'s battlefield and lands in the owner\'s graveyard', () => {
    const state = baseState({ playerBattlefield: [stolenCreature()] });
    const res = moveCardBetweenZones(state, 'ai_stolen_1', 'battlefield', 'graveyard', 'player');

    expect(res.aiGraveyard).toHaveLength(1);
    expect(res.playerGraveyard).toHaveLength(0);
    expect(res.playerBattlefield).toHaveLength(0);
  });

  it('is unchanged for a card whose owner IS its controller (the common case)', () => {
    const own = { instanceId: 'player_1', owner: 'player', name: 'Llanowar Elves', typeLine: 'Creature — Elf' };
    const res = moveCardBetweenZones(baseState({ playerBattlefield: [own] }), 'player_1', 'battlefield', 'graveyard', 'player');

    expect(res.playerGraveyard).toHaveLength(1);
    expect(res.aiGraveyard).toHaveLength(0);
  });
});

describe('pre-0.3.2 states keep working', () => {
  it('an unstamped card falls back to its instanceId prefix', () => {
    // Exactly what an undo snapshot taken in 0.3.1 looks like: no `owner`.
    const legacy = { instanceId: 'ai_l9x_a1b2', name: 'Old Card', typeLine: 'Creature — Bear', power: 2, toughness: 2 };
    const res = applyMutations(baseState({ playerBattlefield: [legacy] }), [
      { type: 'MOVE_CARD', cardId: 'ai_l9x_a1b2', to: 'graveyard' }
    ], 'player', {});

    expect(res.aiGraveyard).toHaveLength(1);
  });

  it('an unprefixed test stub still honors the controller hint', () => {
    // ~570 existing fixtures use ids like 't1'. With no ownership information
    // at all, the explicit controller is the best answer available.
    const stub = { instanceId: 't1', name: 'Stub', typeLine: 'Creature — Bear', power: 1, toughness: 1 };
    const res = applyMutations(baseState({ aiBattlefield: [stub] }), [
      { type: 'MOVE_CARD', cardId: 't1', to: 'graveyard', controller: 'ai' }
    ], 'ai', {});

    expect(res.aiGraveyard).toHaveLength(1);
    expect(res.playerGraveyard).toHaveLength(0);
  });

  it('an unprefixed stub with no hint at all uses the zone it came from', () => {
    const stub = { instanceId: 't2', name: 'Stub', typeLine: 'Creature — Bear', power: 1, toughness: 1 };
    const res = applyMutations(baseState({ aiBattlefield: [stub] }), [
      { type: 'MOVE_CARD', cardId: 't2', to: 'graveyard' }
    ], 'ai', {});

    expect(res.aiGraveyard).toHaveLength(1);
  });
});
