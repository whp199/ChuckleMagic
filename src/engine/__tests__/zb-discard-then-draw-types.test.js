// 0.7.20 ZB — "each player discards a card. Then you draw a card for each card
// type among cards discarded this way." (Kefka, Court Mage, both halves of the
// enters-or-attacks trigger.)
//
// Reported live (debug-2026-09-01T14-17-56): the compiler refused the second
// sentence, so the whole trigger went to the LLM. The model emitted the
// discards, the player's half opened the picker, and the draw — whose count
// depends on what the player picks — never happened. Three resolutions in one
// game: the first two drew nothing; the third worked only because the player
// held exactly one card and the picker was skipped.
//
// The atom's count is decided by the APPLIER, after the discards: immediately
// when every discard in the batch is already known, or deferred onto the open
// `pendingDiscardRequest` and completed with the player's picks. Oracle text
// is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations, distinctCardTypes } from '../mutations';

const KEFKA = {
  instanceId: 'zb_kefka', owner: 'player', name: 'Kefka, Court Mage // Kefka, Ruler of Ruin',
  typeLine: 'Legendary Creature — Human Wizard',
  rulesText: 'Whenever Kefka enters or attacks, each player discards a card. Then you draw a card for each card type among cards discarded this way.\n{8}: Each opponent sacrifices a permanent of their choice. Transform Kefka. Activate only as a sorcery.',
  power: '4', toughness: '5', counters: 0
};

const card = (id, name, typeLine, side) => ({
  instanceId: `${side}_${id}`, owner: side, name, typeLine, rulesText: '', counters: 0, cmc: 2
});
const lib = (side, n) => Array.from({ length: n }, (_, i) => card(`lib${i}`, `Card ${i}`, 'Instant', side));

const state = (over = {}) => ({
  playerBattlefield: [KEFKA], aiBattlefield: [],
  playerHand: [], aiHand: [], playerGraveyard: [], aiGraveyard: [],
  playerLibrary: lib('player', 8), aiLibrary: lib('ai', 8),
  playerExile: [], aiExile: [], playerLife: 40, aiLife: 40,
  stack: [], logHistory: [], turnNumber: 4, ...over
});

const trigger = () => compileAbilities(KEFKA).find(a => a.kind === 'triggered');

describe('ZB — the compiler reads both sentences', () => {
  it('compiles the trigger whole: a discard for each player, then the typed draw', () => {
    const t = trigger();
    expect(t.effects.map(e => e.kind)).toEqual(['discard', 'drawPerDiscardedType']);
    expect(t.effects.some(e => e.kind === 'unparsed')).toBe(false);
  });

  it('emits two DISCARDs and one DRAW_PER_DISCARDED_TYPES, in that order, for the controller', () => {
    const muts = toMutations(trigger(), { controller: 'player', sourceCard: KEFKA, state: state() });
    expect(muts.map(m => m.type)).toEqual(['DISCARD', 'DISCARD', 'DRAW_PER_DISCARDED_TYPES']);
    expect(muts[2]).toMatchObject({ controller: 'player', sourceName: KEFKA.name });
  });
});

describe('ZB — distinctCardTypes', () => {
  it('counts CR 205.2a types only, once each', () => {
    expect(distinctCardTypes(['Legendary Artifact Creature — Golem', 'Basic Land — Swamp', 'Creature — Elf']))
      .toEqual(['artifact', 'creature', 'land']);
    expect(distinctCardTypes(['Legendary Enchantment Artifact', 'Tribal Instant — Elf', 'Kindred Sorcery — Goblin']))
      .toEqual(['enchantment', 'artifact', 'kindred', 'instant', 'sorcery']);
    expect(distinctCardTypes([])).toEqual([]);
  });
});

