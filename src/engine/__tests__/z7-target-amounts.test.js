// 0.4.3 Z7 — a life amount READ OFF THE TARGET rather than printed.
//
// Feed the Swarm (#84): "Destroy target creature or enchantment. You lose life
// equal to that permanent's mana value." One of the three cards 0.4.2 Y9
// deliberately gave back when `generic-removal` stopped claiming riders it
// could not execute — it had been resolving as FREE removal.
//
// The 0.4.2 Y10 rule governs this one completely. "Pay X life" once did
// `playerLife - "X"`, which is NaN, and `Math.max(0, NaN)` is NaN too — so a
// bad amount does not fail loudly, it silently destroys the life total. Any
// non-numeric amount resolves to a NUMBER first or emits nothing at all.

import { describe, it, expect } from 'vitest';
import { compileAbilities, compiledSpellEffects, toMutations } from '../abilities';

const FEED = "Destroy target creature or enchantment. You lose life equal to that permanent's mana value.";

const feed = () => ({
  instanceId: 'player_s1', owner: 'player', name: 'Feed the Swarm',
  typeLine: 'Sorcery', manaCost: '{1}{B}', rulesText: FEED
});

const board = (cmc) => ({
  playerBattlefield: [],
  aiBattlefield: [{ instanceId: 'T', name: 'Grave Titan', typeLine: 'Creature — Zombie Giant', cmc, counters: {} }],
  stack: [], logHistory: []
});

const muts = (card, state, targetId = 'T') =>
  compiledSpellEffects(card).flatMap(a =>
    toMutations(a, { controller: 'player', sourceCard: card, targetId, state }));

describe('the atom', () => {
  it('reads the rider as a reference, not a number', () => {
    const effects = compileAbilities(feed()).flatMap(a => a.effects || []);
    expect(effects.map(e => e.kind)).toEqual(['destroy', 'life']);
    expect(effects[1]).toMatchObject({ amountRef: 'targetMv', sign: -1, who: 'you' });
    // Crucially NOT a number yet — there is no number to know at parse time.
    expect(effects[1].amount).toBeUndefined();
  });
});

describe('resolution charges the CASTER the target\'s mana value', () => {
  it('a 6-drop costs 6 life', () => {
    expect(muts(feed(), board(6))).toEqual([
      { type: 'MOVE_CARD', cardId: 'T', to: 'graveyard', destroy: true },
      { type: 'CHANGE_LIFE', target: 'player', amount: -6 }
    ]);
  });

  it('a 0-drop costs 0 life, and still says so', () => {
    const m = muts(feed(), board(0));
    expect(m).toContainEqual({ type: 'CHANGE_LIFE', target: 'player', amount: 0 });
  });

  it('scales with the target rather than being fixed', () => {
    const at = (cmc) => muts(feed(), board(cmc)).find(m => m.type === 'CHANGE_LIFE').amount;
    expect([at(1), at(3), at(9)]).toEqual([-1, -3, -9]);
  });
});

describe('the Y10 rule: an unresolvable amount emits NOTHING', () => {
  it('emits no life change when there is no state to read', () => {
    const m = compiledSpellEffects(feed()).flatMap(a =>
      toMutations(a, { controller: 'player', sourceCard: feed(), targetId: 'T', state: null }));
    expect(m.some(x => x.type === 'CHANGE_LIFE')).toBe(false);
  });

  it('emits no life change when the target is not on any battlefield', () => {
    const m = muts(feed(), board(6), 'GONE');
    expect(m.some(x => x.type === 'CHANGE_LIFE')).toBe(false);
  });

  it('emits no life change when the target has no readable mana value', () => {
    const weird = {
      playerBattlefield: [], stack: [], logHistory: [],
      aiBattlefield: [{ instanceId: 'T', name: 'Odd', typeLine: 'Creature', cmc: undefined, counters: {} }]
    };
    expect(muts(feed(), weird).some(x => x.type === 'CHANGE_LIFE')).toBe(false);
  });

  it('NEVER produces NaN — the failure mode that shipped in 0.4.2', () => {
    [null, undefined, 'X', NaN].forEach(cmc => {
      const state = {
        playerBattlefield: [], stack: [], logHistory: [],
        aiBattlefield: [{ instanceId: 'T', name: 'Odd', typeLine: 'Creature', cmc, counters: {} }]
      };
      muts(feed(), state).forEach(m => {
        if (m.type === 'CHANGE_LIFE') expect(Number.isFinite(m.amount)).toBe(true);
      });
    });
  });

  it('a 0-life charge is NOT what an unreadable target falls back to', () => {
    // The distinction that matters: 0 is a real answer for a 0-drop, and
    // silence is the answer for "I could not read it". Falling back to 0 would
    // make Feed the Swarm free removal again — the exact deal Y9 removed.
    const readable = muts(feed(), board(0)).find(m => m.type === 'CHANGE_LIFE');
    const unreadable = muts(feed(), board(6), 'GONE').find(m => m.type === 'CHANGE_LIFE');
    expect(readable).toBeTruthy();
    expect(unreadable).toBeUndefined();
  });
});
