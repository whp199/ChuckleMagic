// EDHREC cluster 556 — energy paid by an amount as an effect resolves, after
// what the same effect does first: "You get {E}{E}{E}, then you may pay any
// amount of {E}. Galvanic Discharge deals that much damage to that
// permanent." (Harnessed Lightning, Die Young, Wrath of the Skies), "you may
// pay one or more {E}. If you do, … where X is the amount of {E} paid this
// way" (Aether Refinery, Rampaging Aetherhood, Pia Nalaar), "you may pay an
// amount of {E} equal to that permanent's mana value. If you do, gain control
// of it." (Confiscation Coup), "… unless you pay {E}{E}" (Rush of
// Inspiration, Electrozoa), and "pay {E}{E}. If you can't, …" (Greenbelt
// Rampager: paid whenever it can be, never asked). Paying {E} removes that
// many energy counters from the player (CR 107.14), never more than they
// have; "any amount" includes zero, and its payoff happens with whatever was
// paid. The instructions before the payment happen first (CR 608.2c), any
// choice of their own (a draw's dredge offer) before it, so a human is asked
// with the energy and the cards they just got in hand; the spell stays on
// the stack above any trigger that made. An engine seat pays
// what the payoff needs — the damage or shrink that kills its target, the
// sweep that takes the most from the table over its own, everything for a
// token or counters — and pays an "unless" or a mana-value price whenever it
// can. The amount paid is the payoff's "that much" (its event number).
import { energyPaymentShape, compiledSpellEffects, toMutations } from './abilities';
import { applyMutations } from './mutations';
import { registerResumer, isInstructionParkKey } from './resumers';
import { playerCountersOf } from './playerCounters';
import { seatIsHuman, zoneKey, labelFor, findPermanent, liveSeats } from './seats';
import { computeStatics, effectiveStats } from './statics';
import { effectiveTypeLine } from './replacements';
import { normalizeCounters } from '../services/rules';

/** The ability on a stack item that pays energy as it resolves, or null. */
export const energyPaymentAbilityOf = (card) => {
  if (card?.isTrigger || card?.isAbility) return card.ability && energyPaymentShape(card.ability) ? card.ability : null;
  const spells = card ? compiledSpellEffects(card) : [];
  return spells.length === 1 && energyPaymentShape(spells[0]) ? spells[0] : null;
};

const sourceOf = (state, item) => {
  const original = item.card.originalCard || item.card, live = findPermanent(state, original.instanceId)?.card;
  return live && (live.enteredAt ?? null) === (original.enteredAt ?? null) ? live : original;
};
const targetOf = (state, item, gate) => gate.target && item.targetCardId ? findPermanent(state, item.targetCardId) : null;
const energyOf = (state, seat) => playerCountersOf(state, seat).energy || 0;
const isType = (card, statics, type) => new RegExp(`\\b${type}\\b`, 'i').test(effectiveTypeLine(card, statics));
const worth = card => 1 + (Number(card.cmc) || 0);
const ctxFor = (state, item, extra = {}) => ({ controller: item.controller, sourceCard: sourceOf(state, item), state,
  targetId: item.targetCardId || null, subject: item.triggerContext?.subject || null, ...(item.xValue != null ? { xValue: item.xValue } : {}), ...extra });

// The state the payment is made from: the energy the effect got first, gained.
const afterPre = (state, item, ability, ctx) => {
  const { pre } = energyPaymentShape(ability);
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  return pre.length ? applyMutations(popped, toMutations({ effects: pre }, ctxFor(popped, item)), item.controller,
    { ...ctx, resolvingCard: null, deferStateBasedActions: true }) : popped;
};

/** The amounts its payer may pay, largest first; [] when nothing is payable
 * (none above zero, for "any amount", whose zero is always payable). */
export const energyAmounts = (state, item, gate) => {
  const have = energyOf(state, item.controller);
  if (Number.isInteger(gate.pay)) return have >= gate.pay ? [gate.pay] : [];
  if (gate.pay === 'targetMv') {
    const target = targetOf(state, item, gate);
    const mv = target ? Math.max(0, Number(target.card.cmc) || 0) : null;
    return mv !== null && have >= mv ? [mv] : [];
  }
  return Array.from({ length: have }, (_, i) => have - i);
};

