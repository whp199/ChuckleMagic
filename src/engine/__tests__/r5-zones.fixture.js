// The table of play-table.fixture.js with a few more printed cards on it, and the person at the first seat.
import more from './fixtures/r5-zones-cards.json';
import base from './fixtures/effect-cards.json';
import * as fixture from './play-table.fixture';
import { resumeRequest } from '../requests';
import { swapAction } from '../mirror';
import { zoneKey } from '../seats';

export * from './play-table.fixture';

/** The printed card as an object of `owner`, with the fields of `over` on top. */
export const card = (name, owner = 'ai', over = {}) => {
  if (more[name]) return fixture.card('Forest', owner, { ...more[name], ...over });
  if (!base[name]) throw new Error(`no fixture card "${name}"`);
  return fixture.card(name, owner, over);
};
export const table = (zones = {}, over = {}) => fixture.table(Object.fromEntries(Object.entries(zones).map(([seat, z]) => [seat,
  Object.fromEntries(Object.entries(z).map(([k, v]) => [k, Array.isArray(v) ? v.map(x => (typeof x === 'string' ? card(x, seat) : x)) : v]))])), over);

/** The person sits at the first seat. */
export const withPerson = state => fixture.human(state, 'player');
/** The person answers the open question; what it lets happen happens. */
export const answer = (state, value) => {
  const request = state.pendingResolutionChoice, resumed = resumeRequest(state, request, value, { tokensData: {} });
  return fixture.settle(resumed.request ? { ...resumed.state, pendingResolutionChoice: resumed.request } : resumed.state);
};
/** The lines the table logged from `from` on. */
export const said = (state, from = 0) => state.logHistory.slice(from).join('\n');
/** `seat`'s commander(s): the record of the command zone for these cards, in the zone or away from it. */
export const commandZone = (cards, inZone = false) => {
  const [first, ...rest] = cards.map(commander => ({ commander, inZone, taxCount: 1 }));
  return { ...first, ...(rest.length ? { additional: rest } : {}) };
};
export const zone = (state, seat, name) => (state[zoneKey(seat, name)] || []).map(c => c.name);
/** `act`, with the ids of the real table for every seat (a seat's own view names it `ai`). */
export const actAs = (state, action, seat) => fixture.act(state, swapAction(action, seat, 'ai'), seat);
/** `seat` puts `name` on the stack from its hand, and nothing resolves yet. */
export const announce = (state, seat, name, more = {}) => {
  const s = { ...state, activePlayer: seat, priorityPlayer: seat };
  return actAs(s, { type: 'CAST_SPELL', cardId: s[zoneKey(seat, 'Hand')].find(c => c.name === name).instanceId, ...more }, seat);
};
