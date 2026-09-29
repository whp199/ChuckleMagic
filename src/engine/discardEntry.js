import { zoneKey } from './seats';

// Mox Diamond is an entry replacement, never a cast cost or an ETB trigger.
// Match the entire instruction so a new, unsupported rider gets no credit.
export const discardEntryShape = card => {
  const name = String(card?.name || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const self = `(?:this (?:artifact|creature|permanent)|${name || '(?!)'})`;
  return new RegExp(`^If ${self} would enter(?: the battlefield)?, you may discard a land card instead\\. If you do, put ${self} onto the battlefield\\. If you don't, put it into its owner's graveyard\\.$`, 'i')
    .test(String(card?.rulesText || '').trim());
};
export const hasDiscardEntry = card => String(card?.rulesText || '').split('\n')
  .some(rulesText => discardEntryShape({ ...card, rulesText }));
export const discardEntryCards = (state, card, who, reserved = []) =>
  (state[zoneKey(who, 'Hand')] || []).filter(c => c.instanceId !== card.instanceId &&
    !reserved.includes(c.instanceId) && /\bland\b/i.test(c.typeLine || ''));
export const discardEntryAnswer = (answers, key) => answers?.find(a => a.cardId === key)?.chosenDiscard;
export const discardEntryRequest = (state, card, controller, payload, choiceCard = card, reserved = []) => {
  const cards = discardEntryCards(state, card, controller, reserved);
  return { kind: 'discardEntry', cardId: `${card.instanceId}:discard-entry`, cardName: choiceCard.name, choiceCard,
    controller, chosen: null, options: [...cards.map(c => c.instanceId), 'decline'],
    optionLabels: [...cards.map(c => `Discard ${c.name}`), 'Put it into its owner’s graveyard'], ...payload };
};
