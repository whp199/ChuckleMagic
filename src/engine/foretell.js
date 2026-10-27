// EDHREC cluster 212 — foretell (CR 702.143): "During your turn, you may pay
// {2} and exile this card from your hand face down. Cast it on a later turn
// for its foretell cost." A special action like suspend (engine/suspendAction.js).
// The exiled card is face down to every other seat; its owner may look at it
// and cast it from exile, from the next turn on, for the foretell cost
// (its `castPermission.foretell`, read by both cast paths).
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
import {turnOrdinal} from './phases';

export const FORETELL_ACTION_COST = '{2}';
const FORETELL_LINE = /^foretell\s*(?:[—–-]\s*)?((?:\{(?:\d+|[WUBRGC]|X|[WUBRG]\/[WUBRGP]|2\/[WUBRG])\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

export const foretellLine = line => FORETELL_LINE.test(stripReminder(line));

/** The printed foretell cost (a cost string), or null. */
export const foretellCostOf = card => {
  if (!card || card.isToken) return null;
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = FORETELL_LINE.exec(stripReminder(line));
    if (m) return m[1].replace(/\s+/g, '').toUpperCase();
  }
  return null;
};

/** Was this exiled card foretold (and may its owner cast it from exile)? */
export const isForetold = card => !!card?.castPermission?.foretell;

export const foretellActionError = (state, card, side, { sandbox = false } = {}) => {
  if (!card || !(state[zoneKey(side, 'Hand')] || []).some(c => c.instanceId === card.instanceId)) return 'Foretell requires a card in your hand.';
  if (!foretellCostOf(card)) return 'This card has no foretell cost.';
  if (state.gameOver || !liveSeats(state).includes(side)) return 'This player cannot act.';
  if (state.activePlayer !== side) return 'You may foretell a card only during your turn.';
  // Play report 2026-10-27 — the active seat "holds" priority while the table
  // waits for blocks; it has none (CR 509.1, engine/declarationWindow.js).
  // Not in sandbox, whose window nothing closes automatically.
  const owed = !sandbox && combatDeclarationProblem(state, side);
  if (owed) return owed;
  if (state.priorityPlayer !== side || declarationPending(state, side)) return 'Wait until you have priority to foretell a card.';
  if (state.mulliganPhase || PENDING_REQUEST_SLOTS.some(slot => slot.list ? (state[slot.key] || []).length > 0 : !!state[slot.key]))
    return 'Finish the current choice before foretelling a card.';
  return null;
};

export const foretellPayment = (state, card, side, sourceIds = null) => {
  const field = state[zoneKey(side, 'Battlefield')] || [];
  const sources = sourceIds ? field.filter(c => sourceIds.has(c.instanceId) || Object.values(c.floatingFrom || {}).some(n => n > 0)) : field;
  return solveManaPayment(parseManaCost(FORETELL_ACTION_COST), state[zoneKey(side, 'ManaPool')], sources, 0, suspendPaymentContext(state, side));
};

export const foretellFromHand = (state, cardId, side, { payment = null, ...ctx } = {}) => {
  const card = (state[zoneKey(side, 'Hand')] || []).find(c => c.instanceId === cardId);
  const reason = foretellActionError(state, card, side);
  if (reason) return { ok: false, state, reason };
  const paid = foretellPayment(state, card, side, payment ? new Set((payment.tapPlan || []).map(t => t.instanceId)) : null);
  if (!paid?.ok) return { ok: false, state, reason: paid?.reason || 'Not enough mana to foretell this card.' };
  const prior = state.stack || [], deferred = { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true };
  const fieldKey = zoneKey(side, 'Battlefield'), handKey = zoneKey(side, 'Hand'), exileKey = zoneKey(card.owner || side, 'Exile');
  let next = { ...state, [fieldKey]: applyManaTapPlan(state[fieldKey], paid.tapPlan),
    [zoneKey(side, 'ManaPool')]: payManaPool(state[zoneKey(side, 'ManaPool')], paid) };
  next = applyTapPlanSacrifices(next, paid.tapPlan, side, { ...deferred, lifePaid: paid.lifePaid });
  // Moved by hand, not by MOVE_CARD: the move's log would name a card that is
  // now face down, and exiling from a hand is not a discard.
  const exiled = { ...card, faceDown: true,
    castPermission: { by: side, free: false, foretell: foretellCostOf(card), notBeforeTurn: turnOrdinal(next) + 1, sourceName: 'Foretell' } };
  delete exiled.drawObjectId; delete exiled.drawRevealIds; delete exiled.drawnAtTurn;
  next = { ...next, [handKey]: (next[handKey] || []).filter(c => c.instanceId !== cardId), [exileKey]: [...(next[exileKey] || []), exiled],
    logHistory: [...(next.logHistory || []), `[Foretell] ${labelFor(side)} pays ${formatManaCost(parseManaCost(FORETELL_ACTION_COST))} and exiles a card from their hand face down.`] };
  next = applyMutations(next, [], side, { ...ctx, resolvingCard: null, deferTriggerAnnouncement: true, forceStackTriggers: true });
  next = orderNewControllerTriggers(next, prior);
  return { ok: true, state: grantPriority(next, side) };
};
