// 0.3.0 R2 — activated-ability cost checking and payment.
//
// The point of this layer: the cost charged is the cost printed on the clause
// the player chose. The handler this replaced read the whole card, so it
// taxed cards for words appearing anywhere in their text.

import { describe, it, expect } from 'vitest';
import { activatableAbilities, manaCostOf } from '../abilities';
import {
  validateCosts, costNeeds, candidatesFor, payNonManaCosts, matchesFilter, manaSourcesFor
} from '../abilityCosts';

const card = (name, over = {}) => ({
  instanceId: over.instanceId || `i_${name.replace(/\W+/g, '_')}`,
  name,
  typeLine: over.typeLine || 'Creature — Elf',
  power: over.power ?? '1',
  toughness: over.toughness ?? '1',
  rulesText: over.rulesText || '',
  ...over
});

const baseState = (over = {}) => ({
  playerBattlefield: [], aiBattlefield: [],
  playerHand: [], aiHand: [],
  playerGraveyard: [], aiGraveyard: [],
  playerLife: 40, aiLife: 40,
  playerManaPool: {}, aiManaPool: {},
  stack: [], logHistory: [], activePlayer: 'player',
  ...over
});

const abilityOf = (c, index = 0) => activatableAbilities(c)[index];

describe('R2 — matchesFilter', () => {
  it('matches by type and tolerates plurals', () => {
    expect(matchesFilter(card('Bear', { typeLine: 'Creature — Bear' }), 'a creature')).toBe(true);
    expect(matchesFilter(card('Elf', { typeLine: 'Creature — Elf Druid' }), 'two Elves')).toBe(true);
    expect(matchesFilter(card('Forest', { typeLine: 'Basic Land — Forest' }), 'a creature')).toBe(false);
  });

  it('"another" excludes the source itself', () => {
    const self = card('Bear', { instanceId: 'b1', typeLine: 'Creature — Bear' });
    expect(matchesFilter(self, 'another creature', self)).toBe(false);
    expect(matchesFilter(self, 'a creature', self)).toBe(true);
  });
});

describe('R2 — cost validation', () => {
  it('refuses a {T} cost on a tapped permanent', () => {
    const c = card('Tapper', { rulesText: '{T}: Draw a card.', tapped: true });
    const check = validateCosts(abilityOf(c), c, baseState(), 'player');
    expect(check.ok).toBe(false);
    expect(check.reason).toMatch(/already tapped/i);
  });

  it('refuses a creature\'s {T} ability under summoning sickness, allows it with haste', () => {
    const sick = card('Sprout', { rulesText: '{T}: Draw a card.', summoningSickness: true });
    expect(validateCosts(abilityOf(sick), sick, baseState(), 'player').ok).toBe(false);

    const hasty = card('Sprout', { rulesText: '{T}: Draw a card.', summoningSickness: true, keywords: ['haste'] });
    expect(validateCosts(abilityOf(hasty), hasty, baseState(), 'player').ok).toBe(true);
  });

  it('a non-creature ignores summoning sickness', () => {
    const rock = card('Sol Ring', {
      typeLine: 'Artifact', rulesText: '{T}: Draw a card.', summoningSickness: true
    });
    expect(validateCosts(abilityOf(rock), rock, baseState(), 'player').ok).toBe(true);
  });

  it('refuses a life cost that would be lethal', () => {
    const c = card('Altar', { typeLine: 'Artifact', rulesText: 'Pay 5 life: Draw a card.' });
    expect(validateCosts(abilityOf(c), c, baseState({ playerLife: 5 }), 'player').ok).toBe(false);
    expect(validateCosts(abilityOf(c), c, baseState({ playerLife: 6 }), 'player').ok).toBe(true);
  });

  it('refuses a sacrifice cost with too few matching permanents', () => {
    const outlet = card('Altar', { typeLine: 'Artifact', rulesText: 'Sacrifice a creature: Draw a card.' });
    const empty = baseState({ playerBattlefield: [outlet] });
    expect(validateCosts(abilityOf(outlet), outlet, empty, 'player').ok).toBe(false);

    const bear = card('Bear', { instanceId: 'b1', typeLine: 'Creature — Bear' });
    const stocked = baseState({ playerBattlefield: [outlet, bear] });
    expect(validateCosts(abilityOf(outlet), outlet, stocked, 'player').ok).toBe(true);
  });

  it('refuses a discard cost with too few cards in hand', () => {
    const c = card('Nezahal, Primal Tide', { rulesText: 'Discard three cards: Draw a card.' });
    expect(validateCosts(abilityOf(c), c, baseState({ playerHand: [card('A'), card('B')] }), 'player').ok).toBe(false);
    expect(validateCosts(abilityOf(c), c, baseState({ playerHand: [card('A'), card('B'), card('C')] }), 'player').ok).toBe(true);
  });

  it('refuses an unpayable counter-removal cost', () => {
    const c = card('Vault', {
      typeLine: 'Artifact', rulesText: 'Remove two charge counters from Vault: Draw a card.',
      counters: { charge: 1 }
    });
    expect(validateCosts(abilityOf(c), c, baseState(), 'player').ok).toBe(false);
    const loaded = { ...c, counters: { charge: 2 } };
    expect(validateCosts(abilityOf(loaded), loaded, baseState(), 'player').ok).toBe(true);
  });

  it('surfaces an unsolvable mana cost through the caller\'s verdict', () => {
    const c = card('Engine', { typeLine: 'Artifact', rulesText: '{3}: Draw a card.' });
    const check = validateCosts(abilityOf(c), c, baseState(), 'player', {
      manaSolvable: false, manaReason: 'Not enough green.'
    });
    expect(check).toMatchObject({ ok: false, reason: 'Not enough green.' });
  });
});

