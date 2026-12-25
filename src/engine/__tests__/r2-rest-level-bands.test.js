// A leveler has what a "LEVEL N" band prints only while its level counters are in that band (CR 711.4).
import { describe, it, expect } from 'vitest';
import { table, card, allowed, has } from './r2-rest.fixture';
import { computeStatics } from '../statics';
import { protectionFrom } from '../targeting';

const at = (name, level, more = {}) => table({ ai: { bf: [card(name, 'ai', { counters: { level } })], ...more } });

describe('Hexdrinker', () => {
  const from = level => { const s = at('Hexdrinker', level); return protectionFrom(s.aiBattlefield[0], computeStatics(s)); };
  it('has no protection below level 3, then from instants, then from everything', () => {
    expect([from(0), from(2), from(3), from(7), from(8)]).toEqual([[], [], ['card type:instant'], ['card type:instant'], ['everything']]);
  });
  it('may be the target of an instant at level 0, not at level 3 (CR 702.16b)', () => {
    const grow = level => { const s = at('Hexdrinker', level, { hand: ['Giant Growth'] }); return allowed(s, { type: 'CAST_SPELL', cardId: s.aiHand[0].instanceId, targetCardId: s.aiBattlefield[0].instanceId }); };
    expect([grow(0), grow(3)]).toEqual([true, false]);
  });
});

it.each([['Hada Spy Patrol', 'shroud', 2, 3], ['Halimar Wavewatch', 'islandwalk', 4, 5], ['Transcendent Master', 'indestructible', 11, 12]])(
  '%s has %s from its last band on', (name, keyword, below, reached) => {
    expect([has(at(name, below), name, keyword), has(at(name, reached), name, keyword)]).toEqual([false, true]);
  });
