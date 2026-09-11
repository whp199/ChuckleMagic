// EDHREC top-1000 — quoted MANA abilities granted by a static: "Creatures you
// control have '{T}: Add one mana of any color.'" (Cryptolith Rite, Enduring
// Vitality), "Tokens you control have '{T}: Add {G}.'" (Jaheira), "Treasures
// you control have '{T}, Sacrifice this artifact: Add two mana of any one
// color.'" (Goldspan Dragon), "Each creature you control with a counter on it
// has '{T}: Add {G}.'" (Rishkar) and The World Tree's "As long as you control
// six or more lands, lands you control have …". The general form of 0.7.21
// ZL's Chromatic Lantern: the statics scan stamps the quoted line on each
// matching permanent of the source's side, and getManaProduction reads it as
// one more oracle line — so the solver on both sides, the manual float and
// the practice planner see it.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { getManaProduction, isUsableManaSource, solveManaPayment, parseManaCost } from '../../services/rules';
import { computeStatics, ownsStaticGrant, staticClauseServed, manaGrantOf } from '../statics';
import { twoSeatState, perm, bear, basic } from './deckd.fixture';

const RITE_TEXT = 'Creatures you control have "{T}: Add one mana of any color."';
const VITALITY_TEXT = 'Vigilance\nCreatures you control have "{T}: Add one mana of any color."\nWhen Enduring Vitality dies, if it was a creature, return it to the battlefield under its owner\'s control. It\'s an enchantment. (It\'s not a creature.)';
const RISHKAR_TEXT = 'When Rishkar enters, put a +1/+1 counter on each of up to two target creatures.\nEach creature you control with a counter on it has "{T}: Add {G}."';
const JAHEIRA_TEXT = 'Tokens you control have "{T}: Add {G}."\nChoose a Background (You can have a Background as a second commander.)';
const GOLDSPAN_TEXT = 'Flying, haste\nWhenever this creature attacks or becomes the target of a spell, create a Treasure token.\nTreasures you control have "{T}, Sacrifice this artifact: Add two mana of any one color."';
const WORLD_TREE_TEXT = 'This land enters tapped.\n{T}: Add {G}.\nAs long as you control six or more lands, lands you control have "{T}: Add one mana of any color."\n{W}{W}{U}{U}{B}{B}{R}{R}{G}{G}, {T}, Sacrifice this land: Search your library for any number of God cards, put them onto the battlefield, then shuffle.';

const rite = (owner) => perm(owner, 'rite', 'Cryptolith Rite', 'Enchantment', { rulesText: RITE_TEXT, manaCost: '{1}{G}', cmc: 2 });
const vitality = (owner) => perm(owner, 'vitality', 'Enduring Vitality', 'Enchantment Creature — Elk Glimmer', { rulesText: VITALITY_TEXT, manaCost: '{1}{G}{G}', cmc: 3, power: '2', toughness: '2', keywords: ['Vigilance'] });
const rishkar = (owner) => perm(owner, 'rishkar', 'Rishkar, Peema Renegade', 'Legendary Creature — Elf Druid', { rulesText: RISHKAR_TEXT, manaCost: '{2}{G}', cmc: 3, power: '2', toughness: '2' });
const jaheira = (owner) => perm(owner, 'jaheira', 'Jaheira, Friend of the Forest', 'Legendary Creature — Human Elf Druid', { rulesText: JAHEIRA_TEXT, manaCost: '{2}{G}', cmc: 3, power: '2', toughness: '2' });
const goldspan = (owner) => perm(owner, 'goldspan', 'Goldspan Dragon', 'Creature — Dragon', { rulesText: GOLDSPAN_TEXT, manaCost: '{3}{R}{R}', cmc: 5, power: '4', toughness: '4', keywords: ['Flying', 'Haste'] });
const worldTree = (owner) => perm(owner, 'tree', 'The World Tree', 'Land', { rulesText: WORLD_TREE_TEXT, manaCost: '', cmc: 0 });
const treasure = (owner, id) => perm(owner, id, 'Treasure', 'Token Artifact — Treasure', { rulesText: '{T}, Sacrifice this artifact: Add one mana of any color.', isToken: true });
const soldier = (owner, id) => perm(owner, id, 'Soldier', 'Token Creature — Soldier', { power: '1', toughness: '1', isToken: true });

