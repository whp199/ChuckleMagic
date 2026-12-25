// Printed cards for the tests of the table itself (questions, copies, draws),
// on the shared table of play-table.fixture.js.
import printed from './fixtures/r3-table.json';
import { table as board, SEATS } from './play-table.fixture';

export { act, activate, allowed, cast, has, human, idOf, named, play, resolveSpell, settle, size, SEATS } from './play-table.fixture';

let seq = 0;
/** The printed card as an object of `owner`, with the fields of `over` on top. */
export const card = (name, owner = 'ai', over = {}) => {
  if (!printed[name]) throw new Error(`no fixture card "${name}"`);
  return { ...structuredClone(printed[name]), instanceId: `${owner}_q${++seq}`, owner, tapped: false, counters: {}, summoningSickness: false, enteredAt: seq, ...over };
};
/** `n` cards for a library, lands and spells in turn. */
export const deck = (n) => Array.from({ length: n }, (_, i) => ['Hill Giant', 'Forest', 'Grizzly Bears'][i % 3]);
/** `table({ ai: { bf: ['Forest', card(…)], hand, gy, lib, ex, life }, … })`. */
export const table = (zones = {}, over = {}) => board(Object.fromEntries(SEATS.map(seat => [seat, Object.fromEntries(Object.entries(zones[seat] || {})
  .map(([k, v]) => [k, Array.isArray(v) ? v.map(x => (typeof x === 'string' ? card(x, seat) : x)) : v]))])), over);
const ZONES = { bf: 'Battlefield', hand: 'Hand', gy: 'Graveyard', lib: 'Library', ex: 'Exile' };
/** The names in a zone of `seat`: `names(s, 'ai', 'gy')`. */
export const names = (state, seat, zone) => (state[`${seat}${ZONES[zone]}`] || []).map(c => c.name);
