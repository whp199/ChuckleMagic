// EDHREC cluster 279 — the payoff of a prevention, as mutations. A
// replacement-layer entry with a `reward` (engine/replacements.js) reports
// each prevention it made with the amount and what the damage was (its
// source, the source's controller, whether a creature; its target), and the
// payoff happens after the damage step or the damage mutation:
//   countersOnTarget  Vigor: +1/+1 counters on the creature spared;
//   opponentsMill     The Mindskinner: each opponent mills that many cards;
//   reflect           Comeuppance: that much damage to the creature source,
//                     or to a noncreature source's controller; Deflecting
//                     Palm (`toController`): to the source's controller;
//   preventedEvent    damage to a player was prevented: the event Selfless
//                     Squire's trigger reads;
//   selfMill          EDHREC cluster 364 — Angel of Suffering: its controller
//                     mills `factor` times that many cards;
//   shieldCounter     CR 122.1c: a shield counter is removed from the
//                     permanent it spared (engine/shieldCounters.js);
//   redirect          Pariah, Ancient Adamantoise: the damage dealt to the
//                     creature instead, from the same source.
// A one-shot shield (Deflecting Palm's "the next time") is used up by its
// payoff (`consume`). A LEAF but for seats.js.
import { findPermanent, opponentsOf, isEliminated, seatsOf } from './seats';

/** The mutations a reported prevention pays out, read against `state`. */
export const preventionRewardMutations = (state, reward) => {
  const r = reward.reward || {}, n = Number(reward.amount) || 0, e = reward.event || {};
  if (!(n > 0) || !state) return [];
  const live = seat => seatsOf(state).includes(seat) && !isEliminated(state, seat);
  const source = r.sourceCard || { name: reward.source };
  if (r.kind === 'countersOnTarget')
    return e.targetCardId && findPermanent(state, e.targetCardId) ? [{ type: 'ADD_COUNTER', cardId: e.targetCardId, counterType: r.counterType || '+1/+1', amount: n }] : [];
  // A shield counter's own prevention (engine/shieldCounters.js) takes the counter.
  if (r.kind === 'shieldCounter')
    return findPermanent(state, r.cardId) ? [{ type: 'REMOVE_COUNTER', cardId: r.cardId, counterType: 'shield', amount: 1 }] : [];
  if (r.kind === 'opponentsMill')
    return opponentsOf(state, reward.controller).filter(live).map(seat => ({ type: 'MILL', controller: seat, amount: n }));
  if (r.kind === 'selfMill')
    return live(reward.controller) ? [{ type: 'MILL', controller: reward.controller, amount: n * (Number(r.factor) || 1) }] : [];
  if (r.kind === 'redirect') {
    // EDHREC cluster 536 — a redirection to a player (Vassal's Duty, Zhalfirin
    // Crusader's "any target"): the damage dealt to them, from the same source.
    if (r.seat) return live(r.seat) ? [{ type: 'CHANGE_LIFE', target: r.seat, amount: -n, isDamage: true, ...(e.sourceCard ? { sourceCard: e.sourceCard } : {}), sourceSide: e.sourceSide }] : [];
    const host = findPermanent(state, r.cardId)?.card;
    if (!host || host.phasedOut || (r.enteredAt != null && (host.enteredAt ?? null) !== r.enteredAt)) return [];
    return [{ type: 'DAMAGE_CREATURE', cardId: host.instanceId, amount: n, sourceName: e.sourceName || reward.source,
      ...(e.sourceCard ? { sourceCard: e.sourceCard } : {}), sourceSide: e.sourceSide, ...(e.sourceDeathtouch ? { deathtouch: true } : {}),
      ...(e.isCombat ? { combat: true } : {}) }];
  }
  if (r.kind === 'reflect') {
    const back = { sourceCard: { ...source }, sourceSide: reward.controller };
    if (!r.toController && e.sourceIsCreature && e.sourceCardId && findPermanent(state, e.sourceCardId))
      return [{ type: 'DAMAGE_CREATURE', cardId: e.sourceCardId, amount: n, sourceName: source.name, ...back }];
    const owner = e.sourceCardId ? findPermanent(state, e.sourceCardId)?.seat || e.sourceSide : e.sourceSide;
    return owner && live(owner) ? [{ type: 'CHANGE_LIFE', target: owner, amount: -n, isDamage: true, ...back }] : [];
  }
  return [];
};

/** The prevention events to emit for the watchers (Selfless Squire): { seat, amount }. */
export const preventedEventsOf = rewards => (rewards || []).filter(x => x.reward?.kind === 'preventedEvent')
  .map(x => ({ seat: x.controller, amount: Number(x.amount) || 0 })).filter(x => x.amount > 0);

/** The one-shot shields these payoffs use up. */
export const consumedShieldsOf = rewards => (rewards || []).filter(x => x.reward?.consume && x.effectId).map(x => x.effectId);

// EDHREC cluster 525 — a "prevent the next N damage" shield (Eiganjo Castle)
// reports what it prevented as a `spendShield` use: no payoff, only the
// shield spent by that much, and gone once nothing is left (CR 615.7).
export const isShieldSpend = x => x?.reward?.kind === 'spendShield' && !!x.effectId;

/** The prevention effects once these uses are spent from their shields. */
export const spendShields = (effects, rewards) => {
  const spent = new Map();
  (rewards || []).filter(isShieldSpend).forEach(x => spent.set(x.effectId, (spent.get(x.effectId) || 0) + (Number(x.amount) || 0)));
  if (!spent.size) return effects;
  return (effects || []).flatMap(e => !spent.has(e.id) ? [e] : (Number(e.remaining) || 0) - spent.get(e.id) > 0 ? [{ ...e, remaining: e.remaining - spent.get(e.id) }] : []);
};
