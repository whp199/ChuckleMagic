// EDHREC cluster 129 — the other face: which face of a card a cast is.
//
// Three layouts put two castable faces on one physical card, and this leaf is
// the one answer every cast path asks (the human's entry and card menu, the
// engine seat, the validator and executor, the model's prompt, the audit):
//
//   split      either half, or an aftermath card's own half by zone
//              (engine/splitFaces.js, clusters 113-114);
//   adventure  the permanent face, or its Adventure (CR 715). An Adventure
//              that RESOLVES is exiled "on an adventure" instead of going to a
//              graveyard, and while it stays there its caster may cast the
//              permanent face — never the Adventure again. A card exiled on an
//              adventure carries `castPermission.adventure`; a Town's land
//              face is played from there (`includeLands`), not cast;
//              An Omen (CR 720) is printed the same way, but as it resolves
//              the card is shuffled into its owner's library;
//   modal_dfc  either face that is not a land (CR 712.12: Birgi's Harnfel,
//              Wandering Archaic's Explore the Vastlands). Land faces keep
//              their own play path (engine/modalFaces.js landFaceForPlay).
//
// A cast face is built for the STACK: a split half or an Adventure is the card
// as that face with the physical card underneath (`splitPhysical`), restored
// whenever it leaves the stack; an MDFC back face is the `modalFront` shape the
// land faces already use, because it may stay on the battlefield as that face
// and every zone sweep already restores it. The FRONT of an adventurer or an
// MDFC is the physical card itself.
import { returnsByBuyback } from './buyback';
import { spellManaValue } from './delayedMana';
import { castableHalves, physicalOf, restoreSplitFace, splitFaceCard, splitFacesOf } from './splitFaces';
import { modalFaceCard, restoreModalFront } from './modalFaces';
import { castsDisturbed, disturbFaceOf } from './disturb';
import { castsTransformed, transformedCastOf } from './battles';
import { shuffle } from '../services/gameEngine';

const COST_LETTERS = ['W', 'U', 'B', 'R', 'G'];
const isLandType = typeLine => /\bland\b/i.test(String(typeLine || ''));

/** The physical layout that carries castable faces, or null. */
// A face record the table can cast carries its own cost (Scryfall's faces
// always do; a record cached by an older build kept only names and type lines,
// and a face without its cost would be cast for nothing). Such a card is cast
// as itself, as it always was.
const wellFormed = faces => faces.every(face => typeof face?.manaCost === 'string');
export const faceLayoutOf = card => {
  const physical = physicalOf(restoreModalFront(card));
  const layout = physical?.layout;
  return ['split', 'adventure', 'modal_dfc'].includes(layout) && Array.isArray(physical.cardFaces) && physical.cardFaces.length === 2 &&
    wellFormed(physical.cardFaces) ? layout : null;
};

const facesOf = card => physicalOf(restoreModalFront(card))?.cardFaces || [];

/** The index of an adventurer's Adventure face, or -1. */
export const adventureFaceIndex = card => {
  if (faceLayoutOf(card) !== 'adventure') return -1;
  const index = facesOf(card).findIndex((face, i) => i > 0 && /\badventure\b/i.test(String(face?.typeLine || '')));
  return index > 0 ? index : 1;
};

/** Is this card an adventurer? */
export const isAdventurer = card => faceLayoutOf(card) === 'adventure';

/** The indices of a modal double-faced card's faces that are cast rather than played. */
export const modalSpellFaces = card => faceLayoutOf(card) === 'modal_dfc'
  ? facesOf(card).flatMap((face, index) => isLandType(face?.typeLine || (index === 0 ? restoreModalFront(card).typeLine : '')) ? [] : [index])
  : [];

/**
 * One word for where a cast comes from, out of every spelling the cast paths
 * use: 'hand' / 'graveyard' / 'exile' / 'library' / 'command', and zone keys
 * such as 'aiExile', 'playerGraveyard', 'aiCommandZone'.
 */