// An engine seat's amount (null declines; "any amount" never declines, its
// least is zero): what kills the target, the sweep that takes the most from
// its opponents over its own, otherwise all of it.
const policyAmount = (state, item, gate, amounts) => {
  const none = gate.pay === 'any' ? 0 : null;
  if (!amounts.length) return none;
  if (Number.isInteger(gate.pay) || gate.pay === 'targetMv') return amounts[0];
  const payoff = gate.then[0], most = amounts[0], statics = computeStatics(state);
  if (payoff.kind === 'damage' || payoff.kind === 'pumpX') {
    const target = targetOf(state, item, gate);
    if (!target || target.seat === item.controller) return none;
    const card = target.card, stats = effectiveStats(state, card);
    const lethal = isType(card, statics, 'creature') ? Math.max(1, stats.toughness - (payoff.kind === 'damage' ? (Number(card.damageMarked) || 0) : 0))
      : Math.max(1, normalizeCounters(card).loyalty || 0);
    return Math.min(most, lethal);
  }
  if (payoff.kind === 'wipe') {
    // Paying zero still destroys what costs zero: the least-bad amount, the smaller on a tie.
    const hit = (c, n) => !c.phasedOut && payoff.filter.some(t => isType(c, statics, t)) && (Number(c.cmc) || 0) <= n;
    const score = n => liveSeats(state).reduce((sum, seat) => sum + (state[zoneKey(seat, 'Battlefield')] || [])
      .filter(c => hit(c, n)).reduce((k, c) => k + (seat === item.controller ? -worth(c) : worth(c)), 0), 0);
    let best = { n: 0, score: score(0) };
    for (let n = 1; n <= most; n++) { const at = score(n); if (at > best.score) best = { n, score: at }; }
    return best.n;
  }
  return most;
};

const consequenceMutations = (state, item, gate) => gate.then.flatMap(e => {
  if (e.kind !== 'discard') return toMutations({ effects: [e] }, ctxFor(state, item));
  const hand = state[zoneKey(item.controller, 'Hand')] || [];
  return hand.length ? [{ type: 'DISCARD', controller: item.controller, amount: 1, cardIds: [hand[Math.floor(Math.random() * hand.length)].instanceId] }] : [];
});

// The payment and its payoff, from the state the instructions before it made.
// "Any amount" always has its payoff, sized by what was paid (zero included:
// Wrath of the Skies still destroys what costs zero); "one or more", a mana
// value and "unless" are payments that may be declined.
const settle = (next, item, amount, ctx) => {
  const ability = energyPaymentAbilityOf(item.card), { gate } = energyPaymentShape(ability);
  const seat = item.controller, who = labelFor(seat), name = sourceOf(next, item).name;
  const legal = energyAmounts(next, item, gate);
  const paid = Number.isInteger(amount) && legal.includes(amount) ? amount : gate.pay === 'any' ? 0 : null;
  const finishWith = (line, muts) => applyMutations({ ...next, logHistory: [...next.logHistory, `[Energy] "${name}": ${line}`] }, muts, seat, { ...ctx, resolvingCard: item.card });
  if (gate.unless) return paid !== null
    ? finishWith(`${who} pays ${'{E}'.repeat(gate.pay)}.`, [{ type: 'PAY_ENERGY', controller: seat, amount: gate.pay }])
    : finishWith(`${who} doesn't pay ${'{E}'.repeat(gate.pay)}.`, consequenceMutations(next, item, gate));
  if (paid === null) return finishWith(`${who} pays no {E}.`, []);
  if (gate.target && !targetOf(next, item, gate)) return finishWith(`${who} pays no {E} — its target is gone.`, []);
  const payoff = toMutations({ effects: gate.then }, ctxFor(next, item, { eventAmount: paid }));
  return finishWith(`${who} pays ${paid ? `${paid} {E}` : 'no {E}'}.`, [...(paid > 0 ? [{ type: 'PAY_ENERGY', controller: seat, amount: paid }] : []), ...payoff]);
};

