// A table for the tests of what a card does: real printed cards on a four-seat
// board, one action of a computer seat through the same check and executor the
// table uses, and the stack resolved until it is empty. A question an effect
// asks a computer seat is left where it is parked, for the test to look at.
import cards from './fixtures/effect-cards.json';
import { fourSeatState, SEATS, human } from './deckd.fixture';
import { validateAiAction } from '../../services/aiValidation';
import { applyAiAction } from '../aiExecutor';
import { viewFor, fromView } from '../mirror';
import { resolveScriptedItem } from '../resolution';
import { runStateBasedActions } from '../sba';
import { compileAbilities } from '../abilities';
import { zoneKey } from '../seats';
import { effectiveStats, computeStatics } from '../statics';
import { effectiveTypeLine } from '../replacements';
import { hasKeywordWithStatics } from '../../services/rules';
import { cardPlaces } from '../onePlace';

export { SEATS, human };
let seq = 0;
const ZONES = { bf: 'Battlefield', hand: 'Hand', gy: 'Graveyard', lib: 'Library', ex: 'Exile' };
const CTX = { tokensData: {} };
const PLENTY = { W: 20, U: 20, B: 20, R: 20, G: 20, C: 20 };

/** The printed card as an object of `owner`, with the fields of `over` on top. */
export const card = (name, owner = 'ai', over = {}) => {
  if (!cards[name]) throw new Error(`no fixture card "${name}"`);
  return { ...cards[name], instanceId: `${owner}_c${++seq}`, owner, tapped: false, counters: {}, summoningSickness: false, enteredAt: seq, ...over };
};

/**
 * `table({ ai: { bf: ['Forest', …], hand, gy, lib, ex, life }, … })`, main phase of
 * `ai`, with plenty of mana for every seat. A zone's entry is a name or a card object.
 */
export const table = (zones = {}, over = {}) => {
  const s = fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', entryOrdinal: 5000 });
  SEATS.forEach(seat => {
    const z = zones[seat] || {};
    Object.entries(ZONES).forEach(([k, zone]) => { s[zoneKey(seat, zone)] = (z[k] || []).map(x => (typeof x === 'string' ? card(x, seat) : x)); });
    if (z.life !== undefined) s[zoneKey(seat, 'Life')] = z.life;
    s[zoneKey(seat, 'ManaPool')] = { ...PLENTY };
  });
  return { ...s, ...over };
};

/** The one object called `name` anywhere at the table (its instance id). */
export const idOf = (state, name) => {
  const hits = SEATS.flatMap(seat => Object.values(ZONES).flatMap(z => state[zoneKey(seat, z)] || [])).filter(c => c.name === name);
  if (hits.length !== 1) throw new Error(`${hits.length} objects named "${name}"`);
  return hits[0].instanceId;
};
export const named = (state, seat, name) => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => c.name === name);
export const names = (state, seat, zone) => (state[zoneKey(seat, zone)] || []).map(c => c.name);

/** One action of `seat`, checked and executed. Throws when the check refuses it. */
export const act = (state, action, seat = 'ai') => {
  const v = viewFor(state, seat), check = validateAiAction(v, action);
  if (!check.ok) throw new Error(`refused: ${check.reason}`);
  return fromView(applyAiAction(v, check.action, CTX).state, seat);
};
export const allowed = (state, action, seat = 'ai') => validateAiAction(viewFor(state, seat), action).ok;

const asked = s => ['pendingResolutionChoice', 'pendingZoneTarget', 'pendingResolutionCast', 'pendingKeepSacrifice', 'pendingCardPick',
  'pendingLookRequest', 'pendingPlayerChoice', 'pendingDiscardRequest'].some(k => (Array.isArray(s[k]) ? s[k].length : s[k]));
/**
 * A card is in one place at a time (CR 400.1): what was once at the table is
 * there once afterwards. A card a test itself wrote down twice is let be, as
 * are the cards of a seat that left the game.
 */
