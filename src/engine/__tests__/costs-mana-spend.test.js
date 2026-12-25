// "Spend this mana only …" (CR 106.6): what the mana may and may not pay for.
import { describe, it, expect } from 'vitest';
import { card, table, act } from './costs.fixture';
import { parseManaRestriction, manaRestrictionAllows, getManaProduction } from '../../services/rules';
import { manaLineServed, manaLineSpendServed, compileAbilities } from '../abilities';

const token = { name: 'Powerstone Token', typeLine: 'Token Artifact — Powerstone', isToken: true, counters: {}, owner: 'ai',
  rulesText: "{T}: Add {C}. This mana can't be spent to cast a nonartifact spell." };
let seq = 0;
const powerstone = () => ({ ...token, instanceId: `powerstone_${++seq}` });
/** Is the spell cast with these permanents as the only mana? */
const casts = (who, field, spell, over = {}) => {
  const s = table(who, { [who + 'Battlefield']: field, [who + 'Hand']: [spell], ...over });
  return act(s, who, { type: 'CAST_SPELL', cardId: spell.instanceId }).stack.length === 1;
};
const only = (text, spell, ctx = {}) => manaRestrictionAllows(parseManaRestriction(`Spend this mana only ${text}.`), spell, ctx.source || null, ctx);

describe('mana for one kind of spell', () => {
  it('Giada pays for an Angel and for no other creature, for every seat', () => {
    for (const who of ['player', 'ai', 'ai2']) {
      const lands = () => ['Plains', 'Plains', 'Plains', 'Plains'].map(n => card(n, who));
      expect(casts(who, [card('Giada, Font of Hope', who), ...lands()], card('Serra Angel', who))).toBe(true);
      expect(casts(who, [card('Giada, Font of Hope', who), ...lands()], card('Baneslayer Angel', who))).toBe(true);
      expect(casts(who, [card('Giada, Font of Hope', who), card('Plains', who)], card('Knight of the White Orchid', who))).toBe(false);
    }
  });
  it('a changeling spell is an Angel spell as well (CR 702.73a), and an Aura spell is not', () => {
    expect(only('to cast an Angel spell', card('Mothdust Changeling'))).toBe(true);
    expect(only('to cast Aura and/or Equipment spells', card('Mothdust Changeling'))).toBe(false);
    expect(only('to cast Aura and/or Equipment spells', card('Pacifism'))).toBe(true);
    expect(only('to cast Aura and/or Equipment spells', card('Lightning Greaves'))).toBe(true);
    expect(only('to cast Aura and/or Equipment spells', card('Sol Ring'))).toBe(false);
  });
  it('all the words count: a Dragon creature spell is not any creature spell', () => {
    const haven = getManaProduction(card('Haven of the Spirit Dragon'), table('ai'), 'ai').options.find(o => o.restriction).restriction;
    expect(manaRestrictionAllows(haven, card('Shivan Dragon'), null)).toBe(true);
    expect(manaRestrictionAllows(haven, card('Craw Wurm'), null)).toBe(false);
    const eldrazi = 'to cast colorless Eldrazi spells or activate abilities of colorless Eldrazi';
    expect(only(eldrazi, card('Artisan of Kozilek'))).toBe(true);
    expect(only(eldrazi, card('Darksteel Colossus'))).toBe(false);
    expect(only(eldrazi, card('Eldrazi Devastator'))).toBe(true);
  });
  it('asks the mana value, {X} and the colours', () => {
    const helga = 'to cast creature spells with mana value 4 or greater or creature spells with {X} in their mana costs';
    expect(only(helga, card('Craw Wurm'))).toBe(true);
    expect(only(helga, card('Llanowar Elves'))).toBe(false);
    expect(only(helga, card('Walking Ballista'))).toBe(true);
    expect(only(helga, card('Lightning Greaves'))).toBe(false);
    expect(only('to cast a multicolored spell', card('Serra Angel'))).toBe(false);
    expect(only('to cast a multicolored spell', card('Domri, Anarch of Bolas'))).toBe(true);
    expect(only('to cast a noncreature spell', card('Sol Ring'))).toBe(true);
    expect(only('to cast a noncreature spell', card('Ornithopter'))).toBe(false);
  });
  it('asks where the spell is cast from', () => {
    expect(only('to cast spells from exile', card('Sol Ring'), { castFrom: 'exile' })).toBe(true);
    expect(only('to cast spells from exile', card('Sol Ring'), { castFrom: 'hand' })).toBe(false);
    expect(only('to cast spells from exile', card('Sol Ring'))).toBe(false);
  });
});

