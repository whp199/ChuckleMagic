// EDHREC cluster 216 — earthbend's "When it dies or is exiled, return it to
// the battlefield tapped." One trigger per earthbend the land took
// (`earthbentOf.returns`, engine/earthbend.js), controlled by the seat that
// controlled the land. The departure funnel (events.js emitPermanentLeft)
// links the card in its new zone (`departureReturn`, the marker the printed
// departure returns use); the link is cleared by the card's next move, so a
// card that left the graveyard or exile first is a new object and stays put
// (CR 400.7). It returns under its owner's control — "return it to the
// battlefield" names no one else. A token has no card to return.
import {isEliminated,labelFor} from './seats';
import {applyMutations} from './mutations';

const departedZone = event => event.type === 'dies' ? 'graveyard'
  : event.type === 'leavesBattlefield' && event.payload?.departureZone === 'exile' ? 'exile' : null;

export const earthbendTriggersFor = (state, event, makeId) => {
  const source = event.subject;
  const zone = departedZone(event);
  // EDHREC cluster 258 — an awakened land took no earthbend: no return.
  const returns = source?.earthbentOf ? Number(source.earthbentOf.returns ?? 1) || 0 : 0;
  if (!zone || event.leftGame || returns <= 0 || source.isToken || isEliminated(state, event.controller)) return { state, items: [] };
  const link = event.payload?.departureReturn || null;
  const items = Array.from({ length: returns }, () => ({
    instanceId: makeId('trigger'), controller: event.controller, isTrigger: true,
    card: { instanceId: makeId('trigger_card'), name: `${source.name} — Earthbend`, typeLine: 'Triggered Ability', isTrigger: true,
      originalCard: source, keywordReturn: { kind: 'earthbend', zone, ...(link || {}) },
      rulesText: 'Return it to the battlefield tapped.' }
  }));
  return { state, items };
};

export const resolveEarthbendReturn = (state, item, ctx) => {
  const link = item.card.keywordReturn;
  const card = link.objectId && !isEliminated(state, link.owner) && (state[link.zoneKey] || [])
    .find(c => !c.isToken && c.instanceId === link.cardId && c.departureReturn?.id === link.objectId && c.departureReturn.zoneKey === link.zoneKey);
  const name = item.card.originalCard?.name || 'The land';
  const next = { ...state, stack: state.stack.filter(i => i.instanceId !== item.instanceId), logHistory: [...state.logHistory,
    card ? `[Earthbend] "${card.name}" returns to the battlefield tapped under ${labelFor(link.owner)}'s control.`
      : `[Earthbend] "${name}" is no longer the card that left the battlefield — it stays where it is.`] };
  return { handled: true, state: applyMutations(next, card ? [{ type: 'MOVE_CARD', cardId: card.instanceId, to: 'battlefield',
    controller: link.owner, tapped: true }] : [], item.controller, { ...ctx, resolvingCard: null, forceStackTriggers: true }) };
};
