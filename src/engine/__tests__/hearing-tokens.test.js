// Every token a trigger names, with the ability it was given, and who "each of
// your opponents" and "its controller" are.
import { describe, it, expect } from 'vitest';
import { card, table, cast, raise, declare, settle } from './hearing-cards';
import { compileAbilities, toMutations } from '../abilities';
import { applyMutations } from '../mutations';

const tokens = (state, seat = 'ai') => state[`${seat}Battlefield`].filter(c => c.isToken).map(c => c.name.replace(/ Token$/, '')).sort();

describe('Farmer Cotton: "X Halfling creature tokens and X Food tokens"', () => {
  it.each([[2, ['Food', 'Food', 'Halfling', 'Halfling']], [0, []]])('cast for X = %i', (xValue, made) => {
    const c = card('Farmer Cotton', 'ai', { xValue, castXValue: xValue });
    const s = settle(cast(table(), c, 'ai', { xValue }));
    expect(tokens(s)).toEqual(made);
  });
});

describe('Ocelot Pride: a copy of each token only with the city\'s blessing', () => {
  const end = (over = {}) => settle(raise(table({ aiBattlefield: [card('Ocelot Pride')], lifeGainedThisTurn: { player: 0, ai: 3 }, ...over }), 'endStep', null));
  it('without it one Cat, with it two, with no life gained none', () => {
    expect(tokens(end())).toEqual(['Cat']);
    const ten = Array.from({ length: 10 }, () => card('Island'));
    expect(tokens(end({ aiBattlefield: [card('Ocelot Pride'), ...ten] }))).toEqual(['Cat', 'Cat']);
    expect(tokens(end({ lifeGainedThisTurn: { player: 3, ai: 0 } }))).toEqual([]);
  });
});

describe('Aurelia, the Law Above: "each of your opponents"', () => {
  const attack = n => { const aurelia = card('Aurelia, the Law Above'), others = Array.from({ length: n - 1 }, () => card('Grizzly Bears'));
    return settle(declare(table({ aiBattlefield: [aurelia, ...others], aiLibrary: [card('Island'), card('Island')] }), [aurelia, ...others])); };
  it.each([[2, [40, 40, 0]], [4, [40, 40, 1]], [5, [37, 43, 1]]])('%i attackers', (n, [theirs, mine, drawn]) => {
    const s = attack(n);
    expect([s.playerLife, s.aiLife, s.aiHand.length]).toEqual([theirs, mine, drawn]);
  });
});

describe('Cityscape Leveler: "up to one target"', () => {
  it('with nothing to destroy nobody gets a Powerstone', () => {
    const s = settle(cast(table(), card('Cityscape Leveler')));
    expect([tokens(s), tokens(s, 'player')]).toEqual([[], []]);
  });
  it('the controller of what was destroyed gets it', () => {
    const s = settle(cast(table({ playerBattlefield: [card('Darksteel Relic', 'player', { rulesText: '' })] }), card('Cityscape Leveler')));
    expect([tokens(s), tokens(s, 'player')]).toEqual([[], ['Powerstone']]);
  });
});

describe('a token made with a quoted ability', () => {
  it('Ajani\'s Pridemate has its own name and grows when its controller gains life', () => {
    const ajani = card('Ajani, Strength of the Pride'), ability = compileAbilities(ajani).find(a => /Pridemate/.test(a.raw));
    const made = applyMutations(table({ aiBattlefield: [ajani] }), toMutations(ability, { controller: 'ai', sourceCard: ajani, state: table() }), 'ai', {});
    expect(tokens(made)).toEqual(['Ajani\'s Pridemate']);
    const grown = settle(applyMutations(made, [{ type: 'CHANGE_LIFE', target: 'ai', amount: 1 }], 'ai', { forceStackTriggers: true }));
    expect(grown.aiBattlefield.find(c => c.isToken).counters['+1/+1']).toBe(1);
  });
});
