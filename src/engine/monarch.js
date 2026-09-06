import { generateInstanceId } from '../services/gameEngine';
import { liveSeats, labelFor, apnapOrder } from './seats';

export const becomeMonarch = (state, side) => {
  if (state.monarch === side || !liveSeats(state).includes(side)) return state;
  return { ...state, monarch: side,
    logHistory: [...state.logHistory, `[Monarch] ${labelFor(side)} becomes the monarch.`] };
};

// These abilities have no source and belong to whoever was monarch when the
// event happened. Losing the crown afterwards does not change their controller.
export const monarchTriggerFor = (state, event) => {
  const controller = state.monarch;
  if (!controller || !liveSeats(state).includes(controller)) return null;
  const draw = event.type === 'endStep' && event.controller === controller;
  const take = event.type === 'combatDamageToPlayer' && event.payload?.defender === controller &&
    event.payload?.damage > 0 && /\bcreature\b/i.test(event.subject?.typeLine || '');
  if (!draw && !take) return null;
  const targetSeat = draw ? controller : event.controller;
  const id = generateInstanceId('monarch');
  return { instanceId: id, controller, isTrigger: true, card: {
    instanceId: `${id}_ability`, name: draw ? 'Monarch — draw a card' : 'Monarch — combat damage',
    typeLine: 'Triggered Ability', isTrigger: true, manaCost: '', cmc: 0,
    rulesText: draw ? `${labelFor(targetSeat)} draws a card.` : `${labelFor(targetSeat)} becomes the monarch.`,
    monarchAction: { kind: draw ? 'draw' : 'take', targetSeat }
  } };
};

export const insertMonarchTrigger = (before, result, item) => {
  if (!item || !liveSeats(result.state).includes(item.controller)) return result;
  const previous = new Set((before.stack || []).map(i => i.instanceId));
  const stack = [...(result.state.stack || [])];
  const order = apnapOrder(before); const rank = order.indexOf(item.controller);
  const index = stack.findIndex(i => !previous.has(i.instanceId) && order.indexOf(i.controller) > rank);
  stack.splice(index < 0 ? stack.length : index, 0, item);
  return { ...result, stacked: [...result.stacked, 'Monarch'], state: { ...result.state, stack,
    logHistory: [...result.state.logHistory, `[Trigger] ${item.card.rulesText}`] } };
};
