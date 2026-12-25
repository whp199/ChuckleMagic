// A line nobody reads that only makes a spell cheaper, or castable at more times, takes nothing from the spell itself: at
// its printed cost and at its own time it does all it says (CR 601.2f, 601.3b). The line stays counted as unread.
import { it, expect } from 'vitest';
import { table, card, cast, activate, names, act, has, life, allowed } from './r2-rest.fixture';
import { viewFor } from '../mirror';
import { compileAbilities, manaCostOf } from '../abilities';
import { selfCostReductionFor } from '../statics';
import { servedLines } from './r2-rest-report.fixture';

const board = (name, more = {}) => table({ ai: { hand: [name], gy: ['Hill Giant', 'Shock'], bf: ['Forest'], lib: ['Forest', 'Plains', 'Shock'], ...more }, ai2: { bf: ['Craw Wurm'] } });

it.each(['Graveyard Shift', 'No One Left Behind', "Edgar's Awakening"])('%s returns the creature card', name => {
  const s = board(name), after = cast(s, name, { targets: [s.aiGraveyard[0].instanceId] });
  expect(after.unread).toBeUndefined();
  expect(names(after, 'ai', 'Battlefield')).toEqual(['Forest', 'Hill Giant']);
});

it('Path of the Animist fetches its lands; there is no planar deck to vote about (CR 901.3)', () => {
  const after = cast(board('Path of the Animist'), 'Path of the Animist');
  expect(after.unread).toBeUndefined();
  expect(names(after, 'ai', 'Battlefield')).toEqual(['Forest', 'Forest', 'Plains']);
});

it('but an instruction the spell carries out itself is no side line', () => {
  for (const name of ['Vigor Mortis', 'Dose of Dawnglow']) {
    const s = board(name);
    expect(cast(s, name, { targets: [s.aiGraveyard[0].instanceId] }).unread).toBe(name);
  }
});

it('and the line itself is still told as unread', () => {
  expect(servedLines('No One Left Behind')).toEqual([false, true]);
  expect(servedLines('Path of the Animist')).toEqual([true, false]);
});

it('"This ability costs {1} less to activate for each quest counter on this enchantment"', () => {
  const costOf = (name, counters, more = {}) => {
    const s = table({ ai: { bf: [name], ...more } }), c = s.aiBattlefield[0];
    c.counters = counters;
    return manaCostOf(compileAbilities(c).find(a => a.kind === 'activated'), s, 'ai').generic;
  };
  expect([0, 3, 9].map(n => costOf('Quest for the Necropolis', { quest: n }))).toEqual([5, 2, 0]);
  expect(costOf('Quest for the Necropolis', { charge: 3 })).toBe(5);
  expect(costOf('Diary of Dreams', { page: 2 })).toBe(3);
  expect(costOf('Nemesis of Mortals', {}, { gy: ['Hill Giant', 'Shock', 'Craw Wurm'] })).toBe(5);
  const s = table({ ai: { bf: ['Quest for the Necropolis'], gy: ['Hill Giant'] } });
  const after = activate(s, 'Quest for the Necropolis', /Sacrifice/, { targets: [s.aiGraveyard[0].instanceId] });
  expect(names(after, 'ai', 'Battlefield')).toEqual(['Hill Giant']);
});

it('"reveal a Dinosaur card from your hand or pay {1}": the card is in the hand, not on the table (CR 601.2b, 701.16a)', () => {
  const choose = (s, i) => ({ type: 'CAST_SPELL', cardId: viewFor(s, 'ai').aiHand[0].instanceId, additionalCostChoices: [i] });
  const none = board('Thunderherd Migration', { bf: ['Colossal Dreadmaw'] });
  expect([allowed(none, choose(none, 0)), allowed(none, choose(none, 1))]).toEqual([false, true]);
  const s = board('Thunderherd Migration', { hand: ['Thunderherd Migration', 'Colossal Dreadmaw'] });
  const [shown, paid] = [0, 1].map(i => act(s, choose(s, i)));
  const spent = after => Object.values(s.aiManaPool).reduce((n, v) => n + v, 0) - Object.values(after.aiManaPool).reduce((n, v) => n + v, 0);
  expect([spent(shown), spent(paid)]).toEqual([2, 3]);
  expect(names(shown, 'ai', 'Hand')).toEqual(['Colossal Dreadmaw']);
});

