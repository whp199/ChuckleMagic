import { describe, it, expect } from 'vitest';
import { card, table } from './costs.fixture';
import { sweepOrphanedAuras } from '../auras';

// "Enchanted creature has protection from white. This effect doesn't remove
// this Aura." (CR 702.16n)
const on = (host, name) => card(name, 'ai', { attachedTo: host.instanceId });
const left = field => { const n = sweepOrphanedAuras(table('ai', { aiBattlefield: field })); return n.aiBattlefield.map(c => c.name); };

describe('an Aura that gives protection from itself', () => {
  it('stays on the creature it protects', () => {
    const bears = card('Craw Wurm');
    expect(left([bears, on(bears, 'White Ward')])).toEqual(['Craw Wurm', 'White Ward']);
    expect(left([bears, on(bears, 'Tattoo Ward')])).toEqual(['Craw Wurm', 'Tattoo Ward']);
  });
  it('goes when the protection comes from somewhere else, and takes other Auras off', () => {
    const wurm = card('Craw Wurm');
    // Each of two White Wards gives the protection that removes the other.
    expect(left([wurm, on(wurm, 'White Ward'), on(wurm, 'White Ward')])).toEqual(['Craw Wurm']);
    expect(left([wurm, on(wurm, 'White Ward'), on(wurm, 'Pacifism')])).toEqual(['Craw Wurm', 'White Ward']);
    expect(left([wurm, on(wurm, 'Black Ward'), on(wurm, 'Pacifism')])).toEqual(['Craw Wurm', 'Black Ward', 'Pacifism']);
  });
});
