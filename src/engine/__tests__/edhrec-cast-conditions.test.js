// EDHREC top-1000 — the "whenever you cast" conditions and the equipped
// creature's combat-damage trigger. Aetherflux Reservoir's "for each spell
// you've cast this turn" reads the per-turn tally the cast funnel keeps; Sram's
// "an Aura, Equipment, or Vehicle spell" is a subtype list whose commas are
// not the clause boundary and whose members are not card types; Boromir's "if
// no mana was spent to cast it" is an intervening if read off the cast event
// (both cast paths stamp `manaSpent`), and "counter that spell" points at the
// event's stack id; Valley Floodcaller's "Birds, Frogs, Otters, and Rats you
// control get +1/+1 … Untap them" is a subtype-list pump with an untap rider;
// Ledger Shredder's "their second spell each turn" is the cast ordinal the
// event stamps, and connive is a rung of its own; Mask of Memory's "whenever
// equipped creature deals combat damage to a player" is the host the bus
// refused outright before, and its "draw two … If you do, discard" is the
// loot shape with a larger draw.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, optionalLootShape, soleConnive, decisionServedTrigger, stackedEffectRequired } from '../abilities';
import { triggerEventsOf, triggerMatches, interveningConditionHolds } from '../abilityTriggers';
import { emitEvent, pushSpellToStack } from '../events';
import { attachEquipment } from '../equipment';
import { manaSpentFor } from '../manaPool';
import { resumeRequest } from '../requests';
import { resolveScriptedItem } from '../resolution';
import '../abilityTriggers';
import { twoSeatState, fourSeatState, human, perm, bear, top, spellItem, giantGrowth, islandLand } from './deckd.fixture';

const AETHERFLUX_TEXT = "Whenever you cast a spell, you gain 1 life for each spell you've cast this turn.\nPay 50 life: This artifact deals 50 damage to any target.";
const SRAM_TEXT = 'Whenever you cast an Aura, Equipment, or Vehicle spell, draw a card.';
const FLOODCALLER_TEXT = 'Flash\nYou may cast noncreature spells as though they had flash.\nWhenever you cast a noncreature spell, Birds, Frogs, Otters, and Rats you control get +1/+1 until end of turn. Untap them.';
const SHREDDER_TEXT = 'Flying\nWhenever a player casts their second spell each turn, this creature connives. (Draw a card, then discard a card. If you discarded a nonland card, put a +1/+1 counter on this creature.)';
const BOROMIR_TEXT = 'Vigilance\nWhenever an opponent casts a spell, if no mana was spent to cast it, counter that spell.\nSacrifice Boromir: Creatures you control gain indestructible until end of turn. The Ring tempts you.';
const MASK_TEXT = 'Whenever equipped creature deals combat damage to a player, you may draw two cards. If you do, discard a card.\nEquip {1} ({1}: Attach to target creature you control. Equip only as a sorcery.)';
const GREAVES_TEXT = 'Equipped creature has haste and shroud. (It can\'t be the target of spells or abilities.)\nEquip {0}';

const aetherflux = (owner) => perm(owner, 'aetherflux', 'Aetherflux Reservoir', 'Artifact', { rulesText: AETHERFLUX_TEXT, manaCost: '{4}', cmc: 4 });
const sram = (owner) => perm(owner, 'sram', 'Sram, Senior Edificer', 'Legendary Creature — Dwarf Advisor', { rulesText: SRAM_TEXT, manaCost: '{1}{W}', cmc: 2, power: '2', toughness: '2' });
const floodcaller = (owner) => perm(owner, 'floodcaller', 'Valley Floodcaller', 'Creature — Otter Wizard', { rulesText: FLOODCALLER_TEXT, manaCost: '{2}{U}', cmc: 3, power: '2', toughness: '2', keywords: ['Flash'] });
const shredder = (owner) => perm(owner, 'shredder', 'Ledger Shredder', 'Creature — Bird Advisor', { rulesText: SHREDDER_TEXT, manaCost: '{1}{U}', cmc: 2, power: '1', toughness: '3', keywords: ['Flying'] });
const boromir = (owner) => perm(owner, 'boromir', 'Boromir, Warden of the Tower', 'Legendary Creature — Human Soldier', { rulesText: BOROMIR_TEXT, manaCost: '{2}{W}', cmc: 3, power: '3', toughness: '3', keywords: ['Vigilance'] });
const mask = (owner) => perm(owner, 'mask', 'Mask of Memory', 'Artifact — Equipment', { rulesText: MASK_TEXT, manaCost: '{2}', cmc: 2 });
const greaves = (owner) => perm(owner, 'greaves', 'Lightning Greaves', 'Artifact — Equipment', { rulesText: GREAVES_TEXT, manaCost: '{2}', cmc: 2 });
const bears = (owner, id) => perm(owner, id, 'Grizzly Bears', 'Creature — Bear', { manaCost: '{1}{G}', cmc: 2, power: '2', toughness: '2' });
const otter = (owner, id = 'otter', over = {}) => perm(owner, id, 'River Otter', 'Creature — Otter', { power: '1', toughness: '1', ...over });
const rat = (owner, id = 'rat', over = {}) => perm(owner, id, 'Sewer Rat', 'Creature — Rat', { power: '1', toughness: '1', ...over });
const trig = (card) => compileAbilities(card).find(a => a.kind === 'triggered');
const libraryOf = (owner, n) => Array.from({ length: n }, (_, i) => bear(owner, `lib${i}`));
const cast = (s, card, controller, over = {}) => pushSpellToStack(s, spellItem(card, controller, over), {});
const stackNames = (s) => (s.stack || []).map(i => i.card.name);
const onStack = (s, name) => (s.stack || []).some(i => i.card.name === name);
const resolveTop = (s) => { const r = resolveScriptedItem(s, top(s), {}); expect(r.handled).toBe(true); return r; };

