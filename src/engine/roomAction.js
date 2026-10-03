// EDHREC cluster 281 — unlocking a Room's locked door (CR 709.5): a special
// action its controller may take as a sorcery (their main phase, the stack
// empty, with priority), paying the door's mana cost. It does not use the
// stack; "When you unlock this door" (engine/rooms.js) then triggers for that
// door. Mirrors turning a face-down permanent face up (faceDownAction.js).
import { isRoom, lockedDoors, doorFace, UNLOCK_DISCOUNT_LINE } from './rooms';
import { parseManaCost, solveManaPayment, formatManaCost } from '../services/rules';
import { zoneKey, liveSeats, labelFor } from './seats';
import { declarationPending, isMainPhase } from './phases';
import { applyManaTapPlan, payManaPool } from './manaPool';
import { applyMutations, applyTapPlanSacrifices } from './mutations';
import { grantPriority } from './priorityCore';
import { orderNewControllerTriggers } from './triggerOrder';
import { PENDING_REQUEST_SLOTS } from './requests';
import { suspendPaymentContext } from './suspendAction';
import { computeStatics } from './statics';

const fieldCard = (state, cardId, side) => (state[zoneKey(side, 'Battlefield')] || []).find(c => c.instanceId === cardId) || null;

/** Why this door cannot be unlocked now, or null. */
export const unlockDoorError = (state, card, side, door) => {
  if (!card || !fieldCard(state, card.instanceId, side) || !isRoom(card)) return 'Unlock a door of a Room you control.';
  if (!lockedDoors(card).includes(door)) return 'That door is already unlocked.';
  if (card.phasedOut) return 'A phased-out Room cannot be unlocked.';
  if (state.gameOver || !liveSeats(state).includes(side)) return 'This player cannot act.';
  if (state.activePlayer !== side || !isMainPhase(state.currentPhase) || (state.stack || []).length)
    return 'A door is unlocked only as a sorcery: in your main phase, with the stack empty.';
  if (state.priorityPlayer !== side || declarationPending(state, side)) return 'Wait until you have priority to unlock a door.';
  if (state.mulliganPhase || PENDING_REQUEST_SLOTS.some(slot => slot.list ? (state[slot.key] || []).length > 0 : !!state[slot.key]))
    return 'Finish the current choice before unlocking a door.';
  return null;
};

// "Unlock costs you pay cost {1} less." (Inquisitive Glimmer, rooms.js), once
// per such permanent the seat controls; it reduces only generic mana.
const unlockDiscount = (state, side) => {
  const statics = computeStatics(state);
  return (state[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut && !statics.get(c.instanceId)?.losesAbilities)
    .reduce((n, c) => n + String(c.rulesText || '').split('\n').reduce((k, line) => k + Number(UNLOCK_DISCOUNT_LINE.exec(line.trim())?.[1] || 0), 0), 0);
};

/** What unlocking `door` costs this seat: the door's mana cost, less its unlock discounts. */
export const unlockCost = (state, card, side, door) => {
  const cost = parseManaCost(doorFace(card, door)?.manaCost || ''), off = unlockDiscount(state, side);
  return off ? { ...cost, generic: Math.max(0, (cost.generic || 0) - off) } : cost;
};

/** The payment for a door's unlock cost, against the seat's pool and (the chosen) sources. */
export const unlockDoorPayment = (state, card, side, door, sourceIds = null) => {
  if (!doorFace(card, door)) return null;
  const field = state[zoneKey(side, 'Battlefield')] || [];
  const sources = sourceIds ? field.filter(c => sourceIds.has(c.instanceId) || Object.values(c.floatingFrom || {}).some(n => n > 0)) : field;
  return solveManaPayment(unlockCost(state, card, side, door), state[zoneKey(side, 'ManaPool')], sources, 0, suspendPaymentContext(state, side));
};

/** The doors this seat may unlock right now: `{ cardId, door, name, cost, payable }`. */
export const unlockOptions = (state, side) => (state[zoneKey(side, 'Battlefield')] || []).filter(isRoom)
  .flatMap(card => lockedDoors(card).filter(door => !unlockDoorError(state, card, side, door))
    .map(door => ({ cardId: card.instanceId, door, name: doorFace(card, door).name, cost: formatManaCost(unlockCost(state, card, side, door)),
      payable: !!unlockDoorPayment(state, card, side, door)?.ok })));

/** Unlock `door` of the Room `cardId`, paying its cost (with `payment`'s sources, when given). */
export const unlockDoor = (state, cardId, side, { door, payment = null, ...ctx } = {}) => {
  const card = fieldCard(state, cardId, side);
  const reason = unlockDoorError(state, card, side, door);
  if (reason) return { ok: false, state, reason };
  const paid = unlockDoorPayment(state, card, side, door, payment ? new Set((payment.tapPlan || []).map(t => t.instanceId)) : null);
  if (!paid?.ok) return { ok: false, state, reason: 'Not enough mana to unlock that door.' };
  const prior = state.stack || [], deferred = { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true };
  const fieldKey = zoneKey(side, 'Battlefield');
  let next = { ...state, [fieldKey]: applyManaTapPlan(state[fieldKey], paid.tapPlan),
    [zoneKey(side, 'ManaPool')]: payManaPool(state[zoneKey(side, 'ManaPool')], paid) };
  next = applyTapPlanSacrifices(next, paid.tapPlan, side, { ...deferred, lifePaid: paid.lifePaid });
  next = { ...next, logHistory: [...(next.logHistory || []), `[Unlock] ${labelFor(side)} pays ${formatManaCost(unlockCost(state, card, side, door))} to unlock "${doorFace(card, door).name}".`] };
  next = applyMutations(next, [{ type: 'UNLOCK_DOOR', cardId, door }], side, deferred);
  next = applyMutations(next, [], side, { ...ctx, resolvingCard: null, deferTriggerAnnouncement: true, forceStackTriggers: true });
  next = orderNewControllerTriggers(next, prior);
  return { ok: true, state: grantPriority(next, side) };
};
