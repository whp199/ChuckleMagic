// An ability activated from the hand is aimed as it is activated (CR 602.2b),
// like one of a permanent: Twinshot Sniper's channel hits what its controller
// chose, not what a computer seat would like best as it resolves.
import { describe, it, expect } from 'vitest';
import { table, act, settle, idOf, life, SEATS } from './r3-seats.fixture';
import { zoneKey } from '../seats';
import { handActivatableAbilities } from '../abilities';

const ACTORS = ['ai', 'ai2', 'ai3'];
const LANDS = () => Array(8).fill('Forest');
const board = seat => table(Object.fromEntries(SEATS.map(s => [s, { lib: LANDS(), ...(s === seat ? { hand: ['Twinshot Sniper'], bf: ['Mountain', 'Mountain'] } : { bf: ['Hill Giant'] }) }])),
  { activePlayer: seat, priorityPlayer: seat });
const channel = (s, seat, target) => act(s, { type: 'CYCLE_CARD', cardId: idOf(s, 'Twinshot Sniper'), abilityId: handActivatableAbilities(s[zoneKey(seat, 'Hand')][0])[0].id, targetCardId: target }, seat);
const hurt = s => SEATS.filter(x => life(s, x) === 38);

describe('Twinshot Sniper, channeled by a computer seat, deals its damage to the target it was given', () => {
  for (const seat of ACTORS) {
    it.each(SEATS)(`${seat} aims at %s`, (target) => {
      const s = settle(channel(board(seat), seat, target));
      expect([hurt(s), s.stack.length]).toEqual([[target], 0]);
    });
    it(`${seat} aims at a creature`, () => {
      const b = board(seat), foe = SEATS.find(x => x !== seat), giant = b[zoneKey(foe, 'Battlefield')][0].instanceId;
      const s = settle(channel(b, seat, giant));
      expect([hurt(s), SEATS.flatMap(x => s[zoneKey(x, 'Battlefield')]).filter(c => c.damageMarked || c.damage).map(c => c.instanceId)]).toEqual([[], [giant]]);
    });
    it(`${seat} does nothing when the creature is gone (CR 608.2b)`, () => {
      const b = board(seat), foe = SEATS.find(x => x !== seat), key = zoneKey(foe, 'Battlefield');
      const s = settle({ ...channel(b, seat, b[key][0].instanceId), [key]: [] });
      expect([hurt(s), s.stack.length]).toEqual([[], 0]);
    });
  }
});
