// EDHREC cluster 238 — collect evidence N (CR 701.59): "exile any number of
// cards from your graveyard with total mana value N or greater".
//
// It is paid three ways, all through the `collectEvidence` cost atom:
// - an activated ability's cost ("{T}, Collect evidence 3: …"), through
//   abilityCosts.js, whose picker takes the cards by mana value the way
//   crew takes creatures by power;
// - a spell's optional additional cost ("As an additional cost to cast this
//   spell, you may collect evidence 6."), a choice like bargain's, whose
//   picked cards ride the cast as `evidenceIds`; a cast that collected
//   stamps `evidenceCollected` on the spell, which a permanent carries to
//   its entry ("if evidence was collected");
// - a trigger's "you may collect evidence N. If you do, …", the gate at
//   resolution (resolution.js).
// Each emits the controller's `collectEvidence` event ("Whenever you collect
// evidence, …").
import { zoneKey, asSeat } from './seats';

export const EVIDENCE_COST_RE = /^collect evidence (\d+)$/i;

/** A card's mana value as evidence (CR 202.3: X is 0 off the stack). */
export const evidenceValue = (card) => Math.max(0, Number(card?.cmc) || 0);

/** The graveyard cards that may be exiled as evidence (never the spell being cast from there). */
export const evidenceCandidates = (state, seat, exceptId = null) =>
  (state?.[zoneKey(asSeat(seat, 'ai'), 'Graveyard')] || []).filter(c => c.instanceId !== exceptId);

/**
 * The cards an engine seat exiles: the fewest that reach the amount, largest
 * mana value first, or null when the graveyard cannot pay.
 */
export const autoEvidence = (candidates, amount) => {
  const picked = [];
  let total = 0;
  for (const c of [...candidates].filter(c => evidenceValue(c) > 0).sort((a, b) => evidenceValue(b) - evidenceValue(a))) {
    if (total >= amount) break;
    picked.push(c.instanceId);
    total += evidenceValue(c);
  }
  return total >= amount ? picked : null;
};

/** Do these cards pay "collect evidence `amount`" from `candidates`? */
export const evidencePays = (candidates, amount, ids) => {
  if (!Array.isArray(ids) || new Set(ids).size !== ids.length) return false;
  const byId = new Map(candidates.map(c => [c.instanceId, c]));
  if (!ids.every(id => byId.has(id))) return false;
  return ids.reduce((n, id) => n + evidenceValue(byId.get(id)), 0) >= amount;
};

/** Could `seat` collect evidence `amount` right now? */
export const canCollectEvidence = (state, seat, amount, exceptId = null) =>
  evidenceCandidates(state, seat, exceptId).reduce((n, c) => n + evidenceValue(c), 0) >= amount;

/**
 * The mutations that collect evidence with these cards: each exiled, then
 * the event that "Whenever you collect evidence" watches.
 */
export const collectEvidenceMutations = (seat, ids, amount) => [
  ...ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'exile' })),
  { type: 'COLLECT_EVIDENCE', controller: seat, amount, cardIds: ids }
];

/** "This spell costs {N} less to cast if evidence was collected." (Bite Down on Crime) */
export const EVIDENCE_REDUCTION_RE = /this spell costs \{(\d+)\} less to cast if evidence was collected/i;

/** The gate atom of an ability that is only "you may collect evidence N[. If you do, …]", or null. */
export const soleEvidenceGate = (ability) =>
  ability?.effects?.length === 1 && ability.effects[0].kind === 'evidenceGate' ? ability.effects[0] : null;
