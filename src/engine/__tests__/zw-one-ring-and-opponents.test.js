// 0.8.0 S9/S10 — The One Ring's burden counters (a tally named by the card's
// own name, read live, and drawn for at apply time), Loran's "you and target
// opponent each draw", and Sheoldred's "that player sacrifices".

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, parseXDescriptor, resolveXAmount, namesCard } from '../abilities';
import { applyMutations } from '../mutations';

const RING = 'Indestructible\nWhen The One Ring enters, if you cast it, you gain protection from everything until your next turn.\nAt the beginning of your upkeep, you lose 1 life for each burden counter on The One Ring.\n{T}: Put a burden counter on The One Ring, then draw a card for each burden counter on The One Ring.';
const LORAN = 'Vigilance\nWhen Loran enters, destroy up to one target artifact or enchantment.\n{T}: You and target opponent each draw a card.';
const SHEOLDRED = "Swampwalk (This creature can't be blocked as long as defending player controls a Swamp.)\nAt the beginning of your upkeep, return target creature card from your graveyard to the battlefield.\nAt the beginning of each opponent's upkeep, that player sacrifices a creature of their choice.";

const card = (id, name, typeLine, rulesText, over = {}) => ({ instanceId: id, name, typeLine, rulesText, counters: 0, ...over });
const lib = (side, n) => Array.from({ length: n }, (_, i) => card(`${side}_lib${i}`, `Card ${i}`, 'Instant', ''));
const base = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [], playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerExile: [], aiExile: [], playerLibrary: lib('p', 6), aiLibrary: lib('a', 6),
  playerLife: 40, aiLife: 40, playerManaPool: {}, aiManaPool: {}, stack: [], logHistory: [],
  activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1', turnNumber: 3, ...over
});

describe('S10 — The One Ring', () => {
  it('names itself: the tally descriptor carries the name and checks it against the source', () => {
    expect(parseXDescriptor('the number of burden counters on The One Ring')).toEqual({ kind: 'selfCounters', counterType: 'burden', on: 'The One Ring' });
    expect(namesCard('The One Ring', { name: 'The One Ring' })).toBe(true);
    expect(namesCard('Kagemaro', { name: 'Kagemaro, First to Suffer' })).toBe(true);
    expect(namesCard('Sol Ring', { name: 'The One Ring' })).toBe(false);
    const ring = card('p_ring', 'The One Ring', 'Legendary Artifact', RING, { counters: { burden: 2 } });
    const s = base({ playerBattlefield: [ring] });
    expect(resolveXAmount({ kind: 'selfCounters', counterType: 'burden', on: 'The One Ring' }, { state: s, controller: 'player', sourceCard: { ...ring, counters: 0 } })).toBe(2);
    expect(resolveXAmount({ kind: 'selfCounters', counterType: 'burden', on: 'Sol Ring' }, { state: s, controller: 'player', sourceCard: ring })).toBeNull();
  });
  it('compiles the upkeep loss and the tap-draw, and both read the live tally', () => {
    const ring = card('p_ring', 'The One Ring', 'Legendary Artifact', RING, { counters: { burden: 2 } });
    const abilities = compileAbilities(ring);
    expect(abilities.map(a => a.kind)).toEqual(['spell', 'triggered', 'triggered', 'activated']);
    const upkeep = abilities[2];
    expect(upkeep.effects[0]).toMatchObject({ kind: 'life', sign: -1, per: 1, xFrom: { kind: 'selfCounters', counterType: 'burden' } });
    const s = base({ playerBattlefield: [ring] });
    expect(toMutations(upkeep, { state: s, controller: 'player', sourceCard: ring })).toEqual([
      expect.objectContaining({ type: 'CHANGE_LIFE', target: 'player', amount: -2 })
    ]);
    const tap = abilities[3];
    expect(tap.effects.map(e => e.kind)).toEqual(['counter', 'drawPerSelfCounter']);
    const muts = toMutations(tap, { state: s, controller: 'player', sourceCard: ring });
    expect(muts).toEqual([
      expect.objectContaining({ type: 'ADD_COUNTER', cardId: 'p_ring', counterType: 'burden', amount: 1 }),
      expect.objectContaining({ type: 'DRAW_PER_COUNTER', cardId: 'p_ring', counterType: 'burden', controller: 'player' })
    ]);
    // apply-time: three counters after the add, so three cards
    const after = applyMutations(s, muts, { tokensData: [] });
    expect(after.playerBattlefield[0].counters.burden).toBe(3);
    expect(after.playerHand.length).toBe(3);
  });
});

describe('S9 — the one opponent', () => {
  it('Loran: you and target opponent each draw', () => {
    const loran = card('p_loran', 'Loran of the Third Path', 'Legendary Creature — Human Artificer', LORAN);
    const a = compileAbilities(loran).find(x => x.kind === 'activated');
    expect(a.effects).toEqual([expect.objectContaining({ kind: 'draw', amount: 1, who: 'each' })]);
    const s = base({ playerBattlefield: [loran] });
    const after = applyMutations(s, toMutations(a, { state: s, controller: 'player', sourceCard: loran }), { tokensData: [] });
    expect([after.playerHand.length, after.aiHand.length]).toEqual([1, 1]);
  });
  it("Sheoldred: 'that player sacrifices a creature of their choice' is the opponent's keep-sacrifice", () => {
    const sheol = card('p_sheol', 'Sheoldred, Whispering One', 'Legendary Creature — Phyrexian Praetor', SHEOLDRED);
    const abilities = compileAbilities(sheol);
    const theirs = abilities.find(a => /each opponent's upkeep/i.test(a.trigger || ''));
    expect(theirs.effects).toEqual([expect.objectContaining({ kind: 'keepSacrifice', sacrifice: 1, filter: 'creature' })]);
    expect(String(abilities[0].raw || '')).toMatch(/^Swampwalk/);
  });
});
