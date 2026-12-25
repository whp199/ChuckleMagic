// "It deals 1 damage to each creature defending player controls": the creatures of the player attacked, or of
// the controller of the planeswalker attacked (CR 508.5), and of nobody else.
import { it, expect } from 'vitest';
import { table, settle, names } from './r2-rest.fixture';
import { emitEvent } from '../events';

const board = (name, more = {}) => table({
  ai: { bf: [name, 'Memnite'], ...more }, ai2: { bf: ['Memnite', 'Air Elemental', 'Hill Giant'] }, ai3: { bf: ['Memnite', 'Jace Beleren'] }
});
const attack = (s, stamp = {}) => {
  const attacker = { ...s.aiBattlefield[0], ...stamp };
  const at = { ...s, aiBattlefield: [attacker, ...s.aiBattlefield.slice(1)] };
  return settle(emitEvent(at, { type: 'attack', subject: attacker, controller: 'ai', payload: { defender: 'ai2' }, defender: 'ai2' }, {}).state);
};
const left = s => ['ai', 'ai2', 'ai3'].map(seat => names(s, seat, 'Battlefield'));
const harm = s => s.ai2Battlefield.map(c => c.damageMarked || 0);

it('only the defending player loses creatures', () => {
  for (const name of ['Ronin Cliffrider', 'Swathcutter Giant']) {
    const after = attack(board(name));
    expect(left(after)).toEqual([[name, 'Memnite'], ['Air Elemental', 'Hill Giant'], ['Memnite', 'Jace Beleren']]);
    expect(harm(after)).toEqual([1, 1]);
  }
});

it('a creature with flying is spared where the card says so', () => {
  const after = attack(board('Scalding Salamander'));
  expect([names(after, 'ai2', 'Battlefield'), harm(after)]).toEqual([['Air Elemental', 'Hill Giant'], [0, 1]]);
});

it('for an attack on a planeswalker its controller is the defending player', () => {
  const s = board('Ronin Cliffrider');
  const after = attack(s, { attackingWalkerId: s.ai3Battlefield[1].instanceId });
  expect(left(after)).toEqual([['Ronin Cliffrider', 'Memnite'], ['Memnite', 'Air Elemental', 'Hill Giant'], ['Jace Beleren']]);
});

it('delirium still has to be there', () => {
  const gy = ['Forest', 'Shock', 'Divination', 'Memnite'];
  expect([gy, gy.slice(0, 3)].map(cards => names(attack(board('Gouged Zealot', { gy: cards })), 'ai2', 'Battlefield').length)).toEqual([2, 3]);
});

it('and so does the level (CR 711.4)', () => {
  const at = level => names(attack(board('Lord of Shatterskull Pass'), { counters: { level } }), 'ai2', 'Battlefield');
  expect([at(5).length, at(6)]).toEqual([3, []]);
});