export const castZoneWord = zone => {
  const z = String(zone || 'hand');
  if (/graveyard/i.test(z)) return 'graveyard';
  if (/exile/i.test(z)) return 'exile';
  if (/library/i.test(z)) return 'library';
  if (/command/i.test(z)) return 'command';
  return 'hand';
};

/** Exiled on an adventure: only the permanent face may be cast (CR 715.4). */
export const onAdventure = (card, zone) => castZoneWord(zone) === 'exile' && !!card?.castPermission?.adventure;

/**
 * The faces a cast from `zone` may be, as face indices. A land face is never
 * cast. Empty for a card with one face (it is cast as itself).
 */
/** A face's own mana value (CR 715.3b, 712.12, 709.3a — the face on the stack, not the card). */
export const faceManaValue = (card, index) => spellManaValue({ manaCost: facesOf(card)[index]?.manaCost || '', xValue: 0 });

const facesByLayout = (card, zone, layout) => {
  if (layout === 'split') return castableHalves(card, zone);
  if (layout === 'modal_dfc') return modalSpellFaces(card);
  const front = isLandType(facesOf(card)[0]?.typeLine || card.typeLine) ? [] : [0];
  if (onAdventure(card, zone)) return front;
  return [...front, adventureFaceIndex(card)];
};

export const castableFaces = (card, zone) => {
  const layout = faceLayoutOf(card);
  if (!layout || card?.castFace != null) return [];
  const faces = facesByLayout(card, zone, layout);
  // A permission capped by mana value (Villainous Wealth's "mana value X or
  // less") is judged face by face: Harnfel is five, however cheap Birgi is.
  const cap = castZoneWord(zone) === 'exile' ? card?.castPermission?.maxMv : null;
  return Number.isFinite(cap) ? faces.filter(index => faceManaValue(card, index) <= cap) : faces;
};

/**
 * May a mana-value-capped exile permission reach this card at all — the card
 * itself, or any face it may be cast as (an Adventure cheaper than its card)?
 */
export const withinManaValueCap = (card, maxMv) => {
  if (!Number.isFinite(maxMv)) return true;
  const layout = faceLayoutOf(card);
  if (!layout) return (card?.cmc || 0) <= maxMv;
  return facesByLayout(card, 'exile', layout).some(index => faceManaValue(card, index) <= maxMv);
};

/** A cast that still needs its face named: two castable faces and none chosen yet. */
export const needsFaceChoice = (card, zone) => card?.castFace == null && !card?.modalFront && castableFaces(card, zone).length > 1;

const costColors = cost => {
  const letters = new Set();
  for (const symbol of String(cost || '').match(/\{[^}]+\}/g) || []) {
    for (const letter of symbol.slice(1, -1).toUpperCase().split('/')) if (COST_LETTERS.includes(letter)) letters.add(letter);
  }
  return COST_LETTERS.filter(letter => letters.has(letter));
};

const withoutChoice = card => {
  if (!card || (card.chosenHalf == null && card.castFace == null)) return card;
  const next = { ...card };
  delete next.chosenHalf;
  delete next.castFace;
  return next;
};

/** The adventurer's permanent face: the physical card, its cost its own (the audit's card carries the joined one). */
const adventurerFront = card => {
  const physical = withoutChoice(card);
  const cost = facesOf(card)[0]?.manaCost;
  return typeof cost === 'string' && /\/\//.test(String(physical.manaCost || '')) ? { ...physical, manaCost: cost } : physical;
};

