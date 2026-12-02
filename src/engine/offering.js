// EDHREC cluster 562 — Offering (CR 702.48):
// "[Type/Subtype] offering (You may cast this spell as though it had flash by
// sacrificing a [type/subtype] and paying the difference in mana costs between
// this and the sacrificed [type/subtype]. Mana cost includes color.)"
//
// CR 702.48a: If you cast a spell using offering, subtract the sacrificed
// permanent's mana cost from the total cost to cast the spell (including
// additional costs): colored mana symbols reduce matching colored symbols,
// generic mana reduces generic mana, and any excess colored symbols or
// generic mana reduce generic mana in the total cost.

import { zoneKey } from './seats';
import { parseManaCost, completeManaCost, totalManaCost } from '../services/rules';
import { effectiveTypeLine } from './replacements';
import { cardHasCreatureSubtype } from './creatureTypeEffects';
import { cantBeSacrificed } from './selfRestrictions';
import { computeStatics } from './statics';
import { applyOfferingReduction, offeringReducedCost } from './offeringReduction';

export { applyOfferingReduction, offeringReducedCost };

const OFFERING_LINE = /^([A-Za-z][A-Za-z'-]*)\s+offering\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();
const escapeRe = s => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Is this printed line a "[Type] offering" keyword line? */
export const isOfferingLine = line => OFFERING_LINE.test(stripReminder(line));

/** The offering descriptor `{ type }` on `card`, or null. */
export const offeringOf = card => {
  if (!card || card.castFaceDown) return null;
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = OFFERING_LINE.exec(stripReminder(line));
    if (m) return { type: m[1].trim() };
  }
  return null;
};

/** Does `permanent` match the named offering type/subtype (including changelings)? */
export const matchesOfferingType = (permanent, type, statics = null) => {
  if (!permanent || permanent.phasedOut || !type) return false;
  const tl = effectiveTypeLine(permanent, statics);
  if (new RegExp(`\\b${escapeRe(type)}\\b`, 'i').test(tl)) return true;
  return cardHasCreatureSubtype(permanent, type, statics);
};

/** Permanents `controller` could sacrifice to cast `card` via offering. */
export const offeringCandidates = (card, state, controller, statics = null) => {
  const offering = offeringOf(card);
  if (!offering || !state || !controller) return [];
  const activeStatics = statics ?? computeStatics(state);
  return (state[zoneKey(controller, 'Battlefield')] || []).filter(c =>
    !c.phasedOut && c.instanceId !== card.instanceId && !cantBeSacrificed(c) &&
    matchesOfferingType(c, offering.type, activeStatics));
};

/** True when `card` has offering and `controller` controls at least one legal sacrifice. */
export const offeringAvailable = (card, state, controller, statics = null) =>
  !!offeringOf(card) && offeringCandidates(card, state, controller, statics).length > 0;

/** The sacrifice atom an offered cast adds to `additionalCastCosts`. */
export const offeringCastAtoms = card => {
  if (!card?.offered) return [];
  const offering = offeringOf(card);
  if (!offering) return [];
  return [{ kind: 'sacrifice', filter: offering.type, count: 1, offering: true }];
};

/**
 * Engine seats' choice of permanent to sacrifice for offering:
 * never a commander; prefers sacrificing a permanent whose mana cost saves the
 * most mana while giving up the least board presence.
 */
export const bestOfferingSacrifice = (card, state, controller, cost = null, statics = null) => {
  const base = completeManaCost(cost || parseManaCost(card?.manaCost || ''));
  const baseTotal = totalManaCost(base);
  const worth = c => (c.isToken ? 0 : 1 + (Number(c.cmc) || 0)) +
    Math.max(0, Number(c.power) || 0) + Math.max(0, Number(c.toughness) || 0);
  const score = c => {
    const saved = baseTotal - totalManaCost(applyOfferingReduction(base, c.manaCost || ''));
    return saved * 3 - worth(c);
  };
  return offeringCandidates(card, state, controller, statics)
    .filter(c => !c.isCommander)
    .sort((a, b) => score(b) - score(a) || worth(a) - worth(b))[0] || null;
};
