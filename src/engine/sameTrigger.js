// Which triggers on the stack are the same thing over again, so that players
// see, order and answer them as one (services/stackRuns.js, triggerOrder.js).

import { rememberText } from './rememberedReads';

/** So many of the same are treated as one. */
export const LONG_RUN = 10;

const empty = (value) => value === undefined || value === null || value === false || Array.isArray(value) && !value.length;
const sameBut = (a, b, besides) => [...new Set([...Object.keys(a), ...Object.keys(b)])]
  .every(key => besides.has(key) || a[key] === b[key] || empty(a[key]) && empty(b[key]));
const OWN_OF_ITEM = new Set(['instanceId', 'card', 'triggerContext']);
const OWN_OF_CARD = new Set(['instanceId', 'originalCard', 'ability']);
const AIMED = ['targetCardId', 'targetCardIds', 'targetSide', 'targetPlayer', 'targets', 'chosenModes', 'xValue', 'countered', 'byHand'];

/** Is `b` the same trigger as `a` over again: of the same player, the same words of a card of the same name? */
export const isSameTrigger = (a, b) => a.controller === b.controller && sameBut(a, b, OWN_OF_ITEM) && !!b.card && sameBut(a.card, b.card, OWN_OF_CARD) &&
  a.card.originalCard?.name === b.card.originalCard?.name && a.card.ability?.raw === b.card.ability?.raw && a.triggerContext?.eventType === b.triggerContext?.eventType;

const asksForAChoice = rememberText(text => /\btargets?\b|\bchoose\b/i.test(text || ''));
export const neitherAimsNorChooses = (item) => !!item?.isTrigger && !!item.card?.ability && !item.card.ability.targetSpec &&
  !asksForAChoice(item.card.ability.raw) && AIMED.every(key => empty(item[key]));

const happenedTo = (item) => item.triggerContext?.subject?.instanceId;
/**
 * `items` sorted into kinds of which it makes no difference in what order they
 * resolve: the same trigger, without a target or a choice, of the same event.
 * Of ten or more the events may differ.
 */
export const kindsOfTriggers = (items) => {
  const alike = [];
  for (const item of items) {
    const kind = neitherAimsNorChooses(item) && alike.find(([first]) => neitherAimsNorChooses(first) && isSameTrigger(first, item));
    if (kind) kind.push(item); else alike.push([item]);
  }
  return alike.flatMap(kind => {
    if (kind.length >= LONG_RUN) return [kind];
    const byEvent = new Map();
    for (const item of kind) byEvent.set(happenedTo(item), [...(byEvent.get(happenedTo(item)) || []), item]);
    return [...byEvent.values()];
  });
};
