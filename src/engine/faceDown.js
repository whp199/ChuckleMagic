// EDHREC cluster 209 — face-down spells and permanents (CR 708). A face-down
// object is a 2/2 creature with no name, text, subtypes or mana cost. Its
// printed characteristics wait in `faceDownFront` until it is turned face up
// or leaves the battlefield or the stack, when it is its printed card again.
//
// The object itself carries the face-down values, so every rule that reads a
// characteristic (types, power, colours, abilities, mana value) sees exactly
// what CR 708.2 says is there. Only the controller may look at the front
// (CR 708.5); callers that show a card to a seat ask `faceDownFrontFor`.
//
// A leaf module: the parser, the zone sweep, the cast paths and the prompt
// builders all read it, so it imports nothing from the engine.

export const FACE_DOWN_NAME = 'Face-down creature';
export const FACE_DOWN_CAST_COST = '{3}';
// The characteristics a face-down object replaces (the transform/modal set,
// plus the physical layout a manifested double-faced card must keep).
const FIELDS = ['name', 'typeLine', 'rulesText', 'manaCost', 'cmc', 'power', 'toughness', 'loyalty',
  'colors', 'color', 'keywords', 'imageUrl', 'backImageUrl', 'backRulesText', 'isLegendary', 'layout', 'cardFaces'];

// "Morph {4}{G}{G}", "Megamorph {5}{G}", "Disguise {1}{W}". A cost that is
// not only mana ("Morph—Pay 5 life", "Morph—Reveal a white card") is not
// read: a card the engine cannot turn face up is never cast face down.
const FACE_UP_LINE = /^(morph|megamorph|disguise)\s*(?:[—–-]\s*)?((?:\{(?:\d+|[WUBRGC]|[WUBRG]\/[WUBRGP]|2\/[WUBRG])\}\s*)+)\.?$/i;
const stripReminder = line => String(line || '').replace(/\s*\([^)]*\)/g, '').trim();

/** The printed keyword and face-up cost that let this card be cast face down, or null. */
export const faceDownCastOf = card => {
  if (!card || card.isToken || card.faceDown) return null;
  for (const line of String(card.rulesText || '').split('\n')) {
    const m = FACE_UP_LINE.exec(stripReminder(line));
    if (m) return { keyword: m[1].toLowerCase(), cost: m[2].replace(/\s+/g, '') };
  }
  return null;
};

/** Is this line one of the face-down keywords (the parser files it as a property)? */
export const faceDownKeywordLine = line => FACE_UP_LINE.test(stripReminder(line));

/** A face-down object on the battlefield or the stack (never a face-down card in exile). */
export const isFaceDownObject = card => !!card?.faceDown && !!card.faceDownFront;

const wardedBy = by => by === 'disguise' || by === 'cloak';

/**
 * The face-down object for `card` (CR 708.2). `by` is how it got that way:
 * morph, megamorph, disguise (cast face down), manifest or cloak. Disguise and
 * cloak give the face-down permanent ward {2} (CR 702.168a, 701.58a).
 */
export const faceDownObject = (card, by) => {
  if (!card) return card;
  if (isFaceDownObject(card)) return card;
  const front = Object.fromEntries(FIELDS.filter(k => Object.hasOwn(card, k)).map(k => [k, card[k]]));
  const ward = wardedBy(by);
  const next = { ...card, name: FACE_DOWN_NAME, typeLine: 'Creature', rulesText: ward ? 'Ward {2}' : '',
    manaCost: '', cmc: 0, power: '2', toughness: '2', loyalty: null, colors: [], color: '',
    keywords: ward ? ['Ward'] : [], imageUrl: '', backImageUrl: '', isLegendary: false, layout: 'normal',
    faceDown: true, faceDownFront: front, faceDownBy: by };
  delete next.backRulesText; delete next.cardFaces;
  return next;
};

/** The printed card again: turned face up, or leaving the battlefield/stack. */
export const restoreFaceDown = card => {
  if (!isFaceDownObject(card)) return card;
  const next = { ...card };
  for (const k of FIELDS) delete next[k];
  Object.assign(next, card.faceDownFront);
  delete next.faceDown; delete next.faceDownFront; delete next.faceDownBy;
  return next;
};

/** What this seat may see of a face-down object: its front for its controller, nothing else otherwise. */
export const faceDownFrontFor = (card, controller, viewer) =>
  isFaceDownObject(card) && controller === viewer ? { ...card, ...card.faceDownFront } : null;

/**
 * The ways this face-down permanent can be turned face up (CR 702.37e,
 * 701.40b): its morph/megamorph/disguise cost, and — for a manifested or
 * cloaked creature card — its mana cost. Each is `{ kind, cost }` (a cost string).
 */
export const faceUpOptions = card => {
  if (!isFaceDownObject(card)) return [];
  const front = { ...card.faceDownFront, isToken: false };
  const out = [];
  const printed = faceDownCastOf(front);
  if (printed) out.push({ kind: printed.keyword, cost: printed.cost });
  if ((card.faceDownBy === 'manifest' || card.faceDownBy === 'cloak') && /\bcreature\b/i.test(front.typeLine || '') &&
      front.manaCost && !/\{X\}/i.test(front.manaCost)) out.push({ kind: 'manaCost', cost: front.manaCost });
  return out;
};
