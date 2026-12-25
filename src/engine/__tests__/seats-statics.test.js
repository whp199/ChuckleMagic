// The four-seat series, step 1B — statics, replacements, and the key-only rows
// of events.js and abilities.js enumerate seats through `engine/seats.js`.
//
// What this pins, on APPLIED STATE where a mutation is involved:
//
//   * computeStatics walks every seat's battlefield: an anthem on `ai3` reaches
//     ai3's creatures and nobody else's; the map is remembered for a board
//     (the same object, or a copy that shows the same board → the same Map; a
//     zone array swapped in place → a recompute), and on a two-seat board it
//     serialises byte-for-byte to the map the pre-step code produced.
//   * evaluateCount reads any seat: "your opponents' graveyards" for `ai2` is
//     the union of three LIVE opponents' piles, an eliminated seat's pile is
//     ignored, and at two seats it is the one other pile exactly as before;
//     `side: 'ai3'` reads ai3's life total and ai3's battlefield.
//   * collectReplacements carries `side: 'ai3'`, the counter multiplier scopes
//     to that seat, and the CHANGE_LIFE damage seam normalises any seat id —
//     Gisela on ai2 doubles damage to ai3 and halves damage to ai2 itself
//     (the two-seat spelling read `ai2` as the human and doubled it).
//   * attackTaxFor reads the named defender's field only.
//   * events.js's key rows: the upkeep pre-scan and the scan read the event
//     controller's own battlefield (an `ai3` upkeep removes ai3's vanishing
//     counter and stacks ai3's trigger), and the spellsCastThisTurn seed
//     covers every seat.
//   * abilities.js's key rows: Windfall on four seats is four DISCARDs then
//     four DRAWs; Swords to Plowshares writes the victim's controller as the
//     LOWERCASE seat id, which the applier charges exactly as it charged the
//     capitalised token.
//
// Every oracle string is real Scryfall text (seats-statics.fixture.js).

import { describe, it, expect } from 'vitest';
import { computeStatics, staticsFor, evaluateCount, parseCountPhrase, attackTaxFor, attackTaxSources, effectiveStats } from '../statics';
import { collectReplacements, replaceMutation } from '../replacements';
import { compiledSpellEffects, toMutations } from '../abilities';
import { applyMutations } from '../mutations';
import { emitEvent, pushSpellToStack } from '../events';
import {
  fourSeatState, twoSeatState, twoSeatRegressionBoard,
  card, bear, elf, anthem, propaganda, doublingSeason, spellCard,
  WINDFALL, SWORDS
} from './seats-statics.fixture.js';

const GISELA = 'Flying, first strike\nIf a source would deal damage to an opponent or a permanent an opponent controls, that source deals double that damage to that player or permanent instead.\nIf a source would deal damage to you or a permanent you control, prevent half that damage, rounded up.';
const RIFTWATCHER = 'Flying\nVanishing 3 (This creature enters with three time counters on it. At the beginning of your upkeep, remove a time counter from it. When the last is removed, sacrifice it.)\nWhen this creature enters or leaves the battlefield, you gain 2 life.';
const HONDEN = 'At the beginning of your upkeep, draw a card for each Shrine you control.';

const serialise = (map) => JSON.stringify([...map.entries()]);

// ---------------------------------------------------------------------------
// computeStatics
// ---------------------------------------------------------------------------

