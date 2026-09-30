// EDHREC cluster 222 — disturb (CR 702.146): "You may cast this card
// transformed from your graveyard for its disturb cost." The spell is the
// back face (engine/transform.js transformFace, mana value the front's,
// CR 712.8e), stamped `castDisturbed`; it resolves onto the battlefield
// transformed. The back faces print "If ~ would be put into a graveyard from
// anywhere, exile it instead", served by the self-exile replacement
// (graveyardReplacementShape.js selfExileLine). A leaf: splitFaces.js
// swaps the face in for every cast site (castFaceOf).
import {canTransform,transformFace} from './transform';

const DISTURB_LINE = /(?:^|\n)\s*disturb\s*[—-]?\s*((?:\{[^}]+\}\s*)+)/i;
const frontText = card => String((card?.transformFront ? card.transformFront.rulesText : card?.rulesText) || '');

/** The printed disturb cost string of a transforming card, read on its front, or null. */
export const disturbCostText = card => canTransform(card) ? (DISTURB_LINE.exec(frontText(card))?.[1].replace(/\s+/g, '') || null) : null;

/** A graveyard cast that is a disturb cast: the card prints it and no other graveyard mode was chosen. */
export const castsDisturbed = card => !!card && !card.castDisturbed && !!disturbCostText(card) &&
  (card.graveyardMode == null || card.graveyardMode === 'printed-disturb');

/** The spell a disturb cast puts on the stack: the back face, transformed. */
export const disturbFaceOf = card => card?.castDisturbed ? card : { ...transformFace(card, 1), castDisturbed: true };