describe('R2 — costs that need a choice', () => {
  it('reports sacrifice/discard/tapOther as needing a choice, but not self-sacrifice', () => {
    const outlet = card('Altar', { typeLine: 'Artifact', rulesText: 'Sacrifice a creature: Draw a card.' });
    expect(costNeeds(abilityOf(outlet), outlet)).toHaveLength(1);

    const fetch = card('Misty Rainforest', {
      typeLine: 'Land',
      rulesText: '{T}, Pay 1 life, Sacrifice Misty Rainforest: Search your library for a Forest or Island card.'
    });
    expect(costNeeds(abilityOf(fetch), fetch)).toHaveLength(0);
  });

  it('offers only legal candidates', () => {
    const outlet = card('Altar', { instanceId: 'a1', typeLine: 'Artifact', rulesText: 'Sacrifice a creature: Draw a card.' });
    const bear = card('Bear', { instanceId: 'b1', typeLine: 'Creature — Bear' });
    const forest = card('Forest', { instanceId: 'f1', typeLine: 'Basic Land — Forest' });
    const state = baseState({ playerBattlefield: [outlet, bear, forest] });
    const [need] = costNeeds(abilityOf(outlet), outlet);
    expect(candidatesFor(state, 'player', need.atom, outlet).map(c => c.instanceId)).toEqual(['b1']);
  });

  it('tapOther offers only untapped, non-source matches', () => {
    const lathril = card('Lathril, Blade of the Elves', {
      instanceId: 'l1', typeLine: 'Legendary Creature — Elf Noble',
      rulesText: '{T}, Tap ten untapped Elves you control: Each opponent loses 10 life.'
    });
    const ready = card('Elf A', { instanceId: 'e1', typeLine: 'Creature — Elf Druid' });
    const tapped = card('Elf B', { instanceId: 'e2', typeLine: 'Creature — Elf Druid', tapped: true });
    const state = baseState({ playerBattlefield: [lathril, ready, tapped] });
    const [, need] = costNeeds(abilityOf(lathril), lathril).length > 1
      ? costNeeds(abilityOf(lathril), lathril)
      : [null, costNeeds(abilityOf(lathril), lathril)[0]];
    expect(candidatesFor(state, 'player', need.atom, lathril).map(c => c.instanceId)).toEqual(['e1']);
  });
});

describe('R2 — paying costs', () => {
  it('taps the source and charges the printed life, not a hardcoded 1', () => {
    const c = card('Well', { typeLine: 'Artifact', rulesText: '{T}, Pay 3 life: Draw a card.' });
    const state = baseState({ playerBattlefield: [c], playerLife: 40 });
    const { state: after, logs, mutations } = payNonManaCosts(state, abilityOf(c), c, 'player');
    expect(after.playerBattlefield[0].tapped).toBe(true);
    expect(after.playerLife).toBe(40);
    expect(mutations).toEqual([{ type: 'CHANGE_LIFE', target: 'player', amount: -3 }]);
    expect(logs.join(' ')).toMatch(/pays 3 life/);
  });

  it('emits MOVE_CARD for a sacrifice so `dies` can fire, rather than editing zones', () => {
    const fetch = card('Misty Rainforest', {
      instanceId: 'f1', typeLine: 'Land',
      rulesText: '{T}, Pay 1 life, Sacrifice Misty Rainforest: Search your library for a Forest card.'
    });
    const state = baseState({ playerBattlefield: [fetch] });
    const { state: after, mutations } = payNonManaCosts(state, abilityOf(fetch), fetch, 'player');
    expect(mutations).toEqual([{ type: 'CHANGE_LIFE', target: 'player', amount: -1 },
      { type: 'MOVE_CARD', cardId: 'f1', to: 'graveyard', controller: 'player', sacrifice:true }]);
    // The pure pass does not move it itself — applyMutations does
    expect(after.playerGraveyard).toHaveLength(0);
  });

  it('sacrifices exactly the chosen creature, not the source', () => {
    const outlet = card('Altar', { instanceId: 'a1', typeLine: 'Artifact', rulesText: 'Sacrifice a creature: Draw a card.' });
    const bear = card('Bear', { instanceId: 'b1', typeLine: 'Creature — Bear' });
    const state = baseState({ playerBattlefield: [outlet, bear] });
    const { mutations } = payNonManaCosts(state, abilityOf(outlet), outlet, 'player', { 0: ['b1'] });
    expect(mutations).toEqual([{ type: 'MOVE_CARD', cardId: 'b1', to: 'graveyard', controller: 'player', sacrifice:true }]);
  });

  it('removes counters and adjusts loyalty in place', () => {
    const vault = card('Vault', {
      instanceId: 'v1', typeLine: 'Artifact',
      rulesText: 'Remove two charge counters from Vault: Draw a card.', counters: { charge: 3 }
    });
    const state = baseState({ playerBattlefield: [vault] });
    const { state: after } = payNonManaCosts(state, abilityOf(vault), vault, 'player');
    expect(after.playerBattlefield[0].counters.charge).toBe(1);
  });

  it('taps the chosen other permanents without tapping the source twice', () => {
    const lathril = card('Lathril', {
      instanceId: 'l1', typeLine: 'Legendary Creature — Elf Noble',
      rulesText: '{T}, Tap two untapped Elves you control: Each opponent loses 10 life.'
    });
    const e1 = card('Elf A', { instanceId: 'e1', typeLine: 'Creature — Elf Druid' });
    const e2 = card('Elf B', { instanceId: 'e2', typeLine: 'Creature — Elf Druid' });
    const state = baseState({ playerBattlefield: [lathril, e1, e2] });
    const { state: after } = payNonManaCosts(state, abilityOf(lathril), lathril, 'player', { 0: ['e1', 'e2'] });
    expect(after.playerBattlefield.map(c => c.tapped)).toEqual([true, true, true]);
  });
});

