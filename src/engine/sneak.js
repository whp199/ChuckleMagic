// EDHREC cluster 552 — sneak (TMNT): "Sneak {1}{B} (You may cast this spell
// for {1}{B} if you also return an unblocked attacker you control to hand
// during the declare blockers step.)" — and on a creature, "He enters tapped
// and attacking."
//
// An alternative cost with a second, non-mana part, the emerge shape: a cast
// that takes it is stamped `sneaked`, pays the sneak cost in place of its
// mana cost, and adds one atom to its other cast costs (additionalCastCosts):
// the return of an unblocked attacking creature its caster controls, chosen
// like a sacrifice and paid as a return (kicker's `returnToHand`), so every
// seat's cost picker pays it. It is the timing permission too: the spell may
// be cast this way only in its caster's declare blockers step, once blockers
// are declared (ninjutsu's window, that step alone), whatever its card type.
// The cast records whom the returned creature was attacking
// (`sneakDefender`, castPayment.js); a permanent spell so cast enters tapped
// and attacking that player, unblocked (ninjutsu's entry, CR 702.49c). A leaf
// over the cost helpers.

import { candidatesFor, returnedAttackerDefender } from './abilityCosts';
import { normalizeStep } from './phases';
import { effectiveStats } from './statics';
import { zoneKey } from './seats';

const SNEAK_LINE = /^sneak\s*((?:\{[^}]+\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** Is this printed line a sneak line (the compiler and the coverage report)? */
export const isSneakLine = line => SNEAK_LINE.test(stripReminder(line));

/** The printed sneak cost, or null. */
export const sneakCostOf = (card) => {
  if (!card || card.castFaceDown) return null;
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = SNEAK_LINE.exec(stripReminder(line));
    if (m) return m[1].replace(/\s+/g, '');
  }
  return null;
};

/** Is it `side`'s own declare blockers step, blockers declared? */
export const sneakWindowOpen = (state, side) => !!state && state.activePlayer === side &&
  normalizeStep(state.currentPhase) === 'declareBlockers' && !!state.blocksDeclared;

const returnAtom = () => ({ kind: 'sacrifice', self: false, count: 1, filter: 'creature', returnToHand: true, unblockedAttacker: true, sneak: true });

/** The unblocked attackers `side` could return to cast `card` by sneak. */
export const sneakCandidates = (card, state, side) => state
  ? candidatesFor(state, side, returnAtom(), card).filter(c => c.instanceId !== card?.instanceId) : [];

/**
 * May `side` cast `card` for its sneak cost now — from its hand (a commander's
 * sneak from the command zone is not offered), in the window, an attacker to
 * return? The mana is the caller's solver's question.
 */
export const sneakAvailable = (card, state, side) => !!sneakCostOf(card) && sneakWindowOpen(state, side) &&
  (state[zoneKey(side, 'Hand')] || []).some(c => c.instanceId === card.instanceId) && sneakCandidates(card, state, side).length > 0;

/** The cast atoms a sneaked cast adds (additionalCastCosts): the returned attacker. */
export const sneakCastAtoms = card => card?.sneaked ? [returnAtom()] : [];

/**
 * The engine seats' return: the least valuable unblocked attacker — never a
 * commander, a nontoken creature before a token (a returned token is gone)
 * and a token only at 1 power or less, then the least power (ninjutsu's
 * practice rule, dummyAi aiNinjutsuPlan).
 */
export const bestSneakReturn = (card, state, side) => {
  const power = c => Number(effectiveStats(state, c).power) || 0;
  return sneakCandidates(card, state, side).filter(c => !c.isCommander && (!c.isToken || power(c) <= 1))
    .sort((a, b) => Number(!!a.isToken) - Number(!!b.isToken) || power(a) - power(b))[0] || null;
};

/** Whom the returned attacker was attacking: the player (and planeswalker) a sneaked permanent attacks. */
export const sneakDefenderOf = (state, returned, side) => returned ? {
  defender: returnedAttackerDefender(state, returned, side), walkerId: returned.attackingWalkerId || null } : null;
