// State-based actions (0.2.2 Q2). runStateBasedActions(state) is called
// after every mutation application, combat resolution, and counter change.
// It enforces the rules that the game otherwise ignores:
//
//   - Creatures with effective toughness <= 0 die (through MOVE_CARD so the
//     `dies` event fires for Blood Artist-class observers).
//   - Tokens that leave the battlefield cease to exist (already handled at
//     the move site; here as a safety sweep for stray token cards).
//   - Orphaned auras follow their host to the graveyard (delegates to the
//     0.2.1 sweepOrphanedAuras).
//
// Returns a new state. Pure; loops until stable (an SBA death can orphan an
// aura, which is itself an SBA).

import { getStats } from '../services/rules';
import { computeStatics, staticsFor } from './statics';
import { effectiveTypeLine } from './replacements';
import { emitPermanentLeft } from './events';
import { sweepOrphanedAuras } from './auras';
import { sweepOrphanedEquipment } from './equipment';
import { sweepDeadPlaneswalkers } from './planeswalkers';
import { sweepFinishedSagas } from './sagas';
import { ownerOf, revertControlWhere } from './ownership';
// Four-seat series, step 1A — every battlefield at the table, through the
// seat vocabulary: the toughness sweep walks `seatsOf`, the control-revert
// predicate asks which SEAT holds a permanent, and "still in play" is a
// question over every field (`allOf`). At N=2 every read is the two-key one.
import { seatsOf, zoneKey, allOf, seatOfPermanent } from './seats';

// 0.7.21 ZH — through the derived line, so a creature a transform Aura turned
// into a land (Imprisoned in the Moon) is not checked for lethal toughness,
// and a 0/1 it made of something IS.
const isCreature = (card, statics = null) => effectiveTypeLine(card, statics).toLowerCase().includes('creature');

// A creature with no printed toughness (test stubs, non-creature shells)
// isn't subject to the toughness SBA — there is no baseline to check.
const hasPrintedToughness = (card) => card.toughness !== null && card.toughness !== undefined;

/**
 * One SBA pass. Returns { state, changed }.
 */
const sbaPass = (state) => {
  let updated = state;
  let changed = false;

  // Stats read THROUGH the statics layer. The fixed-point loop below has
  // always promised "an SBA death can drop an anthem's power, flipping
  // another creature to lethal" — but this read never consulted statics, so
  // anthem toughness was invisible here, and a star P/T creature
  // (toNumber('*') → 0) died the instant it entered, its CDA never
  // consulted. computeStatics owns both answers now; a star whose CDA is
  // unreadable carries no base and getStats' 0/1-style fallback keeps it
  // alive rather than letting the engine destroy it over an invented 0.
  const statics = computeStatics(state);
  const statsOf = (card) => getStats(card, staticsFor(statics, card));

  seatsOf(state).forEach(side => {
    const fieldKey = zoneKey(side, 'Battlefield');
    const field = updated[fieldKey] || [];
    const dying = [];
    const staying = [];
    field.forEach(card => {
      if (isCreature(card, statics) && hasPrintedToughness(card) && statsOf(card).toughness <= 0) {
        dying.push(card);
      } else {
        staying.push(card);
      }
    });
    if (dying.length === 0) return;

    changed = true;
    updated = { ...updated, [fieldKey]: staying };
    dying.forEach(card => {
      updated = {
        ...updated,
        logHistory: [...updated.logHistory, `[SBA] "${card.name}" has toughness ${statsOf(card).toughness} and dies.`]
      };
      if (card.isToken) {
        updated = {
          ...updated,
          logHistory: [...updated.logHistory, `Token "${card.name}" ceases to exist.`]
        };
      } else {
        // 0.3.2 T2 / CR 400.3: to its OWNER's graveyard, not the graveyard of
        // whoever happened to control it when it died.
        const graveKey = zoneKey(ownerOf(card, side), 'Graveyard');
        updated[graveKey] = [...(updated[graveKey] || []), card];
      }
      // The `dies` event still names the CONTROLLER — Blood Artist watches the
      // side that lost the creature, not the side that owns the cardboard.
      // 0.6.6 L2 — through the one departure funnel, so a creature swept by an
      // SBA announces its leaving as well as its death.
      updated = emitPermanentLeft(updated, card, side, {}).state;
    });
  });

  return { state: updated, changed };
};

