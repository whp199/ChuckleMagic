// "You may pay {1}. If you do, target creature …": the target is chosen as the trigger goes on the stack
// (CR 603.3d), the price is asked as it resolves, and the payoff then does something to that target.
import { it, expect } from 'vitest';
import { table, cast, act, settle, names, has, said, count, life } from './r2-rest.fixture';
import { emitEvent } from '../events';

const event = (s, type, source, payload = {}) => settle(emitEvent(s, { type, subject: source, controller: 'ai', payload }, {}).state);

it('Equilibrium returns a creature, Quiet Contemplation taps one and holds it', () => {
  const board = (name, hand) => table({ ai: { hand: [hand], bf: [name, 'Craw Wurm'] }, ai2: { bf: ['Hill Giant'] } });
  const back = cast(board('Equilibrium', 'Memnite'), 'Memnite');
  expect([names(back, 'ai2', 'Hand'), names(back, 'ai2', 'Battlefield')]).toEqual([['Hill Giant'], []]);
  const held = cast(board('Quiet Contemplation', 'Shock'), 'Shock', { targetCardId: 'ai2' }).ai2Battlefield[0];
  expect([held.tapped, held.skipNextUntap]).toEqual([true, true]);
});

it('Haazda Snare Squad taps a creature of an opponent, and only for its price', () => {
  const attack = mana => { const s = table({ ai: { bf: ['Haazda Snare Squad', 'Craw Wurm'] }, ai2: { bf: ['Hill Giant'] } }, mana ? {} : { aiManaPool: {} }); return event(s, 'attack', s.aiBattlefield[0], { defender: 'ai2' }); };
  expect([attack(true).ai2Battlefield[0].tapped, !!attack(false).ai2Battlefield[0].tapped]).toEqual([true, false]);
});

it('Shu Yun gives a creature double strike', () => {
  const s = table({ ai: { hand: ['Shock'], bf: ['Shu Yun, the Silent Tempest'] }, ai2: {} }, { aiManaPool: { R: 5 } });
  expect(has(cast(s, 'Shock', { targetCardId: 'ai2' }), 'Shu Yun, the Silent Tempest', 'double strike')).toBe(true);
});

it('a payoff for a target player finds that player: Drainpipe Vermin, Kalastria Highborn, Insidious Bookworms', () => {
  const dies = name => { const s = table({ ai: { bf: [name] }, ai2: { hand: ['Shock', 'Shock'] } }, { playerHand: [] }); return event(s, 'dies', s.aiBattlefield[0]); };
  expect([count(dies('Drainpipe Vermin'), 'ai2', 'Hand'), count(dies('Insidious Bookworms'), 'ai2', 'Hand')]).toEqual([1, 1]);
  const drained = dies('Kalastria Highborn');
  expect([life(drained, 'ai'), ['player', 'ai2', 'ai3'].map(seat => life(drained, seat)).sort()]).toEqual([42, [38, 40, 40]]);
});

it('nothing is paid once the target has left (CR 608.2b)', () => {
  const s = table({ ai: { hand: ['Memnite'], bf: ['Equilibrium'] }, ai2: { bf: ['Hill Giant'] } }, { activePlayer: 'ai', priorityPlayer: 'ai' });
  const cards = act(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId });
  const gone = settle({ ...cards, ai2Battlefield: [] });
  expect(cards.stack.at(-1).targetCardId).toBe(s.ai2Battlefield[0].instanceId);
  expect(said(gone, cards.logHistory.length)).not.toMatch(/pays/);
});
