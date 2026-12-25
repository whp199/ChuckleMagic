import {counterKeywordsOf} from '../engine/counterKeywords';
import { draftMemoryClause } from '../engine/deckLines';
import { kickerCostTexts } from '../engine/kicker';
import { splitSpentRider, restrictedUncounterableRider, producedManaRider } from '../engine/spentMana';
import {conditionalPrintedKeyword} from '../engine/selfStaticShape';
import {hexproofOnlyFrom} from '../engine/hexproofFrom';
import {stationBandKeyword,liveStationText} from '../engine/station';
import {isMaxSpeedLine,MAX_SPEED_PREFIX} from '../engine/speed';
import {creatureSpellTypeLine} from '../engine/continuousTypes';
import {spendPermittedManaCost,standingAnyColor} from '../engine/manaSpendingPermission';
import {hasDelve,solveDelvePayment} from '../engine/delve';
import {CREATURE_TYPES,creatureTypeNames} from '../engine/creatureTypeEffects';
import {manaSpendUses,manaSpendAllows,spendsOnAbilities} from '../engine/manaSpend';
import {manaRestrictionReaders} from '../engine/manaRestrictionReaders';
import {hasConvoke,solveConvokePayment} from '../engine/convoke';
import {hasImprovise,solveImprovisePayment} from '../engine/improvise';
import {activeBorrowedAbilities} from '../engine/borrowedAbilities';
import {freeManaLine,reflectedManaOf,reflectedTypes,saysCouldProduce} from '../engine/reflectedMana';
// Pure MTG rules helpers shared by the tabletop UI, combat, and AI validation.
// Everything here is a pure function of (card/state, args) so it can be unit tested.

import { isMainPhase } from '../engine/phases';
import {grantedAfterControlLock} from '../engine/linkedControl';
import { resolutionCastAllowed } from '../engine/resolutionCastPermission';
import { canCastAtInstantSpeed,printedCastTimingProblem } from '../engine/castingTiming';
import { sneakAvailable } from '../engine/sneak';
import { hasUnpayableManaCost } from '../engine/spliceShape';
import { onceFreeCastSource } from '../engine/onceFreeCast';
import { offeringAvailable } from '../engine/offering';
// engine/replacements.js imports nothing, so this cannot cycle. It owns the one
// answer to "what types does this permanent actually have" (0.7.0 P6's added
// types, 0.7.12 Z7's removed ones).
import { effectiveTypeLine } from '../engine/replacements';
import { cardColors, COLOR_LETTERS } from '../engine/colors';
import { parseCountPhrase, countMatching, evaluateCount, staticFreeCastFor } from '../engine/statics';
import { STACK_REMINDER, counterBeforeMana, manaInstead, manaPalette, manaRiderText } from '../engine/manaLine';
import { activationRestrictionError, namedActivationLockError, withoutActivationLocks } from '../engine/namedActivations';
import { rememberText } from '../engine/rememberedReads';
import { countTry } from './decisionLimit';

/**
 * Parses a possibly-string numeric value. Scryfall returns power/toughness as
 * strings, so all stat math must funnel through this to avoid string concatenation.
 */
export const toNumber = (value, fallback = 0) => {
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? fallback : n;
};

/**
 * Counter model (0.2.2 Q1): `card.counters` is a map
 *   { '+1/+1': n, '-1/-1': n, time: n, charge: n, fade: n, … }
 * Legacy number shape (old saves, enactor output) means that many +1/+1.
 * Everything that reads or writes counters funnels through normalizeCounters
 * so the two shapes never mix.
 */
export const normalizeCounters = (cardOrCounters) => {
  const raw = (cardOrCounters && typeof cardOrCounters === 'object' && !Array.isArray(cardOrCounters) && ('counters' in cardOrCounters || 'power' in cardOrCounters || 'instanceId' in cardOrCounters))
    ? cardOrCounters.counters
    : cardOrCounters;
  if (!raw) return {};
  if (typeof raw === 'number') return raw > 0 ? { '+1/+1': raw } : {};
  if (typeof raw === 'object') {
    const out = {};
    Object.entries(raw).forEach(([k, v]) => {
      const n = toNumber(v);
      if (n > 0) out[k] = n;
    });
    return out;
  }
  return {};
};

/** Net power/toughness delta from counters (+1/+1 vs −1/−1 cancel). */
export const counterNet = (card) => {
  const counters = normalizeCounters(card);
  return toNumber(counters['+1/+1']) - toNumber(counters['-1/-1']);
};

// EDHREC cluster 440 — every power/toughness counter ("-0/-1" on Shield
// Sphere and Wall of Roots, "+1/+0", "+2/+2"), each axis on its own.
const PT_COUNTER = /^([+-]\d+)\/([+-]\d+)$/;
/** Net power and toughness from every P/T counter on the card. */
export const counterPT = (card) => {
  let power = 0, toughness = 0;
  for (const [type, n] of Object.entries(normalizeCounters(card))) {
    const m = PT_COUNTER.exec(type);
    if (m) { power += Number(m[1]) * toNumber(n); toughness += Number(m[2]) * toNumber(n); }
  }
  return { power, toughness };
};

/** Known counter types → display metadata for chips/log lines. */
export const COUNTER_TYPES = {
  '+1/+1': { color: '#10b981', border: '#34d399', abbrev: '+1/+1' },
  '-1/-1': { color: '#ef4444', border: '#f87171', abbrev: '-1/-1' },
  time:    { color: '#f59e0b', border: '#fbbf24', abbrev: 'time' },
  fade:    { color: '#fb923c', border: '#fdba74', abbrev: 'fade' },
  charge:  { color: '#a78bfa', border: '#c4b5fd', abbrev: 'charge' },
  // Planeswalker loyalty (0.3.0 R5) — rendered as the card's own big badge
  // rather than a chip, but it needs metadata for logs and any generic chip UI.
  loyalty: { color: '#0f172a', border: '#e2e8f0', abbrev: 'loyalty' },
  // EDHREC cluster 544 — a battle's defense (CR 310.4c), shown as its chip.
  defense: { color: '#0c4a6e', border: '#7dd3fc', abbrev: 'defense' }
};
export const counterTypeMeta = (type) =>
  COUNTER_TYPES[type] || { color: '#64748b', border: '#94a3b8', abbrev: type };
// EDHREC cluster 440 — a chip's label: the count follows its type, set apart
// with "×" for a P/T counter other than +1/+1 and -1/-1 ("-0/-1 ×1", never
// "-0/-1 1", which reads as -0/-11).
export const counterChipLabel = (type, n) => type === '+1/+1' ? `+${n}`
  : `${counterTypeMeta(type).abbrev} ${type !== '-1/-1' && PT_COUNTER.test(type) ? '×' : ''}${n}`;

/**
 * Effective power/toughness: printed stats plus net counters plus temporary
 * until-end-of-turn deltas (tempPower/tempToughness, cleared by progressPhase).
 * `statics` (Q2) is an optional per-card derived delta from computeStatics.
 *
 * Star P/T (CR 604.3): a "*" parses as 0 through toNumber, and the SBA read
 * that 0 as a dead creature the moment a Cultivator Colossus was on the
 * battlefield — its CDA sentence was never consulted. A readable CDA supplies
 * the real base through computeStatics (delta.basePower/baseToughness, which
 * replace the printed star; counters and deltas still stack on top). A star
 * whose CDA the engine cannot read gets 0/1 — the smallest stats that keep a
 * creature alive on an empty board. That is a deliberate call against
 * CR 208.2b (a star with NO ability is 0): this card's ability exists, the
 * engine merely cannot read it, and rule 9 says a permanent must not be
 * confidently destroyed over a value the engine invented.
 */
export const getStats = (card, statics) => {
  if (!card) return { power: 0, toughness: 0 };
  const net = counterPT(card);
  const delta = statics || {};
  const starPower = /\*/.test(String(card.power ?? ''));
  const starToughness = /\*/.test(String(card.toughness ?? ''));
  const basePower = delta.basePower ?? (starPower ? 0 : toNumber(card.power));
  const baseToughness = delta.baseToughness ?? (starToughness ? 1 : toNumber(card.toughness));
  return {
    power: basePower + net.power + toNumber(card.tempPower) + toNumber(delta.powerDelta),
    toughness: baseToughness + net.toughness + toNumber(card.tempToughness) + toNumber(delta.toughnessDelta)
  };
};

/**
 * Checks a keyword ability. Precedence: Scryfall's structured keywords array,
 * then granted-flag booleans (e.g. Heroic Intervention sets card.indestructible),
 * then a word-boundary match on oracle text as a last resort.
 *
 * 0.6.3 H4 — that last resort now runs ONLY for a card with no keywords array
 * at all. Scryfall's array lists what a card HAS and never what it hands out:
 *
 *   Lightning Greaves  ["Equip"]   — it GRANTS haste and shroud
 *   Swiftfoot Boots    ["Equip"]   — it GRANTS hexproof and haste
 *   Eldrazi Monument   []          — it GRANTS flying and indestructible
 *   Avacyn            ["Flying","Indestructible","Vigilance"]  — it HAS them
 *
 * Reading the text regardless is why `hasShroud(theGreaves)` was true and you
 * could not Naturalize your own Equipment, and it is the known limitation
 * block-legality.test.js records: a card that GRANTS menace read as having it.
 * An EMPTY array is an answer, not a missing one — Eldrazi Monument is the
 * case that proves it — so the array's mere presence ends the search.
 *
 * services/scryfall.js and services/deckImport.js both stamp `keywords: … || []`,
 * so every real card takes the structured path. Engine-made tokens and
 * hand-written fixtures carry no array and keep the text fallback, which is the
 * right default for a card whose whole text is "Flying".
 */
const TOKEN_ABILITY_LINE = /^(?:[^—\n]{1,40} — )?(?:when(?:ever)?|at the beginning)\b|^[^"“(]*:|\byou control (?:have|gain)\b/i;
export const hasKeyword = (card, keyword) => {
  if (!card) return false;
  const kw = keyword.toLowerCase();
  if (card.tempLostKeywords?.includes(kw)) return false;
  if(counterKeywordsOf(card).includes(kw))return true;
  if(kw==='haste'&&(card.suspendHaste||card.dashHaste||card.blitzHaste||card.putHaste||card.riotHaste))return true;
  // EDHREC cluster 119 — a keyword a station band prints ("8+ | Flying") is
  // the permanent's only while the band is reached; unreached, it is not
  // there even if Scryfall's array lists it.
  const banded=stationBandKeyword(card,kw);
  if(banded===true)return true;
  // EDHREC cluster 359 — "hexproof from instants" is not hexproof (Scryfall lists both).
  const conditional=conditionalPrintedKeyword(card,kw)||banded===false||(kw==='hexproof'&&hexproofOnlyFrom(card));
  if (!conditional && Array.isArray(card.keywords) && card.keywords.some(k => String(k).toLowerCase() === kw)) {
    return true;
  }
  if (card[kw] === true) return true;
  // EDHREC cluster 110 — a grant that lasts until its controller's next turn
  // (Elspeth, Storm Slayer's flying), torn down by the turn wrap.
  if (card.nextTurnGrants?.some(g => String(g.keyword).toLowerCase() === kw)) return true;
  if (card.permanentKeywords?.some(k => String(k).toLowerCase() === kw)) return true;
  if (conditional || Array.isArray(card.keywords)) return false;
  // What a token's own ability makes, gives or asks for is not the token's: the
  // Dragon Egg does not fly though "a … Dragon creature token with flying" does.
  const rules = (card.isToken ? String(card.rulesText || '').split('\n').filter(line => !TOKEN_ABILITY_LINE.test(line)).join('\n') : card.rulesText || '').toLowerCase();
  return new RegExp(`\\b${kw}\\b`).test(rules);
};

/**
 * hasKeyword that also honors keywords GRANTED by the continuous-effects
 * layer (engine/statics.computeStatics) — an anthem's trample, an
 * Equipment's haste. `staticsMap` is optional; without one this is exactly
 * hasKeyword.
 *
 * 0.6.3 moved this here from engine/statics.js, which re-exports it. It has
 * to live below hasKeyword rather than beside computeStatics because rules.js
 * consumes it (canDeclareAttacker) and statics.js already imports rules.js —
 * a second copy here would be the "two places, one right fallback" trap
 * canActivateSorcerySpeed was written to close.
 */
export const hasKeywordWithStatics = (card, keyword, staticsMap) => {
  if (!card) return false;
  const kw = String(keyword).toLowerCase();
  if (card.tempLostKeywords?.includes(kw) && !card.tempKeywordLosses?.some(g=>g.keyword===kw)) return false;
  if (staticsMap && typeof staticsMap.get === 'function') {
    const rec = staticsMap.get(card.instanceId);
    // EDHREC cluster 169 — a keyword a static takes away (Colossus Hammer,
    // Archetype of Imagination) beats any grant.
    if (rec?.lostKeywords?.includes(kw)) return false;
    if (rec && (rec.grantedKeywords || []).some(k => String(k).toLowerCase() === kw)) return true;
    const hasGrantedNum = (name) => [...(card.tempKeywordGrants || []), ...(card.nextTurnGrants || [])]
      .some(g => g.keyword === name && Number(g.amount) > 0 && (rec?.abilityLossAt == null || g.timestamp > rec.abilityLossAt));
    if (kw === 'rampage' && (rec?.rampageValues?.length > 0 || hasGrantedNum('rampage'))) return true;
    if (kw === 'poisonous' && (rec?.poisonousValues?.length > 0 || hasGrantedNum('poisonous'))) return true;
    if (kw === 'absorb' && (rec?.absorbValues?.length > 0 || hasGrantedNum('absorb'))) return true;
    if (card.tempLostKeywords?.includes(kw)) return false;
    // 0.7.21 ZH — a permanent that has LOST all its abilities has no printed
    // keywords left; only what an attachment grants (Darksteel Mutation's
    // indestructible) survives, and that was answered just above.
    if (rec?.losesAbilities) return card.tempKeywordGrants?.some(g=>g.keyword===kw&&g.timestamp>rec.abilityLossAt) ||
      rec.controlLock && grantedAfterControlLock(card,kw) && hasKeyword(card,kw) || false;
  }
  return hasKeyword(card, kw);
};

/**
 * EDHREC cluster 148 (review) — the keywords the statics map gives a card now
 * that it would not have without it (Serra Ascendant's flying at 30 life, an
 * anthem's trample): what the preview and the model's prompt say it "has now".
 */
export const grantedKeywordsNow = (card, staticsMap) => {
  const rec = staticsMap?.get?.(card?.instanceId);
  const keywords = [...new Set((rec?.grantedKeywords || []).map(k => String(k).toLowerCase()))]
    .filter(kw => !hasKeyword(card, kw) && hasKeywordWithStatics(card, kw, staticsMap));
  // Numeric annihilator/rampage/poisonous/absorb grants are independent
  // abilities, even when their amounts match a printed instance or another grant.
  const grantedNumVals = (kw) => [
    ...(card?.tempKeywordGrants || []),
    ...(card?.nextTurnGrants || [])
  ].filter(g => g.keyword === kw && Number(g.amount) > 0 && (rec?.abilityLossAt == null || g.timestamp > rec.abilityLossAt))
   .map(g => `${kw} ${Number(g.amount)}`);
  return [
    ...keywords,
    ...(rec?.annihilatorValues || []).map(n => `annihilator ${n}`),
    ...(rec?.rampageValues || []).map(n => `rampage ${n}`),
    ...grantedNumVals('rampage'),
    ...(rec?.poisonousValues || []).map(n => `poisonous ${n}`),
    ...grantedNumVals('poisonous'),
    ...(rec?.absorbValues || []).map(n => `absorb ${n}`),
    ...grantedNumVals('absorb')
  ];
};

export const activationSummoningSick = (card, staticsMap) => !!card?.summoningSickness &&
  !hasKeywordWithStatics(card, 'haste', staticsMap) && !staticsMap?.get(card.instanceId)?.activateAsThoughHaste;

// ---------------------------------------------------------------------------
// Mana costs and payment
// ---------------------------------------------------------------------------

export const MANA_COLORS = ['W', 'U', 'B', 'R', 'G', 'C'];
const ALL_FIVE = ['W', 'U', 'B', 'R', 'G'];

/**
 * Parses a Scryfall mana cost string like "{2}{G}{G}" or "{X}{U}".
 * Hybrid pips ({G/U}) become entries in `hybrid` (array of color-option arrays);
 * {2/W} is one too, whose number is that much generic mana (CR 107.4e).
 * Phyrexian pips ({G/P}) retain the color-or-two-life choice. Returns:
 *   { generic, pips: {W,U,B,R,G,C}, hybrid: [['G','U'], ...], phyrexian: ['G', ...], x }
 */
export const parseManaCost = (manaCostStr) => {
  const cost = {
    generic: 0,
    pips: { W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 },
    hybrid: [],
    // 0.8.2 S14 — Phyrexian pips, by colour: each is the colour OR 2 life.
    phyrexian: [],
    x: 0
  };
  const symbols = String(manaCostStr || '').match(/\{[^}]+\}/g) || [];
  symbols.forEach(sym => {
    const inner = sym.slice(1, -1).toUpperCase();
    if (/^\d+$/.test(inner)) {
      cost.generic += parseInt(inner, 10);
    } else if (inner === 'X') {
      cost.x += 1;
    } else if (cost.pips[inner] !== undefined) {
      cost.pips[inner] += 1;
    } else if (inner.includes('/')) {
      const parts = inner.split('/').filter(p => p !== 'P');
      const colorParts = parts.filter(p => cost.pips[p] !== undefined);
      const numericParts = parts.filter(p => /^\d+$/.test(p));
      if (colorParts.length > 1) {
        cost.hybrid.push(colorParts);
      } else if (colorParts.length === 1 && numericParts.length > 0) {
        cost.hybrid.push([numericParts[0], colorParts[0]]);
      } else if (colorParts.length === 1 && inner.includes('P')) {
        // 0.8.2 S14 — Phyrexian like {G/P}: the colour or 2 life; the solver
        // decides, mana first.
        cost.phyrexian.push(colorParts[0]);
      } else if (colorParts.length === 1) {
        cost.pips[colorParts[0]] += 1;
      }
      // Anything else (e.g. snow) is ignored rather than blocking the cast
    }
  });
  return cost;
};

