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
// returns to a hand is the whole card.
//
// EDHREC cluster 114 — the half choice. A split card without aftermath may be
// cast as EITHER half from wherever it is cast (CR 709.3): the human is asked
// which (Tabletop's split-face prompt), an engine seat names it on the action
// (`castFace`, the front when it names nothing), and the practice seat weighs
// each half as its own candidate. Fuse — both halves at once for both costs —
// is not offered; a fused card is cast as one half.
import {spellManaValue} from './delayedMana';
import {castsDisturbed,disturbFaceOf} from './disturb';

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
  // EDHREC cluster 130 — the half on the stack is its own colour (CR 709.3b):
  // Wear is red, not red and white. Its face's colours, or its cost's.
  if (Array.isArray(face.colors) && face.colors.length) next.colors = [...face.colors];
  else { delete next.colors; delete next.color; }
  delete next.cardFaces;
  delete next.layout;
  delete next.chosenHalf;
  return next;
};

const fromGraveyard = zone => /graveyard/i.test(String(zone || ''));

/**
 * The halves a cast from `zone` may be, as face indices: an aftermath card's
 * front from anywhere but a graveyard and its aftermath half from one; either
 * half of any other split card; nothing for a card that is not split.
 */
export const castableHalves = (card, zone) => {
  const faces = splitFacesOf(card);
  if (!faces) return [];
  const aftermath = aftermathFaceIndex(card);
  if (aftermath >= 0) return fromGraveyard(zone) ? [aftermath] : [0];
  return faces.map((_, index) => index);
};

/** A cast that still needs its half named: a split card with two castable halves that is not yet a face. */
export const needsHalfChoice = (card, zone) => card?.castFace == null && castableHalves(card, zone).length > 1;

/**
 * The face a cast from `zone` is: the one castable half, or the chosen one of
 * two (the front when none is chosen, which is what an engine seat that names
 * nothing gets). A card that is already a face, or not split, is itself.
 */
export const castFaceOf = (card, zone, chosen = card?.chosenHalf) => {
  if (!card || card.castFace != null) return card;
  // EDHREC cluster 222 — a disturb cast from the graveyard is the back face.
  if (fromGraveyard(zone) && castsDisturbed(card)) return disturbFaceOf(card);
  const halves = castableHalves(card, zone);
  if (halves.length === 0) return card;
  const index = halves.includes(Number(chosen)) ? Number(chosen) : halves[0];
  return splitFaceCard(card, index);
};

/**
 * The physical card again, for a face leaving the stack. EDHREC cluster 129 —
 * without the permission it was cast under or any cast stamp: the physical
 * card was snapshot before the cast spent its permission, and a card that
 * leaves the stack is a new object (an impulse-cast half countered into exile
 * must not come back castable).
 */
export const restoreSplitFace = card => {
  if (!card?.splitPhysical) return card;
  const restored = { ...card.splitPhysical, instanceId: card.instanceId, owner: card.owner ?? card.splitPhysical.owner };
  delete restored.castPermission;
  delete restored.castFace;
  delete restored.chosenHalf;
  return restored;
};