/**
 * Run state-based actions to a fixed point. Call after anything that can
 * change stats or attachments: applyMutations, combat damage, counter
 * changes, statics sources entering/leaving.
 */
export const runStateBasedActions = (state) => {
  let updated = state;
  // Fixed-point: an SBA death can drop an anthem's power, flipping another
  // creature to lethal. Cap iterations to avoid pathological loops.
  for (let i = 0; i < 8; i++) {
    const pass = sbaPass(updated);
    updated = pass.state;
    // 0.3.2 T3: control granted by a permanent ends when that permanent leaves
    // the battlefield — Mind Control's aura being destroyed hands the creature
    // back. This is an SBA rather than a trigger, which is also why it belongs
    // inside the fixed-point loop: the aura may itself have died this pass.
    const control = revertControlWhere(updated, (card) => {
      if (!card.controlSourceId) return false;
      const stillInPlay = allOf(updated, 'Battlefield').some(c => c.instanceId === card.controlSourceId);
      if (!stillInPlay) return true;
      // 0.7.4 T3 — the "you control this creature" half of the condition:
      // presence in play is not enough — the SOURCE must still sit on the
      // same battlefield side as the permanent it took. If Mind Flayer is
      // itself stolen, its dominated creature goes home. Both are the SEAT
      // whose battlefield holds the object (the taken permanent is on a
      // field by construction; the source is, `stillInPlay` just said so).
      const takenSide = seatOfPermanent(updated, card.instanceId);
      const sourceSide = seatOfPermanent(updated, card.controlSourceId);
      return takenSide !== sourceSide;
    });
    if (control.changed) {
      updated = {
        ...control.state,
        logHistory: [
          ...control.state.logHistory,
          // 0.7.4 review — say WHY it went home. The T3 side-check also
          // reverts when the source is still in play but changed sides
          // (Mind Flayer itself stolen), and the old single message claimed
          // a departure that visibly had not happened — in the project
          // whose log is the verification substrate.
          ...control.reverted.map(({ card }) => {
            const sourceStillInPlay = allOf(control.state, 'Battlefield')
              .some(c => c.instanceId === card.controlSourceId);
            return sourceStillInPlay
              ? `[Control] "${card.name}" returns to its owner — the permanent controlling it changed sides.`
              : `[Control] "${card.name}" returns to its owner — the permanent controlling it left the battlefield.`;
          })
        ]
      };
    }
    // A planeswalker at 0 loyalty goes to the graveyard. No `dies` event:
    // CR 700.4 reserves "dies" for creatures, so Blood Artist must not see it.
    const walkers = sweepDeadPlaneswalkers(updated);
    updated = walkers.state;
    // 0.6.5 K4 — CR 714.4: a Saga past its final chapter is sacrificed, but
    // only once that chapter has left the stack. `sweepFinishedSagas` takes the
    // stack for exactly that reason — sacrificing it while chapter III is still
    // waiting is how a Saga's last chapter silently does nothing.
    const sagas = sweepFinishedSagas(updated);
    updated = sagas.state;
    const aurasSwept = sweepOrphanedAuras(updated);
    const equipSwept = sweepOrphanedEquipment(aurasSwept);
    const attachmentsChanged = aurasSwept !== updated || equipSwept !== aurasSwept;
    updated = equipSwept;
    // A reverted permanent can orphan an aura in the same way a death can, so
    // it has to keep the fixed point running.
    if (!pass.changed && !walkers.changed && !sagas.changed &&
        !attachmentsChanged && !control.changed) break;
  }
  return updated;
};
