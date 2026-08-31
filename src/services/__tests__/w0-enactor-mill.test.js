// 0.7.7 W0 — the enactor could not mill.
//
// The engine has had a MILL applier since 0.2.x, and the enactor's schema
// never mentioned it. Since the enactor is the fallback rung for every card
// the compiler cannot read, "mill four cards" could only ever become a Judge
// line describing a mill that did not happen — measured in the user's saved
// log: five narrated mills across Cemetery Tampering and Overlord of the
// Balemurk, and the library count never moved once.

import { describe, it, expect } from 'vitest';
import { validateEnactorMutations } from '../aiValidation';
import { applyMutations } from '../../engine/mutations';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `w0_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine: over.typeLine || 'Sorcery', rulesText: '', counters: 0, tapped: false, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  ...over
});

const lib = (n) => Array.from({ length: n }, (_, i) => card(`Top${i}`, { instanceId: `w0_t${i}` }));

describe('W0 — MILL is in the enactor vocabulary', () => {
  it('a well-formed MILL is accepted', () => {
    const { accepted, rejected } = validateEnactorMutations(baseState(),
      [{ type: 'MILL', controller: 'player', amount: 4 }]);
    expect(rejected).toHaveLength(0);
    expect(accepted[0]).toEqual({ type: 'MILL', controller: 'player', amount: 4 });
  });

  it('and it actually moves cards — the whole point', () => {
    const state = baseState({ playerLibrary: lib(10) });
    const { accepted } = validateEnactorMutations(state, [{ type: 'MILL', controller: 'player', amount: 4 }]);
    const next = applyMutations(state, accepted, 'player', {});
    expect(next.playerLibrary).toHaveLength(6);
    expect(next.playerGraveyard).toHaveLength(4);
  });

  it('a hallucinated amount is bounded, not obeyed', () => {
    const { accepted } = validateEnactorMutations(baseState(), [{ type: 'MILL', controller: 'player', amount: 999 }]);
    expect(accepted[0].amount).toBe(20);
  });

  it('a bad controller or a non-positive amount is refused', () => {
    const { rejected } = validateEnactorMutations(baseState(), [
      { type: 'MILL', controller: 'nobody', amount: 3 },
      { type: 'MILL', controller: 'player', amount: 0 }
    ]);
    expect(rejected).toHaveLength(2);
  });

  it('an unknown type is still refused — the default is unchanged', () => {
    const { rejected } = validateEnactorMutations(baseState(), [{ type: 'ASCEND_TO_GODHOOD' }]);
    expect(rejected).toHaveLength(1);
  });
});

describe('W1 — three more the engine always had', () => {
  const bear = card('Grizzly Bears', { typeLine: 'Creature — Bear', instanceId: 'w0_bear', power: 2, toughness: 2 });

  it('DAMAGE_CREATURE needs a real target and a positive amount', () => {
    const state = baseState({ playerBattlefield: [bear] });
    expect(validateEnactorMutations(state, [{ type: 'DAMAGE_CREATURE', cardId: 'w0_bear', amount: 3 }]).accepted)
      .toEqual([{ type: 'DAMAGE_CREATURE', cardId: 'w0_bear', amount: 3 }]);
    expect(validateEnactorMutations(state, [{ type: 'DAMAGE_CREATURE', cardId: 'ghost', amount: 3 }]).rejected)
      .toHaveLength(1);
  });

  it('EXILE_TOP is accepted but can never carry a play permission', () => {
    const { accepted } = validateEnactorMutations(baseState(),
      [{ type: 'EXILE_TOP', from: 'ai', amount: 2, castPermission: { by: 'ai', free: true } }]);
    expect(accepted[0]).toEqual({ type: 'EXILE_TOP', from: 'ai', amount: 2 });
    expect(accepted[0].castPermission).toBeUndefined();
  });

  it('EXILE_ZONE only ever exiles graveyards', () => {
    expect(validateEnactorMutations(baseState(), [{ type: 'EXILE_ZONE', zone: 'graveyard', side: 'both' }]).accepted)
      .toHaveLength(1);
    expect(validateEnactorMutations(baseState(), [{ type: 'EXILE_ZONE', zone: 'hand', side: 'ai' }]).rejected)
      .toHaveLength(1);
  });

  it('a MOVE_CARD with an invented id is refused, not silently dropped', () => {
    // The user's log: handed "return a creature card from your graveyard to
    // your hand", the model emitted MOVE_CARD with an id that existed
    // nowhere, because the prompt rendered graveyards as bare names. The
    // applier warned to the console and moved nothing, so the player saw
    // only prose.
    const real = card('Avacyn, Angel of Hope', { instanceId: 'w0_avacyn' });
    const state = baseState({ playerGraveyard: [real] });
    const good = validateEnactorMutations(state,
      [{ type: 'MOVE_CARD', cardId: 'w0_avacyn', to: 'hand', controller: 'player' }]);
    expect(good.accepted).toHaveLength(1);
    const bad = validateEnactorMutations(state,
      [{ type: 'MOVE_CARD', cardId: 'player_invented_id', to: 'hand', controller: 'player' }]);
    expect(bad.accepted).toHaveLength(0);
    expect(bad.rejected[0].reason).toMatch(/no card with id/i);
  });

  it('the deliberately withheld ones stay withheld', () => {
    const { rejected } = validateEnactorMutations(baseState(), [
      { type: 'ADD_MANA', controller: 'ai', mana: { B: 5 } },
      { type: 'GRANT_TEMP', cardIds: ['w0_bear'], flags: ['indestructible'] },
      { type: 'COUNTER_STACK_ITEM' }
    ]);
    expect(rejected).toHaveLength(3);
  });
});
