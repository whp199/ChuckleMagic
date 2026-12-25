import {commanderIdentity} from './commandZone';
// Holding up mana. 0.4.0 W5.
//
// W4 gave the AI a reason to keep its instants — it no longer fires them at
// sorcery speed into an empty stack. That is only half of holding up mana: an
// opponent who keeps a Counterspell and then taps out for a creature has a
// Counterspell it cannot cast. In a driven game the AI countered exactly
// because its deck had nothing else to spend mana on.
//
// So before committing mana at sorcery speed, the AI asks: after paying for
// this, could I still cast the cheapest instant I am holding? If not, it
// declines the sorcery-speed play.
//
// This is a heuristic, not a rule, and it is deliberately NOT a prompt asking
// a model to be clever. It is a pure function of the board, so it behaves the
// same for the practice opponent and for a connected provider, and it can be
// tested without a network.

import { parseManaCost, solveManaPayment, totalManaCost } from '../services/rules';
import { effectiveCost, computeStatics, castRestrictionsFor } from './statics';
import { respondableOptions } from './priority';
import { zoneKey, asSeat } from './seats';
import { compiledSpellEffects } from './abilities';

// A spell that copies another answers nothing: it waits for a spell worth
// copying, and no turn is spent on keeping mana for it.
const COPIES = new Set(['copySpell', 'targetedStackCopy']);
const onlyCopies = card => compiledSpellEffects(card).some(a => (a.effects || []).some(e => COPIES.has(e.kind)));

/**
 * How many untapped sources a side needs before it starts holding mana back.
 *
 * Below this it develops instead. An AI that keeps two lands up for a
 * Counterspell on turn two never plays a threat, and a game where neither
 * player commits anything is worse than one where the AI taps out early.
 */
export const HOLD_UP_MIN_SOURCES = 3;

/**
 * The cheapest instant-speed play `side` is holding and could cast right now,
 * as `{ card, cost }` — or null.
 *
 * Free casts are skipped on purpose: a pitch spell costs no mana, so there is
 * nothing to reserve for it. Reserving would make the AI hold lands up for
 * Force of Will, which is precisely backwards.
 */
export const cheapestHeldInstant = (state, side, excludeId = null) => {
  // EDHREC cluster 132 — under Teferi, Time Raveler there is no other turn to answer on.
  if (castRestrictionsFor(state, side).some(r => r.kind === 'sorcery')) return null;
  const options = respondableOptions(state, side);
  let best = null;
  for (const { card, free } of options.spells) {
    if (free) continue;
    // 0.7.14 — never hold mana for the card you are trying to cast.
    //
    // Latent until now and unreachable by construction: dummyAi held ALL
    // instants out of its main phase, so an instant was never the spell being
    // considered. The moment that filter narrowed to the two shapes the
    // response rung can actually spend (0.7.14), this closed into a perfect
    // deadlock — asked whether to cast Akroma's Will, the AI answered "no,
    // I am holding four mana for Akroma's Will", every turn, forever.
    if (excludeId && card.instanceId === excludeId) continue;
    if (onlyCopies(card)) continue;
    const cost = effectiveCost(card, parseManaCost(card.manaCost), state, side);
    if (cost.x > 0) continue;
    if (!best || totalManaCost(cost) < totalManaCost(best.cost)) best = { card, cost };
  }
  return best;
};

/**
 * Would `side` still be able to cast `held` after paying `payment`?
 *
 * `payment` is a solveManaPayment result for the sorcery-speed spell being
 * considered. The sources it plans to tap are removed and its leftover becomes
 * the pool, then the same solver is asked the second question — one
 * affordability path, not two (architecture rule 2).
 */
export const stillAffordsAfter = (state, side, payment, held, sources) => {
  if (!held) return true;
  if (!payment?.ok) return true;

  const spent = new Set((payment.tapPlan || []).map(t => t.instanceId));
  const remaining = (sources || []).filter(c => !spent.has(c.instanceId));
  const seat = asSeat(side, 'ai');
  const fieldKey = zoneKey(seat, 'Battlefield');
  const cmdKey = zoneKey(seat, 'CommandZone');

  return solveManaPayment(held.cost, payment.leftover, remaining, 0, {
    battlefield: state[fieldKey] || [],
    commanderIdentity: commanderIdentity(state[cmdKey]),
    staticsMap: computeStatics(state)
  }).ok;
};

/**
 * The sources to leave untapped so that `held` stays castable and the play is
 * paid by the others, or null when there are none. The solver takes the first
 * payment it finds, and that one may spend every white source on a generic
 * cost. `pays(ids)` says whether the play can be paid without those sources.
 */
export const sourcesToSpare = (state, side, held, sources, pays) => {
  const seat = asSeat(side, 'ai'), untapped = (sources || []).filter(c => !c.tapped);
  const ctx = { battlefield: state[zoneKey(seat, 'Battlefield')] || [], commanderIdentity: commanderIdentity(state[zoneKey(seat, 'CommandZone')]), staticsMap: computeStatics(state) };
  for (const order of [untapped, [...untapped].reverse()]) {
    const kept = solveManaPayment(held.cost, {}, order, 0, ctx), ids = (kept.tapPlan || []).map(t => t.instanceId);
    if (kept.ok && ids.length && pays(ids)) return ids;
  }
  return null;
};

/**
 * Should `side` decline this sorcery-speed play in order to keep an instant
 * live? Returns `{ hold, held, reason }` so callers can log WHY the AI passed
 * on a spell it could obviously afford — otherwise it reads as a bug.
 */
export const shouldHoldUp = (state, side, payment, sources, castingId = null) => {
  const untapped = (sources || []).filter(c => !c.tapped);
  if (untapped.length < HOLD_UP_MIN_SOURCES) {
    return { hold: false, held: null, reason: 'developing — too few sources to hold any back' };
  }
  // `castingId` is the spell being considered — it cannot be its own reason to
  // hold back. See cheapestHeldInstant.
  const held = cheapestHeldInstant(state, side, castingId);
  if (!held) return { hold: false, held: null, reason: 'nothing worth holding' };
  if (stillAffordsAfter(state, side, payment, held, untapped)) {
    return { hold: false, held, reason: `${held.card.name} stays castable` };
  }
  return { hold: true, held, reason: `holding ${totalManaCost(held.cost)} for ${held.card.name}` };
};
