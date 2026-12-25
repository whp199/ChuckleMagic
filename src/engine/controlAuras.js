// EDHREC cluster 241 — control Auras (CR 613.1b, layer 2): "You control
// enchanted creature" (Control Magic, Mind Control, Treachery), "… enchanted
// permanent" (Confiscate, In Bolas's Clutches), "… enchanted artifact /
// land / enchantment / Equipment" (Steal Artifact, Annex, Steal Enchantment,
// Carry Away).
//
// Control in this engine is the battlefield a permanent sits on, so the static
// is applied as a state-based sweep (sba.js): a control Aura newly attached to
// a permanent becomes the latest control effect on it (engine/linkedControl.js)
// and its controller takes the permanent. A first effect on its owner's
// permanent is only linked to the Aura (`controlSourceId`); it goes home when
// the Aura leaves the battlefield, changes sides, or stops enchanting it
// (`controlAuraLost`). An effect that began after the Aura did wins over it
// (CR 613.7), and one that began before it loses.
//
// A leaf over seats.js, ownership.js and linkedControl.js.

import { seatsOf, zoneKey, findPermanent, labelFor, isEliminated } from './seats';
import { ownerOf } from './ownership';
import { addControlEffect, controlAuraOf, underControlEffect } from './linkedControl';

export { controlAuraOf, isControlAuraLine } from './linkedControl';

/** EDHREC cluster 241 — the SBA revert's question: has this permanent's control Aura stopped enchanting it? */
export const controlAuraLost = (state, card) => {
  if (!card?.controlSourceId) return false;
  const source = findPermanent(state, card.controlSourceId)?.card;
  return !!source && controlAuraOf(source) && source.attachedTo !== card.instanceId;
};

const takeControl = (state, host, seat, aura) => {
  const first = !underControlEffect(host.card) && ownerOf(host.card, host.seat) === host.seat && host.seat !== seat;
  const linked = first ? { ...host.card, controlSourceId: aura.instanceId }
    : addControlEffect(state, host.card, host.seat, ownerOf(host.card, host.seat), { controller: seat, sourceId: aura.instanceId, sourceEnteredAt: aura.enteredAt, aura: true });
  const fromKey = zoneKey(host.seat, 'Battlefield'), toKey = zoneKey(seat, 'Battlefield');
  if (host.seat === seat) return { ...state, [fromKey]: state[fromKey].map(c => (c.instanceId === linked.instanceId ? linked : c)) };
  const taken = { ...linked, summoningSickness: true, attacking: false, blocking: null, blockedBy: [],
    controlledSinceUpkeep: state.upkeepsBegun?.[seat] || 0 };
  delete taken.suspendHaste; delete taken.ringBearer; delete taken.attackingWalkerId; delete taken.attackingPlayer;
  return { ...state,
    [fromKey]: (state[fromKey] || []).filter(c => c.instanceId !== host.card.instanceId),
    [toKey]: [...(state[toKey] || []), taken],
    logHistory: [...(state.logHistory || []), `[Control] ${labelFor(seat)} gains control of "${host.card.name}" ("${aura.name}").`] };
};

/** Is this Aura's effect already one of the permanent's? */
const linkedTo = (card, aura) => card.controlSourceId === aura.instanceId ||
  !!card.controlEffects?.some(e => e.aura && e.sourceId === aura.instanceId && e.sourceEnteredAt === aura.enteredAt);

/**
 * The control Auras' layer-2 effect, applied: each control Aura whose effect
 * the enchanted permanent does not know yet takes it, the oldest first.
 * Returns the state unchanged (same reference) when there is none.
 */
export const sweepControlAuras = (state, { lostAbilities = () => false } = {}) => {
  const auras = [];
  for (const seat of seatsOf(state)) for (const aura of state[zoneKey(seat, 'Battlefield')] || []) {
    if (!aura.attachedTo || aura.phasedOut || !controlAuraOf(aura) || isEliminated(state, seat) || lostAbilities(aura)) continue;
    auras.push({ aura, seat });
  }
  let next = state;
  for (const { aura, seat } of auras.sort((a, b) => (Number(a.aura.enteredAt) || 0) - (Number(b.aura.enteredAt) || 0))) {
    const host = findPermanent(next, aura.attachedTo);
    if (!host || host.card.phasedOut || linkedTo(host.card, aura)) continue;
    next = takeControl(next, host, seat, aura);
  }
  return next;
};

/**
 * A match saved by 0.101.0 or before, which noted only the latest Aura on the
 * permanent it took and did not say of a noted source that it is an Aura. The
 * sweep above would take an older Aura on it for one that has just begun, and
 * the permanent would change hands as the match is loaded. The older ones are
 * noted here where they belong, before what began after them (CR 613.7).
 */
export const olderControlAurasNoted = state => {
  let next = state;
  for (const side of seatsOf(state)) for (const found of state[zoneKey(side, 'Battlefield')] || []) {
    if (!found.controlEffects && !found.controlSourceId) continue;
    let card = found;
    const auras = seatsOf(state).flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || []).filter(a => a.attachedTo === card.instanceId && controlAuraOf(a)).map(aura => ({ aura, seat })));
    for (const { aura, seat } of auras) {
      if (linkedTo(card, aura)) continue;
      const own = e => e.sourceId === aura.instanceId && e.sourceEnteredAt === aura.enteredAt, note = { controller: seat, sourceId: aura.instanceId, sourceEnteredAt: aura.enteredAt, aura: true };
      if (card.controlEffects?.some(own)) { card = { ...card, controlEffects: card.controlEffects.map(e => (own(e) ? note : e)) }; continue; }
      const noted = addControlEffect(state, card, side, ownerOf(card, side), note), before = noted.controlEffects.slice(0, -1);
      const at = before.findIndex(e => e.sourceEnteredAt > aura.enteredAt);
      if (at > 0) card = { ...noted, controlEffects: [...before.slice(0, at), note, ...before.slice(at)] };
    }
    if (card !== found) { const key = zoneKey(side, 'Battlefield'); next = { ...next, [key]: next[key].map(c => (c === found ? card : c)) }; }
  }
  return next;
};
