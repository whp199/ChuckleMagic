// EDHREC cluster 209 — turning a face-down permanent face up (CR 702.37e,
// 702.168d, 701.40b): a special action its controller may take any time they
// have priority. It does not use the stack; the permanent keeps its counters,
// damage, attachments and tapped state, and its "turned face up" triggers
// (now that it has them) go on the stack. A megamorph cost adds a +1/+1
// counter as part of the action (CR 702.37b).
import {faceUpOptions,isFaceDownObject,restoreFaceDown} from './faceDown';
import {parseManaCost,solveManaPayment,formatManaCost} from '../services/rules';
import {zoneKey,liveSeats,labelFor} from './seats';
import {declarationPending} from './phases';
import {combatDeclarationProblem} from './declarationWindow';
import {applyManaTapPlan,payManaPool} from './manaPool';
import {applyMutations,applyTapPlanSacrifices} from './mutations';
import {grantPriority} from './priorityCore';
import {orderNewControllerTriggers} from './triggerOrder';
import {PENDING_REQUEST_SLOTS} from './requests';
import {suspendPaymentContext} from './suspendAction';
import {emitEvent} from './events';

const fieldCard = (state, cardId, side) => (state[zoneKey(side, 'Battlefield')] || []).find(c => c.instanceId === cardId) || null;

export const turnFaceUpError = (state, card, side, { sandbox = false } = {}) => {
  if (!card || !fieldCard(state, card.instanceId, side)) return 'Turn face up a face-down permanent you control.';
  if (!isFaceDownObject(card)) return 'This permanent is not face down.';
  if (card.phasedOut) return 'A phased-out permanent cannot be turned face up.';
  if (!faceUpOptions(card).length) return 'This face-down permanent has no cost you can pay to turn it face up.';
  if (state.gameOver || !liveSeats(state).includes(side)) return 'This player cannot act.';
  // Play report 2026-10-27 — while a block declaration is owed the loop
  // parks priority on the ACTIVE seat, so the check below let it turn a
  // permanent face up and stack Secret Plans' trigger where nothing could
  // resolve it. Nobody has priority there (CR 509.1, declarationWindow.js).
  // Sandbox skips it, as it skips the cast and activation gates: nothing
  // declares blocks automatically there, so the window never closes itself.
  const owed = !sandbox && combatDeclarationProblem(state, side);
  if (owed) return owed;
  if (state.priorityPlayer !== side || declarationPending(state, side)) return 'Wait until you have priority to turn a permanent face up.';
  if (state.mulliganPhase || PENDING_REQUEST_SLOTS.some(slot => slot.list ? (state[slot.key] || []).length > 0 : !!state[slot.key]))
    return 'Finish the current choice before turning a permanent face up.';
  return null;
};

/** The payment for one face-up option, against the seat's pool and (the chosen) sources. */
export const turnFaceUpPayment = (state, card, side, option, sourceIds = null) => {
  if (!option) return null;
  const field = state[zoneKey(side, 'Battlefield')] || [];
  const sources = sourceIds ? field.filter(c => sourceIds.has(c.instanceId) || Object.values(c.floatingFrom || {}).some(n => n > 0)) : field;
  return solveManaPayment(parseManaCost(option.cost), state[zoneKey(side, 'ManaPool')], sources, 0, suspendPaymentContext(state, side));
};

/** The options this seat can pay right now, cheapest first. */
export const payableFaceUpOptions = (state, card, side) => faceUpOptions(card)
  .filter(option => turnFaceUpPayment(state, card, side, option)?.ok)
  .sort((a, b) => parseManaCost(a.cost).generic - parseManaCost(b.cost).generic);

export const turnFaceUp = (state, cardId, side, { payment = null, kind = null, ...ctx } = {}) => {
  const card = fieldCard(state, cardId, side);
  const reason = turnFaceUpError(state, card, side);
  if (reason) return { ok: false, state, reason };
  const options = faceUpOptions(card).filter(o => !kind || o.kind === kind);
  const option = options.find(o => turnFaceUpPayment(state, card, side, o, payment ? new Set((payment.tapPlan || []).map(t => t.instanceId)) : null)?.ok) || null;
  if (!option) return { ok: false, state, reason: options.length ? 'Not enough mana to turn this permanent face up.' : 'That face-up cost is not available.' };
  // Re-solve the chosen sources against the current pool and board, as the
  // suspend action does: a stale answer cannot spend mana twice.
  const paid = turnFaceUpPayment(state, card, side, option, payment ? new Set((payment.tapPlan || []).map(t => t.instanceId)) : null);
  const prior = state.stack || [], deferred = { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true };
  const fieldKey = zoneKey(side, 'Battlefield');
  let next = { ...state, [fieldKey]: applyManaTapPlan(state[fieldKey], paid.tapPlan),
    [zoneKey(side, 'ManaPool')]: payManaPool(state[zoneKey(side, 'ManaPool')], paid) };
  next = applyTapPlanSacrifices(next, paid.tapPlan, side, { ...deferred, lifePaid: paid.lifePaid });
  const faceUp = restoreFaceDown(fieldCard(next, cardId, side) || card);
  next = { ...next, [fieldKey]: (next[fieldKey] || []).map(c => c.instanceId === cardId ? faceUp : c),
    logHistory: [...(next.logHistory || []), `[Face up] ${labelFor(side)} pays ${formatManaCost(parseManaCost(option.cost))} and turns a face-down creature face up: it is "${faceUp.name}".`] };
  if (option.kind === 'megamorph') next = applyMutations(next, [{ type: 'ADD_COUNTER', cardId, counterType: '+1/+1', amount: 1 }], side, deferred);
  const live = fieldCard(next, cardId, side) || faceUp;
  next = emitEvent(next, { type: 'turnedFaceUp', controller: side, subject: live }, deferred).state;
  next = applyMutations(next, [], side, { ...ctx, resolvingCard: null, deferTriggerAnnouncement: true, forceStackTriggers: true });
  next = orderNewControllerTriggers(next, prior);
  return { ok: true, state: grantPriority(next, side) };
};
