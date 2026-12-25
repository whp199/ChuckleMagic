// EDHREC cluster 119 — Station (Edge of Eternities, CR 702.184).
//
// "Station" is an activated ability: tap another untapped creature you control
// to put charge counters equal to its power on this permanent, as a sorcery.
// Under it the card prints bands — "12+ | {G}, {T}: Add {G} for each creature
// you control." — and each band is abilities the permanent HAS only while it
// has at least that many charge counters. A band runs from its "N+ |" line to
// the next band's line (or the end of the text): the frame prints the bands
// last, so every line after the first header belongs to a band. A Spacecraft
// whose reminder says "It's an artifact creature at N+." is an artifact
// creature while it has N or more charge counters.
//
// A leaf (but for rememberedReads.js), so the compiler, the statics scan, hasKeyword,
// the mana reader and the extra-land reader in services/triggers.js can all
// ask it without a cycle.

import { rememberRules, rememberText } from './rememberedReads';

export const STATION_BAND_RE = /^(\d+)\+\s*\|\s*/;
const BAND_LINE_RE = /(?:^|\n)\s*\d+\+\s*\|/;
const STATION_LINE_RE = /(?:^|\n)\s*Station\b/;
// A d20 table prints "15+ | …" rows too (Wyll's Reversal): a band is a band
// only on a card that prints the Station keyword.
const hasBands = rememberText((text) => BAND_LINE_RE.test(text) && STATION_LINE_RE.test(text));
const CREATURE_AT_RE = /\bit['’]s an artifact creature at (\d+)\+/i;

/** The charge counters on a permanent (a legacy numeric `counters` holds +1/+1s, never charge). */
export const chargeCountersOf = (card) => {
  const raw = card?.counters;
  if (!raw || typeof raw !== 'object') return 0;
  const n = Number(raw.charge);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

// EDHREC cluster 226 — level up (CR 711): a leveler prints "LEVEL 1-4" /
// "LEVEL 5+" bands, each a power/toughness line and the abilities it has
// while its level counters are in range. The same readers serve both kinds
// of band: the live text, the band keywords and (statics.js) the base P/T.
export const LEVEL_BAND_RE = /^level (\d+)(?:-(\d+)|\+)\s*$/i;
const LEVEL_UP_RE = /(?:^|\n)\s*level up\b/i;
const LEVEL_PT_RE = /^\d+\/\d+$/;
export const hasLevelBands = rememberRules((text) => LEVEL_UP_RE.test(text) && text.split('\n').some(line => LEVEL_BAND_RE.test(line.trim())));
export const levelCountersOf = (card) => {
  const raw = card?.counters;
  return raw && typeof raw === 'object' && Number(raw.level) > 0 ? Number(raw.level) : 0;
};
/** Each line with its level band ({ min, max }), marking the band header and the P/T line. */
export const levelLines = (text) => {
  let band = null;
  return String(text || '').split('\n').map(line => {
    const m = LEVEL_BAND_RE.exec(line.trim());
    if (m) { band = { min: Number(m[1]), max: m[2] != null ? Number(m[2]) : Infinity }; return { line, band, header: true }; }
    return { line, band, pt: !!band && LEVEL_PT_RE.test(line.trim()) };
  });
};
const inLevelBand = (card, band) => { const n = levelCountersOf(card); return n >= band.min && n <= band.max; };
/** The base power/toughness the reached level band prints, or null. */
export const levelBasePT = (card) => {
  if (!hasLevelBands(card)) return null;
  let out = null;
  for (const l of levelLines(card.rulesText)) if (l.pt && inLevelBand(card, l.band)) {
    const [power, toughness] = l.line.trim().split('/').map(Number);
    out = { power, toughness };
  }
  return out;
};

/** Does this text print station (or level) bands? */
export const hasStationBands = (card) => hasBands(String(card?.rulesText || '')) || hasLevelBands(card);

/** The N of a band header line, or null. */
export const stationBandOf = (line) => {
  const m = STATION_BAND_RE.exec(String(line || '').trim());
  return m ? Number(m[1]) : null;
};

/**
 * Each line of the text with the band it sits in: `{ line, band }`, `band`
 * null for a line above the first header. The header's "N+ | " is struck
 * from its own line.
 */
export const stationLines = (text) => {
  let band = null;
  return String(text || '').split('\n').map(raw => {
    const header = stationBandOf(raw);
    if (header !== null) band = header;
    return { line: header !== null ? raw.trim().replace(STATION_BAND_RE, '') : raw, band };
  });
};

/**
 * The rules text as the permanent has it now: a band it has not reached is
 * dropped, a reached band's "N+ | " is struck. A card without bands comes back
 * as the same string, so every reader that asks is unchanged for it.
 */
export const liveStationText = (card, text = card?.rulesText) => {
  const raw = String(text || '');
  if (hasLevelBands({ rulesText: raw })) return levelLines(raw).filter(l => !l.header && !l.pt && (!l.band || inLevelBand(card, l.band))).map(l => l.line).join('\n');
  if (!hasBands(raw)) return raw;
  const charge = chargeCountersOf(card);
  return stationLines(raw).filter(l => l.band === null || charge >= l.band).map(l => l.line).join('\n');
};

/** The N of "It's an artifact creature at N+.", or null (a Planet, a Spacecraft with no P/T box). */
export const stationCreatureThreshold = rememberRules((text) => {
  const m = CREATURE_AT_RE.exec(text);
  return m ? Number(m[1]) : null;
});

/** Is this Spacecraft an artifact creature right now? */
export const stationIsCreature = (card) => {
  const n = stationCreatureThreshold(card);
  return n !== null && chargeCountersOf(card) >= n;
};

const KEYWORD_WORDS = new Set(['flying', 'vigilance', 'trample', 'lifelink', 'deathtouch', 'reach', 'menace', 'haste',
  'first strike', 'double strike', 'hexproof', 'indestructible', 'defender', 'ward', 'shroud',
  'protection', 'islandwalk', 'swampwalk', 'forestwalk', 'mountainwalk', 'plainswalk']);

/**
 * A keyword printed in a band ("8+ | Flying"): true while the band is reached,
 * false while it is not, null when no band prints it — so the caller knows a
 * keyword its Scryfall array may list is not unconditional.
 */
// "Protection from instants" is the keyword protection here; what it is from is read off the live text (Hexdrinker).
const keywordWordsOf = line => line.replace(/\([^)]*\)/g, '').trim().replace(/\.$/, '').toLowerCase().replace(/^protection from .+$/, 'protection').split(/,\s*(?:and\s+)?|\s+and\s+/).map(w => w.trim()).filter(Boolean);
export const stationBandKeyword = (card, keyword) => {
  const raw = String(card?.rulesText || '');
  const kw = String(keyword || '').toLowerCase();
  if (hasLevelBands(card)) {
    let printed = null;
    for (const l of levelLines(raw)) {
      if (!l.band || l.header || l.pt) continue;
      const words = keywordWordsOf(l.line);
      if (!words.length || !words.every(w => KEYWORD_WORDS.has(w)) || !words.includes(kw)) continue;
      if (inLevelBand(card, l.band)) return true;
      printed = false;
    }
    return printed;
  }
  if (!hasBands(raw)) return null;
  const charge = chargeCountersOf(card);
  let printed = null;
  for (const { line, band } of stationLines(raw)) {
    if (band === null) continue;
    const words = line.trim().replace(/\.$/, '').toLowerCase().split(/,\s*(?:and\s+)?|\s+and\s+/).map(w => w.trim()).filter(Boolean);
    if (!words.length || !words.every(w => KEYWORD_WORDS.has(w)) || !words.includes(kw)) continue;
    if (charge >= band) return true;
    printed = false;
  }
  return printed;
};

/** The keywords the reached bands print, spelled as Scryfall's array spells them ("Flying"). */
export const liveStationKeywords = (card) => {
  const raw = String(card?.rulesText || '');
  if (hasLevelBands(card)) {
    const out = [];
    for (const l of levelLines(raw)) {
      if (!l.band || l.header || l.pt || !inLevelBand(card, l.band)) continue;
      const words = keywordWordsOf(l.line);
      if (!words.length || !words.every(w => KEYWORD_WORDS.has(w))) continue;
      words.forEach(w => { const spelled = w.replace(/\b\w/g, ch => ch.toUpperCase()); if (!out.includes(spelled)) out.push(spelled); });
    }
    return out;
  }
  if (!hasBands(raw)) return [];
  const charge = chargeCountersOf(card);
  const out = [];
  for (const { line, band } of stationLines(raw)) {
    if (band === null || charge < band) continue;
    const words = line.trim().replace(/\.$/, '').toLowerCase().split(/,\s*(?:and\s+)?|\s+and\s+/).map(w => w.trim()).filter(Boolean);
    if (!words.length || !words.every(w => KEYWORD_WORDS.has(w))) continue;
    words.forEach(w => { const spelled = w.replace(/\b\w/g, ch => ch.toUpperCase()); if (!out.includes(spelled)) out.push(spelled); });
  }
  return out;
};

/** Every threshold the card prints — its bands and its creature band — ascending. */
export const stationThresholds = (card) => {
  const bands = stationLines(card?.rulesText).map(l => l.band).filter(n => n !== null);
  const creature = stationCreatureThreshold(card);
  return [...new Set([...bands, ...(creature !== null ? [creature] : [])])].sort((a, b) => a - b);
};
