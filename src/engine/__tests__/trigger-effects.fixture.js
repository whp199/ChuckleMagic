// What a trigger does once it has triggered: printed cards on a table of four,
// the event that wakes them, and their items resolved one after the other.
import corpus from './fixtures/trigger-effects.json';
import { fourSeatState, human } from './deckd.fixture';
import { emitEvent } from '../events';
import { resolveScriptedItem } from '../resolution';
import { announceZoneTargets } from '../zoneTargets';

export { human };
export const card = (name, owner = 'player', over = {}) => {
  const printed = corpus.cards.find(c => c.name === name || c.name.startsWith(`${name} //`));
  if (!printed) throw new Error(`Missing printed card: ${name}`);
  return { counters: {}, tapped: false, summoningSickness: false, ...structuredClone(printed), instanceId: `${owner}_${name}${over.n || ''}`, owner, ...over };
};
/** Four seats, `player` active; `zones` like { playerBattlefield: [...] }. */
export const table = (zones = {}, over = {}) => ({ ...fourSeatState({ activePlayer: 'player', priorityPlayer: 'player', currentPhase: 'main1' }), ...zones, ...over });
export const fire = (state, event, ctx = {}) => announceZoneTargets(emitEvent(state, event, ctx).state);
/** The top item resolved: what the resolver answers ({ handled, state, requests }). */
export const resolveTop = (state, ctx = {}) => resolveScriptedItem(state, state.stack.at(-1), ctx);
/** Every item resolved with the choices the seats make by themselves. */
export const settle = (state, ctx = {}) => {
  let s = announceZoneTargets(state);
  for (let i = 0; s.stack.length && i < 20; i++) {
    const r = resolveScriptedItem(s, s.stack.at(-1), ctx);
    if (!r.handled || r.requests?.length) throw new Error(`"${s.stack.at(-1).card.name}" waits: ${r.requests?.[0]?.type || 'not resolved'}`);
    s = announceZoneTargets(r.state);
  }
  return s;
};
export const names = zone => (zone || []).map(c => c.name);
export const find = (state, id) => Object.keys(state).filter(k => k.endsWith('Battlefield')).flatMap(k => state[k]).find(c => c.instanceId === id);
