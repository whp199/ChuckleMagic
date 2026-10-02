// EDHREC cluster 243 — casualty and conspire, the optional additional costs
// whose payment copies the spell:
//   "Casualty N (As you cast this spell, you may sacrifice a creature with
//    power N or greater. When you do, copy this spell and you may choose a
//    new target for the copy.)"
//   "Conspire (As you cast this spell, you may tap two untapped creatures you
//    control that share a color with it. When you do, copy it and you may
//    choose a new target for the copy.)"
// Each compiles to an additional-cost choice like bargain's (abilities.js);
// a cast that paid it stamps the spell (`casualtyPaid` / `conspired`), and
// pushSpellToStack (events.js) puts the reflexive "copy this spell" trigger
// above it — the replicate shape, resolved by copyTriggerResolution.js with
// a new target asked for the copy. The stamps are the cast's: restoreCastFace
// strips them. A leaf over abilities.js.

import { additionalCastCosts, unnamedCostChoices } from './abilities';

/** The copy keywords a cast paid, from its additional-cost choices: 'casualty', 'conspire'. */
export const castCopyKinds = (card, state, controller, choices) => {
  const groups = additionalCastCosts(card, state, controller, []).filter(atom => atom.kind === 'choice');
  const chosen = choices ?? unnamedCostChoices(card, state, controller);
  return groups.flatMap((group, index) => chosen?.[index] === 0 && (group.casualty || group.conspire) ? [group.casualty ? 'casualty' : 'conspire'] : []);
};

/** The stamps a cast carries for them (deleted first by the cast paths). */
export const stampCastCopies = (castCard, card, state, controller, choices) => {
  delete castCard.casualtyPaid; delete castCard.conspired;
  for (const kind of castCopyKinds(card, state, controller, choices)) castCard[kind === 'casualty' ? 'casualtyPaid' : 'conspired'] = true;
  return castCard;
};
