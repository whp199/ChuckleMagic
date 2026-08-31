// 0.4.2 Y7 — Overload (Cyclonic Rift, #48).
//
// The bounce clause always compiled. The card did nothing anyway, because
// "Overload {6}{U}" was unreadable and a compiled spell is all-or-nothing
// (architecture rule 9) — so the highest-ranked card left in the release was
// dead at BOTH costs.
//
// Overload is an alternative cost, which puts it in the class 0.3.4 V2
// already handles, and V2's reasoning transfers unchanged: ignoring an
// alternative cost is safe, because paying the printed cost is always legal.
// A Cyclonic Rift cast for {1}{U} really does bounce one permanent.
//
// The overloaded MODE is then a cast-time choice compiled from the SAME
// source, so the two modes cannot drift into describing different sets.

import { describe, it, expect } from 'vitest';
import { compiledSpellEffects, overloadCost, overloadEffects, toMutations } from '../abilities';
import { applyMutations } from '../mutations';

const rift = {
  name: 'Cyclonic Rift', typeLine: 'Instant', manaCost: '{1}{U}', instanceId: 's_rift',
  rulesText: "Return target nonland permanent you don't control to its owner's hand.\nOverload {6}{U}"
};

const perm = (id, name, typeLine, owner) => ({ instanceId: id, name, typeLine, owner, tapped: true });

const emptyPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });
const board = () => ({
  playerBattlefield: [
    perm('p_bear', 'Grizzly Bears', 'Creature — Bear', 'player'),
    perm('p_forest', 'Forest', 'Basic Land — Forest', 'player')
  ],
  aiBattlefield: [
    perm('a_ogre', 'Ogre', 'Creature — Ogre', 'ai'),
    perm('a_sig', 'Simic Signet', 'Artifact', 'ai'),
    perm('a_isl', 'Island', 'Basic Land — Island', 'ai'),
    { ...perm('a_tok', 'Beast', 'Token Creature — Beast', 'ai'), isToken: true }
  ],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerManaPool: emptyPool(), aiManaPool: emptyPool(),
  logHistory: []
});

describe('Y7 — the card is no longer dead at both costs', () => {
  it('compiles its normal mode', () => {
    expect(compiledSpellEffects(rift).length).toBeGreaterThan(0);
  });

  it('normal mode bounces exactly the chosen target', () => {
    const m = compiledSpellEffects(rift)
      .flatMap(a => toMutations(a, { controller: 'player', sourceCard: rift, targetId: 'a_ogre' }));
    expect(m).toEqual([{ type: 'MOVE_CARD', cardId: 'a_ogre', to: 'hand' }]);
  });

  it('reads the overload cost', () => {
    expect(overloadCost(rift)).toMatchObject({ generic: 6, pips: { U: 1 } });
  });

  it('a card with no overload reports none', () => {
    const bolt = { name: 'Lightning Bolt', typeLine: 'Instant', manaCost: '{R}', rulesText: 'Lightning Bolt deals 3 damage to any target.' };
    expect(overloadCost(bolt)).toBeNull();
  });
});

describe('Y7 — the overloaded mode', () => {
  const overloadMuts = () => overloadEffects(rift)
    .flatMap(a => toMutations(a, { controller: 'player', sourceCard: rift }));

  it('rewrites the single target into a mass effect', () => {
    expect(overloadMuts()).toEqual([
      { type: 'BOUNCE_ALL', filter: { side: 'ai', nonland: true, types: undefined } }
    ]);
  });

  it('honours "you don\'t control" — it never bounces your own board', () => {
    const res = applyMutations(board(), overloadMuts(), 'player', {});
    expect(res.playerBattlefield.map(c => c.name)).toEqual(['Grizzly Bears', 'Forest']);
  });

  it('honours "nonland" — the opponent keeps their lands', () => {
    const res = applyMutations(board(), overloadMuts(), 'player', {});
    expect(res.aiBattlefield.map(c => c.name)).toEqual(['Island']);
  });

  it('returns each card to its OWNER\'s hand (CR 400.3)', () => {
    const res = applyMutations(board(), overloadMuts(), 'player', {});
    expect(res.aiHand.map(c => c.name).sort()).toEqual(['Ogre', 'Simic Signet']);
    expect(res.playerHand).toHaveLength(0);
  });

  it('a token ceases to exist rather than going to a hand', () => {
    const res = applyMutations(board(), overloadMuts(), 'player', {});
    expect(res.aiHand.map(c => c.name)).not.toContain('Beast');
    expect(res.logHistory.some(l => /Beast.*ceases to exist/i.test(l))).toBe(true);
  });

  it('strips battlefield state, so nothing returns still tapped', () => {
    const res = applyMutations(board(), overloadMuts(), 'player', {});
    expect(res.aiHand.every(c => c.tapped === undefined)).toBe(true);
  });
});

describe('Y7 — what overload must REFUSE', () => {
  it('refuses a spell whose effect has no mass form', () => {
    // Silently resolving an eight-mana overload as a single target is
    // unrecoverable for the player — worse than not offering it at all.
    const fake = {
      name: 'Fictional Rift', typeLine: 'Instant', manaCost: '{1}{U}',
      rulesText: 'Counter target spell.\nOverload {6}{U}'
    };
    expect(overloadCost(fake)).toMatchObject({ generic: 6 });
    expect(overloadEffects(fake)).toBeNull();
  });
});
