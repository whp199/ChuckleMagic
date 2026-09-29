import { sacrificePool } from './abilities';
import { sharedSacrificeShape } from './sharedSacrificeShape';
import { applyMutations } from './mutations';
import { computeStatics } from './statics';
import { effectiveTypeLine } from './replacements';
import { zoneKey, seatIsHuman, apnapOrder, isEliminated } from './seats';
import { registerResumer } from './resumers';
import { orderNewControllerTriggers } from './triggerOrder';
const TYPES = ['artifact', 'battle', 'creature', 'enchantment', 'kindred', 'land', 'planeswalker'];
const firstTypes = TYPES.filter(t => !['battle', 'kindred'].includes(t));
const typesOf = (card, state) => TYPES.filter(t => new RegExp(`\\b${t}\\b`, 'i').test(effectiveTypeLine(card, computeStatics(state)).split(/[—–]/)[0]));
const pool = (state, data, who) => sacrificePool(state[zoneKey(who, 'Battlefield')], (data.types || firstTypes).join(' or '), { staticsMap: computeStatics(state) });
const whoOf = data => data.stage === 'offer' ? data.controller : data.facingSeats[data.index];
const deferred = ctx => ({ ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true });
const request = (state, data) => ({ type: 'resolutionChoice', kind: 'cards', controller: data.controller,
  who: whoOf(data), audience: whoOf(data), sourceCardName: 'Braids, Arisen Nightmare',
  cards: pool(state, data, whoOf(data)), min: 0, max: 1,
  prompt: data.stage === 'offer' ? 'You may sacrifice one permanent. Declining ends this ability.' :
    'You may sacrifice a permanent sharing a card type. Declining loses 2 life and lets the ability’s controller draw a card.',
  resumeKey: 'sharedSacrifice', remainingSeats: [], answers: [], payload: data });
const finish = (state, data, ctx) => {
  const live = data.answers.filter(a => !isEliminated(state, a.who));
  const mutations = live.filter(a => a.id).map(a => ({ type: 'MOVE_CARD', cardId: a.id, to: 'graveyard', sacrifice: true }));
  for (const a of live.filter(a => !a.id)) mutations.push({ type: 'CHANGE_LIFE', target: a.who, amount: -2 },
    { type: 'DRAW_CARDS', controller: data.controller, amount: 1 });
  const next = applyMutations({ ...state, stack: state.stack.filter(i => i.instanceId !== data.itemId) }, mutations, data.controller,
    { ...ctx, resolvingCard: null, forceStackTriggers: true });
  return orderNewControllerTriggers(next, data.previousStack);
};
const walk = (state, data, ctx) => {
  if (data.stage === 'opponents') {
    while (data.index < data.facingSeats.length && isEliminated(state, data.facingSeats[data.index])) data = { ...data, index: data.index + 1 };
    if (data.index >= data.facingSeats.length) return finish(state, data, ctx);
  }
  const who = whoOf(data), cards = pool(state, data, who);
  if (seatIsHuman(state, who) && cards.length) return { ...state, pendingResolutionChoice: request(state, data) };
  const best = cards.slice().sort((a, b) => Number(!!a.isCommander) - Number(!!b.isCommander) || (a.cmc || 0) - (b.cmc || 0))[0];
  const pay = best && (data.stage === 'offer' || best.isToken || (best.cmc || 0) <= 2 || state[zoneKey(who, 'Life')] <= 2);
  return settle(state, data, pay ? [best.instanceId] : [], ctx);
};
const settle = (state, data, ids, ctx) => {
  const who = whoOf(data), legal = pool(state, data, who);
  if (!Array.isArray(ids) || ids.length > 1 || ids.some(id => !legal.some(c => c.instanceId === id))) return walk(state, data, ctx);
  const id = ids[0] || null;
  if (data.stage === 'offer') {
    if (!id) return finish(state, data, ctx);
    const types = typesOf(legal.find(c => c.instanceId === id), state);
    const next = applyMutations(state, [{ type: 'MOVE_CARD', cardId: id, to: 'graveyard', sacrifice: true }], data.controller, deferred(ctx));
    return walk(next, { ...data, stage: 'opponents', types, facingSeats: apnapOrder(state).filter(s => s !== data.controller), index: 0 }, ctx);
  }
  return walk(state, { ...data, index: data.index + 1, answers: [...data.answers, { who, id }] }, ctx);
};
registerResumer('sharedSacrifice', (req, ctx) => ({ decide: () => null,
  settle: (state, answers) => settle(state, req.payload, answers.at(-1)?.answer, ctx) }));
export const resolveSharedSacrifice = (state, item, ctx = {}) => ({ handled: true, state: walk(state,
  { itemId: item.instanceId, controller: item.controller, stage: 'offer', answers: [],
    previousStack: state.stack.filter(i => i.instanceId !== item.instanceId) }, ctx) });
export const validSharedSacrificeRequest = (state, req) => {
  const d = req.payload, item = state.stack?.find(i => i.instanceId === d?.itemId);
  if (!item?.card?.isTrigger || !sharedSacrificeShape(item.card.ability) || item.controller !== d.controller ||
      !['offer', 'opponents'].includes(d.stage) || !Array.isArray(d.answers) || !Array.isArray(d.previousStack) ||
      d.stage === 'opponents' && (!Array.isArray(d.types) || !d.types.length || d.types.some(t => !TYPES.includes(t)) ||
        !Array.isArray(d.facingSeats) || !Number.isInteger(d.index) || d.index < 0 || d.index >= d.facingSeats.length)) return false;
  return JSON.stringify(req) === JSON.stringify(request(state, d));
};
