// "Enchant creature with another Aura attached to it": it could not be cast at all.
import { describe, it, expect } from 'vitest';
import { table, card, cast, names, size, has } from './r3-cards-table.fixture';
import { runStateBasedActions } from '../sba';

describe('Daybreak Coronet', () => {
  const board = () => { const giant = card('Hill Giant');
    return table({ ai: { hand: ['Daybreak Coronet', 'Disenchant'], bf: [giant, card('Rancor', 'ai', { attachedTo: giant.instanceId }), 'Grizzly Bears'] } }); };
  // "Enchant creature with another Aura attached to it" (CR 303.4a, 702.5a).
  it('goes on a creature with another Aura', () => {
    const s = cast(board(), 'Daybreak Coronet', { targets: ['Hill Giant'] });
    expect([size(s, 'Hill Giant'), has(s, 'Hill Giant', 'lifelink')]).toEqual(['8/6', true]);
  });
  it('and on no other', () => expect(() => cast(board(), 'Daybreak Coronet', { targets: ['Grizzly Bears'] })).toThrow(/refused/));
  // CR 704.5m: an Aura on a permanent it can no longer enchant goes to the graveyard.
  it('falls off with the last other Aura', () => {
    const s = cast(cast(board(), 'Daybreak Coronet', { targets: ['Hill Giant'] }), 'Disenchant', { targets: ['Rancor'] });
    expect([size(runStateBasedActions(s), 'Hill Giant'), names(s, 'ai', 'Graveyard').includes('Daybreak Coronet')]).toEqual(['3/3', true]);
  });
});
