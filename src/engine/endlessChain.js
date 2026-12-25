// A loop nobody ends (CR 732): abilities that set each other off again and
// again, like three Oblivion Rings with nothing else to exile. The rules call
// such a match a draw when every step of it is compulsory (CR 104.4b) and make
// a player break it otherwise (CR 732.3). The table cannot judge which it is.
// It ends the loop, says so, and the match can be played on.
//
// How each object on the stack came about is kept beside the table: the chain
// it belongs to, and its `round` in it, one more than that of the object whose
// resolution put it there. A long chain alone proves nothing: two enchantments
// may drain a whole table one life at a time. So the least there was of life,
// of cards in a library, of permanents, … is noted over every ROUNDS rounds.
// A chain that comes to an end uses something up; one in which nothing fell
// below what it was in the rounds before has no end. It is ended at the point
// of its round with the most permanents on the battlefield, so that what the
// loop itself was about to put back is not left in exile.

import { isEliminated, seatsOf, zoneKey } from './seats';
import { playerCountersOf } from './playerCounters';
import { hasQuestion, publicItemName, removeStackItem } from './recovery';

export const ROUNDS = 30;
export const NO_CHAINS = Object.freeze({ stack: null, links: new Map(), cause: null, endless: null });

const permanents = (state) => seatsOf(state).reduce((n, seat) => n + (state[zoneKey(seat, 'Battlefield')] || []).length, 0);
const total = (counts) => Object.values(counts || {}).reduce((n, count) => n + Math.max(0, Number(count) || 0), 0);
const ZONES = ['Library', 'Hand', 'Battlefield', 'Graveyard', 'Exile'];

/** Everything a chain can run out of, seat by seat, never below 0. A player who has left has nothing. */
const supplies = (state) => seatsOf(state).flatMap(seat => {
  if (isEliminated(state, seat)) return Array(ZONES.length + 6).fill(-1);
  const field = state[zoneKey(seat, 'Battlefield')] || [], { poison, ...counters } = playerCountersOf(state, seat);
  return [Math.max(0, Number(state[zoneKey(seat, 'Life')]) || 0), Math.max(0, 10 - (Number(poison) || 0)), total(counters),
    total(state[zoneKey(seat, 'ManaPool')]), field.filter(card => !card.tapped).length, field.reduce((n, card) => n + total(card.counters), 0),
    ...ZONES.map(zone => (state[zoneKey(seat, zone)] || []).length)];
});

/**
 * The record after `state`. What is new on the stack in the state in which an
 * object left it came out of that object; so did what follows the answer to a
 * question that object asked. Anything else begins a chain of its own.
 */
export const followStack = (record, state) => {
  const stack = state?.stack || [], open = hasQuestion(state);
  if (record.stack === stack) return record.open === open ? record : { ...record, open };
  const here = new Set(stack.map(item => item.instanceId));
  const gone = (record.stack || []).findLast(item => !here.has(item.instanceId));
  const cause = gone ? record.links.get(gone.instanceId) : record.open ? record.cause : null;
  let now = null, field = 0, endless = null;
  const links = new Map(stack.map(({ instanceId: id }) => {
    const known = record.links.get(id);
    if (known) return [id, known];
    if (!now) { now = supplies(state); field = permanents(state); }
    if (!cause) return [id, { chain: id, round: 0, least: now, before: null, most: field, peak: null }];
    const round = cause.round + 1, turned = round % ROUNDS === 0;
    const least = cause.least.map((n, i) => Math.min(n, now[i])), most = Math.max(cause.most, field);
    const loops = turned && !!cause.before && !least.some((n, i) => n < cause.before[i]);
    // Known to be a loop, it is ended as soon as the battlefield is as full as it gets.
    const peak = !turned ? cause.peak : loops ? most : null;
    if (peak !== null && field >= peak) endless = cause.chain;
    return [id, turned ? { chain: cause.chain, round, least: now, before: least, most: field, peak } : { ...cause, round, least, most, peak }];
  }));
  if (endless === null && [...links.values()].some(link => link.chain === record.endless)) endless = record.endless;
  return { stack, links, cause, open, endless };
};

const isObject = (item) => !!(item.isTrigger || item.isAbility || item.isCopy || item.card?.isTrigger || item.card?.isAbility || item.card?.isCopy);

/** The table without what is left of the endless chain on its stack. */
export const endChain = (state, record) => {
  const items = record.endless === null ? [] : (state.stack || []).filter(item => record.links.get(item.instanceId)?.chain === record.endless);
  if (!items.length) return state;
  const names = [...new Set(items.map(publicItemName))], shown = names.slice(0, 3).join(', ') + (names.length > 3 ? ' and others' : '');
  const said = `System: ${shown} kept coming back without an end, so the app stopped the loop. The match goes on from here. If no player could have ended it, the rules call the match a draw.`;
  const gone = new Set(items.filter(isObject));
  const next = { ...state, stack: state.stack.filter(item => !gone.has(item)), logHistory: [...(state.logHistory || []), said] };
  return items.filter(item => !gone.has(item)).reduce((s, item) => removeStackItem(s, item.instanceId), next);
};
