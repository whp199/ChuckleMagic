// A mode that says "target creature you control" (Origin of Metalbending) takes
// no other creature: the click was accepted, and then the whole spell came back
// to the hand.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { card } from './r3-person.fixture';
import { modalTargetSpecs } from '../abilities';
import { modalQueueSpec, modalTargetQueue } from '../modalTargets';

describe('the target of a chosen mode', () => {
  const spec = (mode) => { const specs = modalTargetSpecs(card('Origin of Metalbending')); return modalQueueSpec(specs, modalTargetQueue(specs, [mode]), 0); };
  it('Origin of Metalbending\'s second mode names a creature you control', () => {
    expect(spec(1)).toMatchObject({ ownSideOnly: true });
    expect(spec(0).ownSideOnly).toBeFalsy();
  });
  it('the click is judged by that before the spell is cast', () => {
    const source = readFileSync('src/components/Tabletop.jsx', 'utf8');
    const judged = source.slice(source.indexOf('const spec = modalQueueSpec(m.specs, m.queue, at);'), source.indexOf('} else if (targeting.multi) {'));
    expect(judged.indexOf("if (spec?.ownSideOnly && targetSide !== 'player')")).toBeGreaterThan(-1);
    expect(judged.indexOf("if (spec?.ownSideOnly && targetSide !== 'player')")).toBeLessThan(judged.indexOf('if (m.specs[m.queue[at]]?.slots) {'));
  });
});