const colorsOf = (production) => (production?.options || []).map(o => Object.entries(o.bundle).filter(([, n]) => n > 0).map(([c, n]) => `${c}${n}`).join('')).sort();
const ctxFor = (s, side) => ({ battlefield: s[`${side}Battlefield`], staticsMap: computeStatics(s) });

describe('the sentence reader', () => {
  it('reads the four printed forms, with or without their closing punctuation', () => {
    expect(manaGrantOf('Creatures you control have "{T}: Add one mana of any color."')).toEqual({ subject: 'creatures', line: '{T}: Add one mana of any color.' });
    expect(manaGrantOf('Creatures you control have "{T}: Add one mana of any color')).toEqual({ subject: 'creatures', line: '{T}: Add one mana of any color.' });
    expect(manaGrantOf('Tokens you control have "{T}: Add {G}')).toEqual({ subject: 'tokens', line: '{T}: Add {G}.' });
    expect(manaGrantOf('Treasures you control have "{T}, Sacrifice this artifact: Add two mana of any one color')).toEqual({ subject: 'treasures', line: '{T}, Sacrifice this artifact: Add two mana of any one color.' });
    expect(manaGrantOf('Each creature you control with a counter on it has "{T}: Add {G}')).toEqual({ subject: 'creatureWithCounter', line: '{T}: Add {G}.' });
    expect(manaGrantOf('lands you control have "{T}: Add one mana of any color."')).toEqual({ subject: 'lands', line: '{T}: Add one mana of any color.' });
  });
  it('refuses a keyword grant, a quoted trigger, and a quote that is not a mana ability', () => {
    expect(manaGrantOf('Creatures you control have flying')).toBeNull();
    expect(manaGrantOf('Creatures you control have "Whenever this creature attacks, draw a card."')).toBeNull();
    expect(manaGrantOf('Creatures you control have "{2}, {T}: Draw a card."')).toBeNull();
    expect(manaGrantOf('Creatures your opponents control have "{T}: Add {G}."')).toBeNull();
  });
  it('the six cards own their sentence, clause by clause', () => {
    for (const card of [rite('player'), vitality('player'), rishkar('player'), jaheira('player'), goldspan('player'), worldTree('player')]) expect(ownsStaticGrant(card), card.name).toBe(true);
    expect(staticClauseServed(rite('player'), RITE_TEXT)).toBe(true);
    expect(staticClauseServed(worldTree('player'), 'As long as you control six or more lands, lands you control have "{T}: Add one mana of any color."')).toBe(true);
    expect(staticClauseServed(worldTree('player'), 'This land enters tapped.')).toBe(false);
  });
});

describe('Cryptolith Rite and Enduring Vitality', () => {
  it('my creatures tap for any colour with the map; a summoning-sick one is not a usable source; the opponent\'s never', () => {
    const s = twoSeatState();
    s.playerBattlefield = [rite('player'), bear('player', 'b1'), bear('player', 'b2', { summoningSickness: true })];
    s.aiBattlefield = [bear('ai', 'theirs')];
    const ctx = ctxFor(s, 'player');
    expect(colorsOf(getManaProduction(s.playerBattlefield[1], ctx))).toEqual(['B1', 'G1', 'R1', 'U1', 'W1']);
    expect(getManaProduction(s.playerBattlefield[1], ctx).usableWhileSick).toBe(false);
    expect(isUsableManaSource(s.playerBattlefield[1], ctx)).toBe(true);
    expect(isUsableManaSource(s.playerBattlefield[2], ctx)).toBe(false);
    expect(getManaProduction(s.aiBattlefield[0], { battlefield: s.aiBattlefield, staticsMap: ctx.staticsMap })).toBeNull();
    expect(getManaProduction(s.playerBattlefield[1], {})).toBeNull();
    // The Rite itself is not a creature and taps for nothing.
    expect(getManaProduction(s.playerBattlefield[0], ctx)).toBeNull();
  });
  it('the solver pays {W}{U} off two green bears under the Rite, and Enduring Vitality grants itself', () => {
    const s = twoSeatState();
    s.playerBattlefield = [rite('player'), bear('player', 'b1'), bear('player', 'b2')];
    const pay = solveManaPayment(parseManaCost('{W}{U}'), {}, s.playerBattlefield, 0, ctxFor(s, 'player'));
    expect(pay.ok).toBe(true);
    expect(pay.tapPlan.map(t => t.instanceId).sort()).toEqual(['player_b1', 'player_b2']);
    const v = twoSeatState(); v.playerBattlefield = [vitality('player')];
    expect(colorsOf(getManaProduction(v.playerBattlefield[0], ctxFor(v, 'player')))).toEqual(['B1', 'G1', 'R1', 'U1', 'W1']);
  });
});

