// What triggers hear, ask, aim at and do: printed cards on a table of four.
// An action of a seat goes through the check and the executor the table uses;
// an event is raised as the engine raises it, its items resolved one by one.
import corpus from './fixtures/r2-triggers.json';
import { table as board, settle, SEATS } from './play-table.fixture';
import { emitEvent } from '../events';
import { announceZoneTargets, announcedTriggerSpec, zoneTargetCandidates } from '../zoneTargets';
import { applyMutations } from '../mutations';
import { resolveCombatDamageStep } from '../combatDamage';

export { act, allowed, activate, cast, has, human, idOf, line, named, play, settle, size, SEATS } from './play-table.fixture';

let seq = 0;
/** The printed card as an object of `owner`, with the fields of `over` on top. */
export const card = (name, owner = 'ai', over = {}) => {
  const printed = corpus.cards.find(c => c.name === name || c.name.startsWith(`${name} //`));
  if (!printed) throw new Error(`no fixture card "${name}"`);
  return { ...structuredClone(printed), instanceId: `${owner}_t${++seq}`, owner, tapped: false, counters: {}, summoningSickness: false, enteredAt: seq, ...over };
};
/** `table({ ai: { bf: ['Forest', card(…)], hand, gy, lib, ex, life }, … })`: `ai`'s main phase, plenty of mana for all. */
export const table = (zones = {}, over = {}) => board(Object.fromEntries(SEATS.map(seat => [seat, Object.fromEntries(Object.entries(zones[seat] || {})
  .map(([k, v]) => [k, Array.isArray(v) ? v.map(x => (typeof x === 'string' ? card(x, seat) : x)) : v]))])), over);
const ZONES = { bf: 'Battlefield', hand: 'Hand', gy: 'Graveyard', lib: 'Library', ex: 'Exile' };
/** The names in a zone of `seat`: `names(s, 'ai', 'gy')`. */
export const names = (state, seat, zone) => (state[`${seat}${ZONES[zone]}`] || []).map(c => c.name);
/** The event raised, the targets of what it woke chosen by the computer seats. */
export const fire = (state, event) => announceZoneTargets(emitEvent(state, event, {}).state);
export const change = (state, list, seat = 'ai') => announceZoneTargets(applyMutations(state, list, seat, {}));
/** What waits on the stack: the printed name behind each item, the oldest first. */
export const waiting = state => (state.stack || []).map(i => i.card.originalCard?.name || i.card.name);
/** The combat damage step with the creatures named attacking `defender` unblocked, and what it woke resolved. */
export const strike = (state, attackers, defender = 'ai2', seat = 'ai', { resolve = true } = {}) => {
  const s = resolveCombatDamageStep({ ...state, currentPhase: 'declareBlockers', [`${seat}Battlefield`]: state[`${seat}Battlefield`]
    .map(c => (attackers.includes(c.name) ? { ...c, attacking: true, attackingPlayer: defender } : c)) });
  return resolve ? settle(announceZoneTargets(s)) : announceZoneTargets(s);
};
/** What the open aim of a trigger offers `seat` (the names, or the seats). */
export const offered = (state, seat = 'player') => {
  const item = state.stack.find(i => i.instanceId === state.pendingZoneTarget?.stackItemId);
  return item ? zoneTargetCandidates(state, announcedTriggerSpec(item), seat).map(c => c.name || c.instanceId) : null;
};
