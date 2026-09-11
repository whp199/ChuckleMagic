// EDHREC top-1000 — the token-creation replacements beyond the doublers:
// Ojer Taq ("three times that many" CREATURE tokens), Xorn ("those tokens plus
// an additional Treasure token"), Peregrin Took ("those tokens plus an
// additional Food token" beside ANY tokens) and Academy Manufactor ("instead
// create one of each"). The first two ride replaceMutation's amount arm with
// a recipe filter; the last two change the LIST of recipes one event mints,
// which replaceTokenRecipes expresses for the whole batch at once.
//
// Every oracle string below is real Scryfall text.

import { describe, it, expect } from 'vitest';
import { applyMutations } from '../mutations';
import { collectReplacements, replaceTokenRecipes, hasReplacementEffect, tokenRecipeMatches } from '../replacements';
import { twoSeatState, fourSeatState, perm } from './deckd.fixture';

const OJER_TAQ = 'Vigilance\nIf one or more creature tokens would be created under your control, three times that many of those tokens are created instead.\nWhen Ojer Taq dies, return it to the battlefield tapped and transformed under its owner\'s control.';
const XORN = 'If you would create one or more Treasure tokens, instead create those tokens plus an additional Treasure token.';
const PEREGRIN = 'If one or more tokens would be created under your control, those tokens plus an additional Food token are created instead. (It\'s an artifact with "{2}, {T}, Sacrifice this token: You gain 3 life.")\nSacrifice three Foods: Draw a card.';
const MANUFACTOR = 'If you would create a Clue, Food, or Treasure token, instead create one of each.';
const DOUBLING = 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\nIf an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.';

const ojerTaq = (owner) => perm(owner, 'ojer', 'Ojer Taq, Deepest Foundation', 'Legendary Creature — God', { rulesText: OJER_TAQ, manaCost: '{4}{W}{W}', cmc: 6, power: '4', toughness: '4' });
const xorn = (owner, id = 'xorn') => perm(owner, id, 'Xorn', 'Creature — Elemental', { rulesText: XORN, manaCost: '{2}{R}', cmc: 3, power: '3', toughness: '2' });
const peregrin = (owner, id = 'took') => perm(owner, id, 'Peregrin Took', 'Legendary Creature — Halfling Citizen', { rulesText: PEREGRIN, manaCost: '{2}{G}', cmc: 3, power: '1', toughness: '3' });
const manufactor = (owner, id = 'manufactor') => perm(owner, id, 'Academy Manufactor', 'Artifact Creature — Assembly-Worker', { rulesText: MANUFACTOR, manaCost: '{3}', cmc: 3, power: '1', toughness: '1' });
const doubling = (owner) => perm(owner, 'ds', 'Doubling Season', 'Enchantment', { rulesText: DOUBLING, manaCost: '{4}{G}', cmc: 5 });

const treasure = (controller, amount = 1) => ({ type: 'CREATE_TOKEN', controller, amount, name: 'Treasure Token', typeLine: 'Token Artifact — Treasure', power: null, toughness: null, color: null });
const clue = (controller, amount = 1) => ({ type: 'CREATE_TOKEN', controller, amount, name: 'Clue Token', typeLine: 'Token Artifact — Clue', power: null, toughness: null, color: null });
const goat = (controller, amount = 1) => ({ type: 'CREATE_TOKEN', controller, amount, name: 'Goat Token', typeLine: 'Token Creature — Goat', power: '0', toughness: '1', color: 'white' });
const tokensOf = (s, side) => (s[`${side}Battlefield`] || []).filter(c => c.isToken).map(c => c.name.replace(/ Token$/, '')).sort();
const mint = (s, muts, side = 'player') => applyMutations(s, muts, side, { tokensData: {} });