/**
 * A parsed cost with every field present: a partial literal (`{ generic: 1 }`)
 * gains the empty pips, hybrid, Phyrexian and X of `parseManaCost('')`; a
 * complete cost is returned as it came.
 */
export const completeManaCost = (cost) => {
  if (cost?.pips && Array.isArray(cost.hybrid) && Array.isArray(cost.phyrexian) && cost.x !== undefined) return cost;
  const empty = parseManaCost('');
  return { ...empty, ...(cost || {}), pips: { ...empty.pips, ...(cost?.pips || {}) },
    hybrid: cost?.hybrid || [], phyrexian: cost?.phyrexian || [], x: cost?.x ?? 0 };
};

/** May some of this cost be generic mana that is not printed as such: an {X}, or the number of a {2/W}? */
export const choosesGeneric = cost => cost.x > 0 || (cost.hybrid || []).some(group => /^\d+$/.test(group[0]));

/** Total number of mana a parsed cost demands (X counted at the value given). */
export const totalManaCost = (cost, xValue = 0) =>
  cost.generic + cost.hybrid.length + (cost.phyrexian || []).length + Math.max(0, cost.x * xValue - (cost.xReduction || 0)) +
  MANA_COLORS.reduce((sum, c) => sum + cost.pips[c], 0);

/** Renders a parsed cost back to "{2}{G}{G}" style text for logs/UI. */
export const formatManaCost = (cost) => {
  let out = '';
  if (cost.x > 0) out += '{X}'.repeat(cost.x);
  if (cost.generic > 0) out += `{${cost.generic}}`;
  ['W', 'U', 'B', 'R', 'G', 'C'].forEach(c => { out += `{${c}}`.repeat(cost.pips[c]); });
  cost.hybrid.forEach(group => { out += `{${group.join('/')}}`; });
  (cost.phyrexian || []).forEach(pip => { out += `{${typeof pip === 'string' ? pip : pip.color}/P}`; });
  return out || '{0}';
};

// ---------------------------------------------------------------------------
// Mana production (v2): bundle model
//
// A "bundle" is a partial {W,U,B,R,G,C} count object describing one tap's
// output. A source offers one or more alternative bundles (options), each
// possibly gated behind a generic activation cost (Signets' {1}).
//   "Add {B}{G}"        → options: [{bundle:{B:1,G:1}, cost:0}]   (BOTH — the old
//                          model called this a choice, which was the Signet bug)
//   "Add {B} or {G}"    → options: [{bundle:{B:1}},{bundle:{G:1}}] (a choice)
//   "Add {C}{C}"        → options: [{bundle:{C:2}}]
//   "{1},{T}: Add {G}{U}" → options: [{bundle:{G:1,U:1}, cost:1}]
// ---------------------------------------------------------------------------

const emptyBundle = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

export const bundleTotal = (bundle) =>
  MANA_COLORS.reduce((n, c) => n + (bundle[c] || 0), 0);

/** Renders a bundle as "{B}{G}" text for logs/UI. */
export const formatBundle = (bundle) => {
  let out = '';
  MANA_COLORS.forEach(c => { out += `{${c}}`.repeat(bundle[c] || 0); });
  return out || '{0}';
};

const symbolsToBundle = (text) => {
  const bundle = emptyBundle();
  (text.toUpperCase().match(/\{[WUBRGC]\}/g) || []).forEach(sym => {
    bundle[sym[1]] += 1;
  });
  return bundle;
};

/**
 * What mana a permanent can produce when tapped.
 *
 * Returns null (not a tappable mana source) or:
 *   { options: [{ bundle, cost }...], usableWhileSick }
 *
 * ctx (all optional):
 *   battlefield          — controller's battlefield ("for each Elf you control")
 *   opponentBattlefield  — for "for each ... on the battlefield" counts
 *   opponentBattlefields — the same, one array per opponent (a pod has several;
 *                          four-seat series, step 1D); either or both, unioned
 *   commanderIdentity    — restricts "any color in your commander's color identity"
 *
 * Deliberately excluded from tappable sources: triggered producers (no "{T}:",
 * e.g. Lotus Cobra) and abilities with non-mana effects before the Add
 * (Deathrite Shaman's exile). Damage riders (painlands) are ignored.
 */