describe('1B — computeStatics over four seats', () => {
  const board = () => fourSeatState({
    playerBattlefield: [bear('p_bear', 'player')],
    aiBattlefield: [bear('a_bear', 'ai')],
    ai2Battlefield: [elf('a2_elf', 'ai2')],
    ai3Battlefield: [anthem('a3_anthem', 'ai3'), bear('a3_bear', 'ai3'), elf('a3_elf', 'ai3')]
  });

  it("an anthem on ai3 reaches ai3's creatures and no other seat's", () => {
    const s = board();
    const m = computeStatics(s);
    expect(staticsFor(m, s.ai3Battlefield[1])).toMatchObject({ powerDelta: 1, toughnessDelta: 1 });
    expect(staticsFor(m, s.ai3Battlefield[2])).toMatchObject({ powerDelta: 1, toughnessDelta: 1 });
    expect(staticsFor(m, s.playerBattlefield[0])).toMatchObject({ powerDelta: 0, toughnessDelta: 0 });
    expect(staticsFor(m, s.aiBattlefield[0])).toMatchObject({ powerDelta: 0, toughnessDelta: 0 });
    expect(staticsFor(m, s.ai2Battlefield[0])).toMatchObject({ powerDelta: 0, toughnessDelta: 0 });
    expect(effectiveStats(s, s.ai3Battlefield[1])).toEqual({ power: 3, toughness: 3 });
    expect(effectiveStats(s, s.aiBattlefield[0])).toEqual({ power: 2, toughness: 2 });
  });

  it('is memoised per state object: the same object returns the same Map', () => {
    const s = board();
    expect(computeStatics(s)).toBe(computeStatics(s));
  });

  it('a copy with the same board gets the same Map, one with another board a fresh one', () => {
    const s = board();
    const first = computeStatics(s);
    expect(computeStatics({ ...s, logHistory: ['a line more'] })).toBe(first);
    const copy = { ...s, aiBattlefield: s.aiBattlefield.map(c => ({ ...c })) };
    const second = computeStatics(copy);
    expect(second).not.toBe(first);
    expect(serialise(second)).toBe(serialise(first));
  });

  it('a zone array swapped in place on the same object is seen, not served stale', () => {
    // aiExecutor writes `updated.aiBattlefield = updated.aiBattlefield.map(…)`
    // on a working copy it already scanned; the memo must notice.
    const s = board();
    const before = computeStatics(s);
    expect(staticsFor(before, s.aiBattlefield[0])).toMatchObject({ powerDelta: 0 });
    s.aiBattlefield = [anthem('a_anthem', 'ai'), ...s.aiBattlefield];
    const after = computeStatics(s);
    expect(after).not.toBe(before);
    expect(staticsFor(after, s.aiBattlefield[1])).toMatchObject({ powerDelta: 1, toughnessDelta: 1 });
  });

  it('a life total or an eliminated seat changing on the same object is seen too', () => {
    // Consuming Aberration's CDA reads the LIVE opponents' graveyards; an
    // opponent leaving the game changes the answer without touching a zone.
    const aberration = card('a2_ab', 'Consuming Aberration', 'Creature — Horror',
      { owner: 'ai2', power: '*', toughness: '*', manaCost: '{3}{U}{B}',
        rulesText: "Consuming Aberration's power and toughness are each equal to the number of cards in your opponents' graveyards.\nWhenever you cast a spell, each opponent reveals cards from the top of their library until they reveal a land card, then puts those cards into their graveyard." });
    const s = fourSeatState({
      ai2Battlefield: [aberration],
      playerGraveyard: [bear('g1', 'player')], aiGraveyard: [bear('g2', 'ai'), bear('g3', 'ai')],
      ai3Graveyard: [bear('g4', 'ai3'), bear('g5', 'ai3'), bear('g6', 'ai3')]
    });
    expect(effectiveStats(s, aberration)).toEqual({ power: 6, toughness: 6 });
    s.seats = { ...s.seats, ai3: { ...s.seats.ai3, eliminated: { reason: 'life', turn: 9, sweep: 1, by: null } } };
    expect(effectiveStats(s, aberration)).toEqual({ power: 3, toughness: 3 });
  });

  it('a null or missing state computes an empty map without touching the memo', () => {
    expect(computeStatics(null).size).toBe(0);
    expect(computeStatics(undefined).size).toBe(0);
  });

  it('TWO-SEAT REGRESSION — the map on a two-key board serialises exactly as the pre-step code produced it', () => {
    // Captured from the pre-1B statics.js on `twoSeatRegressionBoard()`
    // (anthem, lord, P/T equipment, keyword equipment, an opponent-graveyard
    // CDA, an all-graveyards count boost, and the other side's own anthem).
    const PRE_STEP = '[["p_dwynen",{"powerDelta":1,"toughnessDelta":1,"grantedKeywords":[],"keywordParams":{},"addedTypes":[],"removedTypes":[],"blockExcept":null,"losesAbilities":false,"typeLineOverride":null,"manaGrant":null,"manaGrantAny":false,"manaGrants":[],"manaBonus":null}],["p_elf",{"powerDelta":4,"toughnessDelta":2,"grantedKeywords":[],"keywordParams":{},"addedTypes":[],"removedTypes":[],"blockExcept":null,"losesAbilities":false,"typeLineOverride":null,"manaGrant":null,"manaGrantAny":false,"manaGrants":[],"manaBonus":null}],["p_bear",{"powerDelta":1,"toughnessDelta":1,"grantedKeywords":["haste","shroud"],"keywordParams":{},"addedTypes":[],"removedTypes":[],"blockExcept":null,"losesAbilities":false,"typeLineOverride":null,"manaGrant":null,"manaGrantAny":false,"manaGrants":[],"manaBonus":null}],["p_aberration",{"powerDelta":1,"toughnessDelta":1,"grantedKeywords":[],"keywordParams":{},"addedTypes":[],"removedTypes":[],"blockExcept":null,"losesAbilities":false,"typeLineOverride":null,"manaGrant":null,"manaGrantAny":false,"manaGrants":[],"manaBonus":null,"basePower":3,"baseToughness":3}],["p_howler",{"powerDelta":4,"toughnessDelta":4,"grantedKeywords":[],"keywordParams":{},"addedTypes":[],"removedTypes":[],"blockExcept":null,"losesAbilities":false,"typeLineOverride":null,"manaGrant":null,"manaGrantAny":false,"manaGrants":[],"manaBonus":null}],["a_bear",{"powerDelta":1,"toughnessDelta":1,"grantedKeywords":[],"keywordParams":{},"addedTypes":[],"removedTypes":[],"blockExcept":null,"losesAbilities":false,"typeLineOverride":null,"manaGrant":null,"manaGrantAny":false,"manaGrants":[],"manaBonus":null}],["a_elf",{"powerDelta":1,"toughnessDelta":1,"grantedKeywords":[],"keywordParams":{},"addedTypes":[],"removedTypes":[],"blockExcept":null,"losesAbilities":false,"typeLineOverride":null,"manaGrant":null,"manaGrantAny":false,"manaGrants":[],"manaBonus":null}]]';
    expect(serialise(computeStatics(twoSeatRegressionBoard()))).toBe(PRE_STEP);
  });
});

