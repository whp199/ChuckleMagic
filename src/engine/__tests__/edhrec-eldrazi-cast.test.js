// EDHREC cluster 128 — the Eldrazi.
//
// "When you cast this spell, exile two target permanents." and "Whenever
// Ulamog attacks, defending player exiles the top twenty cards of their
// library." (Ulamog, the Ceaseless Hunger); "When you cast this spell, if you
// have fewer than seven cards in hand, draw cards equal to the difference."
// (Kozilek, the Great Distortion); "When you cast this spell, target opponent
// exiles the top half of their library, rounded up.", "Ulamog enters with a
// number of +1/+1 counters on it equal to the greatest mana value among cards
// in exile." and "Ulamog has annihilator X, where X is the number of +1/+1
// counters on it." (Ulamog, the Defiler); "When you cast this spell, you gain
// half X life and draw half X cards. Round down each time." (Hydroid Krasis);
// "exile up to one target permanent that's one or more colors" on a cast and
// on "Whenever you cast a colorless spell" (Ugin, Eye of the Storms); "When
// you cast this spell, gain control of all creatures target player controls."
// and "When Emrakul leaves the battlefield, sacrifice all creatures you
// control." (Emrakul, the World Anew); and Conduit of Ruin's cast search for
// "a colorless creature card with mana value 7 or greater" and "The first
// creature spell you cast each turn costs {2} less to cast." Every oracle
// string in the fixture is real Scryfall text.

import { describe, it, expect } from 'vitest';
import fixture from './fixtures/edhrec-eldrazi-cast.json';
import { fourSeatState } from './deckd.fixture';
import { compileAbilities, toMutations, matchesSearchFilter } from '../abilities';
import { applyMutations, seedEnterCountersX } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { fixedTargetLegal } from '../fixedTargets';
import { annihilatorCount } from '../annihilator';
import { matchTriggeredAbilities } from '../abilityTriggers';
import { costAdjustmentFor, hasCostModifier } from '../statics';

let seq = 0;
const card = (name, owner = 'player', over = {}) => {
  const printed = fixture.cards.find(c => c.name === name);
  if (!printed) throw new Error(`no fixture card ${name}`);
  return { ...printed, keywords: [...(printed.keywords || [])], owner, instanceId: `${owner}_${name.replace(/[^A-Za-z]/g, '')}_${++seq}`,
    enteredAt: seq, counters: {}, tapped: false, summoningSickness: false, ...over };
};
const lib = (owner, n) => Array.from({ length: n }, () => card('Island', owner));
const ability = (c, pred) => compileAbilities(c).find(pred);
const castTrigger = (c) => ability(c, a => a.kind === 'triggered' && /When you cast this spell/i.test(a.trigger || ''));
const triggerItem = (c, a, controller, over = {}) => ({ instanceId: `stack_${++seq}`, controller, isTrigger: true,
  card: { instanceId: `trig_${seq}`, name: `${c.name} Trigger`, typeLine: 'Triggered Ability', isTrigger: true, originalCard: c, ability: a, rulesText: a.raw }, ...over });

describe('Ulamog, the Ceaseless Hunger', () => {
  it('its cast trigger exiles the two chosen permanents', () => {
    const ulamog = card('Ulamog, the Ceaseless Hunger', 'player');
    const a = castTrigger(ulamog);
    expect(a.effects[0]).toMatchObject({ kind: 'fixedTargets', action: 'exile', types: ['permanent'], min: 2, max: 2 });
    const dragon = card('Shivan Dragon', 'ai'), ring = card('Sol Ring', 'ai2');
    const item = triggerItem(ulamog, a, 'player', { targetCardIds: [dragon.instanceId, ring.instanceId] });
    const s = resolveScriptedItem(fourSeatState({ aiBattlefield: [dragon], ai2Battlefield: [ring], stack: [item] }), item).state;
    expect(s.aiExile.map(c => c.name)).toEqual(['Shivan Dragon']);
    expect(s.ai2Exile.map(c => c.name)).toEqual(['Sol Ring']);
  });
  it('its attack makes the defending player exile the top twenty cards', () => {
    const ulamog = card('Ulamog, the Ceaseless Hunger', 'player', { attacking: true, attackingPlayer: 'ai3' });
    const a = ability(ulamog, x => /attacks/i.test(x.trigger || ''));
    const state = fourSeatState({ activePlayer: 'player', playerBattlefield: [ulamog], ai3Library: lib('ai3', 25) });
    const muts = toMutations(a, { controller: 'player', sourceCard: ulamog, state, subject: ulamog });
    expect(muts).toEqual([{ type: 'EXILE_TOP', from: 'ai3', amount: 20 }]);
    const s = applyMutations(state, muts, 'player');
    expect(s.ai3Library).toHaveLength(5);
    expect(s.ai3Exile).toHaveLength(20);
  });
});

