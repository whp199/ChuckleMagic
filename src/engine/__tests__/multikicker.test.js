// 0.7.19 — Multikicker.
//
// This one started as a WIDENING, not a silence, which is the direction nobody
// notices because the card appears to work.
//
// `getKickerCost`'s regex was unanchored, so it matched the substring inside
// "MULTIkicker {2}" and charged Everflowing Chalice and Joraga Warcaller a
// one-shot kicker for a keyword that means "any number of times". Worse,
// `seedEnterCounters` read "enters with A +1/+1 counter on it for each time it
// was kicked" as the number one and dropped the qualifier entirely — measured
// live, both cards arrived with one counter having never been kicked at all.
//
// So the fix has to move in two directions at once: the cost stops being
// charged wrongly, and the counters stop being seeded for free. The first two
// describe blocks pin both halves as the OLD wrong behaviour dying.

import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';
import { getKickerCost, getMultikickerCost } from '../../services/rules';
import { seedEnterCounters, enterBattlefield } from '../mutations';
import { computeStatics, effectiveStats } from '../statics';
import { realCard } from './real-cards';

const mk = (key, id, owner = 'player') => realCard(key, { instanceId: id, owner });

const state = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerGraveyard: [], aiGraveyard: [],
  playerHand: [], aiHand: [], playerExile: [], aiExile: [],
  playerLibrary: [], aiLibrary: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], activePlayer: 'player', turn: 5, ...over
});

describe('getKickerCost no longer reads "Multikicker" as "Kicker"', () => {
  it('Everflowing Chalice has NO kicker cost (it had {2} before)', () => {
    expect(getKickerCost(mk('everflowing chalice', 'ec'))).toBeNull();
  });

  it('Joraga Warcaller has NO kicker cost (it had {1}{G} before)', () => {
    expect(getKickerCost(mk('joraga warcaller', 'jw'))).toBeNull();
  });

  it('a real line-initial Kicker line still reads', () => {
    const k = getKickerCost(mk('grow from the ashes', 'gfa'));
    expect(k).toBeTruthy();
    expect(k.generic).toBe(2);
  });

  it('getMultikickerCost reads what getKickerCost now refuses', () => {
    expect(getMultikickerCost(mk('everflowing chalice', 'ec')).generic).toBe(2);
    const jw = getMultikickerCost(mk('joraga warcaller', 'jw'));
    expect(jw.generic).toBe(1);
    expect(jw.pips.G).toBe(1);
  });

  it('a card with neither keyword returns null from both', () => {
    expect(getKickerCost(mk('sol ring', 'sr'))).toBeNull();
    expect(getMultikickerCost(mk('sol ring', 'sr'))).toBeNull();
  });
});

describe('"for each time it was kicked" is no longer dropped', () => {
  it('kicked ZERO times seeds ZERO counters (the over-claim dies here)', () => {
    // Before: {'charge': 1} and {'+1/+1': 1}, unconditionally, for a spell that
    // was never kicked. The seeder now returns the card untouched.
    expect(seedEnterCounters({ ...mk('everflowing chalice', 'ec'), counters: {} }).counters)
      .toEqual({});
    expect(seedEnterCounters({ ...mk('joraga warcaller', 'jw'), counters: {} }).counters)
      .toEqual({});
  });

  it('an explicit timesKicked of 0 is the same answer', () => {
    expect(seedEnterCounters({ ...mk('everflowing chalice', 'ec'), counters: {}, timesKicked: 0 }).counters)
      .toEqual({});
  });

  it('kicked N times seeds exactly N counters of the printed type', () => {
    expect(seedEnterCounters({ ...mk('everflowing chalice', 'ec'), counters: {}, timesKicked: 3 }).counters)
      .toEqual({ charge: 3 });
    expect(seedEnterCounters({ ...mk('joraga warcaller', 'jw'), counters: {}, timesKicked: 2 }).counters)
      .toEqual({ '+1/+1': 2 });
  });

  it('an UNCONDITIONAL enters-with clause is untouched by the new branch', () => {
    // The kicked branch is tested first and must not swallow the generic form.
    const card = {
      name: 'Probe', typeLine: 'Creature — Test', counters: {},
      rulesText: 'This creature enters with two +1/+1 counters on it.'
    };
    expect(seedEnterCounters(card).counters).toEqual({ '+1/+1': 2 });
  });
});