describe('the compiler and the matcher', () => {
  it('Aetherflux Reservoir: "for each spell you\'ve cast this turn" reads the tally, and refuses without one', () => {
    const t = trig(aetherflux('player'));
    expect(t).toMatchObject({ confidence: 'parsed', trigger: 'Whenever you cast a spell', effects: [{ kind: 'life', who: 'you', sign: 1, per: 1, xFrom: { kind: 'spellsCastThisTurn' } }] });
    const tallied = twoSeatState({ spellsCastThisTurn: { player: { all: 3, noncreature: 1 }, ai: { all: 1, noncreature: 0 } } });
    expect(toMutations(t, { controller: 'player', sourceCard: aetherflux('player'), state: tallied })).toEqual([{ type: 'CHANGE_LIFE', target: 'player', amount: 3 }]);
    expect(toMutations(t, { controller: 'ai', sourceCard: aetherflux('ai'), state: tallied })).toEqual([{ type: 'CHANGE_LIFE', target: 'ai', amount: 1 }]);
    expect(toMutations(t, { controller: 'player', sourceCard: aetherflux('player'), state: twoSeatState() })).toEqual([]);
  });
  it('Sram: the subtype list is one trigger clause, and only a spell of one of those subtypes matches', () => {
    const t = trig(sram('player'));
    expect(t).toMatchObject({ confidence: 'parsed', trigger: 'Whenever you cast an Aura, Equipment, or Vehicle spell', castSubtypes: ['Aura', 'Equipment', 'Vehicle'], effects: [{ kind: 'draw', amount: 1 }] });
    expect(triggerEventsOf(t.trigger)).toEqual(['cast']);
    const card = sram('player');
    expect(triggerMatches(t, card, 'cast', { controller: 'player', subjectController: 'player', subject: greaves('player') })).toBe(true);
    expect(triggerMatches(t, card, 'cast', { controller: 'player', subjectController: 'player', subject: perm('player', 'aura', 'Rancor', 'Enchantment — Aura') })).toBe(true);
    expect(triggerMatches(t, card, 'cast', { controller: 'player', subjectController: 'player', subject: bear('player', 'x') })).toBe(false);
    expect(triggerMatches(t, card, 'cast', { controller: 'player', subjectController: 'ai', subject: greaves('ai') })).toBe(false);
  });
  it('Boromir: the intervening if reads the cast event\'s manaSpent, and unknown refuses', () => {
    const t = trig(boromir('ai'));
    expect(t).toMatchObject({ confidence: 'parsed', trigger: 'Whenever an opponent casts a spell', interveningIf: { kind: 'noManaSpent' }, effects: [{ kind: 'counterSubjectSpell' }] });
    expect(interveningConditionHolds(t, { manaSpent: false })).toBe(true);
    expect(interveningConditionHolds(t, { manaSpent: true })).toBe(false);
    expect(interveningConditionHolds(t, {})).toBe(false);
    expect(interveningConditionHolds(t, { payload: { manaSpent: false } })).toBe(true);
    const card = boromir('ai');
    expect(triggerMatches(t, card, 'cast', { controller: 'ai', subjectController: 'player', subject: giantGrowth('player'), manaSpent: false })).toBe(true);
    expect(triggerMatches(t, card, 'cast', { controller: 'ai', subjectController: 'player', subject: giantGrowth('player'), manaSpent: true })).toBe(false);
    expect(triggerMatches(t, card, 'cast', { controller: 'ai', subjectController: 'ai', subject: giantGrowth('ai'), manaSpent: false })).toBe(false);
    expect(stackedEffectRequired(t)).toBe(true);
    expect(decisionServedTrigger(t)).toBe(true);
    expect(toMutations(t, { controller: 'ai', sourceCard: card, state: twoSeatState(), stackInstanceId: 'stack_x' }))
      .toEqual([{ type: 'COUNTER_STACK_ITEM', stackItemId: 'stack_x', filter: { any: true }, filterText: 'spell' }]);
    expect(toMutations(t, { controller: 'ai', sourceCard: card, state: twoSeatState() })).toEqual([]);
  });
  it('manaSpentFor: taps and pool spend are mana; a free cast, a convoke-only tap and a Phyrexian life payment are not; no payment is unknown', () => {
    expect(manaSpentFor(null, true)).toBe(false);
    expect(manaSpentFor(null, false)).toBeNull();
    expect(manaSpentFor({ tapPlan: [{ instanceId: 'l1', name: 'Island' }], poolSpend: null })).toBe(true);
    expect(manaSpentFor({ tapPlan: [], poolSpend: { W: 0, U: 1, B: 0, R: 0, G: 0, C: 0 } })).toBe(true);
    expect(manaSpentFor({ tapPlan: [{ instanceId: 'c1', name: 'Bear', convoke: true }], poolSpend: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 } })).toBe(false);
    expect(manaSpentFor({ tapPlan: [], poolSpend: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 }, lifePaid: 2 })).toBe(false);
    expect(manaSpentFor({ tapPlan: [], poolSpend: null, lotSpend: { lot1: { W: 0, U: 0, B: 0, R: 1, G: 0, C: 0 } } })).toBe(true);
  });
  it('Valley Floodcaller: the subtype-list pump and its untap rider address the same creatures', () => {
    const t = trig(floodcaller('player'));
    expect(t).toMatchObject({ confidence: 'parsed', trigger: 'Whenever you cast a noncreature spell',
      effects: [{ kind: 'massPump', subtypes: ['Birds', 'Frogs', 'Otters', 'Rats'], power: 1, toughness: 1 }, { kind: 'untapThem' }] });
    const s = twoSeatState({ playerBattlefield: [floodcaller('player'), otter('player', 'otter', { tapped: true }), rat('player'), bear('player', 'bear', { tapped: true })] });
    expect(toMutations(t, { controller: 'player', sourceCard: floodcaller('player'), state: s })).toEqual([
      { type: 'GRANT_TEMP', cardIds: ['player_floodcaller', 'player_otter', 'player_rat'], tempPower: 1, tempToughness: 1 },
      { type: 'TAP_UNTAP_CARD', cardId: 'player_floodcaller', tapped: false },
      { type: 'TAP_UNTAP_CARD', cardId: 'player_otter', tapped: false },
      { type: 'TAP_UNTAP_CARD', cardId: 'player_rat', tapped: false }
    ]);
    expect(toMutations(t, { controller: 'player', sourceCard: floodcaller('player'), state: twoSeatState({ playerBattlefield: [bear('player')] }) })).toEqual([]);
  });
  it('Ledger Shredder: the cast ordinal off the event (or the live tally), any player\'s, and connive is a rung', () => {
    const t = trig(shredder('player'));
    expect(t).toMatchObject({ confidence: 'parsed', trigger: 'Whenever a player casts their second spell each turn', castOrdinal: 2, effects: [{ kind: 'connive' }] });
    const card = shredder('player');
    expect(triggerMatches(t, card, 'cast', { controller: 'player', subjectController: 'ai', subject: bear('ai', 'x'), castOrdinal: 1 })).toBe(false);
    expect(triggerMatches(t, card, 'cast', { controller: 'player', subjectController: 'ai', subject: bear('ai', 'x'), castOrdinal: 2 })).toBe(true);
    expect(triggerMatches(t, card, 'cast', { controller: 'player', subjectController: 'player', subject: bear('player', 'x'), castOrdinal: 2 })).toBe(true);
    expect(triggerMatches(t, card, 'cast', { controller: 'player', subjectController: 'ai', subject: bear('ai', 'x'), castOrdinal: 3 })).toBe(false);
    const tallied = twoSeatState({ spellsCastThisTurn: { player: { all: 1, noncreature: 0 }, ai: { all: 2, noncreature: 0 } } });
    expect(triggerMatches(t, card, 'cast', { controller: 'player', subjectController: 'ai', subject: bear('ai', 'x'), state: tallied })).toBe(true);
    expect(triggerMatches(t, card, 'cast', { controller: 'player', subjectController: 'player', subject: bear('player', 'x'), state: tallied })).toBe(false);
    expect(soleConnive(t)).toMatchObject({ kind: 'connive' });
    expect(stackedEffectRequired(t)).toBe(true);
    expect(decisionServedTrigger(t)).toBe(true);
  });
  it('Mask of Memory: the loot shape with a draw of two, watched from the host', () => {
    const t = trig(mask('player'));
    expect(t).toMatchObject({ confidence: 'parsed', trigger: 'Whenever equipped creature deals combat damage to a player' });
    expect(optionalLootShape(t)).toEqual({ audience: 'own', draw: 2, loot: true });
    expect(decisionServedTrigger(t)).toBe(true);
    const host = bear('player', 'host');
    const worn = attachEquipment(mask('player'), host);
    const unworn = mask('player');
    const watch = (equipment, subject) => emitEvent(twoSeatState({ playerBattlefield: [equipment, host, bear('player', 'other')] }),
      { type: 'combatDamageToPlayer', controller: 'player', subject, payload: { damage: 2, defender: 'ai' } }, {}).stacked;
    expect(watch(worn, host)).toEqual(['Mask of Memory']);
    expect(watch(worn, bear('player', 'other'))).toEqual([]);
    expect(watch(unworn, host)).toEqual([]);
  });
});

