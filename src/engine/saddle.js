// EDHREC cluster 236 — Saddle N (CR 702.171): "Tap any number of other
// untapped creatures you control with total power N or more: This Mount
// becomes saddled until end of turn. Saddle only as a sorcery."
//
// The cost is crew's threshold tap (abilityCosts.js, the `crew` atom with
// `saddle: true`, which leaves the Mount itself out). Saddled is a
// designation of the object: `saddledTurn` is the turn it was saddled and
// `saddledBy` the creatures that saddled it that turn (CR 702.171c). Both are
// scrubbed on a zone change (mutations.js), and the turn is compared here, so
// the designation lapses at the end of the turn with no cleanup.
import { turnOrdinal } from './phases';

export const SADDLE_RE = /^saddle (\d+)$/i;

/** Is this permanent saddled right now? */
export const isSaddled = (state, card) =>
  card?.saddledTurn != null && card.saddledTurn === turnOrdinal(state);

/** The creatures tapped this turn to crew it or to saddle it (CR 702.122c, 702.171c). */
export const helpersOf = (state, card, how) => {
  const [turn, by] = how === 'crewed' ? [card?.crewedTurn, card?.crewedBy] : [card?.saddledTurn, card?.saddledBy];
  return turn != null && turn === turnOrdinal(state) ? by || [] : [];
};

/**
 * "Whenever <subject> attacks while saddled, <effect>": the subject and the
 * effect, or null. The attack trigger compiles from the clause without the
 * condition, and the condition rides on it as `selfSaddled`.
 */
export const saddledAttackOf = (clause) => {
  const m = /^whenever (.+?) attacks while saddled, (.+)$/i.exec(String(clause || '').trim());
  return m ? { subject: m[1], effect: m[2] } : null;
};