export const sameCards = (before, after) => {
  const was = cardPlaces(before), is = cardPlaces(after);
  for (const [id, { name, places }] of is) if (places.length > 1 && !(was.get(id)?.places.length > 1)) throw new Error(`"${name}" is in ${places.length} places: ${places.join(', ')}`);
  if (asked(after)) return after;
  for (const [id, { name, owner, places }] of was) if (!is.has(id) && !after.seats?.[owner]?.eliminated) throw new Error(`"${name}" was in ${places[0]} and is nowhere now`);
  return after;
};
/** Resolve the stack until it is empty, a question is open, or an item is not read (`unread` names it). */
export const settle = (state) => sameCards(state, settleStack(state));
const settleStack = (state) => {
  let s = runStateBasedActions(state);
  for (let i = 0; i < 60 && s.stack.length && !asked(s); i++) {
    const item = s.stack.at(-1);
    const seat = item.controller, turned = seat !== 'ai' && seat !== 'player';
    const v = turned ? viewFor(s, seat) : s;
    const r = resolveScriptedItem(v, v.stack.at(-1), { ...CTX, skipTargeting: s.seats[seat]?.kind !== 'human' });
    if (r.requests) return { ...s, requests: r.requests };
    if (!r.handled || !r.state) return { ...s, unread: item.card.originalCard?.name || item.card.name };
    s = runStateBasedActions(turned ? fromView(r.state, seat) : r.state);
  }
  return s;
};
export const play = (state, action, seat = 'ai') => settle(act(state, action, seat));
/** `cast(state, 'Beast Within', { targets: ['Forest'] })`: cast it from hand at the objects (or seats) of those names. */
export const cast = (state, name, { targets, seat = 'ai', ...more } = {}) => {
  const ids = (targets || []).map(t => (SEATS.includes(t) ? t : /^(?:player|ai\d?)_/.test(t) ? t : idOf(state, t)));
  return play(state, { type: 'CAST_SPELL', cardId: state[zoneKey(seat, 'Hand')].find(c => c.name === name).instanceId,
    ...(ids.length ? { targetCardId: ids[0] } : {}), ...(ids.length > 1 || (ids.length && more.chosenModes) ? { targetCardIds: ids } : {}), ...more }, seat);
};

/** `activate(state, 'Fabled Passage', /search your library/i)`: activate the ability of that text. */
export const activate = (state, name, text, { targets, seat = 'ai', ...more } = {}) => {
  const source = state[zoneKey(seat, 'Battlefield')].find(c => c.name === name);
  const ability = compileAbilities(source).find(a => (a.kind === 'activated' || a.kind === 'loyalty' || a.kind === 'mana') && text.test(a.raw));
  const ids = (targets || []).map(t => (SEATS.includes(t) ? t : /^(?:player|ai\d?)_/.test(t) ? t : idOf(state, t)));
  return play(state, { type: 'ACTIVATE_ABILITY', cardId: source.instanceId, abilityId: ability.id,
    ...(ids.length ? { targetCardId: ids[0] } : {}), ...(ids.length > 1 ? { targetCardIds: ids } : {}), ...more }, seat);
};

/** The hand's `name` already cast, its costs paid: put on the stack and resolved. */
export const resolveSpell = (state, name, over = {}, seat = 'ai') => {
  const c = state[zoneKey(seat, 'Hand')].find(x => x.name === name);
  return settle({ ...state, [zoneKey(seat, 'Hand')]: state[zoneKey(seat, 'Hand')].filter(x => x !== c),
    stack: [{ instanceId: `stack_${c.instanceId}`, controller: seat, targetCardId: null, countered: false, ...over, card: { ...c, ...over.card } }] });
};

const live = (s, c) => (typeof c === 'string' ? SEATS.flatMap(x => s[zoneKey(x, 'Battlefield')]).find(p => p.instanceId === c || p.name === c) : c);
export const size = (s, c) => { const e = effectiveStats(s, live(s, c)); return `${e.power}/${e.toughness}`; };
export const line = (s, c) => effectiveTypeLine(live(s, c), computeStatics(s));
export const has = (s, c, keyword) => hasKeywordWithStatics(live(s, c), keyword, computeStatics(s));
