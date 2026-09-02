// 0.8.0 S5 — count-scaled statics on the ONE shared count vocabulary:
// "for each <count>" on a self-boost and on an attach clause, plus the two
// count forms the cluster needed — a union ("artifact and/or enchantment")
// and "other" (the source never counts itself) — and a colours-among metric.

import { describe, it, expect } from 'vitest';
import { computeStatics, parseCountPhrase, evaluateCount, attachClauseServed, selfCountBoostServed, colorsAmong } from '../statics';

let n = 0;
const perm = (name, typeLine, over = {}) => ({ instanceId: `zs_${++n}`, name, typeLine, rulesText: '', counters: 0, power: '2', toughness: '2', ...over });
const STORM_KILN = 'This creature gets +1/+0 for each artifact you control.\nMagecraft — Whenever you cast or copy an instant or sorcery spell, create a Treasure token.';
const FAEBURROW = 'Vigilance\nThis creature gets +1/+1 for each color among permanents you control.\n{T}: For each color among permanents you control, add one mana of that color.';
const BLACKBLADE = 'Equipped creature gets +1/+1 for each land you control.\nEquip legendary creature {3}\nEquip {7}';
const GLITTERS = 'Enchant creature\nEnchanted creature gets +1/+1 for each artifact and/or enchantment you control.';
const MASK = 'Enchant creature\nEnchanted creature gets +2/+2 for each other enchantment on the battlefield.';
const FLAIL = "Equipped creature gets +1/+1 for each color among permanents you control.\nAs long as this Equipment is attached to a creature, your opponents can't cast spells during your turn.\nEquip {2}";

const rec = (state, id) => state.get(id) || { powerDelta: 0, toughnessDelta: 0 };

describe('S5 — the count vocabulary grew three forms', () => {
  it('reads a union, an "other", and colours among permanents', () => {
    expect(parseCountPhrase('artifact and/or enchantment you control')).toMatchObject({ zone: 'battlefield', of: 'you', filter: ['artifact', 'enchantment'] });
    expect(parseCountPhrase('other enchantment on the battlefield')).toMatchObject({ zone: 'battlefield', of: 'all', filter: 'enchantment', excludeSelf: true });
    expect(parseCountPhrase('color among permanents you control')).toEqual({ kind: 'count', metric: 'colorsAmong' });
    // a plain "and" is still two nouns, and "other" off a battlefield is nothing
    expect(parseCountPhrase('artifact and enchantment you control')).toBeNull();
    expect(parseCountPhrase('other cards in your graveyard')).toBeNull();
  });
  it('counts colours off printed colours, falling back to the mana cost', () => {
    expect(colorsAmong([perm('a', 'Creature', { colors: ['G', 'W'] }), perm('b', 'Artifact', { manaCost: '{1}{R}' }), perm('c', 'Land — Forest')])).toBe(3);
    expect(colorsAmong([])).toBe(0);
  });
  it('"other" is not knowable without the asker, and excludes it with one', () => {
    const state = { playerBattlefield: [perm('Mask', 'Enchantment — Aura'), perm('Other', 'Enchantment')], aiBattlefield: [perm('Theirs', 'Enchantment')] };
    const count = parseCountPhrase('other enchantment on the battlefield');
    expect(evaluateCount(count, state, 'player')).toBeNull();
    expect(evaluateCount(count, state, 'player', { selfId: state.playerBattlefield[0].instanceId })).toBe(2);
  });
});

