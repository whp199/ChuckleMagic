// Four-seat series, step 1D — the small engine modules, the effects registry
// and the trigger registry speak seats.
//
// Every module here used to collapse the table to two piles with a bare
// `side === 'player' ? 'playerX' : 'aiX'`, a `['player', 'ai']` loop or a
// capitalised `'AI' : 'Player'` life target. On a four-seat state those
// route a third seat's cards into the AI's zones, sweep only two fields, and
// charge the HUMAN for an `ai2` self-target. This file pins the four-seat
// answers on APPLIED STATE wherever the module writes state itself (the SBA
// sweeps, land entry, the land-choice completion), on the EMITTED mutations
// for the two registries (routing a four-seat `MOVE_CARD`/`CHANGE_LIFE`
// through the applier is step 1A's, in mutations.js), and a two-seat
// regression for each code path — the value byte-identical to the pre-step
// value.
//
// Oracle text is the real printing (real-cards.js, the scryfall cache, or the
// text the sibling tests already quote), never a paraphrase.

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { attachAuraOnResolve, sweepOrphanedAuras } from '../auras';
import { sweepOrphanedEquipment, equipForAi } from '../equipment';
import { sweepDeadPlaneswalkers } from '../planeswalkers';
import { sweepFinishedSagas } from '../sagas';
import { maxHandSizeFor, cleanupDiscardCount } from '../handSize';
import { diceModifiersFor, rollLogLines } from '../dice';
import { creatureTypeOptions } from '../asEnters';
import { activationConditionHolds } from '../abilityCosts';
import { evaluateLandEntry, resolveLandChoice } from '../landEntry';
import { matchEffect } from '../effects';
import { stampOncePerTurn } from '../abilityTriggers';
import { applyMutations } from '../mutations';
import { emitEvent } from '../events';
import { getManaProduction } from '../../services/rules';
import { fireTriggers, compileIntervention, getInterventionByName } from '../../services/triggers';
import { realCard } from './real-cards';

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const SEATS = ['player', 'ai', 'ai2', 'ai3'];
const ZONES = ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'];

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `x_${name.replace(/\W/g, '')}`,
  name,
  typeLine: over.typeLine || 'Creature — Bear',
  rulesText: over.rulesText || '',
  power: over.power ?? '2', toughness: over.toughness ?? '2', cmc: over.cmc ?? 2,
  counters: 0, tapped: false, ...over
});

/** A four-seat table: the human at `player`, three AI seats, every zone present. */
const fourSeatState = (over = {}) => {
  const s = {
    turnOrder: [...SEATS],
    seats: {
      player: { kind: 'human', personaId: null },
      ai: { kind: 'ai', personaId: 'jace' },
      ai2: { kind: 'ai', personaId: 'liliana' },
      ai3: { kind: 'ai', personaId: 'chandra' }
    },
    activePlayer: 'player', priorityPlayer: 'player', turnNumber: 3,
    stack: [], logHistory: []
  };
  for (const seat of SEATS) {
    for (const z of ZONES) s[`${seat}${z}`] = [];
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = {};
  }
  return { ...s, ...over };
};

/** The pre-series two-seat state: no `turnOrder`, no `seats`. */
const twoSeatState = (over = {}) => {
  const s = { activePlayer: 'player', priorityPlayer: 'player', turnNumber: 3, stack: [], logHistory: [] };
  for (const seat of ['player', 'ai']) {
    for (const z of ZONES) s[`${seat}${z}`] = [];
    s[`${seat}Life`] = 40;
    s[`${seat}ManaPool`] = {};
  }
  return { ...s, ...over };
};

const withEliminated = (state, seat) => ({
  ...state,
  seats: { ...state.seats, [seat]: { ...state.seats[seat], eliminated: { reason: 'life', turn: 2, sweep: 1, by: null } } }
});

