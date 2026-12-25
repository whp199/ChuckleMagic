// The person's own seat at the table of play-table.fixture.js: printed cards,
// and what the engine asks the person for them.
import cards from './fixtures/r3-person-cards.json';
import * as fixture from './play-table.fixture';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { zoneKey } from '../seats';

/** The printed card as an object of `owner`, with the fields of `over` on top. */
export const card = (name, owner = 'player', over = {}) => {
  if (!cards[name]) throw new Error(`no fixture card "${name}"`);
  return fixture.card('Forest', owner, { ...cards[name], ...over });
};
const zones = (z, seat) => Object.fromEntries(Object.entries(z).map(([k, v]) => [k, Array.isArray(v) ? v.map(x => (typeof x === 'string' ? card(x, seat) : x)) : v]));
/** `table({ player: { bf: ['Forest', …], hand, gy, lib }, ai: … })` in the person's main phase. */
export const table = (seats = {}, over = {}) => fixture.human(fixture.table(
  Object.fromEntries(Object.entries(seats).map(([seat, z]) => [seat, zones(z, seat)])), { activePlayer: 'player', priorityPlayer: 'player', ...over }), 'player');
/** The spell `name` of `seat` on the stack. */
export const spell = (name, seat = 'player', over = {}) => ({ instanceId: `stack_${name}`, controller: seat, targetCardId: null, card: card(name, seat), ...over });
/**
 * What `seat`'s permanent `name` puts on the stack for the event: `fires(state, 'Vile Entomber')`
 * as it enters, `fires(state, 'Inti, Seneschal of the Sun', { type: 'attack' })`, …
 */
export const fires = (state, name, { seat = 'player', ...event } = {}) => {
  const source = state[zoneKey(seat, 'Battlefield')].find(c => c.name === name);
  const s = emitEvent(state, { type: 'etb', controller: seat, subject: source, payload: {}, ...event }, { tokensData: {}, forceStackTriggers: true }).state;
  const item = s.stack.find(i => i.card.originalCard?.name === name);
  if (!item) throw new Error(`"${name}" does not trigger`);
  return { state: { ...s, stack: [item] }, item };
};
/** What resolving gives: the requests to the person, or the state after it. */
export const resolve = ({ state, item }, ctx = {}) => { const s = { ...state, stack: [item] }; return resolveScriptedItem(s, item, { tokensData: {}, ...ctx }); };
export const names = list => (list || []).map(c => c.name);