describe('through the cast funnel at two seats', () => {
  it('Aetherflux Reservoir: the first spell gains 1, the second 2, and an opponent\'s cast nothing', () => {
    let s = twoSeatState({ playerBattlefield: [aetherflux('player')] });
    s = cast(s, giantGrowth('player'), 'player').state;
    expect(s.playerLife).toBe(41);
    s = cast(s, bears('player', 'second'), 'player').state;
    expect(s.playerLife).toBe(43);
    expect(s.logHistory.join('\n')).toMatch(/Aetherflux Reservoir/);
    s = cast(s, giantGrowth('ai'), 'ai').state;
    expect(s.playerLife).toBe(43);
    expect(s.aiLife).toBe(40);
  });
  it('Sram: an Equipment spell draws, a creature spell and an opponent\'s Equipment do not', () => {
    let s = twoSeatState({ playerBattlefield: [sram('player')], playerLibrary: libraryOf('player', 3), aiLibrary: libraryOf('ai', 3) });
    s = cast(s, greaves('player'), 'player').state;
    expect(s.playerHand).toHaveLength(1);
    expect(stackNames(s)).toEqual(['Lightning Greaves']);
    s = cast(s, bear('player', 'x'), 'player').state;
    expect(s.playerHand).toHaveLength(1);
    s = cast(s, greaves('ai'), 'ai').state;
    expect(s.playerHand).toHaveLength(1);
    expect(s.aiHand).toHaveLength(0);
  });
  it('Boromir: an opponent\'s spell cast with no mana spent is countered from the stack; one paid for is not; one that never said is left alone', () => {
    const base = twoSeatState({ aiBattlefield: [boromir('ai')] });
    let s = cast(base, giantGrowth('player'), 'player', { manaSpent: false }).state;
    expect(stackNames(s)).toEqual(['Giant Growth', 'Boromir, Warden of the Tower Cast Trigger']);
    expect(top(s).controller).toBe('ai');
    s = resolveTop(s).state;
    expect(onStack(s, 'Giant Growth')).toBe(false);
    expect(s.playerGraveyard.map(c => c.name)).toEqual(['Giant Growth']);
    expect(s.logHistory.join('\n')).toMatch(/counter/i);
    const paid = cast(base, giantGrowth('player'), 'player', { manaSpent: true }).state;
    expect(stackNames(paid)).toEqual(['Giant Growth']);
    const silent = cast(base, giantGrowth('player'), 'player').state;
    expect(stackNames(silent)).toEqual(['Giant Growth']);
    const own = cast(base, giantGrowth('ai'), 'ai', { manaSpent: false }).state;
    expect(stackNames(own)).toEqual(['Giant Growth']);
  });
  it('Valley Floodcaller: a noncreature spell pumps and untaps the Otters and Rats, a creature spell does nothing', () => {
    const board = () => [floodcaller('player'), otter('player', 'otter', { tapped: true }), rat('player', 'rat', { tapped: true }), bear('player', 'bear', { tapped: true })];
    let s = cast(twoSeatState({ playerBattlefield: board() }), giantGrowth('player'), 'player').state;
    const byId = (id) => s.playerBattlefield.find(c => c.instanceId === id);
    expect(byId('player_otter')).toMatchObject({ tapped: false, tempPower: 1, tempToughness: 1 });
    expect(byId('player_rat')).toMatchObject({ tapped: false, tempPower: 1, tempToughness: 1 });
    expect(byId('player_floodcaller')).toMatchObject({ tempPower: 1, tempToughness: 1 });
    expect(byId('player_bear').tapped).toBe(true);
    expect(byId('player_bear').tempPower).toBeUndefined();
    s = cast(twoSeatState({ playerBattlefield: board() }), bear('player', 'cast'), 'player').state;
    expect(s.playerBattlefield.find(c => c.instanceId === 'player_otter')).toMatchObject({ tapped: true });
    expect(s.playerBattlefield.find(c => c.instanceId === 'player_otter').tempPower).toBeUndefined();
  });
  it('Ledger Shredder (an AI seat): the opponent\'s second spell of the turn connives — a nonland discard grows it, a land discard does not', () => {
    const grow = twoSeatState({ aiBattlefield: [shredder('ai')], aiHand: [giantGrowth('ai')], aiLibrary: libraryOf('ai', 2) });
    let s = cast(grow, giantGrowth('player'), 'player').state;
    expect(stackNames(s)).toEqual(['Giant Growth']);
    s = cast(s, bears('player', 'second'), 'player').state;
    expect(stackNames(s)).toEqual(['Giant Growth', 'Grizzly Bears', 'Ledger Shredder Cast Trigger']);
    s = resolveTop(s).state;
    expect(s.aiHand).toHaveLength(1);
    expect(s.aiGraveyard).toHaveLength(1);
    expect(s.aiBattlefield[0].counters).toEqual({ '+1/+1': 1 });
    expect(s.logHistory.join('\n')).toMatch(/connives/);
    expect(stackNames(s)).toEqual(['Giant Growth', 'Grizzly Bears']);
    // A third spell is not the second.
    s = cast(s, giantGrowth('player'), 'player').state;
    expect(stackNames(s)).toEqual(['Giant Growth', 'Grizzly Bears', 'Giant Growth']);
    // Lands only: the shed card is a land, no counter.
    const flat = twoSeatState({ aiBattlefield: [shredder('ai')], aiHand: [islandLand('ai', 'i1'), islandLand('ai', 'i2')], aiLibrary: [islandLand('ai', 'i3')] });
    let f = cast(cast(flat, giantGrowth('player'), 'player').state, bears('player', 'second'), 'player').state;
    f = resolveTop(f).state;
    expect(f.aiGraveyard.map(c => c.name)).toEqual(['Island']);
    expect(f.aiBattlefield[0].counters).toEqual({});
  });
  it('Ledger Shredder (the human): the discard is asked, and the answer decides the counter', () => {
    const s0 = twoSeatState({ playerBattlefield: [shredder('player')], playerHand: [islandLand('player', 'i1')], playerLibrary: [giantGrowth('player')] });
    let s = cast(cast(s0, giantGrowth('ai'), 'ai').state, bears('ai', 'second'), 'ai').state;
    expect(stackNames(s)).toEqual(['Giant Growth', 'Grizzly Bears', 'Ledger Shredder Cast Trigger']);
    s = resolveTop(s).state;
    expect(s.playerHand).toHaveLength(2);
    expect(s.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1, resumeKey: 'conniveDiscard', sourceName: 'Ledger Shredder' });
    const request = JSON.parse(JSON.stringify(s.pendingDiscardRequest));
    const kept = resumeRequest(s, request, ['player_growth'], {}).state;
    expect(kept.pendingDiscardRequest).toBeFalsy();
    expect(kept.playerGraveyard.map(c => c.name)).toEqual(['Giant Growth']);
    expect(kept.playerBattlefield[0].counters).toEqual({ '+1/+1': 1 });
    const flat = resumeRequest(s, request, ['player_i1'], {}).state;
    expect(flat.playerGraveyard.map(c => c.name)).toEqual(['Island']);
    expect(flat.playerBattlefield[0].counters).toEqual({});
  });
  it('Mask of Memory: the host\'s combat damage asks the human, draws two and discards one; the AI takes it', () => {
    const host = bear('player', 'host');
    let s = human(twoSeatState({ playerBattlefield: [attachEquipment(mask('player'), host), host], playerLibrary: libraryOf('player', 4), playerHand: [] }), 'player');
    s = emitEvent(s, { type: 'combatDamageToPlayer', controller: 'player', subject: host, payload: { damage: 2, defender: 'ai' } }, {}).state;
    expect(stackNames(s)).toEqual(['Mask of Memory Combat Trigger']);
    const asked = resolveScriptedItem(s, top(s), {});
    expect(asked.handled).toBe(true);
    const request = asked.requests[0];
    expect(request).toMatchObject({ type: 'chooseOne', who: 'player', labels: ['Draw 2 cards, then discard a card', 'Do not draw'] });
    let drawn = resumeRequest(s, request, 0, {}).state;
    expect(drawn.playerHand).toHaveLength(2);
    expect(drawn.pendingDiscardRequest).toMatchObject({ side: 'player', count: 1, resumeKey: 'optionalLootDiscard' });
    drawn = resumeRequest(drawn, JSON.parse(JSON.stringify(drawn.pendingDiscardRequest)), [drawn.playerHand[0].instanceId], {}).state;
    expect(drawn.playerHand).toHaveLength(1);
    expect(drawn.playerGraveyard).toHaveLength(1);
    expect(stackNames(drawn)).toEqual([]);
    const declined = resumeRequest(s, request, 1, {}).state;
    expect(declined.playerHand).toHaveLength(0);
    expect(stackNames(declined)).toEqual([]);
    // The AI seat takes the draw and sheds inline.
    const aiHost = bear('ai', 'host');
    let a = twoSeatState({ aiBattlefield: [attachEquipment(mask('ai'), aiHost), aiHost], aiLibrary: libraryOf('ai', 4), aiHand: [] });
    a = emitEvent(a, { type: 'combatDamageToPlayer', controller: 'ai', subject: aiHost, payload: { damage: 2, defender: 'player' } }, {}).state;
    a = resolveTop(a).state;
    expect(a.aiHand).toHaveLength(1);
    expect(a.aiGraveyard).toHaveLength(1);
  });
});

