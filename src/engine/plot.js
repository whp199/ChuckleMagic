// EDHREC cluster 213 — plot (CR 702.170): "You may pay [cost] and exile this
// card from your hand. Cast it as a sorcery on a later turn without paying its
// mana cost. Plot only as a sorcery." A special action like foretell
// (engine/foretell.js), but the card is exiled face up and its later cast is
// free and at sorcery speed whatever its type (`castPermission.sorceryOnly`,
// read by castableFromExile). "When this card becomes plotted" triggers.
import {parseManaCost,solveManaPayment,formatManaCost} from '../services/rules';
import {zoneKey,liveSeats,labelFor} from './seats';
import {declarationPending,turnOrdinal} from './phases';
import {applyManaTapPlan,payManaPool} from './manaPool';
import {applyMutations,applyTapPlanSacrifices} from './mutations';
import {grantPriority} from './priorityCore';
import {orderNewControllerTriggers} from './triggerOrder';
import {PENDING_REQUEST_SLOTS} from './requests';
import {suspendPaymentContext} from './suspendAction';
import {emitEvent} from './events';

const PLOT_LINE = /^plot\s*(?:[—–-]\s*)?((?:\{(?:\d+|[WUBRGC]|[WUBRG]\/[WUBRGP]|2\/[WUBRG])\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

export const plotLine = line => PLOT_LINE.test(stripReminder(line));

/** The printed plot cost (a cost string), or null. */
export const plotCostOf = card => {
  if (!card || card.isToken) return null;
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = PLOT_LINE.exec(stripReminder(line));
    if (m) return m[1].replace(/\s+/g, '').toUpperCase();
  }
  return null;
};

export const isPlotted = card => !!card?.castPermission?.plotted;

/** The permission a plotted card carries: free, sorcery speed, from the next turn on. */
export const plottedPermission = (state, side) => ({ by: side, free: true, plotted: true, sorceryOnly: true,
  notBeforeTurn: turnOrdinal(state) + 1, sourceName: 'Plot' });

const sorceryWindow = (state, side) => state.activePlayer === side && ['main1', 'main2'].includes(state.currentPhase) && !(state.stack || []).length;

export const plotActionError = (state, card, side) => {
  if (!card || !(state[zoneKey(side, 'Hand')] || []).some(c => c.instanceId === card.instanceId)) return 'Plot requires a card in your hand.';
  if (!plotCostOf(card)) return 'This card has no plot cost.';
  if (state.gameOver || !liveSeats(state).includes(side)) return 'This player cannot act.';
  if (!sorceryWindow(state, side)) return 'Plot only as a sorcery: your main phase, with the stack empty.';
  if (state.priorityPlayer !== side || declarationPending(state, side)) return 'Wait until you have priority to plot a card.';
  if (state.mulliganPhase || PENDING_REQUEST_SLOTS.some(slot => slot.list ? (state[slot.key] || []).length > 0 : !!state[slot.key]))
    return 'Finish the current choice before plotting a card.';
  return null;
};

// "Plotting cards from your hand costs {2} less" (Doc Aurlock): the generic
// part of the plot cost, from each such permanent its controller controls.
export const PLOT_DISCOUNT_LINE = /^plotting cards from your hand costs \{(\d+)\} less\.?$/i;
export const plotDiscountFor = (state, side) => (state[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut)
  .reduce((n, c) => n + String(c.rulesText || '').split('\n').reduce((m, line) => m + Number(PLOT_DISCOUNT_LINE.exec(line.trim())?.[1] || 0), 0), 0);

/** The plot cost this seat pays for the card now (a parsed cost). */
export const plotCostFor = (state, card, side) => {
  const cost = parseManaCost(plotCostOf(card));
  const off = plotDiscountFor(state, side);
  return off ? { ...cost, generic: Math.max(0, cost.generic - off) } : cost;
};

export const plotPayment = (state, card, side, sourceIds = null) => {
  const field = state[zoneKey(side, 'Battlefield')] || [];
  const sources = sourceIds ? field.filter(c => sourceIds.has(c.instanceId) || Object.values(c.floatingFrom || {}).some(n => n > 0)) : field;
  return solveManaPayment(plotCostFor(state, card, side), state[zoneKey(side, 'ManaPool')], sources, 0, suspendPaymentContext(state, side));
};

export const plotFromHand = (state, cardId, side, { payment = null, ...ctx } = {}) => {
  const card = (state[zoneKey(side, 'Hand')] || []).find(c => c.instanceId === cardId);
  const reason = plotActionError(state, card, side);
  if (reason) return { ok: false, state, reason };
  const paid = plotPayment(state, card, side, payment ? new Set((payment.tapPlan || []).map(t => t.instanceId)) : null);
  if (!paid?.ok) return { ok: false, state, reason: paid?.reason || 'Not enough mana to plot this card.' };
  const prior = state.stack || [], deferred = { ...ctx, resolvingCard: null, deferStateBasedActions: true, deferTriggerAnnouncement: true, forceStackTriggers: true };
  const fieldKey = zoneKey(side, 'Battlefield'), handKey = zoneKey(side, 'Hand'), exileKey = zoneKey(card.owner || side, 'Exile');
  let next = { ...state, [fieldKey]: applyManaTapPlan(state[fieldKey], paid.tapPlan),
    [zoneKey(side, 'ManaPool')]: payManaPool(state[zoneKey(side, 'ManaPool')], paid) };
  next = applyTapPlanSacrifices(next, paid.tapPlan, side, { ...deferred, lifePaid: paid.lifePaid });
  const plotted = { ...card, castPermission: plottedPermission(next, side) };
  delete plotted.drawObjectId; delete plotted.drawRevealIds; delete plotted.drawnAtTurn;
  next = { ...next, [handKey]: (next[handKey] || []).filter(c => c.instanceId !== cardId), [exileKey]: [...(next[exileKey] || []), plotted],
    logHistory: [...(next.logHistory || []), `[Plot] ${labelFor(side)} pays ${formatManaCost(plotCostFor(state, card, side))} and plots "${card.name}": they may cast it without paying its mana cost, as a sorcery, on a later turn.`] };
  next = emitEvent(next, { type: 'plotted', controller: side, subject: plotted }, deferred).state;
  next = applyMutations(next, [], side, { ...ctx, resolvingCard: null, deferTriggerAnnouncement: true, forceStackTriggers: true });
  next = orderNewControllerTriggers(next, prior);
  return { ok: true, state: grantPriority(next, side) };
};