describe('ZB — every discard already known: the draw happens in the same batch', () => {
  it('player holds one card (no choice), AI holds one: two types → two cards', () => {
    const st = state({
      playerHand: [card('h', 'Swamp', 'Basic Land — Swamp', 'player')],
      aiHand: [card('h', 'Grizzly Bears', 'Creature — Bear', 'ai')]
    });
    const muts = toMutations(trigger(), { controller: 'player', sourceCard: KEFKA, state: st });
    const next = applyMutations(st, muts, 'player', {});
    expect(next.pendingDiscardRequest).toBeFalsy();
    expect(next.playerHand.map(c => c.name)).toEqual(['Card 0', 'Card 1']);
    expect(next.aiHand).toEqual([]);
    expect(next.logHistory.join('\n')).toMatch(/2 card types among the discarded cards \(Land, Creature\) — PLAYER draws 2/);
  });

  it('two cards of the SAME type is one type, one card', () => {
    const st = state({
      playerHand: [card('h', 'Elf', 'Creature — Elf', 'player')],
      aiHand: [card('h', 'Bear', 'Creature — Bear', 'ai')]
    });
    const next = applyMutations(st, toMutations(trigger(), { controller: 'player', sourceCard: KEFKA, state: st }), 'player', {});
    expect(next.playerHand.map(c => c.name)).toEqual(['Card 0']);
  });

  it('nobody holds a card: no discard, no draw, and it says so', () => {
    const st = state();
    const next = applyMutations(st, toMutations(trigger(), { controller: 'player', sourceCard: KEFKA, state: st }), 'player', {});
    expect(next.playerHand).toEqual([]);
    expect(next.logHistory.join('\n')).toMatch(/no cards were discarded, so PLAYER draws nothing/);
  });
});

describe('ZB — the player has a choice: the draw waits on the request', () => {
  const twoInHand = () => state({
    playerHand: [card('h1', 'Swamp', 'Basic Land — Swamp', 'player'), card('h2', 'Bolt', 'Instant', 'player')],
    aiHand: [card('h', 'Grizzly Bears', 'Creature — Bear', 'ai')]
  });

  it('parks the draw on pendingDiscardRequest, carrying the types discarded so far', () => {
    const st = twoInHand();
    const next = applyMutations(st, toMutations(trigger(), { controller: 'player', sourceCard: KEFKA, state: st }), 'player', {});
    expect(next.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1 });
    expect(next.pendingDiscardRequest.thenMutations).toEqual([
      { type: 'DRAW_PER_DISCARDED_TYPES', controller: 'player', sourceName: KEFKA.name, priorDiscards: ['Creature — Bear'] }
    ]);
    // nothing drawn yet — the count does not exist until the player chooses
    expect(next.playerHand).toHaveLength(2);
  });

  it('re-applied with the player\'s pick added, it draws for the union of types', () => {
    const st = twoInHand();
    const parked = applyMutations(st, toMutations(trigger(), { controller: 'player', sourceCard: KEFKA, state: st }), 'player', {});
    const [deferred] = parked.pendingDiscardRequest.thenMutations;
    // what handleCompleteDiscard does: the request closes, the pick's type line joins
    const afterPick = { ...parked, pendingDiscardRequest: null, playerHand: parked.playerHand.slice(1) };
    const resumed = { ...deferred, priorDiscards: [...deferred.priorDiscards, 'Basic Land — Swamp'] };
    const done = applyMutations(afterPick, [resumed], 'player', {});
    expect(done.playerHand.map(c => c.name)).toEqual(['Bolt', 'Card 0', 'Card 1']);
    expect(done.logHistory.join('\n')).toMatch(/\(Creature, Land\) — PLAYER draws 2/);
  });

  it('an AI-controlled Kefka waiting on the PLAYER\'s discard still draws for the AI', () => {
    const aiKefka = { ...KEFKA, instanceId: 'zb_ai_kefka', owner: 'ai' };
    const st = state({
      playerBattlefield: [], aiBattlefield: [aiKefka],
      playerHand: [card('h1', 'Swamp', 'Basic Land — Swamp', 'player'), card('h2', 'Bolt', 'Instant', 'player')],
      aiHand: [card('h', 'Grizzly Bears', 'Creature — Bear', 'ai')]
    });
    const parked = applyMutations(st, toMutations(trigger(), { controller: 'ai', sourceCard: aiKefka, state: st }), 'ai', {});
    expect(parked.pendingDiscardRequest.thenMutations[0]).toMatchObject({ controller: 'ai', priorDiscards: ['Creature — Bear'] });
    const [deferred] = parked.pendingDiscardRequest.thenMutations;
    const afterPick = { ...parked, pendingDiscardRequest: null, playerHand: parked.playerHand.slice(1) };
    const done = applyMutations(afterPick,
      [{ ...deferred, priorDiscards: [...deferred.priorDiscards, 'Basic Land — Swamp'] }], 'player', {});
    expect(done.aiHand.map(c => c.name)).toEqual(['Card 0', 'Card 1']);
    expect(done.playerHand.map(c => c.name)).toEqual(['Bolt']);
  });
});
