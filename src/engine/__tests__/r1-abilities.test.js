// 0.3.0 R1 — ability compiler parse matrix.
//
// Oracle text below is real, taken from the preset decks' cards in
// services/cardDatabase.js. The negative block is the point of the module:
// every one of those cases produced a spurious cost in the substring-matching
// code this replaces.

import { describe, it, expect } from 'vitest';
import {
  compileAbilities, activatableAbilities, manaAbilities,
  parseCostAtoms, parseEffectAtoms, splitClauses, stripReminder,
  describeCost, manaCostOf, toMutations, toCount
} from '../abilities';

const card = (name, rulesText, extra = {}) => ({
  name, rulesText, instanceId: `${name}-1`, typeLine: 'Creature', ...extra
});

const costKinds = (ability) => (ability?.costs || []).map(c => c.kind);

describe('R1 — text normalisation', () => {
  it('counts numerals and number words', () => {
    expect(toCount('3')).toBe(3);
    expect(toCount('three')).toBe(3);
    expect(toCount('ten')).toBe(10);
    expect(toCount('a')).toBe(1);
    expect(toCount('X')).toBe('X');
    expect(toCount('banana')).toBeNull();
  });

  it('strips inline reminder text but unwraps a wholly-parenthesised line', () => {
    expect(stripReminder('Monstrosity 4. (If this creature isn\'t monstrous, put four counters.)'))
      .toBe('Monstrosity 4.');
    // Scryfall prints a dual land's real mana ability in reminder style
    expect(stripReminder('({T}: Add {B} or {G}.)')).toBe('{T}: Add {B} or {G}.');
  });

  it('splits on newlines, one clause per ability', () => {
    expect(splitClauses('Other Elves you control get +1/+1.\n{T}: Add {G}.')).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// The regression block: text that must NOT yield a cost.
// ---------------------------------------------------------------------------

describe('R1 — near-miss text yields no costs (the substring-matcher bugs)', () => {
  it('"enters the battlefield tapped" is not a tap cost', () => {
    const abilities = compileAbilities(card('Woodland Cemetery',
      'Woodland Cemetery enters the battlefield tapped unless you control a Forest or a Swamp.\n{T}: Add {B} or {G}.'));
    const nonMana = abilities.filter(a => a.kind !== 'mana');
    expect(nonMana.every(a => a.costs.length === 0)).toBe(true);
    expect(activatableAbilities(card('Woodland Cemetery',
      'Woodland Cemetery enters the battlefield tapped unless you control a Forest or a Swamp.'))).toHaveLength(0);
  });

  it('a triggered ability that says "tap"/"untap" produces no tap cost', () => {
    const abilities = compileAbilities(card('Shipbreaker Kraken',
      'When Shipbreaker Kraken becomes monstrous, tap up to four target creatures. Those creatures don\'t untap during their controllers\' untap steps.'));
    expect(abilities[0].kind).toBe('triggered');
    expect(abilities[0].costs).toHaveLength(0);
  });

  it('"you may pay 2 life" in an ETB replacement is not a life cost', () => {
    const abilities = compileAbilities(card('Overgrown Tomb',
      '({T}: Add {B} or {G}.)\nAs Overgrown Tomb enters the battlefield, you may pay 2 life. If you don\'t, it enters the battlefield tapped.'));
    const nonMana = abilities.filter(a => a.kind !== 'mana');
    expect(nonMana.every(a => !a.costs.some(c => c.kind === 'life'))).toBe(true);
  });

  it('a card that merely mentions "sacrifice" does not gain a sacrifice cost', () => {
    // The old code sacrificed the permanent itself on any activation here.
    const abilities = compileAbilities(card('Ominous Bear',
      'When Ominous Bear dies, sacrifice a land.\nFlying'));
    expect(abilities.every(a => !a.costs.some(c => c.kind === 'sacrifice'))).toBe(true);
    expect(activatableAbilities(card('Ominous Bear', 'When Ominous Bear dies, sacrifice a land.'))).toHaveLength(0);
  });

  it('prose containing a colon is not an activated ability', () => {
    const abilities = compileAbilities(card('Wordy', 'Choose one: this is not a cost list.'));
    expect(abilities[0].kind).toBe('spell');
    expect(abilities[0].costs).toHaveLength(0);
  });

  it('parseCostAtoms is all-or-nothing', () => {
    expect(parseCostAtoms('{T}, Pay 1 life', card('X', ''))).toHaveLength(2);
    // one unreadable segment rejects the whole list
    expect(parseCostAtoms('{T}, whenever you feel like it', card('X', ''))).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Positive parses, from the real corpus.
// ---------------------------------------------------------------------------

describe('R1 — activated abilities', () => {
  it('parses the fetchland triple cost exactly', () => {
    const c = card('Wooded Foothills',
      '{T}, Pay 1 life, Sacrifice Wooded Foothills: Search your library for a Forest or Mountain card, put it onto the battlefield, then shuffle.',
      { typeLine: 'Land' });
    const [ability] = activatableAbilities(c);
    expect(costKinds(ability)).toEqual(['tap', 'life', 'sacrifice']);
    expect(ability.costs[1].amount).toBe(1);
    expect(ability.costs[2].self).toBe(true);
    expect(ability.effects[0].kind).toBe('search');
    // effectText is the clause right of the colon — logs must not repeat the cost
    expect(ability.effectText).toMatch(/^Search your library/);
    expect(ability.effectText).not.toMatch(/Pay 1 life/);
  });

  it('parses mana + tap costs with a token effect', () => {
    const [ability] = activatableAbilities(card('Imperious Perfect',
      'Other Elves you control get +1/+1.\n{G}, {T}: Create a 1/1 green Elf Warrior creature token.'));
    expect(costKinds(ability)).toEqual(['mana', 'tap']);
    expect(manaCostOf(ability).pips.G).toBe(1);
    expect(ability.effects[0]).toMatchObject({ kind: 'token', amount: 1 });
    expect(describeCost(ability)).toBe('{G}, {T}');
  });

  it('parses a word-number discard cost', () => {
    const [ability] = activatableAbilities(card('Nezahal, Primal Tide',
      'Discard three cards: Exile Nezahal. Return it to the battlefield under its owner\'s control.'));
    expect(ability.costs).toEqual([{ kind: 'discard', amount: 3 }]);
  });

  it('parses an additional-tap cost (Lathril)', () => {
    const abilities = compileAbilities(card('Lathril, Blade of the Elves',
      'Menace\nWhenever Lathril, Blade of the Elves deals combat damage to a player, create that many 1/1 green Elf Warrior creature tokens.\n{T}, Tap ten untapped Elves you control: Each opponent loses 10 life and you gain 10 life.'));
    const activated = abilities.find(a => a.kind === 'activated');
    expect(costKinds(activated)).toEqual(['tap', 'tapOther']);
    expect(activated.costs[1]).toMatchObject({ amount: 10, filter: 'Elves' });
    // 3D — Lathril's "EACH opponent loses 10 life" is every live opponent:
    // the additive `scope: 'each'` (and "you gain 10 life" stays ONE gain).
    expect(activated.effects[0]).toMatchObject({ kind: 'life', amount: -10, who: 'opponent', scope: 'each' });
  });

  it('parses a generic mana cost with no pips', () => {
    const [ability] = activatableAbilities(card('Shipbreaker Kraken', '{6}{U}{U}: Monstrosity 4.'));
    expect(manaCostOf(ability)).toMatchObject({ generic: 6, pips: expect.objectContaining({ U: 2 }) });
    expect(describeCost(ability)).toBe('{6}{U}{U}');
  });

  it('stays activatable when the cost parses but the effect does not', () => {
    // The cost is known, so it can be charged correctly; the effect text goes
    // to the enactor. Refusing these would throw away most of the value.
    const c = card('Weird', '{2}: Do something entirely novel.');
    const [ability] = activatableAbilities(c);
    expect(ability.confidence).toBe('partial');
    expect(manaCostOf(ability).generic).toBe(2);
    expect(ability.effects[0]).toMatchObject({ kind: 'unparsed', raw: 'Do something entirely novel' });
  });
});

describe('R1 — mana abilities are separated from the stack', () => {
  it('classifies "{T}: Add {G}." as a mana ability, not an activated one', () => {
    const c = card('Llanowar Elves', '{T}: Add {G}.');
    expect(manaAbilities(c)).toHaveLength(1);
    expect(activatableAbilities(c)).toHaveLength(0);
  });

  it('handles multi-symbol, choice, and variable mana', () => {
    expect(manaAbilities(card('Sol Ring', '{T}: Add {C}{C}.'))[0].effects[0].produces).toBe('{C}{C}');
    expect(manaAbilities(card('Jungle Hollow', '{T}: Add {B} or {G}.'))[0].effects[0].choice).toEqual(['{B}', '{G}']);
    expect(manaAbilities(card('Elvish Archdruid', '{T}: Add {G} for each Elf you control.'))[0].effects[0].variable)
      .toBe('Elf you control');
  });

  it('reads a dual land\'s reminder-style mana ability', () => {
    expect(manaAbilities(card('Breeding Pool', '({T}: Add {G} or {U}.)', { typeLine: 'Land' }))).toHaveLength(1);
  });
});

describe('R1 — keyword costs, loyalty, statics, triggers', () => {
  it('parses Equip {2} as a sorcery-speed activated ability', () => {
    const [ability] = activatableAbilities(card('Bonesplitter',
      'Equipped creature gets +2/+0.\nEquip {1}', { typeLine: 'Artifact — Equipment' }));
    expect(ability.keyword).toBe('equip');
    expect(ability.timing).toBe('sorcery');
    expect(manaCostOf(ability).generic).toBe(1);
    expect(ability.targetSpec).toEqual({ scope: 'ownCreature' });
  });

  it('parses loyalty abilities including the oracle minus sign', () => {
    const abilities = compileAbilities(card('Test Walker',
      '+1: You gain 2 life.\n−3: Destroy target creature.\n0: Draw a card.',
      { typeLine: 'Legendary Planeswalker' }));
    expect(abilities.map(a => a.costs[0].amount)).toEqual([1, -3, 0]);
    expect(abilities[1].effects[0]).toMatchObject({ kind: 'destroy', target: 'creature' });
    expect(abilities.every(a => a.timing === 'sorcery')).toBe(true);
  });

  it('defers anthem/aura statics to statics.js', () => {
    const [ability] = compileAbilities(card('Canopy Tactician', 'Other Elves you control get +1/+1.'));
    expect(ability.kind).toBe('static');
    expect(ability.effects).toHaveLength(0);
  });

  it('splits a trigger from its effect', () => {
    const [ability] = compileAbilities(card('Jungle Hollow',
      'When Jungle Hollow enters the battlefield, you gain 1 life.', { typeLine: 'Land' }));
    expect(ability.kind).toBe('triggered');
    expect(ability.trigger).toBe('When Jungle Hollow enters the battlefield');
    expect(ability.effects[0]).toMatchObject({ kind: 'life', amount: 1, who: 'you' });
  });
});

describe('R1 — effect atoms compile to the enactor vocabulary', () => {
  it('emits only mutation types aiValidation.js already bounds', () => {
    const KNOWN = new Set(['LOG_MESSAGE', 'SHUFFLE_LIBRARY', 'MOVE_CARD', 'CREATE_TOKEN',
      'CHANGE_LIFE', 'ADD_COUNTER', 'REMOVE_COUNTER', 'DRAW_CARDS', 'TAP_UNTAP_CARD', 'DESTROY_ALL']);
    const samples = [
      '{T}: Draw a card.',
      '{2}: You gain 3 life.',
      '{1}: Put two +1/+1 counters on target creature.',
      '{3}: Destroy target creature.',
      '{G}, {T}: Create a 1/1 green Elf Warrior creature token.',
      '{4}: Return target creature to its owner\'s hand.'
    ];
    samples.forEach(src => {
      const [ability] = activatableAbilities(card('Sample', src));
      const muts = toMutations(ability, { controller: 'player', targetId: 'victim-1' });
      expect(muts.length).toBeGreaterThan(0);
      muts.forEach(m => expect(KNOWN.has(m.type)).toBe(true));
    });
  });

  it('routes opponent-facing effects to the other side', () => {
    const [ability] = activatableAbilities(card('Drain', '{T}: Each opponent loses 2 life.'));
    expect(toMutations(ability, { controller: 'player' }))
      .toEqual([{ type: 'CHANGE_LIFE', target: 'ai', amount: -2 }]);
  });

  it('omits target-dependent mutations when no target was chosen', () => {
    const [ability] = activatableAbilities(card('Zap', '{3}: Destroy target creature.'));
    expect(toMutations(ability, { controller: 'player' })).toEqual([]);
  });
});

describe('R1 — parseEffectAtoms', () => {
  it('keeps unmatched sentences as unparsed with their wording intact', () => {
    const atoms = parseEffectAtoms('Draw a card. Then do something inscrutable.');
    expect(atoms[0].kind).toBe('draw');
    expect(atoms[1]).toMatchObject({ kind: 'unparsed', raw: 'Then do something inscrutable' });
  });
});