describe('the counters land on a real entry, and the anthem reads them', () => {
  it('Everflowing Chalice enters with charge counters equal to timesKicked', () => {
    const s = enterBattlefield(state(), { ...mk('everflowing chalice', 'ec'), timesKicked: 3 }, 'player', {});
    expect(s.playerBattlefield[0].counters).toEqual({ charge: 3 });
  });

  it('Joraga Warcaller kicked twice pumps other Elves by +2/+2', () => {
    let s = enterBattlefield(state(), { ...mk('joraga warcaller', 'jw'), timesKicked: 2 }, 'player', {});
    s = enterBattlefield(s, realCard('llanowar elves', { instanceId: 'le' }), 'player', {});
    const statics = computeStatics(s);
    const elf = s.playerBattlefield.find(c => c.instanceId === 'le');
    // Base 1/1, +1/+1 for each of the two +1/+1 counters on the Warcaller.
    expect(effectiveStats(s, elf, statics).power).toBe(3);
  });

  it('never kicked: the Warcaller grants nothing at all', () => {
    let s = enterBattlefield(state(), mk('joraga warcaller', 'jw'), 'player', {});
    s = enterBattlefield(s, realCard('llanowar elves', { instanceId: 'le' }), 'player', {});
    const elf = s.playerBattlefield.find(c => c.instanceId === 'le');
    expect(effectiveStats(s, elf, computeStatics(s)).power).toBe(1);
  });

  it('timesKicked reaches the seeder on the entry that consumes it', () => {
    const s = enterBattlefield(state(), { ...mk('everflowing chalice', 'ec'), timesKicked: 1 }, 'player', {});
    expect(s.playerBattlefield[0].counters).toEqual({ charge: 1 });
  });

  it('…and is CONSUMED — the permanent does not carry it onward', () => {
    const s = enterBattlefield(state(), { ...mk('everflowing chalice', 'ec'), timesKicked: 3 }, 'player', {});
    expect(s.playerBattlefield[0].timesKicked).toBeUndefined();
  });

  it('a BLINKED permanent does not re-earn its kicks (CR 400.7)', () => {
    // Measured before the scrub: a Chalice kicked three times and then blinked
    // came back with three MORE charge counters, having been cast once. "For
    // each time it was kicked" is a fact about a CAST, and a permanent that
    // re-enters was never cast.
    const first = enterBattlefield(state(), { ...mk('everflowing chalice', 'ec'), timesKicked: 3 }, 'player', {});
    const perm = first.playerBattlefield[0];
    expect(perm.counters).toEqual({ charge: 3 });

    const blinked = enterBattlefield(state(), perm, 'player', {});
    expect(blinked.playerBattlefield[0].counters).toEqual({});
  });
});

describe('the Multikicker LINE stops refusing the card', () => {
  it('compiles as an additionalCost carrying no cost atoms', () => {
    const line = compileAbilities(mk('everflowing chalice', 'ec'))
      .find(a => /^multikicker/i.test(a.raw || ''));
    expect(line.kind).toBe('additionalCost');
    expect(line.costs).toEqual([]);
    expect(line.confidence).toBe('exact');
  });

  it('the card\'s real clauses now reach their rungs', () => {
    const abilities = compileAbilities(mk('everflowing chalice', 'ec'));
    expect(abilities.some(a => a.kind === 'mana')).toBe(true);
    // Only the "enters with a charge counter" line stays unread by the
    // compiler — it is owned by seedEnterCounters, not by an effect atom.
    expect(abilities.filter(a => a.effects?.some(e => e.kind === 'unparsed'))).toHaveLength(1);
  });

  it('Joraga Warcaller\'s anthem is a static, not unparsed spell text', () => {
    expect(compileAbilities(mk('joraga warcaller', 'jw')).some(a => a.kind === 'static')).toBe(true);
  });

  it('a plain Kicker line is still filed the same way (0.7.1 Q4 unchanged)', () => {
    const line = compileAbilities(mk('grow from the ashes', 'gfa'))
      .find(a => /^kicker/i.test(a.raw || ''));
    expect(line.kind).toBe('additionalCost');
  });
});
