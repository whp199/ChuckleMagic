import { canChooseDraw } from './drawLimits';
import { sylvanLibraryShape } from './sylvanLibraryShape';
import { applyMutations } from './mutations';
import { seatIsHuman, zoneKey } from './seats';
import { turnOrdinal } from './phases';
import { isLifeLocked } from './playerProtection';
import { registerResumer } from './resumers';
import { orderNewControllerTriggers } from './triggerOrder';

const deferred = ctx => ({ ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
const candidates = (state, side) => (state[zoneKey(side, 'Hand')] || []).filter(c => c.drawnAtTurn === turnOrdinal(state));
const pop = (state, itemId) => ({ ...state, stack: state.stack.filter(i => i.instanceId !== itemId) });
const finish = (state, data, ctx) => {
  const baseline = state.stack.filter(i => i.instanceId !== data.itemId);
  return orderNewControllerTriggers(applyMutations(pop(state, data.itemId), [], data.controller,
    { ...ctx, resolvingCard: null, deferStateBasedActions: false, forceStackTriggers: true }), baseline);
};
const canPay = (state, who) => state[zoneKey(who, 'Life')] >= 4 && !isLifeLocked(state, who);
const request = (state, data) => {
  const item = state.stack.find(i => i.instanceId === data.itemId), name = item.card.originalCard.name;
  const common = { type: 'resolutionChoice', controller: data.controller, who: data.controller, audience: data.controller,
    sourceCardName: name, resumeKey: 'drawAndReturn', remainingSeats: [], answers: [], payload: data };
  if (data.stage === 'offer') return { ...common, kind: 'options', labels: ['Draw two additional cards', 'Decline'], min: 1, max: 1 };
  if (data.stage === 'choose') {
    const cards = candidates(state, data.controller), n = Math.min(2, cards.length);
    return { ...common, kind: 'cards', cards, min: n, max: n,
      prompt: 'Choose two cards drawn this turn. For each, pay 4 life or return it to the top of your library.' };
  }
  const c = candidates(state, data.controller).find(c => c.instanceId === data.ids[0]);
  return { ...common, kind: 'options', labels: [...(canPay(state, data.controller) ? [`Pay 4 life to keep ${c.name}`] : []),
    `Put ${c.name} on top of your library`], min: 1, max: 1 };
};
const walk = (state, data, ctx) => {
  if (data.stage === 'offer' && !canChooseDraw(state, data.controller, 2)) return finish(state, data, ctx);
  if (data.stage === 'choose' && !candidates(state, data.controller).length) return finish(state, data, ctx);
  if (data.stage === 'pay') {
    data = { ...data, ids: data.ids.filter(id => candidates(state, data.controller).some(c => c.instanceId === id)) };
    if (!data.ids.length) return finish(state, data, ctx);
  }
  if (seatIsHuman(state, data.controller)) return { ...state, pendingResolutionChoice: request(state, data) };
  const answer = data.stage === 'offer' ? 0 : data.stage === 'choose' ? candidates(state, data.controller)
    .slice().sort((a, b) => (a.cmc || 0) - (b.cmc || 0)).slice(0, 2).map(c => c.instanceId) :
    canPay(state, data.controller) && state[zoneKey(data.controller, 'Life')] > 12 ? 0 : (canPay(state, data.controller) ? 1 : 0);
  return settle(state, data, answer, ctx);
};
const settle = (state, data, answer, ctx) => {
  if (data.stage === 'offer') {
    if (answer !== 0 || !canChooseDraw(state, data.controller, 2)) return finish(state, data, ctx);
    return applyMutations(state, [{ type: 'DRAW_CARDS', controller: data.controller, amount: 2 },
      { type: 'FINISH_DRAW_RETURN', itemId: data.itemId, controller: data.controller }], data.controller, deferred(ctx));
  }
  if (data.stage === 'choose') {
    const legal = candidates(state, data.controller).map(c => c.instanceId);
    if (!Array.isArray(answer) || new Set(answer).size !== Math.min(2, legal.length) || answer.length !== Math.min(2, legal.length) ||
      !answer.every(id => legal.includes(id))) return walk(state, data, ctx);
    return walk(state, { ...data, stage: 'pay', ids: answer }, ctx);
  }
  const pay = canPay(state, data.controller) && answer === 0;
  const next = applyMutations(state, pay ? [{ type: 'CHANGE_LIFE', target: data.controller, amount: -4 }] :
    [{ type: 'MOVE_CARD', cardId: data.ids[0], to: 'library', position: 'top', unrevealed: true }], data.controller, deferred(ctx));
  return walk(next, { ...data, ids: data.ids.slice(1) }, ctx);
};
registerResumer('drawAndReturn', (req, ctx) => ({ decide: () => null,
  settle: (state, answers) => settle(state, req.payload, answers.at(-1)?.answer, ctx) }));
export const finishDrawReturn = (state, data, ctx) => walk(state, { ...data, stage: 'choose' }, ctx);
export const resolveDrawReturn = (state, item, ctx = {}) => ({ handled: true,
  state: walk(state, { itemId: item.instanceId, controller: item.controller, stage: 'offer' }, ctx) });
export const validDrawReturnRequest = (state, req) => {
  const data = req.payload, item = state.stack?.find(i => i.instanceId === data?.itemId);
  if (!item?.card?.isTrigger || !sylvanLibraryShape(item.card.ability) || item.controller !== data.controller ||
      !['offer', 'choose', 'pay'].includes(data.stage) || data.stage === 'pay' &&
      (!Array.isArray(data.ids) || !data.ids.length || data.ids.length > 2 || new Set(data.ids).size !== data.ids.length ||
        !data.ids.every(id => candidates(state, data.controller).some(c => c.instanceId === id)))) return false;
  return JSON.stringify(req) === JSON.stringify(request(state, data));
};
