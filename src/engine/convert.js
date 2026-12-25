// EDHREC cluster 260 — the Transformers' three rules words:
//   "More Than Meets the Eye {2}{U}{R}{W} (You may cast this card converted
//    for {2}{U}{R}{W}.)" — an alternative cost that casts the back face, the
//    way disturb does from the graveyard (engine/disturb.js): the spell is
//    the converted face (transform.js transformFace, mana value the
//    front's), stamped `castConverted`, and it resolves onto the battlefield
//    converted;
//   "Living metal (During your turn, this Vehicle is also a creature.)" — a
//    turn-scoped type addition, read by statics.js while its controller is
//    the active player;
//   "convert it" — transform (CR 701.28a), compiled to the transform atom.
// A leaf: transform.js only.
import { canTransform, transformFace } from './transform';
import { rememberRules } from './rememberedReads';

const MTMTE_LINE = /(?:^|\n)\s*more than meets the eye\s*[—-]?\s*((?:\{[^}]+\}\s*)+)/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();
const frontText = card => String((card?.transformFront ? card.transformFront.rulesText : card?.rulesText) || '');

/** Is this printed line More Than Meets the Eye (the compiler, the coverage report)? */
export const isMtmteLine = line => /^more than meets the eye\s*[—-]?\s*(?:\{[^}]+\}\s*)+\.?$/i.test(stripReminder(line));

/** The printed More Than Meets the Eye cost of a transforming card, read on its front, or null. */
export const mtmteCostOf = card => canTransform(card) ? (MTMTE_LINE.exec(frontText(card))?.[1].replace(/\s+/g, '') || null) : null;

/** Offered from the hand while the card prints it and is not already being cast converted. */
export const mtmteAvailable = card => !!mtmteCostOf(card) && !card?.transformFront;

/** The spell a converted cast puts on the stack: the back face. */
export const convertedFaceOf = card => card?.castConverted && card.transformFront ? card : { ...transformFace(card, 1), castConverted: true };

/** Does the permanent's live text print living metal? */
export const hasLivingMetal = rememberRules(text => text.split('\n').some(line => /^living metal\.?$/i.test(stripReminder(line))));
