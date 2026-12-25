// EDHREC cluster 127 — instead of the graveyard: the printed lines.
//
// Pure readers, no imports, so the compiler (abilities.js), the replacement
// layer (replacements.js hasReplacementEffect), the runtime
// (graveyardReplacement.js) and the coverage audit read the same sentences.

const clean = text => String(text || '').replace(/\([^)]*\)/g, '').trim();
const COUNTS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
const countOf = word => COUNTS[String(word).toLowerCase()] ?? (/^\d+$/.test(word) ? Number(word) : null);

/**
 * Does `ref` name the card it is printed on? Its full name, the part before
 * the comma ("Kozilek" for "Kozilek, Butcher of Truth"), its first word
 * ("Ulamog"), or "this card / artifact / creature / …". Without a card (a
 * bare probe) any reference is taken as the card's own.
 */
export const namesSelf = (ref, card) => {
  const r = String(ref || '').trim().toLowerCase();
  if (/^this (card|artifact|creature|permanent|spell|enchantment|land|planeswalker)$/.test(r)) return true;
  if (!card?.name) return !!r;
  const full = String(card.name).split(' // ')[0].trim().toLowerCase();
  return r === full || r === full.split(',')[0].trim() || r === full.split(' ')[0].trim();
};

// "If Blightsteel Colossus would be put into a graveyard from anywhere,
// reveal Blightsteel Colossus and shuffle it into its owner's library
// instead." (Darksteel Colossus, Nexus of Fate the same.)
const SELF_SHUFFLE = /^if (.+?) would be put into a graveyard from anywhere, reveal (.+?) and shuffle it into its owner['’]s library instead\.?$/i;
export const selfShuffleLine = (line, card) => {
  const m = SELF_SHUFFLE.exec(clean(line));
  return !!m && namesSelf(m[1], card) && namesSelf(m[2], card);
};

// EDHREC cluster 222 — a disturb back face: "If Luminous Phantom would be put
// into a graveyard from anywhere, exile it instead." Its own line, of itself.
const SELF_EXILE = /^if (.+?) would be put into a graveyard from anywhere, exile it instead\.?$/i;
export const selfExileLine = (line, card) => {
  const m = SELF_EXILE.exec(clean(line));
  return !!m && !/^a (?:card|creature)\b/i.test(m[1]) && namesSelf(m[1], card);
};

/**
 * "… would be put into a graveyard from anywhere, exile it instead":
 *   Rest in Peace — "If a card or token would be put into a graveyard from
 *     anywhere, exile it instead." → every graveyard, tokens included;
 *   Leyline of the Void — "If a card would be put into an opponent's
 *     graveyard from anywhere, exile it instead." → the opponents' only;
 *   Dauthi Voidwalker — "… instead exile it with a void counter on it.";
 *   Valgavoth, Terror Eater — "If a card you didn't control would be put
 *     into an opponent's graveyard from anywhere, exile it instead." → not a
 *     card its controller controlled as it moved.
 * Returns { scope: 'any'|'opponents', tokens, notControlled, counter } or null.
 */
export const exileInsteadLine = (line) => {
  const t = clean(line);
  let m = /^if a card or token would be put into a graveyard from anywhere, exile it instead\.?$/i.exec(t);
  if (m) return { scope: 'any', tokens: true, notControlled: false, counter: null };
  m = /^if a card would be put into a graveyard from anywhere, exile it instead\.?$/i.exec(t);
  if (m) return { scope: 'any', tokens: false, notControlled: false, counter: null };
  m = /^if a card (you didn['’]t control )?would be put into an opponent['’]s graveyard from anywhere, (?:exile it instead|instead exile it with an? ([a-z]+) counter on it)\.?$/i.exec(t);
  if (m) return { scope: 'opponents', tokens: false, notControlled: !!m[1], counter: m[2] ? m[2].toLowerCase() : null };
  return null;
};

/**
 * "If a creature an opponent controls would die, exile it instead." (Liesa,
 * Forgotten Archangel; Gisa, Glorious Resurrector) and "If a nontoken
 * creature an opponent controls would die, instead exile it and you gain 2
 * life." (The Darkness Crystal). Returns { nontoken, gain } or null.
 */
// EDHREC cluster 472 — and a token for the replacement's controller: "…
// instead exile that card and create a 2/2 black Zombie creature token"
// (Kalitas, Traitor of Ghet), "… exile it instead. When you do, create a 1/1
// green Saproling creature token." (Nemata, Primeval Warden).
const TOKEN = String.raw`create an? (\d+)\/(\d+) (white|blue|black|red|green|colorless) ([A-Z][a-z]+) creature token`;
const DIES_EXILE_RE = new RegExp(String.raw`^if a (nontoken )?creature an opponent controls would die, (?:exile it instead|instead exile (?:it|that card)(?: and you gain (\w+) life| and ${TOKEN})?)(?:\. when you do, ${TOKEN})?\.?$`, 'i');
export const diesExileLine = (line) => {
  const m = DIES_EXILE_RE.exec(clean(line));
  if (!m) return null;
  const gain = m[2] ? countOf(m[2]) : 0;
  const t = m[3] ? m.slice(3, 7) : m[7] ? m.slice(7, 11) : null;
  const token = t ? { power: Number(t[0]), toughness: Number(t[1]), color: t[2].toLowerCase(), subtype: t[3] } : null;
  return gain === null ? null : { nontoken: !!m[1], gain, ...(token ? { token } : {}) };
};

/**
 * The self-arrival triggers: "When Kozilek is put into a graveyard from
 * anywhere, its owner shuffles their graveyard into their library." (Ulamog,
 * the Infinite Gyre; Emrakul, the Aeons Torn) and "When Vigor is put into a
 * graveyard from anywhere, shuffle it into its owner's library." (Worldspine
 * Wurm). Returns { effect: 'graveyard' | 'self' } or null.
 */
export const selfArrivalLine = (line, card) => {
  const m = /^when (.+?) is put into a graveyard from anywhere, (its owner shuffles their graveyard into their library|shuffle it into its owner['’]s library)\.?$/i.exec(clean(line));
  if (!m || !namesSelf(m[1], card)) return null;
  return { effect: /graveyard into/i.test(m[2]) ? 'graveyard' : 'self' };
};

/** The compiled fields of a self-arrival trigger line, or null (the compiler and the runtime share them). */
export const selfArrivalAbilityOf = (line, card) => {
  const shape = selfArrivalLine(line, card);
  if (!shape) return null;
  return { kind: 'triggered', selfGraveyardArrival: shape.effect, trigger: 'this card is put into a graveyard from anywhere',
    effects: shape.effect === 'graveyard' ? [{ kind: 'shuffleZonesIntoLibrary', zones: ['graveyard'] }] : [{ kind: 'shuffleSelfIntoLibrary', nameRef: 'this card' }],
    confidence: 'exact' };
};

/**
 * Dauthi Voidwalker's "{T}, Sacrifice this creature: Choose an exiled card an
 * opponent owns with a void counter on it. You may play it this turn without
 * paying its mana cost." — the effect half.
 */
export const VOID_PLAY_EFFECT = /^choose an exiled card an opponent owns with an? ([a-z]+) counter on it\. you may play it this turn without paying its mana cost\.?$/i;

/**
 * "During your turn, you may play cards exiled with Valgavoth. If you cast a
 * spell this way, pay life equal to its mana value rather than pay its mana
 * cost." — the permission each card its replacement exiles is given.
 */
const EXILED_PLAY = /^during your turn, you may play cards exiled with (.+?)\. if you cast a spell this way, pay life equal to its mana value rather than pay its mana cost\.?$/i;
export const exiledPlayLine = (line, card) => {
  const m = EXILED_PLAY.exec(clean(line));
  return !!m && namesSelf(m[1], card);
};

/** Any line of this family the engine charges — the replacement layer's claim. */
export const graveyardReplacementLine = (line, card) =>
  selfShuffleLine(line, card) || selfExileLine(line, card) || !!exileInsteadLine(line) || !!diesExileLine(line) || exiledPlayLine(line, card);