describe('the sentence readers', () => {
  it('own their four sentences, and the doublers stay the doublers', () => {
    for (const card of [ojerTaq('player'), xorn('player'), peregrin('player'), manufactor('player')]) expect(hasReplacementEffect(card), card.name).toBe(true);
    const s = twoSeatState(); s.playerBattlefield = [ojerTaq('player'), xorn('player'), peregrin('player'), manufactor('player')];
    expect(collectReplacements(s).filter(r => r.event === 'token').map(r => [r.source, r.mode, r.filter || r.extraName || r.factor])).toEqual([
      ['Ojer Taq, Deepest Foundation', 'multiply', 'creature'], ['Xorn', 'add', 'treasure'], ['Peregrin Took', 'extra', 'Food'], ['Academy Manufactor', 'oneOfEach', undefined]
    ]);
    expect(tokenRecipeMatches('creature', goat('player'))).toBe(true);
    expect(tokenRecipeMatches('creature', treasure('player'))).toBe(false);
    expect(tokenRecipeMatches('treasure', treasure('player'))).toBe(true);
    expect(tokenRecipeMatches(null, treasure('player'))).toBe(true);
  });
});

describe('Ojer Taq and Xorn — the amount arm with a filter', () => {
  it('Ojer Taq triples creature tokens and leaves artifact tokens alone; under Doubling Season six', () => {
    const s = twoSeatState(); s.playerBattlefield = [ojerTaq('player')];
    expect(tokensOf(mint(s, [goat('player', 2)]), 'player')).toEqual(['Goat', 'Goat', 'Goat', 'Goat', 'Goat', 'Goat']);
    expect(tokensOf(mint(s, [treasure('player')]), 'player')).toEqual(['Treasure']);
    const both = twoSeatState(); both.playerBattlefield = [ojerTaq('player'), doubling('player')];
    expect(tokensOf(mint(both, [goat('player')]), 'player')).toHaveLength(6);
    // The opponent's Goats are not Ojer Taq's business.
    expect(tokensOf(mint(s, [goat('ai')], 'ai'), 'ai')).toEqual(['Goat']);
  });
  it('Xorn adds one Treasure to any Treasure creation, two Xorns two, and touches no other token', () => {
    const s = twoSeatState(); s.playerBattlefield = [xorn('player')];
    expect(tokensOf(mint(s, [treasure('player')]), 'player')).toEqual(['Treasure', 'Treasure']);
    expect(tokensOf(mint(s, [treasure('player', 3)]), 'player')).toHaveLength(4);
    expect(tokensOf(mint(s, [clue('player')]), 'player')).toEqual(['Clue']);
    expect(tokensOf(mint(s, [goat('player')]), 'player')).toEqual(['Goat']);
    const two = twoSeatState(); two.playerBattlefield = [xorn('player', 'x1'), xorn('player', 'x2')];
    expect(tokensOf(mint(two, [treasure('player')]), 'player')).toHaveLength(3);
    const log = mint(s, [treasure('player')]).logHistory.join('\n');
    expect(log).toMatch(/\[Replacement\] "Xorn": 1 token becomes 2\./);
  });
});

