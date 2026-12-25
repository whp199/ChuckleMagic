// 0.8.5 S19 — a permanent that "loses all abilities and becomes a <colour>
// <Type> creature with base power and toughness N/N" (Oko, Thief of Crowns'
// +1), PERMANENTLY.
//
// ONE mechanism, and it is a STAMP on the card rather than a statics
// subtraction, for the reason crew's stamp gives in temporary.js: ~50 sites
// read `card.typeLine` directly — canDeclareAttacker, the SBA, combat, both
// blocker paths — and an Elk that cannot attack, block or die to damage is
// not an Elk. The 0.7.21 transform Auras (statics.js `losesAbilities`) are
// DERIVED from an attached source that can leave, so a derived record is
// right for them; Oko's effect has no source to watch and no duration, so a
// stamp is the honest shape. After it the compiler reads an empty rules text
// (no activated, triggered or static ability compiles), hasKeyword reads an
// empty keyword array (an array's presence ends its text fallback), getStats
// reads the new base with counters and pumps still on top (layer 7b under
// 7c), cardColors reads `setColors` (layer 5), and every direct type-line
// reader sees "Creature — Elk" (layer 4). Supertypes stay (CR 205.4b —
// a legendary artifact is a Legendary Creature — Elk; a commander is still a
// commander), the token marker stays, mana cost and name stay.
//
// The effect ends when the object changes zones (CR 400.7): the pre-stamp
// values ride along as `vanillaOf` and are restored at the departure funnel
// (events.js emitPermanentLeft — a dead Elk is its printed card in the
// graveyard, not a "creature card" a reanimation spell may see) and again on
// entry (mutations.js freshOnEntry) for any path that skipped the funnel.
//
// Losing all abilities takes the granted ones too. Every ability the object
// has when the stamp lands has an EARLIER timestamp than Oko's (CR 613.7), so
// the keyword FLAGS a durational grant writes on the card — `card[kw] ===
// true`, which hasKeyword reads: GRANT_TEMP's and an animation's `flags`,
// recorded in `tempGrants`, and the bare `haste` GAIN_CONTROL writes for a
// Threaten effect — are deleted here with the protection colours
// (`tempProtection`), by the ONE vocabulary a grant can express
// (GRANTABLE_KEYWORDS). A grant that lands AFTER the stamp writes its flag
// afresh and applies, which is exactly layer 6's timestamp order. What is
// still approximated: a static grant (an anthem, an Equipment's "has haste")
// is derived at read time with no timestamp and survives, as it does under
// the 0.7.21 transform Auras.
//
// Imports seats.js and the grant vocabulary from abilities.js, which reaches
// neither mutations.js nor events.js (the two importers of this leaf).

import { seatsOf, zoneKey } from './seats';
import { GRANTABLE_KEYWORDS } from './abilities';
import { CREATURE_SUBTYPE_RE } from './replacements';

const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
const SUPERTYPES = ['Legendary', 'Snow', 'World'];

/** The fields the stamp owns: [record key, live field]. */
const VANILLA_FIELDS = [
  ['typeLine', 'typeLine'], ['power', 'power'], ['toughness', 'toughness'],
  ['rulesText', 'rulesText'], ['keywords', 'keywords'],
  ['color', 'color'], ['colors', 'colors'], ['setColors', 'setColors']
];

// The until-end-of-turn stamps for the fields this effect now owns. Oko's
// timestamp is later than a same-turn crew or animation (CR 613.7), so at
// cleanup there is nothing of theirs left to restore: deleting them here is
// what stops stripUntilEndOfTurn handing back an artifact at end of turn.
const SUPERSEDED_STAMPS = ['originalTypeLine', 'crewedThisTurn', 'originalPower', 'originalToughness',
  'originalRulesText', 'originalKeywords', 'originalColor', 'originalColors'];

/** Is this permanent under a vanilla-creature stamp (an Elk)? */
export const isVanillaStamped = (card) => !!card?.vanillaOf;

/**
 * The type line "becomes a <Type> creature" writes: the supertypes and the
 * token marker of the current line, then `Creature — <subtype>` and nothing
 * else — an artifact is no longer an artifact (the Oko rulings), a Vehicle is
 * no longer a Vehicle.
 */
const vanillaTypeLine = (card, subtype) => {
  const line = String(card.originalTypeLine ?? card.typeLine ?? '');
  const head = line.split(/\s[—–-]\s|—/)[0] || '';
  const token = card.isToken || /^token\b/i.test(head) ? 'Token ' : '';
  const supers = SUPERTYPES.filter(s => new RegExp(`\\b${s}\\b`, 'i').test(head));
  return `${token}${supers.length ? `${supers.join(' ')} ` : ''}Creature — ${subtype}`;
};

/**
 * Stamp the permanent: base P/T, colour, type line, no abilities. Recorded
 * ONCE — a second stamp on an Elk keeps the first record, which names the
 * values the object had BEFORE any vanilla effect, read through the
 * until-end-of-turn `original*` stamps where those exist so a Sol Ring
 * animated this turn is recorded as the printed rock.
 */