// 0.5.0 B3 — "Spend this mana only to …".
//
// Reported by measurement, not by a player, which is what makes it the worst
// kind of bug: Cavern of Souls was offering ALL FIVE COLOURS at cost 0 with no
// restriction at all, because nothing in this codebase had ever read the
// sentence. A grep for "spend this mana only" returned nothing. It was a
// five-colour land that paid for anything — the Ruinous Ultimatum failure
// again, and unlike a card that does nothing, nobody playing it would notice.
//
// The restriction is a serialisable descriptor rather than a closure, because
// it has to survive a save/resume round trip like everything else on a card.
const BARRED_SPELLS_RE = /this mana can['’]t be spent to cast (?:a )?non(artifact|creature|enchantment|instant|sorcery|planeswalker) spells?\b/i;
const PLAIN_SPELL_KIND_RE = /^to cast (?:an? )?(?:(?:legendary|(?:legendary )?(?:creature|artifact|enchantment|instant|sorcery|planeswalker|land|battle)(?:(?:, | and\/or | and | or |, and |, or )(?:creature|artifact|enchantment|instant|sorcery|planeswalker|land|battle))*) spells?|creature spells? of the chosen type|monocolou?red spells? of that colou?r|colou?rless spells?)(?:,? and that spell can['’]t be countered)?$/i;
const RESTRICTION_ANY_RE = /spend this mana only\b([^.]*)/i;
const RESTRICTION_RE = /spend this mana only to cast (?:an?\s+)?([^.,]+?)(?:\s+spell)?(?:\s*,|\s*\.|$)/i;

export const parseManaRestriction = (text) => {
  // 0.5.1 — catch the restriction SENTENCE before the phrasing we can read.
  // "Spend this mana only on costs that contain {X}" (Rosheen Meanderer) and
  // "only to activate …" are real printed phrasings the cast-branch below
  // cannot express; before this, they parsed as NO restriction — the exact
  // pre-B3 bug class, in the direction nobody notices. An unread restriction
  // must narrow, so they now refuse the mana instead.
  // "This mana can't be spent to cast a nonartifact spell." (a Powerstone): an
  // artifact spell or any ability may have it.
  const barred = String(text || '').match(BARRED_SPELLS_RE);
  if (barred) return { raw: `anything but non${barred[1].toLowerCase()} spells`, types: [barred[1].toLowerCase()], abilitiesAllowed: true };
  const any = String(text || '').match(RESTRICTION_ANY_RE);
  if (!any) return null;
  if(/^\s*to cast Dragon spells or activate abilities of Dragons\s*$/i.test(any[1]))
    return {raw:'Dragon spells or activated abilities of Dragons',dragonSpellsOrAbilities:true};
  if(/^\s*to cast creature spells or activate abilities of creatures\s*$/i.test(any[1]))
    return {raw:'creature spells or activated abilities of creatures',creatureSpellsOrAbilities:true};
  // Anything but one plain kind of spell is a list of uses (engine/manaSpend.js).
  if (!PLAIN_SPELL_KIND_RE.test(any[1].trim())) {
    const uses = manaSpendUses(any[1]);
    return uses ? { raw: any[1].trim(), uses } : { raw: any[1].trim() || 'unreadable restriction', unreadable: true };
  }
  const m = String(text || '').match(RESTRICTION_RE);
  if (!m) return { raw: any[1].trim() || 'unreadable restriction', unreadable: true };
  const phrase = m[1].toLowerCase().trim();
  const restriction = { raw: m[1].trim() };
  // "a creature spell of the chosen type" — the type is on the SOURCE, chosen
  // as it entered (CR 614.12), so the predicate reads the source rather than
  // baking a value in here.
  if (/of the chosen type/.test(phrase)) restriction.chosenType = true;
  // EDHREC — Throne of Eldraine: "Spend this mana only to cast monocolored
  // spells of that color" — the colour chosen as it entered, read off the
  // source at payment time like the chosen type above.
  if (/^monocolou?red spells? of that colou?r$/.test(phrase)) restriction.monocoloredOfChosenColor = true;
  if (/\blegendary\b/.test(phrase)) restriction.legendary = true;
  // EDHREC cluster 308 — "colorless spells" (Shrine of the Forsaken Gods).
  if (/^colou?rless spells?$/.test(phrase)) restriction.colorless = true;
  const TYPES = ['creature', 'artifact', 'enchantment', 'instant', 'sorcery', 'planeswalker', 'land', 'battle'];
  const types = TYPES.filter(t => new RegExp(`\\b${t}\\b`).test(phrase));
  if (types.length > 0) restriction.types = types;
  // A restriction we cannot express must NOT become "no restriction" — that is
  // exactly the bug being fixed. Mark it so the solver refuses the mana.
  if (!restriction.chosenType && !restriction.legendary && !restriction.types && !restriction.monocoloredOfChosenColor && !restriction.colorless) {
    restriction.unreadable = true;
  }
  return restriction;
};

/**
 * May this mana pay for the spell or activated ability in the payment context?
 *
 * Spell-only restrictions need a spell; Dragon activations need a live permanent.
 * With neither eligible payment context, the answer is NO. Refusing
 * restricted mana can only ever make a payment fail; allowing it can let a
 * spell be cast that could not legally be paid for, which is the direction
 * that goes unnoticed.
 */
export const manaRestrictionAllows = (restriction, spell, source, ctx={}) => {
  if (!restriction) return true;
  if (restriction.unreadable) return false;
  if (restriction.uses) return manaSpendAllows(restriction.uses, spell, source, ctx);
  if(restriction.dragonSpellsOrAbilities){
    const candidate=spell||(ctx.abilitySource&&(ctx.battlefield||[]).find(c=>c.instanceId===ctx.abilitySource.instanceId));
    if(!candidate)return false;
    return /\bDragon\b/i.test(spell?creatureSpellTypeLine(spell,ctx):effectiveTypeLine(candidate,ctx.staticsMap))||hasKeywordWithStatics(candidate,'changeling',ctx.staticsMap);
  }
  if(restriction.creatureSpellsOrAbilities){
    const candidate=spell||(ctx.abilitySource&&(ctx.battlefield||[]).find(c=>!c.phasedOut&&c.instanceId===ctx.abilitySource.instanceId));
    return !!candidate && /\bcreature\b/i.test(spell?spell.typeLine:effectiveTypeLine(candidate,ctx.staticsMap));
  }
  // EDHREC cluster 308 — "This mana can't be spent to cast nonartifact
  // spells" (Karn, Legacy Reforged) bars only spells: an activation may spend it.
  if (!spell) return !!restriction.abilitiesAllowed;

  const typeLine = creatureSpellTypeLine(spell,ctx).toLowerCase();
  if (restriction.colorless && cardColors(spell).size > 0) return false;
  if (restriction.types && !restriction.types.some(t => typeLine.includes(t))) return false;
  if (restriction.legendary && !/\blegendary\b/.test(typeLine)) return false;
  if (restriction.chosenType) {
    const chosen = String(source?.chosenType || '').toLowerCase();
    // A changeling spell is of every creature type (CR 702.73a).
    if (!chosen || (!typeLine.includes(chosen) && !creatureTypeNames(spell, ctx.staticsMap).some(t => t.toLowerCase() === chosen))) return false;
  }
  if (restriction.monocoloredOfChosenColor) {
    const chosen = String(source?.chosenColor || '').toLowerCase();
    const colors = cardColors(spell);
    if (!chosen || colors.size !== 1 || !colors.has(chosen)) return false;
  }
  return true;
};

// 0.8.2 S13 — devotion and colours-among, computed here rather than imported
// from engine/statics.js (which imports this file). Same definitions:
// CR 700.5 devotion counts every mana symbol carrying the colour once;
// colours-among reads printed colours, falling back to the cost's pips.
const devotionTo = (cards, colorLetter) => {
  const re = new RegExp(`\\{[^}]*${colorLetter}[^}]*\\}`, 'g');
  return (cards || []).filter(c=>!c.phasedOut).reduce((n, c) =>
    n + (String(c?.manaCost || '').match(re) || []).filter(s => !/\{[XYZ]\}/i.test(s)).length, 0);
};
const colorsAmongPermanents = (cards,statics) => {
  const seen = new Set();
  (cards || []).filter(c=>!c.phasedOut).forEach(card=>{
    const colors=cardColors(card,statics);
    Object.entries(COLOR_LETTERS).forEach(([letter,word])=>{if(colors.has(word))seen.add(letter);});
  });
  return seen;
};
// EDHREC cluster 137 — the X of "X mana of any one color, where X is …":
// the source's power, the greatest power or toughness among the other
// creatures you control, or a count of your permanents. Null when unreadable.
//
// What the battlefields alone cannot tell (a graveyard, the cards drawn or
// the life gained this turn) the statics scan stamps on the permanent as
// `manaFacts`; a caller without a statics map finds nothing there and gets no
// mana, never a guess.
const variableManaCount = (card, definition, ctx) => {
  const own = manaSelfNames(card), statics = ctx.staticsMap, record = statics?.get?.(card.instanceId);
  const stamped = record?.manaFacts?.[definition];
  if (Number.isFinite(stamped)) return stamped;
  const field = (ctx.battlefield || []).filter(c => !c.phasedOut);
  const power = definition.match(/^(.+)'s power$/);
  if (power) return own.includes(power[1])
    ? Math.max(0, getStats(card, statics?.get(card.instanceId)).power) : null;
  const greatest = definition.match(/^the greatest (power|toughness) among (other )?creatures you control( that entered this turn)?$/);
  if (greatest) {
    if (greatest[3] && !record?.manaFacts) return null;
    return field.filter(c => (!greatest[2] || c.instanceId !== card.instanceId) && /\bcreature\b/i.test(effectiveTypeLine(c, statics)) &&
      (!greatest[3] || c.enteredTurn === record.manaFacts.turn))
      .reduce((best, c) => Math.max(best, Number(getStats(c, statics?.get(c.instanceId))[greatest[1]]) || 0), 0);
  }
  const counters = definition.match(/^(?:the number of )?(?:([\w+/-]+) )?counters? on (.+)$/);
  if (counters && own.includes(counters[2].trim())) {
    const tally = normalizeCounters(card);
    return counters[1] ? tally[counters[1]] || 0 : Object.values(tally).reduce((n, v) => n + Math.max(0, Number(v) || 0), 0);
  }
  // Domain (CR 207.2c): "the number of basic land types among lands you control".
  if (/^(?:the number of )?basic land types? among lands you control$/.test(definition)) return ['plains', 'island', 'swamp', 'mountain', 'forest']
    .filter(type => field.some(c => new RegExp(`\\bland\\b[\\s\\S]*\\b${type}\\b`, 'i').test(effectiveTypeLine(c, statics)))).length;
  if (/^the greatest mana value among commanders you control$/.test(definition))
    return field.filter(c => c.isCommander).reduce((best, c) => Math.max(best, Number(c.cmc) || 0), 0);
  // "for each Urza's land you control": the land type itself (CR 205.3i).
  if (/^urza's lands? you control$/.test(definition)) return field.filter(c => /\bland\b[\s\S]*\burza's\b/i.test(effectiveTypeLine(c, statics))).length;
  // "each creature with power 4 or greater you control" (Leafkin Avenger).
  const strong = definition.match(/^creatures? (?:you control with power (\d+) or greater|with power (\d+) or greater you control)$/);
  if (strong) return field.filter(c => /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && getStats(c, statics?.get(c.instanceId)).power >= Number(strong[1] || strong[2])).length;
  const count = parseCountPhrase(definition);
  if (!count || (count.metric ? !['devotion', 'tribalMax', 'colorsAmong'].includes(count.metric) : count.zone !== 'battlefield' || !['you', 'all', 'opponent'].includes(count.of))) return null;
  const boards = (ctx.opponentBattlefields || [ctx.opponentBattlefield || []]).slice(0, 3);
  const seats = ['player', 'ai', 'ai2', 'ai3'].slice(0, Math.max(2, 1 + boards.length));
  return evaluateCount(count, { turnOrder: seats, playerBattlefield: field, ...Object.fromEntries(seats.slice(1).map((seat, i) => [`${seat}Battlefield`, boards[i] || []])) },
    'player', { selfId: card.instanceId, statics });
};
/** What a mana line may call the permanent it is printed on. */
const manaSelfNames = (card) => {
  const name = String(card.name || '').toLowerCase().replace(/[‘’]/g, "'");
  return [name, name.split(',')[0], 'this creature', 'this artifact', 'this land', 'this permanent', 'this enchantment', 'it', 'this'].filter(Boolean);
};

/**
 * The condition of "If …, add … instead" (CR 614.1a), asked of the board this
 * reader was handed: true, false, or null for one it cannot read. `play` facts
 * come from the statics scan, as the amounts above do.
 */
const manaConditionHolds = (condition, card, ctx) => {
  const text = String(condition || '').replace(/[‘’]/g, "'").trim(), statics = ctx.staticsMap;
  const counter = text.match(/^(.+?) has an? ([\w+/-]+) counter on it$/i);
  if (counter) return manaSelfNames(card).includes(counter[1].toLowerCase()) ? (normalizeCounters(card)[counter[2].toLowerCase()] || 0) > 0 : null;
  if (/^you played a land this turn$/i.test(text)) return !!statics?.get?.(card.instanceId)?.manaFacts?.playedLand;
  const field = (ctx.battlefield || []).filter(c => !c.phasedOut);
  // "an Urza's Mine and an Urza's Tower" are land types, whatever the lands are called.
  const types = text.match(/^you control an? (Urza's [\w-]+) and an? (Urza's [\w-]+)$/i);
  if (types) return types.slice(1).every(type => field.some(c => effectiveTypeLine(c, statics).toLowerCase().includes(type.toLowerCase())));
  const named = text.match(/^you control creatures named (.+?) and (.+)$/i);
  if (named) return named.slice(1).every(name => field.some(c => /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && String(c.name || '').toLowerCase() === name.toLowerCase()));
  return manaRestrictionRead(` if ${text}`) ? manaRestrictionHolds(` if ${text}`, card, ctx) : null;
};
// The sentence as the compiler reads it: every tap of every mana source asks.
const readRestriction = rememberText(tail => manaRestrictionReaders().parseEffectAtoms(`Activate only${tail}`));
const restrictionAtoms = (tail) => manaRestrictionReaders() ? readRestriction(tail) : [];
const manaRestrictionRead = (tail) => {
  const atoms = restrictionAtoms(tail);
  return atoms.length === 1 && atoms[0].kind === 'activationCondition' && !atoms[0].sorcery && BOARD_RESTRICTIONS.includes(atoms[0].condition?.kind);
};
/** Is the "instead" of this mana sentence one the reader above can decide? (The compiler asks before it calls the line a mana ability.) */
export const manaInsteadRead = (effect, card) => {
  const either = manaInstead(effect);
  return !!either && manaConditionHolds(either.condition, card, {}) !== null;
};
const COLOR_LETTER_OF = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
/** The colours of "any color among <those cards>", in WUBRG order, or null when unreadable. */
const manaColorsAmong = (phrase, card, ctx) => {
  const stamped = ctx.staticsMap?.get?.(card.instanceId)?.manaFacts?.[`among ${phrase}`];
  if (Array.isArray(stamped)) return stamped;
  const count = parseCountPhrase(phrase.replace(/ and (?=\w+ you control$)/, ' and/or '));
  if (!count || count.metric || count.zone !== 'battlefield' || count.of !== 'you') return null;
  const seen = new Set((ctx.battlefield || []).filter(c => !c.phasedOut && countMatching([c], count, ctx.staticsMap) > 0)
    .flatMap(c => [...cardColors(c, ctx.staticsMap)].map(color => COLOR_LETTER_OF[color])));
  return ALL_FIVE.filter(c => seen.has(c));
};

// EDHREC cluster 308 — every way to make `n` mana from `palette`, as
// bundles: all of them for two colours or for n up to four, and past that
// the splits of at most two colours (a solver option list stays small).
// Listed in palette order, the first colour's most first ({W}{W}, {W}{U}, …).
export const manaSplits = (palette, n) => {
  const out = [];
  const walk = (i, left, bundle) => {
    if (i === palette.length - 1) { out.push({ ...bundle, [palette[i]]: (bundle[palette[i]] || 0) + left }); return; }
    for (let k = left; k >= 0; k--) walk(i + 1, left - k, { ...bundle, [palette[i]]: k });
  };
  if (palette.length <= 2 || n <= 4) walk(0, n, emptyBundle());
  else palette.forEach((a, i) => palette.slice(i).forEach(b => {
    if (a === b) out.push({ ...emptyBundle(), [a]: n });
    else for (let k = 1; k < n; k++) out.push({ ...emptyBundle(), [a]: k, [b]: n - k });
  }));
  return out;
};

const countedManaType = (card,word,statics) => {
  if(card.phasedOut)return false;
  const creatureType=CREATURE_TYPES.find(t=>t.toLowerCase()===word.toLowerCase());
  return creatureType?creatureTypeNames(card,statics).includes(creatureType):
    effectiveTypeLine(card,statics).toLowerCase().split(/\W+/).includes(word.toLowerCase());
};

/**
 * Every opponent permanent the solver context names — the two-seat
 * `opponentBattlefield` and/or the per-opponent `opponentBattlefields` arrays,
 * as one list with no permanent counted twice (a caller may pass both).
 */
const opponentPermanentsOf = (ctx) => {
  const seen = new Set();
  const out = [];
  [...(ctx.opponentBattlefield || []), ...(ctx.opponentBattlefields || []).flat()].forEach(c => {
    const key = c?.instanceId || c;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(c);
  });
  return out;
};

// The board-only activation restrictions a mana ability may carry, read with
// the compiler's own vocabulary and checked by the activation gate's own
// predicate over a table built from the battlefields the caller passed.
const STATE_GATES = ['sourceEnteredThisTurn', 'opponentPoisonAtLeast', 'graveyardSubtypeAtLeast'];
const BOARD_RESTRICTIONS = ['controlsType', 'controlsAnyType', 'controlsCount', 'creaturePowerAtLeast', 'controlsLegendaryCreature',
  'controlsColorCount', 'landsSameNameAtLeast', 'opponentMoreLands'];
// The compiler and the activation gate are handed in by abilities.js through
// a leaf registry (engine/manaRestrictionReaders.js).
const manaRestrictionHolds = (tail, card, ctx) => {
  const readers = manaRestrictionReaders();
  if (!readers) return false;
  const { activationConditionHolds } = readers;
  const atoms = restrictionAtoms(tail);
  const condition = atoms.length === 1 && atoms[0].kind === 'activationCondition' && !atoms[0].sorcery ? atoms[0].condition : null;
  // EDHREC cluster 308 — a restriction that reads the game (Mirrex's entry
  // this turn, Glistening Sphere's poison) is open when the statics scan
  // stamped it so; a reader handed no statics refuses it.
  if (condition && STATE_GATES.includes(condition.kind)) {
    const gate = condition.kind === 'graveyardSubtypeAtLeast' ? `graveyardSubtypeAtLeast:${condition.subtype}` : condition.kind;
    return !!ctx.staticsMap?.get?.(card.instanceId)?.manaGates?.includes(gate);
  }
  if (!condition || !BOARD_RESTRICTIONS.includes(condition.kind)) return false;
  const others = (ctx.opponentBattlefields || []).slice(0, 3);
  const seats = ['player', 'ai', 'ai2', 'ai3'].slice(0, Math.max(2, 1 + others.length));
  const table = { turnOrder: seats, playerBattlefield: ctx.battlefield || [card],
    ...Object.fromEntries(seats.slice(1).map((seat, i) => [`${seat}Battlefield`, others[i] || []])) };
  return activationConditionHolds(condition, table, 'player', card).ok;
};

export const getManaProduction = (card, ctx = {}) => {
  if (!card||card.phasedOut) return null;
  // EDHREC cluster 550 — a mana line that reads what a draft chose
  // (Paliano, the High City's colours): nothing was drafted, so it adds nothing.
  if (String(card.rulesText || '').split('\n').some(line => draftMemoryClause(line, card))) {
    return getManaProduction({ ...card, rulesText: String(card.rulesText).split('\n').filter(line => !draftMemoryClause(line, card)).join('\n') }, ctx);
  }
  if (card.tempActivatedAbilities?.length || card.permanentActivatedAbilities?.length) {
    const loss = ctx.staticsMap?.get(card.instanceId);
    const borrowed = activeBorrowedAbilities(card, ctx.staticsMap).filter(a => a.kind === 'mana');
    const lines = [loss?.losesAbilities ? '' : card.rulesText || '', ...borrowed.map(a => a.raw)];
    if (loss?.losesAbilities && loss.manaGrant) lines.push(`{T}: Add {${loss.manaGrant}}.`);
    const virtual = {...card, tempActivatedAbilities:undefined, permanentActivatedAbilities:undefined, rulesText:lines.filter(Boolean).join('\n')};
    if (loss?.typeLineOverride) virtual.typeLine = loss.typeLineOverride;
    const staticsMap = ctx.staticsMap ? new Map(ctx.staticsMap) : undefined;
    if (loss?.losesAbilities) staticsMap.set(card.instanceId, {...loss, losesAbilities:false});
    return getManaProduction(virtual, {...ctx,staticsMap});
  }
  // 0.8.1 — "its activated abilities can't be activated this turn" (Koma's
  // first mode) covers mana abilities too (CR 605.1a).
  // `ctx.couldProduce` asks what a land COULD produce (engine/reflectedMana.js):
  // its own abilities alone, whatever they cost and whether or not they may be
  // activated now.
  if (!ctx.couldProduce && activationRestrictionError(card, ctx.staticsMap)) return null;
  // 0.7.21 ZH — a transformed permanent produces exactly what its Aura grants:
  // Imprisoned in the Moon's "{T}: Add {C}", Song of the Dryads' Forest tap —
  // and nothing it used to print. Read off the statics map every solver
  // context already carries (0.6.3); a caller without one sees the printed
  // card, which is the conservative side for a permanent that lost a tap.
  const transformed = ctx.staticsMap && typeof ctx.staticsMap.get === 'function'
    ? ctx.staticsMap.get(card.instanceId) : null;
  // 0.8.5 S19 — the controller's mana MULTIPLIER (Nyxbloom Ancient, Mana
  // Reflection: "If you tap a permanent for mana, it produces three times as
  // much of that mana instead") and the land ECHO (Mirari's Wake, Caged Sun:
  // "Whenever you tap a land for mana, add one mana of any type that land
  // produced"), both stamped on this permanent by the statics scan for its
  // controller and applied HERE, where every option is minted — so the
  // solver on either side, the autotapper, the AI's validator and the manual
  // float path all see the same yield without a second implementation.
  // Reported live: Nyxbloom Ancient resolved and did nothing.
  //
  // The multiplier scales what the TAP produces (a sacrifice-for-mana Treasure
  // is tapped too — CR 106.12); a triggered addition — the Wild Growth bonus,
  // an echo — is the trigger's mana, added AFTER scaling and never scaled
  // (the Mana Reflection rulings). "Any type that land produced" is a type in
  // the tap's own bundle, one variant per type when the tap makes several.
  const factor = Math.max(1, Number(transformed?.manaMultiplier) || 1);
  const echoAny = Math.max(0, Number(transformed?.manaEcho) || 0);
  const echoColors = transformed?.manaEchoColors || null;
  // 0.8.2 S13 — Wild Growth, Utopia Sprawl, Overgrowth: an Aura's "whenever
  // enchanted land is tapped for mana, its controller adds an additional
  // {G}" is a bonus stamped on the host by the statics scan and added to
  // every option this permanent produces.
  const bonus = transformed?.manaBonus || null;
  const bonusAny = Math.max(0, Number(transformed?.manaBonusAny) || 0);
  /** The bundle(s) one tap for `bundle` really yields: scaled, then the triggered additions. */
  const yieldsOf = (bundle, tapping = true) => {
    if (!tapping || ctx.couldProduce) return [bundle];
    const scaled = factor > 1
      ? MANA_COLORS.reduce((b, c) => ({ ...b, [c]: (bundle[c] || 0) * factor }), { ...bundle })
      : bundle;
    const withBonus = (bonus || echoColors)
      ? MANA_COLORS.reduce((b, c) => ({
        ...b,
        [c]: (scaled[c] || 0) + (bonus?.[c] || 0) + ((bundle[c] || 0) > 0 ? (echoColors?.[c] || 0) : 0)
      }), { ...scaled })
      : scaled;
    const produced = MANA_COLORS.filter(c => (bundle[c] || 0) > 0);
    const echoed = echoAny > 0 && produced.length > 0
      ? produced.map(c => ({ ...withBonus, [c]: (withBonus[c] || 0) + echoAny }))
      : [withBonus];
    // EDHREC cluster 164 — "an additional one mana of any color" (Fertile
    // Ground, Regal Behemoth): one variant per colour, the bonus taken in it.
    return bonusAny > 0 ? echoed.flatMap(b => ['W', 'U', 'B', 'R', 'G'].map(c => ({ ...b, [c]: (b[c] || 0) + bonusAny }))) : echoed;
  };
  if (transformed?.losesAbilities) {
    // EDHREC cluster 143 — a quoted mana grant newer than the loss survives
    // it (the statics scan stamps only those): read as the permanent's lines,
    // beside what a transform Aura grants. So do the mana abilities of basic
    // land types a later effect added (Prismatic Omen after Blood Moon).
    if (transformed.manaGrants?.length || transformed.landTypesAddedLater) {
      const ofItsTypes = transformed.landTypesAddedLater && [['W', 'Plains'], ['U', 'Island'], ['B', 'Swamp'], ['R', 'Mountain'], ['G', 'Forest']]
        .some(([color, type]) => color === transformed.manaGrant && new RegExp(`\\b${type}\\b`).test(transformed.typeLineOverride || ''));
      const lines = [transformed.manaGrant && !ofItsTypes ? `{T}: Add {${transformed.manaGrant}}.` : '', ...(transformed.manaGrants || [])].filter(Boolean);
      const staticsMap = new Map(ctx.staticsMap);
      staticsMap.set(card.instanceId, { ...transformed, losesAbilities: false, manaGrant: null, manaGrants: [], manaGrantAny: false });
      return getManaProduction({ ...card, rulesText: lines.join('\n'), keywords: [] }, { ...ctx, staticsMap });
    }
    if (!transformed.manaGrant) return null;
    return {
      options: yieldsOf({ ...emptyBundle(), [transformed.manaGrant]: 1 }).map(bundle => ({ bundle, cost: 0 })),
      usableWhileSick: true
    };
  }
  // Deck D — types a static ADDS to this land (Urborg's Swamp) count for the
  // basic-type taps below; a caller without a map sees the printed line.
  const typeLine = effectiveTypeLine(card,ctx.staticsMap).toLowerCase();
  // 0.7.21 ZL — Chromatic Lantern: "Lands you control have '{T}: Add one mana
  // of any color.'" Stamped on each land by the statics scan; read here so the
  // solver on both sides sees the option, and the land's printed taps stay.
  const grantsAnyColor = !!transformed?.manaGrantAny && typeLine.includes('land');
  const usableWhileSick = !typeLine.includes('creature') || !!transformed?.activateAsThoughHaste;
  const options = [];

  let lineIsSelfSac = false;   // set per oracle line, read by pushOption
  let lineUsesTap = true;
  // 0.8.1 — "{T}: Add {G} or {U}. This artifact deals 1 damage to you."
  // (the Talismans, the pain lands): the damage is a rider on THAT line's
  // options, stamped here so the tap plan can carry it and the appliers
  // deal it. Reported live: a Talisman tapped for {G} and nobody paid.
  let linePain = 0;
  // EDHREC cluster 547 — "{T}: Add {U}. Remove a time counter from this land."
  // (Temple of Cyclical Time): the removal is a rider on THAT line's options
  // too (`shed`, the counter's kind), carried by the tap plan and the float
  // so every payment path removes the counter with the mana.
  let lineShed = null;
  // What else the ability does ("You gain 2 life."): the line itself rides its
  // options as `after`, and the payment that uses one does the rest of it.
  let lineAfter = null;
  // EDHREC cluster 274 — "If that mana is spent on …" / "When that mana is
  // spent to cast …" (engine/spentMana.js): the rider rides every option of
  // that line, and the solver tracks whether it reached the spell.
  // EDHREC cluster 541 — and a permanent whose own trigger asks about "mana
  // produced by" it (Tecutlan) marks all of its mana, whatever line adds it.
  const cardRider = producedManaRider(card);
  let lineRider = cardRider;
  // The hybrid symbols a line's activation cost asks for (a filter land), one
  // pair of colours each; `cost` counts them too.
  let lineCostColors = [];
  // Becoming tapped is an independent stack trigger (City of Brass). Only
  // damage printed in the mana ability itself is paid with its production.
  const pushOption = (bundle, cost = 0, restriction = null) => {
    const pain = linePain, rider = lineRider, shed = lineShed, after = lineAfter, costColors = lineCostColors;
    yieldsOf(bundle, lineUsesTap).forEach(yielded => {
      if (bundleTotal(yielded) <= 0 && !ctx.includeZeroMana) return;
      options.push({ bundle: yielded, cost, ...(costColors.length ? { costColors } : {}), ...(restriction ? { restriction } : {}), ...(lineIsSelfSac ? { sacrifice: true } : {}),
        ...(!lineUsesTap ? { noTap: true } : {}), ...(pain > 0 ? { pain } : {}), ...(shed ? { shed } : {}), ...(after ? { after } : {}),
        ...(rider ? { spentRider: rider, riderSource: card.name } : {}) });
    });
  };

  // Basic land types (incl. dual-typed shocks: "Land — Swamp Forest" = choice)
  const SUBTYPES = [['forest', 'G'], ['island', 'U'], ['swamp', 'B'], ['mountain', 'R'], ['plains', 'W']];
  SUBTYPES.forEach(([subtype, color]) => {
    if (typeLine.includes(subtype)) pushOption({ ...emptyBundle(), [color]: 1 });
  });
  if (grantsAnyColor) ALL_FIVE.forEach(color => pushOption({ ...emptyBundle(), [color]: 1 }));

  // Oracle-text mana abilities: one per line, "cost part : Add ..."
  // EDHREC — plus the lines a static on this side GRANTS this permanent
  // ("Creatures you control have '{T}: Add one mana of any color.'"), stamped
  // by the statics scan as `manaGrants` and read here as the permanent's own.
  // EDHREC cluster 119 — a Station permanent taps only for the bands it has reached.
  const lines = [...liveStationText(card).split('\n'), ...(transformed?.manaGrants || [])];
  for (const rawLine of lines) {
    lineIsSelfSac = false; lineUsesTap = true; linePain = 0; lineShed = null; lineAfter = null; lineRider = cardRider; lineCostColors = [];
    let line = rawLine.replace(/^\(|\)$/g, '').trim(); // basic-land reminder text
    // An ability that adds mana from the stack pays for nothing by itself.
    if (STACK_REMINDER.test(rawLine)) continue;
    // EDHREC cluster 231 — an exhaust mana ability (Loot, the Pathfinder) is
    // activated once per object, which a tap plan cannot spend: never offered.
    if (/^Exhaust\s+[—–]/i.test(line)) continue;
    // EDHREC cluster 232 — "Max speed — {T}: Add {C}{C}" (Muraganda Raceway)
    // only while its controller's speed is 4: the statics scan's stamp.
    if (isMaxSpeedLine(line)) {
      if (!transformed?.maxSpeed) continue;
      line = line.replace(MAX_SPEED_PREFIX, '');
    }
    if (ctx.couldProduce) line = freeManaLine(line);
    const parts = line.split(':');
    if (parts.length < 2) continue;
    const activation = parts[0];
    let effect = parts.slice(1).join(':').trim();

    // 0.7.0 P2(b) — a QUOTED ability belongs to something else.
    //
    // Imprisoned in the Moon reads: Enchanted permanent is a colorless land
    // with "{T}: Add {C}" and loses all other card types and creature types.
    // Split on the colon, that hands this scan an activation half ending
    // `... a colorless land with "{T}` and an effect half beginning `Add {C}"`,
    // both of which pass every test below — so the AURA tapped for a free {C}
    // and `solveManaPayment` put it in the tap plan. The mana it granted was
    // real, spendable, and belonged to a permanent that produces none.
    //
    // The quote is the discriminator `overclaimsKeyword` already uses in
    // statics.js, and for the same reason: a sentence that hands an ability to
    // another object is not a sentence about this one. Refusing it makes the
    // Aura produce nothing, which is the narrowing direction — the Aura's real
    // job, turning the enchanted permanent INTO a mana land, needs CR 613
    // layers and is honestly out of reach.
    if (/["“”]/.test(activation)) continue;

    // Activation restrictions apply to automatic payment and manual floating
    // too. Read the complete known condition; an unknown qualifier refuses
    // this line instead of silently producing its printed mana.
    const only=effect.match(/\bactivate only\b([\s\S]*)$/i);
    if(only){
      const power=only[1].match(/^ if you control a creature with power (\d+) or greater\.?$/i);
      const landTypes=only[1].match(/^ if you control an? (Plains|Island|Swamp|Mountain|Forest)(?: or an? (Plains|Island|Swamp|Mountain|Forest))?\.?$/i);
      const hasPower=power && (ctx.battlefield||[]).some(c=>!c.phasedOut &&
        /\bcreature\b/i.test(effectiveTypeLine(c,ctx.staticsMap)) &&
        getStats(c,ctx.staticsMap?.get(c.instanceId)).power>=Number(power[1]));
      const hasType=landTypes && (ctx.battlefield||[]).some(c=>!c.phasedOut && landTypes.slice(1).filter(Boolean)
        .some(type=>new RegExp(`\\b${type}\\b`,'i').test(effectiveTypeLine(c,ctx.staticsMap))));
      // EDHREC cluster 162 — "if you control a Dragon" (Mox Jasper): a
      // creature of that type, a changeling included.
      const creatureType=!landTypes&&only[1].match(/^ if you control an? ([A-Z][a-z-]+)\.?$/);
      const hasCreatureType=creatureType && (ctx.battlefield||[]).some(c=>!c.phasedOut &&
        /\bcreature\b/i.test(effectiveTypeLine(c,ctx.staticsMap)) && creatureTypeNames(c,ctx.staticsMap).includes(creatureType[1]));
      // EDHREC cluster 162 — every other restriction the compiler reads, asked
      // of the board this reader was handed (Mox Opal's metalcraft, Spire of
      // Industry's artifact, Mox Jasper's Dragon): a restriction that needs more
      // than the board refuses, as before.
      if(!hasPower&&!hasType&&!hasCreatureType&&(power||landTypes||creatureType||!manaRestrictionHolds(only[1],card,ctx)))continue;
    }

    // CR 605.1a — an ability with a target is no mana ability: it uses the
    // stack (Witch Engine), and a payment never taps for it.
    const riderText = manaRiderText(effect);
    if (/\btarget\b/i.test(riderText)) continue;
    lineAfter = riderText ? line : null;
    // "Put a charge counter on this artifact. Add X mana …, where X is the
    // number of charge counters on this artifact." counts the new one.
    const first = counterBeforeMana(effect);
    const self = first ? { ...card, counters: { ...normalizeCounters(card), [first.counter]: (normalizeCounters(card)[first.counter] || 0) + 1 } } : card;
    if (first) effect = first.effect;
    // "Add {C}. If you control …, add {C}{C} instead.": one of the two.
    const either = manaInstead(effect);
    const holds = either ? manaConditionHolds(either.condition, card, ctx) : null;
    if (holds !== null && !/\bof that type\b/i.test(either.instead)) effect = holds ? either.instead : either.base;

    // Must be a {T}-activated ability whose effect BEGINS with "Add ..." —
    // anything else (triggered producers, effect-before-add like Deathrite)
    // is not an auto-tappable source.
    lineUsesTap = /\{T\}/i.test(activation);
    // Gold sacrifices itself without tapping. Only this supported token
    // cost may enter the automatic solver without a tap symbol.
    if (!lineUsesTap && !(ctx.allowTokenSelfSac && card.isToken && /^sacrifice this (?:token|artifact)$/i.test(activation.trim()))) continue;
    // 0.8.2 S13 — three effects that do not BEGIN with "Add", each a real
    // mana ability whose amount is read off the board:
    //   "Choose a color. Add an amount of mana of that color equal to your
    //    devotion to that color."                                (Nykthos)
    //   "... equal to the number of creatures you control of the chosen type."
    //                                                            (Three Tree City)
    //   "For each color among permanents you control, add one mana of that
    //    color."                                                 (Faeburrow Elder)
    {
      const activationRest = activation.replace(/\{T\}/gi, '');
      const genericCost = (activationRest.match(/\{(\d+)\}/g) || []).reduce((n, sym) => n + parseInt(sym.slice(1, -1), 10), 0);
      const wordedCost = /sacrifice|pay|discard|exile|forage|exert|remove|\bmill\b|\btap\b|\breturn\b|\bunattach\b|\bcollect evidence\b|\{[WUBRGCXYZQ]\}/i.test(activationRest);
      const field = (ctx.battlefield || []).filter(c=>!c.phasedOut);
      if (!wordedCost && /^choose a colou?r\. add an amount of mana of that colou?r equal to your devotion to that colou?r/i.test(effect)) {
        ALL_FIVE.forEach(color => {
          const n = devotionTo(field, color);
          if (n > 0 || ctx.includeZeroMana) pushOption({ ...emptyBundle(), [color]: n }, genericCost);
        });
        continue;
      }
      if (!wordedCost && /^choose a colou?r\. add an amount of mana of that colou?r equal to the number of creatures you control of the chosen type/i.test(effect)) {
        const chosen = String(card.chosenType || '').toLowerCase();
        const n = chosen ? field.filter(c => /\bcreature\b/i.test(effectiveTypeLine(c,ctx.staticsMap)) && creatureTypeNames(c,ctx.staticsMap).some(type=>type.toLowerCase()===chosen)).length : 0;
        if (n > 0 || ctx.includeZeroMana) ALL_FIVE.forEach(color => pushOption({ ...emptyBundle(), [color]: n }, genericCost));
        continue;
      }
      // EDHREC cluster 308 — "Choose a color. Add one mana of that color for
      // each charge counter on this artifact." (Astral Cornucopia).
      const chosenPerCounter = !wordedCost && effect.match(/^choose a colou?r\. add one mana of that colou?r for each ([\w+/-]+) counter on this (?:artifact|permanent|land|creature)\b/i);
      if (chosenPerCounter) {
        const n = normalizeCounters(card)[chosenPerCounter[1].toLowerCase()] || 0;
        if (n > 0 || ctx.includeZeroMana) ALL_FIVE.forEach(color => pushOption({ ...emptyBundle(), [color]: n }, genericCost));
        continue;
      }
      if (!wordedCost && /^for each colou?r among permanents you control, add one mana of that colou?r/i.test(effect)) {
        const seen = colorsAmongPermanents(field,ctx.staticsMap);
        if (seen.size > 0) pushOption(ALL_FIVE.reduce((b, c) => ({ ...b, [c]: seen.has(c) ? 1 : 0 }), emptyBundle()), genericCost);
        continue;
      }
      // EDHREC — Reflecting Pool, Incubation Druid's first sentence, Exotic
      // Orchard, Fellwar Stone: "Add one mana of any type that a land you
      // control could produce" — one option per type the lands it names could
      // make (engine/reflectedMana.js), and nothing when they make none.
      const reflected = !wordedCost && reflectedManaOf(effect);
      if (reflected) {
        // Incubation Druid's rider: "If this creature has a +1/+1 counter on
        // it, add three mana of that type instead." — read off the card's
        // own counters, one option per type either way.
        const tripled = /if this creature has a \+1\/\+1 counter on it, add three mana of that type instead/i.test(effect) &&
          (normalizeCounters(card)['+1/+1'] || 0) > 0;
        reflectedTypes(reflected, card, ctx, getManaProduction).forEach(t => pushOption({ ...emptyBundle(), [t]: tripled ? 3 : 1 }, genericCost));
        continue;
      }
      // Any other "could produce" is unread: never the five colours the
      // any-colour arm below would make of it.
      if (saysCouldProduce(effect)) continue;
    }
    if (!/^add\b/i.test(effect)) continue;
    linePain = Number((effect.match(/\bthis (?:artifact|land|creature|permanent) deals (\d+) damage to you\b/i) || [])[1] || 0);
    lineShed = ((effect.match(/^add [^.\n]*\.\s*remove an? ([\w+/-]+) counter from this (?:artifact|land|creature|permanent)\.?$/i) || [])[1] || '').toLowerCase() || null;
    lineRider = splitSpentRider(effect)?.rider || restrictedUncounterableRider(effect) || cardRider;

    // Activation cost: generic numerals are supported ({1},{T}: Signets);
    // colored pips or worded costs (Sacrifice/Pay/Discard/Exile) disqualify.
    const activationWithoutTap = activation.replace(/\{T\}/gi, '');
    // 0.7.3 S5 — the ONE worded cost the solver may pay on its own: a TOKEN
    // sacrificing ITSELF (Treasure, Gold). Opt-in via ctx.allowTokenSelfSac
    // (the solver's second pass sets it), never for a real card — the
    // exclusion below exists so the solver cannot sacrifice a Lotus Petal or
    // an Ashnod's Altar creature on its own initiative, and that rule is not
    // relaxed here: isToken + self-sac only, and every option minted from
    // such a line is stamped `sacrifice: true` so the appliers can consume it.
    const selfSacToken = Boolean(ctx.allowTokenSelfSac) && !(ctx.reservedSacrificeIds || []).includes(card.instanceId) && Boolean(card.isToken) &&
      /sacrifice this (?:token|artifact)/i.test(activationWithoutTap) &&
      !/pay|discard|exile|remove|\bmill\b|\btap\b|\breturn\b|\bunattach\b|\{[XYZQ]\}/i.test(activationWithoutTap) &&
      !/sacrifice (?!this (?:token|artifact))/i.test(activationWithoutTap);
    // EDHREC cluster 238 — and "Collect evidence N" (Cryptex): a choice the
    // solver cannot make, so the line is no automatic source.
    if (/sacrifice|pay|discard|exile|forage|exert|remove|\bmill\b|\btap\b|\breturn\b|\bunattach\b|\bcollect evidence\b|\{[XYZQ]\}/i.test(activationWithoutTap) && !selfSacToken) continue;
    lineIsSelfSac = selfSacToken;
    if (/\{[WUBRGC]\}/i.test(activationWithoutTap)) continue;
    let cost = 0;
    (activationWithoutTap.match(/\{(\d+)\}/g) || []).forEach(sym => {
      cost += parseInt(sym.slice(1, -1), 10);
    });
    // "{U/R}, {T}: Add {U}{U}, {U}{R}, or {R}{R}." (Cascade Bluffs): the one
    // mana must be of either colour, which the payment checks.
    lineCostColors = (activationWithoutTap.match(/\{[WUBRG]\/[WUBRG]\}/gi) || []).map(sym => [sym[1].toUpperCase(), sym[3].toUpperCase()]);
    cost += lineCostColors.length;

    const clause = (effect.match(/^add ([^.\n]*)/i) || [])[1] || '';
    const clauseLower = clause.toLowerCase();
    // 0.5.0 B3 — the restriction is on the WHOLE effect ("Add one mana of any
    // color. Spend this mana only to cast a creature spell of the chosen
    // type"), not on the Add clause, so it is read from `effect` and stamped
    // on every option this line produces.
    const restriction = parseManaRestriction(effect);

    // Gemstone Caverns replaces its colorless production only while this
    // object has a luck counter. A normal land play or blink starts without it.
    const luck = /if (.+?) has a luck counter on it, instead add one mana of any colou?r\./i.exec(effect);
    if (luck && [String(card.name || '').toLowerCase(), 'this land'].includes(luck[1].toLowerCase()) &&
        (normalizeCounters(card).luck || 0) > 0) {
      ALL_FIVE.forEach(color => pushOption({ ...emptyBundle(), [color]: 1 }, cost, restriction));
      continue;
    }

    // EDHREC — "Add one mana of the chosen color" (Heraldic Banner), "Add
    // four mana of the chosen color" (Throne of Eldraine): the colour chosen
    // as the permanent entered (CR 614.12). With no choice stamped it adds
    // NOTHING — an unstamped Banner tapping for any colour is the over-claim
    // direction, and the one nobody notices.
    if (/\bof the chosen colou?r\b/.test(clauseLower)) {
      // "Add {U} or one mana of the chosen color" (Thriving Isle, Sea Gate):
      // the printed colour is there whatever was chosen.
      const printed = clauseLower.match(/^\{([wubrg])\} or one mana of the chosen colou?r$/)?.[1].toUpperCase();
      if (printed) pushOption({ ...emptyBundle(), [printed]: 1 }, cost, restriction);
      const letter = ({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' })[String(card.chosenColor || '').toLowerCase()];
      if (!letter || letter === printed) continue;
      const amount = ({ one: 1, two: 2, three: 3, four: 4, five: 5 })[(clauseLower.match(/^(one|two|three|four|five) mana of/) || [])[1]] || 1;
      pushOption({ ...emptyBundle(), [letter]: amount }, cost, restriction);
      continue;
    }
    // EDHREC — "Add one mana of any of the exiled card's colors" (Chrome Mox):
    // the colours of the card imprinted on this permanent, stamped as it was
    // exiled (engine/imprintHand.js). Nothing imprinted, or a colourless
    // imprint, adds NOTHING — the over-claim direction nobody notices.
    // EDHREC cluster 405 — Ugin's Labyrinth: {C}{C} while a card is exiled
    // with it (the imprint stamped on it, engine/imprintHand.js), else {C}.
    // EDHREC cluster 555 — "Add {C}. If you have the initiative, add {C}{C}
    // instead." (Sarevok's Tome), "Add {G}{G}. If you've completed a dungeon,
    // add six {G} instead." (Undermountain Adventurer): the statics scan
    // stamps the controller's initiative and completed dungeons on it.
    const dungeonInstead = String(effect).trim().match(/^add ((?:\{[WUBRGC]\})+)\. if you( have the initiative|['’]ve completed a dungeon), add (?:((?:\{[WUBRGC]\})+)|(two|three|four|five|six|seven|eight) \{([WUBRGC])\}) instead\.?$/i);
    if (dungeonInstead) {
      const symbols = text => (text.match(/\{[WUBRGC]\}/gi) || []).reduce((b, sym) => ({ ...b, [sym[1].toUpperCase()]: (b[sym[1].toUpperCase()] || 0) + 1 }), emptyBundle());
      const holds = /initiative/i.test(dungeonInstead[2]) ? !!transformed?.hasInitiative : !!transformed?.completedDungeon;
      const counted = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 }[String(dungeonInstead[4] || '').toLowerCase()];
      pushOption(!holds ? symbols(dungeonInstead[1]) : dungeonInstead[3] ? symbols(dungeonInstead[3]) : { ...emptyBundle(), [dungeonInstead[5].toUpperCase()]: counted }, cost, restriction);
      continue;
    }
    if (/^add \{c\}\. if a card is exiled with this land, add \{c\}\{c\} instead\.?$/i.test(String(effect).trim())) {
      pushOption({ ...emptyBundle(), C: card.imprintedName ? 2 : 1 }, cost, restriction);
      continue;
    }
    if (/any of the exiled card'?s colou?rs/.test(clauseLower)) {
      const imprinted = (Array.isArray(card.imprintedColors) ? card.imprintedColors : []).filter(c => ALL_FIVE.includes(c));
      imprinted.forEach(color => pushOption({ ...emptyBundle(), [color]: 1 }, cost, restriction));
      continue;
    }
    // EDHREC cluster 119 — "Add X mana of any one color, where X is the
    // number of charge counters on The Eternity Elevator": X of one colour,
    // read off this permanent's own counters (none named elsewhere is read).
    const xOwnCounters = clauseLower.match(/^x mana of any one colou?r, where x is the number of ([\w+/-]+) counters on (.+)$/);
    if (xOwnCounters) {
      const own = ['this artifact', 'this permanent', 'this land', 'it', String(card.name || '').toLowerCase(), String(card.name || '').split(',')[0].toLowerCase()];
      if (!own.includes(xOwnCounters[2].trim())) continue;
      const n = normalizeCounters(self)[xOwnCounters[1]] || 0;
      if (n > 0 || ctx.includeZeroMana) ALL_FIVE.forEach(color => pushOption({ ...emptyBundle(), [color]: n }, cost, restriction));
      continue;
    }
    // EDHREC cluster 137 — "Add X mana of any one color, where X is <a size>"
    // (Sanctum Weaver's enchantments, Kami of Whispered Hopes's power,
    // Baldur's Gate's other Gates, Arbor Adherent's greatest toughness). An X
    // this cannot read (The Core's graveyard) adds NOTHING — never the one
    // mana the any-colour arm below would make of it.
    // EDHREC cluster 308 — "Add X mana in any combination of {U} and/or {R},
    // where X is Vivi Ornitier's power" and "… of colors, where X is the
    // number of creatures you control with defender" (Axebane Guardian): one
    // option per split (manaSplits keeps a five-colour X past four to splits
    // of at most two colours).
    // EDHREC cluster 309 — and a fixed count of two colours (Orcish
    // Lumberjack's "three mana in any combination of {R} and/or {G}").
    const xCombination = clauseLower.match(/^x mana in any combination of (colou?rs|\{[wubrg]\} and\/or \{[wubrg]\}), where x is (.+)$/);
    if (xCombination) {
      const n = variableManaCount(self, xCombination[2], ctx);
      const palette = /^colou?rs$/.test(xCombination[1]) ? [...ALL_FIVE] : xCombination[1].match(/[wubrg]/g).map(c => c.toUpperCase());
      if (n !== null && (n > 0 || ctx.includeZeroMana)) manaSplits(palette, n).forEach(bundle => pushOption(bundle, cost, restriction));
      continue;
    }
    // "two mana in any combination of {U}, {B}, and/or {R}" (Relic of Sauron),
    // "… of colors" (Gwenna), "two mana of different colors" (Firemind Vessel)
    // and "one mana of any color among legendary creatures and planeswalkers
    // you control" (Mox Amber).
    const spread = manaPalette(clauseLower);
    if (spread) {
      const palette = spread.among ? manaColorsAmong(spread.among, card, ctx) : spread.palette;
      if (palette?.length) manaSplits(palette, spread.n).filter(bundle => !spread.different || ALL_FIVE.every(c => (bundle[c] || 0) <= 1))
        .forEach(bundle => pushOption(bundle, cost, restriction));
      continue;
    }
    const xWhere = clauseLower.match(/^x mana of any one colou?r, where x is (.+)$/);
    if (xWhere) {
      const n = variableManaCount(self, xWhere[1], ctx);
      if (n !== null && (n > 0 || ctx.includeZeroMana)) ALL_FIVE.forEach(color => pushOption({ ...emptyBundle(), [color]: n }, cost, restriction));
      continue;
    }
    // EDHREC cluster 335 — "one mana of any of this creature's colors"
    // (Katilda, Dawnhart Prime's grant to its Humans): the permanent's own
    // colours now, and nothing from a colourless one.
    if (/^one mana of any of this (?:creature|permanent|artifact)['’]s colou?rs\.?$/.test(clauseLower)) {
      const letters = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
      [...cardColors(card, ctx.staticsMap)].map(c => letters[c]).filter(Boolean)
        .forEach(color => pushOption({ ...emptyBundle(), [color]: 1 }, cost, restriction));
      continue;
    }
    // An X with no "where X is" is sized by the activation (Haruspex's
    // counters); this reader has no number for it and names none.
    if (/^x mana\b/.test(clauseLower)) continue;
    // "any color", optionally restricted to the commander's color identity
    if (clauseLower.includes('any color') || clauseLower.includes('any one color')) {
      const colors = clauseLower.includes("commander's color identity") && Array.isArray(ctx.commanderIdentity)
        ? ctx.commanderIdentity.filter(c => ALL_FIVE.includes(c))
        : [...ALL_FIVE];
      // EDHREC — "Add two mana of any one color" (a Treasure under Goldspan
      // Dragon): the amount is the written number, one colour per option.
      const written = (clauseLower.match(/^(one|two|three|four|five|\d+) mana of any/) || [])[1];
      const amount = ({ one: 1, two: 2, three: 3, four: 4, five: 5 })[written] || Number(written) || 1;
      colors.forEach(color => pushOption({ ...emptyBundle(), [color]: amount }, cost, restriction));
      continue;
    }

    // Dynamic amounts: "for each <word> ..." / "equal to ~'s power"
    // 0.7.21 ZL — "{T}: Add {C} for each charge counter on this artifact"
    // (Everflowing Chalice). Counted off the permanent's own counters, ahead
    // of the permanent-counting form below, which would have counted
    // permanents whose name contains "charge" — zero, silently.
    const counterMatch = clauseLower.match(/^\{([wubrgc])\}\s+for each ([\w+/-]+) counter on (?:this|it)\b/) ||
      clauseLower.match(/^an amount of \{([wubrgc])\} equal to the number of ([\w+/-]+) counters on (?:this|it)\b/);
    if (counterMatch) {
      const n = normalizeCounters(card)[counterMatch[2]] || 0;
      pushOption({ ...emptyBundle(), [counterMatch[1].toUpperCase()]: n }, cost, restriction);
      continue;
    }
    const forEachMatch = clauseLower.match(/^\{([wubrgc])\}\s+for each (\w+) (you control|on the battlefield)$/);
    const equalPowerMatch = clauseLower.match(/^an amount of \{([wubrgc])\} equal to (.+)'s power$/);
    if (forEachMatch && (['permanent','artifact','creature','enchantment','planeswalker','land','battle','plains','island','swamp','mountain','forest'].includes(forEachMatch[2]) ||
        CREATURE_TYPES.some(t=>t.toLowerCase()===forEachMatch[2]))) {
      const color = forEachMatch[1].toUpperCase();
      const word = forEachMatch[2];
      const own = ctx.battlefield || [];
      const both = clauseLower.includes('on the battlefield')
        ? [...own, ...opponentPermanentsOf(ctx)]
        : own;
      const count = both.filter(c => word==='permanent'?!c.phasedOut:countedManaType(c,word,ctx.staticsMap)).length;
      pushOption({ ...emptyBundle(), [color]: count }, cost, restriction);
      continue;
    }
    // EDHREC cluster 137 — a count with an adjective ("{B} for each basic
    // Swamp you control", Cabal Stronghold), through the shared vocabulary.
    const forEachCount = !forEachMatch && clauseLower.match(/^\{([wubrgc])\}\s+for each (.+ you control)$/);
    if (forEachCount) {
      const count = parseCountPhrase(forEachCount[2]);
      if (count && !count.metric && count.zone === 'battlefield' && count.of === 'you' && !count.excludeSelf) {
        pushOption({ ...emptyBundle(), [forEachCount[1].toUpperCase()]: countMatching(ctx.battlefield || [], count, ctx.staticsMap) }, cost, restriction);
        continue;
      }
    }
    if (equalPowerMatch && manaSelfNames(card).includes(equalPowerMatch[2])) {
      const color = equalPowerMatch[1].toUpperCase();
      pushOption({ ...emptyBundle(), [color]: Math.max(0,getStats(card,ctx.staticsMap?.get(card.instanceId)).power) }, cost, restriction);
      continue;
    }

    // Every other amount the shared vocabulary reads: "for each Locus on the
    // battlefield", "for each black creature card in your graveyard", "equal
    // to your devotion to green".
    const sized = clauseLower.replace(/[‘’]/g, "'").match(/^(?:an amount of )?\{([wubrgc])\} (?:for each|equal to) (.+)$/);
    const amount = sized ? variableManaCount(self, sized[2], ctx) : null;
    if (amount !== null) { pushOption({ ...emptyBundle(), [sized[1].toUpperCase()]: amount }, cost, restriction); continue; }

    // Unknown variable qualifiers must not fall through to a single printed pip.
    if(/\bfor each\b|\bequal to\b/i.test(clauseLower))continue;

    const manaNumbers={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19,twenty:20};
    const numberedSymbol=clause.match(new RegExp(`^(${Object.keys(manaNumbers).join('|')}|\\d+) (\\{[WUBRGC]\\})$`,'i'));
    if(numberedSymbol){
      const number=/^\d+$/.test(numberedSymbol[1])?Number(numberedSymbol[1]):manaNumbers[numberedSymbol[1].toLowerCase()];
      pushOption({...emptyBundle(),[numberedSymbol[2][1].toUpperCase()]:number},cost,restriction);continue;
    }

    // Symbol clauses: a COMMA or "or" separates alternative bundles; within a
    // segment, adjacent symbols are produced together ("Add {B}{G}" = both).
    //
    // Splitting on "or" alone made a triome's "Add {R}, {W}, or {B}" parse as
    // the bundle {W}{R} plus the alternative {B} — i.e. tapping one land for
    // two mana. Three-colour lands are everywhere in modern decks, so this was
    // free mana for both sides in every game.
    clause.split(/\s*,\s*|\bor\b/i)
      .filter(segment => /^(?:\s*\{[WUBRGC]\}\s*)+$/i.test(segment))
      .forEach(segment => pushOption(symbolsToBundle(segment), cost, restriction));
  }

  if (options.length === 0) return null;

  // De-duplicate identical options (dual-typed land + matching oracle line)
  const seen = new Set();
  const unique = options.filter(option => {
    // EDHREC — a self-sacrifice option is not the same option as a plain tap
    // for the same mana: a Treasure under Jaheira taps for {G} AND may still be
    // sacrificed for {G}, and the key without the flag kept only the first.
    const key = `${formatBundle(option.bundle)}|${option.cost}|${option.restriction ? option.restriction.raw : ''}|${option.sacrifice ? 'sac' : ''}|${option.noTap ? 'noTap' : ''}|${option.after || ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  return { options: unique, usableWhileSick };
};

/**
 * Whether a battlefield card can be tapped for mana right now
 * (untapped, is a producer, and not a summoning-sick creature without haste).
 *
 * ctx.allowTapped: a tapped source still counts if it pre-floated mana into
 * the pool this turn (card.floatingFrom has positive entries) — that mana is
 * pending "tap to add" output the solver may convert to a concrete color.
 *
 * ctx.staticsMap (0.6.3): computeStatics, so the haste an Equipment grants
 * unlocks the dork it is bolted to. Lightning Greaves on a Llanowar Elves is
 * the whole reason the card is played on turn two.
 */
export const isUsableManaSource = (card, ctx = {}) => {
  if (!card) return false;
  const production = getManaProduction(card, ctx);
  if (!production) return false;
  if (card.tapped) {
    const preFloated = ctx.allowTapped &&
      Object.values(card.floatingFrom || {}).some(v => v > 0);
    if (!preFloated && !production.options.some(o => o.noTap)) return false;
  }
  if (!production.usableWhileSick && card.summoningSickness &&
      !hasKeywordWithStatics(card, 'haste', ctx.staticsMap) && !production.options.some(o => o.noTap)) {
    return false;
  }
  return true;
};

/**
 * Mana payment solver (v2): one exact backtracking search over bundles.
 *
 * cost: parsed cost (X folded in via xValue). floatingPool: {W..C} floating
 * mana, folded into the search as zero-cost single-unit pseudo-sources (pools
 * are tiny). untappedSources: untapped battlefield cards — summoning-sick
 * creatures (without haste) are excluded here, not by the callers. ctx feeds
 * getManaProduction (dynamic counts, commander identity).
 *
 * ctx.phyrexianChoices optionally fixes each Phyrexian pip to 'mana' or
 * 'life'; 'auto' minimizes life. Explicit life choices may spend the last
 * life, while automatic choices avoid a lethal total payment. Read-only
 * availability checks can set allowLethalLifePayment to include every legal
 * human choice; it never permits paying more life than is available.
 *
 * Returns { ok, tapPlan: [{ instanceId, name, produces, activationCost }],
 *           poolSpend, leftover, lifePaid, reason } — `produces` is the chosen bundle
 * ({B:1,G:1}); `leftover` is overproduction returned to the floating pool.
 */
/**
 * EDHREC cluster 242 — harmonize (engine/harmonize.js): mana alone when it
 * can pay; otherwise ONE untapped creature the caster controls is tapped to
 * cut the generic part (X included) by its power — the smallest power that
 * makes the payment work. Its tap rides the tap plan (`harmonize`, no mana).
 */
export const harmonizeCandidates = (field, ctx = {}) => (field || []).filter(c => !c.tapped && !c.phasedOut &&
  /\bcreature\b/i.test(effectiveTypeLine(c, ctx.staticsMap)) && !(ctx.reservedTapIds || []).includes(c.instanceId))
  .map(c => ({ card: c, power: Math.max(0, Number(getStats(c, ctx.staticsMap?.get?.(c.instanceId)).power) || 0) }))
  .filter(entry => entry.power > 0);
const solveHarmonizePayment = (cost, pool, sources, xValue, ctx) => {
  const plain = { ...cost, harmonize: false };
  const direct = solveManaPayment(plain, pool, sources, xValue, { ...ctx, skipHarmonize: true });
  const total = Math.max(0, (cost.generic || 0) + (cost.x || 0) * xValue);
  if (direct.ok || total === 0) return direct;
  const candidates = harmonizeCandidates(ctx.battlefield || sources, ctx).sort((a, b) => a.power - b.power);
  for (const { card, power } of candidates) {
    const payment = solveManaPayment({ ...plain, generic: Math.max(0, total - power), x: 0 }, pool, (sources || []).filter(s => s.instanceId !== card.instanceId), 0,
      { ...ctx, skipHarmonize: true, reservedTapIds: [...(ctx.reservedTapIds || []), card.instanceId] });
    if (payment.ok) return { ...payment, harmonize: { instanceId: card.instanceId, name: card.name, power },
      tapPlan: [...(payment.tapPlan || []), { instanceId: card.instanceId, name: card.name, harmonize: true, preFloated: false }] };
  }
  return direct;
};

export const solveManaPayment = (cost, floatingPool, untappedSources, xValue = 0, ctx = {}) => {
  // Play report 2026-09-22 — a caller may hand the solver a PARTIAL cost: every
  // intervention tax is `{ generic: N }` (Rhystic Study, Mystic Remora, the
  // compiled Esper Sentinel family). The search reads `hybrid`, `phyrexian`,
  // `pips` and `x`, and `[...undefined]` threw inside the human's Pay button,
  // so clicking it did nothing at all. The AI's path merged parseManaCost('')
  // in by hand; the solver now does it for every caller.
  countTry();
  cost = completeManaCost(cost);
  // What "costs that contain {X}" mana asks (engine/manaSpend.js), before a wrapper below rewrites the cost.
  if (ctx.costHasX === undefined) ctx = { ...ctx, costHasX: cost.x > 0, costHasC: (cost.pips.C || 0) > 0, xValue };
  if(!ctx.skipImprovise&&hasImprovise(ctx.spell,{...ctx,improviseGranted:cost.improvise}))return solveImprovisePayment(cost,floatingPool,untappedSources,xValue,ctx,solveManaPayment);
  if(!ctx.skipDelve&&hasDelve(ctx.spell))return solveDelvePayment(cost,floatingPool,untappedSources,xValue,ctx,solveManaPayment);
  if(!ctx.skipConvoke&&hasConvoke(ctx.spell,ctx))return solveConvokePayment(cost,floatingPool,untappedSources,xValue,ctx,solveManaPayment);
  // EDHREC cluster 242 — a harmonize cost may tap one creature for its power (engine/harmonize.js).
  if(!ctx.skipHarmonize&&cost.harmonize)return solveHarmonizePayment(cost,floatingPool,untappedSources,xValue,ctx);
  // EDHREC cluster 262 — Chromatic Orrery's and Mycosynth Lattice's standing permission.
  if (!cost.manaSpendingPermission && standingAnyColor(ctx)) cost = { ...cost, manaSpendingPermission: { anyColor: true } };
  cost = spendPermittedManaCost(cost);
  const fail = (reason) => ({ ok: false, reason, tapPlan: [], poolSpend: null, leftover: null });

  // 0.7.3 S5 — TWO passes, not one pass with ordering. The DFS takes the
  // first solution it finds, so ordering alone is a preference; only a strict
  // pass that FAILS proves the cost is unpayable without consuming anything.
  // Pass 1 is exactly the historical solve; pass 2 (this same body, flag
  // kept) may additionally eat token self-sac sources (Treasure, Gold),
  // sorted dead-last and stamped `sacrifice: true` in the tapPlan.
  if (ctx.allowTokenSelfSac) {
    const strict = solveManaPayment(cost, floatingPool, untappedSources, xValue,
      { ...ctx, allowTokenSelfSac: false });
    if (strict.ok) return strict;
  }

  // Mana a source pre-floated this turn is RESERVED to that source: it leaves
  // the generic pool (so it can't be double-spent as anonymous mana) and
  // re-enters the search as that source's pending output, which the solver
  // may re-assign to any bundle the source can actually produce.
  const sourcesInput = untappedSources || [];
  const preFloatByCard = new Map();
  sourcesInput.forEach(card => {
    const ff = card?.floatingFrom;
    if (!ff) return;
    let total = 0;
    const bundle = emptyBundle();
    MANA_COLORS.forEach(color => {
      const n = ff[color] || 0;
      if (n > 0) { bundle[color] = n; total += n; }
    });
    if (total > 0) preFloatByCard.set(card.instanceId, bundle);
  });

  const cardSources = sourcesInput.flatMap(card => {
    const preFloat = preFloatByCard.get(card.instanceId);
    const reservedTap=(ctx.reservedTapIds||[]).includes(card.instanceId);
    if (preFloat && (reservedTap || card.activationLocked || namedActivationLockError(card, ctx.staticsMap))) {
      // A prohibition stops new activations, not mana already in the pool.
      // Preserve this paid bundle exactly: it cannot be recolored, multiplied,
      // or charged another activation cost after its source becomes locked.
      // The original mana ability still supplies its spending restrictions.
      const unlockedStatics = ctx.staticsMap ? withoutActivationLocks(ctx.staticsMap, card.instanceId) : undefined;
      const printed = getManaProduction({...card,activationLocked:false}, {...ctx,staticsMap:unlockedStatics});
      const options = (printed?.options || []).filter(o => MANA_COLORS.every(color =>
        !(preFloat[color] > 0) || o.bundle[color] > 0)).map(o => ({
        bundle:preFloat,cost:0,...(o.restriction ? {restriction:o.restriction} : {})
      }));
      return [{kind:'card',card,preFloatedOnly:true,options}];
    }
    if(reservedTap)return [];
    // The land this source copied may have left since it was tapped (Exotic
    // Orchard). It makes nothing now; the mana it made is still in the pool.
    if (preFloat && !getManaProduction(card, ctx)) return [{kind:'card',card,preFloatedOnly:true,options:[{bundle:preFloat,cost:0}]}];
    if (!isUsableManaSource(card, { ...ctx, allowTapped: true })) return [];
    const production=getManaProduction(card,ctx);
    const floatedAmount=preFloat?MANA_COLORS.reduce((n,color)=>n+(preFloat[color]||0),0):0;
    // Mana this source could no longer make (the land it copied changed) stays the mana it is.
    const stillMade=preFloat&&production.options.some(o=>MANA_COLORS.every(color=>(o.bundle[color]||0)===(preFloat[color]||0)));
    return [{
      kind: 'card', card,
      ...(preFloat?{preFloatedOnly:true,
        // What the float itself has paid and done: a pain land floated for {C}
        // still owes its damage when the payment takes the mana as {R}.
        floated:production.options.filter(o=>MANA_COLORS.every(color=>(o.bundle[color]||0)===(preFloat[color]||0))).sort((a,b)=>(a.pain||0)-(b.pain||0))[0]||null}:{}),
      // 0.5.0 B3 — "Spend this mana only to …". An option whose restriction
      // the spell does not satisfy is not available, and with NO spell to
      // check against it is not available either: refusing restricted mana
      // can only make a payment fail, while allowing it lets a spell be cast
      // that could not legally be paid for. Cavern of Souls was offering all
      // five colours unrestricted before this.
      // The source's power or a mana multiplier may have changed since it
      // floated this bundle. Spending old mana neither produces a new amount
      // nor pays another activation cost. Keep the existing equal-size color
      // conversion UI, but never resize mana already in the pool.
      options: production.options.filter(option => preFloat || option.noTap || !card.tapped &&
        (production.usableWhileSick || !card.summoningSickness || hasKeywordWithStatics(card, 'haste', ctx.staticsMap))).map(option=>preFloat?{...option,cost:0,
        bundle:stillMade&&MANA_COLORS.reduce((n,color)=>n+(option.bundle[color]||0),0)===floatedAmount?option.bundle:preFloat}:option)
    }];
  }).map(src => ({...src,options:src.options.filter(o => manaRestrictionAllows(o.restriction,ctx.spell,src.card,ctx))
    // EDHREC cluster 274 — an option whose mana carries a rider (Cavern of
    // Souls' uncounterable colour, Pyromancer's Goggles' copy) is tried first:
    // the search is the same, and the cast it finds is the one a player makes.
    .sort((a,b)=>Number(!!b.spentRider)-Number(!!a.spentRider))}))
    .filter(src => src.options.length > 0);

  // Restricted/retained lots are separate single-mana sources. All lots
  // are subtracted from the anonymous pool, including currently ineligible ones.
  const poolSources = [];
  for(const lot of floatingPool?.lots||[]) {
    // Dragon mana may fund another mana ability during this payment even when
    // the final spell is ineligible. The sequence simulation checks both uses.
    if(!manaRestrictionAllows(lot.restriction,ctx.spell,lot.source,ctx)&&!lot.restriction?.dragonSpellsOrAbilities&&!lot.restriction?.creatureSpellsOrAbilities&&!spendsOnAbilities(lot.restriction))continue;
    for(const color of MANA_COLORS)for(let i=0;i<(lot.mana[color]||0);i++) poolSources.push({
      kind:'pool',color,lotId:lot.id,options:[{bundle:{...emptyBundle(),[color]:1},cost:0,restriction:lot.restriction,spellHaste:lot.spellHaste,
        ...(lot.spentRider?{spentRider:lot.spentRider,riderSource:lot.riderSource}:{})}]
    });
  }
  // Play report 2026-11-29 — colourless first. The search takes the pool's
  // units in this order and banks each one a pip does not need against the
  // generic part, so a coloured unit queued ahead of {C} paid generic that
  // {C} could have paid: R:2 C:6 floating, {3}{R} spent both reds and left
  // a second Theater of Horrors activation unpayable (R:0 C:4, not R:1 C:3).
  ['C', ...MANA_COLORS.filter(color => color !== 'C')].forEach(color => {
    let available = floatingPool?.[color] || 0;
    preFloatByCard.forEach(bundle => { available -= (bundle[color] || 0); });
    for(const lot of floatingPool?.lots||[])available-=lot.mana[color]||0;
    for (let i = 0; i < Math.max(0, available); i++) poolSources.push({
      kind:'pool',color,options:[{bundle:{...emptyBundle(),[color]:1},cost:0}]
    });
  });

  // A permission may turn the mana half of a Phyrexian pip into generic;
  // the life half remains an alternative, not an additional charge.
  const phyrexian = cost.phyrexian || [];
  const phyrexianChoices = ctx.phyrexianChoices ?? phyrexian.map(() => 'auto');
  if (!Array.isArray(phyrexianChoices) || phyrexianChoices.length !== phyrexian.length ||
      phyrexianChoices.some(choice => !['auto', 'mana', 'life'].includes(choice))) {
    return fail('Choose mana, life, or automatic payment for each Phyrexian symbol.');
  }
  const explicitLife = phyrexianChoices.filter(choice => choice === 'life').length * 2;
  const phyrexianGroups = phyrexian.map((pip, index) => {
    const color = typeof pip === 'string' ? pip : pip.color;
    const mana = pip.anyMana ? 'GENERIC' : color;
    const choice = phyrexianChoices[index];
    return choice === 'mana' ? [mana] : choice === 'life' ? [`LIFE:${color}`] : [mana, `LIFE:${color}`];
  });
  const choiceGroups = [...cost.hybrid, ...phyrexianGroups];
  // Assignments that ask for the same mana are one: {R/G}{R/G}{R/G}{R/G}{R/G}
  // has six of them, not thirty-two (CR 107.4e).
  const hybridChoices = choiceGroups.reduce((acc, group) => {
    const next = new Map();
    acc.forEach(chosenColors => group.forEach(color => {
      const chosen = [...chosenColors, color], same = [...chosen].sort().join();
      if (!next.has(same)) next.set(same, chosen);
    }));
    return [...next.values()];
  }, [[]]);
  if (hybridChoices.length > 256) {
    return fail('Too many hybrid symbols to solve automatically — pay manually.');
  }
  // Explore every all-mana hybrid assignment before paying life. Group
  // order alone can spend life for an early color choice while a later
  // hybrid assignment could have paid the entire cost with mana.
  const lifeSymbols = colors => colors.filter(color => String(color).startsWith('LIFE:')).length;
  // And the color of a {2/W} before its two mana, unless a reduction takes more off the two (CR 601.2f).
  const numbers = colors => colors.filter(color => /^\d+$/.test(color));
  const spared = colors => numbers(colors).length - Math.min(cost.xReduction || 0, cost.x * xValue + numbers(colors).reduce((n, color) => n + Number(color), 0));
  hybridChoices.sort((a, b) => lifeSymbols(a) - lifeSymbols(b) || spared(a) - spared(b) || numbers(a).length - numbers(b).length);

  // Pool first (free to spend), then cards. Card order is a preference, not a
  // correctness rule — the DFS still explores skips — but the first solution
  // found is the one used, so the order encodes what a player would tap:
  // pre-floated sources first (their mana is already paid for; tapping them
  // "again" taps nothing), then free sources before costed ones (a Signet
  // spends an extra mana to use), then non-creatures before creatures (a dork
  // tapped for mana loses its blocks, attacks and abilities; a land loses
  // nothing), then least-flexible first (mono producers before duals).
  const isCreatureSource = (src) =>
    (src.card.typeLine || '').toLowerCase().includes('creature');
  const minOptionCost = (src) => Math.min(...src.options.map(o => o.cost));
  // 0.7.3 S5 — a source whose every option consumes it (a Treasure) sorts
  // after everything else: within the pass that may eat it, a plan that can
  // finish on ordinary sources is found first.
  const isConsumableSource = (src) =>
    src.options.length > 0 && src.options.every(o => o.sacrifice);
  const sources = [
    ...poolSources,
    ...cardSources.sort((a, b) =>
      ((preFloatByCard.has(a.card.instanceId) ? 0 : 1) -
       (preFloatByCard.has(b.card.instanceId) ? 0 : 1)) ||
      ((isConsumableSource(a) ? 1 : 0) - (isConsumableSource(b) ? 1 : 0)) ||
      ((minOptionCost(a) > 0 ? 1 : 0) - (minOptionCost(b) > 0 ? 1 : 0)) ||
      ((isCreatureSource(a) ? 1 : 0) - (isCreatureSource(b) ? 1 : 0)) ||
      (a.options.length - b.options.length) ||
      (Math.max(...a.options.map(o => bundleTotal(o.bundle))) -
       Math.max(...b.options.map(o => bundleTotal(o.bundle))))
    )
  ];

  // Optimistic GROSS output per remaining source, for pruning. Gross (not
  // net-of-cost) because banked surplus can pay activation costs — net would
  // wrongly prune pool-fronts-a-Signet branches.
  const suffixSupply = new Array(sources.length + 1).fill(0);
  for (let i = sources.length - 1; i >= 0; i--) {
    const best = Math.max(...sources[i].options.map(o => bundleTotal(o.bundle)));
    suffixSupply[i] = suffixSupply[i + 1] + Math.max(0, best);
  }

  // Whether any source at index >= i has an activation cost. Banked surplus
  // (negative genericLeft) is only ever USEFUL to front such a cost, so a
  // pure-surplus tap with generic already covered and no costed source ahead
  // is a wasted tap — the 7-sources-for-6-mana bug.
  const suffixHasCostedOption = new Array(sources.length + 1).fill(false);
  for (let i = sources.length - 1; i >= 0; i--) {
    suffixHasCostedOption[i] = suffixHasCostedOption[i + 1] ||
      sources[i].options.some(o => o.cost > 0);
  }

  let nodeBudget = 60000;

  // What a condition on mana allows, for the cost itself or for the ability of
  // a source on the way, is the same for every plan the search tries.
  const conditionsAsked = new Map();
  const conditionHolds = (lot, forAbility, abilitySource) => {
    if (!lot.restriction) return true;
    if (!conditionsAsked.has(lot.restriction)) conditionsAsked.set(lot.restriction, []);
    const asked = conditionsAsked.get(lot.restriction), source = lot.source || null;
    let known = asked.find(one => one.source === source && one.forAbility === forAbility && (!forAbility || one.abilitySource === abilitySource));
    if (!known) asked.push(known = { source, forAbility, abilitySource, holds: forAbility
      ? manaRestrictionAllows(lot.restriction, null, source, { ...ctx, abilitySource, ability: null })
      : manaRestrictionAllows(lot.restriction, ctx.spell, source, ctx) });
    return known.holds;
  };
  const attempt = (hybridColors, bluePips = {}) => {
    const demandPips = { ...cost.pips };
    // EDHREC cluster 381 — less any reduction the printed generic could not absorb (statics.js adjustCost).
    // Nor could it one half of a {2/W}, which is reduced once that half is chosen (CR 601.2f).
    const chosenGeneric = hybridColors.reduce((n, color) => n + (/^\d+$/.test(color) ? Number(color) : 0), 0);
    let genericDemand = cost.generic + Math.max(0, cost.x * xValue + chosenGeneric - (cost.xReduction || 0));
    let lifeToPay = 0;
    hybridColors.forEach(color => {
      if (String(color).startsWith('LIFE:')) lifeToPay += 2;
      else if (color === 'GENERIC') genericDemand += 1;
      else if (!/^\d+$/.test(color)) demandPips[color] += 1;
    });
    for (const color of ['W','B','R','G']) {
      demandPips[color] -= bluePips[color] || 0;
      demandPips.U += bluePips[color] || 0;
    }
    // Spending restrictions name actual mana colors, independently of the
    // generic printed activation cost and its reductions. Other colors may
    // still fund a Signet activation that produces the required color.
    if (cost.spendOnlyColor) {
      const color = cost.spendOnlyColor;
      if (!MANA_COLORS.includes(color) || Object.entries(demandPips).some(([c, n]) => c !== color && n > 0))
        return fail('Spend only mana of the chosen color to activate this ability.');
      demandPips[color] += genericDemand; genericDemand = 0;
    }
    if (lifeToPay > 0 && ctx.life !== undefined && ctx.life !== null &&
        (!Number.isFinite(ctx.life) || ctx.life < lifeToPay)) {
      return fail(`You do not have ${lifeToPay} life available for Phyrexian mana.`);
    }
    if (lifeToPay > explicitLife && !ctx.allowLethalLifePayment && ctx.life !== undefined && ctx.life !== null && ctx.life <= lifeToPay) {
      return fail(`Paying ${lifeToPay} life for Phyrexian mana would cost the game.`);
    }
    // 0.8.4 S18 — a locked life total (Teferi's Protection) can't pay life.
    if (lifeToPay > 0 && ctx.lifeLocked) {
      return fail(`Your life total can't change this turn, so Phyrexian mana can't be paid with life.`);
    }
    const pipsLeft = { ...demandPips };
    let genericLeft = genericDemand;
    const chosen = new Array(sources.length).fill(null);

    // genericLeft may go NEGATIVE: banked surplus that can fund later
    // activation costs (e.g. a floated {C} fronting a Signet's {1})
    const remainingDemand = () =>
      Math.max(0, genericLeft) + MANA_COLORS.reduce((n, c) => n + pipsLeft[c], 0);

    // Activation-order realizability, COLOR-AWARE, judged at accept time so a
    // failed plan backtracks instead of failing the whole payment. The old
    // post-DFS check was numeric only: it verified enough TOTAL mana existed
    // before each costed activation, but not that paying it left the right
    // COLORS for the pips — [Gruul Signet, Elvish Mystic] paying {G}{G} chose
    // the Signet, whose {1} could only be fronted by the Mystic's {G}, the
    // exact mana the pips needed. Simulation: free options first (a
    // pre-floated source's mana is already in the pool, so its cost-0 option
    // sorts with them), then costed ascending; a generic activation cost
    // burns the colors with the most surplus over remaining pip need, which
    // is optimal; the final pool must cover every colored pip.
    let unusedLots = {}, simulatedLeftover = null, spellHastePaid = false, ridersPaid = [];
    const sequenceable = () => {
      spellHastePaid = false; ridersPaid = [];
      const picked = [];
      // EDHREC cluster 274 — a tapped source whose mana carries a rider is
      // tracked like a floating lot (a synthetic `rider:` id), so the plan
      // knows whether its mana reached the spell or paid an activation.
      sources.forEach((s, i) => { if (chosen[i] !== null) { const o = s.options[chosen[i]];
        const riderLot=!s.lotId&&o.spentRider&&s.card;
        picked.push({...o,lotId:s.lotId??(riderLot?`rider:${s.card.instanceId}`:undefined),abilitySource:s.card,...(riderLot?{lotSource:s.card}:{})}); } });
      const ordered = [...picked].sort((a, b) => a.cost - b.cost);
      const pipNeed = demandPips;
      const sim = emptyBundle();
      const locked = emptyBundle(), tracked = {};
      const spendTracked=(color,amount,activationSource)=>{
        let left=amount;
        for(const lot of Object.values(tracked)){
          if(!conditionHolds(lot,!!activationSource,activationSource))continue;
          const n=Math.min(left,lot.mana[color]||0);lot.mana[color]=(lot.mana[color]||0)-n;left-=n;
          if(lot.restriction)locked[color]-=n;
          if (n > 0 && !activationSource && lot.spellHaste) spellHastePaid = true;
          if (n > 0 && !activationSource && lot.spentRider && !ridersPaid.includes(lot)) ridersPaid.push(lot);
        }
      };
      const permittedActivationMana=(color,source)=>Object.values(tracked).reduce((n,lot)=>n+
        (lot.restriction&&conditionHolds(lot,true,source)?(lot.mana[color]||0):0),0);
      const finalAvailable=color=>sim[color]-Object.values(tracked).reduce((n,lot)=>n+
        (!conditionHolds(lot,false)?(lot.mana[color]||0):0),0);
      let simTotal = 0;
      const canPayWith = (color, option) => (sim[color] || 0)-(locked[color]||0)+permittedActivationMana(color,option.abilitySource) > 0;
      while (ordered.length) {
        // The cheapest one that can be paid now: of two filter lands, the mana
        // of one may be what the other asks for.
        const payable = ordered.filter(o => o.cost <= simTotal && (o.costColors || []).every(pair => pair.some(color => canPayWith(color, o))));
        if (!payable.length) return false;   // e.g. lone Signet on an empty board
        // First one that costs only mana the pips can spare: a Signet's {1}
        // may make the colour a filter land would else take from them.
        const spares = o => (o.costColors || [MANA_COLORS]).every(pair => pair.some(color => canPayWith(color, o) && sim[color] > (pipNeed[color] || 0)));
        const option = payable.find(spares) || payable[0];
        ordered.splice(ordered.indexOf(option), 1);
        let toPay = option.cost;
        while (toPay > 0) {
          const pair = option.costColors?.[option.cost - toPay];
          let best = null;
          MANA_COLORS.forEach(color => {
            if ((pair && !pair.includes(color)) || !canPayWith(color, option)) return;
            const surplus = sim[color] - (pipNeed[color] || 0);
            if (best === null || surplus > best.surplus) best = { color, surplus };
          });
          if (!best) return false;
          spendTracked(best.color,1,option.abilitySource);
          sim[best.color] -= 1;
          simTotal -= 1;
          toPay -= 1;
        }
        MANA_COLORS.forEach(color => {
          sim[color] += option.bundle[color] || 0;
          simTotal += option.bundle[color] || 0;
          if(option.restriction)locked[color]+=option.bundle[color]||0;
          if(option.lotId){tracked[option.lotId]||={restriction:option.restriction,spellHaste:option.spellHaste,
            ...(option.spentRider?{spentRider:option.spentRider,riderSource:option.riderSource}:{}),
            // A tapped source's rider lot is checked against ITS restriction with the source (Cavern's chosen type).
            ...(option.lotSource?{source:option.lotSource}:{}),mana:{}};tracked[option.lotId].mana[color]=(tracked[option.lotId].mana[color]||0)+(option.bundle[color]||0);}
        });
      }
      if(!MANA_COLORS.every(color => finalAvailable(color) >= pipNeed[color]))return false;
      for(const color of MANA_COLORS){spendTracked(color,pipNeed[color]||0,false);sim[color]-=pipNeed[color]||0;}
      let generic=genericDemand;
      for(const color of MANA_COLORS){const n=Math.min(finalAvailable(color),generic);spendTracked(color,n,false);sim[color]-=n;generic-=n;}
      // A source's rider lot (`rider:`) is no floating mana: its unspent mana is the tap's surplus.
      unusedLots=Object.fromEntries(Object.entries(tracked).filter(([id])=>!id.startsWith('rider:')).map(([id,lot])=>[id,lot.mana]));
      simulatedLeftover=sim;
      return generic<=0;
    };

    // Count of chosen options with an activation cost: sequencing may need
    // one MORE free source purely to front such a cost (a Mystic's {G} paying
    // a Signet's {1}), so demand hitting zero must not end the search when
    // the plan so far cannot be sequenced.
    let chosenCosted = 0;

    const dfs = (index) => {
      if (remainingDemand() === 0 && sequenceable()) return true;
      if (index >= sources.length) return false;
      if (nodeBudget-- <= 0) return false;
      if (suffixSupply[index] < remainingDemand()) return false;

      const source = sources[index];
      // Try options that cover pips before options that only bank surplus:
      // a dual offering {G} then {B} against a lone {B} pip must not spend
      // itself on generic and force a further tap for the pip.
      const optionOrder = source.options
        .map((option, optionIndex) => {
          let onPips = 0;
          MANA_COLORS.forEach(color => {
            onPips += Math.min(option.bundle[color] || 0, pipsLeft[color]);
          });
          return { optionIndex, onPips };
        })
        .sort((a, b) => b.onPips - a.onPips);
      for (const { optionIndex } of optionOrder) {
        const option = source.options[optionIndex];

        // Canonical application: bundle covers matching pips first, spare
        // banks against generic; the activation cost adds to generic demand
        const appliedToPips = emptyBundle();
        let onPipsTotal = 0;
        let spare = 0;
        MANA_COLORS.forEach(color => {
          const toPips = Math.min(option.bundle[color] || 0, pipsLeft[color]);
          appliedToPips[color] = toPips;
          onPipsTotal += toPips;
          spare += (option.bundle[color] || 0) - toPips;
        });

        // Skip options that contribute nothing at all
        if (onPipsTotal === 0 && spare <= option.cost) continue;
        // A pure-surplus option with generic already covered helps nothing
        // unless an activation cost could use the surplus — a costed source
        // AHEAD (pool-fronts-a-Signet), or one already CHOSEN whose cost the
        // sequencing needs fronted. Without either, it is a wasted tap.
        if (onPipsTotal === 0 && genericLeft <= 0 &&
            !suffixHasCostedOption[index + 1] && chosenCosted === 0) continue;

        MANA_COLORS.forEach(color => { pipsLeft[color] -= appliedToPips[color]; });
        const genericBefore = genericLeft;
        genericLeft = genericLeft + option.cost - spare;

        chosen[index] = optionIndex;
        if (option.cost > 0) chosenCosted += 1;
        if (dfs(index + 1)) return true;

        if (option.cost > 0) chosenCosted -= 1;
        chosen[index] = null;
        genericLeft = genericBefore;
        MANA_COLORS.forEach(color => { pipsLeft[color] += appliedToPips[color]; });
      }

      return dfs(index + 1); // skip this source
    };

    if (!dfs(0)) return null;
    // Ahead of a source with an activation cost the search banks mana it may
    // never need: give back every source the plan can be paid without.
    if (suffixHasCostedOption[0]) {
      for (let i = sources.length - 1; i >= 0; i--) {
        const kept = chosen[i];
        if (kept === null) continue;
        chosen[i] = null;
        if (!sequenceable()) chosen[i] = kept;
      }
      sequenceable();
    }

    const picks = [];
    sources.forEach((source, i) => {
      if (chosen[i] !== null) picks.push({ source, option: source.options[chosen[i]] });
    });
    // Realizability was judged inside the DFS (sequenceable, above) so an
    // unsequenceable plan backtracked rather than failing the whole payment.

    // Final accounting: production covers pips → generic + activation costs
    // → leftover (returned to the floating pool)
    const producedTotals = emptyBundle();
    picks.forEach(({ option }) => {
      MANA_COLORS.forEach(color => { producedTotals[color] += option.bundle[color] || 0; });
    });
    let genericToCover = genericDemand +
      picks.reduce((n, p) => n + p.option.cost, 0);
    const leftover = createPool();
    MANA_COLORS.forEach(color => {
      let remaining = producedTotals[color];
      const onPips = Math.min(remaining, demandPips[color]);
      remaining -= onPips;
      const onGeneric = Math.min(remaining, genericToCover);
      genericToCover -= onGeneric;
      leftover[color] += remaining - onGeneric;
    });

    const poolSpend = createPool();
    const lotSpend = {};
    const tapPlan = [];
    picks.forEach(({ source, option }) => {
      if (source.kind === 'pool') {
        poolSpend[source.color] += 1;
        if(source.lotId){lotSpend[source.lotId]||={};lotSpend[source.lotId][source.color]=(lotSpend[source.lotId][source.color]||0)+1;}
      } else {
        // A PRE-FLOATED source is already paid for: its mana is sitting in the
        // floating pool right now. Using it here spends that mana, so charge
        // the pool for exactly what the card floated — not for what the solver
        // chose to produce, which may be a different colour (re-assignment is
        // the whole point of the reservation).
        //
        // Shipped bug this fixes, and it minted mana for both sides: the
        // reservation removed the pre-float from the anonymous pool during the
        // SEARCH but nothing removed it from the pool on PAYMENT, so a tapped
        // land paid for a spell and its floating mana survived to pay for the
        // next one. From a reported game: the AI floated {U}{G} off two lands,
        // cast Explore for {1}{G} "tapping" those same two lands, and then had
        // {U}{G} still in pool for Growth Spiral. Two lands, four mana.
        const preFloat = preFloatByCard.get(source.card.instanceId);
        if (preFloat) {
          MANA_COLORS.forEach(color => { poolSpend[color] += preFloat[color] || 0; });
        }
        tapPlan.push({
          instanceId: source.card.instanceId,
          name: source.card.name,
          produces: option.bundle,
          activationCost: option.cost,
          // Bookkeeping only: consumers clear floatingFrom on these already
          // tapped cards; this entry never announces another mana ability.
          ...(source.preFloatedOnly ? {preFloated:true} : {}),
          ...(option.noTap ? {noTap:true} : {}),
          // 0.8.1 — the pain rider, unless this mana was already floated (the
          // float paid the damage when the source was tapped).
          ...((option.pain || 0) > (preFloat ? source.floated?.pain || 0 : 0) ? { pain: option.pain - (preFloat ? source.floated?.pain || 0 : 0) } : {}),
          // EDHREC cluster 547 — and the counter the line removes (Temple of Cyclical Time), on the same terms.
          ...(option.shed && !preFloat ? { shed: option.shed } : {}),
          // And what else the ability does, unless the float has done it.
          ...(option.after && !(preFloat && source.floated?.after) ? { after: option.after } : {}),
          // 0.8.2 S13 — and any other tap rider (Forbidden Orchard's Spirit).
          ...(option.riders && !preFloat ? { riders: option.riders } : {}),
          // 0.7.3 S5 — the appliers route a stamped entry through MOVE_CARD →
          // graveyard (so `dies` fires and the token dissolves) instead of
          // marking it tapped.
          ...(option.sacrifice ? { sacrifice: true } : {})
        });
      }
    });

    if(simulatedLeftover){
      for(const color of MANA_COLORS)leftover[color]=simulatedLeftover[color]||0;
      for(const [id,mana] of Object.entries(unusedLots))for(const color of MANA_COLORS){
        const n=mana[color]||0;poolSpend[color]-=n;leftover[color]-=n;
        if(lotSpend[id])lotSpend[id][color]=Math.max(0,(lotSpend[id][color]||0)-n);
      }
    }
    return { ok: true, reason: null, tapPlan, poolSpend, leftover, lifePaid: lifeToPay,
      ...(spellHastePaid ? { spellHastePaid: true } : {}),
      // EDHREC cluster 274 — the riders whose mana the spell spent (engine/spentMana.js).
      ...(ridersPaid.length ? { spentRiders: ridersPaid.map(lot => ({ ...lot.spentRider, source: lot.riderSource || null })) } : {}),
      manaSpentAmount: genericDemand + MANA_COLORS.reduce((n,color)=>n+demandPips[color],0), ...(Object.keys(lotSpend).length?{lotSpend}:{}) };
  };

  // Spending permission changes which pips blue can pay, never the colors
  // produced or returned as surplus. Enumerate counts, not individual pips;
  // optimistic source capacities prune impossible assignments before the DFS.
  const capacity = Object.fromEntries(MANA_COLORS.map(color => [color, sources.reduce((n, source) =>
    n + Math.max(...source.options.map(option => option.bundle[color] || 0)), 0)]));
  function* blueAssignments(hybridColors) {
    if (!ctx.blueAsAnyColor) { yield {}; return; }
    const need = {...cost.pips};
    for (const color of hybridColors) if (Object.hasOwn(need, color)) need[color]++;
    const colors = ['W','B','R','G'];
    function* assign(index, remaining, chosen) {
      if (index === colors.length) { yield chosen; return; }
      const color = colors[index], min = Math.max(0, need[color] - capacity[color]);
      for (let n = min; n <= Math.min(need[color], remaining); n++)
        yield* assign(index + 1, remaining - n, {...chosen,[color]:n});
    }
    yield* assign(0, Math.max(0, capacity.U - need.U), {});
  }
  let lifeFailure = null;
  for (const hybridColors of hybridChoices) for (const bluePips of blueAssignments(hybridColors)) {
    const solution = attempt(hybridColors, bluePips);
    if (solution?.ok) return solution;
    if (solution) lifeFailure ??= solution;
  }

  // Failure diagnostics: name a scarce colored pip when that's the blocker
  const shortColor = MANA_COLORS.find(color => cost.pips[color] > 0 &&
    (floatingPool?.[color] || 0) +
      cardSources.filter(s => s.options.some(o => (o.bundle[color] || 0) > 0)).length
    < cost.pips[color]);
  if (shortColor) return fail(`Not enough {${shortColor}} mana.`);
  if (lifeFailure) return lifeFailure;
  return fail(`Not enough mana for ${formatManaCost(cost)}${cost.x ? ` (X=${xValue})` : ''}.`);
};

const createPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

/** Commander cost = printed cost plus {2} for each previous cast from the command zone. */
export const getCommanderCost = (commanderCard, taxCount) => {
  const cost = parseManaCost(commanderCard?.manaCost);
  cost.generic += 2 * Math.max(0, toNumber(taxCount));
  return cost;
};

/**
 * Parses "Kicker {2}{G}" style additional costs from oracle text.
 *
 * 0.7.19 — anchored to the START OF A LINE. The unanchored regex matched the
 * substring inside "MULTIkicker {2}", so Everflowing Chalice and Joraga
 * Warcaller were charged a one-shot kicker for a keyword that means "any number
 * of times" — measured live, and the wrong direction twice over: the cost was
 * wrong AND `seedEnterCounters` then seeded a single counter for it. Both
 * printed Kicker lines in the corpus (Grow from the Ashes, Rite of Replication)
 * are line-initial, which is how Wizards templates the keyword.
 */
// EDHREC cluster 537 — "Kicker {A} and/or {B}" (CR 702.33c) prints two
// kicker costs: a cast that named the ones it pays (`kickedWith`,
// engine/kicker.js) is charged those; any other read is the first printed.
export const getKickerCost = (card) => {
  const costs = kickerCostTexts(card);
  if (!costs.length) return null;
  const paid = Array.isArray(card?.kickedWith) ? costs.filter(cost => card.kickedWith.includes(cost)) : costs.slice(0, 1);
  return paid.map(cost => parseManaCost(cost)).reduce((sum, cost) => addCosts(sum, cost), parseManaCost(''));
};

/**
 * 0.7.19 — Multikicker {N}. "You may pay an additional {N} any number of times
 * as you cast this spell."
 *
 * Read off the rules text like kicker and squad above, and for the same reason:
 * the keyword's meaning lives entirely in reminder text the ability compiler
 * strips, so there is no clause to compile — only the keyword and its cost.
 * The count it was paid rides the card as `timesKicked`, which is what the
 * "for each time it was kicked" entry clause reads.
 */
export const getMultikickerCost = (card) => {
  const match = (card?.rulesText || '').match(/\bMultikicker ((?:\{[^}]+\})+)/i);
  return match ? parseManaCost(match[1]) : null;
};

/**
 * 0.6.2 G5 — Squad {N}. "As an additional cost to cast this spell, you may pay
 * {N} any number of times. When this creature enters, create that many tokens
 * that are copies of it."
 *
 * Read off the rules text like kicker above, and for the same reason: the
 * whole meaning of the keyword lives in reminder text that the ability
 * compiler strips, so there is no clause to compile — only the keyword and its
 * cost. Six cards in the shipped Forces of the Imperium deck carry it.
 */
// EDHREC cluster 171 — Offspring {N}: the same optional additional cost paid
// at most once (squadMaxOf), and each copy a 1/1 (mutations.js).
export const getSquadCost = (card) => {
  const match = (card?.rulesText || '').match(/\b(?:Squad|Offspring) ((?:\{[^}]+\})+)/i);
  return match ? parseManaCost(match[1]) : null;
};
export const isOffspring = (card) => /(?:^|\n)Offspring (?:\{[^}]+\})+/i.test(card?.rulesText || '');
/** How many times the squad-shaped cost may be paid: once for Offspring. */
export const squadMaxOf = (card) => (isOffspring(card) ? 1 : 12);

/**
 * A parsed cost paid `times` times. Squad is the only repeated cost in the
 * game today, and `addCosts` in a loop is exactly what "pay it again" means —
 * including for a hybrid or coloured squad cost, which no printed card has yet
 * but which this handles for free by not special-casing generic.
 */
export const repeatCost = (cost, times) => {
  let out = parseManaCost('');
  for (let i = 0; i < Math.max(0, times); i++) out = addCosts(out, cost);
  return out;
};

/** Adds two parsed costs together (for kicker etc.). */
export const addCosts = (a, b) => {
  // What a discount has left over after the printed generic mana comes off the
  // generic mana that X stands for (CR 601.2f; March of Swirling Mist's {X}{U}).
  const spare = choosesGeneric(a) || choosesGeneric(b) ? Math.max(0, -(a.generic + b.generic)) : 0;
  const sum = {
    // EDHREC cluster 227 — floored: bargain's discount is a negative generic.
    generic: Math.max(0, a.generic + b.generic),
    pips: { ...a.pips },
    hybrid: [...a.hybrid, ...b.hybrid],
    phyrexian: [...(a.phyrexian || []), ...(b.phyrexian || [])],
    x: a.x + b.x,
    ...((a.xReduction || b.xReduction || spare) ? { xReduction: (a.xReduction || 0) + (b.xReduction || 0) + spare } : {})
  };
  MANA_COLORS.forEach(c => { sum.pips[c] = a.pips[c] + b.pips[c]; });
  // EDHREC cluster 557 — a waterbend part rides the sum: an additional
  // "waterbend {N}" is the only part of a spell's total cost that tapped
  // artifacts and creatures may help pay (`waterbendCap`, engine/improvise.js).
  const bent = c => !c.waterbend ? 0 : Number.isFinite(c.waterbendCap) ? c.waterbendCap : c.generic;
  if (a.waterbend || b.waterbend) Object.assign(sum, { improvise: true, waterbend: true, waterbendCap: bent(a) + bent(b) });
  return sum;
};

/**
 * Timing legality for casting a card from hand.
 * We don't model full priority — instants/flash are allowed any time.
 */
export const canCastNow = (card, state, side) => {
  const printedTiming=printedCastTimingProblem(card,state,side);if(printedTiming)return {ok:false,reason:printedTiming};
  if (state.pendingResolutionChoice) return {ok:false,reason:'Finish the current resolution choice first.'};
  if (state.mulliganPhase) return { ok: false, reason: 'Finish opening-hand decisions before casting spells.' };
  if (state.pendingResolutionCast) {
    return resolutionCastAllowed(state, card, side)
      ? { ok: true, reason: null }
      : { ok: false, reason: 'Finish the current spell or ability before casting another card.' };
  }
  const typeLine = (card?.typeLine || '').toLowerCase();
  if (typeLine.includes('land')) {
    return { ok: false, reason: 'Lands are played (one per turn), not cast.' };
  }
  if (hasUnpayableManaCost(card) && !card.castPermission?.free && !card.castPermission?.cost &&
      !staticFreeCastFor(state, side, card) &&
      !manaRestrictionReaders()?.canCastFree?.(card, state, side) &&
      !onceFreeCastSource(state, side, card)) {
    return { ok: false, reason: `"${card.name}" has no mana cost and cannot be cast normally (only spliced or cast via a free/alternative effect).` };
  }
  if (canCastAtInstantSpeed(card, state, side)) {
    return { ok: true, reason: null };
  }
  // EDHREC cluster 552 — sneak is the timing permission of its own cast: in
  // the declare blockers step a card is cast that way or not at all.
  if (card?.sneaked === undefined && sneakAvailable(card, state, side)) return { ok: true, reason: null, sneakOnly: true };
  // EDHREC cluster 562 — offering grants flash timing when cast via offering.
  if (card?.offered === undefined && offeringAvailable(card, state, side)) return { ok: true, reason: null, offeringOnly: true };
  if (state.activePlayer !== side) {
    return { ok: false, reason: `"${card.name}" can only be cast during your own turn.` };
  }
  if (!isMainPhase(state.currentPhase)) {
    return { ok: false, reason: `"${card.name}" can only be cast during a main phase.` };
  }
  if ((state.stack || []).length > 0) {
    return { ok: false, reason: `"${card.name}" must wait until the stack is empty (it isn't an instant).` };
  }
  return { ok: true, reason: null };
};

/**
 * May `side` activate a SORCERY-SPEED ability right now? Equip, loyalty, and
 * anything printed "activate only as a sorcery": their own main phase, with an
 * empty stack. Returns { ok, reason }.
 *
 * Shipped bug this replaces, live since equipment landed in 0.2.2 Q3: the
 * equip handler read `state.phase`, and the field has always been called
 * `currentPhase`. It therefore read '' every single time, matched no main
 * phase, and **equip was refused in every game ever played** with "Equip is a
 * sorcery-speed ability". A second copy of the same rule elsewhere had the
 * right fallback, which is exactly why it belongs in one tested place.
 *
 * Summoning sickness is deliberately NOT consulted: equipping a creature that
 * just arrived is legal, and Lightning Greaves granting haste to it is the
 * entire point of the card.
 */
export const canActivateSorcerySpeed = (state, side) => {
  if (state?.activePlayer !== side) {
    return { ok: false, reason: 'You can only do that during your own turn.' };
  }
  if (!isMainPhase(state?.currentPhase)) {
    return { ok: false, reason: 'You can only do that during a main phase.' };
  }
  if ((state?.stack || []).length > 0) {
    return { ok: false, reason: 'The stack must be empty first.' };
  }
  return { ok: true, reason: null };
};

// Lands are special actions, available only while their player has priority.
export const canPlayLandNow = (state, side) => {
  const timing = canActivateSorcerySpeed(state, side);
  if (!timing.ok) return timing;
  if (Object.hasOwn(state, 'priorityPlayer') && state.priorityPlayer !== side) return {ok:false,reason:'Wait until you have priority to play a land.'};
  return timing;
};

// ---------------------------------------------------------------------------
// Game end
// ---------------------------------------------------------------------------

/**
 * State-based game-over check. commanderDamage is keyed by defending seat:
 * { player: { [commanderInstanceId]: total }, ai: { ... }, ai2: { ... } }.
 * Returns { over: false } or { over: true, winner, reason, detail, standings }.
 *
 * Four-seat series, step 2D — the check runs over the LIVE seats through
 * elimination.js's one loss predicate (`seatLoses`): `over` when at most one
 * seat survives the check, the sole survivor the winner (CR 104.2a) or
 * `'draw'` when the last live seats lose together (104.4a). At two players
 * the four old fields are byte-identical — the loser's reason, `null`
 * detail, the old draw string — and `standings` is added beside them.
 * The header of elimination.js is the full account.
 */
export { checkGameEnd } from '../engine/elimination';

/**
 * Whether a creature may legally be declared as an attacker right now.
 * Returns { ok, reason } so callers can surface why a declaration was refused.
 *
 * `staticsMap` (computeStatics) is optional but every real caller should pass
 * it: haste is the keyword most often GRANTED rather than printed, and
 * reading only the card refuses the whole point of Lightning Greaves — equip
 * the commander you just cast, swing, and be told it has summoning sickness.
 */
export const canDeclareAttacker = (card, staticsMap = null) => {
  if(card?.phasedOut)return {ok:false,reason:'A phased-out permanent cannot attack.'};
  if (!card) return { ok: false, reason: 'No creature selected.' };
  // EDHREC cluster 555 — "can't attack until your next turn" (Twisted Caverns' next-turn grant).
  if(card.nextTurnGrants?.some(g=>String(g.keyword).toLowerCase()==='cantattack'))return {ok:false,reason:`"${card.name}" can't attack until a player's next turn.`};
  if(card.cantAttack||staticsMap?.get(card.instanceId)?.cantAttack){
    // EDHREC cluster 132 — Moat, Stormtide Leviathan: the source is named.
    const by=staticsMap?.get(card.instanceId)?.cantAttackBy;
    return {ok:false,reason:by?`"${card.name}" can't attack ("${by}").`:`"${card.name}" can't attack.`};
  }
  // 0.7.12 Z7 — through effectiveTypeLine, so a permanent a static has stopped
  // being a creature cannot attack. Arixmethes, Slumbering Isle with slumber
  // counters on it is a land; it read as a 12/12 Kraken here. Callers that pass
  // no map get the printed line, exactly as before.
  if (!effectiveTypeLine(card, staticsMap).toLowerCase().includes('creature')) {
    return { ok: false, reason: `"${card.name}" is not a creature.` };
  }
  if (card.tapped) {
    return { ok: false, reason: `"${card.name}" is tapped and cannot attack.` };
  }
  if (card.summoningSickness && !hasKeywordWithStatics(card, 'haste', staticsMap)) {
    return { ok: false, reason: `"${card.name}" has summoning sickness and cannot attack yet.` };
  }
  // 0.7.4 T6 — Defender (CR 702.3): the attack-side sibling of "can't
  // block". Read through statics so a GRANTED defender counts too.
  // EDHREC cluster 186 — Assault Formation: "as though it didn't have defender" this turn.
  // EDHREC cluster 360 — or always, from a static (Felothar the Steadfast).
  if (hasKeywordWithStatics(card, 'defender', staticsMap) && !card.attacksDespiteDefender && !staticsMap?.get?.(card.instanceId)?.attacksDespiteDefender) {
    return { ok: false, reason: `"${card.name}" has defender and can't attack.` };
  }
  return { ok: true, reason: null };
};
