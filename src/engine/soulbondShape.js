// EDHREC cluster 223 — soulbond's read-only questions: the partner, the
// candidates and the intervening-if of either trigger (engine/soulbond.js).
import {zoneKey,findPermanent} from './seats';
import {computeStatics} from './statics';
import {effectiveTypeLine} from './replacements';

export const isCreature = (card, statics) => !!card && !card.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(card, statics));
export const same = (card, ref) => !!card && !!ref && card.instanceId === ref.instanceId && (card.enteredAt ?? null) === (ref.enteredAt ?? null);

/** The partner a paired permanent is still paired with, or null. */
export const pairedPartner = (state, card) => {
  const ref = card?.pairedWith;
  if (!ref) return null;
  const hit = findPermanent(state, ref.id);
  return hit && (hit.card.enteredAt ?? null) === (ref.enteredAt ?? null) && hit.card.pairedWith?.id === card.instanceId ? hit.card : null;
};

export const live = (state, source) => {
  const hit = findPermanent(state, source?.instanceId);
  return hit && same(hit.card, source) && !hit.card.phasedOut ? hit : null;
};

/** The other unpaired creatures `seat` controls that `source` may pair with. */
export const soulbondCandidates = (state, source, seat) => {
  const statics = computeStatics(state);
  // A pairing whose partner is already gone (before the state-based sweep) is no pairing.
  return (state[zoneKey(seat, 'Battlefield')] || []).filter(c => c.instanceId !== source?.instanceId && !pairedPartner(state, c) && isCreature(c, statics));
};

/** The intervening-if of either trigger, read now. */
export const soulbondConditionHolds = (state, source, seat, mode, subject = null) => {
  const hit = live(state, source);
  if (!hit || hit.seat !== seat || pairedPartner(state, hit.card) || !isCreature(hit.card, computeStatics(state))) return false;
  if (mode === 'self') return soulbondCandidates(state, hit.card, seat).length > 0;
  const other = subject && findPermanent(state, subject.instanceId);
  return !!other && other.seat === seat && same(other.card, subject) && !pairedPartner(state, other.card) && other.card.instanceId !== hit.card.instanceId &&
    isCreature(other.card, computeStatics(state));
};

