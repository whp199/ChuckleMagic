// EDHREC — the counter-unless-pay TAX (Spell Pierce, Flusterstorm's counter,
// Mana Leak, Miscalculation, Daze): "Counter target <spell> unless its
// controller pays {N}". The decision belongs to the TARGET's controller, not
// to the counter's: a human is asked through the pay-gate the table already
// runs (pay from their own pool and lands, or let the spell be countered); an
// AI seat pays when its untapped sources can, and lets the counter land when
// they cannot. A target that has left the stack, or that the filter does not
// admit, or that can't be countered, resolves the counter as nothing.
import { matchesCounterFilter } from './counterTargets';
import { spellCantBeCountered } from './uncounterable';
import { applyMutations } from './mutations';
import { zoneKey, seatIsHuman, labelFor } from './seats';
import { parseManaCost, solveManaPayment, formatManaCost, addCosts } from '../services/rules';
import { payManaPool, applyManaTapPlan } from './manaPool';
import { applyTapPlanSacrifices } from './mutations';
import { computeStatics } from './statics';
import { evaluateCondition, conditionDescription } from './abilities';
import { playerCountersOf } from './playerCounters';

/** The sole counter-unless-pay atom of a compiled spell, or null. */
export const soleCounterUnlessPay = (abilities) => {
  const all = (abilities || []).flatMap(a => a.effects || []);
  return all.length === 1 && all[0].kind === 'counterUnlessPay' ? all[0] : null;
};

const finish = ({ state, card, controller, ctx, popStack, line, mutations = [] }) => {
  const popped = popStack(state);
  return { handled: true, state: applyMutations(
    { ...popped, logHistory: [...popped.logHistory, line] }, mutations, controller, { ...ctx, resolvingCard: card, ...(/^\[Fizzle\]/.test(line) ? { fizzled: true } : {}) }) };
};

/** `before`: what the spell's earlier chosen modes do (Phantom Interference's Spirit), carried out before anybody pays. */
export const resolveCounterUnlessPay = ({ state, item, card, controller, ctx, popStack, tax, before = [] }) => {
  if (before.length) state = applyMutations(state, before, controller, { ...ctx, resolvingCard: null, forceStackTriggers: true, deferTriggerAnnouncement: true, deferStateBasedActions: true });
  const target = (state.stack || []).find(s => s.instanceId === item.targetCardId);
  if (!target || target.countered) {
    return finish({ state, card, controller, ctx, popStack, line: `[Fizzle] "${card.name}" — its target is no longer on the stack.` });
  }
  if (!matchesCounterFilter(target, tax.filter, state, controller)) {
    return finish({ state, card, controller, ctx, popStack, line: `"${target.card?.name}" is not a legal target for "${card.name}" (${tax.filterText}); nothing is countered.` });
  }
  const shield = spellCantBeCountered(state, target);
  if (shield) {
    return finish({ state, card, controller, ctx, popStack, line: `"${target.card?.name}" can't be countered${shield.source ? ` ("${shield.source}")` : ''} — "${card.name}" asks nothing.` });
  }
  const payer = target.controller;
  // "If that spell is countered this way, exile it instead …" (No More Lies): the rider goes with the counter (CR 614.1a).
  const counter = [{ type: 'COUNTER_STACK_ITEM', stackItemId: target.instanceId, sourceName: card.name, ...(tax.exileInstead ? { exileInstead: true } : {}),
    ...(tax.handInstead ? { handInstead: true } : {}), ...(tax.libraryTopInstead ? { libraryTopInstead: true } : {}) }];
  // EDHREC cluster 181 — Stubborn Denial's Ferocious: no tax is asked.
  // EDHREC cluster 558 — and Bring the Ending's corrupted: the payer's poison.
  const outright = tax.insteadIf?.kind === 'payerPoisonAtLeast'
    ? ((Number(playerCountersOf(state, payer).poison) || 0) >= tax.insteadIf.min ? `${labelFor(payer)} has ${tax.insteadIf.min} or more poison counters` : null)
    : tax.insteadIf && evaluateCondition(state, tax.insteadIf, controller, card) ? conditionDescription(tax.insteadIf) : null;
  if (outright)
    return finish({ state, card, controller, ctx, popStack, line: `"${card.name}": ${outright} — "${target.card?.name}" is countered outright.`, mutations: counter });
  // EDHREC cluster 311 — Dazzling Denial's Bird ("… pays {4} instead") and
  // Spell Stutter's "{2} plus an additional {1} for each Faerie you control".
  const typed = subtype => (state[zoneKey(controller, 'Battlefield')] || []).filter(c => !c.phasedOut &&
    (new RegExp(`\\b${subtype}\\b`, 'i').test(c.typeLine || '') || /(?:^|\n)changeling\b/i.test(c.rulesText || ''))).length;
  // {X} is the X announced for the spell or the ability (CR 107.3a, 107.3i; Syncopate, Clash of Wills).
  const announced = Math.max(0, Number(card?.isAbility ? item.xValue : card?.xValue ?? item.xValue) || 0);
  const base = (tax.altTax && (tax.altTax.beheld ? !!card?.beheld : typed(tax.altTax.subtype) > 0) ? tax.altTax.manaCost : tax.manaCost)
    .replace(/\{X\}/gi, `{${announced}}`);
  const extra = tax.perSubtype ? typed(tax.perSubtype) : 0;
  const manaCost = extra ? formatManaCost(addCosts(parseManaCost(base), parseManaCost(`{${extra}}`))) : base;
  tax = { ...tax, manaCost };
  const costLabel = `pay ${tax.manaCost}`;
  if (seatIsHuman(state, payer)) {
    // The table's pay-gate asks the human payer: pay from their own pool and
    // lands, or decline — and on decline (or when they cannot pay) applies
    // the counter. The counterspell is filed as the gate is taken up.
    return { handled: true, requests: [{
      type: 'payGate', sourceCardName: card.name, sourceCard: card, manaCost: tax.manaCost, discard: null, costLabel,
      preMutations: before, thenEffects: [], subject: null,
      declineMutations: counter, declineLabel: `Let "${target.card?.name}" be countered`,
      prompt: `"${card.name}" counters "${target.card?.name}" unless you ${costLabel}.`
    }] };
  }
  const poolKey = zoneKey(payer, 'ManaPool');
  const fieldKey = zoneKey(payer, 'Battlefield');
  const cost = parseManaCost(tax.manaCost);
  const payment = solveManaPayment(cost, state[poolKey], state[fieldKey] || [], 0,
    { battlefield: state[fieldKey] || [], staticsMap: computeStatics(state), allowTokenSelfSac: true });
  if (payment.ok) {
    const popped = popStack(state);
    const paid = applyTapPlanSacrifices({
      ...popped,
      [fieldKey]: applyManaTapPlan(popped[fieldKey], payment.tapPlan),
      [poolKey]: payManaPool(popped[poolKey], payment),
      logHistory: [...popped.logHistory, `[Tax] "${card.name}": ${labelFor(payer)} pays ${tax.manaCost} — "${target.card?.name}" is not countered.`]
    }, payment.tapPlan, payer, ctx);
    return { handled: true, state: applyMutations(paid, [], controller, { ...ctx, resolvingCard: card }) };
  }
  return finish({ state, card, controller, ctx, popStack, mutations: counter,
    line: `[Tax] "${card.name}": ${labelFor(payer)} cannot ${costLabel} — "${target.card?.name}" is countered.` });
};

