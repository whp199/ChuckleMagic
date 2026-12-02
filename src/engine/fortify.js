// EDHREC cluster 562 — Fortify (CR 702.67, CR 301.6):
// "Fortify [cost]" means "[Cost]: Attach this permanent to target land you
// control. Activate only as a sorcery."
//
// A Fortification enters unattached and stays on the battlefield if the
// fortified land leaves (CR 704.5n), detaches if the fortified permanent stops
// being a land or gains protection from it (CR 704.5n, 704.5p), and detaches
// if the Fortification itself becomes a creature (CR 301.6).

import { canActivateSorcerySpeed } from '../services/rules';
import { zoneKey, labelFor, findPermanent } from './seats';
import { hasProtectionFromSource, canTarget } from './targeting';
import { computeStatics } from './statics';
import { nextEffectTimestamp } from './effectTimestamps';
import { effectiveTypeLine } from './replacements';
import { activationRestrictionError } from './namedActivations';

export const isFortification = card => /\bfortification\b/i.test(card?.typeLine || '');

/** Attachment legality for a Fortification onto a land (CR 301.6, 704.5n). */
export const canAttachFortification = (fortification, host, statics = null) =>
  !!fortification && !!host && !fortification.phasedOut && !host.phasedOut &&
  fortification.instanceId !== host.instanceId &&
  /\bfortification\b/i.test(effectiveTypeLine(fortification, statics)) &&
  /\bland\b/i.test(effectiveTypeLine(host, statics)) &&
  !/\bcreature\b/i.test(effectiveTypeLine(fortification, statics)) &&
  !hasProtectionFromSource(host, fortification, statics);

/** Stamp attachment data onto a Fortification. */
export const attachFortification = (fortification, host, state = null) =>
  fortification.attachedTo === host.instanceId ? fortification : {
    ...fortification,
    ...(state ? { attachedAt: nextEffectTimestamp(state) } : {}),
    attachedTo: host.instanceId,
    attachedToName: host.name
  };

/** Detach a Fortification from its current land, keeping it on the battlefield. */
export const detachFortification = fortification => {
  const clean = { ...fortification };
  delete clean.attachedTo;
  delete clean.attachedToName;
  delete clean.attachedAt;
  return clean;
};

/** Pre-payment legality check for activating Fortify (sorcery speed, own land). */
export const fortifyActivationError = (state, source, controller, targetId, { ignoreTiming = false, ability = null } = {}) => {
  const found = findPermanent(state, source?.instanceId);
  if (!found || found.seat !== controller || found.card.phasedOut ||
      (found.card.enteredAt ?? null) !== (source.enteredAt ?? null)) {
    return 'The Fortification is no longer available.';
  }
  const statics = computeStatics(state);
  const restriction = activationRestrictionError(found.card, statics, ability || { kind: 'activated', keyword: 'fortify', effectText: 'Fortify' });
  if (restriction) return restriction;
  if (!ignoreTiming) {
    if ('priorityPlayer' in state && state.priorityPlayer !== controller) return 'You need priority to activate Fortify.';
    const timing = canActivateSorcerySpeed(state, controller);
    if (!timing.ok) return timing.reason;
  }
  const target = findPermanent(state, targetId);
  if (!target || target.seat !== controller || target.card.phasedOut ||
      !/\bland\b/i.test(effectiveTypeLine(target.card, statics)) ||
      !canTarget(found.card, controller, target.card, target.seat, statics)) {
    return 'Choose a legal land you control.';
  }
  return null;
};

/** Resolve an announced Fortify activation on the stack. */
export const resolveFortifyAttachment = (state, source, targetId, controller, targetEnteredAt) => {
  const found = findPermanent(state, source?.instanceId);
  const target = findPermanent(state, targetId);
  const statics = computeStatics(state);
  if (!found || (found.card.enteredAt ?? null) !== (source.enteredAt ?? null) ||
      !target || (targetEnteredAt !== undefined && (target.card.enteredAt ?? null) !== targetEnteredAt) ||
      target.seat !== controller || !canAttachFortification(found.card, target.card, statics) ||
      !canTarget(found.card, controller, target.card, target.seat, statics)) {
    return { state, message: `"${source?.name || 'Fortification'}" cannot fortify its announced target.` };
  }
  if (found.card.attachedTo === targetId) {
    return { state, message: `"${found.card.name}" is already fortifying "${target.card.name}".` };
  }
  const attached = attachFortification(found.card, target.card, state);
  const key = zoneKey(found.seat, 'Battlefield');
  return {
    state: {
      ...state,
      entryOrdinal: attached.attachedAt,
      [key]: state[key].map(c => c.instanceId === found.card.instanceId ? attached : c)
    },
    message: `${labelFor(controller)} fortifies "${target.card.name}" with "${found.card.name}".`
  };
};

/** State-based unattach reason for a Fortification, or null when it may stay attached. */
export const fortifyUnattachReason = (card, host, statics = null) => {
  if (!card?.attachedTo || !/\bfortification\b/i.test(effectiveTypeLine(card, statics))) return null;
  if (!host) return 'the land it fortified left the battlefield';
  if (!/\bland\b/i.test(effectiveTypeLine(host, statics))) return 'the fortified permanent is no longer a land';
  if (/\bcreature\b/i.test(effectiveTypeLine(card, statics))) return 'a Fortification that is also a creature cannot fortify (CR 301.6)';
  if (hasProtectionFromSource(host, card, statics)) return 'the fortified land has protection from it';
  return null;
};