describe('Peregrin Took and Academy Manufactor — the list arm', () => {
  it('Peregrin Took: one Food beside any tokens, once per event, never beside its own Food', () => {
    const s = twoSeatState(); s.playerBattlefield = [peregrin('player')];
    expect(tokensOf(mint(s, [goat('player')]), 'player')).toEqual(['Food', 'Goat']);
    // One EVENT minting two recipes (a batch) is one Food; two separate
    // creations are two events, and each gets its own.
    expect(tokensOf(mint(s, [{ type: 'CREATE_TOKEN_BATCH', tokens: [goat('player', 2), clue('player')] }]), 'player')).toEqual(['Clue', 'Food', 'Goat', 'Goat']);
    expect(tokensOf(mint(s, [goat('player'), clue('player')]), 'player')).toEqual(['Clue', 'Food', 'Food', 'Goat']);
    expect(tokensOf(mint(s, [{ ...goat('player'), amount: 0 }]), 'player')).toEqual([]);
    expect(tokensOf(mint(s, [goat('ai')], 'ai'), 'ai')).toEqual(['Goat']);
    const log = mint(s, [goat('player')]).logHistory.join('\n');
    expect(log).toMatch(/\[Replacement\] "Peregrin Took": an additional Food token is created beside them\./);
  });
  it('two Tooks give two Foods; under Doubling Season the Food doubles too', () => {
    const two = twoSeatState(); two.playerBattlefield = [peregrin('player', 't1'), peregrin('player', 't2')];
    expect(tokensOf(mint(two, [goat('player')]), 'player')).toEqual(['Food', 'Food', 'Goat']);
    const ds = twoSeatState(); ds.playerBattlefield = [peregrin('player'), doubling('player')];
    expect(tokensOf(mint(ds, [goat('player')]), 'player')).toEqual(['Food', 'Food', 'Goat', 'Goat']);
  });
  it('Academy Manufactor: a Clue becomes a Clue, a Food and a Treasure; two of them, three of each; a Goat is untouched', () => {
    const s = twoSeatState(); s.playerBattlefield = [manufactor('player')];
    expect(tokensOf(mint(s, [clue('player')]), 'player')).toEqual(['Clue', 'Food', 'Treasure']);
    expect(tokensOf(mint(s, [treasure('player', 2)]), 'player')).toEqual(['Clue', 'Clue', 'Food', 'Food', 'Treasure', 'Treasure']);
    expect(tokensOf(mint(s, [goat('player')]), 'player')).toEqual(['Goat']);
    const two = twoSeatState(); two.playerBattlefield = [manufactor('player', 'm1'), manufactor('player', 'm2')];
    expect(tokensOf(mint(two, [clue('player')]), 'player')).toEqual(['Clue', 'Clue', 'Clue', 'Food', 'Food', 'Food', 'Treasure', 'Treasure', 'Treasure']);
    const minted = mint(s, [clue('player')]);
    expect(minted.playerBattlefield.find(c => c.name === 'Food Token').rulesText).toMatch(/gain 3 life/);
    expect(minted.playerBattlefield.find(c => c.name === 'Treasure Token').rulesText).toMatch(/Add one mana of any color/);
    expect(minted.logHistory.join('\n')).toMatch(/\[Replacement\] "Academy Manufactor": 1 "Clue Token" token becomes that many Clue, Food and Treasure tokens instead\./);
  });
  it('Manufactor then Xorn: the Treasure it makes gets Xorn\'s extra; Took adds one Food beside the set', () => {
    const s = twoSeatState(); s.playerBattlefield = [manufactor('player'), xorn('player'), peregrin('player')];
    expect(tokensOf(mint(s, [clue('player')]), 'player')).toEqual(['Clue', 'Food', 'Food', 'Treasure', 'Treasure']);
  });
  it('the batch reader answers for the whole event, side by side', () => {
    const s = fourSeatState(); s.ai2Battlefield = [peregrin('ai2')]; s.ai3Battlefield = [xorn('ai3')];
    const r = replaceTokenRecipes(s, [goat('ai2'), treasure('ai3'), treasure('player')]);
    expect(r.recipes.map(x => [x.controller, x.name, x.amount])).toEqual([['ai2', 'Goat Token', 1], ['ai3', 'Treasure Token', 2], ['player', 'Treasure Token', 1], ['ai2', 'Food Token', 1]]);
    const minted = applyMutations(s, [goat('ai2'), treasure('ai3'), treasure('player')], 'ai2', { tokensData: {} });
    expect(tokensOf(minted, 'ai2')).toEqual(['Food', 'Goat']);
    expect(tokensOf(minted, 'ai3')).toEqual(['Treasure', 'Treasure']);
    expect(tokensOf(minted, 'player')).toEqual(['Treasure']);
  });
});