// Real printings (scryfall cache / the sibling tests' quotations).
const LIGHTNING_GREAVES = 'Equipped creature has haste and shroud. (It can\'t be the target of spells or abilities.)\nEquip {0}';
const DARETTI = '+2: Discard up to two cards, then draw that many cards.\n−2: Sacrifice an artifact. If you do, return target artifact card from your graveyard to the battlefield.\n−10: You get an emblem with "Whenever an artifact is put into your graveyard from the battlefield, return that card to the battlefield at the beginning of the next end step."\nDaretti, Scrap Savant can be your commander.';
const KIORA = '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI — Create an 8/8 blue Kraken creature token with hexproof.\nII — Tap all nonland permanents target opponent controls. They don\'t untap during their controller\'s next untap step.\nIII — Gain control of target creature. Untap it. It gains hexproof.';
const RELIQUARY_TOWER = 'You have no maximum hand size.\n{T}: Add {C}.';
const BARBARIAN_CLASS = '(Gain the next level as a sorcery to add its ability.)\nIf you would roll one or more dice, instead roll that many dice plus one and ignore the lowest roll.\n{1}{R}: Level 2\nWhenever you roll one or more dice, target creature you control gets +2/+0 and gains menace until end of turn.\n{2}{R}: Level 3\nCreatures you control have haste.';
const LUXURY_SUITE = 'This land enters tapped unless you have two or more opponents.\n{T}: Add {B} or {R}.';
const PRIEST_OF_TITANIA = '{T}: Add {G} for each Elf on the battlefield.';
const RAMPANT_GROWTH = 'Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.';
const BRAINSTORM = 'Draw three cards, then put two cards from your hand on top of your library in any order.';
const PUTREFY = 'Destroy target artifact or creature. It can\'t be regenerated.';
const PHYREXIAN_ARENA = 'At the beginning of your upkeep, you draw a card and you lose 1 life.';
const BLOOD_ARTIST = 'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.';
const ZULAPORT = 'Whenever Zulaport Cutthroat or another creature you control dies, each opponent loses 1 life and you gain 1 life.';
const ESPER_SENTINEL = 'Whenever an opponent casts their first noncreature spell each turn, draw a card unless that player pays {X}, where X is this creature\'s power.';
const CURSE_OF_OPULENCE = 'Enchant player\nWhenever enchanted player is attacked, create a Treasure token. Each opponent attacking that player does the same.';
const KAROO = 'This land enters tapped.\nWhen this land enters, return a land you control to its owner\'s hand.\n{T}: Add {G}{U}.';

const forest = (seat, n) => card('Forest', { instanceId: `${seat}_forest_${n}`, owner: seat, typeLine: 'Basic Land — Forest', cmc: 0, power: null, toughness: null });
const elf = (seat, n) => realCard('llanowar elves', { instanceId: `${seat}_elf_${n}`, owner: seat });
const bear = (seat, n) => realCard('grizzly bears', { instanceId: `${seat}_bear_${n}`, owner: seat });
const wateryGrave = (seat) => realCard('watery grave', { instanceId: `${seat}_wg`, owner: seat });
const stackItem = (c, controller, over = {}) => ({ instanceId: `stack_${c.instanceId}`, card: c, controller, targetCardId: null, ...over });

// ---------------------------------------------------------------------------
// The SBA sweeps: auras, equipment, planeswalkers, sagas
// ---------------------------------------------------------------------------

describe('1D — sweepOrphanedAuras over every seat', () => {
  it('drops an orphan on ai3\'s field into ai3\'s graveyard, and keeps an Aura whose host sits on another seat\'s field', () => {
    const host = bear('player', 1);
    const orphan = realCard('rancor', { instanceId: 'ai3_rancor', owner: 'ai3', attachedTo: 'gone_host', attachedToName: 'Gone' });
    const attached = realCard('rancor', { instanceId: 'ai2_rancor', owner: 'ai2', attachedTo: host.instanceId, attachedToName: host.name });
    const s = fourSeatState({ playerBattlefield: [host], ai3Battlefield: [orphan], ai2Battlefield: [attached] });
    const out = sweepOrphanedAuras(s);
    expect(out).not.toBe(s);
    expect(out.ai3Battlefield).toEqual([]);
    expect(out.ai3Graveyard.map(c => c.instanceId)).toEqual(['ai3_rancor']);
    expect(out.ai3Graveyard[0].attachedTo).toBeUndefined();
    expect(out.ai2Battlefield).toEqual([attached]);
    expect(out.aiGraveyard).toEqual([]);
    expect(out.playerGraveyard).toEqual([]);
    expect(out.logHistory).toEqual(['[Aura] "Rancor" is put into the graveyard — the permanent it enchanted left the battlefield.',
      '[Trigger] "Rancor" dies — "Rancor" trigger(s) go on the Stack.']);
    expect(out.stack).toHaveLength(1);
    expect(out.stack[0].controller).toBe('ai3');
  });

  it('two-seat regression: an orphan on the AI\'s field still goes to the AI\'s graveyard', () => {
    const orphan = realCard('rancor', { instanceId: 'ai_rancor', owner: 'ai', attachedTo: 'gone' });
    const out = sweepOrphanedAuras(twoSeatState({ aiBattlefield: [orphan] }));
    expect(out.aiBattlefield).toEqual([]);
    expect(out.aiGraveyard.map(c => c.instanceId)).toEqual(['ai_rancor']);
  });
});