// ---------------------------------------------------------------------------
// evaluateCount
// ---------------------------------------------------------------------------

describe('1B — evaluateCount reads any seat', () => {
  const graveyards = () => ({
    playerGraveyard: [bear('g_p1', 'player')],
    aiGraveyard: [bear('g_a1', 'ai'), bear('g_a2', 'ai')],
    ai2Graveyard: [bear('g_b1', 'ai2'), bear('g_b2', 'ai2'), bear('g_b3', 'ai2'), bear('g_b4', 'ai2')],
    ai3Graveyard: [bear('g_c1', 'ai3'), bear('g_c2', 'ai3'), bear('g_c3', 'ai3')]
  });
  const OPP = parseCountPhrase("cards in your opponents' graveyards");
  const ALL = parseCountPhrase('creature cards in all graveyards');

  it("\"your opponents' graveyards\" for ai2 sums the three other seats' piles", () => {
    expect(evaluateCount(OPP, fourSeatState(graveyards()), 'ai2')).toBe(1 + 2 + 3);
    expect(evaluateCount(OPP, fourSeatState(graveyards()), 'player')).toBe(2 + 4 + 3);
  });

  it("ignores an eliminated seat's pile", () => {
    expect(evaluateCount(OPP, fourSeatState(graveyards(), { eliminated: ['ai3'] }), 'ai2')).toBe(1 + 2);
  });

  it('at two seats it is the one other pile, exactly as before', () => {
    const s = twoSeatState({ playerGraveyard: graveyards().playerGraveyard, aiGraveyard: graveyards().aiGraveyard });
    expect(evaluateCount(OPP, s, 'player')).toBe(2);
    expect(evaluateCount(OPP, s, 'ai')).toBe(1);
  });

  it('"all graveyards" is every seat\'s pile', () => {
    expect(evaluateCount(ALL, fourSeatState(graveyards()), 'ai3')).toBe(10);
  });

  it("side: 'ai3' reads ai3's life total and ai3's battlefield", () => {
    const s = fourSeatState({ ai3Life: 17, ai3Battlefield: [bear('b1', 'ai3'), elf('e1', 'ai3')], aiBattlefield: [bear('b2', 'ai')] });
    expect(evaluateCount(parseCountPhrase('your life total'), s, 'ai3')).toBe(17);
    expect(evaluateCount(parseCountPhrase('your life total'), s, 'ai2')).toBe(40);
    expect(evaluateCount(parseCountPhrase('creatures you control'), s, 'ai3')).toBe(2);
    expect(evaluateCount(parseCountPhrase('creatures you control'), s, 'ai')).toBe(1);
  });

  it('"their" addresses any seat', () => {
    const THEIRS = parseCountPhrase('card in their graveyard');
    expect(evaluateCount(THEIRS, fourSeatState(graveyards()), 'player', { subjectSide: 'ai3' })).toBe(3);
    expect(evaluateCount(THEIRS, fourSeatState(graveyards()), 'player')).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// replacements
// ---------------------------------------------------------------------------

describe('1B — replacements carry the seat that controls them', () => {
  it("collectReplacements returns Doubling Season on ai3 with side: 'ai3'", () => {
    const s = fourSeatState({ ai3Battlefield: [doublingSeason('ds', 'ai3')] });
    const found = collectReplacements(s);
    expect(found.map(r => `${r.side}:${r.event}:${r.mode}`).sort()).toEqual(['ai3:counter:multiply', 'ai3:token:multiply']);
  });

  it("ai3's Doubling Season doubles counters on ai3's permanent and nobody else's", () => {
    const s = fourSeatState({
      ai3Battlefield: [doublingSeason('ds', 'ai3'), bear('a3_bear', 'ai3')],
      ai2Battlefield: [bear('a2_bear', 'ai2')]
    });
    const counter = (cardId) => ({ type: 'ADD_COUNTER', cardId, counterType: '+1/+1', amount: 1 });
    expect(replaceMutation(s, counter('a3_bear'), 'ai3').mutation.amount).toBe(2);
    expect(replaceMutation(s, counter('a2_bear'), 'ai2').mutation.amount).toBe(1);
  });

  it('the CHANGE_LIFE damage seam normalises any seat id: Gisela on ai2 doubles damage to ai3 and halves damage to ai2', () => {
    const s = fourSeatState({ ai2Battlefield: [card('gis', 'Gisela, Blade of Goldnight', 'Legendary Creature — Angel', { owner: 'ai2', rulesText: GISELA, power: '5', toughness: '5' })] });
    const bolt = (target) => ({ type: 'CHANGE_LIFE', target, amount: -3, isDamage: true, sourceSide: 'ai' });
    expect(replaceMutation(s, bolt('ai3'), 'ai').mutation.amount).toBe(-6);
    // The two-seat spelling read 'ai2' as the human — an opponent of ai2 —
    // and doubled this; ai2 is the controller, so half is prevented instead.
    expect(replaceMutation(s, bolt('ai2'), 'ai').mutation.amount).toBe(-1);
    expect(replaceMutation(s, bolt('player'), 'ai').mutation.amount).toBe(-6);
  });

  it('at two seats the seam reads the capitalised tokens as before', () => {
    const s = twoSeatState({ aiBattlefield: [card('gis', 'Gisela, Blade of Goldnight', 'Legendary Creature — Angel', { owner: 'ai', rulesText: GISELA, power: '5', toughness: '5' })] });
    expect(replaceMutation(s, { type: 'CHANGE_LIFE', target: 'Player', amount: -3, isDamage: true, sourceSide: 'ai' }, 'ai').mutation.amount).toBe(-6);
    expect(replaceMutation(s, { type: 'CHANGE_LIFE', target: 'AI', amount: -3, isDamage: true, sourceSide: 'player' }, 'player').mutation.amount).toBe(-1);
  });
});

// ---------------------------------------------------------------------------
// attack taxes
// ---------------------------------------------------------------------------

describe('1B — attackTaxFor reads the named defender only', () => {
  it("ai2's Propaganda taxes attacks on ai2; ai3's two tax attacks on ai3; ai charges nothing", () => {
    const s = fourSeatState({
      ai2Battlefield: [propaganda('p2', 'ai2')],
      ai3Battlefield: [propaganda('p3a', 'ai3'), propaganda('p3b', 'ai3')]
    });
    expect(attackTaxFor(s, 'ai2')).toBe(2);
    expect(attackTaxFor(s, 'ai3')).toBe(4);
    expect(attackTaxFor(s, 'ai')).toBe(0);
    expect(attackTaxFor(s, 'player')).toBe(0);
    expect(attackTaxSources(s, 'ai3').map(c => c.instanceId)).toEqual(['p3a', 'p3b']);
  });
});

// ---------------------------------------------------------------------------
// events.js — the key rows
// ---------------------------------------------------------------------------

describe("1B — events.js reads the event controller's own seat", () => {
  it("an ai3 upkeep removes ai3's vanishing counter and draws for ai3's Shrine", () => {
    const riftwatcher = card('a3_rift', 'Aven Riftwatcher', 'Creature — Bird Rebel Soldier',
      { owner: 'ai3', rulesText: RIFTWATCHER, power: '2', toughness: '3', counters: { time: 3 } });
    // The shared count template now executes Honden's Shrine-sized draw.
    const honden = card('a3_hd', 'Honden of Seeing Winds', 'Legendary Enchantment — Shrine', { owner: 'ai3', rulesText: HONDEN });
    const s = fourSeatState({ ai3Battlefield: [riftwatcher, honden], ai3Library: [card('drawn', 'Island', 'Basic Land — Island')], activePlayer: 'ai3', priorityPlayer: 'ai3' });
    const res = emitEvent(s, { type: 'upkeep', controller: 'ai3' });
    const after = res.state;
    expect(after.ai3Battlefield.find(c => c.instanceId === 'a3_rift').counters).toEqual({ time: 2 });
    expect(after.logHistory).toContain('[Vanishing] Removed a time counter from "Aven Riftwatcher" (2 left).');
    expect(res.fired).toContain('Honden of Seeing Winds');
    expect(after.ai3Hand.map(c => c.instanceId)).toContain('drawn');
    // Nobody else's board was read as ai3's.
    expect(after.aiBattlefield).toEqual([]);
    expect(after.playerBattlefield).toEqual([]);
  });

  it('pushSpellToStack seeds spellsCastThisTurn for every seat, and counts the caster', () => {
    const spell = { instanceId: 'stack_1', controller: 'ai3', card: spellCard('a3_wf', 'Windfall', WINDFALL) };
    const s = fourSeatState({ activePlayer: 'ai3', priorityPlayer: 'ai3' });
    delete s.spellsCastThisTurn;
    const after = pushSpellToStack(s, spell).state;
    // EDHREC cluster 136 — a sorcery also counts toward the caster's
    // instants and sorceries (Urabrask); the key appears once counted.
    expect(after.spellsCastThisTurn).toEqual({
      player: { all: 0, noncreature: 0 }, ai: { all: 0, noncreature: 0 },
      ai2: { all: 0, noncreature: 0 }, ai3: { all: 1, noncreature: 1, instantSorcery: 1, colors: ['blue'], cards: [expect.objectContaining({ name: 'Windfall' })] }
    });
  });

  it('TWO-SEAT REGRESSION — the seed keeps its `{ player, ai }` shape', () => {
    const spell = { instanceId: 'stack_1', controller: 'ai', card: spellCard('a_wf', 'Windfall', WINDFALL) };
    const s = twoSeatState({ activePlayer: 'ai', priorityPlayer: 'ai' });
    const after = pushSpellToStack(s, spell).state;
    expect(after.spellsCastThisTurn).toEqual({ player: { all: 0, noncreature: 0 }, ai: { all: 1, noncreature: 1, instantSorcery: 1, colors: ['blue'], cards: [expect.objectContaining({ name: 'Windfall' })] } });
    expect(Object.keys(after.spellsCastThisTurn)).toEqual(['player', 'ai']);
  });
});

// ---------------------------------------------------------------------------
// abilities.js — the key rows
// ---------------------------------------------------------------------------

describe('1B — abilities.js emits for every seat and writes lowercase seat ids', () => {
  const muts = (rulesText, ctx) =>
    compiledSpellEffects(spellCard('spell', 'Spell', rulesText)).flatMap(a => toMutations(a, ctx));

  it('Windfall on four seats: every seat pitches, then every seat draws the largest hand', () => {
    const s = fourSeatState({
      playerHand: [bear('h1', 'player'), bear('h2', 'player')],
      aiHand: [bear('h3', 'ai')],
      ai2Hand: [],
      ai3Hand: [bear('h4', 'ai3'), bear('h5', 'ai3'), bear('h6', 'ai3')]
    });
    expect(muts(WINDFALL, { controller: 'ai2', state: s })).toEqual([
      { type: 'DISCARD', controller: 'player', amount: 2 },
      { type: 'DISCARD', controller: 'ai', amount: 1 },
      { type: 'DISCARD', controller: 'ai3', amount: 3 },
      { type: 'DRAW_CARDS', controller: 'player', amount: 3 },
      { type: 'DRAW_CARDS', controller: 'ai', amount: 3 },
      { type: 'DRAW_CARDS', controller: 'ai2', amount: 3 },
      { type: 'DRAW_CARDS', controller: 'ai3', amount: 3 }
    ]);
  });

  it('Windfall deals a departed seat nothing', () => {
    const s = fourSeatState({ playerHand: [bear('h1', 'player')], ai3Hand: [bear('h2', 'ai3')] }, { eliminated: ['ai3'] });
    const out = muts(WINDFALL, { controller: 'player', state: s });
    expect(out.filter(m => m.controller === 'ai3')).toEqual([]);
    expect(out).toContainEqual({ type: 'DRAW_CARDS', controller: 'ai2', amount: 1 });
  });

  it('TWO-SEAT REGRESSION — Windfall at two seats is the same four mutations in the same order', () => {
    const s = twoSeatState({ playerHand: [bear('h1', 'player'), bear('h2', 'player')], aiHand: [bear('h3', 'ai'), bear('h4', 'ai'), bear('h5', 'ai'), bear('h6', 'ai'), bear('h7', 'ai')] });
    expect(muts(WINDFALL, { controller: 'player', state: s })).toEqual([
      { type: 'DISCARD', controller: 'player', amount: 2 },
      { type: 'DISCARD', controller: 'ai', amount: 5 },
      { type: 'DRAW_CARDS', controller: 'player', amount: 5 },
      { type: 'DRAW_CARDS', controller: 'ai', amount: 5 }
    ]);
  });

  it("Swords to Plowshares names the victim's controller as a lowercase seat id — a third seat's creature is that seat's gain", () => {
    const s = fourSeatState({ ai2Battlefield: [bear('a2_bear', 'ai2')] });
    expect(muts(SWORDS, { controller: 'player', state: s, targetId: 'a2_bear' })).toEqual([
      { type: 'MOVE_CARD', cardId: 'a2_bear', to: 'exile' },
      { type: 'CHANGE_LIFE', target: 'ai2', amount: 2 }
    ]);
  });

  it('TWO-SEAT REGRESSION — the lowercase target is charged exactly as the capitalised one was', () => {
    const s = twoSeatState({ aiBattlefield: [bear('a_bear', 'ai')], aiLife: 31 });
    const out = muts(SWORDS, { controller: 'player', state: s, targetId: 'a_bear' });
    expect(out).toEqual([
      { type: 'MOVE_CARD', cardId: 'a_bear', to: 'exile' },
      { type: 'CHANGE_LIFE', target: 'ai', amount: 2 }
    ]);
    const applied = applyMutations(s, out, 'player', {});
    const legacy = applyMutations(s, [out[0], { ...out[1], target: 'AI' }], 'player', {});
    expect(applied.aiLife).toBe(33);
    expect(applied.aiLife).toBe(legacy.aiLife);
    expect(applied.playerLife).toBe(legacy.playerLife);
    expect(applied.aiExile.map(c => c.instanceId)).toEqual(['a_bear']);
  });
});