it('Vengeful Possession: the creature is taken, whether or not a card is discarded for another', () => {
  const s = hand => table({ ai: { hand: ['Vengeful Possession', ...hand], lib: ['Shock'] }, ai2: { bf: ['Craw Wurm'] } });
  for (const [hand, left] of [[['Forest'], ['Shock']], [[], []]]) {
    const before = s(hand), after = cast(before, 'Vengeful Possession', { targets: [before.ai2Battlefield[0].instanceId] });
    expect(names(after, 'ai', 'Battlefield')).toEqual(['Craw Wurm']);
    expect(has(after, after.aiBattlefield[0], 'haste')).toBe(true);
    expect(names(after, 'ai', 'Hand')).toEqual(left);
  }
});

it('Evil Twin destroys only a creature of its own name', () => {
  const twin = card('Hill Giant', 'ai', { rulesText: '{U}{B}, {T}: Destroy target creature with the same name as this creature.' });
  const s = table({ ai: { bf: [twin] }, ai2: { bf: ['Hill Giant', 'Craw Wurm'] } }), [same, other] = s.ai2Battlefield;
  expect(names(activate(s, 'Hill Giant', /Destroy/, { targets: [same.instanceId] }), 'ai2', 'Battlefield')).toEqual(['Craw Wurm']);
  expect(() => activate(s, 'Hill Giant', /Destroy/, { targets: [other.instanceId] })).toThrow(/is not one/);
});

it('"When you discard this card" is heard by the card itself (CR 113.6k), and by no permanent card in the hand', () => {
  const discarded = name => cast(table({ ai: { hand: ['Mind Rot'] }, ai2: { hand: [name, 'Forest'], gy: ['Hill Giant'] } }), 'Mind Rot', { targets: ['ai2'] });
  expect(life(discarded('Titanbones, Towering Heart'), 'ai2')).toBe(43);
  expect(names(discarded('Bartered Cow'), 'ai2', 'Battlefield')).toEqual(['Food Token']);
  expect(names(discarded("Edgar's Awakening"), 'ai2', 'Hand')).toEqual(['Hill Giant']);
  expect(names(discarded('Bone Miser'), 'ai2', 'Hand')).toEqual([]);
});

it('"costs {1} less for each creature card in your graveyard" counts the graveyard, not the table (CR 601.2f)', () => {
  const less = (name, more = {}) => {
    const s = table({ ai: { hand: [name], bf: ['Hill Giant', 'Forest', 'Forest'], gy: ['Hill Giant', 'Craw Wurm', 'Forest', 'Shock', 'Memnite'], ...more }, ai2: { bf: ['Craw Wurm'] }, ai3: { bf: ['Hill Giant'] } });
    return selfCostReductionFor(s.aiHand[0], s, 'ai') + 0;
  };
  expect([less('Ghoultree'), less('Ghoultree', { gy: [] })]).toEqual([-3, 0]);
  expect(less('Ore-Scale Guardian')).toBe(-1);
  expect(less('Primeval Protector')).toBe(-2);
  // A count nobody reads takes nothing off, and is told as unread.
  expect(less('Fast Forward')).toBe(0);
  expect(servedLines('Fast Forward')).toEqual([false, true]);
});

it('a trigger that works from the graveyard, or would copy the spell, is no part of what the spell does (CR 113.6k)', () => {
  const on = (name, bf) => { const s = table({ ai: { hand: [name], bf: ['Craw Wurm'] }, ai2: { bf } }); return names(cast(s, name, { targets: [s.ai2Battlefield[0].instanceId] }), 'ai2', 'Battlefield'); };
  for (const name of ["Ugin's Binding", 'Malicious Affliction']) {
    expect(on(name, ['Hill Giant', 'Air Elemental']), name).toEqual(['Air Elemental']);
    expect(servedLines(name).filter(served => !served), name).toEqual([false]);
  }
  // One that lets somebody stop the spell does change what it does.
  expect(servedLines('Dash Hopes')).toEqual([false, false]);
});

it('neither is a line about flash or a free first spell (CR 601.3b)', () => {
  const s = table({ ai: { hand: ['Flash Photography', 'Once Upon a Time'], bf: ['Hill Giant'], lib: ['Shock', 'Forest', 'Shock', 'Shock', 'Shock', 'Shock'] } });
  expect(names(cast(s, 'Flash Photography', { targets: [s.aiBattlefield[0].instanceId] }), 'ai', 'Battlefield')).toEqual(['Hill Giant', 'Hill Giant']);
  expect(names(cast(s, 'Once Upon a Time'), 'ai', 'Hand')).toEqual(['Flash Photography', 'Forest']);
});
