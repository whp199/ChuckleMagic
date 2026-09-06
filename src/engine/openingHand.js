import { liveSeats, zoneKey, seatIsHuman, labelFor } from './seats';
import { applyMutations } from './mutations';

// CR 103.6: after all mulligans, each seat finishes its actions in starting
// player order. This recognizes the unconditional Leyline sentence only.
export const openingHandClauseServed = card => {
  const name = String(card?.name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^If (?:this card|${name || '(?!)'}) is in your opening hand, you may begin the game with it on the battlefield\\.$`, 'i')
    .test(String(card?.rulesText || '').trim());
};
const eligible = card => String(card?.rulesText || '').split('\n')
  .some(rulesText => openingHandClauseServed({ ...card, rulesText }));
export const openingHandCards = state => {
  const request = state?.openingHandActions?.[0];
  return request ? (state[zoneKey(request.who, 'Hand')] || []).filter(c => request.cardIds.includes(c.instanceId)) : [];
};
const put = (state, card, who) => {
  const next = applyMutations(state, [{ type: 'MOVE_CARD', cardId: card.instanceId,
    to: 'battlefield', controller: who, summoningSickness: false }]);
  return { ...next, logHistory: [...(next.logHistory || []), `${labelFor(who)} begins the game with ${card.name} on the battlefield.`] };
};
export const advanceOpeningHandActions = state => {
  if (state?.mulliganPhase !== 'opening') return state;
  let next = state;
  while (next.openingHandActions?.length) {
    const request = next.openingHandActions[0];
    const cards = openingHandCards(next);
    if (cards.length && liveSeats(next).includes(request.who)) {
      if (seatIsHuman(next, request.who)) return next;
      for (const card of cards) next = put(next, card, request.who);
    }
    next = { ...next, openingHandActions: next.openingHandActions.slice(1) };
  }
  return { ...next, mulliganPhase: null, openingHandActions: null,
    logHistory: [...(next.logHistory || []), 'Turn 1 begins.'] };
};
export const beginOpeningHandActions = state => {
  if (!state?.mulliganPhase || state.mulliganPhase === 'opening' ||
      !liveSeats(state).every(who => state[zoneKey(who, 'MulliganState')] === 'kept')) return state;
  const openingHandActions = liveSeats(state).map(who => ({ who,
    cardIds: (state[zoneKey(who, 'Hand')] || []).filter(eligible).map(c => c.instanceId) }));
  return advanceOpeningHandActions({ ...state, mulliganPhase: 'opening', openingHandActions,
    logHistory: [...(state.logHistory || []), 'Mulligan phase complete.'] });
};
export const chooseOpeningHandAction = (state, cardId = null) => {
  if (state?.mulliganPhase !== 'opening' || !state.openingHandActions?.length) return state;
  const request = state.openingHandActions[0];
  if (cardId == null) return advanceOpeningHandActions({ ...state, openingHandActions: state.openingHandActions.slice(1) });
  const card = openingHandCards(state).find(c => c.instanceId === cardId);
  if (!card) return state;
  return advanceOpeningHandActions(put(state, card, request.who));
};
