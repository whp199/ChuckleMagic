// A target may be a player, and is then remembered by the seat's name: by a
// spell, by a card that enters, by an ability on the stack. The second and
// third computer seats name them on a table whose seat names are exchanged
// (mirror.js); the first computer seat is the one they must not mistake for
// themselves, nor themselves for it.
import { describe, it, expect } from 'vitest';
import { table, cast, activate, act, idOf, SEATS } from './r3-seats.fixture';
import { zoneKey } from '../seats';
import { compileAbilities } from '../abilities';
import { resolveScriptedItem } from '../resolution';

const ACTORS = ['ai', 'ai2', 'ai3'];
const LANDS = () => Array(8).fill('Forest');
/** What waits on the stack once `seat` has cast it, as the table and everybody at it sees it. */
const onTheStack = (state, seat, name, targets) => act(state, { type: 'CAST_SPELL', cardId: idOf(state, name), targetCardId: targets[0], ...(targets.length > 1 ? { targetCardIds: targets } : {}) }, seat).stack.at(-1);
const turnOf = (seat, zones) => table(Object.fromEntries(SEATS.map(s => [s, { lib: LANDS(), ...zones[s] }])), { activePlayer: seat, priorityPlayer: seat });

for (const seat of ACTORS) for (const [i, foe] of SEATS.filter(s => s !== seat).entries()) {
  const other = SEATS.filter(s => s !== seat)[(i + 1) % 3];
  describe(`${seat} names ${foe}`, () => {
    it('Angel of Finality exiles the graveyard its caster had in mind', () => {
      const s = cast(turnOf(seat, { ...Object.fromEntries(SEATS.map(x => [x, { gy: ['Grizzly Bears'] }])), [seat]: { hand: ['Angel of Finality'], gy: ['Grizzly Bears'] } }), 'Angel of Finality', { seat, targets: [foe] });
      expect(SEATS.filter(x => !s[zoneKey(x, 'Graveyard')].length)).toEqual([foe]);
      expect(onTheStack(turnOf(seat, { [seat]: { hand: ['Angel of Finality'] } }), seat, 'Angel of Finality', [foe]).card.entryTargetHint).toBe(foe);
    });
    it('Singularity Rupture mills the players named', () => {
      const s = cast(turnOf(seat, { [seat]: { hand: ['Singularity Rupture'] } }), 'Singularity Rupture', { seat, targets: [foe, other] });
      expect(SEATS.filter(x => s[zoneKey(x, 'Library')].length === 4)).toEqual(SEATS.filter(x => x === foe || x === other));
    });
    it('Riverchurn Monument mills the players named', () => {
      const s = activate(turnOf(seat, { [seat]: { bf: ['Riverchurn Monument'] } }), 'Riverchurn Monument', /^\{1\}, \{T\}/, { seat, targets: [foe, other] });
      expect(SEATS.filter(x => s[zoneKey(x, 'Library')].length === 6)).toEqual(SEATS.filter(x => x === foe || x === other));
    });
    // An ability somebody at the table has to answer for resolves on the table
    // itself, not on its controller's view of it.
    it('Riverchurn Monument mills them on the table\'s own names too', () => {
      let s = turnOf(seat, { [seat]: { bf: ['Riverchurn Monument'] } });
      const monument = s[zoneKey(seat, 'Battlefield')][0], ability = compileAbilities(monument).find(a => a.kind === 'activated' && /^\{1\}, \{T\}/.test(a.raw));
      s = act(s, { type: 'ACTIVATE_ABILITY', cardId: monument.instanceId, abilityId: ability.id, targetCardId: foe, targetCardIds: [foe, other] }, seat);
      const r = resolveScriptedItem(s, s.stack.at(-1), { tokensData: {}, skipTargeting: true });
      expect(SEATS.filter(x => r.state[zoneKey(x, 'Library')].length === 6)).toEqual(SEATS.filter(x => x === foe || x === other));
    });
  });
}
