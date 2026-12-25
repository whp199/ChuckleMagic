// Equipment (0.2.2 Q3). Reuses the 0.2.1 aura attachment model with one
// behavioral fork: an equipment whose host leaves the battlefield DETACHES
// and stays, rather than following to the graveyard.
//
// Data model on the equipment card (mirrors auras):
//   attachedTo:       instanceId of the equipped creature
//   attachedToName:   host display name
//
// Equip {N} is a sorcery-speed activated ability. The player path opens
// the ordinary activation target picker in Tabletop; human and AI equip
// abilities use the stack. Stat/keyword grants ride the Q2 statics
// layer ("Equipped creature gets +X/+Y [and has <kw>]").
//
// Four-seat series, step 1D: the sweep walks every seat's battlefield and the
// AI heuristic takes the seat it equips for (`'ai'` by default, as always).

import { getStats, hasKeywordWithStatics, canActivateSorcerySpeed } from '../services/rules';
import { seatsOf, zoneKey, allOf, labelFor, findPermanent } from './seats';
import { isAura } from './auras';
import { hasProtectionFromSource, canTarget } from './targeting';
import { computeStatics } from './statics';
import {nextEffectTimestamp} from './effectTimestamps';
import {effectiveTypeLine} from './replacements';
import {equipHostAllowed} from './equipFilter';
import {activationRestrictionError} from './namedActivations';
import {stampReconfigured,restoreReconfigured} from './reconfigure';
import {detachFortification,fortifyUnattachReason} from './fortify';

const type = (card) => (card?.typeLine || '').toLowerCase();

export const isEquipment = (card) => type(card).includes('equipment');
// The third attaching type (CR 301.6). Nothing in this engine fortifies a
// land yet, so a Fortification never carries `attachedTo`; it is named here so
// the CR 704.5p sweep below does not treat it as a permanent that cannot be
// attached the day one does.
export const isFortification = (card) => type(card).includes('fortification');

// The bespoke "Equip {N}" cost parser that lived here was subsumed by the
// 0.3.0 R1 ability compiler: equip is now an ordinary IR ability with
// keyword 'equip', and its cost comes from manaCostOf(ability). This module
// keeps the attachment model and the AI heuristic.

/** Legality: equipment can only attach to a creature its controller controls. */
export const canEquip = (equipment, host, controller, hostController, statics = null) =>
  isEquipment(equipment) &&
  host && controller === hostController && !hasProtectionFromSource(host, equipment, statics) &&
  (host.typeLine || '').toLowerCase().includes('creature');

// EDHREC cluster 523 — "Whenever this Equipment becomes unattached from a
// permanent" (Grafted Exoskeleton). The permanent it leaves is noted on the
// Equipment where that happens — an equip or attach moving it, an unattach,
// the state-based sweep — and the state-based check raises the trigger
// (engine/sba.js); leaving the battlefield attached is announced where it
// leaves, looking back (events.js emitPermanentLeft, CR 603.10a). `gone`: the
// permanent had already left, so there is nothing for the trigger to find.
export const UNATTACH_TRIGGER = /\bbecomes unattached from a permanent\b/i;
export const unattachRecord = (equipment, host) => {
  const here = !!host && host.instanceId === equipment.attachedTo;
  return { instanceId: equipment.attachedTo, name: equipment.attachedToName || (here ? host.name : null),
    enteredAt: here ? host.enteredAt ?? null : null, gone: !here };
};
const noteUnattach = (equipment, host) => !equipment?.attachedTo || !UNATTACH_TRIGGER.test(equipment.rulesText || '') ? equipment
  : { ...equipment, unattachedFrom: [...(equipment.unattachedFrom || []), unattachRecord(equipment, host)] };

/** Stamp attachment data onto the equipment (mirrors attachAuraOnResolve). */
// EDHREC cluster 219 — a reconfigure Equipment stops being a creature while
// attached (engine/reconfigure.js).
export const attachEquipment = (equipment, host, state = null) => equipment.attachedTo === host.instanceId ? equipment : stampReconfigured({
  ...noteUnattach(equipment, state && equipment.attachedTo ? findPermanent(state, equipment.attachedTo)?.card : null),
  ...(state?{attachedAt:nextEffectTimestamp(state)}:{}),
  attachedTo: host.instanceId,
  attachedToName: host.name
});

