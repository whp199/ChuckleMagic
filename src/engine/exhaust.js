// EDHREC cluster 231 — exhaust (Aetherdrift): "Exhaust — {3}{G}: Put three
// +1/+1 counters on this creature. (Activate each exhaust ability only
// once.)" The compiler flags the activated ability `exhaust`; validateCosts
// refuses one this object has already spent (`exhaustedAbilities`, stamped by
// payNonManaCosts and scrubbed on a zone change, CR 400.7), unless Elvish
// Refueler's permission applies. A seat's `exhaustActivatedTurn` records the
// turn it last activated an exhaust ability, which is what that permission
// reads. A leaf over seats and phases.
import { zoneKey } from './seats';
import { turnOrdinal } from './phases';

const REFUEL_RE = /^during your turn, as long as you haven['’]t activated an exhaust ability this turn, you may activate exhaust abilities as though they haven['’]t been activated\.?$/i;

/** Elvish Refueler's line. */
export const refuelClause = line => REFUEL_RE.test(String(line || '').trim());

/** Has this object spent that exhaust ability? */
export const exhaustSpent = (source, ability) => !!source?.exhaustedAbilities?.[String(ability?.id || '').split('#').at(-1)];

/**
 * May `side` activate a spent exhaust ability now? On its own turn, while it
 * has activated no exhaust ability this turn, with a live Refueler line on its
 * battlefield (`isLive` drops a permanent that lost all abilities).
 */
export const exhaustRefueled = (state, side, isLive = () => true) =>
  state?.activePlayer === side && state.exhaustActivatedTurn?.[side] !== turnOrdinal(state) &&
  (state[zoneKey(side, 'Battlefield')] || []).some(c => !c.phasedOut && isLive(c) && String(c.rulesText || '').split('\n').some(refuelClause));
