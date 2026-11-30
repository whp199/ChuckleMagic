import { generateInstanceId } from '../services/gameEngine';
import { liveSeats, labelFor, apnapOrder } from './seats';
import { turnOrdinal } from './phases';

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

// EDHREC cluster 298 — Forth Eorlingas!'s delayed trigger: this turn, combat
// damage to a player by a creature its caster controls makes its caster the
// monarch (one pending trigger at a time; none when they already are).
export const combatMonarchTriggerFor = (state, event) => {
  if (event.type !== 'combatDamageToPlayer' || !(event.payload?.damage > 0) || !/\bcreature\b/i.test(event.subject?.typeLine || '')) return null;
  const seat = event.controller, record = state.combatMonarchThisTurn?.[seat];
  if (!record || record.turn !== turnOrdinal(state) || state.monarch === seat || !liveSeats(state).includes(seat)) return null;
  if ((state.stack || []).some(i => i.card?.monarchAction?.kind === 'take' && i.card.monarchAction.targetSeat === seat && i.card.delayedCrown)) return null;
  const id = generateInstanceId('monarch');
  return { instanceId: id, controller: seat, isTrigger: true, card: {
    instanceId: `${id}_ability`, name: `${record.sourceName || 'Delayed trigger'} — combat damage`, typeLine: 'Triggered Ability', isTrigger: true,
    manaCost: '', cmc: 0, rulesText: `${labelFor(seat)} becomes the monarch.`, delayedCrown: true,
    monarchAction: { kind: 'take', targetSeat: seat } } };
};

// EDHREC cluster 555 — and the initiative's (engine/initiative.js), under its own label.
export const insertMonarchTrigger = (before, result, item, label = 'Monarch') => {
  if (!item || !liveSeats(result.state).includes(item.controller)) return result;
  const previous = new Set((before.stack || []).map(i => i.instanceId));
  const stack = [...(result.state.stack || [])];
  const order = apnapOrder(before); const rank = order.indexOf(item.controller);
  const index = stack.findIndex(i => !previous.has(i.instanceId) && order.indexOf(i.controller) > rank);
  stack.splice(index < 0 ? stack.length : index, 0, item);
  return { ...result, stacked: [...result.stacked, label], state: { ...result.state, stack,
    logHistory: [...result.state.logHistory, `[Trigger] ${item.card.rulesText}`] } };
};