/** Equip targets an own creature; source and target are checked before payment. */
export const equipActivationError = (state, source, controller, targetId, {ignoreTiming = false,ability = null} = {}) => {
  const found = findPermanent(state, source?.instanceId);
  if (!found || found.seat !== controller || found.card.phasedOut ||
      (found.card.enteredAt ?? null) !== (source.enteredAt ?? null)) return 'The Equipment is no longer available.';
  const statics = computeStatics(state);
  // EDHREC cluster 132 — equip is never a mana ability (Damping Matrix, Stony Silence).
  const restriction = activationRestrictionError(found.card, statics, ability || { kind: 'activated', keyword: 'equip', effectText: 'Equip' });
  if (restriction) return restriction;
  if (!ignoreTiming) {
    if ('priorityPlayer' in state && state.priorityPlayer !== controller) return 'You need priority to activate Equip.';
    const timing = statics.get(found.card.instanceId)?.equipInstantSpeed ? { ok: true } : canActivateSorcerySpeed(state, controller);
    if (!timing.ok) return timing.reason;
  }
  const target = findPermanent(state, targetId);
  if (!target || target.seat !== controller || target.card.phasedOut ||
      !(ability?.effects?.some(e=>e.kind==='equip'&&e.planeswalker) ? /\bplaneswalker\b/i : /\bcreature\b/i).test(effectiveTypeLine(target.card, statics)) ||
      ability?.effects?.some(e=>e.kind==='equip'&&!equipHostAllowed(e,target.card,statics)) ||
      !canTarget(found.card, controller, target.card, target.seat, statics)) return 'Choose a legal creature you control.';
  return null;
};

/** Attachment legality is separate from targeting and does not require shared control. */
export const canAttachEquipment = (equipment, host, statics = null) => !!equipment && !!host &&
  !equipment.phasedOut && !host.phasedOut && equipment.instanceId !== host.instanceId &&
  /\bequipment\b/i.test(effectiveTypeLine(equipment, statics)) &&
  // EDHREC cluster 359 — "Equip planeswalker" (Luxior, Giada's Gift) attaches to one.
  (/\bcreature\b/i.test(effectiveTypeLine(host, statics)) || /^equip planeswalker\b/im.test(String(equipment.rulesText || '')) && /\bplaneswalker\b/i.test(String(host.typeLine || ''))) &&
  (!/\bcreature\b/i.test(effectiveTypeLine(equipment, statics)) || hasKeywordWithStatics(equipment, 'reconfigure', statics)) &&
  !hasProtectionFromSource(host, equipment, statics);

/** Resolve the announced attachment without finding a replacement source or target. */
// EDHREC cluster 186 — `opponentsCreature`: "Attach this Equipment to target
// creature an opponent controls" (Bloodthirsty Blade). Equip itself (CR
// 702.6a) is your own creature only; an attach instruction says whose.
export const resolveEquipAttachment = (state, source, targetId, controller, targetEnteredAt, { opponentsCreature = false } = {}) => {
  const found = findPermanent(state, source?.instanceId), target = findPermanent(state, targetId);
  const statics = computeStatics(state);
  if (!found || (found.card.enteredAt ?? null) !== (source.enteredAt ?? null) ||
      !target || (targetEnteredAt !== undefined && (target.card.enteredAt ?? null) !== targetEnteredAt) ||
      (opponentsCreature ? target.seat === controller : target.seat !== controller) || !canAttachEquipment(found.card, target.card, statics) ||
      !canTarget(found.card, controller, target.card, target.seat, statics)) {
    return {state, message: `"${source?.name || 'Equipment'}" cannot attach to its announced target.`};
  }
  if (found.card.attachedTo === targetId) return {state, message: `"${found.card.name}" is already attached to "${target.card.name}".`};
  const attached = attachEquipment(found.card, target.card, state), key = zoneKey(found.seat, 'Battlefield');
  return {state: {...state, entryOrdinal: attached.attachedAt,
    [key]: state[key].map(c => c.instanceId === found.card.instanceId ? attached : c)},
    message: `${labelFor(controller)} attaches "${found.card.name}" to "${target.card.name}".`};
};

/** Detach an equipment from its current host (host died, bounced, exiled). */
// EDHREC cluster 523 — `host`: the permanent it leaves, while still there.
export const detachEquipment = (equipment, host = null) => {
  // EDHREC cluster 219 — and a reconfigure Equipment is a creature again.
  const clean = restoreReconfigured(noteUnattach({ ...equipment }, host));
  delete clean.attachedTo;
  delete clean.attachedToName;
  delete clean.attachedAt;
  return clean;
};

/**
 * Why a permanent attached to an object must become unattached as a
 * state-based action, or null when it may stay. Three rules, in the order
 * the CR states them; every one of them keeps the permanent on the
 * battlefield (the Aura rule, CR 704.5m, is the Aura sweep's):
 *
 *   - CR 704.5p — a permanent that is neither an Aura, an Equipment nor a
 *     Fortification cannot be attached to anything. 0.8.5 S19: an Equipment
 *     Oko's +1 turned into an Elk is "Creature — Elk", no longer an
 *     Equipment, and it was staying on its host — counted as an attachment
 *     by the legend rule and by "for each Equipment attached to it".
 *   - CR 704.5n — an Equipment attached to an illegal or nonexistent
 *     permanent becomes unattached (the 0.2.2 orphan sweep).
 *   - CR 301.5c — an Equipment that is also a creature can't equip a
 *     creature unless it has reconfigure. Read off the card's own type line,
 *     and the current statics map, including types derived by continuous effects.
 *
 * `hostIds` is every permanent on any battlefield.
 */
