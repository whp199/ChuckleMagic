// EDHREC cluster 227 — bargain (CR 702.166; Wilds of Eldraine).
//
// "Bargain (You may sacrifice an artifact, enchantment, or token as you cast
// this spell.)" compiles to an additional-cost choice (abilities.js): the
// sacrifice branch — carrying the card's "This spell costs {N} less to cast
// if it's bargained" as a `costReduction` atom — or "Don't bargain", the
// branch an engine seat that names no choice takes. A cast that took the
// sacrifice branch stamps `bargained` on the spell: "If this spell was
// bargained, …" reads it off the spell at resolution, and a permanent spell
// carries it to its entry (enterBattlefield), where "When this creature
// enters, if it was bargained, …" reads it off the entering object. The
// stamp is the cast's: restoreCastFace strips it off the stack and
// freshOnEntry off any later entry. A leaf module over abilities.js.

import { additionalCastCosts, unnamedCostChoices } from './abilities';

/** The index of the bargain choice among a card's additional-cost choices, or -1. */
export const bargainChoiceIndex = (card, state, controller) =>
  additionalCastCosts(card, state, controller, []).filter(atom => atom.kind === 'choice').findIndex(atom => atom.bargain);

/** Whether a cast with these additional-cost choices bargained (the sacrifice branch, option 0). */
export const castBargained = (card, state, controller, choices) => {
  const index = bargainChoiceIndex(card, state, controller);
  if (index < 0) return false;
  const chosen = choices ?? unnamedCostChoices(card, state, controller);
  return chosen?.[index] === 0;
};

// EDHREC cluster 520 — buyback's land (Constant Mists) is the same choice
// shape: a cast that took its sacrifice branch stamps `castBuyback`.
/** Whether a cast with these additional-cost choices sacrificed a land for buyback. */
export const castLandBuyback = (card, state, controller, choices) => {
  const index = additionalCastCosts(card, state, controller, []).filter(atom => atom.kind === 'choice').findIndex(atom => atom.buyback);
  if (index < 0) return false;
  const chosen = choices ?? unnamedCostChoices(card, state, controller);
  return chosen?.[index] === 0;
};

// EDHREC cluster 537 — "Kicker—Sacrifice a creature." is the same choice
// shape: a cast that took its paying branch was kicked (`isKicked`).
/** Whether a cast with these additional-cost choices paid its "Kicker—<cost>". */
export const castKickerPaid = (card, state, controller, choices) => {
  const index = additionalCastCosts(card, state, controller, []).filter(atom => atom.kind === 'choice').findIndex(atom => atom.kicker);
  if (index < 0) return false;
  const chosen = choices ?? unnamedCostChoices(card, state, controller);
  return chosen?.[index] === 0;
};

// EDHREC cluster 557 — "As an additional cost to cast this spell, you may
// waterbend {N}" is the same choice shape: a cast that took its paying branch
// paid its additional cost (`additionalCostPaid`, engine/waterbend.js).
/** Whether a cast with these additional-cost choices paid its optional waterbend. */
export const castWaterbendPaid = (card, state, controller, choices) => {
  const index = additionalCastCosts(card, state, controller, []).filter(atom => atom.kind === 'choice').findIndex(atom => atom.waterbend);
  if (index < 0) return false;
  const chosen = choices ?? unnamedCostChoices(card, state, controller);
  return chosen?.[index] === 0;
};

// EDHREC cluster 563 — behold ("If a Dragon was beheld" / "If this spell's
// additional cost was paid"): any resolved `behold` cost atom on this cast
// stamps `beheld` (plus the subtype beheld) and `additionalCostPaid`.
export const castBeheld = (card, state, controller, choices, selection = {}) => {
  const chosen = choices ?? unnamedCostChoices(card, state, controller);
  const atom = additionalCastCosts(card, state, controller, chosen, selection || {}).find(a => a.kind === 'behold');
  return atom ? { beheld: true, subtype: atom.subtype || null } : null;
};
