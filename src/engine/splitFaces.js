// EDHREC cluster 113 — split cards with an aftermath half (Dusk // Dawn).
//
// A split card is ONE physical object with two faces. This engine keeps the
// front face's characteristics on the card object (Scryfall's front text,
// both costs joined in one string, the summed mana value) and the faces in
// `cardFaces`. Casting it is casting ONE face: from the hand the front (an
// aftermath half can be cast only from a graveyard, CR 702.127a), from the
// graveyard the aftermath half for its own cost, exiled afterwards. The face
// goes on the stack as the card — its own name, cost, text and keywords, so
// every reader of the stack item (the resolution rungs, the fizzle checks,
// the prompts, the log) sees the spell that was cast — with the physical
// card kept whole underneath (`splitPhysical`), and every filing of a spell
// off the stack restores it: the card that reaches the graveyard after Dusk
// resolves is Dusk // Dawn again, with Dawn still to cast; the card Remand
// returns to a hand is the whole card. Nothing here decides which half of a
// split card WITHOUT aftermath is cast — that choice is not offered yet, and
// such a card is still cast as its front face.
import {spellManaValue} from './delayedMana';

export const physicalOf = card => card?.splitPhysical || card;

export const splitFacesOf = card => {
  const physical = physicalOf(card);
  return physical?.layout === 'split' && Array.isArray(physical.cardFaces) && physical.cardFaces.length === 2 ? physical.cardFaces : null;
};

const isAftermathFace = face => (face?.keywords || []).some(k => /^aftermath$/i.test(String(k))) || /^aftermath\b/im.test(String(face?.rulesText || ''));

/** The index of the aftermath half, or -1. */
export const aftermathFaceIndex = card => {
  const faces = splitFacesOf(card);
  return faces ? faces.findIndex((face, index) => index > 0 && isAftermathFace(face)) : -1;
};
export const hasAftermathFace = card => aftermathFaceIndex(card) >= 0;

/** The card as one of its faces, for the stack. Anything stamped on the card for THIS cast rides along; the physical card sits underneath. */
export const splitFaceCard = (card, index) => {
  const faces = splitFacesOf(card);
  const face = faces?.[index];
  if (!face) return card;
  const physical = physicalOf(card);
  const next = { ...card, name: face.name, typeLine: face.typeLine || physical.typeLine, manaCost: face.manaCost || '',
    cmc: spellManaValue({ manaCost: face.manaCost || '', xValue: 0 }), rulesText: face.rulesText || '', keywords: [...(face.keywords || [])],
    castFace: index, splitPhysical: physical };
  delete next.cardFaces;
  delete next.layout;
  return next;
};

/** The face a cast from `zone` is: the aftermath half from a graveyard, the front from anywhere else; a card without an aftermath half is itself. */
export const castFaceOf = (card, zone) => {
  const index = aftermathFaceIndex(card);
  if (index < 0) return card;
  return splitFaceCard(card, /graveyard/i.test(String(zone || '')) ? index : 0);
};

/** The physical card again, for a face leaving the stack. */
export const restoreSplitFace = card => card?.splitPhysical
  ? { ...card.splitPhysical, instanceId: card.instanceId, owner: card.owner ?? card.splitPhysical.owner }
  : card;