/** An Adventure as the spell on the stack: its own name, cost, colours and text; the card's art and owner. */
export const adventureFaceCard = (card, index = adventureFaceIndex(card)) => {
  const face = facesOf(card)[index];
  if (!face) return card;
  const physical = { ...withoutChoice(physicalOf(card)) };
  delete physical.castPermission;
  const next = { ...card, name: face.name, typeLine: face.typeLine || '', manaCost: face.manaCost || '',
    cmc: spellManaValue({ manaCost: face.manaCost || '', xValue: 0 }), rulesText: face.rulesText || '',
    keywords: [...(face.keywords || [])], colors: Array.isArray(face.colors) && face.colors.length ? [...face.colors] : costColors(face.manaCost),
    power: face.power ?? null, toughness: face.toughness ?? null, loyalty: face.loyalty ?? null,
    castFace: index, splitPhysical: physical };
  delete next.cardFaces;
  delete next.layout;
  delete next.chosenHalf;
  delete next.color;
  return next;
};

/** The card as face `index` for a cast. The front of an adventurer or an MDFC is the physical card. */
export const faceForCast = (card, index) => {
  const layout = faceLayoutOf(card);
  if (layout === 'split') return splitFaceCard(card, index);
  if (layout === 'adventure') return index === adventureFaceIndex(card) ? adventureFaceCard(card, index) : adventurerFront(card);
  if (layout === 'modal_dfc') return index > 0 ? modalFaceCard(card, index, { cast: true }) : withoutChoice(card);
  return card;
};

/**
 * The face a cast from `zone` is: the one castable face, or the chosen of two
 * (the FIRST castable face when none is chosen — the front, which is what an
 * engine seat that names nothing gets). A card already a face is itself.
 */
export const castFaceOf = (card, zone, chosen = card?.chosenHalf) => {
  if (!card || card.castFace != null || card.modalFront) return card;
  // EDHREC cluster 222 — a disturb cast from the graveyard is the back face, transformed.
  if (/graveyard/i.test(String(zone || '')) && castsDisturbed(card)) return disturbFaceOf(card);
  // EDHREC cluster 544 — a defeated Siege is cast transformed from exile: the spell is its back face (CR 310.11b, 712.8e).
  if (castZoneWord(zone) === 'exile' && castsTransformed(card)) return transformedCastOf(card);
  const faces = castableFaces(card, zone);
  if (faces.length === 0) return withoutChoice(card);
  const index = faces.includes(Number(chosen)) ? Number(chosen) : faces[0];
  return faceForCast(card, index);
};

/** Each castable face as a row for a prompt or a menu: index, name, cost, type, text. */
export const faceChoicesOf = (card, zone) => castableFaces(card, zone).map(index => {
  const face = facesOf(card)[index] || {};
  return { index, name: face.name || card.name, manaCost: face.manaCost || '', typeLine: face.typeLine || '',
    rulesText: String(face.rulesText || '').replace(/\s*\([^)]*\)/g, '').trim(),
    adventure: faceLayoutOf(card) === 'adventure' && index === adventureFaceIndex(card) && !isOmenType(face.typeLine),
    ...(faceLayoutOf(card) === 'adventure' && index === adventureFaceIndex(card) && isOmenType(face.typeLine) ? { omen: true } : {}) };
});

// EDHREC cluster 552 — the stamps a cast by sneak or web-slinging (with the
// returned creature's record) and a cast using teamwork leave on a card: a
// new cast from any zone carries none of them unless it asks again (a
// sneaked permanent bounced to hand is a new object, CR 400.7).
const RETURN_CAST_STAMPS = ['sneaked', 'sneakDefender', 'webSlung', 'webSlingReturned', 'teamworked', 'offered', 'spliced', 'beheld', 'beheldSubtype'];
/** The card without those stamps, or the card itself when it has none. */
export const withoutReturnCastStamps = (card, keep = []) => {
  if (!card || !RETURN_CAST_STAMPS.some(k => !keep.includes(k) && card[k] !== undefined)) return card;
  const clean = { ...card };
  for (const k of RETURN_CAST_STAMPS) if (!keep.includes(k)) delete clean[k];
  return clean;
};