describe('S5 — a self-boost scaled by a count', () => {
  it('Storm-Kiln Artist gets +1/+0 per artifact you control, and nothing for none', () => {
    const artist = perm('Storm-Kiln Artist', 'Creature — Dwarf Shaman', { rulesText: STORM_KILN });
    const bare = computeStatics({ playerBattlefield: [artist], aiBattlefield: [] });
    expect(rec(bare, artist.instanceId)).toMatchObject({ powerDelta: 0, toughnessDelta: 0 });
    const withArtifacts = computeStatics({ playerBattlefield: [artist, perm('Sol Ring', 'Artifact'), perm('Treasure', 'Token Artifact — Treasure')], aiBattlefield: [perm('Their Rock', 'Artifact')] });
    expect(rec(withArtifacts, artist.instanceId)).toMatchObject({ powerDelta: 2, toughnessDelta: 0 });
  });
  it('Faeburrow Elder gets +1/+1 per colour among your permanents', () => {
    const elder = perm('Faeburrow Elder', 'Creature — Treefolk Druid', { rulesText: FAEBURROW, colors: ['G', 'W'], manaCost: '{1}{G}{W}' });
    const st = computeStatics({ playerBattlefield: [elder, perm('Bolt', 'Creature', { colors: ['R'] })], aiBattlefield: [perm('Blue', 'Creature', { colors: ['U'] })] });
    expect(rec(st, elder.instanceId)).toMatchObject({ powerDelta: 3, toughnessDelta: 3 });
  });
  it('the classifier claims the sentence', () => {
    expect(selfCountBoostServed('This creature gets +1/+0 for each artifact you control.')).toBe(true);
    expect(selfCountBoostServed('This creature gets +1/+1 for each color among permanents you control.')).toBe(true);
    expect(selfCountBoostServed('This creature gets +1/+1 for each card type among cards in your graveyard.')).toBe(false);
  });
});

describe('S5 — an attach clause scaled by a count', () => {
  const host = () => perm('Host', 'Legendary Creature — Human Knight');
  const attach = (text, name, typeLine, h) => perm(name, typeLine, { rulesText: text, attachedTo: h.instanceId });

  it("Blackblade Reforged counts the Equipment controller's lands", () => {
    const h = host();
    const blade = attach(BLACKBLADE, 'Blackblade Reforged', 'Legendary Artifact — Equipment', h);
    const st = computeStatics({ playerBattlefield: [h, blade, perm('Forest', 'Basic Land — Forest'), perm('Plains', 'Basic Land — Plains')], aiBattlefield: [perm('Swamp', 'Basic Land — Swamp')] });
    expect(rec(st, h.instanceId)).toMatchObject({ powerDelta: 2, toughnessDelta: 2 });
  });
  it('All That Glitters counts artifacts and enchantments together, itself included', () => {
    const h = host();
    const aura = attach(GLITTERS, 'All That Glitters', 'Enchantment — Aura', h);
    const st = computeStatics({ playerBattlefield: [h, aura, perm('Sol Ring', 'Artifact'), perm('Rancor', 'Enchantment — Aura')], aiBattlefield: [] });
    expect(rec(st, h.instanceId)).toMatchObject({ powerDelta: 3, toughnessDelta: 3 });
  });
  it('Ancestral Mask counts every OTHER enchantment on both battlefields', () => {
    const h = host();
    const mask = attach(MASK, 'Ancestral Mask', 'Enchantment — Aura', h);
    const st = computeStatics({ playerBattlefield: [h, mask, perm('Wild Growth', 'Enchantment — Aura')], aiBattlefield: [perm('Rhystic Study', 'Enchantment')] });
    expect(rec(st, h.instanceId)).toMatchObject({ powerDelta: 4, toughnessDelta: 4 });
  });
  it("Conqueror's Flail counts colours, and the conditional sentence beside it still refuses", () => {
    const h = host();
    const flail = attach(FLAIL, "Conqueror's Flail", 'Artifact — Equipment', h);
    const st = computeStatics({ playerBattlefield: [h, flail, perm('Red', 'Creature', { colors: ['R'] }), perm('Green', 'Creature', { colors: ['G'] })], aiBattlefield: [] });
    expect(rec(st, h.instanceId)).toMatchObject({ powerDelta: 2, toughnessDelta: 2 });
  });
  it('the classifier claims the four sentences', () => {
    ['Equipped creature gets +1/+1 for each land you control.',
      'Enchanted creature gets +1/+1 for each artifact and/or enchantment you control.',
      'Enchanted creature gets +2/+2 for each other enchantment on the battlefield.',
      'Equipped creature gets +1/+1 for each color among permanents you control.'
    ].forEach(s => expect(attachClauseServed(s), s).toBe(true));
    expect(attachClauseServed('Equipped creature gets +1/+1 for each card type among cards in your graveyard.')).toBe(false);
  });
});