describe('Rishkar, Jaheira and Goldspan Dragon', () => {
  it('Rishkar: a creature with a counter taps for {G}; one without does not', () => {
    const s = twoSeatState();
    s.playerBattlefield = [rishkar('player', { counters: { '+1/+1': 1 } }), bear('player', 'marked', { counters: { '+1/+1': 1 } }), bear('player', 'plain')];
    const ctx = ctxFor(s, 'player');
    expect(colorsOf(getManaProduction(s.playerBattlefield[1], ctx))).toEqual(['G1']);
    expect(getManaProduction(s.playerBattlefield[2], ctx)).toBeNull();
  });
  it('Jaheira: a creature token taps for {G}; a nontoken creature does not; a Treasure gains the tap beside its own line', () => {
    const s = twoSeatState();
    s.playerBattlefield = [jaheira('player'), soldier('player', 't1'), bear('player', 'real'), treasure('player', 'tr1')];
    const ctx = ctxFor(s, 'player');
    expect(colorsOf(getManaProduction(s.playerBattlefield[1], ctx))).toEqual(['G1']);
    expect(getManaProduction(s.playerBattlefield[2], ctx)).toBeNull();
    const tr = getManaProduction(s.playerBattlefield[3], { ...ctx, allowTokenSelfSac: true });
    expect(tr.options.some(o => o.bundle.G === 1 && !o.sacrifice)).toBe(true);
    expect(tr.options.filter(o => o.sacrifice)).toHaveLength(5);
  });
  it('Goldspan Dragon: a Treasure sacrifices for two of one colour, and the solver pays {R}{R} with one', () => {
    const s = twoSeatState();
    s.playerBattlefield = [goldspan('player'), treasure('player', 'tr1')];
    const ctx = { ...ctxFor(s, 'player'), allowTokenSelfSac: true };
    const tr = getManaProduction(s.playerBattlefield[1], ctx);
    expect(tr.options.filter(o => o.sacrifice && o.bundle.R === 2)).toHaveLength(1);
    expect(tr.options.filter(o => o.sacrifice && o.bundle.R === 1)).toHaveLength(1);
    const pay = solveManaPayment(parseManaCost('{R}{R}'), {}, s.playerBattlefield, 0, ctx);
    expect(pay.ok).toBe(true);
    expect(pay.tapPlan.map(t => t.instanceId)).toEqual(['player_tr1']);
    // Without the Dragon a Treasure is one mana, and {R}{R} is out of reach.
    const alone = twoSeatState(); alone.playerBattlefield = [treasure('player', 'tr1')];
    expect(solveManaPayment(parseManaCost('{R}{R}'), {}, alone.playerBattlefield, 0, { ...ctxFor(alone, 'player'), allowTokenSelfSac: true }).ok).toBe(false);
  });
});

describe('The World Tree', () => {
  const board = (n) => {
    const s = twoSeatState();
    s.playerBattlefield = [worldTree('player'), ...Array.from({ length: n - 1 }, (_, i) => basic('player', `sw${i}`, 'Swamp', 'B'))];
    s.aiBattlefield = [basic('ai', 'is', 'Island', 'U')];
    return s;
  };
  it('with six lands every land of mine taps for any colour; with five only its printed colour; the opponent\'s never', () => {
    const six = board(6);
    const ctx = ctxFor(six, 'player');
    expect(colorsOf(getManaProduction(six.playerBattlefield[1], ctx))).toEqual(['B1', 'G1', 'R1', 'U1', 'W1']);
    expect(colorsOf(getManaProduction(six.playerBattlefield[0], ctx))).toEqual(['B1', 'G1', 'R1', 'U1', 'W1']);
    expect(getManaProduction(six.aiBattlefield[0], { battlefield: six.aiBattlefield, staticsMap: ctx.staticsMap }).options).toHaveLength(1);
    const five = board(5);
    expect(colorsOf(getManaProduction(five.playerBattlefield[1], ctxFor(five, 'player')))).toEqual(['B1']);
    expect(colorsOf(getManaProduction(five.playerBattlefield[0], ctxFor(five, 'player')))).toEqual(['G1']);
  });
});