/** The whole card again, for any face leaving the stack: no cast stamps, no permission it was cast under. */
export const restoreCastFace = card => {
  if (!card) return card;
  const restored = restoreModalFront(restoreSplitFace(card));
  const out = restored === card ? withoutChoice(card) : restored;
  // EDHREC cluster 133 — the stack-only exile mark never leaves the stack.
  // EDHREC cluster 212 — nor the cast's origin stamps.
  if (out?.castExile === undefined && out?.castFromExile === undefined && out?.foretold === undefined && out?.castBuyback === undefined && out?.castDisturbed === undefined && out?.castTransformed === undefined && out?.bargained === undefined && out?.evidenceCollected === undefined && out?.giftPromised === undefined && out?.discardedTurn === undefined && out?.casualtyPaid === undefined && out?.conspired === undefined && out?.emerged === undefined && out?.emergeSacrificed === undefined && out?.offered === undefined && out?.spliced === undefined && out?.beheld === undefined && out?.beheldSubtype === undefined && out?.prowled === undefined && out?.freerun === undefined && out?.surged === undefined && out?.spectacled === undefined && out?.sneaked === undefined && out?.sneakDefender === undefined && out?.teamworked === undefined && out?.webSlung === undefined && out?.webSlingReturned === undefined && out?.awakened === undefined && out?.awakenTargetId === undefined && out?.mutating === undefined && out?.mutateTargetId === undefined && out?.onceFree === undefined && out?.isKicked === undefined && out?.kickedWith === undefined && out?.timesKicked === undefined && out?.additionalCostPaid === undefined) return out;
  const clean = { ...out };
  delete clean.castExile; delete clean.castFromExile; delete clean.foretold; delete clean.castBuyback;
  // EDHREC cluster 222 — the disturb stamp is the spell's.
  delete clean.castDisturbed;
  // EDHREC cluster 544 — and a transformed cast's.
  delete clean.castTransformed;
  // EDHREC cluster 227 — and bargain's; cluster 238 — and collected evidence.
  delete clean.bargained;
  delete clean.evidenceCollected;
  // EDHREC cluster 557 — and the optional waterbend's.
  delete clean.additionalCostPaid;
  // EDHREC cluster 240 — and the gift promise (a recast asks again).
  delete clean.giftPromised;
  // EDHREC cluster 242 — a spell cast by its mayhem was discarded once, not again.
  delete clean.discardedTurn;
  // EDHREC cluster 243 — casualty and conspire belong to that cast.
  delete clean.casualtyPaid; delete clean.conspired;
  // EDHREC cluster 245 — and emerge, with its sacrifice's record.
  delete clean.emerged; delete clean.emergeSacrificed;
  // EDHREC cluster 562 — and offering's cast stamp.
  delete clean.offered;
  // EDHREC cluster 559 — and splice's cast stamp.
  delete clean.spliced;
  // EDHREC cluster 563 — and behold's cast stamps.
  delete clean.beheld; delete clean.beheldSubtype;
  // EDHREC cluster 246 — and prowl's and freerunning's.
  delete clean.prowled; delete clean.freerun;
  // EDHREC cluster 254 — and surge's and spectacle's.
  delete clean.surged; delete clean.spectacled;
  // EDHREC cluster 552 — and sneak's, with whom its returned attacker attacked.
  delete clean.sneaked; delete clean.sneakDefender;
  // EDHREC cluster 552 — and teamwork's.
  delete clean.teamworked;
  // EDHREC cluster 552 — and web-slinging's, with the returned creature's record.
  delete clean.webSlung; delete clean.webSlingReturned;
  // EDHREC cluster 258 — and awaken's, with its land.
  delete clean.awakened; delete clean.awakenTargetId;
  // EDHREC cluster 551 — and mutate's, with its creature.
  delete clean.mutating; delete clean.mutateTargetId;
  // EDHREC cluster 283 — and a once-each-turn free cast's source.
  delete clean.onceFree;
  // EDHREC cluster 537 — and the kick, with the kickers paid and their count
  // (a card recast from where it went was not kicked, CR 702.33d).
  delete clean.isKicked; delete clean.kickedWith; delete clean.timesKicked;
  return clean;
};