export const unattachReason = (card, hostIds, statics = null) => {
  if (!card?.attachedTo) return null;
  const types = effectiveTypeLine(card, statics);
  if (isAura(card)) return null;
  if (!/\b(?:equipment|fortification)\b/i.test(types)) {
    return "it is neither an Aura, an Equipment nor a Fortification, so it can't be attached (CR 704.5p)";
  }
  if (!hostIds.has(card.attachedTo)) return 'the creature it equipped left the battlefield';
  if (/\bequipment\b/i.test(types) && /\bcreature\b/i.test(types) && !hasKeywordWithStatics(card, 'reconfigure', statics)) {
    return "an Equipment that is also a creature can't equip (CR 301.5c)";
  }
  return null;
};

/**
 * State-based fork vs auras: an Equipment whose host is gone DETACHES and
 * stays on the battlefield (CR 704.5n) — and so does any attached permanent
 * `unattachReason` names (CR 704.5p, CR 301.5c). Called from
 * runStateBasedActions. Returns the same state object when nothing changed.
 */
export const sweepOrphanedEquipment = (state) => {
  if (!allOf(state, 'Battlefield').some(c => c.attachedTo)) return state;
  const hosts = new Map(allOf(state, 'Battlefield').map(c => [c.instanceId, c]));
  const hostIds = new Set(hosts.keys());
  const statics = computeStatics(state);
  let changed = false;
  const updated = { ...state };

  seatsOf(state).forEach(side => {
    const fKey = zoneKey(side, 'Battlefield');
    const detaching = (updated[fKey] || []).filter(c => c.attachedTo && !c.phasedOut)
      .map(c => {
        const fortWhy = fortifyUnattachReason(c, hosts.get(c.attachedTo), statics);
        if (fortWhy) return { card: c, why: fortWhy, isFort: true };
        const why = unattachReason(c, hostIds, statics) ||
          (c.attachedTo && !isAura(c) && /\bequipment\b/i.test(effectiveTypeLine(c,statics)) && !canAttachEquipment(c,hosts.get(c.attachedTo),statics)
            ? 'it can no longer legally equip that permanent' : null) ||
          (c.attachedTo && !isAura(c) && hasProtectionFromSource(hosts.get(c.attachedTo), c, statics)
            ? 'the equipped permanent has protection from it' : null);
        return { card: c, why, isFort: false };
      })
      .filter(d => d.why);
    if (detaching.length > 0) {
      changed = true;
      const byId = new Map(detaching.map(d => [d.card.instanceId, d]));
      updated[fKey] = updated[fKey].map(c => {
        const d = byId.get(c.instanceId);
        return !d ? c : d.isFort ? detachFortification(c) : detachEquipment(c, hosts.get(c.attachedTo));
      });
      updated.logHistory = [
        ...updated.logHistory,
        ...detaching.map(d => `[${d.isFort ? 'Fortification' : 'Equipment'}] "${d.card.name}" detaches — ${d.why}.`)
      ];
    }
    // CR 702.151b — attached, a permanent with reconfigure is no creature,
    // however it came to be both (an attached Equipment that becomes a copy).
    const stamped = (updated[fKey] || []).map(c => (c.attachedTo && !c.phasedOut ? stampReconfigured(c) : c));
    if (stamped.some((c, i) => c !== updated[fKey][i])) { changed = true; updated[fKey] = stamped; }
  });

  return changed ? updated : state;
};

/**
 * AI heuristic: attach the seat's best unattached equipment to its best
 * creature (highest effective power). Runs on the AI main phase. Mutates
 * nothing when no equipment or no creature. Returns { state, equipped }.
 * `seat` is the AI seat equipping — `'ai'` by default, so every existing
 * caller reads exactly as before.
 */
export const equipForAi = (state, seat = 'ai') => {
  const fieldKey = zoneKey(seat, 'Battlefield');
  const field = state[fieldKey] || [];
  const equipment = field.filter(c => isEquipment(c) && !c.attachedTo);
  const creatures = field.filter(c => (c.typeLine || '').toLowerCase().includes('creature'));
  if (equipment.length === 0 || creatures.length === 0) return { state, equipped: null };

  const bestCreature = [...creatures].sort((a, b) => getStats(b).power - getStats(a).power)[0];
  const bestEquipment = equipment[0]; // first unattached

  const updated = {
    ...state,
    entryOrdinal:nextEffectTimestamp(state),
    [fieldKey]: field.map(c =>
      c.instanceId === bestEquipment.instanceId ? attachEquipment(c, bestCreature,state) : c),
    logHistory: [...state.logHistory,
      `[Equipment] ${labelFor(seat)} equips "${bestEquipment.name}" to "${bestCreature.name}".`]
  };
  return { state: updated, equipped: { equipment: bestEquipment, host: bestCreature } };
};