describe('the cast draws and gains', () => {
  it('Kozilek, the Great Distortion draws up to seven', () => {
    const kozilek = card('Kozilek, the Great Distortion', 'player');
    const a = castTrigger(kozilek);
    const state = fourSeatState({ playerHand: [card('Island'), card('Island')], playerLibrary: lib('player', 10) });
    expect(toMutations(a, { controller: 'player', sourceCard: kozilek, state })).toEqual([{ type: 'DRAW_CARDS', controller: 'player', amount: 5 }]);
    const full = fourSeatState({ playerHand: lib('player', 8) });
    expect(toMutations(a, { controller: 'player', sourceCard: kozilek, state: full })).toEqual([]);
  });
  it('Hydroid Krasis gains and draws half its X, rounded down', () => {
    const krasis = card('Hydroid Krasis', 'player', { xValue: 5 });
    const a = castTrigger(krasis);
    expect(toMutations(a, { controller: 'player', sourceCard: krasis, state: fourSeatState() }))
      .toEqual([{ type: 'CHANGE_LIFE', target: 'player', amount: 2 }, { type: 'DRAW_CARDS', controller: 'player', amount: 2 }]);
  });
});

describe('Ulamog, the Defiler', () => {
  it('its cast trigger exiles the top half of the target opponent\'s library, rounded up', () => {
    const ulamog = card('Ulamog, the Defiler', 'player');
    const a = castTrigger(ulamog);
    const state = fourSeatState({ ai2Library: lib('ai2', 7) });
    expect(toMutations(a, { controller: 'player', sourceCard: ulamog, state, targetId: 'ai2' })).toEqual([{ type: 'EXILE_TOP', from: 'ai2', amount: 4 }]);
    expect(toMutations(a, { controller: 'player', sourceCard: ulamog, state, targetId: 'player' })).toEqual([]);
  });
  it('enters with counters equal to the greatest mana value in exile, and annihilates that many', () => {
    const ulamog = card('Ulamog, the Defiler', 'player');
    const state = fourSeatState({ aiExile: [card('Shivan Dragon', 'ai')], ai3Exile: [card('Sol Ring', 'ai3')] });
    const entered = seedEnterCountersX(ulamog, state, 'player');
    expect(entered.counters['+1/+1']).toBe(6);
    expect(seedEnterCountersX(ulamog, fourSeatState(), 'player').counters).toEqual({});
    const a = ability(ulamog, x => x.keyword === 'annihilator');
    const onField = { ...ulamog, counters: { '+1/+1': 3 } };
    const item = triggerItem(onField, a, 'player', { triggerContext: { payload: { defender: 'ai' } } });
    expect(annihilatorCount(a)).toBe(0);
    expect(annihilatorCount(a, fourSeatState({ playerBattlefield: [onField] }), item)).toBe(3);
    const victims = [card('Island', 'ai'), card('Island', 'ai'), card('Sol Ring', 'ai'), card('Shivan Dragon', 'ai')];
    const s = resolveScriptedItem(fourSeatState({ playerBattlefield: [onField], aiBattlefield: victims, stack: [item] }), item).state;
    expect(s.aiBattlefield).toHaveLength(1);
  });
});

describe('Ugin, Eye of the Storms', () => {
  it('exiles only a permanent that is one or more colors, on its cast and on a colorless cast', () => {
    const ugin = card('Ugin, Eye of the Storms', 'player');
    const a = castTrigger(ugin);
    expect(a.effects[0]).toMatchObject({ action: 'exile', colored: true, min: 0, max: 1 });
    const dragon = card('Shivan Dragon', 'ai'), ring = card('Sol Ring', 'ai');
    const state = fourSeatState({ aiBattlefield: [dragon, ring] });
    const spec = { ...a.effects[0], zone: 'battlefield' };
    expect(fixedTargetLegal(state, ugin, 'player', dragon.instanceId, spec)).toBe(true);
    expect(fixedTargetLegal(state, ugin, 'player', ring.instanceId, spec)).toBe(false);
    const onField = { ...ugin };
    const colorless = card('Sol Ring', 'player'), green = card('Llanowar Elves', 'player');
    const ctx = (subject) => ({ state: fourSeatState({ playerBattlefield: [onField] }), controller: 'player', subjectController: 'player', subject });
    expect(matchTriggeredAbilities(onField, 'cast', ctx(colorless)).some(x => /colorless spell/i.test(x.trigger))).toBe(true);
    expect(matchTriggeredAbilities(onField, 'cast', ctx(green)).some(x => /colorless spell/i.test(x.trigger))).toBe(false);
  });
});

