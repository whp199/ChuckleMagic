import { describe, it, expect } from 'vitest';
import { compileAbilities } from '../abilities';
import { fireSagaChapter } from '../mutations';
import { card, fire, settle, table } from './r2-triggers.fixture';

// CR 603.7, 714.2b: what a chapter, or an ability, sets up for later is no
// trigger of the permanent itself.
describe('a trigger that an effect sets up', () => {
  const cast = (saga, spell) => fire(table({ ai: { bf: [card(saga, 'ai', { counters: { lore: 1 } })] } }), { type: 'cast', controller: 'ai', subject: card(spell) }).stack;
  it.each([['Showdown of the Skalds', 'Shock'], ['Rediscover the Way', 'Shock'], ['Origin of Thor', 'Serra Angel']])('%s does not hear a spell before its chapter', (saga, spell) =>
    expect(cast(saga, spell)).toEqual([]));
  it('Thunder of Unity does not hear a creature before its second chapter', () => {
    const giant = card('Hill Giant');
    expect(fire(table({ ai: { bf: [card('Thunder of Unity', 'ai', { counters: { lore: 1 } }), giant] } }), { type: 'etb', controller: 'ai', subject: giant }).stack).toEqual([]);
  });
  it('Electric Seaweed does not hear a death on a later turn', () =>
    expect(fire(table({ ai: { bf: ['Electric Seaweed'] } }), { type: 'dies', controller: 'ai', subject: card('Hill Giant') }).stack).toEqual([]));
  it('once the chapter has resolved, each spell of the turn puts its counter', () => {
    const saga = card('Showdown of the Skalds', 'ai', { counters: { lore: 2 } });
    let s = settle(fireSagaChapter(table({ ai: { bf: [saga, 'Hill Giant'] } }), saga, 'ai'));
    s = settle(fire(s, { type: 'cast', controller: 'ai', subject: card('Shock') }));
    expect(s.aiBattlefield.find(c => c.name === 'Hill Giant').counters).toEqual({ '+1/+1': 1 });
  });
  it('Giant Shark still looks at the damage of this turn', () => {
    const shark = card('Giant Shark', 'ai', { attacking: true }), giant = card('Hill Giant', 'ai2', { dealtDamageThisTurn: true, damageMarked: 1 });
    const s = fire(table({ ai: { bf: [shark] }, ai2: { bf: [giant] } }), { type: 'block', controller: 'ai2', subject: giant, payload: { attackerId: shark.instanceId } });
    expect(s.stack.map(i => i.card.name)).toEqual(['Giant Shark Block Trigger']);
  });
});

it('Origin of Thor says that its last chapter is not read', () =>
  expect(compileAbilities(card('Origin of Thor')).map(a => a.effects[0].kind)).toEqual(['payGate', 'quotedEmblem', 'unparsed']));
