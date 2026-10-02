// EDHREC cluster 241 — control Auras (CR 613.1b, layer 2): "You control
// enchanted creature" (Control Magic, Mind Control, Treachery), "… enchanted
// permanent" (Confiscate, In Bolas's Clutches), "… enchanted artifact /
// land / enchantment / Equipment" (Steal Artifact, Annex, Steal Enchantment,
// Carry Away).
//
// Control in this engine is the battlefield a permanent sits on, so the static
// is applied as a state-based sweep (sba.js): an attached control Aura whose
// permanent sits elsewhere, with no other control effect on it, moves it to
// the Aura controller's battlefield, linked to the Aura (`controlSourceId`,
// the 0.3.2 T3 marker). The same loop sends it home when the Aura leaves the
// battlefield, changes sides, or stops enchanting it (`controlAuraLost`).
// When two control Auras enchant one permanent, the later one wins. Another
// control effect already on the permanent (a turn's theft, a linked one) is
// left to run its course; the sweep takes over once it ends.
//
// A leaf over seats.js.

import { seatsOf, zoneKey, findPermanent, labelFor, isEliminated } from './seats';

const CONTROL_LINE = /^you control enchanted (creature|permanent|artifact creature|artifact|land|enchantment|equipment|planeswalker)\.?$/i;
const stripReminder = text => String(text || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Is this printed line a control Aura's "You control enchanted …"? */
export const isControlAuraLine = line => CONTROL_LINE.test(stripReminder(line));

/** Does this permanent print "You control enchanted …" (an Aura, or a bestowed creature)? */
export const controlAuraOf = card => !!card && String(card.rulesText || '').split('\n').some(isControlAuraLine);

/** EDHREC cluster 241 — the SBA revert's question: has this permanent's control Aura stopped enchanting it? */
export const controlAuraLost = (state, card) => {
  if (!card?.controlSourceId) return false;
  const source = findPermanent(state, card.controlSourceId)?.card;
  return !!source && controlAuraOf(source) && source.attachedTo !== card.instanceId;
};

const takeControl = (state, host, seat, aura) => {
  const fromKey = zoneKey(host.seat, 'Battlefield'), toKey = zoneKey(seat, 'Battlefield');
  const taken = { ...host.card, controlSourceId: aura.instanceId, summoningSickness: true, attacking: false, blocking: null, blockedBy: [],
    controlledSinceUpkeep: state.upkeepsBegun?.[seat] || 0 };
  delete taken.suspendHaste; delete taken.ringBearer; delete taken.attackingWalkerId; delete taken.attackingPlayer;
  return { ...state,
    [fromKey]: (state[fromKey] || []).filter(c => c.instanceId !== host.card.instanceId),
    [toKey]: [...(state[toKey] || []), taken],
    logHistory: [...(state.logHistory || []), `[Control] ${labelFor(seat)} gains control of "${host.card.name}" ("${aura.name}").`] };
};

/**
 * The control Auras' layer-2 effect, applied: for each enchanted permanent,
 * the latest attached control Aura's controller controls it. Returns the
 * state unchanged (same reference) when nothing moves.
 */
export const sweepControlAuras = (state, { lostAbilities = () => false } = {}) => {
  const byHost = new Map();
  for (const seat of seatsOf(state)) for (const aura of state[zoneKey(seat, 'Battlefield')] || []) {
    if (!aura.attachedTo || aura.phasedOut || !controlAuraOf(aura) || lostAbilities(aura)) continue;
    const prev = byHost.get(aura.attachedTo);
    if (!prev || (Number(aura.enteredAt) || 0) >= (Number(prev.aura.enteredAt) || 0)) byHost.set(aura.attachedTo, { aura, seat });
  }
  let next = state;
  for (const [hostId, { aura, seat }] of byHost) {
    if (isEliminated(next, seat)) continue;
    const host = findPermanent(next, hostId);
    if (!host || host.card.phasedOut || host.seat === seat) continue;
    // Another control effect is running on it (a turn's theft, a linked one)
    // — unless it is an older control Aura on the same permanent.
    const viaAura = host.card.controlSourceId && controlAuraOf(findPermanent(next, host.card.controlSourceId)?.card);
    if ((host.card.controlSourceId && !viaAura) || host.card.controlUntilEndOfTurn || host.card.controlEffects) continue;
    next = takeControl(next, host, seat, aura);
  }
  return next;
};
