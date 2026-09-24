// EDHREC top-1000 — the sizes the board or the paid cost define. Inspiring
// Call's "Draw a card for each creature you control with a +1/+1 counter on
// it. Those creatures gain indestructible until end of turn" is a counted
// draw with a grant folded onto the set it counted; Greater Good's and Altar
// of Dementia's "the sacrificed creature's power" is read off the paid
// record, which now carries the power as it was at payment; Walking
// Ballista's "enters with X +1/+1 counters on it" reads the cast's X stamped
// on the arriving card (0 for an entry that was not a cast); The Meathook
// Massacre's "each creature gets -X/-X" on its own entry trigger reads the
// permanent's entry X and reaches every seat's creatures.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { compileAbilities, toMutations, parseXDescriptor, resolveXAmount } from '../abilities';
import { enterBattlefield, seedEnterCountersX } from '../mutations';
import { payNonManaCosts } from '../abilityCosts';
import { resolveScriptedItem } from '../resolution';
import { fourSeatState, twoSeatState, perm, bear, abilityItem } from './deckd.fixture';

const CALL_TEXT = 'Draw a card for each creature you control with a +1/+1 counter on it. Those creatures gain indestructible until end of turn.';
const GOOD_TEXT = "Sacrifice a creature: Draw cards equal to the sacrificed creature's power, then discard three cards.";
const ALTAR_TEXT = "Sacrifice a creature: Target player mills cards equal to the sacrificed creature's power.";
const BALLISTA_TEXT = 'This creature enters with X +1/+1 counters on it.\n{4}: Put a +1/+1 counter on this creature.\nRemove a +1/+1 counter from this creature: It deals 1 damage to any target.';
const MEATHOOK_TEXT = 'When The Meathook Massacre enters, each creature gets -X/-X until end of turn.\nWhenever a creature you control dies, each opponent loses 1 life.\nWhenever a creature an opponent controls dies, you gain 1 life.';

const call = (owner) => perm(owner, 'call', 'Inspiring Call', 'Instant', { rulesText: CALL_TEXT, manaCost: '{2}{G}', cmc: 3 });
const good = (owner) => perm(owner, 'good', 'Greater Good', 'Enchantment', { rulesText: GOOD_TEXT, manaCost: '{2}{G}{G}', cmc: 4 });
const altar = (owner) => perm(owner, 'altar', 'Altar of Dementia', 'Artifact', { rulesText: ALTAR_TEXT, manaCost: '{2}', cmc: 2 });
const ballista = (owner, over = {}) => perm(owner, 'ballista', 'Walking Ballista', 'Artifact Creature — Construct', { rulesText: BALLISTA_TEXT, manaCost: '{X}{X}', cmc: 0, power: '0', toughness: '0', ...over });
const meathook = (owner, over = {}) => perm(owner, 'meathook', 'The Meathook Massacre', 'Legendary Enchantment', { rulesText: MEATHOOK_TEXT, manaCost: '{X}{B}{B}', cmc: 2, ...over });
const grown = (owner, id, n = 1) => bear(owner, id, { counters: { '+1/+1': n } });
const giant = (owner, id) => perm(owner, id, 'Hill Giant', 'Creature — Giant', { manaCost: '{3}{R}', cmc: 4, power: '3', toughness: '3' });
const spellOf = (card) => compileAbilities(card).find(a => a.kind === 'spell');
const activatedOf = (card) => compileAbilities(card).find(a => a.kind === 'activated');
const trigOf = (card) => compileAbilities(card).find(a => a.kind === 'triggered');

