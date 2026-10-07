import { cardColors } from './colors';

// EDHREC cluster 359 — "hexproof from <quality>" (CR 702.11d): this permanent
// can't be the target of spells or abilities its controller's opponents
// control with that quality. Printed on a keyword line ("Lifelink, hexproof
// from instants", Elenda, Saint of Dusk; "Flying, hexproof from activated and
// triggered abilities", Volatile Stormdrake) or granted (Dragonfire Blade's
// "hexproof from monocolored", statics `keywordParams.hexproofFrom`).
const QUALITY = '(activated and triggered abilities|each color|activated abilities|triggered abilities|monocolored|multicolored|colorless|white|blue|black|red|green|instants|sorceries|artifacts|creatures|enchantments|planeswalkers)';
const KEYWORD_ITEM = /^(?:flying|first strike|double strike|deathtouch|lifelink|trample|haste|vigilance|menace|reach|indestructible|defender|flash|prowess|ward \{\d+\})$/i;
const stripped = text => String(text || '').replace(/\([^)]*\)/g, '').replace(/[“”]/g, '"');

/** The qualities in "hexproof from X" (and "from X and from Y"), or []. */
export const hexproofQualitiesIn = (text) =>
  [...String(text || '').matchAll(new RegExp(`\\bhexproof from ${QUALITY}((?:,? (?:and )?from ${QUALITY})*)`, 'gi'))]
    .flatMap(m => [m[1], ...[...(m[2] || '').matchAll(new RegExp(`from ${QUALITY}`, 'gi'))].map(x => x[1])])
    .map(q => q.toLowerCase());

/** A printed keyword line's own "hexproof from" qualities (not a grant to something else). */
export const printedHexproofFrom = (card) => stripped(card?.rulesText).split('\n').flatMap(line => {
  const items = line.trim().replace(/\.$/, '').split(/,\s*(?:and\s+)?/).map(s => s.trim()).filter(Boolean);
  if (!items.length || !items.some(i => /^hexproof from /i.test(i))) return [];
  return items.every(i => KEYWORD_ITEM.test(i) || hexproofQualitiesIn(i).length) ? items.flatMap(hexproofQualitiesIn) : [];
});

/** Scryfall lists plain "Hexproof" beside "Hexproof from" — not the card's when only the "from" form is printed. */
export const hexproofOnlyFrom = (card) => Array.isArray(card?.keywords) && card.keywords.some(k => /^hexproof from$/i.test(String(k))) &&
  !/\bhexproof\b(?! from)/i.test(stripped(card?.rulesText));

const ABILITY_QUALITIES = { 'activated and triggered abilities': ['activated', 'triggered'], 'activated abilities': ['activated'], 'triggered abilities': ['triggered'] };
const TYPE_QUALITIES = { instants: 'instant', sorceries: 'sorcery', artifacts: 'artifact', creatures: 'creature', enchantments: 'enchantment', planeswalkers: 'planeswalker' };

/**
 * What kind of source is aiming: 'triggered', 'activated' or 'spell'. A stack
 * wrapper says; an instant or sorcery is a spell; a permanent card aiming is
 * an ability of it unless the caller says it is being cast (an Aura).
 */
export const targetingSourceKind = (source, kind = null) => {
  if (kind) return kind;
  if (source?.isTrigger) return 'triggered';
  if (source?.isAbility) return 'activated';
  const card = source?.originalCard || source;
  return /\b(?:instant|sorcery)\b/i.test(String(card?.typeLine || '')) ? 'spell' : 'activated';
};

/** Does any of `qualities` keep `source` from targeting? */
export const hexproofFromBlocks = (qualities, source, statics = null, kind = null) => {
  if (!qualities?.length || !source) return false;
  const card = source.originalCard || source, colors = cardColors(card, statics), sourceKind = targetingSourceKind(source, kind);
  return qualities.some(q => {
    if (ABILITY_QUALITIES[q]) return ABILITY_QUALITIES[q].includes(sourceKind);
    // Breaker of Creation: "hexproof from each color" — any coloured source.
    if (q === 'each color') return colors.size >= 1;
    if (q === 'monocolored') return colors.size === 1;
    if (q === 'multicolored') return colors.size >= 2;
    if (q === 'colorless') return colors.size === 0;
    if (TYPE_QUALITIES[q]) return new RegExp(`\\b${TYPE_QUALITIES[q]}\\b`, 'i').test(String(card.typeLine || ''));
    return colors.has(q);
  });
};
