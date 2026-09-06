import { turnOrdinal } from './phases';
import { isEliminated, seatIsHuman, zoneKey } from './seats';
import { applyMutations } from './mutations';
import { registerResumer } from './resumers';

export const scheduleUpkeepDraw = (state, record) => ({ ...state,
  delayedDraws: [...(state.delayedDraws || []), { ...record, createdTurn: turnOrdinal(state) }] });

export const upkeepDrawTriggersFor = (state, event, makeId) => {
  if (event.type !== 'upkeep') return { state, items: [] };
  const live = (state.delayedDraws || []).filter(r => !isEliminated(state, r.controller));
  const due = live.filter(r => turnOrdinal(state) > r.createdTurn);
  if (!due.length && live.length === (state.delayedDraws || []).length) return { state, items: [] };
  return { state: { ...state, delayedDraws: live.filter(r => !due.includes(r)) },
    items: due.map(r => ({ instanceId: makeId('stack'), controller: r.controller, isTrigger: true,
      card: { instanceId: makeId('trigger'), isTrigger: true, typeLine: 'Triggered Ability',
        name: `${r.sourceName} — delayed draw`, delayedDraw: r,
        rulesText: `${r.who} ${r.optional ? 'may draw up to' : 'draws'} ${r.amount} card(s).` } })) };
};
const finish = (state, item, amount, ctx) => {
  const record = item.card.delayedDraw;
  const next = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  return isEliminated(state, record.who) ? next : applyMutations(next,
    [{ type: 'DRAW_CARDS', controller: record.who, amount: Math.max(0, Math.min(record.amount, Number(amount) || 0)) }], item.controller, ctx);
};
registerResumer('delayedDraw', (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => finish(state, request.payload.item, answers.at(-1)?.answer, ctx) }));
export const resolveDelayedDraw = (state, item, ctx = {}) => {
  const r = item.card.delayedDraw;
  if (!r.optional || !seatIsHuman(state, r.who) || isEliminated(state, r.who)) {
    const n = r.optional ? Math.min(r.amount, (state[zoneKey(r.who, 'Library')] || []).length) : r.amount;
    return { handled: true, state: finish(state, item, n, ctx) };
  }
  return { handled: true, requests: [{ type: 'chooseOne', who: r.who, audience: r.who, controller: item.controller,
    sourceCardName: item.card.name, min: 1, max: 1,
    labels: Array.from({ length: r.amount + 1 }, (_, n) => n ? `Draw ${n} card${n === 1 ? '' : 's'}` : 'Do not draw'),
    resumeKey: 'delayedDraw', remainingSeats: [], answers: [], payload: { item } }] };
};
