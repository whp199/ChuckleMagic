// A line the engine does not carry out is not listed as served.
import { it, expect } from 'vitest';
import { servedLines } from './r2-rest-report.fixture';

it('"escapes with …" is served for +1/+1 counters alone, not with a further ability or another counter (CR 702.138c)', () => {
  expect(servedLines('Woe Strider')).not.toContain(false);
  expect(["Pharika's Spawn", 'Tizerus Charger', 'Skyway Robber'].map(name => servedLines(name).includes(false))).toEqual([true, true, true]);
});
