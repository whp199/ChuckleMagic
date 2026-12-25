import { spellManaValue } from './delayedMana';
// Physical faces are independent of copy effects and battlefield bookkeeping.
const FIELDS = ['name','typeLine','rulesText','manaCost','cmc','power','toughness','loyalty',
  'colors','color','keywords','imageUrl','backImageUrl','backRulesText','isLegendary'];
const snapshot = card => Object.fromEntries(FIELDS.flatMap(key => {
  const stamp='original'+key[0].toUpperCase()+key.slice(1);
  if (Object.hasOwn(card,stamp)) return card[stamp] == null ? [] : [[key,card[stamp]]];
  return Object.hasOwn(card,key) ? [[key,card[key]]] : [];
}));
const physical = card => card?.copyOriginal ? {...card,...card.copyOriginal} : card?.temporaryCopy
  ? {...card,layout:card.originalLayout,cardFaces:card.originalCardFaces} : card;
// A modal double-faced card whose own text turns it over ("{2}{R}{W}{W}:
// Transform Monica Rambeau") transforms like any other (CR 701.27a).
const turnsOver = base => base.layout === 'modal_dfc' && (base.cardFaces || []).some(f => /\btransform\b/i.test(f.rulesText || '')) &&
  base.cardFaces.every(f => !/\b(?:instant|sorcery)\b/i.test(f.typeLine || ''));
export const canTransform = card => {
  const base = physical(card);
  return !!base && (base.layout === 'transform' || turnsOver(base)) && base.cardFaces?.length === 2 &&
    (!card.isToken || card.transformingToken === true);
};

export const transformFace = (card,index) => {
  if (!canTransform(card) || ![0,1].includes(index)) return null;
  const base=physical(card),front=card.transformFront || base.modalFront || snapshot(base),face=base.cardFaces[index];
  // EDHREC cluster 136 — the front face keeps the whole card's name ("Front
  // // Back", as a fresh copy is named), so a permanent transformed back and a
  // fresh copy are grouped by the legend rule.
  const values={name:index===0 ? (front.name ?? face.name) : face.name,typeLine:face.typeLine,rulesText:face.rulesText,manaCost:face.manaCost || '',
    // Either face of a modal one has its own mana value (CR 202.3b).
    cmc:base.layout === 'modal_dfc' ? spellManaValue({manaCost:face.manaCost || ''}) : front.cmc ?? base.cmc,power:face.power ?? null,toughness:face.toughness ?? null,loyalty:face.loyalty ?? null,
    colors:face.colors || [],color:'',keywords:face.keywords,imageUrl:face.imageUrl ?? (index ? front.backImageUrl : front.imageUrl),
    backImageUrl:index ? front.imageUrl : front.backImageUrl,backRulesText:base.cardFaces[1-index].rulesText,
    isLegendary:/\blegendary\b/i.test(face.typeLine || '')};
  const next={...card,transformFront:front,transformFaceIndex:index};
  if (card.copyOriginal) next.copyOriginal={...card.copyOriginal,...values};
  else for (const field of FIELDS) {
    const stamp='original'+field[0].toUpperCase()+field.slice(1);
    // Animation and temporary copies continue to apply after transformation;
    // their cleanup restores the new face rather than the former face.
    if (Object.hasOwn(card,stamp)) next[stamp]=values[field] ?? null;
    else if (values[field] === undefined) delete next[field];
    else next[field]=values[field];
  }
  return next;
};

export const transformPermanent = (card,expected={}) => {
  if (!canTransform(card) || card.phasedOut ||
    Object.hasOwn(expected,'enteredAt') && (card.enteredAt ?? null)!==expected.enteredAt ||
    Object.hasOwn(expected,'count') && (card.transformCount || 0)!==expected.count) return card;
  return {...transformFace(card,(card.transformFaceIndex ?? card.modalFaceIndex) === 1 ? 0 : 1),transformCount:(card.transformCount || 0)+1};
};

