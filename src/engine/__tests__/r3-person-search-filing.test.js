// A land search spell that has to be exiled as it resolves (cast with
// flashback, or with rebound) went to the person's graveyard: the request is
// only about the lands, and the window did not ask the spell on the stack.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { table, spell, resolve } from './r3-person.fixture';
import { reboundsOnResolution } from '../rebound';

const lib = ['Forest', 'Island', 'Grizzly Bears'];
describe('where a land search spell of a person goes', () => {
  it('the request for the lands does not say it, so the stack item has to', () => {
    const { requests } = resolve({ state: table({ player: { lib } }), item: spell('Rampant Growth', 'player', { exileOnResolve: true }) });
    expect(requests).toHaveLength(1);
    expect(requests[0].exileOnResolve).toBeUndefined();
  });
  it('Terramorph rebounds only when it was cast from the hand (CR 702.88a)', () => {
    expect(reboundsOnResolution(spell('Terramorph', 'player', { castFrom: 'hand', castBy: 'player' }))).toBe(true);
    expect(reboundsOnResolution(spell('Terramorph', 'player', { castFrom: 'exile', castBy: 'player' }))).toBe(false);
    expect(reboundsOnResolution(spell('Rampant Growth', 'player', { castFrom: 'hand', castBy: 'player' }))).toBe(false);
  });
  it('the search window takes both from the item when the request is silent (CR 702.34a)', () => {
    const source = readFileSync('src/components/Tabletop.jsx', 'utf8');
    const opens = source.slice(source.indexOf("fetchSubtypes: activeReq.fetchSubtypes || null,"), source.indexOf('slotConfig: activeReq.slotConfig,\n          resolveItem'));
    expect(opens).toContain('exileOnResolve: activeReq.exileOnResolve ?? !!itemToResolve?.exileOnResolve');
    expect(opens).toContain('rebound: activeReq.rebound ?? reboundsOnResolution(itemToResolve)');
  });
});
