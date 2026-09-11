// Deck D — Impending (both Overlords): an alternative cost like evoke, filed
// the same way; what it adds is a rider the entry path and the statics scan
// own — the permanent enters with its time counters and is not a creature
// while it has any (CR 702.177b) — and the end step's tier-1 countdown
// removes one (702.177c). The cast-time fact rides the stack item and is
// consumed at entry, never carried on the card.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, impendingOf, evokeCostOf } from '../abilities';
import { enterBattlefield, applyMutations } from '../mutations';
import { computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { fourSeatState, twoSeatState, spellItem, top, balemurk, mistmoors, basic, creatureCard } from './deckd.fixture';

const typeLineOf = (state, seat, name) => effectiveTypeLine(state[`${seat}Battlefield`].find(c => c.name === name), computeStatics(state));
const timeOn = (state, seat, name) => state[`${seat}Battlefield`].find(c => c.name === name)?.counters?.time || 0;

describe('the keyword', () => {
  it('compiles as an alternative cost with its count and price; the reminder is not a trigger', () => {
    const abilities = compileAbilities(balemurk('ai2'));
    expect(abilities.map(a => a.kind)).toEqual(['altCast', 'triggered']);
    expect(impendingOf(balemurk('ai2'))).toEqual({ count: 5, cost: expect.objectContaining({ generic: 1, pips: expect.objectContaining({ B: 1 }) }) });
    expect(impendingOf(mistmoors('ai2'))).toMatchObject({ count: 4 });
    expect(impendingOf(creatureCard('ai2', 'x', 'Plain Beast', 3))).toBeNull();
    expect(evokeCostOf(balemurk('ai2'))).toBeNull();
  });
});

describe('entering for its impending cost', () => {
  it('enters with the time counters, is not a creature, and its enters trigger still fires', () => {
    const s = fourSeatState({ ai2Library: Array.from({ length: 6 }, (_, i) => basic('ai2', `l${i}`, 'Swamp', 'B')) });
    const entered = applyMutations(enterBattlefield(s, { ...balemurk('ai2'), impended: true }, 'ai2', { castEntry: true }), [], 'ai2', {});
    expect(timeOn(entered, 'ai2', 'Overlord of the Balemurk')).toBe(5);
    expect(typeLineOf(entered, 'ai2', 'Overlord of the Balemurk')).toBe('Enchantment — Avatar Horror');
    expect(entered.ai2Battlefield[0].impended).toBeUndefined();
    expect(entered.logHistory.join('\n')).toMatch(/\[Impending\] "Overlord of the Balemurk" enters with 5 time counters/);
    // "Whenever this permanent enters" — it is a permanent (an enchantment), so it triggers.
    expect(entered.stack.some(i => /Overlord of the Balemurk/.test(i.card.name)) || entered.ai2Library.length === 2).toBe(true);
  });

  it('cast normally it has no counters and is a creature', () => {
    const s = fourSeatState();
    const entered = enterBattlefield(s, balemurk('ai2'), 'ai2', { castEntry: true });
    expect(timeOn(entered, 'ai2', 'Overlord of the Balemurk')).toBe(0);
    expect(typeLineOf(entered, 'ai2', 'Overlord of the Balemurk')).toBe('Enchantment Creature — Avatar Horror');
  });

  it('the cast-time fact rides the stack item into resolution', () => {
    const item = { ...spellItem(balemurk('ai2'), 'ai2'), impended: true };
    const s = fourSeatState({ stack: [item], ai2Library: Array.from({ length: 6 }, (_, i) => basic('ai2', `l${i}`, 'Swamp', 'B')) });
    const res = resolveScriptedItem(s, top(s), {});
    expect(res.handled).toBe(true);
    expect(timeOn(res.state, 'ai2', 'Overlord of the Balemurk')).toBe(5);
    expect(typeLineOf(res.state, 'ai2', 'Overlord of the Balemurk')).toBe('Enchantment — Avatar Horror');
  });
});

describe('the countdown', () => {
  const withCounters = (seat = 'ai2', n = 2) => fourSeatState({ [`${seat}Battlefield`]: [{ ...balemurk(seat), counters: { time: n } }] });

  it("removes one time counter at its controller's end step, none at an opponent's", () => {
    const s = withCounters('ai2', 2);
    const theirs = emitEvent(s, { type: 'endStep', controller: 'ai' }, {}).state;
    expect(timeOn(theirs, 'ai2', 'Overlord of the Balemurk')).toBe(2);
    const mine = emitEvent(s, { type: 'endStep', controller: 'ai2' }, {}).state;
    expect(timeOn(mine, 'ai2', 'Overlord of the Balemurk')).toBe(1);
    expect(typeLineOf(mine, 'ai2', 'Overlord of the Balemurk')).toBe('Enchantment — Avatar Horror');
    expect(mine.logHistory.join('\n')).toMatch(/\[Impending\] Removed a time counter from "Overlord of the Balemurk" \(1 left\)\./);
    expect(mine.stack.filter(i => /Overlord/.test(i.card.name))).toEqual([]);
  });

  it('the last removal makes it a creature again', () => {
    const s = withCounters('ai2', 1);
    const mine = emitEvent(s, { type: 'endStep', controller: 'ai2' }, {}).state;
    expect(timeOn(mine, 'ai2', 'Overlord of the Balemurk')).toBe(0);
    expect(typeLineOf(mine, 'ai2', 'Overlord of the Balemurk')).toBe('Enchantment Creature — Avatar Horror');
    expect(mine.logHistory.join('\n')).toMatch(/Removed the last time counter from "Overlord of the Balemurk" — it is a creature now\./);
  });

  it('a phased-out Overlord does not count down; one with no counters is left alone', () => {
    const phased = fourSeatState({ ai2Battlefield: [{ ...balemurk('ai2'), counters: { time: 3 }, phasedOut: true }] });
    expect(timeOn(emitEvent(phased, { type: 'endStep', controller: 'ai2' }, {}).state, 'ai2', 'Overlord of the Balemurk')).toBe(3);
    const bare = fourSeatState({ ai2Battlefield: [balemurk('ai2')] });
    const after = emitEvent(bare, { type: 'endStep', controller: 'ai2' }, {}).state;
    expect(after.ai2Battlefield[0].counters).toEqual({});
    expect(after.logHistory.join('\n')).not.toMatch(/Impending/);
  });

  it("at two seats the human's Mistmoors counts down four end steps then is a creature", () => {
    let s = twoSeatState({ playerBattlefield: [{ ...mistmoors('player'), counters: { time: 4 } }], activePlayer: 'player' });
    for (let i = 0; i < 4; i++) s = emitEvent(s, { type: 'endStep', controller: 'player' }, {}).state;
    expect(timeOn(s, 'player', 'Overlord of the Mistmoors')).toBe(0);
    expect(typeLineOf(s, 'player', 'Overlord of the Mistmoors')).toBe('Enchantment Creature — Avatar Horror');
  });
});
