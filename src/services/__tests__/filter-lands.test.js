// The ten filter lands ("{U/R}, {T}: Add {U}{U}, {U}{R}, or {R}{R}.") take one
// mana of either colour and give two (0.101.0). Before, the two came for
// nothing.
import { describe, it, expect } from 'vitest';
import { getManaProduction, parseManaCost, solveManaPayment } from '../rules';

let n = 0;
const land = (name, rulesText, typeLine = 'Land') => ({ instanceId: `fl${n += 1}`, name, typeLine, rulesText, tapped: false });
const basic = (name) => land(name, '', `Basic Land — ${name}`);
const filter = (name, a, b) => land(name, `{T}: Add {C}.\n{${a}/${b}}, {T}: Add {${a}}{${a}}, {${a}}{${b}}, or {${b}}{${b}}.`);
const bluffs = () => filter('Cascade Bluffs', 'U', 'R');
const gate = () => filter('Mystic Gate', 'W', 'U');
const empty = { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 };
const pay = (manaCost, lands, pool = {}) => {
  const paid = solveManaPayment(parseManaCost(manaCost), { ...empty, ...pool }, lands);
  return paid.ok ? paid : null;
};
const tapped = (paid) => paid && paid.tapPlan.map(one => one.name).sort();

describe('a filter land', () => {
  it('gives colourless for nothing, and two coloured for one', () => {
    const made = getManaProduction(bluffs()).options.map(o => [Object.entries(o.bundle).flatMap(([color, count]) => Array(count).fill(color)).join(''), o.cost]);
    expect(made).toEqual([['C', 0], ['UU', 1], ['UR', 1], ['RR', 1]]);
  });

  it('casts nothing coloured on its own, nor beside another of its kind', () => {
    expect(pay('{U}{R}', [bluffs()])).toBeNull();
    expect(pay('{U}{U}{R}{R}', [bluffs(), bluffs()])).toBeNull();
    expect(tapped(pay('{1}', [bluffs()]))).toEqual(['Cascade Bluffs']);
  });

  it.each([['Island', true], ['Mountain', true], ['Forest', false], ['Wastes', false]])('with %s: %s', (name, can) => {
    const other = name === 'Wastes' ? land('Wastes', '{T}: Add {C}.', 'Basic Land') : basic(name);
    expect(tapped(pay('{R}{R}', [bluffs(), other]))).toEqual(can ? ['Cascade Bluffs', name] : null);
  });

  it('takes its one mana from the pool, if the colour is right', () => {
    expect(pay('{U}{U}', [bluffs()], { R: 1 })).toMatchObject({ poolSpend: { R: 1 } });
    expect(pay('{U}{U}', [bluffs()], { G: 1 })).toBeNull();
  });

  it('may be fed by another filter land, in whichever order they lie', () => {
    for (const lands of [[bluffs(), gate(), basic('Plains')], [gate(), bluffs(), basic('Plains')]]) {
      expect(tapped(pay('{U}{R}{R}', lands))).toEqual(['Cascade Bluffs', 'Mystic Gate', 'Plains']);
    }
  });

  it('leaves every land alone that the spell does not need', () => {
    const islands = Array.from({ length: 5 }, () => basic('Island'));
    expect(tapped(pay('{R}', [bluffs(), ...islands, basic('Forest')]))).toEqual(['Cascade Bluffs', 'Island']);
    expect(tapped(pay('{R}', [bluffs(), ...islands, basic('Mountain')]))).toEqual(['Mountain']);
    const signet = land('Izzet Signet', '{1}, {T}: Add {U}{R}.', 'Artifact');
    expect(tapped(pay('{U}{R}', [signet, ...islands, basic('Mountain')]))).toEqual(['Island', 'Mountain']);
  });

  it('finds the order in which a Signet makes the colour a filter land asks for', () => {
    const board = () => [basic('Mountain'), land('Wastes', '', 'Basic Land'), land('Izzet Signet', '{1}, {T}: Add {U}{R}.', 'Artifact'), bluffs()];
    const wastes = board(); wastes[1].rulesText = '{T}: Add {C}.';
    expect(tapped(pay('{R}{R}{R}{R}', wastes))).toEqual(['Cascade Bluffs', 'Izzet Signet', 'Mountain', 'Wastes']);
  });

  it('leaves over only mana the payment could not have used', () => {
    const valley = land('Mossfire Valley', '{1}, {T}: Add {R}{G}.');
    const pool = { U: 2, G: 2 }, paid = pay('{B/G}{W}', [valley, filter('Wooded Bastion', 'G', 'W')], pool);
    const left = Object.fromEntries(Object.keys(empty).map(color => [color, (pool[color] || 0) - paid.poolSpend[color] + paid.leftover[color]]));
    expect(left).toEqual({ ...empty, U: 2, G: 1 });
  });
});
