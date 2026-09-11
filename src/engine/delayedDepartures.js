import { seatsOf, isEliminated } from './seats';
import { endStepKeyOf } from './phases';

// These abilities belong to the effect's controller, independently of the
// source and token. Consume the record when it triggers, even if countered.
export const departureTriggersFor = (state, event, makeId) => {
  if (event.type !== 'endStep' || !state.delayedDepartures?.length) return { state, items: [] };
  const live = state.delayedDepartures.filter(r => seatsOf(state).includes(r.controller) && !isEliminated(state, r.controller));
  const due = live.filter(r => !r.after || r.after !== endStepKeyOf(state, r.controller));
  if (!due.length && live.length === state.delayedDepartures.length) return { state, items: [] };
  return {
    state: { ...state, delayedDepartures: live.filter(r => !due.includes(r)) },
    items: due.map(r => ({ instanceId: makeId('stack'), controller: r.controller, isTrigger: true,
      card: { instanceId: makeId('trigger'), name: `${r.sourceName} Delayed ${r.action === 'return'?'Return':r.action === 'exile' ? 'Exile' : 'Sacrifice'}`,
        typeLine: 'Triggered Ability', isTrigger: true, delayedDeparture: r,
        rulesText: r.action==='return'?'Return that card to the battlefield.':`${r.action === 'exile' ? 'Exile' : 'Sacrifice'} ${r.unearthId?'that permanent':'the token'}.` } }))
  };
};
