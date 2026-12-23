import { liveSeats, seatsOf, zoneKey, seatIsHuman, labelFor } from './seats';
import { applyMutations } from './mutations';

// CR 103.6: after all mulligans, each seat finishes its actions in starting
// player order. Caverns' exile happens after it is placed, before the next action.
export const openingHandShape = card => {
  const name = String(card?.name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const self = `(?:this card|${name || '(?!)'})`;
  const line = String(card?.rulesText || '').trim();
  if (new RegExp(`^If ${self} is in your opening hand, you may begin the game with (?:it|${self}) on the battlefield\\.$`, 'i').test(line)) return { kind: 'begin' };
  if (new RegExp(`^If ${self} is in your opening hand and you(?:'re| are) not (?:the starting player|playing first), you may begin the game with (?:it|${self}) on the battlefield with a luck counter on it\\. If you do, exile a card from your hand\\.$`, 'i').test(line)) return { kind: 'luck' };
  return null;
};
export const openingHandClauseServed = card => !!openingHandShape(card);
const shapeOf = card => String(card?.rulesText || '').split('\n')
  .map(rulesText => openingHandShape({ ...card, rulesText })).find(Boolean);
const eligible = (card, state, who) => {
  const shape = shapeOf(card);
  return !!shape && (shape.kind !== 'luck' || who !== seatsOf(state)[0]);
};
export const openingHandExile = state => state?.openingHandActions?.[0]?.exileFor || null;
export const openingHandCards = state => {
  const request = state?.openingHandActions?.[0];
  return request ? (state[zoneKey(request.who, 'Hand')] || []).filter(c => request.exileFor ||
    request.cardIds.includes(c.instanceId) && eligible(c, state, request.who)) : [];
};
const put = (state, card, who) => {
  const luck = shapeOf(card)?.kind === 'luck';
  const next = applyMutations(state, [{ type: 'MOVE_CARD', cardId: card.instanceId,
    to: 'battlefield', controller: who, summoningSickness: false, ...(luck ? { entryCounters: { luck: 1 } } : {}) }], who,
    { deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
  return { ...next, openingHandActions: [{ ...next.openingHandActions[0], ...(luck ? { exileFor: card.name } : {}) }, ...next.openingHandActions.slice(1)],
    logHistory: [...(next.logHistory || []), `${labelFor(who)} begins the game with ${card.name} on the battlefield.`] };
};
const exile = (state, card, who) => {
  const next = applyMutations(state, [{ type: 'MOVE_CARD', cardId: card.instanceId, to: 'exile', controller: who }], who,
    { deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
  const request = { ...next.openingHandActions[0] }; delete request.exileFor;
  return { ...next, openingHandActions: [request, ...next.openingHandActions.slice(1)] };
};
export const advanceOpeningHandActions = state => {
  if (state?.mulliganPhase !== 'opening') return state;
  let next = state;
  while (next.openingHandActions?.length) {
    const request = next.openingHandActions[0];
    const cards = openingHandCards(next);
    if (cards.length && liveSeats(next).includes(request.who)) {
      if (seatIsHuman(next, request.who)) return next;
      // Re-read after each action: an exiled opening card is no longer eligible.
      next = request.exileFor ? exile(next, cards.at(-1), request.who) : put(next, cards[0], request.who);
      continue;
    }
    if (request.exileFor) {
      // Do as much as possible when Caverns was the only card in hand.
      const cleared = { ...request }; delete cleared.exileFor;
      next = { ...next, openingHandActions: [cleared, ...next.openingHandActions.slice(1)] };
      continue;
    }
    next = { ...next, openingHandActions: next.openingHandActions.slice(1) };
  }
  // 0.101.0 — the log says who plays first, at every table size.
  return { ...next, mulliganPhase: null, openingHandActions: null,
    logHistory: [...(next.logHistory || []), `${labelFor(next.activePlayer || seatsOf(next)[0])} goes first.`, 'Turn 1 begins.'] };
};
export const beginOpeningHandActions = state => {
  if (!state?.mulliganPhase || state.mulliganPhase === 'opening' ||
      !liveSeats(state).every(who => state[zoneKey(who, 'MulliganState')] === 'kept')) return state;
  const openingHandActions = liveSeats(state).map(who => ({ who,
    cardIds: (state[zoneKey(who, 'Hand')] || []).filter(c => eligible(c, state, who)).map(c => c.instanceId) }));
  return advanceOpeningHandActions({ ...state, mulliganPhase: 'opening', openingHandActions,
    logHistory: [...(state.logHistory || []), 'Mulligan phase complete.'] });
};
export const chooseOpeningHandAction = (state, cardId = null) => {
  if (state?.mulliganPhase !== 'opening' || !state.openingHandActions?.length) return state;
  const request = state.openingHandActions[0];
  if (cardId == null) return request.exileFor ? state : advanceOpeningHandActions({ ...state, openingHandActions: state.openingHandActions.slice(1) });
  const card = openingHandCards(state).find(c => c.instanceId === cardId);
  if (!card) return state;
  return advanceOpeningHandActions(request.exileFor ? exile(state, card, request.who) : put(state, card, request.who));
};