describe('1D — attachAuraOnResolve finds hosts on any field and Curses the one opponent', () => {
  it('attaches an Aura to a host on ai3\'s field', () => {
    const host = bear('ai3', 1);
    const rancor = realCard('rancor', { instanceId: 'ai2_rancor', owner: 'ai2' });
    const s = fourSeatState({ ai3Battlefield: [host] });
    const out = attachAuraOnResolve(rancor, stackItem(rancor, 'ai2', { targetCardId: host.instanceId }), s);
    expect(out.attachedTo).toBe(host.instanceId);
    expect(out.attachedToName).toBe('Grizzly Bears');
  });

  it('a Curse cast by ai2 with no stamped player attaches to the next live opponent in turn order (3E stamps attachedToPlayer)', () => {
    const curse = card('Curse of Opulence', { typeLine: 'Enchantment — Aura Curse', rulesText: CURSE_OF_OPULENCE, power: null, toughness: null, cmc: 1 });
    const s = fourSeatState();
    expect(attachAuraOnResolve(curse, stackItem(curse, 'ai2'), s)).toMatchObject({ attachedToPlayer: 'ai3', attachedToName: 'AI3' });
    // ai3 has left the table: the next live opponent after ai2 is the human.
    expect(attachAuraOnResolve(curse, stackItem(curse, 'ai2'), withEliminated(s, 'ai3')))
      .toMatchObject({ attachedToPlayer: 'player', attachedToName: 'PLAYER' });
    // A stamped player wins outright.
    expect(attachAuraOnResolve(curse, stackItem(curse, 'ai2', { attachedToPlayer: 'ai' }), s))
      .toMatchObject({ attachedToPlayer: 'ai', attachedToName: 'AI' });
  });

  it('two-seat regression: the AI\'s Curse lands on the player, badge PLAYER', () => {
    const curse = card('Curse of Opulence', { typeLine: 'Enchantment — Aura Curse', rulesText: CURSE_OF_OPULENCE, power: null, toughness: null, cmc: 1 });
    const out = attachAuraOnResolve(curse, stackItem(curse, 'ai'), twoSeatState());
    expect(out.attachedToPlayer).toBe('player');
    expect(out.attachedToName).toBe('PLAYER');
  });
});

describe('1D — sweepOrphanedEquipment over every seat, equipForAi for any seat', () => {
  const greaves = (seat, over = {}) => card('Lightning Greaves', {
    instanceId: `${seat}_greaves`, owner: seat, typeLine: 'Artifact — Equipment', rulesText: LIGHTNING_GREAVES,
    power: null, toughness: null, cmc: 2, ...over
  });

  it('detaches an orphan on ai3\'s field and keeps an Equipment whose host is on another seat\'s field', () => {
    const host = bear('player', 1);
    const s = fourSeatState({
      playerBattlefield: [host],
      ai3Battlefield: [greaves('ai3', { attachedTo: 'gone_host', attachedToName: 'Gone' })],
      ai2Battlefield: [greaves('ai2', { attachedTo: host.instanceId, attachedToName: host.name })]
    });
    const out = sweepOrphanedEquipment(s);
    expect(out.ai3Battlefield).toHaveLength(1);
    expect(out.ai3Battlefield[0].attachedTo).toBeUndefined();
    expect(out.ai2Battlefield[0].attachedTo).toBe(host.instanceId);
    expect(out.logHistory).toEqual(['[Equipment] "Lightning Greaves" detaches — the creature it equipped left the battlefield.']);
  });

  it('equipForAi(state, "ai2") equips ai2\'s best creature on ai2\'s field and logs AI2', () => {
    const s = fourSeatState({
      ai2Battlefield: [greaves('ai2'), elf('ai2', 1), bear('ai2', 1)],
      aiBattlefield: [greaves('ai'), bear('ai', 1)]
    });
    const { state, equipped } = equipForAi(s, 'ai2');
    expect(equipped.host.instanceId).toBe('ai2_bear_1');
    expect(state.ai2Battlefield.find(c => c.instanceId === 'ai2_greaves').attachedTo).toBe('ai2_bear_1');
    expect(state.aiBattlefield.find(c => c.instanceId === 'ai_greaves').attachedTo).toBeUndefined();
    expect(state.logHistory).toEqual(['[Equipment] AI2 equips "Lightning Greaves" to "Grizzly Bears".']);
  });

  it('two-seat regression: equipForAi(state) retains the result and records its attachment timestamp', () => {
    const s = twoSeatState({ aiBattlefield: [greaves('ai'), elf('ai', 1), bear('ai', 1)] });
    const res = equipForAi(s);
    expect(res).toEqual({
      state: {
        ...s,
        entryOrdinal:1,
        aiBattlefield: [
          { ...greaves('ai'), attachedTo: 'ai_bear_1', attachedToName: 'Grizzly Bears',attachedAt:1 },
          elf('ai', 1), bear('ai', 1)
        ],
        logHistory: ['[Equipment] AI equips "Lightning Greaves" to "Grizzly Bears".']
      },
      equipped: { equipment: greaves('ai'), host: bear('ai', 1) }
    });
  });
});

