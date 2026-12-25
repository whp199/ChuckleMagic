/**
 * "It gains haste until your next turn" on a token that is only now created
 * (Offspring's Revenge) lasts as long as it says, for every computer seat
 * (CR 611.2a): through the other players' turns, and not into the next one of
 * its controller.
 */
import { describe, it, expect } from 'vitest';
import { table, until, names, SEATS } from './r3-seats.fixture';
import { hasKeyword } from '../../services/rules';
import { computeStatics } from '../statics';
import { zoneKey } from '../seats';

const LANDS = () => Array(12).fill('Forest');
const hasty = (s, seat) => { const token = s[zoneKey(seat, 'Battlefield')].find(c => c.isToken); return token ? hasKeyword(token, 'haste', computeStatics(s)) : 'no token'; };

describe('Offspring\'s Revenge: the token has haste until its controller\'s next turn', () => {
  it.each(['ai', 'ai2', 'ai3'])('for %s', (seat) => {
    const zones = Object.fromEntries(SEATS.map(s => [s, { lib: LANDS(), ...(s === seat ? { bf: ["Offspring's Revenge"], gy: ['Hill Giant'] } : {}) }]));
    let s = until(table(zones, { activePlayer: seat, priorityPlayer: seat }), seat, 'main2');
    expect([names(s, seat, 'Exile'), hasty(s, seat)]).toEqual([['Hill Giant'], true]);
    for (const other of SEATS.slice(SEATS.indexOf(seat) + 1).concat(SEATS.slice(0, SEATS.indexOf(seat)))) {
      s = until(s, other);
      expect([other, hasty(s, seat)]).toEqual([other, true]);
    }
    s = until(s, seat, 'upkeep');
    expect(hasty(s, seat)).toBe(false);
  });
});
