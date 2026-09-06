// 0.7.7 W2 — CR 400.7: a card that changes zones becomes a NEW OBJECT.
//
// Reported live: "when Sheoldred, Whispering One reanimated Overlord as a
// creature it seems to have kept its counters and came back with 8."
// Reproduced, and worse than reported: a creature died carrying counters,
// marked damage, until-end-of-turn buffs and attacking:true, sat in the
// graveyard with all of it, and returned to the battlefield still carrying
// every field.
//
// Scrubbed on ENTRY, not on departure: a leaves-the-battlefield trigger looks
// back at the object as it was (CR 603.10a) — Chasm Skulker counts the +1/+1
// counters it had WHEN it died — so the departing copy keeps its state and
// the returning one, a different object, does not.

import { describe, it, expect } from 'vitest';
import { applyMutations, enterBattlefield } from '../mutations';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `w2_${name.replace(/\W/g, '')}`, owner: over.owner || 'player',
  name, typeLine: over.typeLine || 'Creature — Avatar Horror', rulesText: over.rulesText || '',
  counters: over.counters ?? 0, tapped: false, power: 3, toughness: 3, ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
  playerLibrary: [], aiLibrary: [], playerExile: [], aiExile: [],
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], currentPhase: 'main1', activePlayer: 'player',
  ...over
});

describe('W2 — a permanent returning from the graveyard is a new object', () => {
  it('the reported repro: counters do not come back with it', () => {
    const overlord = card('Overlord of the Balemurk', {
      counters: { time: 5, '+1/+1': 3 }, damageMarked: 2
    });
    let s = baseState({ playerGraveyard: [overlord] });
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: overlord.instanceId, to: 'battlefield', controller: 'player' }], 'player', {});
    const back = s.playerBattlefield.find(c => c.instanceId === overlord.instanceId);
    expect(back).toBeTruthy();
    const counters = back.counters;
    expect(counters === 0 || counters === undefined || Object.keys(counters || {}).length === 0).toBe(true);
    expect(back.damageMarked || 0).toBe(0);
  });

  it('combat flags and until-end-of-turn buffs do not survive either', () => {
    const dead = card('Beater', {
      tempPower: 4, tempToughness: 4, tempGrants: ['indestructible'], indestructible: true,
      attacking: true, blocking: 'someone', blockedBy: ['x'], counters: { '+1/+1': 2 }
    });
    const next = enterBattlefield(baseState(), dead, 'player', {});
    const back = next.playerBattlefield.find(c => c.instanceId === dead.instanceId);
    expect(back.tempPower || 0).toBe(0);
    expect(back.tempGrants).toBeUndefined();
    expect(back.indestructible).toBeUndefined();
    expect(back.attacking).toBeFalsy();
    expect(back.blocking).toBeFalsy();
  });

  it('a borrowed-control marker does not ride along', () => {
    const stolen = card('Stolen Thing', { controlSourceId: 'w2_thief', controlUntilEndOfTurn: true });
    const next = enterBattlefield(baseState(), stolen, 'player', {});
    const back = next.playerBattlefield.find(c => c.instanceId === stolen.instanceId);
    expect(back.controlSourceId).toBeUndefined();
    expect(back.controlUntilEndOfTurn).toBeUndefined();
  });

  it('the DEPARTING copy keeps its counters — death triggers look back (CR 603.10a)', () => {
    const skulker = card('Chasm Skulker', {
      typeLine: 'Creature — Squid Horror', counters: { '+1/+1': 4 },
      rulesText: 'Whenever you draw a card, put a +1/+1 counter on this creature.\nWhen this creature dies, create X 1/1 blue Squid creature tokens with islandwalk, where X is the number of +1/+1 counters on this creature.'
    });
    let s = baseState({ playerBattlefield: [skulker] });
    s = applyMutations(s, [{ type: 'MOVE_CARD', cardId: skulker.instanceId, to: 'graveyard', controller: 'player' }], 'player', {});
    const inGrave = s.playerGraveyard.find(c => c.instanceId === skulker.instanceId);
    expect(inGrave.counters).toBeUndefined();
    expect(s.playerBattlefield.filter(c => c.isToken && /Squid/.test(c.typeLine))).toHaveLength(4);
  });

  it('entry-time stamps still land: a planeswalker arrives with its loyalty', () => {
    // This test was VACUOUS until the 0.7.7 whole-diff review, which proved it
    // by reverting `withStartingLoyalty` to the identity and watching the file
    // stay green. Two mistakes compounded: the fixture set `startingLoyalty: 4`
    // while `startingLoyalty()` reads `card.loyalty`, so the stamp never ran at
    // all; and the sole assertion was `not.toBe(99)`, which the SCRUB alone
    // satisfies — the test could not tell the stamp from its absence.
    //
    // Now it names the number, so it fails if the stamp stops running, and
    // still checks the stale value is gone, so it fails if the scrub does.
    const walker = card('Test Walker', {
      typeLine: 'Legendary Planeswalker — Test', loyalty: 4,
      rulesText: '+1: Draw a card.', power: null, toughness: null
    });
    const next = enterBattlefield(baseState(), { ...walker, counters: { loyalty: 99 } }, 'player', {});
    const back = next.playerBattlefield.find(c => c.instanceId === walker.instanceId);
    expect(back.counters?.loyalty).toBe(4);
  });
});