// EDHREC cluster 548 — "As this creature transforms into Sephiroth,
// One-Winged Angel, you get an emblem with "…"": what happens as the
// permanent turns to the face that prints it (no trigger, nothing on the
// stack). Read on the face now showing, and only when it names that face;
// returns the emblem sentence ("you get an emblem with "…"") or null.
const AS_TRANSFORMS = /^(?:[^—\n]{1,40}\s+—\s+)?as this (?:creature|permanent|artifact|enchantment|land) transforms into (.+?), (you get an emblem with ["“].+["”])\.?$/i;
export const isTransformEmblemLine = line => AS_TRANSFORMS.test(String(line || '').trim());
export const transformEmblemOf = card => {
  if (!canTransform(card)) return null;
  const shown = String(card.transformFaceIndex === 1 ? card.name : String(card.name || '').split(' // ')[0]).trim().toLowerCase();
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = AS_TRANSFORMS.exec(line.trim());
    if (m && m[1].trim().toLowerCase() === shown) return m[2];
  }
  return null;
};

export const restoreTransformFront = card => {
  if (!card?.transformFront) return card;
  const next={...card};
  for (const field of FIELDS) delete next[field];
  Object.assign(next,card.transformFront);
  delete next.transformFront;delete next.transformFaceIndex;delete next.transformCount;
  // EDHREC cluster 545 — and the craft that returned it: a new object was crafted with nothing (CR 400.7).
  delete next.craftedWith;
  return next;
};

// Copy exceptions apply to both faces of a transforming token and become
// copiable values for later copies of that token.
export const withTransformCopyExceptions = (spec,{nonLegendary,exceptKeywords}={}) => {
  if (!spec?.transformingToken) return spec;
  const change=face=>({...face,
    ...(nonLegendary?{typeLine:String(face.typeLine || '').replace(/\bLegendary\s+/i,''),isLegendary:false}:{}),
    ...(exceptKeywords?.length?{
      rulesText:[face.rulesText,...exceptKeywords].filter(Boolean).join('\n'),
      ...(Array.isArray(face.keywords)?{keywords:[...new Set([...face.keywords,...exceptKeywords])]}:{})
    }:{})});
  return {...spec,cardFaces:spec.cardFaces.map(change),
    ...(spec.transformFront?{transformFront:change(spec.transformFront)}:{})};
};

// EDHREC cluster 546 — flip cards (Champions of Kamigawa; CR 710): one card
// with two halves. A flipped permanent has its other half's name, type line,
// text, power and toughness (CR 710.2) and keeps its colour and mana cost
// (CR 710.1c); it is the same object, and it never flips back (CR 710.4).
// Both halves are copiable values, so a copy of a flip card can flip too;
// whether a permanent is flipped is its status, which no copy takes (CR 110.5).
const FLIP_FIELDS = ['name','typeLine','rulesText','power','toughness','keywords','isLegendary','backRulesText'];
export const isFlipCard = card => card?.layout === 'flip' && card.cardFaces?.length === 2;
export const canFlip = card => isFlipCard(card) && !card.flipped && !card.faceDown;

/** The card with its other half up, its unflipped half kept for every other zone. */
export const flipFace = card => {
  if (!canFlip(card)) return null;
  const front = Object.fromEntries(Object.entries(snapshot(card)).filter(([key]) => FLIP_FIELDS.includes(key)));
  const face = card.cardFaces[1];
  const values = {name:face.name,typeLine:face.typeLine,rulesText:face.rulesText || '',power:face.power ?? null,toughness:face.toughness ?? null,
    keywords:face.keywords || [],isLegendary:/\blegendary\b/i.test(face.typeLine || ''),backRulesText:card.cardFaces[0].rulesText};
  const next = {...card,flipFront:front,flipped:true};
  for (const field of FLIP_FIELDS) {
    const stamp = 'original'+field[0].toUpperCase()+field.slice(1);
    // An animation or a temporary copy still applies; its cleanup restores the flipped half.
    if (Object.hasOwn(card,stamp)) next[stamp] = values[field] ?? null;
    else next[field] = values[field];
  }
  return next;
};

export const flipPermanent = (card,expected={}) => {
  if (!canFlip(card) || card.phasedOut ||
    Object.hasOwn(expected,'enteredAt') && (card.enteredAt ?? null)!==expected.enteredAt) return card;
  return flipFace(card);
};

/** Off the battlefield a flip card is its unflipped half again (CR 710.2). */
export const restoreFlipFront = card => {
  if (!card?.flipFront) return card;
  const next = {...card};
  // A copy that flipped is its own card again once the copy effect has ended.
  if (isFlipCard(card)) { for (const field of FLIP_FIELDS) delete next[field]; Object.assign(next,card.flipFront); }
  delete next.flipFront;delete next.flipped;
  return next;
};
