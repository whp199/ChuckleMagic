// EDHREC cluster 340 — a gate paid in an amount, then that many cards drawn:
// "you may pay X life, where X is its power" (Mask of Griselbrand), "where X
// is the number of opponents that were dealt combat damage this turn" (Tymna
// the Weaver), "you may pay any amount of life" (Necrodominance), and "you
// may pay {X}, where X is less than or equal to the amount of life you
// gained" (Well of Lost Dreams). The game sets the first two amounts; the
// payer names the others, up to what the event and their mana or life allow
// (CR 119.4: no more life than they have). A human is asked; an engine seat
// pays by policy.
import { soleAmountGate, resolveXAmount } from './abilities';
import { parseManaCost, solveManaPayment } from '../services/rules';
import { computeStatics } from './statics';
import { payManaPool, applyManaTapPlan } from './manaPool';
import { applyMutations, applyTapPlanSacrifices } from './mutations';
import { registerResumer } from './resumers';
import { eventAmountOf } from './eventAmount';
import { seatIsHuman, zoneKey, labelFor } from './seats';
import { commanderIdentity } from './commandZone';

const paymentFor = (state, seat, n) => solveManaPayment(parseManaCost(`{${n}}`), state[zoneKey(seat, 'ManaPool')], state[zoneKey(seat, 'Battlefield')] || [], 0,
  { battlefield: state[zoneKey(seat, 'Battlefield')] || [], staticsMap: computeStatics(state), allowTokenSelfSac: true,
    commanderIdentity: commanderIdentity(state[zoneKey(seat, 'CommandZone')]) });
const mostMana = (state, seat, cap) => { let n = 0; while (n < cap && paymentFor(state, seat, n + 1).ok) n += 1; return n; };
const lifeOf = (state, seat) => Math.max(0, Number(state[zoneKey(seat, 'Life')]) || 0);
const libraryOf = (state, seat) => (state[zoneKey(seat, 'Library')] || []).length;

// The amounts the payer may choose, largest first: the one the game set, or
// every amount up to the most the event, the life total and the mana allow.
const choicesFor = (state, item, gate) => {
  const seat = item.controller, ctx = item.triggerContext || {};
  if (gate.amount.kind === 'subjectPower' || gate.amount.kind === 'opponentsDealtCombatDamage') {
    const x = resolveXAmount({ kind: gate.amount.kind }, { state, controller: seat, sourceCard: item.card.originalCard || item.card, subject: ctx.subject || null });
    return Number.isFinite(x) && x > 0 && lifeOf(state, seat) >= x ? { fixed: true, amounts: [x] } : { fixed: true, amounts: [] };
  }
  if (gate.amount.kind === 'any') return { fixed: false, amounts: Array.from({ length: Math.min(lifeOf(state, seat), libraryOf(state, seat), 15) }, (_, i) => i + 1).reverse() };
  const gained = Math.max(0, Number(eventAmountOf(ctx.eventType, ctx.payload, item.card.ability)) || 0);
  return { fixed: false, amounts: Array.from({ length: mostMana(state, seat, Math.min(gained, 20)) }, (_, i) => i + 1).reverse() };
};

// An engine seat's amount: a life payment that keeps ten life, any amount
// that keeps fifteen (at most five), and as much mana as the event allows —
// never a draw the library cannot cover.
const policyAmount = (state, seat, gate, amounts) => {
  const library = libraryOf(state, seat), life = lifeOf(state, seat);
  const ok = n => n > 0 && n < library;
  if (gate.amount.kind === 'any') return Math.max(0, Math.min(life - 15, library - 1, 5));
  if (gate.pay === 'life') return amounts.find(n => ok(n) && life - n >= 10) || 0;
  return amounts.find(ok) || 0;
};

const finish = (state, itemId, amount, ctx) => {
  const item = (state.stack || []).find(i => i.instanceId === itemId);
  if (!item) return state;
  const seat = item.controller, source = item.card.originalCard || item.card, gate = soleAmountGate(item.card.ability);
  const legal = choicesFor(state, item, gate).amounts;
  let next = { ...state, stack: state.stack.filter(i => i.instanceId !== itemId) };
  if (!(amount > 0) || !legal.includes(amount))
    return applyMutations({ ...next, logHistory: [...next.logHistory, `[Pay-gate] "${source.name}": ${labelFor(seat)} pays nothing.`] }, [], seat, { ...ctx, resolvingCard: item.card });
  const muts = [];
  if (gate.pay === 'life') muts.push({ type: 'CHANGE_LIFE', target: seat, amount: -amount });
  else {
    const payment = paymentFor(next, seat, amount), fieldKey = zoneKey(seat, 'Battlefield'), poolKey = zoneKey(seat, 'ManaPool');
    next = applyTapPlanSacrifices({ ...next, [fieldKey]: applyManaTapPlan(next[fieldKey], payment.tapPlan), [poolKey]: payManaPool(next[poolKey], payment) }, payment.tapPlan, seat, ctx);
  }
  muts.push({ type: 'DRAW_CARDS', controller: seat, amount });
  return applyMutations({ ...next, logHistory: [...next.logHistory,
    `[Pay-gate] "${source.name}": ${labelFor(seat)} pays ${gate.pay === 'life' ? `${amount} life` : `{${amount}}`} and draws ${amount === 1 ? 'a card' : `${amount} cards`}.`] },
  muts, seat, { ...ctx, resolvingCard: item.card });
};

registerResumer('amountGate', (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const index = answers.at(-1)?.answer, amounts = request.payload?.amounts || [];
    if (!Number.isInteger(index) || index < 0 || index > amounts.length) return { ...state, pendingResolutionChoice: request };
    return finish(state, request.payload.itemId, index < amounts.length ? amounts[index] : 0, ctx);
  } }));

export const resolveAmountGate = (state, item, ctx = {}) => {
  const gate = soleAmountGate(item.card.ability), seat = item.controller, source = item.card.originalCard || item.card;
  const { amounts } = choicesFor(state, item, gate);
  if (!seatIsHuman(state, seat) || !amounts.length) return { handled: true, state: finish(state, item.instanceId, seatIsHuman(state, seat) ? 0 : policyAmount(state, seat, gate, amounts), ctx) };
  const labels = [...amounts.map(n => `Pay ${gate.pay === 'life' ? `${n} life` : `{${n}}`} and draw ${n === 1 ? 'a card' : `${n} cards`}`), 'Decline'];
  return { handled: true, state: { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'options',
    controller: seat, who: seat, audience: seat, sourceCardName: source.name, choiceLabel: 'payment',
    choiceNote: String(item.card.ability.effectText || item.card.ability.raw || '').replace(/^./, c => c.toUpperCase()),
    labels, min: 1, max: 1, resumeKey: 'amountGate', remainingSeats: [], answers: [],
    payload: { itemId: item.instanceId, amounts } } } };
};