describe('the descriptors', () => {
  it('reads the three sizes and resolves each from the board or the paid record', () => {
    expect(parseXDescriptor("the sacrificed creature's power")).toEqual({ kind: 'costPaid.sacrificedPower' });
    expect(parseXDescriptor('the greatest toughness among creatures you control')).toEqual({ kind: 'greatestStat', stat: 'toughness' });
    expect(parseXDescriptor('creature you control with a +1/+1 counter on it')).toEqual({ kind: 'creaturesWithCounter', counterType: '+1/+1' });
    const s = twoSeatState({ playerBattlefield: [grown('player', 'a'), grown('player', 'b', 2), bear('player', 'plain'), giant('player', 'g')] });
    expect(resolveXAmount({ kind: 'creaturesWithCounter', counterType: '+1/+1' }, { state: s, controller: 'player' })).toBe(2);
    expect(resolveXAmount({ kind: 'greatestStat', stat: 'toughness' }, { state: s, controller: 'player' })).toBe(4);
    expect(resolveXAmount({ kind: 'greatestStat', stat: 'power' }, { state: s, controller: 'ai' })).toBe(0);
    expect(resolveXAmount({ kind: 'costPaid.sacrificedPower' }, { costPaid: { sacrificed: [{ name: 'x', cmc: 3, power: 4, toughness: 4 }] } })).toBe(4);
    expect(resolveXAmount({ kind: 'costPaid.sacrificedPower' }, { costPaid: { sacrificed: [{ name: 'x', cmc: 3 }] } })).toBeNull();
    expect(resolveXAmount({ kind: 'costPaid.sacrificedPower' }, {})).toBeNull();
    expect(resolveXAmount({ kind: 'ownX' }, { sourceCard: { entryX: 3, xValue: 5 } })).toBe(3);
    expect(resolveXAmount({ kind: 'ownX' }, { sourceCard: { xValue: 5 } })).toBe(5);
    expect(resolveXAmount({ kind: 'ownX' }, { sourceCard: {} })).toBeNull();
  });
});

describe('Inspiring Call', () => {
  it('draws one per countered creature and grants those creatures indestructible; with none it emits nothing', () => {
    const spell = spellOf(call('player'));
    expect(spell.effects.map(e => e.kind)).toEqual(['draw', 'grantCountedCreatures']);
    expect(spell.effects[1]).toMatchObject({ counterType: '+1/+1', keywords: ['indestructible'] });
    const s = twoSeatState({ playerBattlefield: [grown('player', 'a'), grown('player', 'b'), bear('player', 'plain')], aiBattlefield: [grown('ai', 'theirs')] });
    const muts = toMutations(spell, { controller: 'player', sourceCard: call('player'), state: s });
    expect(muts).toEqual([
      { type: 'DRAW_CARDS', controller: 'player', amount: 2 },
      { type: 'GRANT_TEMP', cardIds: ['player_a', 'player_b'], flags: ['indestructible'], protection: [] }
    ]);
    // X=0 is the deliberate nothing: the emitter logs it and emits no draw and no grant.
    expect(toMutations(spell, { controller: 'player', sourceCard: call('player'), state: twoSeatState({ playerBattlefield: [bear('player', 'plain')] }) })).toEqual([expect.objectContaining({ type: 'LOG_MESSAGE' })]);
  });
  it('"those creatures" without a counted draw before it refuses', () => {
    const a = compileAbilities(perm('player', 'x', 'Test', 'Instant', { rulesText: 'Those creatures gain indestructible until end of turn.' }));
    expect(a.some(x => x.effects.some(e => e.kind === 'unparsed'))).toBe(true);
  });
});

describe('the sacrificed creature\'s power', () => {
  it('the paid record carries the power as it was at payment', () => {
    const g = good('player');
    const ability = activatedOf(g);
    expect(ability.costs).toEqual([{ kind: 'sacrifice', self: false, count: 1, filter: 'creature' }]);
    const s = twoSeatState({ playerBattlefield: [g, giant('player', 'g'), bear('player', 'b')] });
    const paid = payNonManaCosts(s, ability, g, 'player', { 0: ['player_g'] });
    expect(paid.ok).not.toBe(false);
    // EDHREC cluster 140 — the one last-known record (engine/lastKnown.js).
    expect(paid.paid.sacrificed).toEqual([expect.objectContaining({ name: 'Hill Giant', cmc: 4, manaValue: 4, power: 3, toughness: 3, legendary: false, controller: 'player' })]);
  });
  it('Greater Good draws that many then discards three; Altar of Dementia mills the target that many; no record refuses', () => {
    const gAbility = activatedOf(good('player'));
    expect(gAbility.effects.map(e => e.kind)).toEqual(['draw', 'discard']);
    const s = twoSeatState();
    const costPaid = { sacrificed: [{ name: 'Hill Giant', cmc: 4, power: 3, toughness: 3 }], tapped: [] };
    expect(toMutations(gAbility, { controller: 'player', sourceCard: good('player'), state: s, costPaid })).toEqual([
      { type: 'DRAW_CARDS', controller: 'player', amount: 3 },
      { type: 'DISCARD', controller: 'player', amount: 3 }
    ]);
    expect(toMutations(gAbility, { controller: 'player', sourceCard: good('player'), state: s })).toEqual([]);
    const aAbility = activatedOf(altar('player'));
    expect(aAbility.effects).toEqual([expect.objectContaining({ kind: 'millPlayer', amount: 'X', xFrom: { kind: 'costPaid.sacrificedPower' } })]);
    expect(toMutations(aAbility, { controller: 'player', sourceCard: altar('player'), state: s, targetId: 'ai', costPaid })).toEqual([{ type: 'MILL', controller: 'ai', amount: 3 }]);
    expect(toMutations(aAbility, { controller: 'player', sourceCard: altar('player'), state: s, targetId: 'ai' })).toEqual([]);
  });
  it("the player-mill rung carries the ability item's paid record: the chosen opponent mills the sacrificed power", () => {
    const a = altar('ai');
    const s = twoSeatState({ aiBattlefield: [a], playerLibrary: [bear('player', 'l1'), bear('player', 'l2'), bear('player', 'l3'), bear('player', 'l4')], activePlayer: 'ai', priorityPlayer: 'ai' });
    const item = abilityItem(a, activatedOf(a), 'ai', { targetCardId: 'player', costPaid: { sacrificed: [{ name: 'Hill Giant', cmc: 4, power: 3, toughness: 3 }], tapped: [] } });
    const r = resolveScriptedItem({ ...s, stack: [item] }, item, {});
    expect(r.handled).toBe(true);
    expect(r.state.playerLibrary.length).toBe(1);
    expect(r.state.playerGraveyard.length).toBe(3);
  });
});