/**
 * EDHREC cluster 133 — the exile a cast spell carries while it is on the
 * stack (`card.castExile`, stamped as it is pushed): 'any' for flashback
 * (CR 702.34a: every departure), 'graveyard' for "if that spell would be put
 * into a graveyard, exile it instead" (Torrential Gearhulk, Dire Fleet
 * Daredevil). On the CARD, so every filing that is handed the resolving
 * card honours it without being told; restoreCastFace strips it.
 */
export const castExileFor = (card, to = 'graveyard') => {
  const mark = card?.castExile;
  if (!mark || card?.isCopy) return false;
  return mark === 'any' ? to !== 'exile' : to === 'graveyard';
};

const isSideFaceSpell = card => !!card && !card.isCopy && card.castFace != null && card.splitPhysical?.layout === 'adventure' &&
  card.castFace === adventureFaceIndex(card.splitPhysical);
const isOmenType = typeLine => /\bomen\b/i.test(String(typeLine || ''));

/** A resolving Adventure spell — the face of an adventurer, not a copy (CR 707.10a). */
export const isAdventureSpell = card => isSideFaceSpell(card) && !isOmenType(card.typeLine);

/** A resolving Omen spell: the card is shuffled into its owner's library instead of going to a graveyard (CR 720). */
export const isOmenSpell = card => isSideFaceSpell(card) && isOmenType(card.typeLine);

/**
 * The card an Adventure that resolved puts into exile (CR 715.4): the whole
 * card, and the permission for the spell's controller to cast its permanent
 * face — or play its land face — from there for as long as it stays.
 */
export const adventureExileCard = (card, controller) => {
  const physical = restoreCastFace(card);
  const front = facesOf(physical)[0];
  return { ...physical, castPermission: { by: controller, adventure: true, sourceName: card.name,
    ...(isLandType(front?.typeLine || physical.typeLine) ? { includeLands: true } : {}) } };
};

export { physicalOf, splitFacesOf };

/**
 * Where a resolved spell is filed by a path that files it by hand rather than
 * through the applier's disposal (the human's library search, Brainstorm, the
 * graveyard pick, the choose-one intake): an Adventure goes on an adventure,
 * an Omen into its owner's library (`filedPile` shuffles it), anything else is
 * the whole card in the graveyard.
 */
// EDHREC cluster 133 — `exileOnResolve`: a spell cast by flashback (or
// another permission that exiles it) is exiled as it resolves (CR 702.34a),
// on this filing path as on every other.
export const resolvedSpellFiling = (card, controller, { exileOnResolve = castExileFor(card) } = {}) => isAdventureSpell(card)
  ? { zone: 'Exile', card: adventureExileCard(card, controller),
    line: `[Stack Resolve] "${card.name}" resolves and goes on an adventure.` }
  : isOmenSpell(card)
    ? { zone: 'Library', card: restoreCastFace(card), line: `[Stack Resolve] "${card.name}" resolves and is shuffled into its owner's library.` }
  : exileOnResolve
    ? { zone: 'Exile', card: restoreCastFace(card), line: `[Stack Resolve] "${card.name}" resolves and is exiled by its casting permission.` }
    // EDHREC cluster 214 — buyback: back to its owner's hand.
    : returnsByBuyback(card)
      ? { zone: 'Hand', card: restoreCastFace(card), line: `[Buyback] "${card.name}" resolves and returns to its owner's hand.` }
      : { zone: 'Graveyard', card: restoreCastFace(card), line: `[Stack Resolve] "${card.name}" resolves and moves to Graveyard.` };

/** The pile a hand-filed spell joins, with that card in it; a library is shuffled. */
export const filedPile = (pile, filed) => filed.zone === 'Library' ? shuffle([...(pile || []), filed.card]) : [...(pile || []), filed.card];