describe('1D — sweepDeadPlaneswalkers and sweepFinishedSagas over every seat', () => {
  it('a walker at 0 loyalty on ai3\'s field goes to ai3\'s graveyard', () => {
    const daretti = card('Daretti, Scrap Savant', {
      instanceId: 'ai3_daretti', owner: 'ai3', typeLine: 'Legendary Planeswalker — Daretti', rulesText: DARETTI,
      loyalty: '3', counters: { loyalty: 0 }, power: null, toughness: null, cmc: 4
    });
    const s = fourSeatState({ ai3Battlefield: [daretti] });
    const { state, changed } = sweepDeadPlaneswalkers(s);
    expect(changed).toBe(true);
    expect(state.ai3Battlefield).toEqual([]);
    expect(state.ai3Graveyard.map(c => c.instanceId)).toEqual(['ai3_daretti']);
    expect(state.aiGraveyard).toEqual([]);
  });

  it('a finished Saga on ai2\'s field is sacrificed into ai2\'s graveyard', () => {
    const kiora = card('Kiora Bests the Sea God', {
      instanceId: 'ai2_kiora', owner: 'ai2', typeLine: 'Enchantment — Saga', rulesText: KIORA,
      counters: { lore: 3 }, power: null, toughness: null, cmc: 7
    });
    const s = fourSeatState({ ai2Battlefield: [kiora] });
    const { state, changed } = sweepFinishedSagas(s);
    expect(changed).toBe(true);
    expect(state.ai2Battlefield).toEqual([]);
    expect(state.ai2Graveyard.map(c => c.instanceId)).toEqual(['ai2_kiora']);
    expect(state.playerGraveyard).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// handSize, dice, asEnters, abilityCosts, stampOncePerTurn
// ---------------------------------------------------------------------------

describe('1D — the per-seat readers', () => {
  it('maxHandSizeFor / cleanupDiscardCount read the seat\'s own field and hand', () => {
    const tower = card('Reliquary Tower', { instanceId: 'ai2_tower', owner: 'ai2', typeLine: 'Land', rulesText: RELIQUARY_TOWER, power: null, toughness: null, cmc: 0 });
    const s = fourSeatState({ ai2Battlefield: [tower], ai3Hand: Array.from({ length: 9 }, (_, i) => bear('ai3', i)) });
    expect(maxHandSizeFor(s, 'ai2')).toBe(Infinity);
    expect(maxHandSizeFor(s, 'ai3')).toBe(7);
    expect(cleanupDiscardCount(s, 'ai3')).toBe(2);
    expect(cleanupDiscardCount(s, 'ai2')).toBe(0);
  });

  it('diceModifiersFor counts the seat\'s own Barbarian Class; rollLogLines names the seat', () => {
    const klass = card('Barbarian Class', { instanceId: 'ai2_class', owner: 'ai2', typeLine: 'Enchantment — Class', rulesText: BARBARIAN_CLASS, power: null, toughness: null, cmc: 1 });
    const s = fourSeatState({ ai2Battlefield: [klass] });
    expect(diceModifiersFor(s, 'ai2')).toBe(1);
    expect(diceModifiersFor(s, 'ai3')).toBe(0);
    expect(rollLogLines({ results: [4], kept: [4], dropped: [], extra: 0 }, { controller: 'ai2', sides: 6, label: 'Chaos' }))
      .toEqual(['[Dice] AI2 rolls a d6 for "Chaos": 4.']);
    // The two-seat lines are unchanged.
    expect(rollLogLines({ results: [4], kept: [4], dropped: [], extra: 0 }, { controller: 'ai', sides: 6, label: 'Chaos' }))
      .toEqual(['[Dice] AI rolls a d6 for "Chaos": 4.']);
  });

  it('creatureTypeOptions reads the seat\'s own piles', () => {
    const s = fourSeatState({ ai3Hand: [elf('ai3', 1), elf('ai3', 2)], ai2Hand: [bear('ai2', 1)] });
    expect(creatureTypeOptions(s, 'ai3')[0]).toBe('Elf');
    expect(creatureTypeOptions(s, 'ai3')).not.toContain('Bear');
    expect(creatureTypeOptions(s, 'ai2')[0]).toBe('Bear');
  });

  it('activationConditionHolds reads the seat\'s own graveyard', () => {
    const s = fourSeatState({ ai3Graveyard: [bear('ai3', 1), forest('ai3', 1)] });
    const cond = { kind: 'graveyardCardTypes', min: 2 };
    expect(activationConditionHolds(cond, s, 'ai3').ok).toBe(true);
    expect(activationConditionHolds(cond, s, 'ai2').ok).toBe(false);
  });

  it('stampOncePerTurn stamps the listener on ai2\'s field', () => {
    const listener = bear('ai2', 1);
    const s = fourSeatState({ ai2Battlefield: [listener] });
    const out = stampOncePerTurn(s, listener, 'ai2', [{ id: 'a1', oncePerTurn: true }]);
    expect(out).not.toBe(s);
    // 2A — this fixture carries its seating (`turnOrder`), so the stamp is
    // the positional turn ordinal (phases.js turnOrdinal): turn 3 of four
    // seats with `player` active = 3*4 + 0. A seatless state keeps the
    // 0.7.20 `${turnNumber}:${activePlayer}` — ze-once-per-turn pins it.
    expect(out.ai2Battlefield[0].oncePerTurnFired).toEqual({ a1: '12' });
  });
});

// ---------------------------------------------------------------------------
// Land entry
// ---------------------------------------------------------------------------

describe('1D — land entry forks on the seat record and reads the seat\'s zones', () => {
  it('a shock land entering for ai2 (an AI seat) takes the policy arm and logs AI2', () => {
    const s = fourSeatState();
    expect(evaluateLandEntry(s, wateryGrave('ai2'), 'ai2')).toEqual({
      tapped: false, lifeDelta: -2, log: 'Watery Grave: AI2 pays 2 life; it enters untapped.'
    });
    expect(evaluateLandEntry({ ...s, ai3Life: 8 }, wateryGrave('ai3'), 'ai3')).toEqual({
      tapped: true, lifeDelta: 0, log: 'Watery Grave enters tapped (AI3 declines to pay 2 life).'
    });
  });

  it('the human seat is asked; an AI-played player seat takes the policy arm under PLAYER', () => {
    const s = fourSeatState();
    expect(evaluateLandEntry(s, wateryGrave('player'), 'player').request).toMatchObject({ type: 'shockChoice', controller: 'player' });
    const aiPlayed = { ...s, seats: { ...s.seats, player: { kind: 'ai', personaId: 'vraska' } } };
    expect(evaluateLandEntry(aiPlayed, wateryGrave('player'), 'player')).toEqual({
      tapped: false, lifeDelta: -2, log: 'Watery Grave: PLAYER pays 2 life; it enters untapped.'
    });
  });

  it('a bounce land entering for ai3 sets tappedness without an inline return', () => {
    const karoo = card('Simic Growth Chamber', { instanceId: 'ai3_karoo', owner: 'ai3', typeLine: 'Land', rulesText: KAROO, power: null, toughness: null, cmc: 0 });
    expect(evaluateLandEntry(fourSeatState(), karoo, 'ai3')).toEqual({
      tapped: true, log: 'Simic Growth Chamber enters tapped.'
    });
  });

  it('"unless you have two or more opponents" counts LIVE opponents: untapped at four seats, tapped at two, tapped again once two seats leave', () => {
    const suite = (seat) => card('Luxury Suite', { instanceId: `${seat}_suite`, owner: seat, typeLine: 'Land', rulesText: LUXURY_SUITE, power: null, toughness: null, cmc: 0 });
    const four = fourSeatState();
    expect(evaluateLandEntry(four, suite('player'), 'player')).toEqual({ tapped: false, log: 'Luxury Suite enters untapped (condition met).' });
    expect(evaluateLandEntry(four, suite('ai2'), 'ai2')).toEqual({ tapped: false, log: 'Luxury Suite enters untapped (condition met).' });
    const twoLeft = withEliminated(withEliminated(four, 'ai2'), 'ai3');
    expect(evaluateLandEntry(twoLeft, suite('player'), 'player')).toEqual({ tapped: true, log: 'Luxury Suite enters tapped (condition not met).' });
    expect(evaluateLandEntry(twoSeatState(), suite('player'), 'player')).toEqual({ tapped: true, log: 'Luxury Suite enters tapped (condition not met).' });
  });

  it('resolveLandChoice charges ai2 and untaps the land on ai2\'s field', () => {
    const wg = { ...wateryGrave('ai2'), tapped: true };
    const request = { type: 'shockChoice', controller: 'ai2', cardName: 'Watery Grave', instanceId: wg.instanceId };
    const s = fourSeatState({ ai2Battlefield: [wg], pendingLandRequests: [request] });
    const out = resolveLandChoice(s, request, 'pay');
    expect(out.ai2Life).toBe(38);
    expect(out.playerLife).toBe(40);
    expect(out.aiLife).toBe(40);
    expect(out.ai2Battlefield[0].tapped).toBe(false);
    expect(out.pendingLandRequests).toEqual([]);
    expect(out.logHistory).toContain('AI2 pays 2 life; "Watery Grave" enters untapped.');
    expect(out.lifeLostThisTurn.ai2).toBe(2);
  });

  it('two-seat regression: a shock land entering for ai deep-equals the pre-step result', () => {
    expect(evaluateLandEntry(twoSeatState(), wateryGrave('ai'), 'ai')).toEqual({
      tapped: false, lifeDelta: -2, log: 'Watery Grave: AI pays 2 life; it enters untapped.'
    });
    expect(evaluateLandEntry(twoSeatState({ aiLife: 6 }), wateryGrave('ai'), 'ai')).toEqual({
      tapped: true, lifeDelta: 0, log: 'Watery Grave enters tapped (AI declines to pay 2 life).'
    });
  });
});

// ---------------------------------------------------------------------------
// The effects registry
// ---------------------------------------------------------------------------

describe('1D — the effects registry resolves against the controller\'s seat', () => {
  const rampant = () => card('Rampant Growth', { typeLine: 'Sorcery', rulesText: RAMPANT_GROWTH, power: null, toughness: null, cmc: 2 });
  const brainstorm = () => card('Brainstorm', { typeLine: 'Instant', rulesText: BRAINSTORM, power: null, toughness: null, cmc: 1 });
  const putrefy = () => card('Putrefy', { typeLine: 'Instant', rulesText: PUTREFY, power: null, toughness: null, cmc: 3 });
  const resolve = (c, controller, state, over = {}) =>
    matchEffect(c).resolve({ state, item: stackItem(c, controller, over), controller, ctx: {} });

  it('a ramp spell resolved by ai3 moves ai3\'s land and stamps controller "ai3"', () => {
    const s = fourSeatState({ ai3Library: [bear('ai3', 1), forest('ai3', 1)], aiLibrary: [forest('ai', 1)] });
    expect(resolve(rampant(), 'ai3', s)).toEqual({
      mutations: [
        {type:'LIBRARY_SEARCHED',controller:'ai3'},
        { type: 'LOG_MESSAGE', message: '"Rampant Growth" resolves. AI3 searches its library...' },
        { type: 'MOVE_CARD', cardId: 'ai3_forest_1', to: 'battlefield', controller: 'ai3', tapped: true, summoningSickness: false },
        { type: 'SHUFFLE_LIBRARY', controller: 'ai3' }
      ]
    });
  });

  it('Brainstorm resolved by ai2 reads ai2\'s library and hand and draws for ai2', () => {
    const s = fourSeatState({ ai2Library: [bear('ai2', 1), forest('ai2', 1), forest('ai2', 2)], ai2Hand: [elf('ai2', 1)], aiLibrary: [] });
    const { mutations } = resolve(brainstorm(), 'ai2', s);
    expect(mutations[0]).toEqual({ type: 'LOG_MESSAGE', message: 'AI2\'s "Brainstorm" resolves: draw 3, put 2 back.' });
    expect(mutations[1]).toEqual({ type: 'DRAW_CARDS', controller: 'ai2', amount: 3 });
    expect(mutations.slice(2).every(m => m.type === 'MOVE_CARD' && m.controller === 'ai2' && m.to === 'library')).toBe(true);
    expect(mutations.slice(2)).toHaveLength(2);
  });

  it('the human seat is asked; an AI-played player seat takes the policy arm under PLAYER', () => {
    const s = fourSeatState({ playerLibrary: [forest('player', 1)] });
    expect(resolve(rampant(), 'player', s).requests[0]).toMatchObject({ type: 'search' });
    const aiPlayed = { ...s, seats: { ...s.seats, player: { kind: 'ai', personaId: 'vraska' } } };
    expect(resolve(rampant(), 'player', aiPlayed).mutations.find(m=>m.type==='LOG_MESSAGE').message).toBe('"Rampant Growth" resolves. PLAYER searches its library...');
  });

  it('a targeted destroy finds its target on ai3\'s field, and an unstamped one aims at the next live opponent\'s field', () => {
    const victim = bear('ai3', 1);
    const s = fourSeatState({ ai3Battlefield: [victim], playerBattlefield: [bear('player', 1)] });
    expect(resolve(putrefy(), 'ai2', s, { targetCardId: victim.instanceId }).mutations).toEqual([
      { type: 'LOG_MESSAGE', message: '"Putrefy" destroys "Grizzly Bears".' },
      { type: 'MOVE_CARD', cardId: 'ai3_bear_1', to: 'graveyard', destroy: true, noRegeneration: true }
    ]);
    // 3E: chooseOpponent — until then the next live opponent after the caster.
    expect(resolve(putrefy(), 'ai2', s).mutations[1]).toEqual({ type: 'MOVE_CARD', cardId: 'ai3_bear_1', to: 'graveyard', destroy: true, noRegeneration: true });
    expect(resolve(putrefy(), 'ai2', withEliminated(s, 'ai3')).mutations[1]).toEqual({ type: 'MOVE_CARD', cardId: 'player_bear_1', to: 'graveyard', destroy: true, noRegeneration: true });
  });

  it('an ANY-graveyard reanimation by ai3 reads every seat\'s pile and charges ai3', () => {
    const archon = realCard('archon of cruelty', { instanceId: 'player_archon', owner: 'player' });
    const s = fourSeatState({ playerGraveyard: [archon] });
    const reanimate = realCard('reanimate', { instanceId: 'ai3_reanimate', owner: 'ai3' });
    expect(resolve(reanimate, 'ai3', s)).toEqual({
      mutations: [
        { type: 'LOG_MESSAGE', message: '"Reanimate": AI3 returns "Archon of Cruelty" from PLAYER\'s graveyard to the battlefield.' },
        { type: 'MOVE_CARD', cardId: 'player_archon', to: 'battlefield', controller: 'ai3' },
        { type: 'CHANGE_LIFE', target: 'ai3', amount: -8 }
      ]
    });
  });

  it('two-seat regression: the ramp spell for ai deep-equals the pre-step output', () => {
    const s = twoSeatState({ aiLibrary: [bear('ai', 1), forest('ai', 1)] });
    expect(resolve(rampant(), 'ai', s)).toEqual({
      mutations: [
        {type:'LIBRARY_SEARCHED',controller:'ai'},
        { type: 'LOG_MESSAGE', message: '"Rampant Growth" resolves. AI searches its library...' },
        { type: 'MOVE_CARD', cardId: 'ai_forest_1', to: 'battlefield', controller: 'ai', tapped: true, summoningSickness: false },
        { type: 'SHUFFLE_LIBRARY', controller: 'ai' }
      ]
    });
    const applied = applyMutations(s, resolve(rampant(), 'ai', s).mutations, 'ai', {});
    expect(applied.aiBattlefield.map(c => c.instanceId)).toEqual(['ai_forest_1']);
    expect(applied.aiLibrary.map(c => c.instanceId)).toEqual(['ai_bear_1']);
  });
});

// ---------------------------------------------------------------------------
// getManaProduction across several opponent boards
// ---------------------------------------------------------------------------

describe('1D — getManaProduction counts "on the battlefield" across every board', () => {
  const priest = card('Priest of Titania', { typeLine: 'Creature — Elf Druid', rulesText: PRIEST_OF_TITANIA, power: '1', toughness: '1', cmc: 2 });
  const greenOf = (prod) => prod.options[0].bundle.G;

  it('opponentBattlefields (one array per opponent) is unioned with the controller\'s field', () => {
    const own = [priest, elf('ai2', 1)];
    const boards = [[elf('player', 1)], [elf('ai', 1), elf('ai', 2)], [elf('ai3', 1)]];
    expect(greenOf(getManaProduction(priest, { battlefield: own, opponentBattlefields: boards }))).toBe(6);
  });

  it('the two-seat opponentBattlefield still counts, and a board named twice is not counted twice', () => {
    const own = [priest, elf('ai', 1)];
    const theirs = [elf('player', 1), elf('player', 2)];
    expect(greenOf(getManaProduction(priest, { battlefield: own, opponentBattlefield: theirs }))).toBe(4);
    expect(greenOf(getManaProduction(priest, { battlefield: own, opponentBattlefield: theirs, opponentBattlefields: [theirs] }))).toBe(4);
    expect(greenOf(getManaProduction(priest, { battlefield: own }))).toBe(2);
  });
});

// ---------------------------------------------------------------------------
// The trigger registry: lowercase seat targets, the seat in every label
// ---------------------------------------------------------------------------

describe('1D — the trigger registry writes lowercase seat ids and seat labels', () => {
  const arena = () => card('Phyrexian Arena', { typeLine: 'Enchantment', rulesText: PHYREXIAN_ARENA, power: null, toughness: null, cmc: 3 });
  const artist = (seat) => card('Blood Artist', { instanceId: `${seat}_artist`, owner: seat, typeLine: 'Creature — Vampire', rulesText: BLOOD_ARTIST, power: '0', toughness: '1' });
  const zulaport = (seat) => card('Zulaport Cutthroat', { instanceId: `${seat}_zula`, owner: seat, typeLine: 'Creature — Human Rogue Ally', rulesText: ZULAPORT, power: '1', toughness: '1' });

  it('Phyrexian Arena controlled by ai2 on a four-seat state charges ai2 — never the human', () => {
    const s = fourSeatState({ ai2Battlefield: [arena()] });
    expect(fireTriggers('upkeep', { state: s, battlefield: s.ai2Battlefield, controller: 'ai2' })).toEqual([
      { type: 'LOG_MESSAGE', message: '[Upkeep] Phyrexian Arena: AI2 draws a card and loses 1 life.' },
      { type: 'DRAW_CARDS', controller: 'ai2', amount: 1 },
      { type: 'CHANGE_LIFE', target: 'ai2', amount: -1 }
    ]);
  });

  it('Blood Artist drains the lowest-life LIVE opponent (ties to turn order); Zulaport drains EVERY live opponent and gains once (3E)', () => {
    // Wave-3 3E: Blood Artist's "target player" is decided by policy — the
    // lowest life among the live opponents, ties to the earlier seat in turn
    // order after the controller (all at 40 here, so the next seat); Zulaport's
    // "each opponent" is one loss per live opponent and exactly ONE gain
    // (§0.4 R13). The wave-1 pin read the one next opponent for both and said
    // 3E would replace it.
    const s = fourSeatState({ ai2Battlefield: [artist('ai2')], ai3Battlefield: [zulaport('ai3')] });
    const dead = bear('player', 1);
    const drain = (listener, controller, state) => fireTriggers('dies', {
      state, battlefield: state[`${controller}Battlefield`], controller, card: listener,
      subject: dead, subjectController: controller
    }).filter(m => m.type === 'CHANGE_LIFE');
    expect(drain(artist('ai2'), 'ai2', s)).toEqual([
      { type: 'CHANGE_LIFE', target: 'ai3', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'ai2', amount: 1 }
    ]);
    expect(drain(artist('ai2'), 'ai2', withEliminated(s, 'ai3'))).toEqual([
      { type: 'CHANGE_LIFE', target: 'player', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'ai2', amount: 1 }
    ]);
    expect(drain(artist('ai2'), 'ai2', { ...s, aiLife: 12 })).toEqual([
      { type: 'CHANGE_LIFE', target: 'ai', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'ai2', amount: 1 }
    ]);
    expect(drain(zulaport('ai3'), 'ai3', s)).toEqual([
      { type: 'CHANGE_LIFE', target: 'player', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'ai', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'ai2', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'ai3', amount: 1 }
    ]);
  });

  it('at two seats the targets are the lowercase ids and the applier charges exactly what it charged before', () => {
    const s = twoSeatState({ playerBattlefield: [artist('player')], aiBattlefield: [zulaport('ai')] });
    const dead = bear('player', 1);
    const artistMuts = fireTriggers('dies', { battlefield: s.playerBattlefield, controller: 'player', card: artist('player'), subject: dead, subjectController: 'player' });
    expect(artistMuts.filter(m => m.type === 'CHANGE_LIFE')).toEqual([
      { type: 'CHANGE_LIFE', target: 'ai', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'player', amount: 1 }
    ]);
    const drained = applyMutations(s, artistMuts, 'player', {});
    expect(drained.playerLife).toBe(41);
    expect(drained.aiLife).toBe(39);

    const zulaMuts = fireTriggers('dies', { battlefield: s.aiBattlefield, controller: 'ai', card: zulaport('ai'), subject: bear('ai', 1), subjectController: 'ai' });
    expect(zulaMuts.filter(m => m.type === 'CHANGE_LIFE')).toEqual([
      { type: 'CHANGE_LIFE', target: 'player', amount: -1 },
      { type: 'CHANGE_LIFE', target: 'ai', amount: 1 }
    ]);
    const zulaDrained = applyMutations(s, zulaMuts, 'ai', {});
    expect(zulaDrained.playerLife).toBe(39);
    expect(zulaDrained.aiLife).toBe(41);
    expect(artistMuts.concat(zulaMuts).some(m => m.target === 'AI' || m.target === 'Player')).toBe(false);
  });

  it('end to end at two seats: a death on the bus still drains through the applier as before', () => {
    const s = twoSeatState({ playerBattlefield: [artist('player')] });
    const res = emitEvent(s, { type: 'dies', controller: 'ai', subject: bear('ai', 1) }, {});
    expect(res.fired).toEqual(['Blood Artist']);
    expect(res.state.playerLife).toBe(41);
    expect(res.state.aiLife).toBe(39);
  });

  it('Tatyova has no opponent clause: the gain is the controller\'s own', () => {
    const tatyova = card('Tatyova, Benthic Druid', { typeLine: 'Legendary Creature — Merfolk Druid', rulesText: 'Whenever a land you control enters, you gain 1 life and draw a card.' });
    const muts = fireTriggers('landfall', { battlefield: [tatyova, forest('ai3', 1)], controller: 'ai3' });
    expect(muts).toContainEqual({ type: 'CHANGE_LIFE', target: 'ai3', amount: 1 });
    expect(muts).toContainEqual({ type: 'DRAW_CARDS', controller: 'ai3', amount: 1 });
  });

  it('the intervention prompts name the seat by its label', () => {
    expect(getInterventionByName('Rhystic Study').intervention.prompt({ controller: 'ai2' }))
      .toBe('Rhystic Study: pay {1} for your spell, or AI2 draws a card.');
    expect(getInterventionByName('Rhystic Study').intervention.onDecline({ controller: 'ai2' })).toEqual([
      { type: 'LOG_MESSAGE', message: '[Rhystic Study] Tax declined — AI2 draws a card.' },
      { type: 'DRAW_CARDS', controller: 'ai2', amount: 1 }
    ]);
    const sentinel = card('Esper Sentinel', { typeLine: 'Artifact Creature — Human Soldier', rulesText: ESPER_SENTINEL, power: '1', toughness: '1', cmc: 1 });
    expect(compileIntervention(sentinel).intervention.prompt({ controller: 'ai3' }))
      .toBe('Esper Sentinel: pay {1} for your spell, or AI3 will draw a card.');
  });
});

// ---------------------------------------------------------------------------
// The tripwire: no capitalised life target left in these files
// ---------------------------------------------------------------------------

describe('1D — the capitalised-pair allowance is zero for every file this step owns', () => {
  it('seat-ternaries.allowlist.json carries capitalised: 0 (or no entry) for the step\'s files', () => {
    const allowlist = JSON.parse(readFileSync(fileURLToPath(new URL('./seat-ternaries.allowlist.json', import.meta.url)), 'utf8'));
    const owned = [
      'src/engine/auras.js', 'src/engine/equipment.js', 'src/engine/planeswalkers.js', 'src/engine/sagas.js',
      'src/engine/handSize.js', 'src/engine/manaHold.js', 'src/engine/dice.js', 'src/engine/abilityCosts.js',
      'src/engine/asEnters.js', 'src/engine/landEntry.js', 'src/engine/effects.js', 'src/services/triggers.js'
    ];
    for (const file of owned) {
      expect(allowlist[file]?.capitalised || 0, file).toBe(0);
    }
  });
});
