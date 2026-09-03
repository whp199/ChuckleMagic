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

import { getStats } from '../services/rules';
import { seatsOf, zoneKey, allOf, labelFor } from './seats';

const type = (card) => (card?.typeLine || '').toLowerCase();

export const isEquipment = (card) => type(card).includes('equipment');

// The bespoke "Equip {N}" cost parser that lived here was subsumed by the
// 0.3.0 R1 ability compiler: equip is now an ordinary IR ability with
// keyword 'equip', and its cost comes from manaCostOf(ability). This module
// keeps the attachment model and the AI heuristic.

/** Legality: equipment can only attach to a creature its controller controls. */
export const canEquip = (equipment, host, controller, hostController) =>
  isEquipment(equipment) &&
  host && controller === hostController &&
  (host.typeLine || '').toLowerCase().includes('creature');

/** Stamp attachment data onto the equipment (mirrors attachAuraOnResolve). */
export const attachEquipment = (equipment, host) => ({
  ...equipment,
  attachedTo: host.instanceId,
  attachedToName: host.name
});

/** Detach an equipment from its current host (host died, bounced, exiled). */
export const detachEquipment = (equipment) => {
  const clean = { ...equipment };
  delete clean.attachedTo;
  delete clean.attachedToName;
  return clean;
};

/**
 * State-based fork vs auras: equipment whose host is gone DETACHES and
 * stays on the battlefield. Called from runStateBasedActions.
 * Returns the same state object when nothing changed.
 */
export const sweepOrphanedEquipment = (state) => {
  const hostIds = new Set(allOf(state, 'Battlefield').map(c => c.instanceId));
  let changed = false;
  const updated = { ...state };

  seatsOf(state).forEach(side => {
    const fKey = zoneKey(side, 'Battlefield');
    const orphans = (updated[fKey] || []).filter(c =>
      isEquipment(c) && c.attachedTo && !hostIds.has(c.attachedTo));
    if (orphans.length > 0) {
      changed = true;
      const orphanIds = new Set(orphans.map(o => o.instanceId));
      updated[fKey] = updated[fKey].map(c =>
        orphanIds.has(c.instanceId) ? detachEquipment(c) : c);
      updated.logHistory = [
        ...updated.logHistory,
        ...orphans.map(o => `[Equipment] "${o.name}" detaches — the creature it equipped left the battlefield.`)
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
    [fieldKey]: field.map(c =>
      c.instanceId === bestEquipment.instanceId ? attachEquipment(c, bestCreature) : c),
    logHistory: [...state.logHistory,
      `[Equipment] ${labelFor(seat)} equips "${bestEquipment.name}" to "${bestCreature.name}".`]
  };
  return { state: updated, equipped: { equipment: bestEquipment, host: bestCreature } };
};