describe('R2/R3 — a permanent cannot pay its own {T} cost with its own mana', () => {
  // Found in a live practice game: the solver tapped Mind Stone for {1} and
  // the cost then tapped Mind Stone again, so a two-part cost was paid by one
  // untapped permanent.
  const mindStone = card('Mind Stone', {
    instanceId: 'ms1', typeLine: 'Artifact', power: null, toughness: null,
    rulesText: '{T}: Add {C}.\n{1}, {T}, Sacrifice Mind Stone: Draw a card.'
  });

  it('excludes the source when the cost taps it', () => {
    const island = card('Island', { instanceId: 'is1', typeLine: 'Basic Land — Island' });
    const [ability] = activatableAbilities(mindStone);
    expect(ability.costs.some(c => c.kind === 'tap')).toBe(true);
    const sources = manaSourcesFor([mindStone, island], ability, mindStone);
    expect(sources.map(c => c.instanceId)).toEqual(['is1']);
  });

  it('keeps the source available when the cost does not tap it', () => {
    // Tapping a permanent for mana and then sacrificing it is legal
    const outlet = card('Altar', {
      instanceId: 'a2', typeLine: 'Artifact', power: null, toughness: null,
      rulesText: '{1}, Sacrifice Altar: Draw a card.'
    });
    const [ability] = activatableAbilities(outlet);
    expect(manaSourcesFor([outlet], ability, outlet).map(c => c.instanceId)).toEqual(['a2']);
  });
});

describe('R2 — the regression that motivated the rewrite', () => {
  it('a card merely mentioning "sacrifice" is untouched when its real ability is paid', () => {
    // Old behaviour: activating ANY ability on this card sacrificed it,
    // because the handler searched the whole rules text for "sacrifice".
    const c = card('Grim Bear', {
      instanceId: 'g1', typeLine: 'Creature — Bear',
      rulesText: 'When Grim Bear dies, sacrifice a land.\n{T}: Draw a card.'
    });
    const state = baseState({ playerBattlefield: [c] });
    const ability = abilityOf(c);
    expect(ability.costs.map(a => a.kind)).toEqual(['tap']);

    const { state: after, mutations } = payNonManaCosts(state, ability, c, 'player');
    expect(mutations).toHaveLength(0);            // nothing sacrificed
    expect(after.playerBattlefield).toHaveLength(1);
    expect(after.playerBattlefield[0].tapped).toBe(true);
    expect(after.playerLife).toBe(40);            // no phantom life payment
  });

  it('"enters the battlefield tapped" does not tax the real ability', () => {
    const c = card('Jungle Hollow', {
      instanceId: 'j1', typeLine: 'Land',
      rulesText: 'Jungle Hollow enters the battlefield tapped.\nWhen Jungle Hollow enters the battlefield, you gain 1 life.\n{T}: Add {B} or {G}.'
    });
    // Its only ability is a mana ability, which never reaches this layer
    expect(activatableAbilities(c)).toHaveLength(0);
  });

  it('equip is an ordinary compiled ability with its printed cost', () => {
    const sword = card('Sword of Testing', {
      typeLine: 'Artifact — Equipment',
      rulesText: 'Equipped creature gets +3/+3 and has trample.\nEquip {2}'
    });
    const [equip] = activatableAbilities(sword);
    expect(equip.keyword).toBe('equip');
    expect(manaCostOf(equip).generic).toBe(2);
    expect(costNeeds(equip, sword)).toHaveLength(0);
  });
});
