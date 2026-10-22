// EDHREC — the "can't be countered" SENTENCES, as a leaf statics.js can import
// for its coverage claim without a cycle:
//   "Spells you control can't be countered."                       (Chimil, Hexing Squelcher)
//   "Creature spells you control can't be countered."              (Rhythm of the Wild, Prowling Serpopard)
//   "Creature and enchantment spells you control can't be countered." (Destiny Spinner)
// and the printed PROPERTY on a spell, "This spell can't be countered."
const SPELL_TYPES = ['creature', 'artifact', 'enchantment', 'instant', 'sorcery', 'planeswalker', 'land', 'noncreature',
  // EDHREC cluster 180 — "Green spells you control can't be countered" (Allosaurus Shepherd).
  'white', 'blue', 'black', 'red', 'green'];
const COLOR_WORDS = ['white', 'blue', 'black', 'red', 'green'];

/** `{ types }` — null types is every spell; a list is any-of — or null when the sentence is something else. */
export const uncounterableSpellsOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  // EDHREC cluster 133 — Lier, Disciple of the Drowned: every player's spells.
  if (/^spells can'?t be countered$/i.test(s)) return { types: null, everyone: true };
  // EDHREC cluster 389 — Spider-Punk: every spell and every ability.
  if (/^spells and abilities can'?t be countered$/i.test(s)) return { types: null, everyone: true, abilities: true };
  // EDHREC cluster 500 — Thryx, the Sudden Storm: "Spells you cast with mana
  // value 5 or greater cost {1} less to cast and can't be countered" — the
  // shield half, for its controller's spells of that mana value.
  const big = s.match(/^spells you cast with mana value (\d+) or greater cost \{\d+\} less to cast and can'?t be countered$/i);
  if (big) return { types: null, mvMin: Number(big[1]) };
  const m = s.match(/^(?:(.+?)\s+)?spells you control can'?t be countered$/i);
  if (!m) return null;
  if (!m[1]) return { types: null };
  const words = m[1].toLowerCase().split(/\s*(?:,|\band\b)\s*/).map(w => w.trim()).filter(Boolean);
  if (words.length === 0 || words.some(w => !SPELL_TYPES.includes(w))) return null;
  return { types: words };
};

/** The printed property on the card itself: "This spell can't be countered." or "<Name> can't be countered." */
// EDHREC cluster 321 — "If X is 5 or more, this spell can't be countered and
// the damage can't be prevented." (Banefire): the threshold, or null.
const X_SHIELD_RE = /^if x is (\d+) or more, this spell can['’]?t be countered and the damage can['’]?t be prevented\.?$/i;
const xShieldOf = card => { const line = String(card?.rulesText || '').split('\n').map(l => l.trim()).map(l => X_SHIELD_RE.exec(l)).find(Boolean);
  return line ? Number(line[1]) : null; };
/** Is this spell's damage beyond prevention for the X it was cast with? */
export const xUnpreventable = (card) => { const min = xShieldOf(card); return min != null && (Number(card?.xValue) || 0) >= min; };

export const printedCantBeCountered = (card) => {
  const name = String(card?.name || '').trim();
  const lines = String(card?.rulesText || '').replace(/\([^)]*\)/g, '').split('\n').map(l => l.trim()).filter(Boolean);
  if (xUnpreventable(card)) return true;
  return lines.some(l => /^this spell can'?t be countered\.?$/i.test(l) ||
    (name && l.toLowerCase() === `${name.toLowerCase()} can't be countered.`) ||
    (name && l.toLowerCase() === `${name.toLowerCase()} can't be countered`));
};

/** Does a `types` list admit this type line? A null list admits everything. */
export const uncounterableTypesMatch = (types, typeLine, colors = null) => {
  if (!types) return true;
  const tl = String(typeLine || '').toLowerCase();
  return types.some(t => COLOR_WORDS.includes(t) ? !!colors?.has(t) : t === 'noncreature' ? !/\bcreature\b/.test(tl) : new RegExp(`\\b${t}\\b`).test(tl));
};
