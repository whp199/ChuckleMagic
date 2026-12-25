// The printed cards of zone-changes.json at a four-seat table, played through
// the engine's own actions.
import fixture from './fixtures/zone-changes.json';
import { fourSeatState, SEATS } from './deckd.fixture';
import { compileAbilities } from '../abilities';
import { applyAiAction } from '../aiExecutor';
import { emitEvent } from '../events';
import { viewFor, fromView, swapAction } from '../mirror';
import { applyMutations } from '../mutations';
import { resolveScriptedItem } from '../resolution';
import { runStateBasedActions } from '../sba';

export { SEATS };
let seq = 0;
export const card = (name, owner = 'ai', extra = {}) => {
  const base = fixture.cards.find(c => c.name === name || c.name.startsWith(`${name} // `));
  if (!base) throw new Error(`${name} is not in zone-changes.json`);
  return { ...base, instanceId: `${owner}_zc_${++seq}`, owner, summoningSickness: false, enteredAt: seq, counters: {}, tapped: false, ...extra };
};
export const cards = (n, name, owner = 'ai') => Array.from({ length: n }, () => card(name, owner));
export const ctx = { forceStackTriggers: true, deferTriggerAnnouncement: true };
export const table = (over = {}) => ({ ...fourSeatState({ activePlayer: 'ai', priorityPlayer: 'ai', currentPhase: 'main1', entryOrdinal: 9000 }),
  ...Object.fromEntries(SEATS.map(seat => [`${seat}Library`, cards(8, 'Forest', seat)])), ...over });
export const human = (s, seat = 'player') => ({ ...s, seats: { ...s.seats, [seat]: { kind: 'human' } } });
const pool = () => ({ W: 9, U: 9, B: 9, R: 9, G: 9, C: 9 });
export const act = (s, who, action) => fromView(applyAiAction(viewFor({ ...s, priorityPlayer: who, [`${who}ManaPool`]: pool() }, who), swapAction(action, who, 'ai'), ctx).state, who);
export const cast = (s, who, c, extra = {}) => act({ ...s, [`${who}Hand`]: [...s[`${who}Hand`], c] }, who, { type: 'CAST_SPELL', cardId: c.instanceId, ...extra });
export const activate = (s, who, c, index, extra = {}) => act(s, who, { type: 'ACTIVATE_ABILITY', cardId: c.instanceId,
  abilityId: compileAbilities(c).filter(a => a.kind === 'activated' || a.kind === 'loyalty')[index].id, ...extra });
export const resolveTop = (s, extra = {}) => { const r = resolveScriptedItem(s, s.stack.at(-1), { ...ctx, ...extra }); return r.state ? runStateBasedActions(r.state, ctx) : s; };
export const drain = s => { let n = s; for (let i = 0; i < 20 && n.stack.length; i++) { const next = resolveTop(n); if (next === n) break; n = next; } return n; };
export const live = (s, c) => SEATS.flatMap(seat => s[`${seat}Battlefield`]).find(x => x.instanceId === c.instanceId);
export const where = (s, c) => SEATS.flatMap(seat => ['Battlefield', 'Exile', 'Graveyard', 'Hand', 'Library'].filter(z => (s[`${seat}${z}`] || []).some(x => x.instanceId === c.instanceId)).map(z => `${seat}${z}`));
export const names = list => (list || []).map(c => c.name).sort();
export const mutate = (s, muts, who = 'ai') => applyMutations(s, muts, who, ctx);
export const enter = (s, c, who = 'ai') => mutate({ ...s, [`${who}Hand`]: [...s[`${who}Hand`], c] }, [{ type: 'MOVE_CARD', cardId: c.instanceId, to: 'battlefield', controller: who }], who);
export const endStep = (s, who = 'ai') => emitEvent({ ...s, activePlayer: who, priorityPlayer: who, currentPhase: 'end' }, { type: 'endStep', controller: who }, ctx).state;