describe('at four seats', () => {
  it('Boromir hears every opponent\'s free cast and never his controller\'s', () => {
    const base = fourSeatState({ ai2Battlefield: [boromir('ai2')] });
    let s = cast(base, giantGrowth('ai3'), 'ai3', { manaSpent: false }).state;
    expect(stackNames(s)).toEqual(['Giant Growth', 'Boromir, Warden of the Tower Cast Trigger']);
    s = resolveTop(s).state;
    expect(s.ai3Graveyard.map(c => c.name)).toEqual(['Giant Growth']);
    expect(stackNames(s)).toEqual([]);
    expect(stackNames(cast(base, giantGrowth('player'), 'player', { manaSpent: true }).state)).toEqual(['Giant Growth']);
    expect(stackNames(cast(base, giantGrowth('ai2'), 'ai2', { manaSpent: false }).state)).toEqual(['Giant Growth']);
  });
  it('Ledger Shredder counts each seat\'s own spells, and Aetherflux only its controller\'s', () => {
    let s = fourSeatState({ ai2Battlefield: [shredder('ai2'), aetherflux('ai2')], ai2Hand: [giantGrowth('ai2')], ai2Library: libraryOf('ai2', 2) });
    s = cast(s, giantGrowth('ai3'), 'ai3').state;
    s = cast(s, giantGrowth('player'), 'player').state;
    expect(stackNames(s)).toEqual(['Giant Growth', 'Giant Growth']);
    expect(s.ai2Life).toBe(40);
    s = cast(s, bears('player', 'second'), 'player').state;
    expect(stackNames(s)).toEqual(['Giant Growth', 'Giant Growth', 'Grizzly Bears', 'Ledger Shredder Cast Trigger']);
    s = resolveTop(s).state;
    expect(s.ai2Battlefield[0].counters).toEqual({ '+1/+1': 1 });
    s = cast(s, giantGrowth('ai2'), 'ai2').state;
    expect(s.ai2Life).toBe(41);
    s = cast(s, bears('ai2', 'second'), 'ai2').state;
    expect(s.ai2Life).toBe(43);
    expect(stackNames(s).filter(n => n === 'Ledger Shredder Cast Trigger')).toHaveLength(1);
  });
});
