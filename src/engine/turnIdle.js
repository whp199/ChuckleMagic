// engine/turnIdle.js — does an AI seat have ANYTHING to do in its own
// turn-based window? (0.51.0, the AI pass-through.)
//
// The table asks the seat's model for a decision in its own first main
// phase, its declare-attackers step and its second main phase — three
// full-prompt calls a turn — and asked them whether or not the seat held a
// single legal play. Measured on captured games, most of those calls came
// back as a bare PASS_PHASE: a tapped-out seat with a seven-drop in hand, a
// declare-attackers step whose only creature was summoning sick. The table
// now answers those windows itself (services/aiTurnSkip.js `idleWindowSkip`)
// — and this is the question it asks first.
//
// `turnActionAvailable` (engine/stops.js) is the human's "anything to do?"
// for the same windows, and the starting point. A probe of it against the
// plays an AI seat actually makes found three holes, each a play the seat
// would lose if the window were skipped on its answer alone:
//
//   a hand whose only play is a hand activation — cycling, typecycling,
//     channel, transmute: Forgotten Cave and a Mountain read "nothing";
//   a spell affordable only for a cheaper alternative cost — Mulldrifter's
//     evoke with three Islands, a warp, dash, blitz or impending cost, a
//     face-down cast for {3};
//   a card castable from another zone with a plain permission — an impulse
//     exile, a free exile cast, flashback from the graveyard (the priority
//     walk counts an exile card only when it carries a foretell or airbend
//     cost).
//
// Each is filled here, priced through `seatCanPay` — the priority module's
// one affordability path — and every additional cost (a discard, an exile,
// a sacrifice) is IGNORED: an unmet one reads as "busy", which only costs a
// model call, while the opposite error would cost the seat its play. What
// this still misses is caught by the caller's practice-actor shadow and
// recorded as a 'gap'.
//
// Pure, like the modules it reads.

import { turnActionAvailable } from './stops';
import { seatCanPay } from './priority';
import { normalizeStep } from './phases';
import { asSeat, zoneKey } from './seats';
import { permissionCastCost } from './castPermissionCost';
import { effectiveCost } from './statics';
import { validateCosts } from './abilityCosts';
import { FACE_DOWN_CAST_COST, faceDownCastOf } from './faceDown';
import {
  ghostHandEntries, castCostUnderPermission, handActivatableAbilities, manaCostOf,
  warpCostOf, dashCostOf, blitzCostOf, evokeCostOf, evokePitchOf, impendingOf
} from './abilities';
import { parseManaCost, canActivateSorcerySpeed } from '../services/rules';

// A card whose FRONT is a land is played, not cast (an MDFC with a land back
// still has a spell front to cast).
const isLandFront = (card) => /\bland\b/i.test(String(card?.typeLine || '').split('//')[0]);

const GHOST_REASONS = {
  exile: 'a card you can cast from exile',
  graveyard: 'a card you can cast from your graveyard',
  library: 'a card you can cast from the top of your library'
};

/**
 * (i) A card castable from exile, the graveyard or the top of the library
 * (`ghostHandEntries` — the hand fan's own list), priced at what the cast
 * charges: a graveyard route's own cost (flashback, escape, retrace,
 * aftermath, disturb), else nothing for a free permission, else the
 * permission's cost or the printed one, under any "spend mana as though"
 * rider. The land plays in that list are `turnActionAvailable`'s.
 */
const ghostCastReason = (state, side) => {
  for (const entry of ghostHandEntries(state, side)) {
    const { card, zone, option } = entry;
    if (entry.landPlay || !GHOST_REASONS[zone] || isLandFront(card)) continue;
    const printed = option
      ? (option.cost || parseManaCost(card.manaCost || ''))
      : parseManaCost(card.castPermission?.free ? '' : (permissionCastCost(card) || card.manaCost || ''));
    const cost = castCostUnderPermission(card, state, side, effectiveCost(card, printed, state, side));
    if (seatCanPay(state, side, cost, card)) return GHOST_REASONS[zone];
  }
  return null;
};

/**
 * (ii) A hand activation — cycling, typecycling, channel, transmute — whose
 * timing, non-mana costs and mana cost all hold. Ninjutsu is the priority
 * walk's (it needs an unblocked attacker, never true in a main phase) and a
 * Spirit Guide's mana ability is not a play.
 */
const handActivationReason = (state, side, hand) => {
  const sorceryOk = canActivateSorcerySpeed(state, side).ok;
  for (const card of hand) {
    for (const ability of handActivatableAbilities(card)) {
      if (ability.kind !== 'activated' || ability.keyword === 'ninjutsu') continue;
      if (ability.timing === 'sorcery' && !sorceryOk) continue;
      if (!validateCosts(ability, card, state, side, { manaSolvable: true }).ok) continue;
      const cost = manaCostOf(ability, state, side);
      if (cost && !seatCanPay(state, side, cost, null, ability, card)) continue;
      return 'a card you can cycle or channel';
    }
  }
  return null;
};

/**
 * (iii) A nonland card affordable for one of its cheaper alternative costs.
 * An evoke that pitches a card instead of paying mana (Solitude) counts
 * whenever the card is held: whether a card of the right colour is there to
 * pitch is the cast's question, and "busy" is the safe answer.
 */
const alternativeCostReason = (state, side, hand) => {
  for (const card of hand) {
    if (isLandFront(card)) continue;
    if (evokePitchOf(card)) return 'a spell you can cast for an alternative cost';
    const costs = [warpCostOf(card), dashCostOf(card), blitzCostOf(card), evokeCostOf(card), impendingOf(card)?.cost,
      faceDownCastOf(card) ? parseManaCost(FACE_DOWN_CAST_COST) : null].filter(Boolean);
    if (costs.some(cost => seatCanPay(state, side, effectiveCost(card, cost, state, side), card))) {
      return 'a spell you can cast for an alternative cost';
    }
  }
  return null;
};

/**
 * What `side` could do in its current turn-based window, as a short reason,
 * or null when it has nothing: `turnActionAvailable`'s answer, and — in the
 * seat's own main phase with an empty stack — the three plays it does not
 * see. Any other window is `turnActionAvailable`'s alone (declare attackers:
 * a creature that can attack, or one already marked).
 */
export const seatPlayAvailable = (state, side = 'ai') => {
  const known = turnActionAvailable(state, side);
  if (known) return known;
  const step = normalizeStep(state?.currentPhase);
  if (state?.activePlayer !== side || (step !== 'main1' && step !== 'main2') || (state?.stack || []).length > 0) return null;
  const hand = state?.[zoneKey(asSeat(side, 'ai'), 'Hand')] || [];
  return ghostCastReason(state, side) || handActivationReason(state, side, hand) || alternativeCostReason(state, side, hand);
};
