// A draw replacement must finish before the hand is offered. An entry choice
// must finish before checking what was put onto the battlefield this way.
import { toMutations, drawThenPutOneShape, compiledSpellEffects } from './abilities';
import { applyMutations } from './mutations';
import { eventFactsOf } from './eventAmount';
import { putCandidates, aiPutPick } from './handPuts';
import { seatIsHuman, findPermanent, labelFor } from './seats';
import { effectiveTypeLine } from './replacements';
import { computeStatics } from './statics';
import { registerResumer } from './resumers';
import { orderNewControllerTriggers } from './triggerOrder';
import { reboundsOnResolution } from './rebound';

const sourceOf = item => item.card.originalCard || item.card;
const deferred = ctx => ({ ...ctx, resolvingCard: null, deferStateBasedActions: true,
  deferTriggerAnnouncement: true, forceStackTriggers: true });

export const finishDrawPut = (state, data, rawCtx = {}) => {
  const { item, bonus, cardId } = data, side = item.controller;
  const placed = cardId && findPermanent(state, cardId)?.card;
  const qualifies = placed && bonus && effectiveTypeLine(placed, computeStatics(state)).split(/\s+/).includes(bonus.subtype);
  const baseline = state.stack.filter(i => i.instanceId !== item.instanceId);
  const ctx = { ...rawCtx, deferStateBasedActions: false, deferTriggerAnnouncement: true, forceStackTriggers: true,
    resolvingCard: item.card.isTrigger || item.card.isAbility ? null : item.card,
    ...(item.exileOnResolve ? { exileOnResolve: true } : {}), ...(item.exileScope ? { exileScope: item.exileScope } : {}),
    ...(reboundsOnResolution(item) ? { rebound: true } : {}) };
  const next = applyMutations({ ...state, stack: baseline },
    qualifies ? [{ type: 'CHANGE_LIFE', target: side, amount: bonus.amount }] : [], side, ctx);
  return orderNewControllerTriggers(next, baseline);
};

const putChosen = (state, data, cardId, ctx) => {
  const { item, put } = data;
  const chosen = putCandidates(state, item.controller, put).find(c => c.instanceId === cardId);
  return applyMutations(state, [
    ...(chosen ? [{ type: 'PUT_FROM_HAND', controller: item.controller, cardId: chosen.instanceId, types: put.types, tapped: !!put.tapped }]
      : [{ type: 'LOG_MESSAGE', message: `[Put] "${sourceOf(item).name}": ${labelFor(item.controller)} puts no card onto the battlefield.` }]),
    { ...data, type: 'FINISH_DRAW_PUT', cardId: chosen?.instanceId || null }
  ], item.controller, deferred(ctx));
};

registerResumer('drawThenPut', (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => putChosen(state, request.payload, answers.at(-1)?.answer?.[0], ctx) }));

export const beginDrawPutChoice = (state, data, ctx = {}) => {
  const { item, put } = data, cards = putCandidates(state, item.controller, put);
  if (!cards.length || !seatIsHuman(state, item.controller)) return putChosen(state, data, aiPutPick(cards)?.instanceId, ctx);
  return { ...state, pendingResolutionChoice: drawPutRequest(state, data) };
};

const drawPutRequest = (state, data) => {
  const { item, put } = data, cards = putCandidates(state, item.controller, put);
  return {
    type: 'resolutionChoice', kind: 'cards', controller: item.controller, who: item.controller, audience: item.controller,
    cards, min: 0, max: 1, sourceCardName: sourceOf(item).name, resumeKey: 'drawThenPut', remainingSeats: [], answers: [],
    prompt: `"${sourceOf(item).name}": you may put a ${put.types.join(' or ')} card from your hand onto the battlefield${put.tapped ? ' tapped' : ''}.`,
    payload: data
  };
};

export const validDrawPutData = (state, data) => {
  const item = state.stack?.find(i => i.instanceId === data?.item?.instanceId);
  const shape = item && drawThenPutOneShape(item.card.ability || compiledSpellEffects(item.card)[0]);
  return !!shape && JSON.stringify(item) === JSON.stringify(data.item) && JSON.stringify(shape.put) === JSON.stringify(data.put) &&
    JSON.stringify(shape.bonus || null) === JSON.stringify(data.bonus);
};
export const validDrawPutRequest = (state, request) => validDrawPutData(state, request.payload) &&
  seatIsHuman(state, request.controller) && JSON.stringify(request) === JSON.stringify(drawPutRequest(state, request.payload));

export const resolveDrawThenPut = (state, item, shape, ctx = {}) => ({ handled: true,
  state: applyMutations(state, [
    ...toMutations({ effects: [shape.draw] }, { state, controller: item.controller, sourceCard: sourceOf(item),
      ...(item.card.isTrigger ? eventFactsOf(item.triggerContext, item.card.ability) : {}) }),
    { type: 'DRAW_THEN_PUT_CHOICE', item, put: shape.put, bonus: shape.bonus || null }
  ], item.controller, deferred(ctx)) });
