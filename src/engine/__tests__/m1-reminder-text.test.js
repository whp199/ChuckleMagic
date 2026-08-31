// 0.6.7 M1 — reminder text is not an ability.
//
// CR 207.2: reminder text is italicised, parenthesised, and has no rules
// meaning. The compiler was minting abilities out of it, because a line that is
// ENTIRELY parenthesised gets unwrapped rather than dropped — and it has to be,
// since that is how Scryfall prints a land's real mana ability:
//
//     ({T}: Add {B} or {G}.)
//
// Measured across the seven presets: THIRTEEN distinct wholly-parenthesised
// lines, and the split is total — eleven are mana abilities on basics and duals,
// two are reminder text, and the two are the Class and Saga lines.
//
// The discriminator is what a parenthesised ABILITY always has and reminder text
// never does: a cost separator or a mana symbol. Deliberately the conservative
// test, because the error directions are not equal — a reminder wrongly kept is
// one dead row in a measure, a real ability wrongly dropped is a card that
// silently does less.
//
// It matters more since 0.6.5: both sentences describe machinery the engine now
// implements (K3 levels, K4 lore counters), so counting them as abilities the
// card FAILS to execute was doubly wrong, and the enactor was being handed
// "Gain the next level as a sorcery" as something to resolve.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { stripReminder, compileAbilities } from '../abilities';

const card = (name, typeLine, rulesText) => ({
  instanceId: 'm1', owner: 'player', name, typeLine, rulesText,
  manaCost: '{R}', cmc: 1, counters: 0
});

describe('M1 — a wholly-parenthesised line', () => {
  it('is DROPPED when it is reminder text (Class)', () => {
    expect(stripReminder('(Gain the next level as a sorcery to add its ability.)')).toBe('');
  });

  it('is DROPPED when it is reminder text (Saga)', () => {
    expect(stripReminder('(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)'))
      .toBe('');
  });

  it('is KEPT when it is a real mana ability — every basic and dual depends on it', () => {
    expect(stripReminder('({T}: Add {B} or {G}.)')).toBe('{T}: Add {B} or {G}.');
    expect(stripReminder('({T}: Add {W}.)')).toBe('{T}: Add {W}.');
  });

  it('keeps anything ability-shaped, because the error directions are not equal', () => {
    // A colon OR a mana symbol is enough. Nothing ability-shaped is dropped.
    expect(stripReminder('(Sacrifice a creature: Draw a card.)')).toBe('Sacrifice a creature: Draw a card.');
    expect(stripReminder('(Add {C}.)')).toBe('Add {C}.');
  });

  it('still strips reminder that TRAILS real text, as it always did', () => {
    expect(stripReminder("Flying (This creature can't be blocked except by creatures with flying or reach.)"))
      .toBe('Flying');
  });
});

describe('M1 — what the cards compile to now', () => {
  const BARBARIAN = '(Gain the next level as a sorcery to add its ability.)\n{1}{R}: Level 2\nWhenever you attack, target attacking creature gets +1/+0 until end of turn for each level this Class has.';
  const KIORA = '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI — Create an 8/8 blue Kraken creature token with hexproof.';
  const SWAMP = '({T}: Add {B}.)';

  it('a Class no longer carries its reminder as an ability', () => {
    const raws = compileAbilities(card('Barbarian Class', 'Enchantment — Class', BARBARIAN)).map(a => a.raw);
    expect(raws.some(r => /Gain the next level/.test(r))).toBe(false);
    expect(raws.length).toBe(2);
  });

  it('a Saga no longer carries its reminder as an ability', () => {
    const raws = compileAbilities(card('Kiora Bests the Sea God', 'Enchantment — Saga', KIORA)).map(a => a.raw);
    expect(raws.some(r => /add a lore counter/.test(r))).toBe(false);
    expect(raws.length).toBe(1);
  });

  it('a basic land still has its mana ability — the case this test exists to protect', () => {
    const abilities = compileAbilities(card('Swamp', 'Basic Land — Swamp', SWAMP));
    expect(abilities).toHaveLength(1);
    expect(abilities[0].kind).toBe('mana');
  });
});