const finish = (state, itemId, amount, ctx) => {
  const item = (state.stack || []).find(i => i.instanceId === itemId);
  if (!item) return state;
  return settle({ ...state, stack: state.stack.filter(i => i.instanceId !== itemId) }, item, amount, ctx);
};

// The question, once what comes before it has happened: an engine seat pays
// by policy; the human is asked, the item back on top of the stack above
// anything those instructions triggered.
const ask = (next, item, ctx) => {
  const ability = energyPaymentAbilityOf(item.card), { gate } = energyPaymentShape(ability), seat = item.controller;
  const amounts = energyAmounts(next, item, gate);
  if (!seatIsHuman(next, seat) || !amounts.length || gate.mandatory) return settle(next, item, policyAmount(next, item, gate, amounts), ctx);
  const pips = n => n <= 6 ? '{E}'.repeat(n) || '0 {E}' : `${n} {E}`;
  const decline = gate.unless ? `Don't pay (${gate.then.map(e => e.raw).join(', ')})` : gate.pay === 'any' ? 'Pay nothing' : 'Decline';
  return { ...next, stack: [...next.stack, item], pendingResolutionChoice: { type: 'resolutionChoice', kind: 'options',
    controller: seat, who: seat, audience: seat, sourceCardName: sourceOf(next, item).name, choiceLabel: 'payment',
    choiceNote: `You have ${energyOf(next, seat)} {E}. ${String(gate.raw || '').replace(/^./, c => c.toUpperCase())}`,
    labels: [...amounts.map(n => `Pay ${pips(n)}`), decline], min: 1, max: 1, resumeKey: 'energyPayment', remainingSeats: [], answers: [],
    payload: { itemId: item.instanceId, amounts } } };
};

registerResumer('energyPayment', (request, ctx) => ({ decide: () => null,
  settle: (state, answers) => {
    const index = answers.at(-1)?.answer, amounts = request.payload?.amounts || [];
    if (!Number.isInteger(index) || index < 0 || index > amounts.length) return { ...state, pendingResolutionChoice: request };
    return finish(state, request.payload.itemId, index < amounts.length ? amounts[index] : null, ctx);
  } }));
// A choice what comes first parked (a draw's dredge, reveal or empty-library
// replacement) settles before the question: this runs as its continuation.
registerResumer('energyPaymentAsk', (request, ctx) => ({ decide: () => null,
  settle: state => {
    const item = (state.stack || []).find(i => i.instanceId === request.payload?.itemId);
    return item ? ask({ ...state, stack: state.stack.filter(i => i !== item) }, item, ctx) : state;
  } }));

const PROMPTS = ['pendingResolutionChoice', 'pendingZoneTarget', 'pendingCardPick', 'pendingDiscardRequest', 'pendingAsEntersChoice', 'pendingPlayerChoice'];

export const resolveEnergyPayment = (state, item, ability, ctx = {}) => {
  const popped = { ...state, stack: (state.stack || []).filter(i => i.instanceId !== item.instanceId) };
  if (item.energyPreApplied) return { handled: true, state: ask(popped, item, ctx) };
  const next = afterPre(state, item, ability, ctx);
  // What comes first asked something of its own: the payment waits behind it,
  // never over it — as that choice's continuation when it carries one, else
  // the next time the item resolves.
  if (PROMPTS.some(key => next[key] && next[key] !== state[key])) {
    const waiting = { ...next, stack: [...next.stack, { ...item, energyPreApplied: true }] };
    return { handled: true, state: isInstructionParkKey(next.pendingResolutionChoice?.resumeKey)
      ? applyMutations(waiting, [{ type: 'CONTINUE_RESUMER', resumeKey: 'energyPaymentAsk', payload: { itemId: item.instanceId } }], item.controller, ctx)
      : waiting };
  }
  return { handled: true, state: ask(next, item, ctx) };
};
