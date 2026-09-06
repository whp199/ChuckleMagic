// Equipment (0.2.2 Q3). Reuses the 0.2.1 aura attachment model with one
// behavioral fork: an equipment whose host leaves the battlefield DETACHES
// and stays, rather than following to the graveyard.
//
// Data model on the equipment card (mirrors auras):
//   attachedTo:       instanceId of the equipped creature
//   attachedToName:   host display name
//
// Equip {N} is a sorcery-speed activated ability. The player path opens
// "equip mode" targeting in Tabletop; the AI equips its best creature on
// its main phase via equipForAi. Stat/keyword grants ride the Q2 statics
// layer ("Equipped creature gets +X/+Y [and has <kw>]").
//
// Four-seat series, step 1D: the sweep walks every seat's battlefield and the
// AI heuristic takes the seat it equips for (`'ai'` by default, as always).

import { getStats, hasKeyword } from '../services/rules';
import { seatsOf, zoneKey, allOf, labelFor } from './seats';
import { isAura } from './auras';
import { hasProtectionFromSource } from './targeting';
import { computeStatics } from './statics';
import {nextEffectTimestamp} from './effectTimestamps';

const type = (card) => (card?.typeLine || '').toLowerCase();

export const isEquipment = (card) => type(card).includes('equipment');
// The third attaching type (CR 301.6). Nothing in this engine fortifies a
// land yet, so a Fortification never carries `attachedTo`; it is named here so
// the CR 704.5p sweep below does not treat it as a permanent that cannot be
// attached the day one does.
export const isFortification = (card) => type(card).includes('fortification');
const isCreatureLine = (card) => /\bcreature\b/.test(type(card));

// The bespoke "Equip {N}" cost parser that lived here was subsumed by the
// 0.3.0 R1 ability compiler: equip is now an ordinary IR ability with
// keyword 'equip', and its cost comes from manaCostOf(ability). This module
// keeps the attachment model and the AI heuristic.

/** Legality: equipment can only attach to a creature its controller controls. */
export const canEquip = (equipment, host, controller, hostController, statics = null) =>
  isEquipment(equipment) &&
  host && controller === hostController && !hasProtectionFromSource(host, equipment, statics) &&
  (host.typeLine || '').toLowerCase().includes('creature');

/** Stamp attachment data onto the equipment (mirrors attachAuraOnResolve). */
export const attachEquipment = (equipment, host, state = null) => ({
  ...equipment,
  ...(state?{attachedAt:nextEffectTimestamp(state)}:{}),
  attachedTo: host.instanceId,
  attachedToName: host.name
});

/** Detach an equipment from its current host (host died, bounced, exiled). */
export const detachEquipment = (equipment) => {
  const clean = { ...equipment };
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
 *     which is where the crew and animation stamps write; a creature type a
 *     static derives (March of the Machines) is not seen here, the same
 *     approximation the rest of the attachment model makes.
 *
 * `hostIds` is every permanent on any battlefield.
 */
export const unattachReason = (card, hostIds) => {
  if (!card?.attachedTo) return null;
  if (isAura(card)) return null;
  if (!isEquipment(card) && !isFortification(card)) {
    return "it is neither an Aura, an Equipment nor a Fortification, so it can't be attached (CR 704.5p)";
  }
  if (!hostIds.has(card.attachedTo)) return 'the creature it equipped left the battlefield';
  if (isEquipment(card) && isCreatureLine(card) && !hasKeyword(card, 'reconfigure')) {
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
  const hosts = new Map(allOf(state, 'Battlefield').map(c => [c.instanceId, c]));
  const hostIds = new Set(hosts.keys());
  const statics = computeStatics(state);
  let changed = false;
  const updated = { ...state };

  seatsOf(state).forEach(side => {
    const fKey = zoneKey(side, 'Battlefield');
    const detaching = (updated[fKey] || [])
      .map(c => ({ card: c, why: unattachReason(c, hostIds) ||
        (c.attachedTo && !isAura(c) && hasProtectionFromSource(hosts.get(c.attachedTo), c, statics)
          ? 'the equipped permanent has protection from it' : null) }))
      .filter(d => d.why);
    if (detaching.length > 0) {
      changed = true;
      const ids = new Set(detaching.map(d => d.card.instanceId));
      updated[fKey] = updated[fKey].map(c =>
        ids.has(c.instanceId) ? detachEquipment(c) : c);
      updated.logHistory = [
        ...updated.logHistory,
        ...detaching.map(d => `[Equipment] "${d.card.name}" detaches — ${d.why}.`)
      ];
    }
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