export const applyVanillaCreature = (card, { color, subtype, power, toughness }) => {
  const stamp = (v) => (v === undefined ? null : v);
  const record = card.vanillaOf || {
    typeLine: String(card.originalTypeLine ?? card.typeLine ?? ''),
    power: 'originalPower' in card ? card.originalPower : stamp(card.power),
    toughness: 'originalToughness' in card ? card.originalToughness : stamp(card.toughness),
    rulesText: 'originalRulesText' in card ? card.originalRulesText : stamp(card.rulesText),
    keywords: 'originalKeywords' in card ? card.originalKeywords : stamp(card.keywords),
    color: 'originalColor' in card ? card.originalColor : stamp(card.color),
    colors: 'originalColors' in card ? card.originalColors : stamp(card.colors),
    setColors: stamp(card.setColors)
  };
  const letter = COLOR_LETTER[String(color || '').toLowerCase()] || null;
  const next = {
    ...card,
    typeLine: vanillaTypeLine(card, subtype),
    power: Number(power),
    toughness: Number(toughness),
    rulesText: '',
    keywords: [],
    color: letter || '',
    colors: letter ? [letter] : [],
    setColors: letter ? [letter] : [],
    vanillaOf: record
  };
  SUPERSEDED_STAMPS.forEach(k => { delete next[k]; });
  delete next.permanentAddedTypes;
  delete next.permanentAddedColors;
  // The granted abilities go with the printed ones (the header says why).
  // GAIN_CONTROL's haste arm also wrote `summoningSickness: false` for the
  // creature it took (CR 302.6 read at the take): with the haste gone the
  // creature is summoning sick under its controller again, and the control
  // markers are what tell that take from a creature controlled all along.
  const stolenWithHaste = next.haste === true && !!(next.controlUntilEndOfTurn || next.controlSourceId || next.controlEffects);
  GRANTABLE_KEYWORDS.forEach(kw => { if (next[kw] === true) delete next[kw]; });
  delete next.tempProtection;
  delete next.tempHexproofColors;
  delete next.tempGrants;
  delete next.tempTriggeredAbilities;
  delete next.tempActivatedAbilities;
  delete next.permanentActivatedAbilities;
  delete next.tempKeywordGrants;
  if (stolenWithHaste) next.summoningSickness = true;
  return next;
};

// EDHREC cluster 474 — Vraska, Betrayal's Sting's −2: "Target creature
// becomes a Treasure artifact with '{T}, Sacrifice this artifact: Add one
// mana of any color' and loses all other card types and abilities." The same
// stamp and record as the Elk (restored on any zone change, CR 400.7): an
// artifact — Treasure with the Treasure's ability and nothing else, no power
// or toughness, its colours kept (the effect sets none), out of combat (CR
// 506.4) since it is no creature now.
export const TREASURE_TEXT = '{T}, Sacrifice this artifact: Add one mana of any color.';
export const applyBecomeTreasure = (card) => {
  const elk = applyVanillaCreature(card, { color: '', subtype: 'Treasure', power: 0, toughness: 0 });
  const line = String(card.originalTypeLine ?? card.typeLine ?? '');
  const head = line.split(/\s[—–-]\s|—/)[0] || '';
  const token = card.isToken || /^token\b/i.test(head) ? 'Token ' : '';
  const supers = SUPERTYPES.filter(s => new RegExp(`\\b${s}\\b`, 'i').test(head));
  const next = { ...elk, typeLine: `${token}${supers.length ? `${supers.join(' ')} ` : ''}Artifact — Treasure`, rulesText: TREASURE_TEXT,
    attacking: false, blocking: false, attackingPlayer: null, blockedBy: [] };
  delete next.power; delete next.toughness;
  ['color', 'colors', 'setColors'].forEach(k => { if (card[k] === undefined) delete next[k]; else next[k] = card[k]; });
  return next;
};

/** A type line that stops being a creature's: no creature type, and none of its subtypes (CR 205.1a). */
export const withoutCreatureType = (line) => {
  const [head, tail = ''] = String(line || '').split(/\s*—\s*/);
  const kept = tail.replace(CREATURE_SUBTYPE_RE, ' ').split(/\s+/).filter(Boolean).join(' ');
  return [head.split(/\s+/).filter(w => !/^creature$/i.test(w)).join(' '), kept].filter(Boolean).join(' — ');
};

/** The card with its pre-stamp values back (a no-op without a stamp). */
export const restorePrinted = (card) => {
  // An Enduring card that came back as an enchantment alone (mutations.js
  // RETURN_AS_ENCHANTMENT) is the printed creature in every other zone.
  if (card?.typeLineSetFrom !== undefined && !card.vanillaOf) {
    const { typeLineSetFrom, ...rest } = card;
    return { ...rest, typeLine: typeLineSetFrom };
  }
  if (!card?.vanillaOf) return card;
  const clean = { ...card };
  VANILLA_FIELDS.forEach(([key, field]) => {
    const v = card.vanillaOf[key];
    if (v === null || v === undefined) delete clean[field];
    else clean[field] = v;
  });
  delete clean.vanillaOf;
  return clean.typeLineSetFrom === undefined ? clean : restorePrinted(clean);
};

/**
 * A stamped permanent that LEFT the battlefield is its printed card again in
 * whichever zone it landed in (CR 400.7). Returns { state, restored } —
 * `restored` is the card at rest, or null when nothing was stamped. The
 * battlefields are not searched: an Elk still on the battlefield is still an
 * Elk. Every seat's zones are walked, so a third seat's graveyard is found.
 */
export const restoreDepartedVanilla = (state, card) => {
  if ((!card?.vanillaOf && card?.typeLineSetFrom === undefined) || !card.instanceId) return { state, restored: null };
  for (const seat of seatsOf(state)) {
    for (const zone of ['Hand', 'Graveyard', 'Exile', 'Library']) {
      const key = zoneKey(seat, zone);
      const list = state?.[key];
      if (!Array.isArray(list)) continue;
      const at = list.findIndex(c => c?.instanceId === card.instanceId && (c.vanillaOf || c.typeLineSetFrom !== undefined));
      if (at === -1) continue;
      const restored = restorePrinted(list[at]);
      const next = [...list];
      next[at] = restored;
      return { state: { ...state, [key]: next }, restored };
    }
  }
  return { state, restored: null };
};
