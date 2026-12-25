// "Whenever AN enchanted creature you control …" is any such creature (CR 303.4b, 603.2); without the article it is the listener's own host.
import { describe, it, expect } from 'vitest';
import { table, settle, count } from './r2-rest.fixture';
import { emitEvent } from '../events';
import { applyMutations } from '../mutations';
import { triggerScopeOf } from '../abilityTriggers';

const LIB = ['Forest', 'Island', 'Swamp'];
const hang = (s, what, host) => ({ ...s, aiBattlefield: s.aiBattlefield.map(c => (c.name === what ? { ...c, attachedTo: s.aiBattlefield.find(x => x.name === host).instanceId } : c)) });
const happens = (s, type, name, payload = {}) => {
  const seat = s.aiBattlefield.some(c => c.name === name) ? 'ai' : 'ai2', subject = [...s.aiBattlefield, ...s.ai2Battlefield].find(c => c.name === name);
  return count(settle(emitEvent(s, { type, subject, controller: seat, payload }, {}).state), 'ai', 'Hand');
};

describe('Kestia, the Cultivator', () => {
  const board = (more, other = []) => table({ ai: { bf: ['Kestia, the Cultivator', ...more], lib: LIB }, ai2: { bf: other } });
  it('draws for herself, an enchantment creature', () => { expect(happens(board([]), 'attack', 'Kestia, the Cultivator')).toBe(1); });
  it('draws for an enchanted Hill Giant, not for a bare one', () => {
    const s = board(['Hill Giant', 'Holy Strength']);
    expect([happens(hang(s, 'Holy Strength', 'Hill Giant'), 'attack', 'Hill Giant'), happens(s, 'attack', 'Hill Giant')]).toEqual([1, 0]);
  });
  it("does not draw for an opponent's enchantment creature", () => { expect(happens(board([], ['Nyx-Fleece Ram']), 'attack', 'Nyx-Fleece Ram')).toBe(0); });
});

it('Ellivere of the Wild Court draws for an enchanted creature that hits a player only', () => {
  const s = table({ ai: { bf: ['Ellivere of the Wild Court', 'Hill Giant', 'Holy Strength'], lib: LIB } }), hit = { defender: 'ai2', damaged: 'ai2', damage: 3 };
  expect([happens(hang(s, 'Holy Strength', 'Hill Giant'), 'combatDamageToPlayer', 'Hill Giant', hit), happens(s, 'combatDamageToPlayer', 'Hill Giant', hit)]).toEqual([1, 0]);
});

it('Stone Haven Outfitter draws for an equipped creature that dies only (CR 603.10a)', () => {
  const s = table({ ai: { bf: ['Stone Haven Outfitter', 'Hill Giant', 'Bonesplitter'], lib: LIB } });
  const dies = x => count(settle(applyMutations(x, [{ type: 'MOVE_CARD', cardId: x.aiBattlefield[1].instanceId, to: 'graveyard' }], 'ai', {})), 'ai', 'Hand');
  expect([dies(hang(s, 'Bonesplitter', 'Hill Giant')), dies(s)]).toEqual([1, 0]);
});

it('"whenever enchanted creature attacks" still means the host', () => { expect(triggerScopeOf('Whenever enchanted creature attacks', null)).toBe('host'); });