describe('mana for abilities', () => {
  const ability = (source, over = {}) => ({ abilitySource: source, battlefield: [source], ...over });
  it('pays for the abilities it names and for no spell beside them', () => {
    const elf = card('Llanowar Elves'), rock = card('Mind Stone');
    expect(only('to activate abilities', null, ability(elf))).toBe(true);
    expect(only('to activate abilities', elf)).toBe(false);
    expect(only('to activate abilities', null, {})).toBe(false);
    expect(only('to activate abilities of creature sources', null, ability(elf))).toBe(true);
    expect(only('to activate abilities of creature sources', null, ability(rock))).toBe(false);
    // An ability of a creature: the card in the graveyard is none. A creature source it is.
    expect(only('to activate an ability of a creature', null, ability(elf, { battlefield: [] }))).toBe(false);
    expect(only('to activate an ability of a creature source', null, ability(elf, { battlefield: [] }))).toBe(true);
  });
  it('the chosen type is asked of the spell and of the source', () => {
    const text = 'to cast a creature spell of the chosen type or activate an ability of a creature source of the chosen type';
    const source = card('Secluded Courtyard', 'ai', { chosenType: 'Elf' }), elf = card('Llanowar Elves'), wurm = card('Craw Wurm');
    expect(only(text, elf, { source })).toBe(true);
    expect(only(text, wurm, { source })).toBe(false);
    expect(only(text, null, { source, ...ability(elf) })).toBe(true);
    expect(only(text, null, { source, ...ability(wurm) })).toBe(false);
  });
  it('equip abilities are told from the others', () => {
    const greaves = card('Lightning Greaves');
    expect(only('to cast an Equipment spell or activate an equip ability', null, ability(greaves, { ability: { raw: 'Equip {0}' } }))).toBe(true);
    expect(only('to cast an Equipment spell or activate an equip ability', null, ability(card('Mind Stone'), { ability: { raw: '{1}, {T}, Sacrifice this artifact: Draw a card.' } }))).toBe(false);
  });
});

describe('a Powerstone', () => {
  it('pays for artifact spells and not for others, for every seat', () => {
    for (const who of ['player', 'ai', 'ai2']) {
      expect(casts(who, [powerstone(), powerstone()], card('Mind Stone', who))).toBe(true);
      expect(casts(who, [powerstone(), powerstone(), card('Forest', who)], card('Craw Wurm', who))).toBe(false);
      expect(casts(who, [powerstone(), card('Forest', who)], card('Grizzly Bears', who))).toBe(false);
    }
  });
  it('pays for any activated ability', () => {
    const urza = card('Urza, Powerstone Prodigy');
    const restriction = getManaProduction(powerstone(), table('ai'), 'ai').options[0].restriction;
    expect(manaRestrictionAllows(restriction, null, null, { abilitySource: urza, battlefield: [urza] })).toBe(true);
  });
});

describe('what stays unread', () => {
  it('a use no payment knows is reported, and narrows', () => {
    for (const name of ['Overgrown Zealot', 'Tin Street Gossip']) {
      const line = card(name).rulesText.split('\n').find(l => /spend this mana only/i.test(l));
      expect(manaLineServed(line), name).toBe(false);
      expect(manaRestrictionAllows(parseManaRestriction(line), card('Craw Wurm'), null), name).toBe(false);
    }
  });
  it('so is mana that pays no generic costs (Jegantha)', () => {
    expect(compileAbilities(card('Jegantha, the Wellspring')).filter(a => /can't be spent/i.test(a.raw)).map(a => manaLineServed(a.raw))).toEqual([false]);
  });
  it('a rider beside the mana says nothing about spending it (Peat Bog)', () => {
    const spend = name => compileAbilities(card(name)).filter(a => /: Add /.test(a.raw)).map(a => manaLineSpendServed(a.raw));
    expect([spend('Peat Bog'), spend('Karfell Harbinger')]).toEqual([[true], [false]]);
  });
  it('and the plain kinds stay read', () => {
    for (const name of ['Giada, Font of Hope', 'Haven of the Spirit Dragon', 'Codsworth, Handy Helper'])
      expect(compileAbilities(card(name)).filter(a => /spend this mana/i.test(a.raw)).every(a => manaLineServed(a.raw)), name).toBe(true);
  });
});
