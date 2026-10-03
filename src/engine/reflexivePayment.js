// EDHREC cluster 296 — a reflexive ability's payment that its payer sizes or
// pays in energy (CR 603.12): Electro's "you may pay {X}", Leyline Tyrant's
// "you may pay any amount of {R}", Guide of Souls' "you may pay {E}{E}{E}".
// A human is asked how much (or whether); an engine seat pays the most it can
// when the payoff would find something to aim at. Once paid, the reflexive
// ability triggers with the amount, which its X and "that much" read.
import { solePayGateShape, toMutations } from './abilities';
import { parseManaCost, solveManaPayment, formatManaCost } from '../services/rules';
import { computeStatics } from './statics';
import { payManaPool, applyManaTapPlan } from './manaPool';
import { applyMutations, applyTapPlanSacrifices } from './mutations';
import { registerResumer } from './resumers';
import { playerCountersOf } from './playerCounters';
import { reflexivePaysOff } from './reflexive';
import { seatIsHuman, zoneKey, labelFor } from './seats';
import { commanderIdentity } from './commandZone';

export const reflexivePaymentShape = ability => {
  const shape = solePayGateShape(ability);
  return shape?.reflexive && (shape.gate.x || shape.gate.anyAmountOf || shape.gate.energy) ? shape : null;
};

const costOf = (gate, n) => gate.anyAmountOf ? `{${gate.anyAmountOf}}`.repeat(n) : `{${n}}`;
const paymentFor = (state, seat, cost) => solveManaPayment(parseManaCost(cost), state[zoneKey(seat, 'ManaPool')], state[zoneKey(seat, 'Battlefield')] || [], 0,
  { battlefield: state[zoneKey(seat, 'Battlefield')] || [], staticsMap: computeStatics(state), allowTokenSelfSac: true,
    commanderIdentity: commanderIdentity(state[zoneKey(seat, 'CommandZone')]) });

// The most the seat could pay: its energy, or the largest X its mana covers.
const mostPayable = (state, seat, gate) => {
  if (gate.energy) return (playerCountersOf(state, seat).energy || 0) >= gate.energy ? gate.energy : 0;
  let n = 0;
  while (n < 40 && paymentFor(state, seat, costOf(gate, n + 1)).ok) n += 1;
  return n;
};

const finish = (state, itemId, amount, ctx) => {
  const item = (state.stack || []).find(i => i.instanceId === itemId);
  if (!item) return state;
  const seat = item.controller, source = item.card.originalCard || item.card;
  const shape = reflexivePaymentShape(item.card.ability);
  let next = { ...state, stack: state.stack.filter(i => i.instanceId !== itemId) };
  const pay = amount > 0 && amount <= mostPayable(next, seat, shape.gate);
  const label = shape.gate.energy ? `{E}`.repeat(shape.gate.energy) : costOf(shape.gate, amount);
  if (pay && shape.gate.energy) {
    const counters = playerCountersOf(next, seat);
    next = { ...next, playerCounters: { ...(next.playerCounters || {}), [seat]: { ...counters, energy: (counters.energy || 0) - shape.gate.energy } } };
  } else if (pay) {
    const payment = paymentFor(next, seat, label), fieldKey = zoneKey(seat, 'Battlefield'), poolKey = zoneKey(seat, 'ManaPool');
    next = applyTapPlanSacrifices({ ...next, [fieldKey]: applyManaTapPlan(next[fieldKey], payment.tapPlan), [poolKey]: payManaPool(next[poolKey], payment) },
      payment.tapPlan, seat, ctx);
  }
  const mctx = { controller: seat, sourceCard: source, state: next, subject: item.triggerContext?.subject || null, reflexivePaid: pay ? amount : 0 };
  const muts = [...(shape.pre.length ? toMutations({ effects: shape.pre }, mctx) : []), ...(pay ? toMutations({ effects: shape.then }, mctx) : [])];
  return applyMutations({ ...next, logHistory: [...next.logHistory, pay
    ? `[Pay-gate] "${source.name}": ${labelFor(seat)} pays ${shape.gate.energy ? label : formatManaCost(parseManaCost(label))}${shape.paidAmount ? ` (X is ${amount})` : ''}.`
    : `[Pay-gate] "${source.name}": ${labelFor(seat)} declines.`] }, muts, seat, { ...ctx, resolvingCard: item.card });
};

registerResumer('reflexivePayment', (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const index = answers.at(-1)?.answer, amounts = request.payload?.amounts || [];
    const amount = Number.isInteger(index) && index >= 0 && index < amounts.length ? amounts[index] : 0;
    return finish(state, request.payload.itemId, amount, ctx);
  } }));

export const resolveReflexivePayment = (state, item, ctx = {}) => {
  const shape = reflexivePaymentShape(item.card.ability), seat = item.controller, source = item.card.originalCard || item.card;
  const most = mostPayable(state, seat, shape.gate);
  if (!seatIsHuman(state, seat) || most === 0) {
    const worth = most > 0 && reflexivePaysOff(state, seat, shape.then[0].effects, source);
    return { handled: true, state: finish(state, item.instanceId, worth ? most : 0, ctx) };
  }
  const amounts = shape.gate.energy ? [shape.gate.energy] : Array.from({ length: most }, (_, i) => most - i);
  const priced = n => shape.gate.energy ? '{E}'.repeat(n) : shape.gate.anyAmountOf ? (n <= 5 ? costOf(shape.gate, n) : `${n} × {${shape.gate.anyAmountOf}}`) : `{${n}}`;
  const labels = [...amounts.map(n => `Pay ${priced(n)}${shape.gate.x ? ` (X = ${n})` : ''}`), 'Decline'];
  return { handled: true, state: { ...state, pendingResolutionChoice: { type: 'resolutionChoice', kind: 'options',
    controller: seat, who: seat, audience: seat, sourceCardName: source.name, choiceLabel: 'payment',
    choiceNote: String(item.card.ability.effectText || item.card.ability.raw || '').replace(/^./, c => c.toUpperCase()),
    labels, min: 1, max: 1, resumeKey: 'reflexivePayment', remainingSeats: [], answers: [],
    payload: { itemId: item.instanceId, amounts } } } };
};