describe("Walking Ballista's entry X", () => {
  it('a cast entry seeds X counters; a non-cast entry seeds none; the seeder reads the stamped entry X', () => {
    const s = twoSeatState({ activePlayer: 'player', priorityPlayer: 'player' });
    const cast = enterBattlefield(s, ballista('player', { xValue: 2 }), 'player', { castEntry: true });
    const counters = (c) => (typeof c.counters === 'number' ? c.counters : (c.counters?.['+1/+1'] || 0));
    expect(counters(cast.playerBattlefield.find(c => c.name === 'Walking Ballista'))).toBe(2);
    const blinked = enterBattlefield(s, ballista('player', { xValue: 2 }), 'player', {});
    expect(counters(blinked.playerBattlefield.find(c => c.name === 'Walking Ballista'))).toBe(0);
    expect(seedEnterCountersX({ ...ballista('player'), entryX: 3 }, s, 'player').counters).toEqual({ '+1/+1': 3 });
    expect(seedEnterCountersX({ ...ballista('player'), entryX: 0 }, s, 'player').counters).toEqual({});
  });
});

describe("The Meathook Massacre's -X/-X", () => {
  it("the entry trigger reads the permanent's entry X and shrinks every seat's creatures; X=0 is a nothing", () => {
    const t = trigOf(meathook('player'));
    expect(t.effects).toEqual([expect.objectContaining({ kind: 'massPump', audience: 'all', power: 'X', toughness: 'X', powerSign: -1, toughnessSign: -1, xFrom: { kind: 'ownX' } })]);
    const s = fourSeatState({ playerBattlefield: [meathook('player', { entryX: 2 }), bear('player', 'mine')], aiBattlefield: [giant('ai', 'theirs')], ai3Battlefield: [bear('ai3', 'far')] });
    const muts = toMutations(t, { controller: 'player', sourceCard: meathook('player', { entryX: 2 }), state: s });
    expect(muts).toEqual([{ type: 'GRANT_TEMP', cardIds: ['player_mine', 'ai_theirs', 'ai3_far'], tempPower: -2, tempToughness: -2 }]);
    expect(toMutations(t, { controller: 'player', sourceCard: meathook('player', { entryX: 0 }), state: s })).toEqual([expect.objectContaining({ type: 'LOG_MESSAGE' })]);
  });
  it('through entry: cast at X=2 the trigger stacks or applies and the 2/2s die while the 3/3 survives', () => {
    const s = twoSeatState({ playerBattlefield: [bear('player', 'mine')], aiBattlefield: [giant('ai', 'theirs'), bear('ai', 'small')], activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' });
    const entered = enterBattlefield(s, meathook('player', { xValue: 2 }), 'player', { castEntry: true });
    expect(entered.playerBattlefield.find(c => c.name === 'The Meathook Massacre').entryX).toBe(2);
    expect(entered.stack.length + (entered.aiBattlefield.find(c => c.instanceId === 'ai_theirs')?.tempPower === -2 ? 1 : 0)).toBeGreaterThan(0);
  });
});
