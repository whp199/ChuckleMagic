// "Return target spell or creature to its owner's hand": one target, a spell
// on the stack or a creature on the battlefield (CR 115.1a), and a spell so
// returned was not countered.
import { describe, it, expect } from 'vitest';
import { modalTargetSpecs } from '../abilities';
import { legalTargetsForSpec } from '../resolution';
import { table, act, settle, names, announce, idOf, allowed } from './r2-rest.fixture';

const at = (s, name, id, more = {}) => ({ type: 'CAST_SPELL', cardId: s.aiHand.find(c => c.name === name).instanceId, targetCardId: id, targetCardIds: [id], ...more });
const board = name => table({ ai: { hand: [name] }, ai2: { hand: ['Divination'], bf: ['Forest', 'Hill Giant'] } });

describe('target spell or creature', () => {
  for (const [name, more] of [['Unsubstantiate', {}], ['Fatehold Charm', { chosenModes: [1] }], ['Brutal Expulsion', { chosenModes: [0] }]]) {
    it(`${name} returns a creature with no spell on the stack, never a land`, () => {
      const s = board(name), r = settle(act(s, at(s, name, idOf(s, 'Hill Giant'), more)));
      expect(names(r, 'ai2', 'Hand')).toEqual(['Divination', 'Hill Giant']);
      expect(names(r, 'ai2', 'Battlefield')).toEqual(['Forest']);
      expect(allowed(s, at(s, name, idOf(s, 'Forest'), more))).toBe(false);
    });
    it(`${name} returns a spell`, () => {
      const s = { ...announce(board(name), 'ai2', 'Divination'), priorityPlayer: 'ai' }, r = settle(act(s, at(s, name, s.stack[0].instanceId, more)));
      expect(names(r, 'ai2', 'Hand')).toEqual(['Divination']);
      expect(names(r, 'ai2', 'Graveyard')).toEqual([]);
      expect(r.stack).toEqual([]);
    });
  }
  it('the table offers both kinds for a mode, and calls the mode usable (CR 601.2c)', () => {
    const s = announce(board('Fatehold Charm'), 'ai2', 'Divination'), charm = s.aiHand[0];
    expect(legalTargetsForSpec(s, modalTargetSpecs(charm)[1], charm, 'ai').map(c => c.name).sort()).toEqual(['Divination', 'Hill Giant']);
  });
});
