// The table of play-table.fixture.js with a few more printed cards on it.
import more from './fixtures/r2-rest-cards.json';
import base from './fixtures/effect-cards.json';
import * as fixture from './play-table.fixture';
import { viewFor } from '../mirror';
import { zoneKey } from '../seats';
import { emitEvent } from '../events';

export * from './play-table.fixture';

/** The printed card as an object of `owner`, with the fields of `over` on top. */
export const card = (name, owner = 'ai', over = {}) => {
  if (base[name]) return fixture.card(name, owner, over);
  if (!more[name]) throw new Error(`no fixture card "${name}"`);
  return fixture.card('Forest', owner, { ...more[name], ...over });
};

export const table = (zones = {}, over = {}) => fixture.table(Object.fromEntries(Object.entries(zones).map(([seat, z]) => [seat,
  Object.fromEntries(Object.entries(z).map(([k, v]) => [k, Array.isArray(v) ? v.map(x => (typeof x === 'string' ? card(x, seat) : x)) : v]))])), over);

/** The lines the table logged from `from` on. */
export const said = (state, from = 0) => state.logHistory.slice(from).join('\n');
export const life = (state, seat) => state[zoneKey(seat, 'Life')];
/** The instance id of the one permanent or card called `name` that `seat` has. */
export const idIn = (state, seat, zone, name) => state[zoneKey(seat, zone)].find(c => c.name === name)?.instanceId;
/** `seat` puts `name` on the stack from its hand, and nothing resolves yet. */
export const announce = (state, seat, name, more = {}) => {
  const s = { ...state, activePlayer: seat, priorityPlayer: seat }, hand = viewFor(s, seat).aiHand;
  return fixture.act(s, { type: 'CAST_SPELL', cardId: hand.find(c => c.name === name).instanceId, ...more }, seat);
};
/** How many cards `seat` has in that zone. */
export const count = (state, seat, zone) => state[zoneKey(seat, zone)].length;
/** The end step of `seat` begins, and what it triggers resolves. */
export const endStep = (state, seat = 'ai') => fixture.settle(emitEvent({ ...state, activePlayer: seat, currentPhase: 'end' }, { type: 'endStep', controller: seat }, {}).state);