describe('Emrakul, the World Anew', () => {
  it('its cast trigger takes every creature the target player controls; its departure sacrifices them', () => {
    const emrakul = card('Emrakul, the World Anew', 'player');
    const a = castTrigger(emrakul);
    const bear = card('Grizzly Bears', 'ai2'), elves = card('Llanowar Elves', 'ai2'), ring = card('Sol Ring', 'ai2');
    let state = fourSeatState({ ai2Battlefield: [bear, elves, ring] });
    const muts = toMutations(a, { controller: 'player', sourceCard: emrakul, state, targetId: 'ai2' });
    expect(muts.map(m => [m.type, m.cardId])).toEqual([['GAIN_CONTROL', bear.instanceId], ['GAIN_CONTROL', elves.instanceId]]);
    state = applyMutations(state, muts, 'player');
    expect(state.playerBattlefield.map(c => c.name).sort()).toEqual(['Grizzly Bears', 'Llanowar Elves']);
    expect(state.ai2Battlefield.map(c => c.name)).toEqual(['Sol Ring']);
    const leaves = ability(emrakul, x => /leaves the battlefield/i.test(x.trigger || ''));
    const sac = toMutations(leaves, { controller: 'player', sourceCard: emrakul, state });
    expect(sac).toEqual([{ type: 'SACRIFICE_ALL', filter: { types: ['creature'], side: 'player' } }]);
    state = applyMutations(state, sac, 'player');
    expect(state.playerBattlefield).toEqual([]);
  });
});

describe('Conduit of Ruin', () => {
  it('searches for a colorless creature card with mana value 7 or greater', () => {
    const conduit = card('Conduit of Ruin', 'player');
    const search = castTrigger(conduit).effects[0];
    expect(search.filter).toMatchObject({ types: ['creature'], color: 'colorless', mvMin: 7 });
    expect(search.destination).toBe('top');
    expect(matchesSearchFilter(card('Ulamog, the Ceaseless Hunger'), search.filter)).toBe(true);
    expect(matchesSearchFilter(card('Hydroid Krasis'), search.filter)).toBe(false);
    expect(matchesSearchFilter(card('Conduit of Ruin'), search.filter)).toBe(false);
  });
  it('makes the first creature spell of the turn {2} cheaper, and only the first', () => {
    const conduit = card('Conduit of Ruin', 'player');
    expect(hasCostModifier({ ...conduit, rulesText: 'The first creature spell you cast each turn costs {2} less to cast.' })).toBe(true);
    const bears = card('Grizzly Bears', 'player'), bolt = card('Lightning Bolt', 'player');
    const fresh = fourSeatState({ playerBattlefield: [conduit] });
    expect(costAdjustmentFor(bears, fresh, 'player')).toBe(-2);
    expect(costAdjustmentFor(bolt, fresh, 'player')).toBe(0);
    expect(costAdjustmentFor(bears, { ...fresh, spellsCastThisTurn: { player: { all: 1, noncreature: 1 } } }, 'player')).toBe(-2);
    expect(costAdjustmentFor(bears, { ...fresh, spellsCastThisTurn: { player: { all: 1, noncreature: 0 } } }, 'player')).toBe(0);
    expect(costAdjustmentFor(bears, fourSeatState({ aiBattlefield: [card('Conduit of Ruin', 'ai')] }), 'player')).toBe(0);
  });
});

describe('the player-targeted cast triggers ask for their player', () => {
  it('Ulamog, the Defiler aims at an opponent; Emrakul, the World Anew at any player', async () => {
    const { triggerTargetSpec } = await import('../abilities');
    expect(triggerTargetSpec(castTrigger(card('Ulamog, the Defiler')))).toMatchObject({ zone: 'players', opponentOnly: true });
    expect(triggerTargetSpec(castTrigger(card('Emrakul, the World Anew')))).toMatchObject({ zone: 'players' });
  });
});

describe('the engine seat aims Emrakul, the World Anew', () => {
  it('at the opponent whose creatures are worth the most', async () => {
    const { aiSingleTargetFor } = await import('../sequencedTargets');
    const emrakul = card('Emrakul, the World Anew', 'ai');
    const state = fourSeatState({ playerBattlefield: [card('Grizzly Bears', 'player')], ai2Battlefield: [card('Shivan Dragon', 'ai2'), card('Llanowar Elves', 'ai2')], aiBattlefield: [card('Grizzly Bears', 'ai')] });
    expect(aiSingleTargetFor(state, 'ai', castTrigger(emrakul), emrakul)).toEqual({ targetCardId: 'ai2' });
  });
});
