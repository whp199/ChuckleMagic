// EDHREC cluster 218 — blitz (CR 702.152): "If you cast this spell for its
// blitz cost, it gains haste and 'When this creature dies, draw a card.'
// Sacrifice it at the beginning of the next end step."
//
// The dash shape (cluster 58): an alternative cost the cast stamps
// (`blitzed`), consumed by the entry (mutations.js enterBattlefield), which
// gives THIS object `blitzHaste` (read by hasKeyword), `blitzDraw` and a
// delayed departure record keyed by `blitzId` that sacrifices it at the
// beginning of the next end step. The granted death trigger is an inherent
// trigger read here off the departing object, so it survives the cleanup
// step and ends with the object (CR 400.7). Only a mana blitz cost is served;
// "Blitz—{2}{B}{B}, Pay 2 life." and a blitz from the graveyard are not.
import {isEliminated,labelFor} from './seats';
import {applyMutations} from './mutations';

export const blitzDeathTriggersFor = (state, event, makeId) => {
  const source = event.subject;
  if (event.type !== 'dies' || event.leftGame || !source?.blitzDraw || isEliminated(state, event.controller)) return { state, items: [] };
  return { state, items: [{
    instanceId: makeId('trigger'), controller: event.controller, isTrigger: true,
    card: { instanceId: makeId('trigger_card'), name: `${source.name} — Blitz`, typeLine: 'Triggered Ability', isTrigger: true,
      originalCard: source, blitzDraw: true, rulesText: 'When this creature dies, draw a card.' }
  }] };
};

export const resolveBlitzDraw = (state, item, ctx) => {
  const next = { ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId),
    logHistory: [...state.logHistory, `[Blitz] "${item.card.originalCard?.name || 'The creature'}" died — ${labelFor(item.controller)} draws a card.`] };
  return { handled: true, state: applyMutations(next, [{ type: 'DRAW_CARDS', controller: item.controller, amount: 1 }], item.controller, { ...ctx, resolvingCard: null }) };
};
