import { hasMutate } from './mutate';
import { isControlAuraLine } from './controlAuras';
import { hasLivingMetal } from './convert';
import { graveyardPermissionOf } from './graveyardPermissions';
import { anyColorSpendingLine } from './manaSpendingPermission';
import { skipDrawStepClause } from './necropotenceShape';
import { targetLifeClause } from './targetLifeShape';
import { boastTwiceClause, boastDiscountClause } from './boastShape';
import { ringLevel, isRingBearer } from './theRing';
import {counterKeywordsOf} from './counterKeywords';
import creatureTypeCatalog from './creatureTypes.json';
import {equipGrantOf} from './equipGrantShape';
import {riotGrantOf} from './riotShape';
import {hexproofQualitiesIn} from './hexproofFrom';
import {toughnessDamageOf, defenderAttackOf} from './toughnessDamage';
import {everyCreatureTypeGrantOf,everyCreatureTypeSource,creatureLandGrantOf,creatureLandGrants,typeEffectText} from './continuousTypeShape';
import {creatureSpellTypeLine} from './continuousTypes';
import {temporaryBaseStats} from './temporaryCharacteristics';
import {liveEmblems} from './artifactEmblem';
import {attackTaxShape,blockTaxShape} from './attackTaxShape';
import {libraryCastingOf} from './libraryCastingShape';
import {devotionTypeOf,ownTurnKeywordsOf} from './selfStaticShape';
import {lifeWardGrantOf} from './wardShape';
import {commanderEntries, commanderIdentity, commandersInZone} from './commandZone';
import {extraVillainousChoice} from './villainousReplacementShape';
import {grantsImprovise} from './improvise';
import {grantsConvoke} from './convoke';
import {UNLOCK_DISCOUNT_LINE} from './rooms';
import {onceFreeCastOf} from './onceFreeCast';
import {extraTurnSkipClause} from './extraTurnShape';
import {instantLoyaltyClause,twiceLoyaltyClause} from './loyaltyTiming';
import {hasToxic, toxicLordOf} from './toxic';
import {playerCountersOf,ENERGY_BONUS_LINE,ENERGY_DOUBLER_LINE} from './playerCounters';
import {attachedDamageAbilities} from './attachedDamageAbility';
import {LANDWALK_KEYWORDS,conditionalCombatRestriction,defenderAttackRestriction,blockedByRestriction,blockPowerRestriction,opponentsBlockPowerLock} from './evasion';
import {winLossRestrictionOf} from './winLossShape';
import {damageTokenGrant} from './damageTokenShape';
import {attachedActivatedGrantsOf,attachedGrantHostKind,classActivatedGrantOf,classGrantReaches,classLoyaltyGrantsOf,anthemWithQuoteOf} from './grantedActivations';
import {untapLimitServed} from './untapLimits';
import {borrowedActivationsOf,borrowableLinesOf,anyColorCreatureActivationLine} from './borrowedActivations';
import {cardsExiledBy} from './linkedExile';
import {craftedWith} from './craft';
import {pairGrantSentence} from './soulbondGrant';
import {manaAmountDefinition,manaInstead,manaPalette} from './manaLine';
import { quotedEmblemsOf, quotedEmblemCard } from './quotedEmblem';
// Continuous-effects statics layer (0.2.2 Q2). computeStatics scans every
// seat's battlefield and derives per-card { powerDelta, toughnessDelta,
// grantedKeywords } from anthem/lord/aura-equipment static abilities.
//
// Pragmatic subset (not the full layer system): named registry entries for
// exactness + oracle patterns for the common shapes. Unparseable statics are
// silently ignored — continuous effects can never be delegated to the
// enactor, so a card we can't parse simply grants nothing.

import { toNumber, normalizeCounters, getStats,parseManaCost,addCosts, choosesGeneric, hasKeywordWithStatics, hasKeyword } from '../services/rules';
import {counterAnthemOf,powerBlockRestrictionOf,sharedCreatureTypeAnthemOf,typedCountAnthemOf,typedWardTriggerOf} from './powerStaticShape';
import {hostLockOf} from './hostLocks';
import { holdSource, optionalUntapLine } from './tappedHolds';
import {printedUnleash} from './riotShape';
import {requiredFlashCost} from './castingTiming';
import {offeringReducedCost} from './offeringReduction';
import { effectiveTypeLine } from './replacements';
import { cardColors } from './colors';
import { lifeForManaCost, lifeForManaLine } from './lifeForMana';
import { stashPlayLine } from './stash';
import { EXTRA_VOTE_RE } from './pollShape';
import { uncounterableSpellsOf } from './uncounterableShape';
import { creatureTypeNames } from './creatureTypeEffects';
import { cardTypeProtectionsIn, protectionWordsIn, CHOSEN_CARD_TYPE_PROTECTION, chosenCardTypeQuality, YOU_AND_CREATURES_PROTECTION } from './protectionTypes';
import {imprintCharacteristics,lastImprintedCreature} from './imprint';
import {hasControlLock} from './linkedControl';
import {abilityLossKey,hasHauntedOneGrant} from './grantedTriggers';
import {effectTimestamp} from './effectTimestamps';
import {turnOrdinal, normalizeStep, isMainPhase, COMBAT_STEPS} from './phases';
import { spellManaValue } from './delayedMana';
import { targetDiscountOf, targetDiscountFor } from './targetDiscount';
import { perEachDiscountOf } from './perEachDiscounts';
import { spellPriceOf, spellPriceReaches, spellPriceDelta } from './spellPrices';
import { isModified } from './modified';
import { distinctCardTypes, cardTypeLinesOf } from './cardTypes';
import { castCountLimitOf, sorceryOnlyCastOf, evenManaValueCastLockOf, evenManaValueBlockLockOf, landCountCastLockOf, castLimitClause, isPhyrexianSpell } from './castLimitShape';
import { keywordAttackRestrictionOf, combatLimitClause } from './combatLimitShape';
import { extraLandsPerTurnOf, eachPlayerExtraLandServed, graveyardLandPlayServed, topLandPlayServed, topRevealedServed, staysTappedServed, storyStaysTappedServed, untapsOnOthersServed, untapsAllOnOthersServed, untapLockServed, mustAttackServed, HOST_MUST_ATTACK_RE } from '../services/triggers';
import { cloneShapeOf, impendingOf, hostQuotesServed, activatedQuoteServed, loyaltyQuoteServed, commanderTriggerQuoteServed, compiledSpellTargetSpec, soleModalClause } from './abilities';
import { isAura, enchantScope } from './auras';
import { commanderGrantQuotes, isTriggerQuote, commanderGrantView } from './commanderGrants';
import { rememberBoards, rememberReads, rememberRules, rememberText, withFields } from './rememberedReads';
import { entersPreparedLine, isPrepareCard } from './prepare';
import {classLevelOf,isClass} from './classLevels';
import { saying } from './fieldTexts';
import {hasStationBands,liveStationText,liveStationKeywords,stationIsCreature,stationCreatureThreshold,levelBasePT} from './station';
import { lifeGainProhibitionOf } from './lifeGainShape';
import {combatAssignmentShape} from './combatAssignmentShape';
import {namedActivationProhibitionServed, namedActivationScopeOf, activationProhibitionOf, isManaAbility} from './namedActivations';
import {cardHasName, selfNamesOf, normalizeCardName} from './cardNames';
import { zoneKey, asSeat, seatsOf, allOf, opponentsOf, isEliminated, seatOfPermanent } from './seats';
import { activeDetains } from './detain';
import { stampManaSeats } from './reflectedMana';
import { PLAYER_HEXPROOF_STATIC_RE, PLAYER_SHROUD_STATIC_RE, LIFE_LOCK_STATIC_RE, OPPONENTS_PROTECTION_STATIC_RE } from './playerProtection';
import { counterLockLine } from './counterLocks';
import { manaRetentionOf } from './manaRetention';
import { refuelClause } from './exhaust';
import { isMaxSpeedLine, MAX_SPEED_PREFIX, hasMaxSpeed, speedGatedLines, speedGatedText, speedOf } from './speed';
import { staticConditionOf, staticConditionHolds, selfStaticOf, splitSelfAndOthers, readStaticCondition } from './staticConditions';
import { goadersOf, POWER_GOAD_RE } from './goad';
import { searchHoserLine } from './searchHosers';
// EDHREC cluster 302 — the goad statics: Bothersome Quasit's block lock, The
// Sound of Drums' goaded host (goad.js goadersOf), Baeloth's power goad.
const GOADED_CANT_BLOCK_RE = /^goaded creatures your opponents control can['’]t block\.?$/i;
const ENCHANTED_GOADED_RE = /^enchanted creature is goaded\.?$/i;

const escapeRe = (s) => (s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const COUNTER_ARTIFACT_TYPE = /^creatures you control with \+1\/\+1 counters on them are artifacts in addition to their other types\.?$/i;
const NONARTIFACT_PUMP = /^nonartifact creatures get ([+-]\d+)\/([+-]\d+)\.?$/i;
export const grantsArtifactTypeWithCounters = rememberRules(text => text.split('\n').some(line => COUNTER_ARTIFACT_TYPE.test(line.trim())));

// The anthem/lord shape. Three real phrasings, all in the preset decks:
//   "Creatures you control get +X/+Y"            (plain anthem)
//   "Other Elf creatures you control get +X/+Y"  (subtype + "creatures" — Dwynen)
//   "Other Elves you control get +X/+Y"          (plural subtype noun, no "creatures")
// The third form was missed until 0.3.0 R1, which silently disabled every lord
// in the preset Elf deck (Elvish Archdruid, Imperious Perfect, Canopy Tactician).
// Group 3 is the head noun: "creatures" means the subtype is in group 2,
// anything else IS the subtype.
//
// 0.6.3 H3 — ANCHORED, and fed one STATIC SENTENCE at a time (staticClauses
// below) rather than swept globally over the whole rules text. Unanchored and
// global, this phrase is matched wherever it appears, and a continuous effect
// is then applied permanently, unconditionally and for free out of clauses
// that are none of those things. Measured against the seven shipped preset
// decks, with the real computeStatics and a bystander creature:
//
//   Elvish Warmaster   "{5}{G}{G}: Elves you control get +2/+2 and gain
//                       deathtouch until end of turn"   -> +2/+2 deathtouch, free
//   Ezuri, Renegade Leader  same shape                  -> +3/+3 trample, free
//   Company Commander  "Bring it Down! — Whenever this creature attacks,
//                       creatures you control gain deathtouch until end of turn"
//   Terror of Mount Velus  an ETB trigger, same shape
//   Jor Kadeen         "Metalcraft — Creatures you control get +3/+0 as long
//                       as you control three or more artifacts" -> +3/+0 with none
//   Bitter Reunion     "{1}, Sacrifice this enchantment: … gain haste …"
//
// The two Elves stack: +5/+5 with deathtouch AND trample, on an empty board,
// for zero mana, in a shipped precon. Same root mistake as the 0.6.3 H1 attach
// clause one row over — a regex answering a question about a game object
// without asking which ability owns the sentence.
// EDHREC — group 4 is the optional "of the chosen type|color" (Vanquisher's
// Banner, Caged Sun, Heraldic Banner): read against the choice the source
// made as it entered, the Herald's Horn rule — no choice stamped, nothing
// granted. The P/T and tail groups moved to 5, 6 and 7.
// EDHREC cluster 178 — group 2 admits a hyphenated "non-Human" (Mikaeus,
// the Unhallowed); subjectWordMatches reads the negation.
const LORD_RE = /^(other\s+)?((?:non-[A-Za-z]+|face-down|[\w']+)(?:\s+[\w']+)?\s+)?(creatures?|[\w']+)\s+you control(?:\s+of the chosen (type|color))? get\s+([+-]\d+)\s*\/\s*([+-]\d+)(?:\s+and\s+(?:have|gain)\s+([^\n.]+))?/i;
// EDHREC — the OPPONENTS' anthem (Elesh Norn, Grand Cenobite: "Creatures your
// opponents control get -2/-2"): the same groups, applied to every other live
// seat's creatures instead of the source's own field.
// EDHREC cluster 61 — Moraug, Fury of Akoum's anthem, sized per creature by
// its own attack declarations this turn.
// EDHREC cluster 61 — Port Razer's restriction, read where attack legality is
// decided (attackers.js canAttackSeat); owned here so the audit credits it.
const CANT_REATTACK_RE = /^this creature can['’]t attack a player it has already attacked this turn\.?$/i;
const PER_ATTACK_ANTHEM_RE = /^each creature you control gets ([+-]\d+)\/([+-]\d+) for each time it has attacked this turn\.?$/i;
// EDHREC cluster 540 — Kellan, the Fae-Blooded: "Other creatures you control
// get +1/+0 for each Aura and Equipment attached to Kellan." The count is
// what is attached to the SOURCE (named by its card name or as "this
// creature"), which the scan holds; every other creature its controller
// controls is sized by it.
const SOURCE_ATTACHED_ANTHEM_RE = /^other creatures you control get ([+-]\d+)\/([+-]\d+) for each aura and equipment attached to (.+?)\.?$/i;
const sourceAttachedAnthemOf = (sentence, card) => {
  const m = String(sentence || '').trim().match(SOURCE_ATTACHED_ANTHEM_RE);
  if (!m) return null;
  const named = m[3].trim().toLowerCase(), name = String(card?.name || '').toLowerCase();
  return named === 'this creature' || (named.length > 2 && (name === named || name.startsWith(`${named},`) || name.startsWith(`${named} `))) ? { p: Number(m[1]), t: Number(m[2]) } : null;
};
// EDHREC cluster 138 — a lord whose size is a count: "Legendary creatures
// you control get +X/+X, where X is the number of legendary creatures you
// control" (Jodah). The count is read once per source.
// EDHREC cluster 232 — or one fixed half: "+X/+0" (Samut, the Driving Force).
const LORD_X_RE = /^(other\s+)?([\w']+(?:\s+[\w']+)?\s+)?(creatures?|[\w']+)\s+you control get\s+([+-])(X|\d+)\s*\/\s*([+-])(X|\d+), where X is (.+?)\.?$/i;
// EDHREC cluster 138 — an anthem sized per creature: "Each creature you
// control gets +2/+0 for each Equipment attached to it" (Bruenor), "Each
// legendary creature you control gets +1/+1 for each other legendary creature
// you control" (Heroes' Podium: "other" than the creature getting it),
// "Creatures you don't control get -1/-1 for each slime counter on them"
// (Toxrill), Mirror Box's same-name count.
const PER_SUBJECT_RE = /^(?:each )?(other )?([\w' -]+?) (you control|you don['’]t control|your opponents control) gets? ([+-]\d+)\/([+-]\d+) for each (.+)$/i;
// EDHREC cluster 164 — the EVERY-player anthem keyed on the source's choice:
// "Creatures of the chosen color get +1/+1" (Gauntlet of Power). The same
// groups as LORD_RE; applied to every live seat's creatures.
const ALL_CHOSEN_LORD_RE = /^()()(creatures)\s+of the chosen (type|color) get\s+([+-]\d+)\s*\/\s*([+-]\d+)()\.?$/i;
const OPP_LORD_RE = /^(other\s+)?([\w']+(?:\s+[\w']+)?\s+)?(creatures?|[\w']+)\s+your opponents control(?:\s+of the chosen (type|color))? get\s+([+-]\d+)\s*\/\s*([+-]\d+)(?:\s+and\s+(?:have|gain)\s+([^\n.]+))?/i;

// "Equipped creature gets +X/+Y" / "Enchanted creature gets +X/+Y"
//
// 0.7.0 P5 — the tail also accepts the COMMA form. Demonic Embrace is
// "Enchanted creature gets +3/+1, has flying, and is a Demon in addition to its
// other types", and requiring a bare " and has" read the +3/+1 while throwing
// away the flying printed in the same sentence.
const ATTACH_RE = /(equipped|enchanted)\s+creature\s+gets?\s+([+-]\d+)\s*\/\s*([+-]\d+)(?:,?\s+(?:and\s+)?(?:has|gains?)\s+([^\n.]+))?/gi;

// 0.6.3 — the attach clause that grants ONLY keywords, no P/T:
//   "Equipped creature has haste and shroud."      (Lightning Greaves)
//   "Equipped creature has hexproof and haste."    (Swiftfoot Boots)
//   "Enchanted creature has flying."
// ATTACH_RE demands a "+X/+Y" before the "and has …" tail, so every one of
// these matched NOTHING and granted nothing — live since equipment landed in
// 0.2.2 Q3, and equipment.js's own header has been promising that "stat and
// keyword grants ride the Q2 statics layer" the whole time. The shipped
// symptom: cast your commander, bolt Lightning Greaves onto it, go to combat,
// and the swing is refused for summoning sickness because the haste the card
// grants never reaches the host.
//
// Same file, same lesson as GRANT_RE below, which learned the keyword-only
// shape for lords in 0.3.1 S4 and left its attach sibling behind.
//
// ANCHORED at the start of a sentence, like the E6 "can't be blocked" scan
// further down, and for the same reason. An unanchored version of this reads
// the phrase wherever it appears and grants the keyword permanently and for
// free out of clauses that are neither static nor unconditional:
//   "{2}: Equipped creature gains flying until end of turn."
//   "Whenever equipped creature attacks, equipped creature gains trample…"
// Both of those are somebody else's rung. A static grant is a whole sentence
// that begins with its subject.
const ATTACH_GRANT_SENTENCE = /^(?:equipped|enchanted) creature (?:has|have|gains?)\s+(.+)$/i;

// EDHREC cluster 247 — "Equipped creature gets +X/+X, where X is the number
// of charge counters on this Equipment." (Opaline Bracers, its counters
// sunburst's): the attachment's own counters, read as the map is built.
const ATTACH_OWN_COUNTER_PUMP = /^(?:equipped|enchanted) creature gets \+X\/\+X, where X is the number of ([\w+/-]+) counters on this (?:equipment|aura|artifact|enchantment)\.?$/i;
export const attachOwnCounterPumpOf = sentence => { const m = String(sentence || '').trim().match(ATTACH_OWN_COUNTER_PUMP); return m ? m[1].toLowerCase() : null; };

// Clause shapes this vocabulary cannot express faithfully. A sentence carrying
// one refuses WHOLE — 0.6.2 G8's rule — because granting the half we can read
// out of "has flying if you control an Island" or "has hexproof from
// monocolored" is an over-claim, and the over-claim is the one nobody notices.
// unclaimedStaticRestriction still names the ward and type-grant forms, so the
// coverage report keeps refusing Brotherhood Regalia honestly.
// 0.7.0 P5 — this used to be one pattern, INEXPRESSIBLE_GRANT, listing both
// kinds of unserveable clause together and vetoing the sentence for either. It
// is only the WHOLE-CLAUSE half now: a condition, a duration or a type grant
// governs the entire sentence and cannot be reduced to the keywords beside it.
//
// Its other half — a QUOTED ability and a PARAMETERISED keyword — are ITEMS in
// a list, and `expressibleKeywords` drops just those, so the readable rest of
// the sentence survives. That is what lets Power Fist grant its trample and
// Winged Boots its flying while the quoted trigger and the `ward {4}` stay
// unserved. `unclaimedStaticRestriction` names both, so the CARD is still
// refused even though the GRANT now lands.
//
// 0.7.0 P6 — "in addition to its other types" came OUT, one-for-one with the
// `addedTypes` field that now serves it. `except` stays: it is a whole-clause
// shape, and the only form of it this file can express — "can't be blocked
// except by creatures with <keyword>" — is read by its own arm, not by the
// keyword list.
const INEXPRESSIBLE_GRANT_CLAUSE =
  /\bas long as\b|\bexcept\b|\bunless\b|\bif\b|\bwhile\b|until end of turn/i;

// Keyword-only grants, with no P/T attached (0.3.1 S4):
//   "Other artifact creatures you control have flying"   (Cyberdrive Awakener)
//   "Other artifacts you control have ward {2}"          (Bronze Guardian)
//   "Creatures you control have trample"
// LORD_RE cannot see these because it requires a "+X/+Y" before the keyword
// clause. Note this can grant to NON-creatures, which the P/T path never does.
// 0.6.3 H3 anchored it for the same reason as LORD_RE.
const GRANT_RE = /^(other\s+)?((?:face-down|[\w']+)(?:\s+[\w']+)?\s+)?(creatures?|artifacts?|enchantments?|permanents?|lands?|[\w']+)\s+you control (?:have|has|gain)\s+([^\n.]+)/i;

// Keyword words we recognize in a grant clause
// The granted keywords whose every instance triggers (grantedKeywordTriggers.js).
// EDHREC cluster 466 — and exalted (Sublime Archangel's "Other creatures you control have exalted").
const INSTANCED_KEYWORDS = ['prowess', 'melee', 'dethrone', 'exalted', 'provoke'];
const KEYWORD_WORDS = [
  'flying', 'first strike', 'double strike', 'deathtouch', 'lifelink',
  'trample', 'haste', 'hexproof', 'indestructible', 'vigilance', 'menace',
  'reach', 'shroud', 'ward', 'infect', 'wither', ...LANDWALK_KEYWORDS,
  // EDHREC cluster 178 — Mikaeus, the Unhallowed's lord grant; undying.js
  // reads a static grant of it off the map.
  'undying', 'persist', 'myriad',
  // EDHREC cluster 180 — Cover of Darkness; combat.js enforces fear.
  'fear',
  // "Has defender, and loses all other abilities" (Stasis Field, Deep Freeze).
  'defender',
  // EDHREC cluster 354 — combat.js enforces intimidate; a granted prowess is
  // stacked by engine/grantedKeywordTriggers.js (Wizard's Staff, Nim Deathmantle).
  'intimidate', 'prowess',
  // EDHREC cluster 357 — granted melee and dethrone are stacked by
  // engine/grantedKeywordTriggers.js; combat.js enforces skulk.
  'melee', 'dethrone', 'skulk',
  // EDHREC cluster 466 — a granted exalted is stacked by engine/grantedKeywordTriggers.js.
  'exalted',
  // EDHREC cluster 560 — a granted provoke is stacked by engine/provoke.js.
  'provoke'
];

// Combat reads these grants against the actual defending battlefield, including
// current land types, nonbasic status and phasing.

const parseKeywords = rememberText((clause) => {
  if (!clause) return [];
  const lower = clause.toLowerCase();
  return KEYWORD_WORDS.filter(kw => new RegExp(`\\b${escapeRe(kw)}\\b`).test(lower));
});

// Expand a matched subtype string into test words: "Elf" → ['elf'],
// "Goblin" → ['goblin']. Multiword ("Elf Warrior") → both words.
const subtypeWords = (sub) =>
  (sub || '').trim().toLowerCase().split(/\s+/).filter(w =>
    w.length > 1 && !['creature', 'creatures', 'other', 'you', 'control', 'get', 'all'].includes(w));

/**
 * Candidate singulars for a subtype word written in the plural. MTG plurals
 * are irregular enough that we test a small candidate set against the type
 * line rather than trying to singularize exactly: "Elves" -> elf, "Faeries"
 * -> faerie, "Allies" -> ally, "Merfolk" -> merfolk.
 */
export const singularCandidates = (word) => {
  const out = [word];
  if (word.endsWith('ves')) out.push(word.slice(0, -3) + 'f');
  if (word.endsWith('ies')) out.push(word.slice(0, -3) + 'y');
  if (word.endsWith('s')) out.push(word.slice(0, -1));
  // "Heroes", "Octopuses", "Mice".
  if (/[a-z]es$/.test(word)) out.push(word.slice(0, -2));
  if (word === 'mice') out.push('mouse');
  return out;
};

// 0.5.1: type membership reads the DERIVED line, not the printed one, so a
// Roaming Throne stamped "Elf" gets the Elf lord's +1/+1 — its own third
// clause ("the chosen type in addition to its other types") was implemented
// and tested in 0.5.0 but wired to nothing.
// EDHREC — subject words a TYPE LINE cannot carry but the board can answer:
// a colour (Forsaken Monument's "Colorless creatures", Murkfiend Liege's
// "Green creatures"), a combat or tap state (Ohran Frostfang's "Attacking
// creatures"), token-ness. `non<word>` negates whatever <word> reads
// (Flowering of the White Tree's "Nonlegendary creatures", "non-Human").
const SUBJECT_QUALIFIERS = new Set([
  'white', 'blue', 'black', 'red', 'green', 'colorless', 'multicolored', 'monocolored',
  'attacking', 'blocking', 'tapped', 'untapped', 'token',
  // EDHREC cluster 209 — "Face-down creatures you control get +0/+1" (Secret
  // Plans), "… have menace" (Roshan): a face-down permanent (engine/faceDown.js).
  'face-down',
  // CR 700.6: an artifact, a legendary permanent or a Saga.
  'historic'
]);
// …and what only the board around it can answer: an Aura or an Equipment
// attached to it ("Enchanted creatures you control get +2/+2", "Equipped
// creatures"), or modified (CR 700.9), asked for the player who controls it.
const BOARD_QUALIFIERS = {
  // CR 509.1h: an attacker is unblocked once blockers have been declared and none was declared for it.
  unblocked: (state, card) => !!card.attacking && !(card.blockedBy || []).length &&
    (normalizeStep(state?.currentPhase) === 'declareBlockers' ? !!state.blocksDeclared : ['combatDamage', 'endCombat'].includes(normalizeStep(state?.currentPhase))),
  enchanted: (state, card) => wornBy(state, card, /\baura\b/i),
  equipped: (state, card) => wornBy(state, card, /\bequipment\b/i),
  modified: (state, card) => isModified(state, card, seatOfPermanent(state, card.instanceId))
};
const wornBy = (state, card, kind) => allOf(state, 'Battlefield').some(a => a.attachedTo === card.instanceId && !a.phasedOut && kind.test(a.typeLine || ''));
const boardWordsHold = (state, card, words) => words.every(w => !Object.hasOwn(BOARD_QUALIFIERS, w) || BOARD_QUALIFIERS[w](state, card));
const typeWords = words => words.filter(w => !Object.hasOwn(BOARD_QUALIFIERS, w));
const qualifierMatches = (card, w) => {
  const colors = cardColors(card);
  switch (w) {
    case 'colorless': return colors.size === 0;
    case 'multicolored': return colors.size >= 2;
    case 'monocolored': return colors.size === 1;
    case 'attacking': return !!card?.attacking;
    case 'blocking': return !!card?.blocking;
    case 'tapped': return !!card?.tapped;
    case 'untapped': return !card?.tapped;
    case 'token': return !!card?.isToken;
    case 'face-down': return !!card?.faceDown && !!card?.faceDownFront;
    case 'historic': return /\b(?:artifact|legendary|saga)\b/i.test(effectiveTypeLine(card));
    default: return colors.has(w);
  }
};
// EDHREC cluster 356 — a changeling is every creature type (CR 702.73a):
// "Other Elves you control get +1/+1" pumps Changeling Outcast.
const CREATURE_TYPES_LOWER = new Set(creatureTypeCatalog.types.map(t => t.toLowerCase()));
const subjectWordMatches = (card, w, tl, changeling = false) => {
  const neg = /^non-?(.+)$/.exec(w);
  if (neg) return !subjectWordMatches(card, neg[1], tl, changeling);
  if (SUBJECT_QUALIFIERS.has(w)) return qualifierMatches(card, w);
  // EDHREC cluster 358 — "creature tokens you control have flying" (Toby,
  // Beastie Befriender): the plural qualifier.
  if (w === 'tokens') return qualifierMatches(card, 'token');
  if (changeling && singularCandidates(w).some(cand => CREATURE_TYPES_LOWER.has(cand))) return true;
  return singularCandidates(w).some(cand => new RegExp(`\\b${escapeRe(cand)}\\b`).test(tl));
};
// EDHREC — "of the chosen type|color": null when the sentence names no
// choice, FALSE when it does and the source carries none (grant nothing),
// else the predicate a target must pass.
const chosenSubjectOf = (kind, source) => {
  if (!kind) return null;
  if (/^type$/i.test(kind)) {
    const chosen = String(source?.chosenType || '').toLowerCase();
    if (!chosen) return false;
    return (target) => creatureTypeNames(target).some(t => String(t).toLowerCase() === chosen);
  }
  const chosen = String(source?.chosenColor || '').toLowerCase();
  if (!chosen) return false;
  return (target) => cardColors(target).has(chosen);
};

// EDHREC cluster 138 — `statics` lets a subject read the types the scan has
// added (a Ring-bearer is legendary), the same reading its counts use.
const matchesSubtype = (card, words, statics = null) => {
  if (words.length === 0) return true; // no subtype qualifier — anthem
  // 0.7.0 P6 — `commander` is not a type line word, it is a GAME state the
  // engine already stamps. Guardian Augmenter's "Commander creatures you
  // control get +2/+2" and "Commanders you control have hexproof" were refused
  // for having a subject no type line can carry; this is where that subject
  // gets its real answer, so the refusal can be lifted without inventing one.
  const commanderWords = words.filter(w => w === 'commander' || w === 'commanders');
  if (commanderWords.length > 0) {
    if (!card?.isCommander) return false;
    const rest = words.filter(w => !commanderWords.includes(w));
    if (rest.length === 0) return true;
    return matchesSubtype(card, rest, statics);
  }
  const tl = effectiveTypeLine(card, statics).toLowerCase();
  const changeling = /\bcreature\b/.test(tl) && (card.lastKnownChangeling ?? hasKeywordWithStatics(card, 'changeling', statics));
  // 0.6.3 H3 — a WORD boundary, not a substring. `tl.includes('rat')` is true
  // of "Creature — Human Pirate", and Planar Portal ships Ogre Slumlord ("Rats
  // you control have deathtouch"), Piper of the Swarm ("Rats you control have
  // menace") and Dire Fleet Daredevil in the same 100 cards — so that deck's
  // Pirates quietly had deathtouch and menace.
  return words.every(w => subjectWordMatches(card, w, tl, changeling));
};

const isCreature = (card) => effectiveTypeLine(card).toLowerCase().includes('creature');

// "Orcs and Goblins", "Creatures and lands", "Skeletons and Zombies": a
// permanent of either kind, once. "You and Humans" leaves the Humans; the
// player's own half is engine/playerProtection.js's.
const eitherKind = (subject) => {
  const parts = subject.split(/\s+and\s+/i);
  return parts.map(part => ({ words: subtypeWords(part), creature: /\bcreatures?$/i.test(part) })).filter(kind => parts.length === 1 || kind.creature || kind.words.length > 0);
};
const ofEitherKind = (card, kinds, statics = null) => kinds.some(kind => (!kind.creature || isCreature(card)) && matchesSubtype(card, typeWords(kind.words), statics));

// Every card type that can BE on a battlefield. Mirrors mutations.isPermanentCard,
// plus battle, and is deliberately a positive test — see staticClauses.
const PERMANENT_TYPE = /\b(creature|land|artifact|enchantment|planeswalker|battle)\b/i;

// ---------------------------------------------------------------------------
// Which sentences on a card can carry a STATIC continuous effect (0.6.3 H3)
// ---------------------------------------------------------------------------
//
// The one question LORD_RE and GRANT_RE never asked: does this sentence belong
// to the PERMANENT, or to an ability the permanent has? A static is a sentence
// the card simply states, from the battlefield, all the time. Everything else —
// an activated ability's effect, a triggered ability's effect, a one-shot spell,
// a mode of one — is a different rung's job, and reading it here turns a cost
// somebody has to pay into a continuous effect nobody pays for.
//
// Vocabulary is CLOSED and built from measurement, like every other vocabulary
// in this file. Each rule below is here because a card in a shipped preset deck
// needs it.

// An ABILITY WORD prefix: flavour labelling in italics. Stripped rather than
// rejected, because five real statics in the corpus hide behind one:
//   "Unquestionable Wisdom — Other creatures you control get +1/+0 and have vigilance."  (Inquisitor Greyfax)
//   "Protector — Other artifact creatures you control have hexproof."                    (Cryptothrall)
//   "Aegis of the Emperor — Commanders you control have protection from everything."     (Vexilus Praetor)
// Charset-restricted deliberately. `[^—:.]{0,44}` also matches
// `Permanents you control have "Ward—`, eating the subject and emitting
// "Sacrifice a permanent" as though it were a static — Mishra, Tamer of Mak
// Fawa and Winter, Cursed Rider both do that. They granted nothing either way,
// but the coverage report would have named the mangled fragment as the blocker.
const ABILITY_WORD_PREFIX = /^[A-Z][A-Za-z'!,\- ]{0,44}—\s*/;

// …but some of those labels are a GATE, not a label, and stripping one is
// exactly what exposes a clause that is not in play yet:
//   "Solved — Creatures you control get +1/+0."          a Case, unsolved
//   "To solve — Creatures you control have total power 8 or greater."   the CONDITION,
//                                                        read as a grant
//   "Max speed — Other creatures you control have first strike."        at speed 0
//   "Metalcraft — Creatures you control get +3/+0 …"     Jor Kadeen, also caught
//                                                        by "as long as"
// A closed list, and it grows by measurement like every other vocabulary here.
// The engine tracks none of these conditions.
const GATING_ABILITY_WORD =
  /^(?:to solve|solved|max speed|metalcraft|threshold|delirium|hellbent|fateful hour|ferocious|formidable|coven|corrupted|undergrowth|revolt)\b/i;

// A TRIGGERED ability. Its effect lasts as long as the effect says, which is
// never "forever":
//   "When this creature enters, creatures you control gain double strike until end of turn."  (Terror of Mount Velus)
//   "Bring it Down! — Whenever this creature attacks, creatures you control gain deathtouch…" (Company Commander)
const TRIGGER_OPENER = /^(whenever|when|at the beginning|at end of)\b/i;

// A sentence that states something OTHER than a permanent, unconditional
// continuous effect. Refuses whole (0.6.2 G8's rule) rather than granting the
// half it can read:
//   until end of turn   — every temporary mass pump, leading OR trailing:
//                         "Until end of turn, creatures you control gain trample and get +X/+X…"  (Overwhelming Stampede)
//                         "Creatures you control get +2/+2 and gain vigilance and lifelink until end of turn."  (For the Emperor!)
//   as long as          — "Metalcraft — Creatures you control get +3/+0 as long as you control three or more artifacts."  (Jor Kadeen)
//                         "As long as this card is in your graveyard and you control a Mountain, creatures you control have haste."  (Anger)
//   for each            — a VARIABLE amount the flat "+1/+1" in the text is not.
//                         See FOR_EACH_OWN_COUNTER below for the single form
//                         this vocabulary can actually compute.
//   during your turn    — a TURN-SCOPED static: "During your turn, creatures
//                         you control get +1/+0 and have trample." (Street Riot)
//                         This one is genuinely a continuous ability of a
//                         permanent, and computeStatics could evaluate it —
//                         `state.activePlayer` is right there. It refuses
//                         instead because none of the nine cards carrying this
//                         wording is in the shipped corpus, and this file's
//                         vocabularies are built from measurement. Refusing
//                         also beats what it replaces: granting always was
//                         right half the time and SILENT about it, where a
//                         refusal is named by the coverage report.
const NOT_A_STATIC =
  /until end of turn|until your next turn|\bas long as\b|\bfor as long as\b|\bif you control\b|\bonly if\b|\bduring your turn\b/i;

// A named counter on this source sizes the whole anthem. Joraga Warcaller
// uses +1/+1 counters; Banner of Kinship uses fellowship counters. "On it"
// names the recipient, so it remains outside this source-counter reader.
const FOR_EACH_OWN_COUNTER = /\bfor each ([\w+/-]+) counters? on this (?:creature|artifact|enchantment|land|planeswalker|battle|permanent)\b/i;
const FOR_EACH_ANY = /\bfor each\b/i;

// A subject qualifier a TYPE LINE can never carry, so matchesSubtype can never
// match it and the grant can never land. Refused explicitly rather than left to
// fail silently, because ownsStaticGrant asks the PATTERN — without this,
// Murkfiend Liege ("Green creatures you control…"), Bastion Protector
// ("Commander creatures you control…") and Guardian Augmenter read as owned
// coverage while granting nothing to anybody.
// `legendary` is deliberately ABSENT: "Legendary Creature — Angel" carries it.
// 0.7.0 P6 — `commander` and `commanders` came OUT. They are the one subject
// this format guarantees has exactly one referent per player, the game already
// stamps `isCommander`, and `matchesSubtype` is taught to read that flag rather
// than the type line. Guardian Augmenter's two clauses compiled `static/exact`
// and were refused only because the vocabulary had no such noun.
// EDHREC — the colours, the combat and tap states and the token-ness came OUT:
// `subjectWordMatches` reads them off the card (cardColors, `attacking`,
// `tapped`, `isToken`), and `non<word>` negates whatever the word reads, so
// the `\bnon-?\w+` refusal left NOT_A_STATIC in the same commit. `each`
// stays: "each creature" names no side.
const INEXPRESSIBLE_SUBJECT = new Set(['each']);
const expressibleSubject = (words) =>
  words.every(w => !INEXPRESSIBLE_SUBJECT.has(w));

// EDHREC cluster 169 — grants gated on the TARGET: "Each creature you control
// with a +1/+1 counter on it has trample" (Duskshell Crawler, Abzan Falconer),
// "Creatures you control with +1/+1 counters on them can't be blocked"
// (Herald of Secret Streams), "Other creatures you control with flying have
// indestructible" (Sephara), "Creatures you control with power or toughness 1
// or less can't be blocked" (Tetsuko Umezawa), and every creature's: "All
// creatures have haste" (Concordant Crossroads). One reader for the scan and
// the served check.
// EDHREC cluster 169 — a keyword a static takes away: "… and loses flying"
// (Colossus Hammer), "Creatures your opponents control lose flying and can't
// have or gain flying" (Archetype of Imagination); hasKeywordWithStatics
// reads `lostKeywords` before any grant.
export const lostKeywordsOf = (sentence) => KEYWORD_WORDS.filter(kw => new RegExp(`\\bloses? ${escapeRe(kw)}\\b`, 'i').test(String(sentence || '')));
const OPPONENTS_LOSE_RE = /^creatures your opponents control lose ([a-z ]+?) and can['’]?t have or gain \1\.?$/i;
export const opponentsLoseKeywordOf = (sentence) => {
  const m = String(sentence || '').trim().match(OPPONENTS_LOSE_RE);
  return m && KEYWORD_WORDS.includes(m[1].toLowerCase()) ? m[1].toLowerCase() : null;
};
// EDHREC cluster 180 — Death Baron: "Skeletons you control and other Zombies
// you control get +1/+1 and have deathtouch" — one effect over the UNION (a
// Skeleton Zombie gets it once; the source only as a Skeleton).
export const EQUIPPED_PERMANENT_CREATURE = /^equipped permanent isn['’]t a planeswalker and is a creature in addition to its other types\.?(?:\s*\([^)]*\))?$/i;
const TWO_SUBJECT_LORD_RE = /^([A-Z][a-z]+) you control and other ([A-Z][a-z]+) you control get ([+-]\d+)\/([+-]\d+)(?: and have ([^.]+))?\.?$/;

// EDHREC cluster 356 — the lords LORD_RE does not read, one shape each:
//   "Other Ninja and Rogue creatures you control get +1/+1"    either type
//   "Other creatures you control with flying get +1/+1"        a keyword
//   "Creatures you control that are Zombies and/or tokens get"  a type or a token
//   "Other Elf creatures get +1/+1 and have forestwalk",
//   "Other Goblins get …", "Other Merfolk get …"                every player's
// {other, scope: 'own'|'all', types, keyword, tokens, p, t, tail} or null.
export const wideLordOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  const tailOf = m => m || null;
  let m = s.match(/^(Other )?([A-Z][a-z]+) and ([A-Z][a-z]+) creatures you control get ([+-]\d+)\/([+-]\d+)(?: and have ([^.]+))?$/);
  if (m && [m[2], m[3]].every(t => creatureTypeCatalog.types.includes(t)))
    return { other: !!m[1], scope: 'own', types: [m[2], m[3]], p: toNumber(m[4]), t: toNumber(m[5]), tail: tailOf(m[6]) };
  // And whose they are behind the keyword ("Creatures with flying your
  // opponents control get -1/-1", Smog Elemental), or everybody's.
  m = s.match(/^(other )?creatures(?: (you|your opponents) control)? (with|without) ([a-z]+(?: strike)?)(?: (you|your opponents) control)? get ([+-]\d+)\/([+-]\d+)(?: and have ([^.]+))?$/i);
  if (m && !(m[2] && m[5]) && ['defender', ...KEYWORD_WORDS].includes(m[4].toLowerCase()))
    return { other: !!m[1], scope: { you: 'own', 'your opponents': 'opponents' }[(m[2] || m[5] || '').toLowerCase()] || 'all', keyword: m[4].toLowerCase(), ...(/out$/i.test(m[3]) ? { lacks: true } : {}), p: toNumber(m[6]), t: toNumber(m[7]), tail: tailOf(m[8]) };
  m = s.match(/^[Cc]reatures you control that are ([A-Z][a-z]+?)s? and\/or tokens get ([+-]\d+)\/([+-]\d+)(?: and have ([^.]+))?$/);
  if (m && creatureTypeCatalog.types.includes(m[1]))
    return { other: false, scope: 'own', types: [m[1]], tokens: true, p: toNumber(m[2]), t: toNumber(m[3]), tail: tailOf(m[4]) };
  m = s.match(/^(Other )?([A-Z][a-z]+?)(?: creatures|s)? get ([+-]\d+)\/([+-]\d+)(?: and have ([^.]+))?$/);
  const type = m && [m[2], m[2].replace(/(?:es)?$/, ''), `${m[2]}s`].find(t => creatureTypeCatalog.types.includes(t));
  if (m && type && !/\byou control\b/i.test(s))
    return { other: !!m[1], scope: 'all', types: [type], p: toNumber(m[3]), t: toNumber(m[4]), tail: tailOf(m[5]) };
  return null;
};
const FOE_ATTACKER_GRANT_RE = /^(?:each creature that['’]s|creatures) attacking (?:one of )?your opponents (?:has|have) ([a-z ,]+?)\.?$/i;
const ALL_COLORS_STATIC_RE = /^each nonland permanent you control is all colou?rs\.?$/i;
const QUALIFIED_GRANT_RE = /^(other )?(?:each creature|creatures) you control with (a \+1\/\+1 counter on it|\+1\/\+1 counters on them|flying|power or toughness (\d+) or less) (?:(?:has|have) (.+?)|can['’]?t be blocked)\.?$/i;
const ALL_CREATURES_GRANT_RE = /^all creatures have (.+?)\.?$/i;
export const qualifiedGrantOf = (sentence) => {
  const s = String(sentence || '').trim();
  let m = s.match(QUALIFIED_GRANT_RE);
  if (m) return { other: !!m[1], qualifier: /counter/i.test(m[2]) ? 'plusCounter' : /flying/i.test(m[2]) ? 'flying' : 'smallStat',
    n: m[3] ? Number(m[3]) : null, tail: m[4] || null, unblockable: !m[4] };
  if ((m = s.match(ALL_CREATURES_GRANT_RE))) return { everyone: true, tail: m[1] };
  // EDHREC cluster 335 — "All Slivers have shroud" (Crystalline Sliver): every
  // player's permanents of that creature type.
  // EDHREC cluster 560 — and "All Sliver creatures have …" (Hunter/Virulent/Lymph Sliver).
  if ((m = s.match(/^[Aa]ll ([A-Z][a-z]+)(?:s| creatures) have (.+?)\.?$/)) && m[1] !== 'Creature') return { everyone: true, subtype: m[1].toLowerCase(), tail: m[2] };
  // EDHREC cluster 176 — "Other Zombie creatures have swampwalk" (Zombie
  // Master, every player's) and "Creatures you control that are enchanted or
  // equipped have double strike" (Halvar).
  if ((m = s.match(/^[Oo]ther ([A-Z][a-z]+) creatures have (.+?)\.?$/))) return { everyone: true, other: true, subtype: m[1].toLowerCase(), tail: m[2] };
  if ((m = s.match(/^creatures you control that are enchanted or equipped have (.+?)\.?$/i))) return { qualifier: 'attached', tail: m[1] };
  // EDHREC cluster 540 — "During your turn, equipped creatures you control
  // have double strike and haste." (Blacksmith's Talent, level 3): only on
  // its controller's turn, only a creature an Equipment is attached to.
  if ((m = s.match(/^during your turn, equipped creatures you control have (.+?)\.?$/i))) return { qualifier: 'equipped', ownTurn: true, tail: m[1] };
  // EDHREC cluster 180 — "Creatures of the chosen type have fear" (Cover of
  // Darkness): every player's, read against the type the source chose.
  // And "creatures you control of the chosen type have …": the controller's only.
  if ((m = s.match(/^creatures (you control )?of the chosen type have (.+?)\.?$/i))) return { everyone: !m[1], chosenType: true, tail: m[2] };
  return null;
};
const qualifiedTargetOk = (q, target, permanents = [], statics = null) => {
  if (q.subtype && !creatureTypeNames(target, statics).some(t => String(t).toLowerCase() === q.subtype)) return false;
  if (q.qualifier === 'attached') return permanents.some(a => a.attachedTo === target.instanceId && !a.phasedOut);
  if (q.qualifier === 'equipped') return permanents.some(a => a.attachedTo === target.instanceId && !a.phasedOut && /\bequipment\b/i.test(a.typeLine || ''));
  if (q.qualifier === 'plusCounter') return (normalizeCounters(target)['+1/+1'] || 0) > 0;
  if (q.qualifier === 'flying') return hasKeyword(target, 'flying');
  if (q.qualifier === 'smallStat') { const st = getStats(target); return st.power <= q.n || st.toughness <= q.n; }
  return true;
};
/** What a qualified grant gives, or null when nothing in it is expressible. */
const qualifiedGrantGives = (q) => {
  if (q.unblockable) return { kws: ['unblockable'], params: {} };
  if (conditionalTail(q.tail)) return null;
  const kws = expressibleKeywords(q.tail, parseKeywords(q.tail)), params = keywordParamsFrom(q.tail);
  return kws.length || Object.keys(params).length ? { kws, params } : null;
};

// EDHREC — the whole-clause keyword veto (`overclaimsKeyword`) that the LORD
// path used is gone: both anthem paths now take the 0.7.19 split rule
// (`conditionalTail` refuses the sentence; `expressibleKeywords` drops the one
// over-claimed keyword; `keywordParamsFrom` carries ward and protection).

/**
 * 0.7.0 P5 — the two halves of the question above, separated, because on the
 * ATTACH path they deserve different answers.
 *
 * A CONDITIONAL tail stays a whole-clause veto and must stay one. "Equipped
 * creature gets +2/+2 and has flying if you control an Island" cannot be
 * reduced to an unconditional +2/+2 by dropping the word `flying` — the
 * condition governs the entire sentence, and granting the readable half is the
 * silent over-claim this whole file exists to prevent.
 *
 * A PARAMETERISED or QUOTED keyword is different: it is one item in a list, and
 * the rest of the list is still true. Dragonfire Blade really does give +2/+2;
 * "hexproof from monocolored" is the only part nobody can serve. Vetoing the
 * clause for it threw away a readable grant on three cards in the corpus.
 */
const conditionalTail = (tail) => /\b(?:except|unless|if|while)\b/i.test(String(tail || ''));

/**
 * The part of a grant tail that is NOT inside a quoted granted ability.
 *
 * Truncated at the FIRST quotation mark rather than by matching pairs, and that
 * is the whole point: these sentences have already been split on `. `, and a
 * granted ability's closing quote sits AFTER its full stop — so the tail this
 * function receives routinely carries an opening quote and no closing one.
 * Matching pairs found nothing to strip and let a ward printed inside somebody
 * else's triggered ability become the host's ward. Anything at or after a quote
 * mark is treated as inside it.
 */
const beforeQuote = (tail) => String(tail || '').split(/["“”]/)[0];

/** Which of `kws` this tail reads BROADER than the card grants them. */
const overclaimedKeywords = (tail, kws) => {
  const t = String(tail || '');
  const readable = beforeQuote(t);
  return (kws || []).filter(kw =>
    // A keyword with a PARAMETER. `ward {2}` leaves the keyword list and
    // becomes `keywordParams.ward`, so `wardCost` stays the single source of
    // truth for the number; `hexproof from` has no field and is simply not
    // granted.
    new RegExp(`\\b${escapeRe(kw)}\\s*(?:from\\b|\\{|—)`, 'i').test(readable) ||
    // …or the keyword only ever appeared inside a granted ability.
    !new RegExp(`\\b${escapeRe(kw)}\\b`, 'i').test(readable));
};

/**
 * 0.7.0 P6 — "…, is an Assassin in addition to its other types, …" and
 * "…and is a Demon in addition to its other types."
 *
 * ANCHORED on "in addition to its other types", strictly, and this is the
 * sharpest preset risk in the milestone. Darksteel Mutation reads "Enchanted
 * creature is a 0/1 Insect artifact creature and loses all other abilities,
 * card types, and creature types" — a type-SETTING clause with a "loses all"
 * that a sloppy regex reads as a grant while ignoring the half that matters.
 * Requiring the exact phrase is what keeps the two apart.
 */
const ADDED_TYPE_RE = /\bis an? ([A-Z][\w-]*(?:\s+[A-Z][\w-]*)?) in addition to its other types/;

const addedTypesFrom = (sentence) => {
  const m = String(sentence || '').match(ADDED_TYPE_RE);
  const types=m?m[1].trim().split(/\s+/):[];
  return types.every(type=>creatureTypeCatalog.types.includes(type))?types:[];
};

/**
 * 0.7.0 P6 — "can't be blocked except by creatures with flying or reach"
 * (Canopy Cover). The ONE blocking restriction this vocabulary can express, and
 * only in terms of keywords it already knows; anything else stays refused and
 * `unclaimedStaticRestriction` goes on naming it.
 */
const BLOCK_EXCEPT_RE =
  /can'?t be blocked except by creatures with ([\w\s]+?)(?:\.|$)/i;

const blockExceptFrom = (sentence) => {
  // EDHREC cluster 305 — "can't be blocked except by Walls" (Prowler's Helm).
  const typed = String(sentence || '').match(/can'?t be blocked except by ([A-Z][a-z]+)s(?:\.|$)/);
  if (typed && creatureTypeCatalog.types.includes(typed[1])) return { keywords: [], subtypes: [typed[1]] };
  const m = String(sentence || '').match(BLOCK_EXCEPT_RE);
  if (!m) return null;
  const kws = parseKeywords(m[1]);
  // Every word in the phrase must be a keyword we know, or the restriction is
  // narrower than we can express and letting anything through over-claims.
  const words = m[1].toLowerCase().split(/\s+|,/).map(w => w.trim())
    .filter(w => w && w !== 'or' && w !== 'and');
  if (kws.length === 0 || words.length !== kws.length) return null;
  return { keywords: kws };
};

/**
 * 0.7.0 P6 — the reminder-text paraphrase of hexproof and shroud, which several
 * cards print instead of the keyword. "Enchanted creature can't be the target of
 * spells or abilities your opponents control" IS hexproof; the same sentence
 * without "your opponents control" is shroud. No new field — it is a plain
 * granted keyword, and every consumer already reads it.
 */
const paraphrasedKeyword = (sentence) => {
  const s = String(sentence || '');
  if (!/can'?t be the target of spells or abilities/i.test(s)) return null;
  return /your opponents control|an opponent controls/i.test(s) ? 'hexproof' : 'shroud';
};

/**
 * 0.7.0 P6 — the PARAMETER on a granted keyword, which the record now has room
 * for. `grantedKeywords: ['ward']` loses the `{2}`, and charging {0} is not
 * what the card says — which is why 0.6.3 H3 refused to grant it at all. That
 * refusal was right on the record it had; this is the record it needed.
 *
 * Read from OUTSIDE quotation marks only: a ward printed inside a granted
 * ability belongs to that ability, not to the host.
 */
const keywordParamsFrom = (tail) => {
  const out = {};
  const readable = beforeQuote(tail);
  const w = readable.match(/\bward\s*\{(\d+)\}/i);
  if (w) out.ward = parseInt(w[1], 10);
  const annihilator = [...readable.matchAll(/\bannihilator (\d+)\b/gi)].map(m => Number(m[1]));
  if (annihilator.length && annihilator.every(Number.isSafeInteger)) out.annihilator = annihilator;
  // EDHREC cluster 354 — a granted mobilize, a number or "X, where X is its
  // power" (Infantry Shield), stacked by engine/grantedKeywordTriggers.js.
  const mobilize = [...readable.matchAll(/\bmobilize (\d+|X, where X is its power)\b/gi)].map(m => /^\d+$/.test(m[1]) ? Number(m[1]) : 'power');
  if (mobilize.length) out.mobilize = mobilize;
  // EDHREC cluster 357 — a granted afflict (Cyberman Patrol, Lost Monarch of Ifnir).
  const afflict = [...readable.matchAll(/\bafflict (\d+)\b/gi)].map(m => Number(m[1]));
  if (afflict.length) out.afflict = afflict;
  // … and a granted renown (Aragorn, Hornburg Hero).
  const renown = [...readable.matchAll(/\brenown (\d+)\b/gi)].map(m => Number(m[1]));
  if (renown.length) out.renown = renown;
  // EDHREC cluster 558 — a granted toxic (Necrogen Communion's "Enchanted
  // creature has toxic 2", Prosthetic Injector): each instance adds to the
  // total (CR 702.180b), read by engine/toxic.js.
  const toxic = [...readable.matchAll(/\btoxic (\d+)\b/gi)].map(m => Number(m[1]));
  if (toxic.length) out.toxic = toxic;
  // EDHREC cluster 560 — granted rampage, poisonous, and absorb.
  const rampage = [...readable.matchAll(/\brampage (\d+)\b/gi)].map(m => Number(m[1]));
  if (rampage.length) out.rampage = rampage;
  const poisonous = [...readable.matchAll(/\bpoisonous (\d+)\b/gi)].map(m => Number(m[1]));
  if (poisonous.length) out.poisonous = poisonous;
  const absorb = [...readable.matchAll(/\babsorb (\d+)\b/gi)].map(m => Number(m[1]));
  if (absorb.length) out.absorb = absorb;
  // 0.8.2 S13 — "protection from black and from green" (the Swords): the
  // colours are carried as a parameter; targeting.js's `protectionFrom`
  // reads them off the statics map beside the printed keyword.
  const prot = readable.match(/\bprotection from (white|blue|black|red|green)((?:,? (?:and )?from (?:white|blue|black|red|green))*)/i);
  if (prot) {
    const colors = [prot[1], ...(prot[2].match(/from (white|blue|black|red|green)/gi) || []).map(s => s.replace(/^from /i, ''))]
      .map(c => c.toLowerCase());
    out.protection = [...new Set(colors)];
  }
  // EDHREC cluster 271 — a card type ("protection from creatures", "from
  // instants and from sorceries"), and Serra's Emissary's chosen one, read
  // with its source's answer where the grant is made (`grantParams`).
  const ofChosenType = /\bprotection from creatures of the chosen type\b/i;
  const typed = cardTypeProtectionsIn(readable.replace(ofChosenType, ''));
  // "Protection from Dogs" (Feline Sovereign), and from creatures of the type
  // its source chose (Riders of Gavony), not from every creature.
  if (ofChosenType.test(readable)) out.protectionChosenCreatureType = true;
  else typed.push(...protectionWordsIn(readable).map(creatureTypeWord).filter(Boolean).map(type => `creature type:${type}`));
  if (typed.length) out.protection = [...new Set([...(out.protection || []), ...typed])];
  if (CHOSEN_CARD_TYPE_PROTECTION.test(readable)) out.protectionChosenCardType = true;
  if (/\bprotection from everything\b/i.test(readable)) out.protection = ['everything'];
  // EDHREC cluster 359 — "hexproof from monocolored" (Dragonfire Blade), read by targeting.js.
  const hexFrom = hexproofQualitiesIn(readable);
  if (hexFrom.length) out.hexproofFrom = hexFrom;
  // EDHREC — Commander's Plate: "protection from each color that's not in
  // your commander's color identity". The colours are the CONTROLLER's, so
  // the flag is resolved by `attachParams` at the scan, where the seat is known.
  if (/\bprotection from each colou?r that'?s not in your commander'?s colou?r identity\b/i.test(readable)) out.protectionOutsideCommanderIdentity = true;
  return out;
};

const COLOR_WORD_OF = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };

/**
 * The attach-clause parameters for `side`'s equipment: keywordParamsFrom's
 * reading with Commander's Plate's flag resolved to the colours outside the
 * seat's commander identity — every colour when the seat has no commander,
 * as the card's ruling says.
 */
const attachParams = (tail, state, side) => {
  const params = keywordParamsFrom(tail);
  if (!params.protectionOutsideCommanderIdentity) return params;
  delete params.protectionOutsideCommanderIdentity;
  const inside = new Set((commanderIdentity(state?.[zoneKey(side, 'CommandZone')]) || []).map(l => COLOR_WORD_OF[l]));
  const outside = Object.values(COLOR_WORD_OF).filter(w => !inside.has(w));
  params.protection = [...new Set([...(params.protection || []), ...outside])];
  return params;
};

/**
 * Keep individual ward grants for their separate triggers. The maximum remains
 * available to the older targeting heuristics through keywordParams.ward.
 */
const mergeKeywordParams = (rec, params) => {
  Object.entries(params).forEach(([kw, n]) => {
    if (kw === 'annihilator') rec.annihilatorValues = [...(rec.annihilatorValues || []), ...n];
    if (kw === 'mobilize') { rec.mobilizeValues = [...(rec.mobilizeValues || []), ...n]; return; }
    if (kw === 'afflict') { rec.afflictValues = [...(rec.afflictValues || []), ...n]; return; }
    if (kw === 'renown') { rec.renownValues = [...(rec.renownValues || []), ...n]; return; }
    if (kw === 'toxic') { rec.toxicValues = [...(rec.toxicValues || []), ...n]; return; }
    if (kw === 'rampage') { rec.rampageValues = [...(rec.rampageValues || []), ...n]; return; }
    if (kw === 'poisonous') { rec.poisonousValues = [...(rec.poisonousValues || []), ...n]; return; }
    if (kw === 'absorb') { rec.absorbValues = [...(rec.absorbValues || []), ...n]; return; }
    if(kw==='lifeWard'){rec.lifeWardCosts=[...(rec.lifeWardCosts||[]),n];return;}
    if (kw === 'ward' && Number.isFinite(n)) rec.wardCosts = [...(rec.wardCosts || []), n];
    // 0.8.2 S13 — a colour LIST (protection) unions; a number (ward) maxes.
    if (Array.isArray(n)) {
      rec.keywordParams[kw] = [...new Set([...(rec.keywordParams[kw] || []), ...n])];
      return;
    }
    rec.keywordParams[kw] = Math.max(rec.keywordParams[kw] || 0, n);
  });
};

/** `kws` minus the ones this tail over-claims. */
const expressibleKeywords = (tail, kws) => {
  const bad = new Set(overclaimedKeywords(tail, kws));
  return (kws || []).filter(kw => !bad.has(kw));
};

// Class bands unlock at the permanent's paid level. Leveler and Station
// bands remain gated until their own counters/station machinery serves them.
const LEVEL_MARKER = /^(?:\{.*\}\s*:\s*Level\s+\d|LEVEL\s+\d|\d+\+\s*\|)/i;

// LEGACY SHAPE. Until 0.7.12 a double-faced card's rules text was stored as
// "[Front] <front oracle>\n\n[Back] <back oracle>" (services/scryfall.js).
// `extractCardProperties` now stores the FRONT face alone and puts the other
// face in `backRulesText`, so freshly-resolved cards never carry these markers.
// The handling stays because a SAVED MATCH persists whole card objects
// (services/matchPersistence.js) and a save written before 0.7.12 still holds
// the folded string.
//
// The marker has to come OFF the front line or it sits in front of the subject
// and defeats the anchor — that alone refused Thranduil, Sindarin Liege, an
// Elf lord, which is precisely the 0.3.0 R1 failure mode. And the BACK half
// has to be dropped: a transformed permanent carries its back face's text as
// its own rulesText (engine/transform.js swaps the fields), so a folded
// "[Back]" block is never the face on the battlefield.
const FRONT_MARKER = /^\[Front\]\s*/i;
const BACK_MARKER = /^\[Back\]/i;

/**
 * The sentences of `card` that may carry a static continuous effect, with any
 * ability-word prefix stripped and ready to be matched ANCHORED.
 *
 * Exported because scripts/coverage-report.mjs has to ask the same question
 * this module answers — `ownsStaticGrant` below is that shared answer. A
 * measure that decides for itself whether a rung owns a clause is the trap
 * PROJECT_STATE has recorded five times.
 */
/**
 * Deck D — Urborg, Tomb of Yawgmoth: "Each land is a Swamp in addition to its
 * other land types." (Yavimaya, Cradle of Growth prints the Forest twin.)
 * Returns the granted basic land type, capitalised, or null.
 */
export const landTypeGrantOf = (sentence) => {
  const t = String(sentence || '').trim().replace(/\.$/, '');
  // EDHREC cluster 132 — Stormtide Leviathan: "All lands are Islands in addition to their other types."
  const m = t.match(/^each land is an? (plains|island|swamp|mountain|forest) in addition to its other land types$/i) ||
    t.match(/^all lands are (plains|island|swamp|mountain|forest)s? in addition to their other types$/i);
  return m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : null;
};
/**
 * EDHREC — "Lands you control are every basic land type in addition to their
 * other types." (Dryad of the Ilysian Grove, Prismatic Omen): the five types,
 * on the controller's own lands only. Returns the type list or null.
 */
/**
 * EDHREC cluster 406 — "This land is every nonbasic land type." (Planar
 * Nexus, CR 205.3i's list) and "All permanents are artifacts in addition to
 * their other types." (Mycosynth Lattice).
 */
export const NONBASIC_LAND_TYPES = ['Cave', 'Desert', 'Gate', 'Lair', 'Locus', 'Mine', 'Omenpath', 'Planet', 'Power-Plant', 'Sphere', 'Tower', 'Town', "Urza's"];
export const everyNonbasicTypeOf = (sentence) => /^this land is every nonbasic land type$/i.test(String(sentence || '').trim().replace(/\.$/, ''));
export const allPermanentsArtifactsOf = (sentence) => /^all permanents are artifacts in addition to their other types$/i.test(String(sentence || '').trim().replace(/\.$/, ''));
export const ownLandsEveryTypeOf = (sentence) =>
  /^lands you control are every basic land type in addition to their other types$/i.test(String(sentence || '').trim().replace(/\.$/, ''))
    ? ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'] : null;

/**
 * EDHREC — "Creatures your opponents control enter tapped." (Authority of the
 * Consuls, Urabrask the Hidden), "Artifacts and creatures your opponents
 * control enter tapped." (Blind Obedience), "Artifacts, creatures, and lands
 * your opponents control enter tapped." (Kismet). Returns the type words, or
 * null. Lands are read but not applied: their entry has its own path.
 */
export const entersTappedTypesOf = (sentence) => {
  // EDHREC cluster 132 — "Nonbasic lands your opponents control enter tapped." (Archon of Emeria).
  if (/^nonbasic lands your opponents control enter tapped$/i.test(String(sentence || '').trim().replace(/\.$/, ''))) return ['nonbasic land'];
  // EDHREC cluster 170 — and "nonbasic lands" inside a list (Thalia, Heretic
  // Cathar: "Creatures and nonbasic lands your opponents control enter tapped").
  const m = String(sentence || '').trim().replace(/\.$/, '').match(/^((?:artifacts|creatures|enchantments|lands|nonbasic lands)(?:,? (?:and )?(?:artifacts|creatures|enchantments|lands|nonbasic lands))*) your opponents control enter tapped$/i);
  return m ? m[1].toLowerCase().replace(/nonbasic lands/g, 'nonbasic_land').replace(/\band\b/g, ',').split(/[\s,]+/).filter(Boolean)
    .map(t => t === 'nonbasic_land' ? 'nonbasic land' : t.replace(/s$/, '')) : null;
};

/** EDHREC cluster 487 — "Non-Phyrexian creatures enter tapped." -> 'phyrexian', or null. */
export const nonTypeCreaturesEnterTappedOf = (sentence) => {
  const m = String(sentence || '').trim().replace(/\.$/, '').match(/^[Nn]on-([A-Z][a-z]+) creatures enter tapped$/);
  return m ? m[1].toLowerCase() : null;
};

// The printed lines of a card, reminder text dropped — for readers whose
// sentence `staticClauses` would refuse ("during your turn" reads as a
// condition, "enter tapped" as a trigger opener).
const printedLinesIn = rememberText(text => text.replace(/\([^)]*\)/g, '').split('\n').map(s => s.trim()).filter(Boolean));
const printedLines = card => printedLinesIn(String(card?.rulesText || ''));

// The scan asks every permanent of the table for some thirty different
// sentences. `saying` (fieldTexts.js) asks each different text instead, so that
// the hundreds of tokens that print the same, or nothing, are passed over at
// once: a text with a line, as `printedLines` or as the bare text has it, that
// `reader` hears.
const inLines = reader => rememberText(text => printedLinesIn(text).some(line => reader(line)));
const inText = reader => rememberText(text => text.split('\n').some(line => reader(line)));

// EDHREC cluster 170 — "Lands you control enter untapped." (Spelunking,
// Horizon Explorer): it wins over every enters-tapped instruction, a land's
// own and an effect's "onto the battlefield tapped" alike (the controller
// orders the replacements, and applies this one last).
// EDHREC cluster 312 — and a land subtype ("Gates you control enter
// untapped.", Gond Gate): only lands of that type.
const LANDS_ENTER_UNTAPPED_RE = /^(lands|gates|deserts|caves|towns|spheres) you control enter untapped\.?$/i;
export const landsEnterUntappedServed = (sentence) => LANDS_ENTER_UNTAPPED_RE.test(String(sentence || '').trim());
export const landsEnterUntappedSource = (state, seat, card = null) => {
  let statics = null;
  const admits = line => { const m = line.match(LANDS_ENTER_UNTAPPED_RE);
    return !!m && (m[1].toLowerCase() === 'lands' || (!!card && new RegExp(`\\b${m[1].slice(0, -1)}\\b`, 'i').test(card.typeLine || ''))); };
  for (const source of state?.[zoneKey(seat, 'Battlefield')] || []) {
    if (!source || source.phasedOut || !printedLines(source).some(admits)) continue;
    if (statics === null) statics = computeStatics(state);
    if (hasLostAllAbilities(statics, source)) continue;
    return source.name;
  }
  return null;
};
// EDHREC cluster 170 — "Nonbasic lands are Mountains." (Blood Moon, Magus of
// the Moon): every nonbasic land on the battlefield is a basic-typed land that
// has lost its other abilities (CR 305.7), tapping for that type's mana.
const NONBASIC_ARE_RE = /^nonbasic lands are (mountains|islands|forests|swamps|plains)\.?$/i;
export const nonbasicLandsAreOf = (sentence) => {
  const m = String(sentence || '').trim().match(NONBASIC_ARE_RE);
  if (!m) return null;
  const word = m[1].toLowerCase();
  return { subtype: word === 'plains' ? 'Plains' : word[0].toUpperCase() + word.slice(1, -1) };
};

/** Does an OPPONENT of `seat` make `card` enter tapped? Returns the source name or null. */
export const opponentEntersTappedSource = (state, seat, card) => {
  const typeLine = String(card?.typeLine || '').toLowerCase();
  if (/\bland\b/.test(typeLine)) return null;
  let statics = null;
  for (const side of seatsOf(state)) {
    // EDHREC cluster 487 — "Non-Phyrexian creatures enter tapped." (Phyrexian
    // Censor): every seat's creatures, its controller's too, but those of the type.
    if (/\bcreature\b/.test(typeLine)) for (const source of state[zoneKey(side, 'Battlefield')] || []) {
      if (!source || source.phasedOut) continue;
      const spared = printedLines(source).map(nonTypeCreaturesEnterTappedOf).find(Boolean);
      if (!spared || new RegExp(`\\b${spared}\\b`, 'i').test(typeLine)) continue;
      if (statics === null) statics = computeStatics(state);
      if (hasLostAllAbilities(statics, source)) continue;
      return source.name;
    }
    if (side === seat) continue;
    for (const source of state[zoneKey(side, 'Battlefield')] || []) {
      if (!source || source.phasedOut) continue;
      const types = printedLines(source).map(entersTappedTypesOf).find(Boolean);
      if (!types || !types.some(t => !/\bland$/.test(t) && new RegExp(`\\b${t}\\b`).test(typeLine))) continue;
      if (statics === null) statics = computeStatics(state);
      if (hasLostAllAbilities(statics, source)) continue;
      return source.name;
    }
  }
  return null;
};

/**
 * EDHREC cluster 132 — a land's entry under an opponent's "lands … enter
 * tapped" (Kismet) or "nonbasic lands … enter tapped" (Archon of Emeria).
 * Returns the source name or null; the land entry forces it tapped (a shock
 * land's pay-2-life choice is then moot).
 */
export const opponentLandEntersTappedSource = (state, seat, land) => {
  const typeLine = String(land?.typeLine || '');
  if (!/\bland\b/i.test(typeLine)) return null;
  let statics = null;
  for (const side of seatsOf(state)) {
    if (side === seat) continue;
    for (const source of state[zoneKey(side, 'Battlefield')] || []) {
      if (!source || source.phasedOut) continue;
      const types = printedLines(source).map(entersTappedTypesOf).find(Boolean) || [];
      if (!types.some(t => t === 'land' || (t === 'nonbasic land' && !/\bbasic\b/i.test(typeLine)))) continue;
      if (statics === null) statics = computeStatics(state);
      if (hasLostAllAbilities(statics, source)) continue;
      return source.name;
    }
  }
  return null;
};

/**
 * EDHREC — "Your opponents can't cast spells during your turn." (Kutzil,
 * Malamet Exemplar) is served whole; Grand Abolisher's "During your turn, your
 * opponents can't cast spells or activate abilities of artifacts, creatures,
 * or enchantments." is served by castForbiddenBySource (the spell half) and
 * activationForbiddenBySource (the ability half, asked by validateCosts).
 * Returns 'spells' | 'spellsAndAbilities' | null.
 */
export const cantCastDuringMyTurnOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  if (/^your opponents can'?t cast spells during your turn$/i.test(s)) return 'spells';
  if (/^during your turn, your opponents can'?t cast spells or activate abilities of artifacts, creatures, or enchantments$/i.test(s)) return 'spellsAndAbilities';
  // EDHREC cluster 180 — Conqueror's Flail: only while it is attached.
  if (/^as long as this equipment is attached to a creature, your opponents can'?t cast spells during your turn$/i.test(s)) return 'spellsWhileAttached';
  return null;
};
/** EDHREC cluster 260 — Megatron, Tyrant: "Your opponents can't cast spells during combat." Any turn's combat. */
export const cantCastDuringCombatOf = (sentence) => /^your opponents can'?t cast spells during combat\.?$/i.test(String(sentence || '').trim());

/**
 * EDHREC — Drannith Magistrate: "Your opponents can't cast spells from
 * anywhere other than their hands." Read by castForbiddenBySource for every
 * cast that names where it came from; a commander cast from the command zone
 * is the case the card is played for.
 */
// EDHREC cluster 184 — Grafdigger's Cage: "Players can't cast spells from
// graveyards or libraries." Every player, those two zones.
export const cantCastFromZonesOf = (sentence) => /^players can'?t cast spells from graveyards or libraries\.?$/i.test(String(sentence || '').trim()) ? ['graveyard', 'library'] : null;
// …and "Creature cards in graveyards and libraries can't enter the
// battlefield": the source named when a live one is out (mutations.js MOVE_CARD).
const CAGE_ENTRY_RE = /^creature cards in graveyards and libraries can'?t enter the battlefield\.?$/i;
export const graveyardLibraryEntryLock = (state) => {
  let statics = null;
  for (const source of allOf(state, 'Battlefield')) {
    if (source.phasedOut || !printedLines(source).some(l => CAGE_ENTRY_RE.test(l.trim()))) continue;
    if (statics === null) statics = computeStatics(state);
    if (!hasLostAllAbilities(statics, source)) return source.name;
  }
  return null;
};
// EDHREC cluster 188 — Bruenor Battlehammer: "You may pay {0} rather than
// pay the equip cost of the first equip ability you activate each turn";
// Forge Anew: "… during each of your turns". { ownTurnOnly } or null.
const FREE_FIRST_EQUIP_RE = /^you may pay \{0\} rather than pay the equip cost of the first equip ability you activate (each turn|during each of your turns)\.?$/i;
export const freeFirstEquipOf = (line) => { const m = String(line || '').trim().match(FREE_FIRST_EQUIP_RE); return m ? { ownTurnOnly: /your turns/i.test(m[1]) } : null; };
// Equip timing is a permission for the controller, not an ability granted
// to Equipment. It survives the Equipment losing abilities if a later
// effect gives it equip, but ends when the permission's source leaves.
export const instantEquipOf = (line) => {
  const m = String(line || '').trim().match(/^(?:(during your turn|as long as it's your turn), )?you may activate equip abilities any time you could cast an instant\.?$/i);
  return m ? { ownTurnOnly: !!m[1] } : null;
};
// EDHREC cluster 553 — Kíli the Resourceful: "As long as you have an enduring
// story, you may pay {0} rather than …" (engine/storied.js).
const STORY_GATE_RE = /^as long as you have an enduring story, (.+)$/i;
const storyGated = (line, read, state, side) => { const m = String(line || '').trim().match(STORY_GATE_RE);
  return m && staticConditionHolds({ kind: 'enduringStory' }, state, side) ? read(m[1]) : null; };
export const firstEquipIsFree = (state, side) => {
  if (!state || !side || state.equipsActivatedTurn?.[side] === turnOrdinal(state)) return false;
  let statics = null;
  for (const source of state[zoneKey(side, 'Battlefield')] || []) {
    if (source.phasedOut) continue;
    const free = printedLines(source).map(line => freeFirstEquipOf(line) || storyGated(line, freeFirstEquipOf, state, side)).find(Boolean);
    if (!free || (free.ownTurnOnly && state.activePlayer !== side)) continue;
    if (statics === null) statics = computeStatics(state);
    if (!hasLostAllAbilities(statics, source)) return true;
  }
  return false;
};
// EDHREC cluster 184 — the free-cast statics (abilities.js canCastFree):
// "You may cast spells from your hand without paying their mana costs"
// (Omniscience), "You may cast Dragon spells without paying their mana costs"
// (Dracogenesis), "You may pay {0} rather than pay the mana cost for Zombie
// creature spells you cast" (Rooftop Storm). { fromHand } | { subtype, creature }.
export const freeCastStaticOf = (line) => {
  const t = String(line || '').trim();
  if (/^you may cast spells from your hand without paying their mana costs\.?$/i.test(t)) return { fromHand: true };
  const typed = t.match(/^[Yy]ou may cast ([A-Z][a-z]+) spells without paying their mana costs\.?$/);
  if (typed && creatureTypeCatalog.types.includes(typed[1])) return { subtype: typed[1] };
  const zero = t.match(/^[Yy]ou may pay \{0\} rather than pay the mana cost for ([A-Z][a-z]+) (creature )?spells you cast\.?$/);
  if (zero && creatureTypeCatalog.types.includes(zero[1])) return { subtype: zero[1], creature: !!zero[2] };
  return null;
};
export const staticFreeCastFor = (state, seat, card) => {
  if (!state || !seat || !card || /\{X\}/i.test(String(card.manaCost || ''))) return null;
  const inHand = (state[zoneKey(seat, 'Hand')] || []).some(c => c.instanceId === card.instanceId);
  let statics = null;
  // EDHREC cluster 235 — and the seat's emblems (Tamiyo, Field Researcher's).
  for (const source of [...(state[zoneKey(seat, 'Battlefield')] || []), ...quotedEmblemsOf(state, seat).map(quotedEmblemCard)]) {
    if (source.phasedOut) continue;
    for (const line of printedLines(source)) {
      const free = freeCastStaticOf(line);
      if (!free) continue;
      if (statics === null) statics = computeStatics(state);
      if (hasLostAllAbilities(statics, source)) continue;
      if (free.fromHand ? inHand : new RegExp(`\\b${free.subtype}\\b`).test(String(card.typeLine || '')) && (!free.creature || /\bcreature\b/i.test(String(card.typeLine || ''))))
        return source.name;
    }
  }
  return null;
};
// EDHREC cluster 184 — Glacial Chasm: "Creatures you control can't attack."
const OWN_CANT_ATTACK_RE = /^creatures you control can'?t attack\.?$/i;
export const cantCastOutsideHandOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  return /^your opponents can'?t cast spells from anywhere other than their hands$/i.test(s);
};

/**
 * Where `seat` would be casting `card` from, by the card's zone: 'hand' |
 * 'command' | 'graveyard' | 'exile' | 'library', or null when the card is found nowhere.
 * Every cast path that knows its zone passes it instead; this is for the
 * callers that only hold the card (canCastNow, the practice AI's candidate
 * walk, the AI validator's timing check).
 */
export const castZoneOf = (state, seat, card) => {
  const id = card?.instanceId;
  if (!id || !state) return null;
  const inZone = (key) => (state[key] || []).some(c => c?.instanceId === id);
  if (inZone(zoneKey(seat, 'Hand'))) return 'hand';
  if (commanderEntries(state[zoneKey(seat, 'CommandZone')]).some(e => e.inZone && e.commander?.instanceId === id)) return 'command';
  for (const s of seatsOf(state)) if (inZone(zoneKey(s, 'Graveyard'))) return 'graveyard';
  for (const s of seatsOf(state)) if (inZone(zoneKey(s, 'Exile'))) return 'exile';
  for (const s of seatsOf(state)) if (inZone(zoneKey(s, 'Library'))) return 'library';
  return null;
};

/**
 * The source forbidding `seat` to cast `card` right now, or null:
 *   · an opponent's "can't cast spells during your turn" static, on that
 *     opponent's turn (Kutzil; Grand Abolisher's spell half);
 *   · an opponent's Drannith Magistrate, for a cast from anywhere but the
 *     hand — `castFrom` as the cast paths stamp it ('hand' | 'command' |
 *     'graveyard' | 'exile'), or the card's own zone when the caller has
 *     none; a card found nowhere reads as a hand cast (unknown narrows —
 *     nothing is refused on a guess);
 *   · a "your opponents can't cast [noncreature] spells this turn" lock
 *     (Silence, Ranger-Captain of Eos) another seat resolved this turn,
 *     kept on `state.castLockThisTurn` until the turn changes.
 * Returns { name, controller, why: 'turn' | 'zone' | 'lock' [, scope] }.
 * A caller that names no card is asked only the first question, as before.
 */
export const castForbiddenBySource = (state, seat, card = null, castFrom = null) => {
  if (!state || !seat) return null;
  let statics = null;
  const live = (source) => {
    if (!source || source.phasedOut) return false;
    if (statics === null) statics = computeStatics(state);
    return !hasLostAllAbilities(statics, source);
  };
  const active = state.activePlayer;
  if (active && active !== seat) {
    for (const source of state[zoneKey(active, 'Battlefield')] || []) {
      const locks = printedLines(source).map(cantCastDuringMyTurnOf).filter(Boolean);
      if (!locks.length || !live(source) || locks.every(k => k === 'spellsWhileAttached') && !source.attachedTo) continue;
      return { name: source.name, controller: active, why: 'turn' };
    }
  }
  // EDHREC cluster 260 — "Your opponents can't cast spells during combat":
  // an opponent's source, in any combat step of any turn.
  if (COMBAT_STEPS.includes(normalizeStep(state.currentPhase))) {
    for (const other of seatsOf(state)) {
      if (other === seat) continue;
      for (const source of state[zoneKey(other, 'Battlefield')] || []) {
        if (!printedLines(source).some(cantCastDuringCombatOf) || !live(source)) continue;
        return { name: source.name, controller: other, why: 'combat' };
      }
    }
  }
  if (!card) return null;
  const from = castFrom || castZoneOf(state, seat, card);
  // EDHREC cluster 184 — Grafdigger's Cage binds every player.
  if (from === 'graveyard' || from === 'library') {
    for (const other of seatsOf(state)) for (const source of state[zoneKey(other, 'Battlefield')] || []) {
      if (!printedLines(source).some(l => cantCastFromZonesOf(l)?.includes(from)) || !live(source)) continue;
      return { name: source.name, controller: other, why: 'zone', scope: from };
    }
  }
  if (from && from !== 'hand') {
    for (const other of seatsOf(state)) {
      if (other === seat) continue;
      for (const source of state[zoneKey(other, 'Battlefield')] || []) {
        if (!printedLines(source).some(cantCastOutsideHandOf) || !live(source)) continue;
        return { name: source.name, controller: other, why: 'zone' };
      }
    }
    // EDHREC cluster 557 — the same restriction until another seat's next turn (Avatar's Wrath).
    const lock = (state.handOnlyCastLocks || []).find(l => l?.seat && l.seat !== seat);
    if (lock) return { name: lock.source, controller: lock.seat, why: 'zone' };
  }
  const creature = /\bcreature\b/i.test(String(card.typeLine || ''));
  for (const lock of state.castLockThisTurn || []) {
    // EDHREC cluster 109 — a SELF lock (Conduit of Worlds' "you can't cast
    // additional spells this turn") binds its own seat and nobody else;
    // Silence's binds every other seat.
    if (!lock || (lock.self ? lock.seat !== seat : lock.seat === seat)) continue;
    if (lock.scope === 'noncreature' && creature) continue;
    if (lock.scope === 'creature' && !creature) continue;
    return { name: lock.source, controller: lock.seat, why: 'lock', scope: lock.scope, ...(lock.self ? { self: true } : {}) };
  }
  // EDHREC cluster 505 — a name lock on one player (Reflector Mage).
  for (const lock of state.nameCastLocks || []) {
    if (lock?.seat !== seat || String(card.name || '').split(' // ')[0] !== lock.name) continue;
    return { name: lock.source, controller: lock.until, why: 'nameLock', cardName: lock.name };
  }
  // EDHREC cluster 155 — a lock on every player until the end of its
  // controller's next turn (Single Combat's creature and planeswalker spells).
  for (const lock of state.castLocksUntil || []) {
    const types = Array.isArray(lock?.types) ? lock.types : [];
    if (!types.some(t => t === 'noncreature' ? !creature : new RegExp(`\\b${t}\\b`, 'i').test(String(card.typeLine || '')))) continue;
    return { name: lock.source, controller: lock.seat, why: 'lock', scope: types.join(' or ') };
  }
  // EDHREC cluster 132 — the printed cast limits: a count limit binds every
  // seat, its controller's too (Archon of Emeria, Deafening Silence,
  // Ethersworn Canonist); Teferi's sorcery timing and Void Winnower's even
  // mana value bind the other seats. An X spell whose X is not chosen yet is
  // allowed while some X gives an odd mana value (the commit checks again,
  // with `xChosen`).
  const counts = state.spellsCastThisTurn?.[seat] || {};
  const artifact = /\bartifact\b/i.test(String(card.typeLine || ''));
  for (const other of seatsOf(state)) {
    for (const source of state[zoneKey(other, 'Battlefield')] || []) {
      const lines = printedLines(source);
      const limit = lines.map(castCountLimitOf).find(Boolean);
      const sorceryOnly = other !== seat && lines.some(sorceryOnlyCastOf);
      const evenLock = other !== seat && lines.some(evenManaValueCastLockOf);
      const landLock = other !== seat && !creature && lines.some(landCountCastLockOf);
      if ((!limit && !sorceryOnly && !evenLock && !landLock) || !live(source)) continue;
      if (limit) {
        const cast = limit.scope === 'spells' ? (counts.all || 0)
          : limit.scope === 'noncreature' ? (creature ? 0 : (counts.noncreature || 0))
          // EDHREC cluster 487 — a Phyrexian spell is not limited (Phyrexian Censor).
          : limit.scope === 'nonPhyrexian' ? (isPhyrexianSpell(card) ? 0 : (counts.all || 0) - (counts.phyrexian || 0))
          : (artifact ? 0 : (counts.all || 0) - (counts.artifact || 0));
        if (cast >= 1) return { name: source.name, controller: other, why: 'limit', scope: limit.scope };
      }
      if (sorceryOnly && state.currentPhase) {
        const sorceryTime = state.activePlayer === seat && isMainPhase(normalizeStep(state.currentPhase)) &&
          !(state.stack || []).length && !state.pendingResolutionCast;
        if (!sorceryTime) return { name: source.name, controller: other, why: 'sorcery' };
      }
      if (evenLock) {
        // An X is chosen only where a commit site says so (`xChosen`): an
        // xValue left on a card from an earlier cast is not this cast's X.
        const xs = (String(card.manaCost || '').match(/\{X\}/gi) || []).length;
        const mv = spellManaValue(card.xChosen ? card : { ...card, xValue: 0 });
        if (!(xs % 2 === 1 && !card.xChosen) && mv % 2 === 0) return { name: source.name, controller: other, why: 'evenMv', mv };
      }
      // EDHREC cluster 522 — Lavinia, Azorius Renegade: a noncreature spell
      // whose mana value (its X counted, CR 202.3e) is greater than the lands
      // its caster controls as it is cast. An X not chosen yet is judged at
      // X=0, the least it can be; the commit asks again with `xChosen`.
      if (landLock) {
        const mv = spellManaValue(card.xChosen ? card : { ...card, xValue: 0 });
        const lands = landsControlledBy(state, seat, statics);
        if (mv > lands) return { name: source.name, controller: other, why: 'landMv', mv, lands };
      }
    }
  }
  return null;
};

/** EDHREC cluster 522 — the lands `seat` controls, by their effective types (Lavinia's count). */
const landsControlledBy = (state, seat, statics) =>
  (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bland\b/i.test(effectiveTypeLine(c, statics))).length;

/**
 * EDHREC cluster 155 — "until the end of your next turn": a lock ends as its
 * seat's first turn begun after it was written ends (`since` is the turn
 * ordinal it was written on). Of a seat that left the game it ends as that
 * turn would have begun (CR 800.4k): `departed` (phases.js `nextTurnOf`).
 */
export const expireCastLocks = (locks, endingSeat, endingOrdinal, departed = []) =>
  (locks || []).filter(l => !(l?.seat === endingSeat && endingOrdinal > (l.since ?? -1)) && !departed.includes(l?.seat));

/** EDHREC cluster 132 — the live cast restrictions on `seat` (the model's prompt, the held-instant advice). */
export const castRestrictionsFor = (state, seat) => {
  if (!state || !seat) return [];
  const statics = computeStatics(state), out = [];
  for (const other of seatsOf(state)) for (const source of state[zoneKey(other, 'Battlefield')] || []) {
    if (source.phasedOut || hasLostAllAbilities(statics, source)) continue;
    for (const line of printedLines(source)) {
      const limit = castCountLimitOf(line);
      if (limit) out.push({ kind: 'limit', scope: limit.scope, name: source.name, controller: other });
      if (other !== seat && sorceryOnlyCastOf(line)) out.push({ kind: 'sorcery', name: source.name, controller: other });
      if (other !== seat && evenManaValueCastLockOf(line)) out.push({ kind: 'evenMv', name: source.name, controller: other });
      if (other !== seat && evenManaValueBlockLockOf(line)) out.push({ kind: 'evenBlock', name: source.name, controller: other });
      // EDHREC cluster 522 — Lavinia's lock, with the lands `seat` controls now.
      if (other !== seat && landCountCastLockOf(line)) out.push({ kind: 'landMv', name: source.name, controller: other, lands: landsControlledBy(state, seat, statics) });
    }
  }
  if ((state?.epicSpells || []).some(r => r.controller === seat)) out.push({ kind: 'epic' });
  return out;
};

/**
 * Grand Abolisher's ability half: the active player's source forbidding
 * `seat` (an opponent) to activate an ability of `source` — an artifact,
 * creature or enchantment by its effective types, wherever it is (a creature
 * card's cycling from the hand counts) — or null. Asked by validateCosts,
 * the one activation check; mana abilities are paid inside the mana solvers
 * and are not asked, recorded as a limitation.
 */
export const activationForbiddenBySource = (state, seat, source) => {
  const active = state?.activePlayer;
  if (!active || active === seat || !source) return null;
  // EDHREC cluster 132 — read from the lock stamped by computeStatics: the
  // battlefield permanents of the other seats (a card's cycling from the hand
  // is not an ability of a creature, CR 109.2).
  const lock = (computeStatics(state).get(source.instanceId)?.activationProhibitedBy || []).find(l => l.why === 'turn');
  return lock ? { name: lock.name, controller: lock.controller } : null;
};

// A mode's bullet: "• Name — text" (a Siege's chosen mode, CR 700.2).
const MODE_BULLET = /^[•·*]\s*([A-Za-z][A-Za-z'’ -]*?)\s+[—–]\s+(.+)$/;

export const staticClauses = (card) => card ? staticClausesOf(card) : [];
const staticClausesOf = rememberReads((card) => {
  // A one-shot is never ON the battlefield, so it can never be the source of a
  // continuous effect from there. computeStatics only ever scans battlefields,
  // which is why Heroic Intervention and Boros Charm were harmless in play and
  // dangerous only to the coverage report — it asks about a card, not a board.
  //
  // Asked as "has NO permanent type", never as "says instant or sorcery". An
  // Adventure prints both halves on one line — Thranduil, Sindarin Liege //
  // Silvan Rally is "Legendary Creature — Elf Noble // Sorcery — Adventure" —
  // and matching the word `sorcery` there refuses an ELF LORD, which is the
  // one regression 0.3.0 R1 exists to prevent.
  // EDHREC cluster 143 — an emblem's virtual source (quotedEmblem.js) is the
  // one non-permanent whose statics hold: it states them from the command zone.
  if (!card?.isEmblem && !PERMANENT_TYPE.test(effectiveTypeLine(card))) return [];

  const out = [];
  let gated = false;
  // EDHREC cluster 119 — a Station card's reached bands only (engine/station.js).
  liveStationText(card).split(/\n/).forEach(rawLine => {
    let line = rawLine.trim().replace(FRONT_MARKER, '');
    if (!line) return;
    // EDHREC cluster 546 — an anthem that also grants a quoted activated
    // ability (Homura's Essence): the anthem and its keyword are this scan's;
    // the quote is the granted-activation reader's (engine/grantedActivations.js).
    line = anthemWithQuoteOf(line)?.anthem || line;
    // EDHREC cluster 290 — a mode chosen as the permanent entered (a Siege's
    // "• Temur — Creatures you control get +1/+0 …"): its line is the card's
    // while that mode is the one chosen, and no other bullet is.
    const chosenLine = /^[•·*]/.test(line) && card?.chosenMode ? line.match(MODE_BULLET) : null;
    if (chosenLine && chosenLine[1].trim().toLowerCase() === String(card.chosenMode).toLowerCase()) line = chosenLine[2].trim();
    if (BACK_MARKER.test(line)) { gated = true; return; }
    if (LEVEL_MARKER.test(line)) {
      const level=isClass(card)?line.match(/:\s*Level\s+(\d+)/i):null;
      gated=level?classLevelOf(card)<Number(level[1]):true;return;
    }
    if (gated) return;
    // A bullet is one MODE of a modal spell, not a sentence the card states.
    if (/^[•·*]/.test(line)) return;

    const prefix = line.match(ABILITY_WORD_PREFIX);
    if (prefix && GATING_ABILITY_WORD.test(prefix[0])) return;
    const body = line.replace(ABILITY_WORD_PREFIX, '');
    // A trigger word opens the whole line; everything after it is the effect.
    if (TRIGGER_OPENER.test(body)) return;

    // A ':' is an activation cost, and everything after it is what you get for
    // paying — "{5}{G}{G}: Elves you control get +2/+2 …" (Elvish Warmaster).
    // Both halves are refused: the sentence that CARRIES the colon (cost and
    // effect together on one sentence) and any sentence that STARTS after it.
    // Offsets are tracked as we split rather than looked up, because a card
    // can repeat a sentence and indexOf would find the wrong copy.
    // 0.7.21 ZL — a colon INSIDE a quoted grant ("{T}: Add one mana of any
    // color", Chromatic Lantern) is not an activation cost. The colon test
    // runs over a same-length copy with the quoted text blanked, so the
    // offsets below still line up with `body`.
    const masked = body.replace(/"[^"]*"/g, (q) => `"${' '.repeat(q.length - 2)}"`);
    const colon = masked.indexOf(':');
    let offset = 0;

    body.split(/\.\s*/).forEach(raw => {
      const start = body.indexOf(raw, offset);
      offset = start + raw.length;
      const sentence = raw.trim();
      if (!sentence) return;
      if (masked.slice(start, start + raw.length).includes(':')) return;
      if (colon !== -1 && start > colon) return;
      // EDHREC cluster 540 — but the one turn-scoped anthem the scan reads (Blacksmith's Talent, level 3).
      if (NOT_A_STATIC.test(sentence) && !qualifiedGrantOf(sentence)?.ownTurn) return;
      // Every "for each" but the ones this file can compute (see the constant,
      // and 0.8.0 S5's count-scaled self-boost).
      // EDHREC cluster 61 — and Moraug's per-attack anthem, which the scan reads.
      if (FOR_EACH_ANY.test(sentence) && !FOR_EACH_OWN_COUNTER.test(sentence) && !selfCountBoostOf(sentence, card) && !PER_ATTACK_ANTHEM_RE.test(sentence) && !perSubjectCountOf(sentence) &&
        // EDHREC cluster 540 — and Kellan's count of what is attached to it.
        !sourceAttachedAnthemOf(sentence, card)) return;
      // Nobody has a team here: "Warriors your team controls" are your own.
      // "Each other Human you control gets +1/+0 and has ward {1}" is "Other Humans … have".
      out.push(sentence.replace(/\byour team controls\b/gi, 'you control').replace(/^(each other [\w ]+ you control gets [+-]\d+\/[+-]\d+) and has /i, '$1 and have '));
    });
  });
  return out;
});

// Conditional continuous grants reuse the ordinary anthem/keyword readers
// only while their printed condition holds, including abilities in a graveyard.
// EDHREC cluster 148 (review) — read once per text: the map asks every
// permanent and graveyard card each time it is built, and the grants are a
// function of the live text alone. Readers never write the records.
const CONDITIONAL_GRANTS = new Map();
const conditionalGrants = (card) => {
  const text = liveStationText(card);
  if (CONDITIONAL_GRANTS.has(text)) return CONDITIONAL_GRANTS.get(text);
  if (CONDITIONAL_GRANTS.size > 5000) CONDITIONAL_GRANTS.clear();
  const grants = readConditionalGrants(text);
  CONDITIONAL_GRANTS.set(text, grants);
  return grants;
};

const readConditionalGrants = (liveText) => {
  const out = [];
  let gated = false;
  for (const raw of liveText.split('\n')) {
    if (BACK_MARKER.test(raw) || LEVEL_MARKER.test(raw)) gated = true;
    if (gated) continue;
    // EDHREC cluster 232 — "Max speed — <static>" holds while its controller's
    // speed is 4 (engine/speed.js). Its costs, replacements and cast
    // permissions are read elsewhere, gated the same way.
    if (isMaxSpeedLine(raw)) {
      const sentence = raw.trim().replace(MAX_SPEED_PREFIX, '').replace(/\.$/, '');
      if (!TRIGGER_OPENER.test(sentence) && !sentence.includes(':') && !/^if\b|\bcosts? \{|\bcast this card\b/i.test(sentence))
        (splitSelfAndOthers(sentence) || [sentence]).forEach(one => out.push({ zone: 'Battlefield', text: one, condition: { kind: 'maxSpeed' } }));
      continue;
    }
    const text = raw.trim().replace(ABILITY_WORD_PREFIX, '').replace(/\.$/, '');
    const counter = counterAnthemOf(text);
    if(counter){out.push({zone:'Battlefield',...counter});continue;}
    const grave = text.match(/^as long as this card is in your graveyard and you control an? (Plains|Island|Swamp|Mountain|Forest), (creatures you control have [^.]+)$/i);
    if (grave) {
      out.push({ zone: 'Graveyard', text: grave[2], type: grave[1], count: 1 });
      continue;
    }
    // EDHREC cluster 123 — Corrupted (Skrelv's Hive): "As long as an
    // opponent has three or more poison counters, creatures you control with
    // toxic have lifelink."
    const corrupted = text.match(/^as long as an opponent has (one|two|three|four|five|\d+) or more poison counters, (creatures you control with toxic have [^.]+)$/i);
    if (corrupted) {
      out.push({ zone: 'Battlefield', text: corrupted[2], poisonMin: ({ one: 1, two: 2, three: 3, four: 4, five: 5 })[corrupted[1].toLowerCase()] || Number(corrupted[1]) });
      continue;
    }
    const count = text.match(/^(creatures you control (?:get|have) .+?) as long as you control (one|two|three|four|five|\d+) or more (artifacts|creatures|enchantments|lands)$/i);
    if (count) out.push({ zone: 'Battlefield', text: count[1], type: count[3].slice(0, -1),
      count: ({ one: 1, two: 2, three: 3, four: 4, five: 5 })[count[2].toLowerCase()] || Number(count[2]) });
    // EDHREC — the LEADING form of the same condition, on a quoted mana grant:
    // "As long as you control six or more lands, lands you control have '{T}:
    // Add one mana of any color.'" (The World Tree). The inner sentence is
    // what `manaGrantOf` reads once the count holds.
    const lead = text.match(/^as long as you control (one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more (artifacts|creatures|enchantments|lands), (lands you control have ".+)$/i);
    if (lead) out.push({ zone: 'Battlefield', text: lead[3], type: lead[2].slice(0, -1),
      count: ({ one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 })[lead[1].toLowerCase()] || Number(lead[1]) });
    // EDHREC cluster 148 — every other "as long as" the condition reader
    // takes (engine/staticConditions.js): a self static or an anthem, asked
    // as the map is built; Thunderfoot Baloth's self-and-others sentence as
    // its two parts. Not an Aura's or an Equipment's "enchanted/equipped
    // creature …": the attach path reads those, and "it" there would be the
    // attachment rather than the creature.
    // EDHREC cluster 358 — sentence by sentence: Elenda, Saint of Dusk prints
    // two conditions on one line.
    // "Creatures you control of the chosen type get +1/+1. As long as …, they
    // also have vigilance.": "they" are the creatures of the sentence before.
    let they = null;
    if (!count && !lead) for (const one of text.split(/\.\s+(?=[A-Z])/)) {
      const conditional = staticConditionOf(they ? one.replace(/, they (?:also )?(have|get) /i, (_, verb) => `, ${they} ${verb} `) : one);
      they = one.match(/^((?:[a-z]+ )*creatures you control(?: of the chosen type)?) (?:get|have) /i)?.[1] || null;
      if (conditional && !/^(?:enchanted|equipped|fortified)\b/i.test(conditional.sentence))
        (splitSelfAndOthers(conditional.sentence) || [conditional.sentence])
          .forEach(sentence => out.push({ zone: 'Battlefield', text: sentence, condition: conditional.condition }));
    }
  }
  return out;
};

// A text that is triggers from end to end, or empty, has none of these sentences on any card.
const mayGrant = rememberText(text => hasStationBands({ rulesText: text }) || readConditionalGrants(text).length > 0 || text.split('\n').some(raw => {
  const line = raw.trim().replace(FRONT_MARKER, '');
  return !!line && (!!anthemWithQuoteOf(line) || !TRIGGER_OPENER.test(line.replace(ABILITY_WORD_PREFIX, '')));
}));
const activeGrantSentences = (source, state, side, zone = 'Battlefield') => {
  if(zone==='Battlefield'&&source.phasedOut)return [];
  const clauses = zone === 'Battlefield' ? [...staticClauses(source)] : [];
  const field = state[zoneKey(side, 'Battlefield')] || [];
  for (const grant of conditionalGrants(source)) {
    if (grant.zone !== zone) continue;
    if (grant.condition) {
      if (staticConditionHolds(grant.condition, state, side, source)) clauses.push(grant.text);
      continue;
    }
    if(grant.counterType){
      if((normalizeCounters(source)[grant.counterType]||0)>=grant.count)clauses.push(grant.text);
      continue;
    }
    if (grant.poisonMin) {
      if (opponentsOf(state, side).some(seat => (playerCountersOf(state, seat).poison || 0) >= grant.poisonMin)) clauses.push(grant.text);
      continue;
    }
    const matching = field.filter(c => !c.phasedOut &&
      new RegExp(`\\b${grant.type}\\b`, 'i').test(effectiveTypeLine(c)));
    if (matching.length >= grant.count) clauses.push(grant.text);
  }
  return clauses;
};



/**
 * 0.7.0 P5 — the sentences of an ATTACHED permanent that may carry a static
 * grant to its host.
 *
 * `staticClauses` is the anthem path's equivalent and cannot simply be reused:
 * its `NOT_A_STATIC` refuses `\bnon-?\w+`, which would throw away
 * "Equipped creature has nonbasic landwalk", and `\bas long as\b`, which is
 * the conditional shape P6 goes on to serve on this path only. So this is a
 * SEPARATE walk with the attach path's own refusal set — but it shares every
 * constant with its sibling, so a guard added to one is a guard both can use.
 *
 * What it refuses, and why each was already refused elsewhere in this file:
 *   a colon      an activation cost — "{2}: Equipped creature gains flying
 *                until end of turn" is somebody else's rung entirely
 *   a trigger    "Whenever equipped creature attacks…" is not a static
 *   until EOT    a durational grant, not a continuous one
 *   for each     a magnitude this vocabulary cannot compute (0.6.2's rule);
 *                the OWN-counter form has no meaning on an attach clause, so
 *                unlike the anthem path there is no exception to make
 */
// 0.7.0 P6 — the ONE "for each" an attach clause can compute, and the exact
// sibling of FOR_EACH_OWN_COUNTER on the anthem path: the thing being counted
// is right there in the scan. "for each Aura and Equipment attached to it"
// counts what is attached to the HOST, which the attach loop already holds.
// Thran Power Suit and Strong Back are the two in the corpus. Every other "for
// each" stays refused — P5's whole point.
const FOR_EACH_ATTACHED = /\bfor each aura and equipment attached to it\b/i;

const attachClauses = (card) => {
  const out = [];
  // 0.7.12 — this sibling stripped FRONT_MARKER and never tested BACK_MARKER,
  // so on the legacy folded shape the BACK face's grant reached the host: a
  // double-faced Equipment reading "[Front] Equipped creature gets +1/+1." /
  // "[Back] Equipped creature gets +5/+5." handed out +6/+6. `staticClauses`
  // above has always gated it; this one is the hole that made "exactly one
  // module knows the format" false.
  let gated = false;
  String(card?.rulesText || '').split(/\n/).forEach(rawLine => {
    if (gated) return;
    const line = rawLine.trim().replace(FRONT_MARKER, '');
    if (BACK_MARKER.test(line)) { gated = true; return; }
    // 0.7.21 ZH — a colon INSIDE a quoted grant ("{T}: Add {C}", Imprisoned in
    // the Moon) is not the cost colon this gate is looking for; the sentence
    // around it is a static. Colons outside quotes still mark an activated
    // ability and refuse the line, exactly as before.
    if (!line || line.replace(/"[^"]*"/g, '""').includes(':')) return;
    const body = line.replace(ABILITY_WORD_PREFIX, '');
    if (TRIGGER_OPENER.test(body)) return;
    body.split(/\.\s*/).forEach(raw => {
      const sentence = raw.trim().replace(/^\(+/, '');
      if (!sentence) return;
      if (TRIGGER_OPENER.test(sentence)) return;
      // A duration inside the ability it grants ("gets +2/+1 and has "{R}: This
      // creature gains trample until end of turn."", Deviant Glee) is that ability's.
      if (/until end of turn|until your next turn/i.test(sentence.replace(/"[^"]*(?:"|$)/g, '""'))) return;
      if (FOR_EACH_ANY.test(sentence) && !FOR_EACH_ATTACHED.test(sentence) && !attachForEachOf(sentence)?.count) return;
      out.push(sentence);
    });
  });
  return out;
};

/**
 * 0.7.0 P6 — the statics record, widened, and the one place its shape is
 * written down.
 *
 * Until P6 it was `{ powerDelta, toughnessDelta, grantedKeywords: [] }` — a flat
 * list of bare keyword strings with nowhere to put a COST or a CONDITION. That
 * was the ceiling on the whole attach family, and the reason `ward` and
 * `hexproof from` were refused rather than served: `grantedKeywords: ['ward']`
 * loses the `{2}`, and charging {0} is not what the card says (0.6.3 H3/H4
 * decided that, correctly, on the record it had).
 *
 * Three fields, each with exactly one consumer, each read through a shared
 * answer so the game and the report cannot disagree:
 *
 *   keywordParams.ward   a number. `wardCost` reads it; MAX of the granted and
 *                        the printed, never the sum — see the note at its use.
 *   addedTypes           type words added to the host's type line, read
 *                        DERIVED through `effectiveTypeLine`, never stamped.
 *   blockExcept          the only blocking restriction this vocabulary can
 *                        express: "can't be blocked except by creatures with
 *                        <keyword>", read by combat's block-legality check.
 */
/**
 * 0.7.0 P6 — "As long as equipped/enchanted creature is X, …".
 *
 * A CLOSED vocabulary, built from measurement across the corpus exactly the way
 * `GATING_ABILITY_WORD` was. An unrecognised condition grants NOTHING — the same
 * contract `hasCostModifier` gives an unrecognised affinity noun, and the reason
 * this pattern is safe to add on the attach path when `NOT_A_STATIC` still
 * refuses `as long as` on the ANTHEM path. That refusal is load-bearing: it is
 * what stops Jor Kadeen handing out +3/+0 in a shipped precon with none of the
 * three artifacts it names, and P6 does not touch it.
 *
 * Each entry answers from the HOST and the board, both of which the attach loop
 * already has in scope.
 */
const HOST_CONDITIONS = [
  {
    re: /^is legendary$/i,
    holds: (host) => /\blegendary\b/i.test(host.typeLine || '')
  },
  {
    re: /^is (white|blue|black|red|green)$/i,
    // A token's colour and one an effect gave it count too (CR 105.2, 202.2).
    holds: (host, _state, m, statics) => cardColors(host, statics).has(m[1].toLowerCase())
  },
  // EDHREC cluster 333 — "As long as equipped creature is attacking" (The Masamune).
  { re: /^is attacking$/i, holds: (host) => !!host.attacking },
  {
    re: /^is attacking alone$/i,
    holds: (host, state) => {
      const attackers = allOf(state, 'Battlefield').filter(c => c.attacking);
      return attackers.length === 1 && attackers[0].instanceId === host.instanceId;
    }
  }
];

const COLOR_WORDS = ['white', 'blue', 'black', 'red', 'green'];

// "As long as equipped creature is legendary, it has hexproof."
// "As long as enchanted creature is green, it gets +1/+1 and has vigilance."
const COND_ATTACH =
  /^as long as (equipped|enchanted) creature ([^,]+),\s*(?:it|they)\s+(.+)$/i;

// EDHREC cluster 354 — a condition on the attachment's CONTROLLER ahead of the
// grant: "As long as you have 30 or more life, equipped creature gets +5/+5
// and has indestructible and …" (Caduceus, Staff of Hermes), read through the
// static-condition vocabulary (staticConditions.js). A condition about the
// permanent itself is not this shape. {condition, sentence} or null.
export const attachControllerConditionOf = (sentence) => {
  const m = String(sentence || '').trim().replace(/[‘’]/g, "'").match(/^as long as (.+?), ((?:equipped|enchanted) creature\b.+)$/i);
  if (!m || /^(?:equipped|enchanted) creature\b/i.test(m[1])) return null;
  const condition = readStaticCondition(m[1]);
  return condition && !/^self/.test(condition.kind) ? { condition, sentence: m[2] } : null;
};

// EDHREC cluster 354 — the quoted prevention a host is given ("has
// indestructible and "Prevent all damage that would be dealt to this
// creature."", Caduceus): a damage replacement on the host (replacements.js).
const HOST_PREVENT_ALL_QUOTE = /"prevent all damage that would be dealt to this creature\.?"?/i;
export const hostPreventionQuote = (quote) => /^prevent all damage that would be dealt to this creature\.?$/i.test(String(quote || '').trim());

// EDHREC cluster 354 — "…, and is a black Zombie" (Nim Deathmantle): the
// host's colour and creature type SET, its card types kept (no "in addition
// to its other types", no ability loss). {colors, subtypes} or null.
const SET_COLOR_WORDS = '(?:white|blue|black|red|green)';
export const attachSetOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  if (!/^(?:equipped|enchanted) creature\b/i.test(s) || /\bloses\b|in addition to/i.test(s)) return null;
  const m = s.match(new RegExp(`(?:^|,? and |, )is an? ((?:${SET_COLOR_WORDS}(?: and ${SET_COLOR_WORDS})? )?)([A-Z][a-z]+)$`));
  if (!m || !creatureTypeCatalog.types.includes(m[2])) return null;
  return { colors: (m[1].match(new RegExp(SET_COLOR_WORDS, 'gi')) || []).map(w => w.toLowerCase()), subtypes: [m[2]] };
};

/**
 * 0.7.0 P6 — the sentences the attach scan should act on for `source`, which is
 * `attachClauses` plus one synthetic sentence per CONDITIONAL clause whose
 * condition currently holds.
 *
 * Normalising the conditional back into the plain shape — "As long as enchanted
 * creature is green, it gets +1/+1 and has vigilance" becomes "enchanted
 * creature gets +1/+1 and has vigilance" — is what keeps ONE grant vocabulary.
 * The three arms below read the same sentences whether the card printed a
 * condition or not, so a shape they can express conditionally is exactly the
 * set they can express unconditionally, and neither can drift from the other.
 *
 * A condition this vocabulary does not recognise emits NOTHING: the sentence is
 * dropped, not converted, so the grant simply does not happen.
 */
// EDHREC cluster 223 — the virtual attachment sources of this field's soulbond
// pairs: for each paired creature with a pair grant, one source "attached" to
// it carrying the grant sentences in the attachment form.
const pairGrantSources = (field) => (field || []).flatMap(source => {
  if (!source?.pairedWith || source.phasedOut) return [];
  const partner = field.find(c => c.instanceId === source.pairedWith.id && (c.enteredAt ?? null) === (source.pairedWith.enteredAt ?? null) &&
    c.pairedWith?.id === source.instanceId && !c.phasedOut);
  if (!partner) return [];
  const sentences = String(source.rulesText || '').split('\n').map(pairGrantSentence).filter(Boolean);
  if (!sentences.length) return [];
  const text = sentences.join('\n');
  return [source, partner].map((host, i) => ({ ...source, instanceId: `${source.instanceId}#pair${i}`, attachedTo: host.instanceId,
    rulesText: text, keywords: [], pairGrantOf: source.instanceId }));
});

// EDHREC cluster 513 — a trailing combat condition: "Equipped creature has
// first strike as long as it's blocking or blocked by a Goblin or Orc." (Sting,
// the Glinting Dagger). Each word must name a creature type. {subject, rest, types} or null.
export const combatTypeGrantOf = (sentence) => {
  const m = String(sentence || '').trim().replace(/\.$/, '').match(/^(equipped|enchanted) creature (.+?) as long as it['’]s blocking or blocked by an? (\w+(?: or \w+)*)$/i);
  const types = m ? m[3].split(/ or /i).map(w => creatureTypeCatalog.types.find(t => t.toLowerCase() === w.toLowerCase())) : null;
  return types?.every(Boolean) ? { subject: m[1].toLowerCase(), rest: m[2], types } : null;
};
// …read off the live combat: a creature still blocking the host, or an attacker
// the host still blocks (CR 509.1h, 506.4), of a named type; a changeling is
// every type. The damage step's statics read it as the step begins (CR 510.4).
const combatTypeConditionHolds = (host, state, types, statics = null) => {
  const field = allOf(state, 'Battlefield').filter(c => !c.phasedOut);
  const blockers = host.attacking ? field.filter(c => c.blocking && (host.blockedBy || []).includes(c.instanceId)) : [];
  const attackers = host.blocking ? field.filter(c => c.attacking && ((c.blockedBy || []).includes(host.instanceId) || c.instanceId === host.blocking)) : [];
  return [...blockers, ...attackers].some(c => creatureTypeNames(c, statics).some(t => types.includes(t)));
};

// EDHREC cluster 555 — "Enchanted creature gets -2/-2. It gets -5/-5 instead
// as long as you've completed a dungeon." (Precipitous Drop): the second
// sentence replaces the first's P/T while its controller's condition holds;
// either way it is no sentence of its own.
const withInsteadPT = (source, host, state, statics, sentences) => sentences.reduce((out, sentence) => {
  const said = furtherAttachOf(sentence);
  const base = said && out.length ? out[out.length - 1].match(said.instead ? /^(equipped|enchanted) creature gets ([+-]\d+)\/([+-]\d+)$/i : /^(equipped|enchanted) creature\b/i) : null;
  if (!base) return [...out, sentence];
  if (!said.holds(host, state, source, statics)) return out;
  return [...(said.instead ? out.slice(0, -1) : out), `${base[1]} creature ${said.rest}`];
}, []);
// What a sentence behind the first says of the same host: "It gets -6/-0 instead as long as its controller has
// seven or more cards in their graveyard." (So Tiny), "If it's a Warrior, it gets +2/+1 instead." (Relic Axe), "As
// long as it's red, it has trample." (Tenza, Godo's Maul), "It gets an additional +0/+2 and has deathtouch as long
// as …" (Groom's Finery): {instead, rest, holds}, or null. Read once per sentence.
const FURTHER = new Map();
const furtherAttachOf = (sentence) => {
  if (!FURTHER.has(sentence)) { if (FURTHER.size > 5000) FURTHER.clear(); FURTHER.set(sentence, readFurtherAttach(sentence)); }
  return FURTHER.get(sentence);
};
const readFurtherAttach = (sentence) => {
  const s = String(sentence || '').trim().replace(/[‘’]/g, "'");
  const of = (instead, rest, holds) => (holds ? { instead, rest: rest.replace(/^gets an additional /i, 'gets '), holds } : null);
  let m = s.match(/^it (gets [+-]\d+\/[+-]\d+) instead as long as (.+)$/i);
  if (m) return of(true, m[1], attachmentConditionOf(m[2]));
  m = s.match(/^if it's (?:an? )?([a-z]+), it (gets [+-]\d+\/[+-]\d+) instead$/i);
  if (m) return of(true, m[2], hostIsOf(m[1]));
  m = s.match(/^as long as it's (?:an? )?([a-z]+), it ((?:gets an additional|has) .+)$/i);
  if (m) return of(false, m[2], hostIsOf(m[1]));
  m = s.match(/^it (gets an additional [+-]\d+\/[+-]\d+(?: and has [^,.]+?)?) as long as (.+)$/i);
  return m ? of(false, m[1], attachmentConditionOf(m[2])) : null;
};
const attachmentConditionOf = (text) => {
  const COUNT = { five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const grave = text.match(/^(its controller|an opponent) has (five|six|seven|eight|nine|ten) or more cards in their graveyard$/i);
  if (grave) return (host, state, source) => (/^its/i.test(grave[1]) ? [seatOfPermanent(state, host.instanceId)] : opponentsOf(state, seatOfPermanent(state, source.instanceId)))
    .some(seat => (state[zoneKey(seat, 'Graveyard')] || []).length >= COUNT[grave[2].toLowerCase()]);
  const named = text.match(/^an Equipment named (.+) is attached to a creature you control$/i)?.[1];
  if (named) return (host, state, source) => {
    const mine = (state[zoneKey(seatOfPermanent(state, source.instanceId), 'Battlefield')] || []).filter(c => !c.phasedOut);
    return allOf(state, 'Battlefield').some(e => !e.phasedOut && e.name === named && mine.some(c => c.instanceId === e.attachedTo));
  };
  const condition = readStaticCondition(text);
  return condition && !/^self/.test(condition.kind) ? (host, state, source) => staticConditionHolds(condition, state, seatOfPermanent(state, source.instanceId), source) : null;
};
// "Enchanted creature gets +2/+2 as long as it's a Vampire. Otherwise, it gets
// -2/-2." (Gift of Fangs, Serra's Boon, Tahngarth's Rage): what it says about
// the host is asked of the host as it is now. {subject, rest, is} or null.
export const hostIsGrantOf = (sentence) => {
  const m = String(sentence || '').trim().replace(/[‘’]/g, "'").match(/^(equipped|enchanted) creature (gets [+-]\d+\/[+-]\d+) as long as it's (?:an? )?([a-z]+)$/i);
  const is = m && hostIsOf(m[3]);
  return is && { subject: m[1], rest: m[2], is };
};
export const hostIsOf = (said) => {
  const word = said.toLowerCase(), type = creatureTypeCatalog.types.find(t => t.toLowerCase() === word);
  return type ? (host, statics) => creatureTypeNames(host, statics).includes(type)
    : COLOR_WORDS.includes(word) ? (host, statics) => cardColors(host, statics).has(word)
      : word === 'attacking' ? host => !!host.attacking
        : ['legendary', 'enchantment', 'artifact'].includes(word) ? (host, statics) => new RegExp(`\\b${word}\\b`, 'i').test(effectiveTypeLine(host, statics)) : null;
};
const OTHERWISE_PT = /^otherwise, it (gets [+-]\d+\/[+-]\d+)$/i;
const withHostIs = (host, statics, sentences) => sentences.flatMap((sentence, i) => {
  const before = /^otherwise, /i.test(sentence) ? hostIsGrantOf(sentences[i - 1]) : null, grant = before || hostIsGrantOf(sentence);
  if (!grant) return /^otherwise, /i.test(sentence) ? [] : [sentence];
  const rest = before ? sentence.match(OTHERWISE_PT)?.[1] : grant.rest;
  return rest && grant.is(host, statics) === !before ? [`${grant.subject} creature ${rest}`] : [];
});
const attachGrantSentences = (source, host, state, statics = null) => {
  const out = [];
  withHostIs(host, statics, withInsteadPT(source, host, state, statics, attachClauses(source))).forEach(sentence => {
    const combatTyped = combatTypeGrantOf(sentence);
    if (combatTyped) { if (combatTypeConditionHolds(host, state, combatTyped.types, statics)) out.push(`${combatTyped.subject} creature ${combatTyped.rest}`); return; }
    // EDHREC cluster 305 — "During your turn, equipped creature has hexproof and
    // can't be blocked" (Bilbo's Ring): its controller's turn.
    const during = sentence.match(/^during your turn, (equipped|enchanted) creature (.+)$/i);
    if (during) { if (state?.activePlayer && state.activePlayer === seatOfPermanent(state, source.instanceId)) out.push(`${during[1]} creature ${during[2]}`); return; }
    // EDHREC cluster 305 — a trailing condition: "Equipped creature gets +3/+0 as long as it's legendary." (Toralf's Hammer).
    const trailing = sentence.match(/^(equipped|enchanted) creature (.+?) as long as it['’]s (legendary)$/i);
    if (trailing) { if (/\blegendary\b/i.test(effectiveTypeLine(host))) out.push(`${trailing[1]} creature ${trailing[2]}`); return; }
    // "… gets +2/+2 as long as an opponent controls a black permanent": asked
    // for the controller, and what is not read grants nothing.
    const lastly = !/"/.test(sentence) && sentence.match(/^((?:equipped|enchanted) creature .+?) as long as (.+)$/i);
    if (lastly) {
      const condition = /^(?:it|its|he|she|they)\b/i.test(lastly[2]) ? null : readStaticCondition(lastly[2]);
      if (condition && !/^self/.test(condition.kind) && staticConditionHolds(condition, state, seatOfPermanent(state, source.instanceId), source)) out.push(lastly[1]);
      return;
    }
    const controlled = /^as long as /i.test(sentence) && !COND_ATTACH.test(sentence) ? attachControllerConditionOf(sentence) : null;
    if (controlled) { if (staticConditionHolds(controlled.condition, state, seatOfPermanent(state, source.instanceId), source)) out.push(controlled.sentence); return; }
    const cond = sentence.match(COND_ATTACH);
    if (!cond) { out.push(sentence); return; }
    const entry = HOST_CONDITIONS
      .map(c => ({ c, m: cond[2].trim().match(c.re) }))
      .find(x => x.m);
    if (!entry) return;                         // unreadable condition: grant nothing
    if (!entry.c.holds(host, state, entry.m, statics)) return;
    // EDHREC cluster 333 — The Masamune's "… and must be blocked if able" is
    // the block requirement engine/blockRequirements.js reads off the Equipment.
    const rest = /^equipped$/i.test(cond[1]) && /^is attacking$/i.test(cond[2].trim()) ? cond[3].replace(/\s+and must be blocked if able(?=\.?$)/i, '') : cond[3];
    out.push(`${cond[1]} creature ${rest}`);
  });
  return out;
};

const EMPTY_STATICS = () => ({
  powerDelta: 0, toughnessDelta: 0, grantedKeywords: [],
  // 0.7.12 Z7 — `removedTypes` is the symmetric operation to `addedTypes`, in
  // the same record, read through the same derived function
  // (`effectiveTypeLine`). See `selfTypeChange` below for what fills it and why
  // it is deliberately the narrowest possible thing.
  keywordParams: {}, addedTypes: [], removedTypes: [], blockExcept: null,
  // 0.7.21 ZH — a TRANSFORM Aura (Imprisoned in the Moon, Darksteel Mutation,
  // Song of the Dryads, Kenrith's Transformation, Witness Protection, Lignify):
  // the host loses every ability it has (`losesAbilities`), wears a new type
  // line whole (`typeLineOverride`, read by effectiveTypeLine ahead of the
  // add/remove lists), and may tap for one colour the Aura grants
  // (`manaGrant`). Base P/T rides the CDA fields already here.
  losesAbilities: false, typeLineOverride: null, manaGrant: null,
  // 0.7.21 ZL — Chromatic Lantern's board-wide grant, stamped on each land.
  manaGrantAny: false,
  // EDHREC — quoted mana abilities GRANTED to this permanent by a static on
  // its controller's side ("Creatures you control have '{T}: Add one mana of
  // any color.'"), each carried as the oracle line it quotes; getManaProduction
  // reads them as lines of this permanent. See `manaGrantOf`.
  manaGrants: [],
  // 0.8.2 S13 — Wild Growth / Utopia Sprawl / Overgrowth: extra mana this
  // permanent's own taps produce, a bundle by colour letter, or null.
  manaBonus: null
});

export const activationHasteServed = sentence => /^you may activate abilities of creatures you control as though those creatures had haste\.?$/i.test(String(sentence || '').trim());

// 0.7.21 ZL — "Lands you control have '{T}: Add one mana of any color.'"
// (Chromatic Lantern, rank 80 in the play-rate corpus and scored dead).
const LANDS_ANY_COLOR_RE = /^lands you control have "\{T\}: Add one mana of any color\.?"?$/i;
export const landsManaGrantServed = (sentence) => LANDS_ANY_COLOR_RE.test(String(sentence || '').trim());

// EDHREC — a quoted MANA ability granted to a class of this side's
// permanents, the general form of ZL's Chromatic Lantern: "Creatures you
// control have '{T}: Add one mana of any color.'" (Cryptolith Rite, Enduring
// Vitality), "Tokens you control have '{T}: Add {G}.'" (Jaheira), "Treasures
// you control have '{T}, Sacrifice this artifact: Add two mana of any one
// color.'" (Goldspan Dragon), "Each creature you control with a counter on it
// has '{T}: Add {G}.'" (Rishkar) and, through conditionalGrants, The World
// Tree's "lands you control have …" under six lands. The quoted line is
// carried VERBATIM and stamped on each matching permanent (`manaGrants`),
// where getManaProduction reads it as one more oracle line of that permanent
// — so the solver on both sides, the float path and the practice planner see
// it without learning a new vocabulary. Only a "{T}[, Sacrifice this
// artifact]: Add …" line is claimed; any other quote stays refused. The
// sentence reaches here split on ". ", so its closing period and quote are
// routinely gone — tolerated, as the ZL regex tolerates them.
// EDHREC cluster 143 — and "creature tokens" (Insidious Roots, Springleaf
// Parade), "Foods" (Night of the Sweets' Revenge), "each land and Ally"
// (Great Divide Guide).
// EDHREC cluster 143 — and a basic land type ("Swamps you control have
// "{T}: Add {B}{B}{B}{B}."", Liliana of the Dark Realms' emblem).
const MANA_GRANT_RE = /^(?:(creature tokens|creatures|tokens|treasures|foods|lands|swamps|forests|islands|mountains|plains) you control have|each creature you control with a counter on it has|each (land and ally) you control has)\s+"(\{T\}(?:, sacrifice this artifact)?: add [^"]+?)\.?"?$/i;
// EDHREC cluster 335 — a creature type's: "Sliver creatures you control have
// …" (Manaweft Sliver), and every player's "All Slivers have …" (Gemhide Sliver).
const TYPED_MANA_GRANT_RE = /^(?:[Aa]ll ([A-Z][a-z]+)s|([A-Z][a-z]+) creatures you control) have\s+"(\{T\}: [Aa]dd [^"]+?)\.?"?$/;
// EDHREC cluster 373 — the bare plural ("Elves you control have …", Tyvar
// Kell and Joraga Treespeaker; "Eldrazi you control have …", Path of
// Annihilation) and two types ("Each Fungus and Saproling you control has …",
// Brightcap Badger); each word must name a creature type.
const PLURAL_MANA_GRANT_RE = /^([A-Z][a-z]+) you control have\s+"(\{T\}: [Aa]dd [^"]+?)\.?"?$/;
const PAIR_MANA_GRANT_RE = /^Each ([A-Z][a-z]+) and ([A-Z][a-z]+) you control has\s+"(\{T\}: [Aa]dd [^"]+?)\.?"?$/;
const NARROW_MANA_GRANT_RE = /^(other )?(legendary )?creatures you control have (?:[a-z][a-z ,]* and )?"(\{T\}: [Aa]dd [^"]+?)\.?"?$/i;
const creatureTypeWord = word => singularCandidates(String(word || '').toLowerCase()).find(c => CREATURE_TYPES_LOWER.has(c)) || null;
export const manaGrantOf = (sentence) => {
  const typed = String(sentence || '').trim().match(TYPED_MANA_GRANT_RE);
  if (typed) return { subject: typed[1] ? 'typeAll' : 'typeOwn', type: (typed[1] || typed[2]).toLowerCase(), line: `${typed[3].replace(/\s+/g, ' ')}.` };
  const plural = String(sentence || '').trim().match(PLURAL_MANA_GRANT_RE), pluralType = plural && creatureTypeWord(plural[1]);
  if (pluralType) return { subject: 'typeOwn', type: pluralType, line: `${plural[2].replace(/\s+/g, ' ')}.` };
  const pair = String(sentence || '').trim().match(PAIR_MANA_GRANT_RE), pairTypes = pair && [creatureTypeWord(pair[1]), creatureTypeWord(pair[2])];
  if (pairTypes && pairTypes.every(Boolean)) return { subject: 'typeOwn', types: pairTypes, line: `${pair[3].replace(/\s+/g, ' ')}.` };
  // "Other legendary creatures you control have vigilance and "{T}: Add …""
  // (Esika): the keywords are the anthem path's.
  const narrow = String(sentence || '').trim().match(NARROW_MANA_GRANT_RE);
  if (narrow) return { subject: 'creatures', ...(narrow[1] ? { other: true } : {}), ...(narrow[2] ? { legendary: true } : {}), line: `${narrow[3].replace(/\s+/g, ' ')}.` };
  const m = String(sentence || '').trim().match(MANA_GRANT_RE);
  if (!m) return null;
  return { subject: (m[1] || m[2]) ? (m[1] || m[2]).toLowerCase() : 'creatureWithCounter', line: `${m[3].replace(/\s+/g, ' ')}.` };
};
// The whole quoted ability that `line` begins: what follows its first sentence ("Spend this mana only to cast a
// creature spell.", Clement) is part of what is lent (CR 106.6). Read once for each text.
const wholeQuotes = new Map();
const wholeManaLine = (source, line) => {
  const text = String(source?.rulesText || ''), key = `${line}\n${text}`;
  if (!wholeQuotes.has(key)) {
    if (wholeQuotes.size > 5000) wholeQuotes.clear();
    wholeQuotes.set(key, [...text.replace(/[“”]/g, '"').matchAll(/"([^"]+)"/g)].map(m => m[1].replace(/\s+/g, ' ').trim()).find(q => q.startsWith(`${line} `)) || line);
  }
  return wholeQuotes.get(key);
};
const CARD_TYPE_WORD = /^(?:artifact|enchantment|land|legendary)$/;
const manaGrantSubjectMatches = (subject, target, statics = null) => {
  if (!target || target.phasedOut) return false;
  const tl = effectiveTypeLine(target, statics).toLowerCase();
  switch (subject) {
    case 'creatures': return tl.includes('creature');
    case 'creature tokens': return !!target.isToken && tl.includes('creature');
    case 'tokens': return !!target.isToken;
    case 'treasures': return /\btreasure\b/.test(tl);
    case 'foods': return /\bfood\b/.test(tl);
    case 'lands': return /\bland\b/.test(tl);
    case 'land and ally': return /\bland\b/.test(tl) || /\bally\b/.test(tl);
    case 'swamps': case 'forests': case 'islands': case 'mountains':
      return new RegExp(`\\b${subject.slice(0, -1)}\\b`).test(tl);
    case 'plains': return /\bplains\b/.test(tl);
    case 'creatureWithCounter': return tl.includes('creature') && Object.values(normalizeCounters(target)).some(n => n > 0);
    default: return false;
  }
};

// EDHREC cluster 143 — does an ability `source` grants survive the
// receiver's loss of abilities? A loss that removes only printed abilities (a
// basic land type set, CR 305.7) never removes a grant; any other loss
// removes the grants older than it (CR 613.7, layer 6 in timestamp order),
// and a loss with no timestamp (a control lock) removes them all.
const grantSurvivesLoss = (rec, source) => {
  if (!rec?.losesAbilities) return true;
  const sources = rec.abilityLossSources || [];
  if (sources.length > 0 && sources.every(id => rec.printedAbilityLossSources?.includes(id))) return true;
  return effectTimestamp(source) > (rec.abilityLossAt ?? Infinity);
};

// EDHREC cluster 143 — an emblem's static (quotedEmblem.js), read off its
// virtual source by the two readers it reaches: a keyword grant to a class of
// its controller's permanents (the GRANT_RE path, every word of the predicate
// a keyword) and a quoted mana grant (manaGrantOf).
export const emblemStaticServed = (text) => {
  const sentence = String(text || '').trim().replace(/\.$/, '');
  if (/"/.test(sentence)) return !!manaGrantOf(sentence);
  const g = sentence.match(GRANT_RE);
  if (!g || g[1] || conditionalTail(g[4]) || g[0].length !== sentence.length) return false;
  const kws = expressibleKeywords(g[4], parseKeywords(g[4]));
  if (!kws.length || Object.keys(keywordParamsFrom(g[4])).length) return false;
  const rest = kws.reduce((r, kw) => r.replace(new RegExp(`\\b${escapeRe(kw)}\\b`), ''), g[4].toLowerCase());
  if (rest.replace(/,|\band\b|\s/g, '')) return false;
  const headNoun = (g[3] || '').toLowerCase();
  const broad = /^(creatures?|permanents?)$/.test(headNoun);
  return expressibleSubject(subtypeWords(((g[2] || '') + (broad ? '' : ` ${headNoun}`)).trim()));
};

// EDHREC cluster 143 — a mana ability an Aura or Equipment gives its
// permanent: "Equipped creature has "{T}: Add one mana of any color.""
// (Paradise Mantle), "Enchanted land has "{T}: Add one mana of any color.""
// (Abundant Growth). The host's own production reads it (manaGrants).
export const attachedManaGrantOf = (sentence) => {
  const m = String(sentence || '').trim().replace(/[“”]/g, '"').match(/^(?:equipped|enchanted) (creature|land|permanent) has "(\{T\}: add [^"]+?)\.?"\.?$/i);
  return m ? { host: m[1].toLowerCase(), line: `${m[2].replace(/\s+/g, ' ')}.` } : null;
};

// ---------------------------------------------------------------------------
// 0.7.21 ZH — transform Auras (CR 613 layers 4, 6 and 7b)
//
// Reported live: Dr. Eggman wearing Imprisoned in the Moon ("Enchanted
// permanent is a colorless land with '{T}: Add {C}' and loses all other card
// types and abilities") still fired its end-step trigger every turn. Nothing
// in the engine could say that a permanent had LOST an ability: the statics
// layer only ever added. This reader turns the printed sentence into one
// record the consumers already have seams for — effectiveTypeLine for the
// type, getStats for the base P/T, hasKeywordWithStatics for the keywords,
// getManaProduction for the granted tap, and the event bus / activation gates
// for "has no abilities".
//
// Closed vocabulary, as always: a sentence this cannot read returns null and
// the Aura's clause stays honestly unparsed. The one inference is CR 305.7 —
// "is a colorless Forest land" (Song of the Dryads) loses its abilities
// whether or not the card says so, and gains the Forest's tap.
// ---------------------------------------------------------------------------
const TRANSFORM_COLOR_WORD = /^(?:colorless|white|blue|black|red|green|and)$/i;
const BASIC_LAND_MANA = { forest: 'G', island: 'U', swamp: 'B', mountain: 'R', plains: 'W' };
const LOSES_ABILITIES_RE =
  /\bloses all (?:other )?(?:card types(?:,| and) (?:creature types(?:,| and) )?)?abilities\b|\bloses all (?:other )?abilities\b/i;

// A new card type or subtype leaves the supertypes alone (CR 205.4b): a basic
// Forest under Song of the Dryads is still basic, a legendary creature turned
// into an Elk still legendary.
const withPrintedSupertypes = (host, line) => [...(String(host?.typeLine || '').split(/[—–]/)[0].match(/\b(?:basic|legendary|snow|world)\b/gi) || []), line].join(' ');
// "Nonbasic lands are Mountains": the land types are replaced, while the card
// types, the supertypes and every other subtype stay (CR 305.7).
const withLandType = (land, subtype) => {
  const [head, tail = ''] = String(land.typeLine || '').split(/\s*[—–]\s*/);
  const others = tail.split(/\s+/).filter(t => t && ![...NONBASIC_LAND_TYPES, ...Object.keys(BASIC_LAND_MANA)].some(l => l.toLowerCase() === t.toLowerCase()));
  return `${head.trim()} — ${[subtype, ...others].join(' ')}`;
};

// A land that becomes "a colorless land" keeps the subtypes that belong to a
// land (CR 205.1a): a Forest under Imprisoned in the Moon is still a Forest,
// Dryad Arbor no longer a Dryad.
const withOwnLandTypes = (host, line) => {
  const kept = String(host?.typeLine || '').split(/\s*[—–]\s*/)[1]?.split(/\s+/)
    .filter(t => [...NONBASIC_LAND_TYPES, ...Object.keys(BASIC_LAND_MANA)].some(l => l.toLowerCase() === t.toLowerCase())) || [];
  return kept.length && /\bland\b/i.test(host.typeLine) && !/[—–]/.test(line) ? `${line} — ${kept.join(' ')}` : line;
};

export const attachedTransformOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  if (!/^enchanted (?:creature|permanent|land)\b/i.test(s)) return null;
  const loses = LOSES_ABILITIES_RE.test(s);
  let descriptor = null;
  let typeWords = null;
  // "is a colorless land with …", "is a green Elk creature", "is an Insect
  // artifact creature", "is a colorless Forest land", "is a green and white
  // Citizen creature named …". The lookahead keeps "is a Demon in addition to
  // its other types" (a type ADDITION, ADDED_TYPE_RE's) out of this family.
  const withType = s.match(/\bis an? ((?:[\w-]+ )*?)(artifact creature|creature|land|artifact)\b(?! in addition)/i);
  if (withType) {
    descriptor = withType[1];
    typeWords = withType[2].toLowerCase();
  } else {
    // Lignify: "is a Treefolk with base power and toughness 0/4" — a subtype
    // set with the card types kept.
    // "… is a colorless Noggle with base power …" (Noggle the Mind): and its colours.
    const sub = s.match(/\bis an? ((?:(?:colorless|white|blue|black|red|green|and) )*(?:[A-Z][\w-]* ?)+?) with base power/);
    if (sub) descriptor = sub[1];
  }
  // "… and is a blue Wall in addition to its other colors and types" (Deep Freeze): added, not set.
  const beside = s.match(/\bis an? ((?:(?:white|blue|black|red|green) )?)([A-Z][a-z]+) in addition to its other (?:colors and )?types$/);
  if (!descriptor && !loses) return null;
  const words = String(descriptor || '').trim().split(/\s+/).filter(Boolean);
  const subtypes = words.filter(w => !TRANSFORM_COLOR_WORD.test(w) && /^[A-Z]/.test(w));
  const printedAbilitiesOnly = !loses && typeWords === 'land' && subtypes.some(t => BASIC_LAND_MANA[t.toLowerCase()]);
  const losesAbilities = loses || printedAbilitiesOnly;
  if (!losesAbilities) return null;
  let typeLine = null;
  let setSubtypes = null;
  if (typeWords === 'land') typeLine = subtypes.length ? `Land — ${subtypes.join(' ')}` : 'Land';
  else if (typeWords === 'artifact creature') typeLine = subtypes.length ? `Artifact Creature — ${subtypes.join(' ')}` : 'Artifact Creature';
  else if (typeWords === 'creature') typeLine = subtypes.length ? `Creature — ${subtypes.join(' ')}` : 'Creature';
  else if (typeWords === 'artifact') typeLine = subtypes.length ? `Artifact — ${subtypes.join(' ')}` : 'Artifact';
  else if (subtypes.length) setSubtypes = subtypes;
  const base = s.match(/base power and toughness (\d+)\/(\d+)/i);
  const keywords = [...s.matchAll(/\bhas (?!base power)([a-z][a-z ,]*?)(?=,? (?:and )?(?:it )?loses\b|$)/gi)].flatMap(m => parseKeywords(m[1]));
  const printedMana = /\{T\}: Add \{([WUBRGC])\}/i.exec(s);
  const mana = printedMana
    ? printedMana[1].toUpperCase()
    : (typeWords === 'land' && subtypes.length ? (BASIC_LAND_MANA[subtypes[0].toLowerCase()] || null) : null);
  return {
    losesAbilities: true,
    printedAbilitiesOnly: !!printedAbilitiesOnly,
    colorOverride: words.some(w=>/^(colorless|white|blue|black|red|green)$/i.test(w))
      ? words.map(w=>w.toLowerCase()).filter(w=>/^(white|blue|black|red|green)$/.test(w)) : null,
    typeLine, setSubtypes,
    basePower: base ? parseInt(base[1], 10) : null,
    baseToughness: base ? parseInt(base[2], 10) : null,
    keywords, mana, ...(beside ? { addedType: beside[2], addedColor: beside[1].trim() || null } : {})
  };
};

/** The shared answer to "can the statics scan read this transform sentence?" (rule 9). */
export const attachTransformServed = (sentence) => !!attachedTransformOf(sentence);

/**
 * The name a permanent has now: "Enchanted creature … is a green and white
 * Citizen creature with base power and toughness 1/1 named Legitimate
 * Businessperson" (Witness Protection) gives its host another one.
 */
export const currentNames = (state) => {
  let given = null;
  const read = () => new Map(seatsOf(state).flatMap(s => state?.[zoneKey(s, 'Battlefield')] || [])
    .filter(aura => aura.attachedTo && !aura.phasedOut && / named [A-Z]/.test(aura.rulesText || ''))
    .flatMap(aura => attachClauses(aura).map(s => [aura.attachedTo, attachedTransformOf(s) && / named ([A-Z][\w'’ -]*)$/.exec(s.replace(/\.$/, ''))?.[1]?.trim()]))
    .filter(([, name]) => name));
  return card => (given ||= read()).get(card?.instanceId) || card?.name;
};

/** The permanent as whatever asks for a name sees it: under the name it has now (CR 201.2, 613.1c). */
export const underItsName = (state) => {
  const names = currentNames(state);
  return card => { const name = names(card); return !card || name === card.name ? card : { ...card, name }; };
};

// Counter markers have no rules of their own. This permanent's static ability
// supplies the type exclusion, ability loss, and layer-7b base setting.
export const counterTransformOf = sentence => {
  const m=/^non-([\w]+) creatures with ([\w+/-]+) counters on them lose all abilities and have base power and toughness (\d+)\/(\d+)\.?$/i.exec(String(sentence||'').trim());
  return m?{exceptType:m[1].toLowerCase(),counter:m[2].toLowerCase(),power:Number(m[3]),toughness:Number(m[4])}:null;
};

/** Has this permanent lost all its abilities (a transform Aura is on it)? */
export const hasLostAllAbilities = (staticsMap, card) =>
  !!(staticsMap && typeof staticsMap.get === 'function' && card &&
    staticsMap.get(card.instanceId)?.losesAbilities);

// 0.7.12 Z7 — a counter-gated change to a permanent's OWN types.
//
// Reported live: "Arixmethes came in as a creature and was allowed to block."
// Arixmethes, Slumbering Isle reads
//
//   Arixmethes enters tapped with five slumber counters on it.
//   As long as Arixmethes has a slumber counter on it, it's a land.
//   (It's not a creature.)
//
// Nothing in the engine could remove a type. `effectiveTypeLine` only ever
// ADDED, its statics argument was unused at every call site, and the anthem
// scan actively refuses any sentence containing "as long as" (NOT_A_STATIC) —
// so every rung correctly stayed silent, and statics has no enactor rung below
// it. A 12/12 Kraken blocked a Fyndhorn Elves.
//
// AND THE GOVERNING PRINCIPLE POINTS THE OTHER WAY HERE, which is the reason
// this is built rather than deferred. "Silence is the safe answer" is a claim
// about ADDITIVE effects: an anthem nobody can read grants nothing, and nothing
// is the under-claim. This clause is SUBTRACTIVE, so doing nothing IS the
// confident wrong answer — it leaves a creature on the battlefield that the
// card says is not one, attacking, blocking and dying in combat.
//
// Deliberately the narrowest mechanism that can express it:
//   * SELF-REFERENTIAL ONLY. The sentence may name this card or "this
//     creature"/"it" and nothing else. A clause about another object needs CR
//     613 layer dependencies, which this file's header is explicit about not
//     being.
//   * the counter type must be one this permanent is actually tracking;
//   * and the REMOVED type is read from the card, never inferred. "It's a land"
//     does not by itself say it stops being a creature — Dryad Arbor is both —
//     so the parenthetical is required and the clause is refused without it.
const SELF_TYPE_OLD = /as long as (?:%SELF%) has an? ([\w+/-]+) counter on it, it's an? (\w+)\b/i;
const SELF_TYPE_NEW = /(?:%SELF%) isn't an? (\w+) as long as it has an? ([\w+/-]+) counter on it/i;
const NOT_A = /\(\s*it's not an? (\w+)\.?\s*\)/i;

const selfTypeChange = rememberReads((card) => {
  const text = String(card?.rulesText || '');
  const self = [
    escapeRe(card?.name || ''),
    escapeRe(String(card?.name || '').split(',')[0]),
    'this (?:creature|permanent|land)', 'it'
  ].filter(Boolean).join('|');

  const devotion=text.split('\n').map(line=>devotionTypeOf(card,line)).find(Boolean);
  if(devotion)return {...devotion,removes:'Creature'};
  const older = text.match(new RegExp(SELF_TYPE_OLD.source.replace('%SELF%', self), 'i'));
  if (older) {
    // "it's a land" is the type it GAINS; what it stops being is only in the
    // parenthetical, and without one there is nothing honest to remove.
    const not = text.match(NOT_A);
    if (!not) return null;
    return { counter: older[1].toLowerCase(), adds: older[2], removes: not[1] };
  }
  const newer = text.match(new RegExp(SELF_TYPE_NEW.source.replace('%SELF%', self), 'i'));
  if (newer) return { counter: newer[2].toLowerCase(), adds: null, removes: newer[1] };
  return null;
});

// What the scan asks of every permanent, read once from its lines.
const powerBlockRestrictions = rememberReads(card => printedLines(card).map(line => powerBlockRestrictionOf(line, card)).filter(Boolean));
const defenderAttackRestrictions = rememberReads(card => printedLines(card).map(line => defenderAttackRestriction(line, card.name)).filter(Boolean));
const ownTurnKeywords = rememberReads(card => String(card.rulesText || '').split('\n').map(line => ownTurnKeywordsOf(card, line)).filter(Boolean));

// …and the texts that have a sentence for one of its readers at all.
const printsBands = rememberText(text => hasStationBands({ rulesText: text }));
const printsCreatureAt = rememberText(text => stationCreatureThreshold({ rulesText: text }) !== null);
const printsLivingMetal = rememberText(text => hasLivingMetal({ rulesText: text }));
const printsImpending = rememberText(text => !!impendingOf({ rulesText: text }));
const printsUnleash = rememberText(text => printedUnleash({ rulesText: text }));
// A counter, or a devotion, that takes a type from the permanent itself (selfTypeChange).
const mayLoseType = rememberText(text => /\bcounter on it\b|\bdevotion\b/i.test(text));
const nonbasicLandsAre = inLines(line => nonbasicLandsAreOf(line));
const equippedIsCreature = inText(line => EQUIPPED_PERMANENT_CREATURE.test(line.trim()));
const counterTransforms = inText(line => counterTransformOf(line));
const wardsForLife = inText(line => lifeWardGrantOf(line));
const mayOwnTurn = rememberText(text => /\byour turn\b/i.test(text));
const gatedMana = rememberText(text => /\bactivate only if\b/i.test(text));
const manaFact = rememberText(text => MANA_FACT_RE.test(text));
const echoesMana = inLines(line => manaEchoServed(line));
const assignsCombat = inText(line => combatAssignmentShape(line));
const activatesWithHaste = inText(line => activationHasteServed(line));
const pumpsNonartifacts = inText(line => NONARTIFACT_PUMP.test(line.trim()));
const countersMakeArtifacts = rememberText(text => grantsArtifactTypeWithCounters({ rulesText: text }));
const boardManaBonus = inLines(line => manaBoardBonusOf(line));
const typedManaEcho = inLines(line => manaTypedEchoOf(line));
const manaTrigger = inLines(line => [MANA_BONUS_ANY_ATTACHED_RE, MANA_BONUS_ANY_MONARCH_RE, MANA_ECHO_SUBJECT_RE, MANA_ECHO_EVERY_PLAYER_RE,
  MANA_ECHO_BASIC_CHOSEN_RE, MANA_MULTIPLIER_BASIC_RE].some(re => re.test(line)));
const grantsEquip = inLines(line => instantEquipOf(line) || equipGrantOf(line));
const quotes = rememberText(text => /["“”]/.test(text));
const mayStopBlocks = rememberText(text => /\bblock/i.test(text));
const borrowsActivations = rememberText(text => /\bactivated abilities of\b/i.test(text));
const typedCountAnthem = inLines(line => typedCountAnthemOf(line));
const sharedTypeAnthem = inLines(line => sharedCreatureTypeAnthemOf(line));
const typedWard = inLines(line => typedWardTriggerOf(line));
const locksActivations = inLines(line => activationProhibitionOf(line) || cantCastDuringMyTurnOf(line));
const restrictsAttacks = inLines(line => keywordAttackRestrictionOf(line));
const ownCantAttack = inLines(line => OWN_CANT_ATTACK_RE.test(line.trim()));
const ownAllColors = inLines(line => ALL_COLORS_STATIC_RE.test(line.trim()));
const mayCantUnless = rememberText(text => /\bcan['’]t\b[^\n]*\b(?:unless|if)\b/i.test(text));
const locksBlockPower = inLines(line => opponentsBlockPowerLock(line));
const goadedCantBlock = inLines(line => GOADED_CANT_BLOCK_RE.test(line));
const evenBlockLock = inLines(line => evenManaValueBlockLockOf(line));

// The board as the scan goes on with it: each permanent as `change` gives it back.
const withBattlefields = (state, change) => withFields(state, Object.fromEntries(seatsOf(state).map(side =>
  [zoneKey(side, 'Battlefield'), (state[zoneKey(side, 'Battlefield')] || []).map(change)])));

/**
 * computeStatics(state) → Map<instanceId, { powerDelta, toughnessDelta,
 * grantedKeywords: [] }>. Pure: this is the scan itself, rebuilt from scratch
 * each call; the exported `computeStatics` below memoises it per state object.
 */
const computeStaticsUncached = (state, typeBasis = state) => {
  const basisField = typeBasis === state ? null : allOf(typeBasis, 'Battlefield');
  // A continuous creature grant depends on the effect that makes a printed
  // noncreature into a creature. Keep that dependency through the local type
  // projection, without moving it past later type-setting effects.
  const creatureGrantTimestamp = (source, card) => {
    const basis = basisField?.find(c=>c.instanceId===card.instanceId) || card;
    const enables = /\bcreature\b/i.test(basis.typeLine||'') ? [] :
      (card.tempCharacteristics||[]).filter(e=>e.addTypes?.includes('Creature')).map(e=>e.timestamp);
    return Math.max(effectTimestamp(source), ...enables);
  };
  const out = new Map();
  const keywordGrants=[];
  // EDHREC cluster 138 — every static that SETS a base power or toughness
  // (CR 613.4b, layer 7b), collected while the sides are scanned and applied
  // after every 7a definition in timestamp order: {hostId, ts, power?, toughness}.
  const baseSets=[];
  const grantKeywords=(rec,keywords,source,fromAbilityLoss=false)=>{
    keywordGrants.push({rec,keywords,timestamp:effectTimestamp(source),fromAbilityLoss});
    keywords.forEach(kw=>{if(!rec.grantedKeywords.includes(kw))rec.grantedKeywords.push(kw);});
    // EDHREC cluster 354 — each grant of prowess is its own instance (CR
    // 702.108b); EDHREC cluster 357 — and of melee and dethrone.
    for(const kw of INSTANCED_KEYWORDS)if(keywords.includes(kw))rec.keywordInstances={...rec.keywordInstances,[kw]:(rec.keywordInstances?.[kw]||0)+1};
  };
  const grantParams=(rec,params,source)=>{
    // EDHREC cluster 271 — "protection from the chosen card type": the
    // source's answer, or nothing while it has none.
    if(params.protectionChosenCardType){
      const rest={...params},quality=chosenCardTypeQuality(source);
      delete rest.protectionChosenCardType;
      params=quality?{...rest,protection:[...new Set([...(rest.protection||[]),quality])]}:rest;
    }
    if(params.protectionChosenCreatureType){
      const rest={...params};
      delete rest.protectionChosenCreatureType;
      params=source?.chosenType?{...rest,protection:[...new Set([...(rest.protection||[]),`creature type:${source.chosenType}`])]}:rest;
    }
    keywordGrants.push({rec,keywords:[],params,timestamp:effectTimestamp(source)});
    mergeKeywordParams(rec,params);
  };
  const ensure = (id) => {
    if (!out.has(id)) out.set(id, EMPTY_STATICS());
    return out.get(id);
  };
  // These restrictions belong to a resolving effect, independently of which
  // control effect currently wins. Blank only the scan's view of the text;
  // the permanent retains its actual characteristics for when the effect ends.
  const layerFourState=state;
  if(allOf(state,'Battlefield').some(hasControlLock)){
    state=withBattlefields(state,card=>{
      if(!hasControlLock(card))return card;
      const rec=ensure(card.instanceId);rec.losesAbilities=true;rec.controlLock=true;rec.cantAttack=true;rec.cantBlock=true;
      rec.abilityLossSources=card.controlEffects.filter(e=>e.lockAbilitiesAndCombat).map(e=>e.id);
      if(/\*/.test(String(card.power)))rec.basePower=0;
      if(/\*/.test(String(card.toughness)))rec.baseToughness=0;
      return {...card,rulesText:'',keywords:[]};
    });
  }
  // EDHREC cluster 119 — a Station permanent has only the bands its charge
  // counters have reached: the scan reads that text, and the band keywords
  // join its keyword list (engine/station.js). The card itself is unchanged.
  // EDHREC cluster 226 — a leveler's band P/T, read before the live text drops its band lines.
  const levelPTs=new Map(saying(allOf(state,'Battlefield'),printsBands).map(card=>[card.instanceId,levelBasePT(card)]).filter(([,pt])=>pt));
  if(saying(allOf(state,'Battlefield'),printsBands).length){
    state=withBattlefields(state,card=>
      hasStationBands(card)?{...card,rulesText:liveStationText(card),keywords:[...(card.keywords||[]),...liveStationKeywords(card)]}:card);
  }

  // Every seat's battlefield in seat order (the four-seat series, step 1B).
  const allPermanents = allOf(state, 'Battlefield');

  // EDHREC cluster 535 — the effects that last "for as long as this artifact
  // remains tapped" (Zelyon Sword's +2/+0, a Courier's +2/+2 and keyword,
  // Amber Prison's "doesn't untap during its controller's untap step"): each
  // hold stamped on the permanent counts while its source is that object and
  // tapped (engine/tappedHolds.js).
  allPermanents.forEach(card => {
    if (!card?.tappedHolds?.length || card.phasedOut) return;
    for (const hold of card.tappedHolds) {
      const source = holdSource(state, hold);
      if (!source) continue;
      const rec = ensure(card.instanceId);
      rec.powerDelta += Number(hold.power) || 0;
      rec.toughnessDelta += Number(hold.toughness) || 0;
      if (hold.keywords?.length) grantKeywords(rec, hold.keywords, source.card);
      if (hold.freeze) rec.doesntUntap = true;
    }
  });

  // EDHREC cluster 555 — a P/T change until a player's next turn (Lost Mine of
  // Phandelver's Fungi Cavern: "Target creature gets -4/-0 until your next
  // turn"): the characteristics entry the effect wrote, ended by the turn wrap.
  allPermanents.forEach(card => {
    if (card.phasedOut) return;
    for (const e of card.tempCharacteristics || []) {
      if (!Number.isFinite(e?.powerDelta) && !Number.isFinite(e?.toughnessDelta)) continue;
      const rec = ensure(card.instanceId);
      rec.powerDelta += Number(e.powerDelta) || 0;
      rec.toughnessDelta += Number(e.toughnessDelta) || 0;
    }
  });

  // EDHREC cluster 119 — a Spacecraft with its creature band's charge
  // counters is an artifact creature (CR 702.184): read derived, so a copy
  // (no counters) and the card in any other zone are what they print.
  saying(allPermanents, printsCreatureAt).forEach(card => {
    if (!card || card.phasedOut || !stationIsCreature(card)) return;
    const rec = ensure(card.instanceId);
    if (!rec.addedTypes.includes('Creature')) rec.addedTypes.push('Creature');
  });
  // EDHREC cluster 260 — living metal (CR 702.161a): "During your turn,
  // this Vehicle is also a creature." Its controller's turn only.
  saying(allPermanents, printsLivingMetal).forEach(card => {
    if (!card || card.phasedOut || !hasLivingMetal(card)) return;
    if (!(state[zoneKey(state.activePlayer, 'Battlefield')] || []).includes(card)) return;
    const rec = ensure(card.instanceId);
    if (!rec.addedTypes.includes('Creature')) rec.addedTypes.push('Creature');
  });
  // EDHREC cluster 226 — a leveler's reached band prints its base P/T (7b).
  allPermanents.forEach(card => {
    if (!card || card.phasedOut) return;
    const pt = levelPTs.get(card.instanceId);
    if (pt) baseSets.push({ hostId: card.instanceId, ts: effectTimestamp(card), power: pt.power, toughness: pt.toughness });
    // EDHREC cluster 389 — a toughness exchanged with a life total (the
    // Trees): a toughness-only set at the exchange's timestamp.
    if (Number.isFinite(card.exchangedToughness?.toughness)) baseSets.push({ hostId: card.instanceId, ts: card.exchangedToughness.timestamp, toughness: card.exchangedToughness.toughness });
  });
  // Deck D — impending (CR 702.177b): a permanent with time counters that was
  // cast for its impending cost is not a creature. The counters are the marker
  // (a normally cast Overlord has none), so a Proliferate keeps it waiting.
  saying(allPermanents, printsImpending).forEach(card => {
    if (!card || !impendingOf(card) || (normalizeCounters(card).time || 0) <= 0) return;
    const rec = ensure(card.instanceId);
    if (!rec.removedTypes.includes('Creature')) rec.removedTypes.push('Creature');
  });
  // 0.7.12 Z7 — the counter-gated self type change, before anything else reads
  // a type line. Side-agnostic: it is a fact about the permanent, not about who
  // controls it, so it runs over every permanent once rather than per side.
  saying(allPermanents, mayLoseType).forEach(card => {
    const change = selfTypeChange(card);
    if (!change||card.phasedOut) return;
    if(change.colors){
      const side=seatsOf(state).find(side=>(state[zoneKey(side,'Battlefield')]||[]).includes(card));
      if(devotionOf(state[zoneKey(side,'Battlefield')],change.colors)>=change.min)return;
    }else if ((normalizeCounters(card)[change.counter] || 0) <= 0) return;
    const rec = ensure(card.instanceId);
    if (change.removes) rec.removedTypes.push(change.removes);
    // Both halves of one CR 205 change travel together, so a permanent that
    // stops being a creature and becomes a land is both at once.
    if (change.adds) rec.addedTypes.push(change.adds[0].toUpperCase() + change.adds.slice(1).toLowerCase());
  });

  // Resolve type-changing Auras before counter effects ask whether a target
  // is a Horror. Then blank suppressed sources in the scan's local view so
  // their static grants cannot continue to benefit other permanents.
    // EDHREC cluster 348 — "loses all abilities" until end of turn or until a
    // player's next turn (Turn to Frog, Sudden Spoiling, Merfolk Trickster,
    // Azure Beastbinder): the characteristics entry the effect wrote, read
    // here exactly as a transform Aura's loss is, with its colour and its
    // creature type; the sweep that clears the entry ends the loss.
    allPermanents.forEach(card => {
      if (card.phasedOut) return;
      for (const e of card.tempCharacteristics || []) {
        if (!e?.loseAbilities) continue;
        const rec = ensure(card.instanceId), at = Number(e.timestamp) || 0;
        rec.losesAbilities = true;
        rec.abilityLossSources = [...(rec.abilityLossSources || []), `temp:${card.instanceId}:${at}`];
        rec.abilityLossAt = Math.max(rec.abilityLossAt ?? -1, at);
        if (e.colorOverride) rec.colorOverride = e.colorOverride;
        if (e.setSubtypes && at >= (rec.typeSetAt ?? -1)) {
          // The card types stay; the creature types are replaced (Turn to Frog's Frog).
          const [types, tail = ''] = effectiveTypeLine(card, out).split(/\s*[—–]\s*/);
          const otherSubtypes = creatureTypeNames(card, out).reduce((line, type) => line.replace(new RegExp(`\\b${escapeRe(type)}\\b`, 'gi'), ' '), tail).trim().split(/\s+/).filter(Boolean);
          rec.typeLineOverride = `${types.trim()} — ${[...e.setSubtypes, ...otherSubtypes].join(' ')}`;
          rec.typeSetAt = at;
        }
      }
    });
    // ---- 0.7.21 ZH — transform Auras on this side, host on either side ----
    allPermanents.forEach(source => {
      if (!source.attachedTo || source.phasedOut || out.get(source.instanceId)?.losesAbilities) return;
      const host = allPermanents.find(c => c.instanceId === source.attachedTo);
      if (!host) return;
      attachClauses(source).forEach(sentence => {
        const t = attachedTransformOf(sentence);
        if (!t) return;
        const rec = ensure(host.instanceId);
        rec.losesAbilities = true;
        const called = / named ([A-Z][\w'’ -]*)$/.exec(sentence.replace(/\.$/, ''));
        if (called) rec.givenName = called[1].trim();
        // Setting a basic land type removes printed abilities in layer four
        // (305.7); ordinary "loses abilities" applies in layer six instead.
        if(t.typeLine&&/^Land — (?:Forest|Island|Swamp|Mountain|Plains)\b/.test(t.typeLine))rec.losesAbilitiesInLayerFour=true;
        rec.abilityLossSources=[...(rec.abilityLossSources||[]),abilityLossKey(source)];
        if(t.printedAbilitiesOnly)rec.printedAbilityLossSources=[...(rec.printedAbilityLossSources||[]),abilityLossKey(source)];
        if(t.colorOverride)rec.colorOverride=t.colorOverride;
        rec.abilityLossAt=Math.max(rec.abilityLossAt??-1,effectTimestamp(source));
        if (t.typeLine && effectTimestamp(source)>=(rec.typeSetAt??-1)) {rec.typeLineOverride = withPrintedSupertypes(host,t.typeLine);rec.typeSetAt=effectTimestamp(source);rec.cardTypeSetAt=effectTimestamp(source);}
        else if (t.setSubtypes) {
          // The card types stay; the subtypes are replaced (Lignify).
          const [types, tail=''] = effectiveTypeLine(host,out).split(/\s*[—–]\s*/);
          const noncreatureSubtypes=creatureTypeNames(host,out).reduce((line,type)=>line.replace(new RegExp(`\\b${escapeRe(type)}\\b`,'gi'),' '),tail).trim().split(/\s+/).filter(Boolean);
          if(effectTimestamp(source)>=(rec.typeSetAt??-1)){rec.typeLineOverride = `${types.trim()} — ${[...t.setSubtypes,...noncreatureSubtypes].join(' ')}`;rec.typeSetAt=effectTimestamp(source);}
        }
        if (t.addedType && !rec.addedTypes.includes(t.addedType)) rec.addedTypes = [...rec.addedTypes, t.addedType];
        if (t.addedColor) rec.addedColors = [...(rec.addedColors || []), t.addedColor];
        if (t.typeLine === 'Land' && rec.typeSetAt === effectTimestamp(source)) rec.typeLineOverride = withOwnLandTypes(host, rec.typeLineOverride);
        if (t.basePower !== null && effectTimestamp(source)>=(rec.baseSetAt??-1)) {
          rec.baseSetAt=effectTimestamp(source);
          rec.basePower = t.basePower;
          rec.baseToughness = t.baseToughness;
        }
        grantKeywords(rec,t.keywords,source,true);
        if (t.mana) rec.manaGrant = t.mana;
      });
    });


  // EDHREC cluster 170 — Blood Moon and Magus of the Moon: each nonbasic
  // land becomes a basic-typed land with only that type's mana ability.
  saying(allPermanents, nonbasicLandsAre).forEach(source => {
    if (source.phasedOut || out.get(source.instanceId)?.losesAbilities) return;
    const moon = printedLines(source).map(nonbasicLandsAreOf).find(Boolean);
    if (!moon) return;
    allPermanents.forEach(land => {
      if (land.phasedOut || !/\bland\b/i.test(land.typeLine || '') || /\bbasic\b/i.test(land.typeLine || '')) return;
      const rec = ensure(land.instanceId);
      rec.losesAbilities = true;
      rec.losesAbilitiesInLayerFour = true;
      rec.abilityLossSources = [...(rec.abilityLossSources || []), abilityLossKey(source)];
      rec.abilityLossAt = Math.max(rec.abilityLossAt ?? -1, effectTimestamp(source));
      if (effectTimestamp(source) >= (rec.typeSetAt ?? -1)) { rec.typeLineOverride = withLandType(land, moon.subtype); rec.typeSetAt = effectTimestamp(source); rec.cardTypeSetAt = effectTimestamp(source); }
      rec.manaGrant = BASIC_LAND_MANA[moon.subtype.toLowerCase()];
    });
  });

  // EDHREC cluster 359 — Luxior, Giada's Gift: "Equipped permanent isn't a
  // planeswalker and is a creature in addition to its other types."
  for(const source of saying(allOf(layerFourState,'Battlefield'),equippedIsCreature)){
    if(!source.attachedTo||source.phasedOut)continue;
    const host=allPermanents.find(card=>card.instanceId===source.attachedTo);
    if(!host||host.phasedOut)continue;
    const rec=ensure(host.instanceId);
    if(!rec.addedTypes.includes('Creature'))rec.addedTypes.push('Creature');
    if(!rec.removedTypes.includes('Planeswalker'))rec.removedTypes.push('Planeswalker');
  }

  // Attachment type effects start in layer four, before ability removal and
  // tribal counts. Reattachment supplies a new timestamp; later subtype-setting
  // effects can replace this addition without modifying the printed card.
  for(const source of allOf(layerFourState,'Battlefield')){
    if(!source.attachedTo||source.phasedOut||out.get(source.instanceId)?.losesAbilitiesInLayerFour)continue;
    const host=allPermanents.find(card=>card.instanceId===source.attachedTo);
    if(!host||host.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(host,out)))continue;
    for(const sentence of attachGrantSentences({...source,rulesText:typeEffectText(source)},host,layerFourState)){
      if(!/^(equipped|enchanted) creature\b/i.test(sentence))continue;
      const set=attachSetOf(sentence);
      if(set){
        const rec=ensure(host.instanceId);
        rec.typeGrants=[...(rec.typeGrants||[]),{timestamp:effectTimestamp(source),setCreatureSubtypes:set.subtypes}];
        if(set.colors.length)rec.colorOverride=set.colors;
        continue;
      }
      const types=addedTypesFrom(sentence);if(!types.length)continue;
      const rec=ensure(host.instanceId);
      rec.typeGrants=[...(rec.typeGrants||[]),{timestamp:effectTimestamp(source),addCreatureSubtypes:types}];
    }
  }

  // Creature-type grants also cover controlled creature spells and owned
  // creature cards in other zones. Build those records before tribal effects
  // ask for types; no zone object's printed characteristics are overwritten.
  for(const side of seatsOf(layerFourState))for(const source of layerFourState?.[zoneKey(side,'Battlefield')]||[]){
    if(source.phasedOut||out.get(source.instanceId)?.losesAbilitiesInLayerFour)continue;
    for(const grant of creatureLandGrants(source))for(const card of state[zoneKey(side,'Battlefield')]||[]){
      // EDHREC cluster 544 — a grant to its own source alone (Awakened Skyclave).
      if(card.phasedOut||grant.self&&card.instanceId!==source.instanceId||grant.nontoken&&card.isToken||!/\bcreature\b/i.test(effectiveTypeLine(card,out)))continue;
      const rec=ensure(card.instanceId);rec.typeGrants=[...(rec.typeGrants||[]),{...grant,timestamp:creatureGrantTimestamp(source,card)}];
    }
  }
  for(const side of seatsOf(layerFourState))for(const source of layerFourState?.[zoneKey(side,'Battlefield')]||[]){
    if(source.phasedOut||out.get(source.instanceId)?.losesAbilitiesInLayerFour||!everyCreatureTypeSource(source))continue;
    const outside=seatsOf(state).flatMap(seat=>[
      ...['Hand','Library','Graveyard','Exile'].flatMap(zone=>state[zoneKey(seat,zone)]||[]),
      ...commanderEntries(state[zoneKey(seat,'CommandZone')]).filter(entry=>entry.inZone).map(entry=>entry.commander)
    ].filter(c=>(c.owner||seat)===side));
    const subjects=[...(state[zoneKey(side,'Battlefield')]||[]),
      ...(state.stack||[]).filter(item=>(item.controller===side||(!item.card?.isToken&&item.card?.owner===side))&&!item.card?.isAbility&&!item.card?.isTrigger).map(item=>item.card),...outside];
    for(const card of subjects){
      if(card.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(card,out)))continue;
      const rec=ensure(card.instanceId);rec.typeGrants=[...(rec.typeGrants||[]),{timestamp:creatureGrantTimestamp(source,card),allCreatureTypes:true}];
    }
  }

  const counterSources=saying(allPermanents,counterTransforms).flatMap(source=>String(source.rulesText||'').split('\n')
    .map(counterTransformOf).filter(Boolean).map(shape=>({source,shape})));
  // An unaffected source removes abilities from an affected source first.
  // If an effect removes its own ability, its already-started effect continues.
  const typeMap=new Map([...out].map(([id,rec])=>[id,{...rec}]));
  const affectedBy=(card,shape)=>!card.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(card,typeMap)) &&
    normalizeCounters(card)[shape.counter]>0 && !creatureTypeNames(card,typeMap).some(t=>t.toLowerCase()===shape.exceptType);
  counterSources.sort((a,b)=>Number(counterSources.some(c=>c.source!==a.source&&affectedBy(a.source,c.shape)))-
    Number(counterSources.some(c=>c.source!==b.source&&affectedBy(b.source,c.shape)))||(a.source.enteredAt||0)-(b.source.enteredAt||0));
  for(const {source,shape} of counterSources){
    if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
    for(const target of allPermanents.filter(c=>affectedBy(c,shape))){
      const rec=ensure(target.instanceId);rec.losesAbilities=true;
      rec.abilityLossSources=[...(rec.abilityLossSources||[]),abilityLossKey(source)];
      rec.counterAbilityLossAt=Math.max(rec.counterAbilityLossAt??-1,source.enteredAt||0);
      rec.counterAbilityLossSources=[...(rec.counterAbilityLossSources||[]),abilityLossKey(source)];
      rec.abilityLossAt=Math.max(rec.abilityLossAt??-1,effectTimestamp(source));
      if((source.enteredAt||0)>=(rec.baseSetAt??-1)){
        rec.basePower=shape.power;rec.baseToughness=shape.toughness;rec.baseSetAt=source.enteredAt||0;
      }
    }
  }
  if([...out.values()].some(rec=>rec.losesAbilities)){
    state=withBattlefields(state,card=>
      out.get(card.instanceId)?.losesAbilities?{...card,rulesText:'',keywords:[]}:card);
  }

  seatsOf(state).forEach(side => {
    const field = state?.[zoneKey(side, 'Battlefield')] || [];

    if(state?.activePlayer===side)for(const source of saying(field,mayOwnTurn)){
      if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
      for(const keywords of ownTurnKeywords(source))grantKeywords(ensure(source.instanceId),keywords,source);
    }

    for(const source of saying(field,wardsForLife)){
      if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
      for(const line of String(source.rulesText||'').split('\n')){
        const grant=lifeWardGrantOf(line);if(!grant)continue;
        for(const target of field){
          if(target.phasedOut||grant.other&&target.instanceId===source.instanceId||!/\bcreature\b/i.test(effectiveTypeLine(target,out)))continue;
          grantParams(ensure(target.instanceId),{lifeWard:grant.amount},source);
        }
      }
    }

    for(const emblem of liveEmblems(state||{}).filter(e=>e.controller===side&&e.kind==='creatureAnthem'))for(const target of field){
      if(target.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(target,out)))continue;
      const rec=ensure(target.instanceId);rec.powerDelta+=emblem.power;rec.toughnessDelta+=emblem.toughness;grantKeywords(rec,emblem.keywords,emblem);
    }
    // EDHREC cluster 237 — a suspected creature has menace and "This creature
    // can't block" (CR 701.60c; engine/suspect.js).
    for(const c of field){
      if(c.phasedOut||!c.suspected||!/\bcreature\b/i.test(effectiveTypeLine(c,out)))continue;
      const rec=ensure(c.instanceId);grantKeywords(rec,['menace'],c);rec.cantBlock=true;
    }
    // EDHREC cluster 131 — the Ring's first ability: the seat's Ring-bearer is
    // legendary (and, read by combat, can't be blocked by greater power). The
    // ability is the emblem's, so it holds for a bearer that lost its own.
    {
      const level=ringLevel(state,side);
      const bearer=level>=1?field.find(c=>isRingBearer(c,side)&&/\bcreature\b/i.test(effectiveTypeLine(c,out))):null;
      if(bearer){const rec=ensure(bearer.instanceId);rec.ringBearerLevel=level;
        if(!/\blegendary\b/i.test(bearer.typeLine||''))rec.addedTypes=[...(rec.addedTypes||[]),'Legendary'];}
    }

    // ---- Anthem/lord sources on this side ----
    // 0.6.3 H3 — one STATIC SENTENCE at a time, anchored. See staticClauses.
    // EDHREC cluster 143 — and each quoted emblem of this side, as a virtual
    // source (quotedEmblem.js): Nissa's "Lands you control have
    // indestructible." is the same sentence on a permanent.
    const grantSources = [
      ...saying(field, mayGrant).map(source => ({ source, zone: 'Battlefield' })),
      ...saying(state?.[zoneKey(side, 'Graveyard')] || [], mayGrant).map(source => ({ source, zone: 'Graveyard' })),
      ...quotedEmblemsOf(state, side).map(emblem => ({ source: quotedEmblemCard(emblem), zone: 'Battlefield' }))
    ];
    grantSources.forEach(({ source, zone }) => {
      activeGrantSentences(source, state, side, zone).forEach(sentence => {
        // 0.7.19 — a self-boost sized by a COUNT (Nighthowler). Checked first
        // because it is neither a lord nor a keyword grant: the subject is the
        // source itself, and — when bestowed — the host it is attached to. Both
        // subjects of the sentence are served or neither is, so there is no
        // half-claim; a count nobody can evaluate grants nothing at all.
        // EDHREC cluster 148 — a static about the source itself, reached only
        // through its condition: "this creature gets +5/+5 and has flying"
        // (Serra Ascendant), "Syr Ginger has trample, hexproof, and haste",
        // Dragon's Rage Channeler's "… and attacks each combat if able".
        const self = zone === 'Battlefield' ? selfStaticOf(sentence, source) : null;
        if (self) {
          // EDHREC cluster 358 — a ward cost among them ("Yuna has trample,
          // lifelink, and ward {2}") is the keyword's parameter.
          const ward = self.keywordText?.match(/,?\s*(?:and\s+)?\bward \{(\d+)\}/i);
          const keywordText = ward ? self.keywordText.replace(ward[0], '').trim() : self.keywordText;
          // All of it or none of it: a keyword this map cannot express refuses the sentence.
          if (keywordText && !wholeKeywordTail(keywordText)) return;
          const kws = keywordText ? expressibleKeywords(keywordText, parseKeywords(keywordText)) : [];
          const rec = ensure(source.instanceId);
          if (ward) grantParams(rec, { ward: Number(ward[1]) }, source);
          rec.powerDelta += self.power;
          rec.toughnessDelta += self.toughness;
          grantKeywords(rec, kws, source);
          if (self.mustAttack) rec.mustAttack = true;
          return;
        }
        const boost = selfCountBoostOf(sentence, source);
        if (boost) {
          const n = evaluateStaticCount(boost.count, state, side, { statics:out,selfId: source.instanceId, host: source, source });
          if (n === null) return;
          const rec = ensure(source.instanceId);
          rec.powerDelta += n * boost.perPower;
          rec.toughnessDelta += n * boost.perToughness;
          const bestowHost = boost.alsoHost && source.attachedTo
            ? allPermanents.find(c => c.instanceId === source.attachedTo) : null;
          if (bestowHost) {
            const hostRec = ensure(bestowHost.instanceId);
            hostRec.powerDelta += n * boost.perPower;
            hostRec.toughnessDelta += n * boost.perToughness;
          }
          return;
        }

        // EDHREC cluster 61 — Moraug: "Each creature you control gets +1/+0
        // for each time it has attacked this turn." The count is the
        // creature's own declaration tally (attackers.js stamps
        // `attacksThisTurn`; the turn wrap and CR 400.7 clear it).
        // EDHREC cluster 540 — Kellan: +1/+0 on each other creature for each
        // Aura and Equipment attached to the source, whoever controls them.
        const worn = zone === 'Battlefield' ? sourceAttachedAnthemOf(sentence, source) : null;
        if (worn) {
          const n = allPermanents.filter(a => a.attachedTo === source.instanceId && !a.phasedOut && /\b(?:aura|equipment)\b/i.test(effectiveTypeLine(a))).length;
          if (n) field.forEach(target => {
            if (target.phasedOut || !isCreature(target) || target.instanceId === source.instanceId) return;
            const rec = ensure(target.instanceId);
            rec.powerDelta += worn.p * n;
            rec.toughnessDelta += worn.t * n;
          });
          return;
        }
        const perAttack = sentence.match(PER_ATTACK_ANTHEM_RE);
        if (perAttack) {
          field.forEach(target => {
            if (!isCreature(target) || !(target.attacksThisTurn > 0)) return;
            const rec = ensure(target.instanceId);
            rec.powerDelta += toNumber(perAttack[1]) * target.attacksThisTurn;
            rec.toughnessDelta += toNumber(perAttack[2]) * target.attacksThisTurn;
          });
          return;
        }
        // EDHREC cluster 138 — the per-creature count (PER_SUBJECT_RE), each
        // target sized by its own count; the lord path below never sees a
        // "for each" it cannot size.
        // EDHREC cluster 138 — "Creatures your opponents control have base
        // toughness 1" (Maha): a 7b set on every target, applied after the
        // scan in timestamp order.
        const massBase = zone === 'Battlefield' ? massBaseOf(sentence) : null;
        if (massBase) {
          const n = massBase.count ? evaluateCount(massBase.count, state, side, { statics: out, selfId: source.instanceId }) : null;
          if (massBase.count && !Number.isFinite(n)) return;
          const targets = massBase.scope === 'own' ? field
            : seatsOf(state).filter(s => s !== side).flatMap(s => state?.[zoneKey(s, 'Battlefield')] || []);
          targets.forEach(target => {
            if (target.phasedOut || !isCreature(target) || massBase.withCounter && !(normalizeCounters(target)[massBase.withCounter] > 0)) return;
            if (massBase.addType) {
              const rec = ensure(target.instanceId);
              if (!rec.addedTypes.includes(massBase.addType)) rec.addedTypes.push(massBase.addType);
              grantKeywords(rec, massBase.keywords, source);
            }
            baseSets.push(massBase.count ? { hostId: target.instanceId, ts: effectTimestamp(source), power: n, toughness: n }
              : { hostId: target.instanceId, ts: effectTimestamp(source), ...(massBase.power !== undefined ? { power: massBase.power } : {}), toughness: massBase.toughness });
          });
          return;
        }
        const perSubject = zone === 'Battlefield' ? perSubjectCountOf(sentence) : null;
        if (perSubject) {
          const targets = perSubject.scope === 'own' ? field
            : seatsOf(state).filter(s => s !== side).flatMap(s => state?.[zoneKey(s, 'Battlefield')] || []);
          targets.forEach(target => {
            if (target.phasedOut || !isCreature(target)) return;
            if (perSubject.other && target.instanceId === source.instanceId) return;
            if (!(perSubject.either || [perSubject.words]).some(words => matchesSubtype(target, words, out))) return;
            const n = evaluateStaticCount(perSubject.count, state, side, { statics: out, selfId: target.instanceId, host: target, source });
            if (!n) return;
            const rec = ensure(target.instanceId);
            rec.powerDelta += perSubject.p * n;
            rec.toughnessDelta += perSubject.t * n;
          });
          return;
        }
        // EDHREC cluster 138 — "Each legendary creature you control gets
        // +1/+1" (Mirror Box) is the lord's sentence said per creature.
        const twoLord = sentence.match(TWO_SUBJECT_LORD_RE);
        if (twoLord && !conditionalTail(twoLord[5])) {
          const kws = expressibleKeywords(twoLord[5], parseKeywords(twoLord[5])), params = keywordParamsFrom(twoLord[5]);
          const first = subtypeWords(twoLord[1]), second = subtypeWords(twoLord[2]);
          field.forEach(target => {
            if (target.phasedOut || !isCreature(target)) return;
            if (!matchesSubtype(target, first, out) && !(target.instanceId !== source.instanceId && matchesSubtype(target, second, out))) return;
            const rec = ensure(target.instanceId);
            rec.powerDelta += toNumber(twoLord[3]);
            rec.toughnessDelta += toNumber(twoLord[4]);
            grantParams(rec, params, source);
            grantKeywords(rec, kws, source);
          });
          return;
        }
        // EDHREC cluster 360 — combat damage by toughness, and attacking
        // despite defender (toughnessDamage.js).
        const byToughness = zone === 'Battlefield' ? toughnessDamageOf(sentence) : null;
        if (byToughness || (zone === 'Battlefield' && defenderAttackOf(sentence))) {
          const targets = byToughness?.scope === 'all' ? seatsOf(state).flatMap(s => state?.[zoneKey(s, 'Battlefield')] || []) : field;
          targets.forEach(target => {
            if (target.phasedOut || !isCreature(target)) return;
            const rec = ensure(target.instanceId);
            if (!byToughness) { rec.attacksDespiteDefender = true; return; }
            if (byToughness.when === 'always' || rec.assignsByToughness !== 'always') rec.assignsByToughness = byToughness.when;
          });
          return;
        }
        // EDHREC cluster 356 — the wide lords (wideLordOf).
        const wide = zone === 'Battlefield' && !conditionalTail(sentence) ? wideLordOf(sentence) : null;
        if (wide) {
          const kws = expressibleKeywords(wide.tail, parseKeywords(wide.tail)), params = keywordParamsFrom(wide.tail);
          const targets = wide.scope === 'own' ? field : seatsOf(state).filter(s => wide.scope !== 'opponents' || s !== side).flatMap(s => state?.[zoneKey(s, 'Battlefield')] || []);
          targets.forEach(target => {
            if (target.phasedOut || !isCreature(target)) return;
            if (wide.other && target.instanceId === source.instanceId) return;
            // A changeling is every creature type (creatureTypeNames).
            const typed = wide.types && creatureTypeNames(target, out).some(type => wide.types.includes(type));
            if (wide.types && !typed && !(wide.tokens && target.isToken)) return;
            if (wide.keyword && hasKeywordWithStatics(target, wide.keyword, out) === !!wide.lacks) return;
            const rec = ensure(target.instanceId);
            rec.powerDelta += wide.p;
            rec.toughnessDelta += wide.t;
            grantParams(rec, params, source);
            grantKeywords(rec, kws, source);
          });
          return;
        }
        const lordText = FOR_EACH_ANY.test(sentence) ? sentence : sentence.replace(/^each (other )?(.+?) you control gets /i, '$1$2 you control get ');
        const own = lordText.match(LORD_RE);
        const everyone = !own && lordText.match(ALL_CHOSEN_LORD_RE);
        const m = own || everyone || lordText.match(OPP_LORD_RE);
        const lordX = !m && zone === 'Battlefield' ? lordXOf(sentence) : null;
        if (lordX) {
          const n = evaluateCount(lordX.count, state, side, { statics: out, selfId: source.instanceId });
          if (n) field.forEach(target => {
            if (target.phasedOut || !isCreature(target)) return;
            if (lordX.other && target.instanceId === source.instanceId) return;
            if (!matchesSubtype(target, lordX.words, out)) return;
            const rec = ensure(target.instanceId);
            rec.powerDelta += lordX.powerSign * (lordX.powerFixed ?? n);
            rec.toughnessDelta += lordX.toughnessSign * (lordX.toughnessFixed ?? n);
          });
          return;
        }
        if (m) {
          const otherOnly = !!m[1];
          const headNoun = m[3] || '';
          // "creatures" as the head noun means the subtype (if any) sits in
          // group 2; any other head noun IS the subtype ("Other Elves ...").
          const sub = ((m[2] || '') + (/^creatures?$/i.test(headNoun) ? '' : ` ${headNoun}`)).trim();
          // EDHREC — the tail takes the GRANT path's split rule (0.7.19): a
          // conditional tail refuses the whole sentence; a parameterised
          // keyword ("ward {1}", Flowering of the White Tree) is carried as
          // a parameter and the readable rest survives. `overclaimsKeyword`
          // used to refuse the whole sentence over the brace.
          if (conditionalTail(m[7])) return;
          const kws = expressibleKeywords(m[7], parseKeywords(m[7]));
          const params = keywordParamsFrom(m[7]);
          const words = subtypeWords(sub);
          if (!expressibleSubject(words)) return;
          const kinds = eitherKind(sub);
          const chosen = chosenSubjectOf(m[4], source);
          if (chosen === false) return;
          // Scale by the named counter on this source (Warcaller, Banner of Kinship).
          const counterScale = FOR_EACH_OWN_COUNTER.exec(sentence);
          const scale = counterScale ? toNumber(normalizeCounters(source)[counterScale[1].toLowerCase()]) : 1;
          const p = toNumber(m[5]) * scale;
          const t = toNumber(m[6]) * scale;
          // EDHREC — the opponents' anthem reaches every OTHER seat's field.
          const targets = own ? field
            : everyone ? seatsOf(state).flatMap(s => state?.[zoneKey(s, 'Battlefield')] || [])
            : seatsOf(state).filter(s => s !== side).flatMap(s => state?.[zoneKey(s, 'Battlefield')] || []);
          targets.forEach(target => {
            if (!isCreature(target)) return;
            if (otherOnly && (target.instanceId === source.instanceId || target.instanceId === source.attachedTo && /\bAura\b/.test(source.typeLine || ''))) return; // an Aura's "other" (Vampirism): than the one it enchants
            if (!ofEitherKind(target, kinds, out) || !boardWordsHold(state, target, words)) return;
            if (chosen && !chosen(target)) return;
            const rec = ensure(target.instanceId);
            rec.powerDelta += p;
            rec.toughnessDelta += t;
            grantParams(rec, params, source);
            grantKeywords(rec,kws,source);
          });
        }

        // EDHREC cluster 108 — "Permanents you control with counters on them
        // have ward {1}" (Innkeeper's Talent's level 2): a keyword-only grant
        // gated on the target carrying a counter of any kind, read live each
        // time the map is built. The Class level gates the sentence upstream.
        // EDHREC cluster 126 — Nowhere to Run: "Creatures your opponents
        // control can be the targets of spells and abilities as though they
        // didn't have hexproof. Ward abilities of those creatures don't
        // trigger." Stamped on every other seat's creatures; canTarget and
        // the ward readers (targeting.js) honour the stamps.
        const hexproofIgnored = /^creatures your opponents control can be the targets of spells and abilities as though they didn'?t have hexproof$/i.test(sentence);
        const wardSuppressed = /^ward abilities of those creatures don'?t trigger$/i.test(sentence);
        if (hexproofIgnored || wardSuppressed) {
          seatsOf(state).filter(s => s !== side).flatMap(s => state?.[zoneKey(s, 'Battlefield')] || []).forEach(target => {
            if (!isCreature(target)) return;
            const rec = ensure(target.instanceId);
            if (hexproofIgnored) rec.hexproofIgnored = true;
            if (wardSuppressed) rec.wardSuppressed = true;
          });
          return;
        }
        // EDHREC cluster 126 — "Each legendary permanent you control has ward
        // {2}" (Gold-Forged Thopteryx): the grant path for a legendary subject.
        const legendaryGrant = sentence.match(/^each legendary (permanent|creature) you control has (.+)$/i);
        if (legendaryGrant) {
          if (conditionalTail(legendaryGrant[2])) return;
          const kws = expressibleKeywords(legendaryGrant[2], parseKeywords(legendaryGrant[2]));
          const params = keywordParamsFrom(legendaryGrant[2]);
          if (kws.length === 0 && Object.keys(params).length === 0) return;
          field.forEach(target => {
            if (target.phasedOut || !/\blegendary\b/i.test(effectiveTypeLine(target))) return;
            if (/creature/i.test(legendaryGrant[1]) && !isCreature(target)) return;
            const rec = ensure(target.instanceId);
            grantParams(rec, params, source);
            grantKeywords(rec, kws, source);
          });
          return;
        }
        // EDHREC cluster 391 — "Each creature that's attacking one of your
        // opponents has trample." (Oviya, Automech Artisan): every creature
        // attacking a player other than the source's controller, whoever
        // controls it — not one attacking a planeswalker.
        const foeAttackerGrant = sentence.match(FOE_ATTACKER_GRANT_RE);
        if (foeAttackerGrant) {
          const kws = expressibleKeywords(foeAttackerGrant[1], parseKeywords(foeAttackerGrant[1]));
          if (kws.length === 0) return;
          seatsOf(state).flatMap(s => state?.[zoneKey(s, 'Battlefield')] || []).forEach(target => {
            if (target.phasedOut || !isCreature(target) || !target.attacking || target.attackingWalkerId || !target.attackingPlayer || target.attackingPlayer === side) return;
            grantKeywords(ensure(target.instanceId), kws, source);
          });
          return;
        }
        // EDHREC cluster 349 — "Other Rats you control have toxic 1"
        // (Karumonix, the Rat King): engine/toxic.js adds the granted amount.
        const toxicLord = toxicLordOf(sentence);
        if (toxicLord) {
          field.forEach(target => {
            if (target.phasedOut || target.instanceId === source.instanceId || !isCreature(target)) return;
            if (!creatureTypeNames(target, out).some(t => t.toLowerCase() === toxicLord.subtype)) return;
            const rec = ensure(target.instanceId);
            rec.grantedToxic = (rec.grantedToxic || 0) + toxicLord.amount;
          });
          return;
        }
        // EDHREC cluster 123 — "creatures you control with toxic have
        // lifelink" (Skrelv's Hive, corrupted): a keyword-only grant gated on
        // the target having toxic (engine/toxic.js), read live.
        const toxicGrant = sentence.match(/^creatures you control with toxic have (.+)$/i);
        if (toxicGrant) {
          if (conditionalTail(toxicGrant[1])) return;
          const kws = expressibleKeywords(toxicGrant[1], parseKeywords(toxicGrant[1]));
          if (kws.length === 0) return;
          field.forEach(target => {
            if (!isCreature(target) || !hasToxic(target, out)) return;
            grantKeywords(ensure(target.instanceId), kws, source);
          });
          return;
        }
        // EDHREC cluster 169 — Shalai's permanents half: planeswalkers you
        // control and other creatures you control have hexproof (the player
        // half is engine/playerProtection.js).
        if (/^you, planeswalkers you control, and other creatures you control have hexproof\.?$/i.test(sentence.trim())) {
          field.forEach(target => {
            if (target.phasedOut || target.instanceId === source.instanceId) return;
            if (!isCreature(target) && !/\bplaneswalker\b/i.test(effectiveTypeLine(target))) return;
            grantKeywords(ensure(target.instanceId), ['hexproof'], source);
          });
          return;
        }
        // EDHREC cluster 169 — Archetype of Imagination's keyword loss on
        // every opponent's creature.
        const oppLose = opponentsLoseKeywordOf(sentence);
        if (oppLose) {
          opponentsOf(state, side).flatMap(seat => state[zoneKey(seat, 'Battlefield')] || []).forEach(target => {
            if (target.phasedOut || !isCreature(target)) return;
            const rec = ensure(target.instanceId);
            rec.lostKeywords = [...new Set([...(rec.lostKeywords || []), oppLose])];
          });
          return;
        }
        // EDHREC cluster 169 — the target-gated grants (qualifiedGrantOf).
        const qualified = qualifiedGrantOf(sentence);
        if (qualified) {
          const gives = qualifiedGrantGives(qualified);
          if (!gives) return;
          // EDHREC cluster 540 — "During your turn, …" (Blacksmith's Talent).
          if (qualified.ownTurn && state.activePlayer !== side) return;
          const chosenPred = qualified.chosenType ? chosenSubjectOf('type', source) : null;
          if (chosenPred === false) return;
          (qualified.everyone ? allPermanents : field).forEach(target => {
            if (target.phasedOut || !isCreature(target)) return;
            if (chosenPred && !chosenPred(target)) return;
            if (qualified.other && target.instanceId === source.instanceId) return;
            if (!qualifiedTargetOk(qualified, target, allPermanents, out)) return;
            const rec = ensure(target.instanceId);
            grantParams(rec, gives.params, source);
            grantKeywords(rec, gives.kws, source);
          });
          return;
        }
        // EDHREC cluster 271 — Serra's Emissary: "You and creatures you
        // control have protection from the chosen card type." The creatures'
        // half; the player's is engine/playerProtection.js's.
        if (YOU_AND_CREATURES_PROTECTION.test(sentence)) {
          const quality = chosenCardTypeQuality(source);
          if (quality) field.forEach(target => {
            if (!target.phasedOut && isCreature(target)) grantParams(ensure(target.instanceId), { protection: [quality] }, source);
          });
          return;
        }
        const countered = sentence.match(/^(creatures?|permanents?) you control with (?:a |one or more )?counters? on (?:them|it) (?:have|has) (.+)$/i);
        if (countered) {
          if (conditionalTail(countered[2])) return;
          const kws = expressibleKeywords(countered[2], parseKeywords(countered[2]));
          const params = keywordParamsFrom(countered[2]);
          if (kws.length === 0 && Object.keys(params).length === 0) return;
          const wantsCreature = /^creature/i.test(countered[1]);
          field.forEach(target => {
            if (wantsCreature && !isCreature(target)) return;
            if (!Object.values(normalizeCounters(target)).some(n => n > 0)) return;
            const rec = ensure(target.instanceId);
            grantParams(rec, params, source);
            grantKeywords(rec, kws, source);
          });
          return;
        }
        // EDHREC cluster 553 — two card types, each permanent once: "artifacts
        // and creatures you control have ward {1}" (Thorin Oakenshield's story).
        const both = sentence.match(/^(other )?(artifacts|creatures|enchantments|lands) and (artifacts|creatures|enchantments|lands) you control have ([^\n.]+)/i);
        if (both && both[2].toLowerCase() !== both[3].toLowerCase()) {
          if (conditionalTail(both[4])) return;
          const kws = expressibleKeywords(both[4], parseKeywords(both[4])), params = keywordParamsFrom(both[4]);
          if (kws.length === 0 && Object.keys(params).length === 0) return;
          const named = [both[2], both[3]].map(noun => noun.toLowerCase());
          field.forEach(target => {
            if ((both[1] && target.instanceId === source.instanceId) || !named.some(noun => matchesSubtype(target, [noun]))) return;
            const rec = ensure(target.instanceId);
            grantParams(rec, params, source);
            grantKeywords(rec, kws, source);
          });
          return;
        }
        // Keyword-only grants ("Other artifacts you control have ward {2}").
        // No P/T, and the target need not be a creature.
        // EDHREC cluster 357 — and "Each artifact creature you control has
        // melee, trample, and haste" (Depthshaker Titan), said per creature.
        const g = sentence.replace(/^each (other )?/i, '$1').match(GRANT_RE);
        if (!g) return;
        // 0.7.19 — this path now splits the question the way the ATTACH path
        // has since 0.7.0 P5, and for the same reason. `overclaimsKeyword` is a
        // WHOLE-CLAUSE veto, so "Other artifacts you control have ward {2}"
        // (Bronze Guardian) yielded ['ward'], saw the `{`, and granted nothing
        // at all — while the identical wording on an Equipment granted
        // `keywordParams.ward = 2`, which `wardCost` charges. One sentence
        // shape, two answers, decided by which loop reached it first.
        //
        // The CONDITIONAL tail stays a whole-clause veto (the condition governs
        // the sentence); a parameterised or quoted keyword is dropped as one
        // ITEM and the readable rest survives.
        if (conditionalTail(g[4])) return;
        const kws = expressibleKeywords(g[4], parseKeywords(g[4]));
        const params = keywordParamsFrom(g[4]);
        if (kws.length === 0 && Object.keys(params).length === 0) return;
        const otherOnly = !!g[1];
        const headNoun = (g[3] || '').toLowerCase();
        const broad = /^(creatures?|permanents?)$/.test(headNoun);
        const sub = ((g[2] || '') + (broad ? '' : ` ${headNoun}`)).trim();
        const words = subtypeWords(sub);
        if (!expressibleSubject(words)) return;
        const kinds = eitherKind(sub);
        field.forEach(target => {
          if (otherOnly && (target.instanceId === source.instanceId || target.instanceId === source.attachedTo && /\bAura\b/.test(source.typeLine || ''))) return; // an Aura's "other" (Vampirism): than the one it enchants
          if (headNoun.startsWith('creature') && !isCreature(target)) return;
          if (!ofEitherKind(target, kinds) || !boardWordsHold(state, target, words)) return;
          const rec = ensure(target.instanceId);
          grantParams(rec,params,source);
          grantKeywords(rec,kws,source);
        });
      });
    });

    // ---- 0.7.21 ZL — a board-wide mana grant to this side's lands ----
    if (saying(field, mayGrant).some(card => staticClauses(card).some(landsManaGrantServed))) {
      field.forEach(land => {
        if (/\bland\b/i.test(String(land.typeLine || ''))) ensure(land.instanceId).manaGrantAny = true;
      });
    }

    // ---- 0.8.2 S13 — mana-bonus Auras on this side, host on either side ----
    // "Whenever enchanted land is tapped for mana, its controller adds an
    // additional {G}" is a trigger the engine has no tap event for; as a
    // BONUS on the host's own production it is exactly what the autotapper
    // and the float paths need, and the amount is what the card says.
    field.forEach(source => {
      if (!source.attachedTo) return;
      const host = allPermanents.find(c => c.instanceId === source.attachedTo);
      if (!host) return;
      const bonus = manaBonusOf(source, count => evaluateCount(count, state, side, { statics: out, selfId: source.instanceId }));
      if (!bonus) return;
      const rec = ensure(host.instanceId);
      rec.manaBonus = { ...(rec.manaBonus || {}) };
      Object.entries(bonus).forEach(([c, n]) => { rec.manaBonus[c] = (rec.manaBonus[c] || 0) + n; });
    });

    // EDHREC cluster 232 — a "Max speed —" mana line taps only at max speed:
    // stamped here for getManaProduction, as the multipliers below are.
    if (hasMaxSpeed(state, side)) field.forEach(c => {
      if (!c.phasedOut && /max speed/i.test(c.rulesText || '') && String(c.rulesText).split('\n').some(isMaxSpeedLine)) ensure(c.instanceId).maxSpeed = true;
    });
    // EDHREC cluster 555 — a mana line's "instead" that reads the initiative
    // or a completed dungeon (Sarevok's Tome, Undermountain Adventurer):
    // stamped here for getManaProduction, as max speed is.
    const initiative = state?.initiative === side, completed = (state?.dungeons?.[side]?.completed || []).length > 0;
    if (initiative || completed) field.forEach(c => {
      if (c.phasedOut || !DUNGEON_MANA_RE.test(c.rulesText || '')) return;
      if (initiative) ensure(c.instanceId).hasInitiative = true;
      if (completed) ensure(c.instanceId).completedDungeon = true;
    });

    // EDHREC cluster 308 — a mana line's restriction that reads the game, not
    // the board: Mirrex's "Activate only if this land entered this turn" and
    // Glistening Sphere's "… if an opponent has three or more poison
    // counters". Stamped open here for getManaProduction, as max speed is.
    saying(field, gatedMana).forEach(c => {
      if (c.phasedOut) return;
      const text = String(c.rulesText || '');
      if (/activate only if this (?:land|artifact|creature|permanent) entered this turn/i.test(text) && c.enteredTurn === turnOrdinal(state))
        (ensure(c.instanceId).manaGates ||= []).push('sourceEnteredThisTurn');
      const poison = text.match(/activate only if an opponent has (\w+) or more poison counters/i);
      const need = poison ? ({ one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 })[poison[1].toLowerCase()] ?? Number(poison[1]) : null;
      if (Number.isFinite(need) && opponentsOf(state, side).some(seat => (playerCountersOf(state, seat).poison || 0) >= need))
        (ensure(c.instanceId).manaGates ||= []).push('opponentPoisonAtLeast');
      const gySub = text.match(/activate only if there is an? ([A-Z][a-z-]+) card in your graveyard/i);
      if (gySub && (state?.[zoneKey(side, 'Graveyard')] || []).some(g => new RegExp(`\\b${gySub[1]}\\b`, 'i').test(g.typeLine || '') || /(?:^|\n)changeling\b/i.test(g.rulesText || '')))
        (ensure(c.instanceId).manaGates ||= []).push(`graveyardSubtypeAtLeast:${gySub[1]}`);
    });

    // A mana line sized by something no battlefield shows: a graveyard, the
    // cards drawn or the life gained this turn, a land played ("{B} for each
    // black creature card in your graveyard", Crypt of Agadeem). Stamped here
    // for getManaProduction, as the gates above are.
    saying(field, manaFact).forEach(c => {
      if (c.phasedOut) return;
      const facts = manaFactsOf(c, state, side);
      if (facts) ensure(c.instanceId).manaFacts = facts;
    });

    // ---- 0.8.5 S19 — mana multipliers and land echoes on this side ----
    // The factor is the PRODUCT over every multiplier this seat controls
    // (CR 616.1) and lands on every permanent of the seat — "you tap a
    // permanent" — while an echo lands on the seat's lands. Both are read by
    // getManaProduction, and only stamped when there is one, so a board
    // without them serialises exactly as before (see manaMultiplierOf).
    {
      const live = source => !source.phasedOut;
      const factor = saying(field, mayGrant).filter(live).reduce((f, source) =>
        staticClauses(source).reduce((g, s) => g * (manaMultiplierOf(s) || 1), f), 1);
      let echoAny = 0;
      const echoColors = {};
      saying(field, echoesMana).filter(live).forEach(source => {
        const echo = manaEchoOf(source);
        if (!echo) return;
        echoAny += echo.any;
        Object.entries(echo.colors).forEach(([c, n]) => { echoColors[c] = (echoColors[c] || 0) + n; });
      });
      const echoes = echoAny > 0 || Object.keys(echoColors).length > 0;
      field.forEach(target => {
        if (factor > 1) ensure(target.instanceId).manaMultiplier = factor;
        if (!echoes || !/\bland\b/i.test(String(target.typeLine || ''))) return;
        const rec = ensure(target.instanceId);
        if (echoAny > 0) rec.manaEcho = echoAny;
        if (Object.keys(echoColors).length > 0) rec.manaEchoColors = { ...echoColors };
      });
    }

    // ---- Attached auras / equipment on this side ----
    // EDHREC cluster 223 — and a soulbond pair's grants, read as attachment
    // grants on BOTH creatures (engine/soulbondGrant.js): one virtual source
    // per paired creature, carrying only the rewritten sentences.
    [...field, ...pairGrantSources(field)].forEach(source => {
      if (!source.attachedTo || source.phasedOut) return;
      // 0.6.3 — the host is found across BOTH battlefields, not just this one.
      // auras.js:49 picks its host from either side (that is what "Enchant
      // creature" means, and Control Magic-shaped auras depend on it), while
      // this scan only ever searched the aura's own field — so an aura sitting
      // on an OPPONENT's creature granted, and pumped, nothing at all.
      const host = allPermanents.find(c => c.instanceId === source.attachedTo);
      // EDHREC cluster 251 — the host locks (engine/hostLocks.js), on any
      // permanent the Aura enchants: attacking, blocking, its activated
      // abilities, its untap. A counter condition is read now.
      if (host && !host.phasedOut) for (const sentence of attachClauses(source)) {
        if (HOST_MUST_ATTACK_RE.test(sentence.trim())) ensure(host.instanceId).mustAttack = true;
        const lock = hostLockOf(sentence);
        if (!lock || (lock.counter && !((normalizeCounters(lock.counterOn === 'source' ? source : host)[lock.counter] || 0) > 0))) continue;
        if (lock.unlessMonarch && state?.monarch && (state[zoneKey(state.monarch, 'Battlefield')] || []).some(c => c.instanceId === host.instanceId)) continue;
        const rec = ensure(host.instanceId);
        if (lock.attack) { rec.cantAttack = true; rec.cantAttackBy = rec.cantAttackBy || source.name; }
        if (lock.block) rec.cantBlock = true;
        if (lock.untap) rec.doesntUntap = true;
        if (lock.activations) rec.activationProhibitedBy = [...(rec.activationProhibitedBy || []),
          { instanceId: source.instanceId, name: source.name, controller: side, scope: lock.activations, text: `${sentence.replace(/\.$/, '')}.` }];
      }
      if (host && !host.phasedOut && /\bfortification\b/i.test(effectiveTypeLine(source, out)) && /\bland\b/i.test(effectiveTypeLine(host, out))) {
        for (const sentence of attachClauses(source)) {
          const fm = sentence.match(/^fortified land (?:has|have|gains?)\s+(.+?)\.?$/i);
          if (!fm) continue;
          const kws = expressibleKeywords(fm[1], parseKeywords(fm[1]));
          if (kws.length) grantKeywords(ensure(host.instanceId), kws, source);
        }
      }
      // EDHREC cluster 359 — or made one by an attachment (Luxior's planeswalker).
      if (!host || host.phasedOut || !isCreature(host) && !/\bcreature\b/i.test(effectiveTypeLine(host, out))) return;
      if(!source.phasedOut&&!host.phasedOut){
        const rec=ensure(host.instanceId),timestamp=effectTimestamp(source);
        if(!rec.losesAbilities||timestamp>rec.abilityLossAt){
          const grants=attachedDamageAbilities(source).map((grant,index)=>({...grant,index,
            sourceId:source.instanceId,sourceEnteredAt:source.enteredAt??null,hostEnteredAt:host.enteredAt??null}));
          if(grants.length)rec.attachedDamageGrants=[...(rec.attachedDamageGrants||[]),...grants];
        }
      }
      // 0.7.0 P5 — walked SENTENCE BY SENTENCE through `attachClauses`, not
      // swept globally over the whole card. Global, this loop inherited none
      // of the guards `staticClauses` applies to every other static in the
      // file, and the one that mattered was `for each`: measured with a real
      // host on an otherwise empty board, Ancestral Mask granted +2/+2 with
      // zero other enchantments, Blackblade Reforged +1/+1 with zero lands,
      // and Conqueror's Flail +1/+1 for zero colours. A magnitude nobody can
      // compute must grant NOTHING, which is 0.6.2's rule and was already
      // written down one function away.
      const grantSentences = attachGrantSentences(source, host, state, out);
      grantSentences.forEach(sentence => {
        ATTACH_RE.lastIndex = 0;
        const m = ATTACH_RE.exec(sentence);
        if (!m) return;
        // 0.6.3 H3 — the P/T attach clause gets H1's rule too. 0.7.0 P5 splits
        // that rule in half: a CONDITIONAL tail still refuses the whole
        // sentence (the condition governs the +X/+Y as much as the keyword),
        // while a parameterised or quoted keyword is dropped as one ITEM and
        // the readable rest survives. Dragonfire Blade really does give +2/+2;
        // "hexproof from monocolored" is the only half nobody can serve.
        // EDHREC cluster 138 — the keywords may follow the for-each count
        // ("gets +1/+1 for each enchantment you control and has first
        // strike", Ethereal Armor).
        const forEach = attachForEachOf(sentence);
        const tail = m[4] ?? forEach?.tail;
        if (conditionalTail(tail)) return;
        const kws = expressibleKeywords(tail, parseKeywords(tail));
        // The one computable magnitude on this path. Counting the source
        // itself is correct — Thran Power Suit is an Equipment attached to it.
        // 0.8.0 S5 — or a count from the shared vocabulary, evaluated for the
        // SOURCE's controller ("lands you control" are the Equipment owner's,
        // whoever wears it) and excluding the source itself when it says
        // "other". A count nobody can evaluate grants nothing.
        let scale = 1;
        if (FOR_EACH_ATTACHED.test(sentence)) {
          scale = allPermanents.filter(c => c.attachedTo === host.instanceId).length;
        } else if (forEach) {
          if (!forEach.count) return;
          const n = evaluateStaticCount(forEach.count, state, side, { statics:out,selfId: forEach.ofHost ? host.instanceId : source.instanceId, host, source });
          if (n === null) return;
          scale = n;
        }
        const p = toNumber(m[2]) * scale;
        const t = toNumber(m[3]) * scale;
        const rec = ensure(host.instanceId);
        // Read from the WHOLE sentence, not just ATTACH_RE's tail group. That
        // group must follow the P/T immediately, and Thran Power Suit reads
        // "gets +1/+1 for each Aura and Equipment attached to it and has ward
        // {2}" — the ward sits past the for-each phrase and the tail never
        // reached it. Widening the tail to skip arbitrary text would let it
        // swallow a clause; scanning the sentence for the PARAMETER only does
        // not, because the sentence is already one attach static (colon,
        // trigger and duration lines are refused upstream).
        grantParams(rec,attachParams(sentence,state,side),source);
        rec.powerDelta += p;
        rec.toughnessDelta += t;
        grantKeywords(rec,kws,source);
        // EDHREC cluster 169 — "… and loses flying" (Colossus Hammer).
        lostKeywordsOf(sentence).forEach(kw => { rec.lostKeywords = [...new Set([...(rec.lostKeywords || []), kw])]; });
      });
      // EDHREC cluster 305 — the +X pumps (Chainsaw, Staff of Titania).
      grantSentences.forEach(sentence => {
        const pump = attachXPumpOf(sentence);
        // Opaline Bracers' "+X/+X … counters on this Equipment" is the own-counter pump's (cluster 247).
        if (!pump || attachOwnCounterPumpOf(sentence)) return;
        const n = evaluateStaticCount(pump.count, state, side, { statics: out, selfId: source.instanceId, host, source });
        if (!Number.isFinite(n)) return;
        const rec = ensure(host.instanceId);
        if (pump.power) rec.powerDelta += n;
        if (pump.toughness) rec.toughnessDelta += n;
      });
      // EDHREC cluster 247 — the pump sized by the attachment's own counters.
      grantSentences.forEach(sentence => {
        const counterType = attachOwnCounterPumpOf(sentence);
        if (!counterType) return;
        const n = Math.max(0, Number(normalizeCounters(source)[counterType]) || 0);
        const rec = ensure(host.instanceId);
        rec.powerDelta += n;
        rec.toughnessDelta += n;
      });
      // 0.6.3 — the keyword-only sibling, walked sentence by sentence so the
      // anchor can do its work. Cannot double-count with ATTACH_RE: that one
      // requires "creature gets +X/+Y", this one requires the sentence to
      // BEGIN "equipped/enchanted creature has|gains".
      // EDHREC cluster 138 — "Equipped creature has base power and toughness
      // 7/7" (Wrecking Ball Arm, Super State), "X/X, where X is your life
      // total" (Aettir and Priwen): a 7b set on the host, applied after the
      // scan. X is read now, for the source's controller.
      grantSentences.forEach(sentence => {
        const base = attachBaseOf(sentence);
        if (!base) return;
        const n = base.count ? evaluateCount(base.count, state, side, { statics: out, selfId: source.instanceId }) : null;
        const value = v => v === 'X' ? n : v;
        const power = value(base.power), toughness = value(base.toughness);
        if (!Number.isFinite(power) || !Number.isFinite(toughness)) return;
        baseSets.push({ hostId: host.instanceId, ts: effectTimestamp(source), power, toughness });
      });
      grantSentences.forEach(rawSentence => {
        // A base set's keywords follow it ("… 9/9 and has flying, …").
        const base = attachBaseOf(rawSentence);
        const sentence = base ? (base.tail && /^(?:has|have|gains?)\b/i.test(base.tail) ? `Equipped creature ${base.tail}` : '')
          // "Equipped creature can't be blocked and has shroud." (Whispersilk Cloak)
          : rawSentence.replace(/^((?:equipped|enchanted) creature) can['’]t be blocked,? and has\b/i, '$1 has');
        const hit = sentence.match(ATTACH_GRANT_SENTENCE);
        if (!hit) return;
        // 0.7.0 P5 — INEXPRESSIBLE_GRANT keeps its conditional and type-grant
        // arms as whole-clause vetoes; the parameterised and quoted keywords it
        // also listed are handled as ITEMS now, so a readable sibling survives.
        // Power Fist grants its trample and Winged Boots its flying; the quoted
        // triggered ability and the `ward {4}` stay unserved, and
        // unclaimedStaticRestriction names both so the report keeps refusing
        // the CARD.
        if (INEXPRESSIBLE_GRANT_CLAUSE.test(hit[1])) return;
        const lost = lostKeywordsOf(hit[1]);
        const kws = expressibleKeywords(hit[1], parseKeywords(hit[1])).filter(kw => !lost.includes(kw));
        const params = attachParams(hit[1], state, side);
        if (kws.length === 0 && Object.keys(params).length === 0) return;
        const rec = ensure(host.instanceId);
        grantParams(rec,params,source);
        grantKeywords(rec,kws,source);
        // "has defender and loses flying" (Sky Tether)
        if (lost.length) rec.lostKeywords = [...new Set([...(rec.lostKeywords || []), ...lost])];
      });
      // EDHREC cluster 354 — the quoted prevention (Caduceus): a damage
      // replacement on the host, collected by replacements.js.
      grantSentences.forEach(sentence => {
        if (/^(equipped|enchanted) creature\b/i.test(sentence) && HOST_PREVENT_ALL_QUOTE.test(sentence)) ensure(host.instanceId).preventAllDamage = true;
      });
      // 0.6.0 E6 — "Equipped/Enchanted creature … can't be blocked", the
      // PLAIN form only (Aqueous Form, Aether Tunnel). A sentence carrying
      // "except" or a condition is not expressible and stays a partial
      // claim — unclaimedStaticRestriction still names it, so the report
      // keeps refusing Canopy Cover and Security Bypass honestly.
      grantSentences.forEach(sentence => {
        if (!/^(equipped|enchanted) creature\b/i.test(sentence)) return;
        // 0.7.0 P6 — the three shapes the widened record made expressible, each
        // read from the same attach sentences as everything above.
        const rec = ensure(host.instanceId);
        const para = paraphrasedKeyword(sentence);
        // "Your opponents" are the Aura's controller's (CR 109.5): on another
        // player's creature that is no hexproof, and canTarget reads whose it is.
        if (para === 'hexproof' && !(state[zoneKey(side, 'Battlefield')] || []).some(c => c.instanceId === host.instanceId)) rec.shieldedBy = [...(rec.shieldedBy || []), side];
        else if (para && !rec.grantedKeywords.includes(para)) rec.grantedKeywords.push(para);
        const except = blockExceptFrom(sentence);
        if (except) rec.blockExcept = except;
        if (!/can't be blocked/i.test(sentence)) return;
        // EDHREC cluster 138 — "can't be blocked by creatures with power 2 or
        // less" (Wrecking Ball Arm) is a floor on the blocker's power, never
        // unblockable; any other "can't be blocked by …" grants nothing.
        if (/can't be blocked by\b/i.test(sentence)) {
          const floor = sentence.match(/can't be blocked by creatures with power (\d+) or less/i);
          if (floor) rec.minBlockerPower = Math.max(rec.minBlockerPower ?? -Infinity, Number(floor[1]) + 1);
          // EDHREC cluster 330 — Alpha Authority's one blocker at most.
          if (/can't be blocked by more than one creature/i.test(sentence)) rec.maxBlockers = Math.min(rec.maxBlockers ?? Infinity, 1);
          return;
        }
        // 0.6.0 E6 — the PLAIN form. `except` is served by blockExcept above;
        // `as long as` reaches here only when its condition already held, and
        // the synthetic sentence carries no such words.
        if (/except|as long as/i.test(sentence)) return;
        if (!rec.grantedKeywords.includes('unblockable')) rec.grantedKeywords.push('unblockable');
      });
    });

    // ---- CDA-defined P/T on this side (CR 604.3) ----
    // basePower/baseToughness REPLACE the printed star; counters, temp deltas
    // and anthem deltas still apply on top of them in getStats, which is the
    // layer order the CR gives (7a before 7c/7d). An unreadable CDA stamps
    // nothing — getStats' 0/1-style fallback owns that case.
    field.forEach(cardOnField => {
      if(cardOnField.phasedOut||out.get(cardOnField.instanceId)?.losesAbilities)return;
      const cda = parseCdaStats(cardOnField);
      if (!cda || !cda.readable) return;
      const n = evaluateCount(cda.count, state, side, {statics:out,selfId:cardOnField.instanceId});
      if (n === null) return;
      const rec = ensure(cardOnField.instanceId);
      if (!cda.toughnessOnly) rec.basePower = n;
      if (!cda.powerOnly) rec.baseToughness = n + (cda.toughnessPlus || 0);
      if (cda.toughnessCount) rec.baseToughness = evaluateCount(cda.toughnessCount, state, side, { statics: out, selfId: cardOnField.instanceId }) ?? 0;
    });
  });

  // Type additions precede effects that ask whether a creature is an artifact.
  for(const source of allPermanents){
    const shape=imprintCharacteristics(source);
    if(!shape||source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
    const exiled=lastImprintedCreature(state,source,seatsOf(state));if(!exiled)continue;
    const rec=ensure(source.instanceId),cda=parseCdaStats(exiled);
    const count=cda?.readable?evaluateCount(cda.count,state,exiled.owner,{statics:out,selfId:exiled.instanceId}):null;
    const printed=getStats(exiled);
    rec.basePower=count!==null&&!cda.toughnessOnly?count:printed.power;
    rec.baseToughness=count!==null&&!cda.powerOnly?count+(cda.toughnessPlus||0):printed.toughness;
    const head=effectiveTypeLine(source,out).split('—')[0].trim();
    rec.typeSetAt=effectTimestamp(source);
    rec.typeLineOverride=`${head} — ${[...new Set([shape.keepType,...creatureTypeNames(exiled)])].join(' ')}`;
  }

  // EDHREC cluster 138 — the static 7b sets, after every 7a definition, in
  // timestamp order: a later set wins. A toughness-only set (Maha) keeps its
  // own stamp so an older full set cannot overwrite it.
  baseSets.sort((a, b) => a.ts - b.ts).forEach(set => {
    // A later Oko +1 (a vanilla stamp: base 3/3 written on the card) beats an
    // older set, as temporaryBaseStats' cutoff already says.
    const host = allPermanents.find(c => c.instanceId === set.hostId);
    // EDHREC cluster 216 — so does a later earthbend's 0/0.
    if (set.ts < Math.max(host?.vanillaOf?.abilityLossAt ?? -1, host?.earthbentOf?.at ?? -1)) return;
    const rec = ensure(set.hostId);
    if (set.power !== undefined) {
      if (set.ts < (rec.baseSetAt ?? -1)) return;
      rec.basePower = set.power; rec.baseToughness = set.toughness; rec.baseSetAt = set.ts;
      delete rec.baseToughnessSetAt;
    } else if (set.ts >= Math.max(rec.baseSetAt ?? -1, rec.baseToughnessSetAt ?? -1)) {
      rec.baseToughness = set.toughness; rec.baseToughnessSetAt = set.ts;
    }
  });
  for(const card of allPermanents){
    const effect=temporaryBaseStats(card,out.get(card.instanceId));
    if(effect){const rec=ensure(card.instanceId);const keepToughness=(rec.baseToughnessSetAt??-1)>effect.timestamp;
      rec.basePower=effect.power;if(!keepToughness)rec.baseToughness=effect.toughness;rec.baseSetAt=effect.timestamp;}
  }

  // These records are derived again after counter, control, or zone changes.
  const liveSources = allPermanents.filter(c => !c.phasedOut && !out.get(c.instanceId)?.losesAbilities);
  // Revoker names a source, regardless of controller or activation zone.
  // Derive the prohibition after ability removal, so disabling the Revoker
  // releases every matching card immediately. Never stamp the cards themselves:
  // removing, blinking, renaming, or phasing the source must rebuild the answer.
  const namedLocks = liveSources.filter(c => c.chosenCardName && staticClauses(c).some(namedActivationProhibitionServed));
  // EDHREC cluster 132 — Pithing Needle's "unless they're mana abilities".
  const namedScope = source => namedActivationScopeOf(staticClauses(source).find(namedActivationProhibitionServed));
  if (namedLocks.length) {
    const cards = ['Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library'].flatMap(zone => allOf(state, zone));
    cards.push(...seatsOf(state).flatMap(side => commanderEntries(state[zoneKey(side, 'CommandZone')]).map(entry=>entry.commander)));
    for (const card of cards) {
      if (!card?.instanceId) continue;
      const locks = namedLocks.filter(source => cardHasName(card, source.chosenCardName));
      if (locks.length) ensure(card.instanceId).namedActivationLockedBy = locks.map(source => ({
        instanceId: source.instanceId, name: source.name, chosenCardName: source.chosenCardName, scope: namedScope(source)
      }));
    }
  }
  for(const source of saying(liveSources,assignsCombat))for(const line of String(source.rulesText||'').split('\n')){
    const shape=combatAssignmentShape(line);if(!shape)continue;
    const host=shape==='self'?source:allPermanents.find(c=>c.instanceId===source.attachedTo);
    if(host&&!host.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(host,out)))ensure(host.instanceId).assignAsUnblocked=true;
  }
  for (const source of saying(liveSources, activatesWithHaste)) {
    const side = seatsOf(state).find(s => (state[zoneKey(s, 'Battlefield')] || []).includes(source));
    for (const c of state[zoneKey(side, 'Battlefield')] || []) {
      if (!c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, out))) ensure(c.instanceId).activateAsThoughHaste = true;
    }
  }
  for (const source of saying(liveSources, countersMakeArtifacts)) {
    const side = seatsOf(state).find(s => (state[zoneKey(s, 'Battlefield')] || []).includes(source));
    for (const c of state[zoneKey(side, 'Battlefield')] || []) {
      if (c.phasedOut || !(normalizeCounters(c)['+1/+1'] > 0) || !/\bcreature\b/i.test(effectiveTypeLine(c, out))) continue;
      const rec = ensure(c.instanceId);
      if (!rec.addedTypes.includes('Artifact')) rec.addedTypes.push('Artifact');
      if (rec.typeLineOverride && !/\bartifact\b/i.test(rec.typeLineOverride)) rec.typeLineOverride = `Artifact ${rec.typeLineOverride}`;
    }
  }
  for (const source of saying(liveSources, pumpsNonartifacts)) {
    for (const line of String(source.rulesText || '').split('\n')) {
      const match = line.trim().match(NONARTIFACT_PUMP);
      if (!match) continue;
      for (const c of allPermanents) {
        const types = effectiveTypeLine(c, out);
        if (c.phasedOut || !/\bcreature\b/i.test(types) || /\bartifact\b/i.test(types)) continue;
        const rec = ensure(c.instanceId);
        rec.powerDelta += Number(match[1]); rec.toughnessDelta += Number(match[2]);
      }
    }
  }
  for(const card of allPermanents)if(!card.phasedOut){
    for(const keyword of counterKeywordsOf(card))grantKeywords(ensure(card.instanceId),[keyword],
      {enteredAt:card.counterTimestamps?.[keyword]??card.enteredAt??0});
    // EDHREC cluster 549 — a ward the permanent gained for as long as it stays
    // (Tasha, Unholy Archmage's −2: "That creature gains ward {2}"; graveyardGift.js).
    if(Number(card.gainedWard)>0){const rec=ensure(card.instanceId),at={enteredAt:card.enteredAt??0};grantKeywords(rec,['ward'],at);grantParams(rec,{ward:Number(card.gainedWard)},at);}
  }
  for(const rec of out.values())if(rec.abilityLossAt!=null){
    const grants=keywordGrants.filter(g=>g.rec===rec),surviving=grants.filter(g=>g.timestamp>rec.abilityLossAt||g.fromAbilityLoss&&g.timestamp===rec.abilityLossAt);
    const supplied=new Set(grants.flatMap(g=>g.keywords));
    rec.grantedKeywords=rec.grantedKeywords.filter(kw=>!supplied.has(kw)||surviving.some(g=>g.keywords.includes(kw)));
    rec.keywordParams={};rec.wardCosts=[];rec.lifeWardCosts=[];
    if (rec.annihilatorValues) rec.annihilatorValues = [];
    if (rec.mobilizeValues) rec.mobilizeValues = [];
    if (rec.afflictValues) rec.afflictValues = [];
    if (rec.renownValues) rec.renownValues = [];
    if (rec.toxicValues) rec.toxicValues = [];
    if (rec.rampageValues) rec.rampageValues = [];
    if (rec.poisonousValues) rec.poisonousValues = [];
    if (rec.absorbValues) rec.absorbValues = [];
    if (rec.keywordInstances) rec.keywordInstances = Object.fromEntries(Object.keys(rec.keywordInstances).map(kw => [kw, surviving.filter(g => g.keywords.includes(kw)).length]));
    for(const g of surviving)if(g.params)mergeKeywordParams(rec,g.params);
  }
  for(const card of allPermanents){
    const rec=out.get(card.instanceId);
    if(!rec||!card.tempKeywordLosses?.length)continue;
    rec.grantedKeywords=rec.grantedKeywords.filter(keyword=>{
      const loss=card.tempKeywordLosses.find(g=>g.keyword===keyword);
      return !loss||keywordGrants.some(g=>g.rec===rec&&g.keywords.includes(keyword)&&g.timestamp>loss.timestamp);
    });
  }
  // Deck D — Urborg, Tomb of Yawgmoth: a board-wide land TYPE grant to every
  // land on every field (CR 305.7 is not invoked — each land keeps its other
  // types), read by effectiveTypeLine and by the mana rules, so a Forest
  // under Urborg taps for {B} too. A phased-out Urborg, or one that has
  // lost its abilities, grants nothing.
  {
    // Land types an effect that began at `at` adds. An effect that SET the
    // land's types (Blood Moon) takes them away again when it is the later
    // one, and leaves them beside its own when it is the earlier (CR 613.7).
    const addLandTypes = (land, types, at) => {
      const rec = ensure(land.instanceId), line = String(rec.typeLineOverride || land.typeLine || '');
      const missing = types.filter(t => !new RegExp(`\\b${t}\\b`, 'i').test(line));
      if (!rec.typeLineOverride) missing.forEach(t => { if (!rec.addedTypes.includes(t)) rec.addedTypes.push(t); });
      else if (missing.length && at >= (rec.typeSetAt ?? -1)) {
        rec.typeLineOverride = `${line}${/[—–]/.test(line) ? '' : ' —'} ${missing.join(' ')}`;
        rec.landTypesAddedLater = true;
      }
    };
    const grants = new Map();
    saying(allPermanents, mayGrant).forEach(source => {
      if (!source || source.phasedOut || out.get(source.instanceId)?.losesAbilities) return;
      staticClauses(source).forEach(s => { const t = landTypeGrantOf(s); if (t) grants.set(t, Math.max(grants.get(t) ?? -1, effectTimestamp(source))); });
    });
    if (grants.size > 0) allPermanents.forEach(land => {
      if (!land || land.phasedOut || !/\bland\b/i.test(String(land.typeLine || ''))) return;
      grants.forEach((at, t) => addLandTypes(land, [t], at));
    });
    // EDHREC cluster 406 — Planar Nexus is every nonbasic land type itself;
    // Mycosynth Lattice makes every permanent an artifact.
    saying(allPermanents, mayGrant).forEach(source => {
      if (!source || source.phasedOut || out.get(source.instanceId)?.losesAbilities) return;
      const clauses = staticClauses(source);
      if (clauses.some(everyNonbasicTypeOf)) {
        const rec = ensure(source.instanceId);
        NONBASIC_LAND_TYPES.forEach(t => { if (!rec.addedTypes.includes(t)) rec.addedTypes.push(t); });
      }
      if (clauses.some(allPermanentsArtifactsOf)) allPermanents.forEach(c => {
        if (!c || c.phasedOut || /\bartifact\b/i.test(String(c.typeLine || ''))) return;
        const rec = ensure(c.instanceId);
        if (!rec.addedTypes.includes('Artifact')) rec.addedTypes.push('Artifact');
      });
    });
    // EDHREC cluster 406 — a land's type while a counter is on it: Eluge's
    // flood counters make it an Island; Ultima's blight counters take its
    // land types and abilities and leave "{T}: Add {C}." (the grant the
    // ability stamped on the land, read for as long as that counter is there).
    allPermanents.forEach(land => {
      if (!land || land.phasedOut || !land.counterTypeGrants) return;
      const counters = normalizeCounters(land);
      for (const [counter, grant] of Object.entries(land.counterTypeGrants)) {
        if (!(counters[counter] > 0)) continue;
        const rec = ensure(land.instanceId);
        if (grant.addType && !rec.addedTypes.includes(grant.addType) && !new RegExp(`\\b${grant.addType}\\b`, 'i').test(String(land.typeLine || ''))) rec.addedTypes.push(grant.addType);
        if (grant.blight) {
          rec.losesAbilities = true;
          rec.losesAbilitiesInLayerFour = true;
          rec.abilityLossSources = [...(rec.abilityLossSources || []), `counter:${counter}`];
          rec.abilityLossAt = Math.max(rec.abilityLossAt ?? -1, land.enteredAt ?? 0);
          const supertypes = String(land.typeLine || '').split(/\s*[—–]\s*/)[0].trim();
          rec.typeLineOverride = supertypes;
          rec.typeSetAt = Math.max(rec.typeSetAt ?? -1, land.enteredAt ?? 0);
          rec.manaGrant = 'C';
        }
      }
    });
    // EDHREC — and the own-lands form: every basic type on the CONTROLLER's lands.
    for (const side of (state && typeof state === 'object' ? seatsOf(state) : [])) {
      const field = state[zoneKey(side, 'Battlefield')] || [];
      const everyType = saying(field, mayGrant).filter(source => source && !source.phasedOut && !out.get(source.instanceId)?.losesAbilities &&
        staticClauses(source).some(s => !!ownLandsEveryTypeOf(s)));
      if (!everyType.length) continue;
      const at = Math.max(...everyType.map(effectTimestamp));
      field.forEach(land => {
        if (land && !land.phasedOut && /\bland\b/i.test(String(land.typeLine || ''))) addLandTypes(land, ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'], at);
      });
    }
  }
  // ---- EDHREC — quoted mana abilities granted to a side's permanents ----
  // (see manaGrantOf). A conditional grant (The World Tree) arrives through
  // activeGrantSentences only while its count holds; a source that lost its
  // abilities was blanked above and grants nothing. EDHREC cluster 143 — and
  // an emblem's (its virtual source), and an Aura's or Equipment's to the
  // permanent it is on, on either side ("Equipped creature has …", Paradise
  // Mantle; "Enchanted land has …", Abundant Growth). After the land type
  // grants, so a land that is a Swamp only through Urborg is a Swamp here
  // (Liliana of the Dark Realms' emblem); a grant the receiver's ability loss
  // removes is not stamped (grantSurvivesLoss).
  for (const side of (state && typeof state === 'object' ? seatsOf(state) : [])) {
    const field = state[zoneKey(side, 'Battlefield')] || [];
    [...saying(field, mayGrant), ...quotedEmblemsOf(state, side).map(quotedEmblemCard)].forEach(source => {
      activeGrantSentences(source, state, side).forEach(sentence => {
        const grant = manaGrantOf(sentence);
        if (!grant) return;
        // EDHREC cluster 335 — a typed grant reaches its type, every seat's for "All Slivers".
        const line = wholeManaLine(source, grant.line);
        // "Artifact creatures you control have …" (Ambulatory Reactor): a card type, no creature type.
        const typedMatch = target => !target.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(target, out)) && (CARD_TYPE_WORD.test(grant.type || '')
          ? new RegExp(`\\b${grant.type}\\b`, 'i').test(effectiveTypeLine(target, out)) :
          creatureTypeNames(target, out).some(type => (grant.types || [grant.type]).includes(String(type).toLowerCase())));
        (grant.subject === 'typeAll' ? allPermanents : field).forEach(target => {
          if (!(grant.type || grant.types ? typedMatch(target) : manaGrantSubjectMatches(grant.subject, target, out))) return;
          if (grant.other && target.instanceId === source.instanceId || grant.legendary && !/\blegendary\b/i.test(effectiveTypeLine(target, out))) return;
          const rec = ensure(target.instanceId);
          if (!grantSurvivesLoss(rec, source)) return;
          if (!rec.manaGrants.includes(line)) rec.manaGrants.push(line);
        });
      });
    });
    field.forEach(source => {
      if (!source.attachedTo || source.phasedOut) return;
      const host = allPermanents.find(c => c.instanceId === source.attachedTo);
      if (!host || host.phasedOut) return;
      String(source.rulesText || '').split('\n').map(line => line.replace(/\([^)]*\)/g, '').trim()).forEach(line => {
        const grant = attachedManaGrantOf(line);
        if (!grant) return;
        const tl = effectiveTypeLine(host, out).toLowerCase();
        if (grant.host !== 'permanent' && !new RegExp(`\\b${grant.host}\\b`).test(tl)) return;
        const rec = ensure(host.instanceId);
        if (!grantSurvivesLoss(rec, source)) return;
        if (!rec.manaGrants.includes(grant.line)) rec.manaGrants.push(grant.line);
      });
    });
  }
  // ---- EDHREC — the board mana bonuses and the typed permanent echo ----
  // Crypt Ghast's "Whenever you tap a Swamp for mana, add an additional {B}"
  // lands on every Swamp its controller controls — by EFFECTIVE type, so a
  // Forest under Urborg counts, which is why this pass runs after the land
  // type grants above; Forsaken Monument's "Whenever you tap a permanent for
  // {C}, add an additional {C}" is a typed echo on every permanent the seat
  // controls, added by getManaProduction only when the tap produced that
  // type. A phased-out source, or one that has lost its abilities, adds
  // nothing.
  for (const side of (state && typeof state === 'object' ? seatsOf(state) : [])) {
    const field = state[zoneKey(side, 'Battlefield')] || [];
    const live = source => source && !source.phasedOut && !out.get(source.instanceId)?.losesAbilities;
    const boardBonuses = [...saying(field, boardManaBonus).filter(live).flatMap(source => printedLines(source).map(manaBoardBonusOf).filter(Boolean)),
      ...(state.temporaryManaBonuses||[]).filter(b=>b.untilTurn===turnOrdinal(state))];
    const typedEchoes = saying(field, typedManaEcho).filter(live).flatMap(source => printedLines(source).map(manaTypedEchoOf).filter(Boolean));
    if (!boardBonuses.length && !typedEchoes.length) continue;
    field.forEach(target => {
      if (!target || target.phasedOut) return;
      const tl = effectiveTypeLine(target, out).toLowerCase();
      boardBonuses.forEach(({ subject, bonus }) => {
        const admits = subject === 'permanent' || (subject === 'land' ? /\bland\b/.test(tl) : new RegExp(`\\b${subject}\\b`).test(tl));
        if (!admits) return;
        const rec = ensure(target.instanceId);
        rec.manaBonus = { ...(rec.manaBonus || {}) };
        Object.entries(bonus).forEach(([c, n]) => { rec.manaBonus[c] = (rec.manaBonus[c] || 0) + n; });
      });
      typedEchoes.forEach(({ letter, subject }) => {
        if (subject === 'land' && !/\bland\b/.test(tl)) return;
        const rec = ensure(target.instanceId);
        rec.manaEchoColors = { ...(rec.manaEchoColors || {}), [letter]: ((rec.manaEchoColors || {})[letter] || 0) + 1 };
      });
    });
  }
  // ---- EDHREC cluster 164 — the mana triggers (see MANA_BONUS_ANY_ATTACHED_RE) ----
  // Each stamps the tapped permanent's own record, which getManaProduction
  // reads where every option is minted: an any-colour bonus, an echo of the
  // produced type (the controller's own permanents, or every player's lands),
  // a chosen-colour echo on every basic land, a basic-land multiplier.
  {
    const seats = state && typeof state === 'object' ? seatsOf(state) : [];
    const fieldOf = side => (state[zoneKey(side, 'Battlefield')] || []).filter(c => c && !c.phasedOut);
    const typeOf = c => effectiveTypeLine(c, out).toLowerCase();
    for (const side of seats) {
      for (const source of saying(state[zoneKey(side, 'Battlefield')] || [], manaTrigger)) {
        if (source.phasedOut || out.get(source.instanceId)?.losesAbilities) continue;
        for (const line of printedLines(source)) {
          if (MANA_BONUS_ANY_ATTACHED_RE.test(line) && source.attachedTo) {
            const host = seats.flatMap(fieldOf).find(c => c.instanceId === source.attachedTo);
            if (host && /\bland\b/.test(typeOf(host))) { const rec = ensure(host.instanceId); rec.manaBonusAny = (rec.manaBonusAny || 0) + 1; }
          }
          if (MANA_BONUS_ANY_MONARCH_RE.test(line) && state.monarch === side)
            fieldOf(side).filter(c => /\bland\b/.test(typeOf(c))).forEach(c => { const rec = ensure(c.instanceId); rec.manaBonusAny = (rec.manaBonusAny || 0) + 1; });
          const echo = line.match(MANA_ECHO_SUBJECT_RE);
          if (echo) {
            const subject = echo[1].toLowerCase();
            fieldOf(side).filter(c => subject === 'permanent' || (subject === 'nonland permanent' ? !/\bland\b/.test(typeOf(c))
              : subject === 'artifact token' ? !!c.isToken && /\bartifact\b/.test(typeOf(c)) : new RegExp(`\\b${subject}\\b`).test(typeOf(c))))
              .forEach(c => { const rec = ensure(c.instanceId); rec.manaEcho = (rec.manaEcho || 0) + 1; });
          }
          if (MANA_ECHO_EVERY_PLAYER_RE.test(line))
            seats.flatMap(fieldOf).filter(c => /\bland\b/.test(typeOf(c))).forEach(c => { const rec = ensure(c.instanceId); rec.manaEcho = (rec.manaEcho || 0) + 1; });
          if (MANA_ECHO_BASIC_CHOSEN_RE.test(line)) {
            const letter = COLOR_WORD_TO_LETTER[String(source.chosenColor || '').toLowerCase()];
            if (letter) seats.flatMap(fieldOf).filter(c => /\bbasic\b/.test(typeOf(c)) && /\bland\b/.test(typeOf(c))).forEach(c => {
              const rec = ensure(c.instanceId);
              rec.manaEchoColors = { ...(rec.manaEchoColors || {}), [letter]: ((rec.manaEchoColors || {})[letter] || 0) + 1 };
            });
          }
          const basicMult = line.match(MANA_MULTIPLIER_BASIC_RE);
          if (basicMult) {
            const factor = MANA_MULTIPLIER_WORDS[basicMult[1].toLowerCase()] || 1;
            fieldOf(side).filter(c => /\bbasic\b/.test(typeOf(c)) && /\bland\b/.test(typeOf(c))).forEach(c => {
              const rec = ensure(c.instanceId); rec.manaMultiplier = (rec.manaMultiplier || 1) * factor;
            });
          }
        }
      }
    }
  }
  // A granted equip ability is additional to the Equipment's printed equip
  // abilities. Recompute the grant from live control, types and metalcraft.
  for(const side of seatsOf(state)){
    const field=state?.[zoneKey(side,'Battlefield')]||[];
    const equips=saying(field,grantsEquip);if(!equips.length)continue;
    const artifacts=field.filter(c=>!c.phasedOut&&/\bartifact\b/i.test(effectiveTypeLine(c,out))).length;
    for(const source of equips){
      if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
      for(const [index,line] of printedLines(source).entries()){
        const timing = instantEquipOf(line);
        if (timing && (!timing.ownTurnOnly || state.activePlayer === side)) {
          for (const target of field) if (!target.phasedOut) ensure(target.instanceId).equipInstantSpeed = true;
        }
        const grant=equipGrantOf(line);if(!grant||artifacts<grant.artifacts)continue;
        for(const target of field){
          if(target.phasedOut||!/\bequipment\b/i.test(effectiveTypeLine(target,out)))continue;
          const rec=ensure(target.instanceId);
          if(rec.losesAbilities&&effectTimestamp(source)<=rec.abilityLossAt)continue;
          rec.equipGrants=[...(rec.equipGrants||[]),{...grant,index,sourceId:source.instanceId,sourceName:source.name,
            sourceEnteredAt:source.enteredAt??null,hostEnteredAt:target.enteredAt??null}];
        }
      }
    }
  }
  // EDHREC cluster 143 — activated abilities granted in quotation marks
  // (engine/grantedActivations.js): an Aura's or Equipment's to its creature
  // (Umbral Mantle, Thornbite Staff), a class grant to the permanents it names
  // (Bootleggers' Stash's lands, Zombie Master's other Zombies). Compiled as
  // the permanent that has them (abilities.js compileAbilities); a grant from
  // a source that lost its abilities, or older than the host's loss, is gone.
  {
    const seated=read=>seatsOf(state).flatMap(side=>read(state?.[zoneKey(side,'Battlefield')]||[]).map(card=>({card,side})));
    // Every grant of this kind is a text in quotation marks.
    const granting=seated(field=>saying(field,quotes)),everyone=granting.length?seated(field=>field):[];
    const stamp=(source,target,text,index,kind)=>{
      const rec=ensure(target.instanceId);
      if(!grantSurvivesLoss(rec,source))return;
      rec.grantedActivations=[...(rec.grantedActivations||[]),{text,index,kind,sourceId:source.instanceId,sourceName:source.name,
        sourceEnteredAt:source.enteredAt??null,hostEnteredAt:target.enteredAt??null}];
    };
    for(const {card:source,side} of granting){
      if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
      // EDHREC cluster 223 — a soulbond pair's quoted activated grants reach
      // both creatures while they are paired.
      const partnerRef=source.pairedWith,partner=partnerRef&&everyone.find(e=>e.card.instanceId===partnerRef.id&&(e.card.enteredAt??null)===(partnerRef.enteredAt??null)&&e.card.pairedWith?.id===source.instanceId)?.card;
      if(partner)String(source.rulesText||'').split('\n').forEach((line,lineIndex)=>{
        const sentence=pairGrantSentence(line);
        if(!sentence)return;
        attachedActivatedGrantsOf(sentence).forEach((quote,q)=>{stamp(source,source,quote,lineIndex*10+q,'paired');stamp(source,partner,quote,lineIndex*10+q,'paired');});
      });
      for(const [lineIndex,line] of String(source.rulesText||'').split('\n').entries()){
        if(source.attachedTo){
          const host=everyone.find(e=>e.card.instanceId===source.attachedTo)?.card;
          if(host&&!host.phasedOut&&new RegExp(`\\b${attachedGrantHostKind(line)}\\b`,'i').test(effectiveTypeLine(host,out)))
            attachedActivatedGrantsOf(line).forEach((quote,q)=>stamp(source,host,quote,lineIndex*10+q,'attached'));
        }
        // EDHREC cluster 542 — loyalty abilities granted to its controller's
        // planeswalkers (Ichormoon Gauntlet), each stamped as a loyalty line.
        const loyal=classLoyaltyGrantsOf(line);
        if(loyal)for(const {card:target,side:targetSide} of everyone)
          if(targetSide===side&&!target.phasedOut&&/\bplaneswalker\b/i.test(effectiveTypeLine(target,out)))
            loyal.forEach((text,q)=>stamp(source,target,text,lineIndex*10+q,'classLoyalty'));
        const grant=classActivatedGrantOf(line);
        if(!grant)continue;
        for(const {card:target,side:targetSide} of everyone)
          if(classGrantReaches(grant,source,side,target,targetSide,effectiveTypeLine(target,out),creatureTypeNames(target,out))&&
            (!grant.color||cardColors(target,out).has(grant.color)))
            stamp(source,target,grant.quote,lineIndex*10,'class');
      }
    }
  }
  // EDHREC cluster 415 — "has all activated abilities of …" (Marvin,
  // Murderous Mimic; Necrotic Ooze; Drana and Linvala): each donor's printed
  // activated abilities, stamped on the host as granted activations keyed by
  // the donor (engine/borrowedActivations.js), for as long as it qualifies.
  {
    const fieldOf=side=>(state?.[zoneKey(side,'Battlefield')]||[]).filter(c=>!c.phasedOut);
    const creature=card=>/\bcreature\b/i.test(effectiveTypeLine(card,out));
    for(const side of seatsOf(state))for(const source of saying(state?.[zoneKey(side,'Battlefield')]||[],borrowsActivations)){
      if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
      for(const [lineIndex,line] of String(source.rulesText||'').split('\n').entries()){
        const shape=borrowedActivationsOf(line,source);
        if(!shape)continue;
        // EDHREC cluster 416 — the hosts: the source itself, or its
        // controller's creatures with +1/+1 counters (Agatha's Soul
        // Cauldron), or its controller's Foods (Hazel's Brewmaster).
        const hosts=shape.hosts==='yourCountered'?fieldOf(side).filter(c=>creature(c)&&(Number(c.counters?.['+1/+1'])||0)>0)
          :shape.hosts==='yourFoods'?fieldOf(side).filter(c=>/\bfood\b/i.test(effectiveTypeLine(c,out)))
          :[source];
        const donors=shape.donors==='yourOtherNames'?fieldOf(side).filter(c=>c.instanceId!==source.instanceId&&c.name!==source.name&&creature(c))
          :shape.donors==='opponentCreatures'?seatsOf(state).filter(s=>s!==side).flatMap(s=>fieldOf(s).filter(creature))
          :shape.donors==='linkedExile'?cardsExiledBy(state,source).map(x=>x.card).filter(c=>/\bcreature\b/i.test(c.typeLine||''))
          :seatsOf(state).flatMap(s=>(state?.[zoneKey(s,'Graveyard')]||[]).filter(c=>/\bcreature\b/i.test(c.typeLine||'')));
        for(const host of hosts){
          if(out.get(host.instanceId)?.losesAbilities)continue;
          for(const donor of donors)for(const [index,text] of borrowableLinesOf(donor,host)){
            const rec=ensure(host.instanceId);
            rec.grantedActivations=[...(rec.grantedActivations||[]),{text,index:lineIndex*1000+index,kind:'borrowed',sourceId:donor.instanceId,sourceName:donor.name,
              sourceEnteredAt:donor.enteredAt??null,hostEnteredAt:host.enteredAt??null,...(shape.anyColor?{anyColor:true}:{})}];
          }
        }
      }
    }
  }
  // Blocking restrictions read final stats, including anthems and counters.
  // Layer 7c counts other creatures, once per matching permanent, using
  // the types derived above. Opposing creatures and tokens count too.
  // EDHREC cluster 335 — Sliver Legion: each creature of the type gets the
  // bonus once for every other permanent of that type on the battlefield.
  for(const anthem of saying(liveSources,typedCountAnthem).flatMap(source=>printedLines(source).map(typedCountAnthemOf).filter(Boolean))){
    const kin=allPermanents.filter(c=>!c.phasedOut&&creatureTypeNames(c,out).includes(anthem.type));
    for(const creature of kin){
      if(!/\bcreature\b/i.test(effectiveTypeLine(creature,out)))continue;
      const count=kin.length-1;if(count<=0)continue;
      const rec=ensure(creature.instanceId);rec.powerDelta+=anthem.power*count;rec.toughnessDelta+=anthem.toughness*count;
    }
  }
  const sharedAnthems=saying(liveSources,sharedTypeAnthem).flatMap(source=>printedLines(source).map(sharedCreatureTypeAnthemOf).filter(Boolean));
  if(sharedAnthems.length){
    const creatures=allPermanents.filter(c=>!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,out)));
    const types=new Map(creatures.map(c=>[c.instanceId,new Set(creatureTypeNames(c,out))]));
    for(const creature of creatures){
      const ownTypes=types.get(creature.instanceId);
      const count=creatures.filter(other=>other.instanceId!==creature.instanceId&&[...types.get(other.instanceId)].some(type=>ownTypes.has(type))).length;
      if(!count)continue;
      const rec=ensure(creature.instanceId);
      for(const anthem of sharedAnthems){rec.powerDelta+=anthem.power*count;rec.toughnessDelta+=anthem.toughness*count;}
    }
  }
  // These are restrictions on blocks, not abilities granted to the attacker.
  for(const side of seatsOf(state)){
    const field=state?.[zoneKey(side,'Battlefield')]||[];
    for(const source of saying(field,mayStopBlocks)){
      if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
      for(const shape of powerBlockRestrictions(source)){
        const sourcePower=getStats(source,staticsFor(out,source)).power;
        // EDHREC cluster 333 — "Slivers can't be blocked except by Slivers"
        // reaches every seat's Slivers.
        const reach=shape.kind==='typedExcept'&&!shape.own?seatsOf(state).flatMap(s=>state?.[zoneKey(s,'Battlefield')]||[]):field;
        for(const target of reach){
          if(target.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(target,out)))continue;
          if(shape.selfOnly&&target.instanceId!==source.instanceId)continue;
          if(shape.kind==='typedExcept'&&!creatureTypeNames(target,out).some(t=>shape.subjects.includes(t)))continue;
          const rec=ensure(target.instanceId);
          if(shape.kind==='typedExcept')rec.blockExceptTypes=[...(rec.blockExceptTypes||[]),shape.blockers];
          if(shape.kind==='sourcePower'&&Number.isFinite(sourcePower))rec.minBlockerPower=Math.max(rec.minBlockerPower??-Infinity,sourcePower);
          if(shape.kind==='powerPair')rec.powerBlockRestrictions=[...(rec.powerBlockRestrictions||[]),shape];
          if(shape.kind==='floor')rec.minBlockerPower=Math.max(rec.minBlockerPower??-Infinity,shape.min);
          // EDHREC cluster 330 — a ceiling, "greater power", one blocker at most.
          if(shape.kind==='ceiling')rec.maxBlockerPower=Math.min(rec.maxBlockerPower??Infinity,shape.max);
          if(shape.kind==='notGreater')rec.blockerPowerAtMostOwn=true;
          if(shape.kind==='maxBlockers')rec.maxBlockers=Math.min(rec.maxBlockers??Infinity,shape.max);
        }
      }
    }
  }
  // EDHREC cluster 335 — Diffusion Sliver's ward on its controller's Slivers.
  for(const side of seatsOf(state)){
    const field=state?.[zoneKey(side,'Battlefield')]||[];
    for(const source of saying(field,typedWard)){
      if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
      for(const ward of printedLines(source).map(typedWardTriggerOf).filter(Boolean))
        for(const target of field)
          if(!target.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(target,out))&&creatureTypeNames(target,out).includes(ward.type)){
            const rec=ensure(target.instanceId);rec.wardCosts=[...(rec.wardCosts||[]),ward.cost];
          }
    }
  }
  // EDHREC cluster 336 — Teferi, Temporal Archmage's emblem: "You may activate
  // loyalty abilities of planeswalkers you control on any player's turn any
  // time you could cast an instant." — read by compileAbilities' timing and
  // the untap step's once-per-turn reset.
  for(const side of seatsOf(state)){
    if(!quotedEmblemsOf(state,side).some(e=>instantLoyaltyClause(e.text)&&/\bplaneswalkers you control\b/i.test(e.text)))continue;
    for(const walker of state?.[zoneKey(side,'Battlefield')]||[])
      if(!walker.phasedOut&&/\bplaneswalker\b/i.test(effectiveTypeLine(walker,out)))ensure(walker.instanceId).instantLoyalty=true;
  }
  // EDHREC cluster 253 — unleash: "It can't block as long as it has a +1/+1
  // counter on it."
  for(const side of seatsOf(state))for(const card of saying(state?.[zoneKey(side,'Battlefield')]||[],printsUnleash)){
    if(card.phasedOut||out.get(card.instanceId)?.losesAbilities)continue;
    if((normalizeCounters(card)['+1/+1']||0)>0)ensure(card.instanceId).cantBlock=true;
  }
  // EDHREC cluster 132 — the type locks (Cursed Totem, Null Rod, Damping
  // Matrix, Linvala, Karn, The Immortal Sun) and Grand Abolisher's ability
  // half, stamped on the BATTLEFIELD permanents they lock: "abilities of
  // creatures" are abilities of creature permanents (CR 109.2), so cycling or
  // ninjutsu from the hand stays legal. After every type edit, so an animated
  // land or a crewed Vehicle is seen as the creature it is.
  {
    const locks=[];
    for(const side of seatsOf(state))for(const source of saying(state?.[zoneKey(side,'Battlefield')]||[],locksActivations)){
      if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
      for(const line of printedLines(source)){
        const shape=activationProhibitionOf(line);
        if(shape)locks.push({...shape,seat:side,source,text:line});
        if(side===state?.activePlayer&&cantCastDuringMyTurnOf(line)==='spellsAndAbilities')
          locks.push({types:['artifact','creature','enchantment'],opponentsOnly:true,scope:'all',why:'turn',seat:side,source,text:line});
      }
    }
    if(locks.length)for(const side of seatsOf(state))for(const card of state?.[zoneKey(side,'Battlefield')]||[]){
      if(card.phasedOut)continue;
      const typeLine=effectiveTypeLine(card,out);
      for(const lock of locks){
        if(lock.opponentsOnly&&lock.seat===side)continue;
        if(!lock.types.some(t=>new RegExp(`\\b${t}\\b`,'i').test(typeLine)))continue;
        const rec=ensure(card.instanceId);
        rec.activationProhibitedBy=[...(rec.activationProhibitedBy||[]),{instanceId:lock.source.instanceId,name:lock.source.name,
          controller:lock.seat,scope:lock.scope,text:lock.text,...(lock.why?{why:lock.why}:{})}];
      }
    }
  }
  // EDHREC cluster 132 — Moat, Stormtide Leviathan ("Creatures without
  // flying [or islandwalk] can't attack.") and Sandwurm Convergence
  // ("Creatures with flying can't attack you or planeswalkers you control."),
  // read after every keyword grant so a granted flier may attack.
  for(const side of seatsOf(state))for(const source of saying(state?.[zoneKey(side,'Battlefield')]||[],restrictsAttacks)){
    if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
    for(const shape of printedLines(source).map(keywordAttackRestrictionOf).filter(Boolean)){
      for(const other of seatsOf(state))for(const c of state?.[zoneKey(other,'Battlefield')]||[]){
        if(c.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(c,out)))continue;
        // EDHREC cluster 502 — Ensnaring Bridge: a creature of any seat whose
        // power is greater than the cards in the Bridge's controller's hand.
        if(shape.kind==='powerOverHand'){
          if(getStats(c,staticsFor(out,c)).power>(state?.[zoneKey(side,'Hand')]||[]).length){const rec=ensure(c.instanceId);rec.cantAttack=true;rec.cantAttackBy=rec.cantAttackBy||source.name;}
          continue;
        }
        // EDHREC cluster 391 — or its creature type, its name, an Aura of the
        // restriction's controller on it.
        const has=shape.keywords?shape.keywords.some(k=>hasKeywordWithStatics(c,k,out))
          :shape.kind==='subtype'?creatureTypeNames(c,out).some(t=>String(t).toLowerCase()===shape.subtype.toLowerCase())
          :shape.kind==='named'?String(currentNames(state)(c)||'').toLowerCase()===shape.name.toLowerCase()
          :shape.kind==='enchantedByYourAura'?(state?.[zoneKey(side,'Battlefield')]||[]).some(a=>!a.phasedOut&&a.attachedTo===c.instanceId&&/\baura\b/i.test(effectiveTypeLine(a,out))):false;
        if(shape.kind==='without'&&!has){const rec=ensure(c.instanceId);rec.cantAttack=true;rec.cantAttackBy=rec.cantAttackBy||source.name;}
        if(shape.kind!=='without'&&has&&other!==side){const rec=ensure(c.instanceId);rec.cantAttackSeats=[...new Set([...(rec.cantAttackSeats||[]),side])];}
      }
    }
  }
  // EDHREC cluster 427 — Orzhov Advokist: a player who took its counters
  // can't attack its controller or their planeswalkers until its
  // controller's next turn (engine/eachPlayerCounters.js).
  for(const lock of state?.attackLocks||[]){
    if(turnOrdinal(state)>=lock.untilOrdinal)continue;
    for(const c of state?.[zoneKey(lock.seat,'Battlefield')]||[]){
      if(c.phasedOut)continue;
      const rec=ensure(c.instanceId);rec.cantAttackSeats=[...new Set([...(rec.cantAttackSeats||[]),lock.protect])];
    }
  }
  // EDHREC cluster 184 — Glacial Chasm: its controller's creatures can't attack.
  for(const side of seatsOf(state))for(const source of saying(state?.[zoneKey(side,'Battlefield')]||[],ownCantAttack)){
    if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
    for(const c of state?.[zoneKey(side,'Battlefield')]||[]){
      if(c.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(c,out)))continue;
      const rec=ensure(c.instanceId);rec.cantAttack=true;rec.cantAttackBy=rec.cantAttackBy||source.name;
    }
  }
  // EDHREC cluster 180 — Leyline of the Guildpact: "Each nonland permanent
  // you control is all colors" (layer 5, after any colour an attached
  // transform set).
  for(const side of seatsOf(state))for(const source of saying(state?.[zoneKey(side,'Battlefield')]||[],ownAllColors)){
    if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
    for(const c of state?.[zoneKey(side,'Battlefield')]||[]){
      if(c.phasedOut||/\bland\b/i.test(effectiveTypeLine(c,out)))continue;
      ensure(c.instanceId).colorOverride=['white','blue','black','red','green'];
    }
  }
  // EDHREC cluster 178 — "This creature can't attack or block unless …"
  // (Wayward Swordtooth, Topiary Stomper): marked while the condition fails.
  for(const side of seatsOf(state))for(const source of saying(state?.[zoneKey(side,'Battlefield')]||[],mayCantUnless)){
    if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
    for(const shape of printedLines(source).map(line=>conditionalCombatRestriction(line,source.name)).filter(Boolean)){
      if(staticConditionHolds(shape.condition,state,side,source))continue;
      const rec=ensure(source.instanceId);
      if(shape.attack){rec.cantAttack=true;rec.cantAttackBy=rec.cantAttackBy||source.name;}
      if(shape.block)rec.cantBlock=true;
    }
  }
  // EDHREC cluster 535 — "This creature can't attack unless defending player
  // controls an Island." (Dandân, Pirate Ship) and "… can't attack if
  // defending player controls an untapped creature with power 3 or greater"
  // (Goblin Mutant): each opponent it can't attack, read off that opponent's
  // battlefield now (CR 508.1c) — their planeswalkers included, whose
  // controller is the defending player (CR 506.2).
  for(const side of seatsOf(state))for(const source of saying(state?.[zoneKey(side,'Battlefield')]||[],mayCantUnless)){
    if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
    for(const shape of defenderAttackRestrictions(source)){
      for(const other of seatsOf(state)){
        if(other===side)continue;
        const theirs=(state?.[zoneKey(other,'Battlefield')]||[]).filter(c=>!c.phasedOut);
        const want=shape.needs||shape.forbids;
        const has=theirs.some(c=>{
          const line=effectiveTypeLine(c,out);
          if(want.kind==='landType')return /\bland\b/i.test(line)&&new RegExp(`\\b${want.type}\\b`,'i').test(line);
          if(want.kind==='snowLand')return /\bsnow\b/i.test(line)&&/\bland\b/i.test(line);
          if(want.kind==='flyingCreature')return /\bcreature\b/i.test(line)&&hasKeywordWithStatics(c,'flying',out);
          if(want.kind==='colorPermanent')return cardColors(c,out).has(want.color);
          if(want.kind==='enchantmentOrEnchanted')return /\benchantment\b/i.test(line)||allPermanents.some(a=>!a.phasedOut&&a.attachedTo===c.instanceId&&/\baura\b/i.test(effectiveTypeLine(a,out)));
          if(want.kind==='untappedCreaturePower')return !c.tapped&&/\bcreature\b/i.test(line)&&getStats(c,staticsFor(out,c)).power>=want.min;
          return false;
        });
        if(shape.needs?!has:has){const rec=ensure(source.instanceId);rec.cantAttackSeats=[...new Set([...(rec.cantAttackSeats||[]),other])];}
      }
    }
  }
  // EDHREC cluster 535 — Sidar Kondo of Jamuraa: "Creatures your opponents
  // control without flying or reach can't block creatures with power 2 or
  // less." — each such creature, its keywords as they are after every grant.
  for(const side of seatsOf(state))for(const source of saying(state?.[zoneKey(side,'Battlefield')]||[],locksBlockPower)){
    if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
    for(const lock of printedLines(source).map(opponentsBlockPowerLock).filter(Boolean)){
      for(const other of opponentsOf(state,side))for(const c of state?.[zoneKey(other,'Battlefield')]||[]){
        if(c.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(c,out))||hasKeywordWithStatics(c,'flying',out)||hasKeywordWithStatics(c,'reach',out))continue;
        const rec=ensure(c.instanceId);
        rec.cantBlockPowerAtMost=Math.max(rec.cantBlockPowerAtMost??-Infinity,lock.max);rec.cantBlockPowerBy=rec.cantBlockPowerBy||source.name;
      }
    }
  }
  // EDHREC cluster 182 — Arcane Lighthouse: hexproof and shroud are lost,
  // and can't be had, by the stripping seat's opponents' creatures.
  for(const stripper of state?.hexproofStrippedBy||[])for(const side of opponentsOf(state,stripper))for(const c of state?.[zoneKey(side,'Battlefield')]||[]){
    if(c.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(c,out)))continue;
    const rec=ensure(c.instanceId);rec.lostKeywords=[...new Set([...(rec.lostKeywords||[]),'hexproof','shroud'])];
  }
  // EDHREC cluster 542 — the rules of the additional combat in progress
  // (`combatRules`, set as it begins and gone as it ends): "Only land
  // creatures can attack during that combat phase" (Bumi, Unleashed) — every
  // creature that is not a land can't attack.
  if(state?.combatRules?.attackOnly==='landCreatures')for(const side of seatsOf(state))for(const c of state?.[zoneKey(side,'Battlefield')]||[]){
    if(c.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(c,out))||/\bland\b/i.test(effectiveTypeLine(c,out)))continue;
    const rec=ensure(c.instanceId);rec.cantAttack=true;rec.cantAttackBy=rec.cantAttackBy||state.combatRules.source||'this combat';
  }
  // …and Illusionist's Gambit's two rules about the creatures it removed from
  // combat: each attacks that combat if able, and none may attack its caster
  // or the caster's planeswalkers.
  if(state?.combatRules?.mustAttackIds?.length||state?.combatRules?.cantAttack?.ids?.length)for(const side of seatsOf(state))for(const c of state?.[zoneKey(side,'Battlefield')]||[]){
    if(c.phasedOut)continue;
    if(state.combatRules.mustAttackIds?.includes(c.instanceId))ensure(c.instanceId).mustAttack=true;
    if(state.combatRules.cantAttack?.ids?.includes(c.instanceId)){const rec=ensure(c.instanceId);rec.cantAttackSeats=[...new Set([...(rec.cantAttackSeats||[]),state.combatRules.cantAttack.seat])];}
  }
  // EDHREC cluster 177 — Orim's Chant kicked: "creatures can't attack this turn".
  if(state?.noAttacksThisTurn)for(const side of seatsOf(state))for(const c of state?.[zoneKey(side,'Battlefield')]||[]){
    if(c.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(c,out)))continue;
    const rec=ensure(c.instanceId);rec.cantAttack=true;rec.cantAttackBy=rec.cantAttackBy||state.noAttacksThisTurn.source||'this turn';
  }
  // EDHREC cluster 476 — There and Back Again: a creature can't block for as
  // long as the link's controller controls its source, phased in.
  for(const side of seatsOf(state))for(const c of state?.[zoneKey(side,'Battlefield')]||[]){
    if(c.phasedOut||!(c.cantBlockWhile||[]).length)continue;
    if(c.cantBlockWhile.some(l=>(state?.[zoneKey(l.controller,'Battlefield')]||[]).some(s=>s.instanceId===l.sourceId&&!s.phasedOut)))ensure(c.instanceId).cantBlock=true;
  }
  // EDHREC cluster 302 — Bothersome Quasit: "Goaded creatures your opponents control can't block."
  for(const side of seatsOf(state))for(const source of saying(state?.[zoneKey(side,'Battlefield')]||[],goadedCantBlock)){
    if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
    for(const other of seatsOf(state)){
      if(other===side)continue;
      for(const c of state?.[zoneKey(other,'Battlefield')]||[])
        if(!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,out))&&goadersOf(state,c,out,{staticGoads:false}).length)ensure(c.instanceId).cantBlock=true;
    }
  }
  // EDHREC cluster 132 — Void Winnower: "Your opponents can't block with
  // creatures with even mana values." A face-down creature or a token that
  // copies nothing has mana value 0, which is even.
  for(const side of seatsOf(state))for(const source of saying(state?.[zoneKey(side,'Battlefield')]||[],evenBlockLock)){
    if(source.phasedOut||out.get(source.instanceId)?.losesAbilities)continue;
    for(const other of seatsOf(state)){
      if(other===side)continue;
      for(const c of state?.[zoneKey(other,'Battlefield')]||[]){
        if(c.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(c,out)))continue;
        const mv=c.faceDown||c.isFaceDown?0:spellManaValue({...c,xValue:0});
        // Its own stamp, not `cantBlock`: a restriction checked only as blocks are declared (CR 509.1b).
        if(mv%2===0)ensure(c.instanceId).evenBlockLockBy=source.name;
      }
    }
  }
  // EDHREC cluster 563 — detain (CR 701.29): until detaining player's next turn,
  // detained permanent can't attack or block and ALL its activated abilities
  // (mana and loyalty included) can't be activated.
  for(const side of seatsOf(state))for(const c of state?.[zoneKey(side,'Battlefield')]||[]){
    const detains=activeDetains(state,c);
    if(!detains.length)continue;
    const rec=ensure(c.instanceId),by=detains[0].sourceName||'Detained';
    rec.cantAttack=true;rec.cantAttackBy=rec.cantAttackBy||by;
    rec.cantBlock=true;rec.detained=true;
    rec.activationProhibitedBy=[...(rec.activationProhibitedBy||[]),{instanceId:detains[0].sourceId||detains[0].controller,
      name:by,controller:detains[0].controller,scope:'all',text:"Detained permanent's activated abilities can't be activated."}];
  }
  // Every seat's lands, for a permanent whose mana is what lands could produce (Exotic Orchard).
  stampManaSeats(typeBasis,out,ensure);
  // Myriad is not redundant: each surviving grant adds its own trigger.
  for (const rec of out.values()) if (rec.grantedKeywords.includes('myriad')) {
    rec.myriadInstances = keywordGrants.filter(g => g.rec === rec && g.keywords.includes('myriad') &&
      (rec.abilityLossAt == null || g.timestamp > rec.abilityLossAt || g.fromAbilityLoss && g.timestamp === rec.abilityLossAt)).length;
  }
  return out;
};

// ---------------------------------------------------------------------------
// The four-seat series, step 1B (§10.6 item 3) — one scan per board.
//
// The scan is pure and is asked for at every stat read: effectiveStats,
// canTarget, the SBA sweep, the priority loop, the attack legality checks —
// several times per transition on a board that has not changed between them,
// and a pod has three boards. A state asked about again gives the SAME Map,
// and so does one that differs only in what the scan did not look at: a log
// line, a pass of priority, another seat's view of the same cards
// (rememberedReads.js watches which fields the scan reads).
//
// The engine treats state as immutable, but a few sites replace a zone ARRAY
// on a working copy in place (aiExecutor's `updated.aiBattlefield = …`), so
// the fields are compared each time. Card objects are never mutated in place
// once they sit in a zone — every writer spreads a copy — which is what makes
// comparing the objects sufficient. Consumers never mutate the returned Map;
// `staticsFor` hands out its records read-only.
// ---------------------------------------------------------------------------
const scanBoards = rememberBoards((state) => {
  // EDHREC cluster 365 — the Backgrounds' granted lines, read as each commander's own.
  state = commanderGrantView(state);
  let map = computeStaticsUncached(state);
  if ([...map.values()].some(rec=>rec.typeGrants?.length)||allOf(state, 'Battlefield').some(c=>stationIsCreature(c)||grantsArtifactTypeWithCounters(c)||imprintCharacteristics(c)||everyCreatureTypeSource(c)||creatureLandGrants(c).length||c.tempCharacteristics?.some(e=>e.addTypes?.length||e.addCreatureSubtypes?.length||e.allCreatureTypes))) {
    let changed = false;
    const typed = withBattlefields(state, c => {
        const typeLine = effectiveTypeLine(c, map);
        if((map.get(c.instanceId)?.typeGrants?.length||stationIsCreature(c)||imprintCharacteristics(c)||c.tempCharacteristics?.some(e=>e.addTypes?.length||e.addCreatureSubtypes?.length||e.allCreatureTypes)) && typeLine!==c.typeLine){changed=true;return {...c,typeLine};}
        if (!(normalizeCounters(c)['+1/+1'] > 0) || /\bartifact\b/i.test(c.typeLine || '') || !/\bartifact\b/i.test(typeLine)) return c;
        changed = true; return { ...c, typeLine };
    });
    // Count-based stats and artifact lords must see the layer-four type grant.
    // The projection is local to this read; printed card data never changes.
    if (changed) map = computeStaticsUncached(typed,state);
  }
  return map;
});

export const computeStatics = (state) => state === null || typeof state !== 'object' ? computeStaticsUncached(state) : scanBoards(state);

/**
 * getStats through the statics scan — for engine sites that read a stat
 * off a battlefield card mid-resolution and have no map in hand. Bare
 * getStats(card) cannot see CDA bases or anthem deltas; this can.
 */
export const effectiveStats = (state, card) => {
  const statics=computeStatics(state);
  if(allOf(state,'Battlefield').some(c=>c.instanceId===card?.instanceId))return getStats(card,staticsFor(statics,card));
  const cda=parseCdaStats(card);
  const side=state.stack?.find(item=>item.card?.instanceId===card?.instanceId)?.controller||card?.owner;
  const count=cda?.readable?evaluateCount(cda.count,state,side,{statics,selfId:card?.instanceId}):null;
  return getStats(card,count===null?undefined:{...(!cda.toughnessOnly?{basePower:count}:{}),
    ...(!cda.powerOnly?{baseToughness:count+(cda.toughnessPlus||0)}:{})});
};

/** Convenience: statics record for one card (empty deltas when absent). */
export const staticsFor = (staticsMap, card) =>
  (card && staticsMap?.get?.(card.instanceId)) || EMPTY_STATICS();

// 0.6.3 — hasKeywordWithStatics now LIVES in services/rules.js and is
// re-exported here so its long-standing import path keeps working. It moved
// because rules.js needs it too (canDeclareAttacker has to see the haste an
// Equipment grants) and rules.js cannot import this module — this module
// imports rules.js. One tested copy, two import paths.
export { hasKeywordWithStatics } from '../services/rules';

/** Counter snapshot helper for tests/debug: net P/T including counters. */
export const effectiveWithCounters = (card) => {
  const counters = normalizeCounters(card);
  return toNumber(counters['+1/+1']) - toNumber(counters['-1/-1']);
};

// ---------------------------------------------------------------------------
// Characteristic-defining P/T (CR 604.3) — star creatures
// ---------------------------------------------------------------------------
//
// A creature printed */* defines its power and toughness in its own text
// ("Cultivator Colossus's power and toughness are each equal to the number of
// lands you control"). toNumber('*') is 0, so before this layer existed every
// such creature read 0/0 and the SBA killed it the instant it was on the
// battlefield — the CDA sentence was never consulted by anything.
//
// Closed vocabulary, refusal discipline as everywhere else: a CDA whose count
// this parser cannot express returns { readable: false }, computeStatics
// stamps no base, and getStats falls back to 0/1-style survival (the decision
// is documented at getStats). Claiming a count we would get wrong is the
// direction nobody notices — a false zero here is a creature the engine
// confidently destroys.

// ---------------------------------------------------------------------------
// THE count vocabulary (0.7.19) — one closed list, two rungs
// ---------------------------------------------------------------------------
//
// Until 0.7.19 there were TWO lists that meant the same thing: this file's
// CDA_SCOPE_RE/parseCdaCount (which zones a */* creature may count) and
// abilities.js's parseXCount/parseXDescriptor (which zones a "where X is …"
// tail may count). They disagreed on both halves of the same question:
//
//   scopes   parseXCount knew only "you control" and "on the battlefield";
//            the CDA list knew three graveyard/hand scopes it did not.
//   nouns    parseXCount singularised at PARSE time with a naive rule, so
//            "Elves" became "elve" and "Zombies" became "zomby" — nouns that
//            match no type line, i.e. a confident FALSE ZERO, which is the one
//            direction this file's own comments say nobody notices. The CDA
//            list matched with `singularCandidates` at EVALUATION time and got
//            both right.
//
// So the vocabulary lives HERE, in the lower module, and abilities.js — which
// already imports this file — consumes it. That is the same resolution, and
// for the same reason, as `hasKeywordWithStatics` above: one tested copy, two
// import paths. It cannot live in abilities.js because the import edge runs
// abilities -> statics, and the CDA parser is on this side of it.
//
// Refusal discipline unchanged: a phrase this cannot express returns null, and
// the caller stamps/emits NOTHING rather than inventing a number from a phrase
// nobody read. A count that PARSES but cannot be evaluated on this board (a
// "their graveyard" with no addressed player) returns null from the evaluator
// for the same reason — an unreadable qualifier narrows, never widens.
//
// A descriptor is { kind: 'count', zone, of, filter, tapped, attacking } or one
// of the two scalar metrics { kind: 'count', metric: 'lifeTotal' | 'tribalMax' }.
const COUNT_ZONES = {
  'you control': { zone: 'battlefield', of: 'you' },
  'your opponents control': {zone:'battlefield',of:'opponent'},
  'on the battlefield': { zone: 'battlefield', of: 'all' },
  'in your graveyard': { zone: 'graveyard', of: 'you' },
  "in the chosen player's graveyard": {zone:'graveyard',of:'chosenPlayer'},
  'in all graveyards': { zone: 'graveyard', of: 'all' },
  'in each graveyard': {zone:'graveyard',of:'all'},
  'in your hand': { zone: 'hand', of: 'you' },
  // 0.7.19 — "your opponents'" is every live opponent's pile: the one other
  // pile at two seats, a union in a pod (the four-seat series, step 1B).
  "in your opponents' graveyards": { zone: 'graveyard', of: 'opponent' },
  // "their" is whoever the EFFECT addresses (Guiltfeeder drains the defending
  // player "for each card in THEIR graveyard"). Never knowable from the phrase
  // alone, so the evaluator refuses it without an explicit subjectSide.
  'in their graveyard': { zone: 'graveyard', of: 'subject' }
};

const COUNT_SCOPE_ALT = Object.keys(COUNT_ZONES).map(escapeRe).join('|');

// A phrase that does not END in one of the scopes refuses, which is what keeps
// Tarmogoyf's "card types among cards in all graveyards" out: its noun
// tokenizes to four words and single-noun discipline refuses it.
const COUNT_PHRASE_RE =
  new RegExp(`^(attacking |tapped |untapped )?([\\w'/, -]+?)\\s+(${COUNT_SCOPE_ALT})$`, 'i');

// EDHREC cluster 137 — the closed list of adjectives a count may put before
// its noun: a colour ("green creature", Freyalise), "colorless" (Tomb of the
// Spirit Dragon), "legendary", "basic" (Cabal Stronghold's "basic Swamp"),
// "snow", "token"/"nontoken", "non<card type>", "non-<creature type>". Each is
// checked by matchesCount; any other leading word stays part of the noun,
// which the single-noun discipline below then refuses.
const COUNT_QUALIFIER_WORDS = new Set(['white', 'blue', 'black', 'red', 'green', 'colorless', 'multicolored', 'legendary', 'basic', 'snow', 'token']);
const COUNT_NON_TYPES = new Set(['land', 'creature', 'artifact', 'enchantment', 'planeswalker']);
const CREATURE_TYPE_LOWER = new Set(creatureTypeCatalog.types.map(type => type.toLowerCase()));
const countQualifierOf = (word) => {
  if (COUNT_QUALIFIER_WORDS.has(word)) return { word };
  if (word === 'nontoken') return { word: 'token', neg: true };
  const non = word.match(/^non-?([a-z'-]+)$/);
  return non && (COUNT_NON_TYPES.has(non[1]) || CREATURE_TYPE_LOWER.has(non[1])) ? { word: non[1], neg: true } : null;
};

// Skemfar Shadowsage's X. Not a zone count at all — a max over the subtypes of
// one battlefield — so it is a named metric rather than a scope, and it is
// matched WHOLE because no part of it generalises.
const TRIBAL_MAX_RE =
  /^the greatest number of creatures you control that have a creature type in common$/i;

export const parseCountPhrase = (phrase) => {
  // Curly apostrophes normalised once, here, so every consumer's literals can
  // be written with the plain one (architecture rule 12's sibling).
  let p = String(phrase || '').trim().replace(/\.$/, '').replace(/[‘’]/g, "'");
  if (!p) return null;
  // "differently named lands you control" (All-Fates Scroll, Captain Pike): the names among them, each once (CR 201.2).
  const differently = /^(?:the number of )?differently named (.+)$/i.exec(p);
  if (differently) { const base = parseCountPhrase(differently[1]);
    return base && !base.metric ? { ...base, distinctNames: true } : null; }
  if (TRIBAL_MAX_RE.test(p)) return { kind: 'count', metric: 'tribalMax' };
  if (/^your life total$/i.test(p)) return { kind: 'count', metric: 'lifeTotal' };
  // EDHREC cluster 232 — "your speed" (Samut, the Driving Force; engine/speed.js).
  if (/^your speed$/i.test(p)) return { kind: 'count', metric: 'speed' };
  // EDHREC cluster 558 — "for each poison counter your opponents have"
  // (Vishgraz, the Doomhive; Mycosynth Fiend): every live opponent's, summed.
  const foeCounters = /^(?:the number of )?(poison|energy|experience|rad) counters? your opponents have$/i.exec(p);
  if (foeCounters) return { kind: 'count', metric: 'opponentsPlayerCounters', counterType: foeCounters[1].toLowerCase() };
  // 0.7.20 ZF — "your devotion to black" (Gray Merchant of Asphodel; CR
  // 700.5: the number of mana symbols of that colour among the mana costs of
  // permanents you control). A named metric like the two above: not a zone
  // count of permanents but a sum over their costs.
  const devotion = /^your devotion to (white|blue|black|red|green)$/i.exec(p);
  if (devotion) return { kind: 'count', metric: 'devotion', color: COLOR_LETTER[devotion[1].toLowerCase()] };
  // 0.8.0 S5 — "color among permanents you control" (Conqueror's Flail,
  // Faeburrow Elder): how many of the five colours the permanents you control
  // span, read off each card's printed colours. A named metric, like devotion.
  if (/^colou?rs? among permanents you control$/i.test(p)) return { kind: 'count', metric: 'colorsAmong' };
  // EDHREC cluster 494 — and among the OTHER legendary permanents (Sisay,
  // Weatherlight Captain: "for each color among other legendary permanents you control").
  if (/^colou?rs? among other legendary permanents you control$/i.test(p)) return { kind: 'count', metric: 'colorsAmong', legendary: true, other: true };
  // EDHREC cluster 138 — "the greatest mana value among artifacts you
  // control" (Karn, Legacy Reforged): a max over one battlefield, a metric.
  // EDHREC cluster 273 — "the total mana value of other permanents you
  // control" (Summon: Bahamut's Mega Flare): a sum over one battlefield.
  // EDHREC cluster 545 — "the total power of the exiled cards used to craft
  // it" (Wretched Bonemass, Mastercraft Raptor) and "colors among the exiled
  // cards used to craft it" (Sunbird Effigy): read off the permanent's own
  // craft (CR 702.167c; engine/craft.js).
  if (/^the total power of the exiled cards used to craft (?:it|this creature)$/i.test(p)) return { kind: 'count', metric: 'craftedPower' };
  if (/^(?:the number of )?colou?rs among the exiled cards used to craft (?:it|this creature)$/i.test(p)) return { kind: 'count', metric: 'craftedColors' };
  const totalMv = p.match(/^the total mana value of (other )?([\w']+) you control$/i);
  if (totalMv) return { kind: 'count', metric: 'totalMv', filter: totalMv[2].toLowerCase(), ...(totalMv[1] ? { excludeSelf: true } : {}) };
  const greatestMv = p.match(/^the greatest mana value among ([\w']+) you control$/i);
  if (greatestMv) return { kind: 'count', metric: 'greatestMv', filter: greatestMv[1].toLowerCase() };
  // 0.8.4 S18 — "artifacts you control with the same name as one another"
  // (Mechanized Production's "if you control eight or more artifacts with
  // the same name as one another"): the greatest number of permanents you
  // control sharing a NAME, the tribalMax of names. A named metric, matched
  // whole like tribalMax, carrying the one type noun it counts over.
  const sameName = p.match(/^([\w']+) you control with the same name as one another$/i);
  if (sameName) return { kind: 'count', metric: 'sameNameMax', filter: sameName[1].toLowerCase() };
  // EDHREC cluster 180 — "1 plus the number of …" (Nighthawk Scavenger).
  const plus = p.match(/^(\d+) plus (the number of .+)$/i);
  if (plus) { const part = parseCountPhrase(plus[2]); return part ? { kind: 'count', metric: 'plus', n: Number(plus[1]), part } : null; }
  // EDHREC cluster 372 — two counts added ("the number of Elves you control
  // plus the number of Elf cards in your graveyard", Abomination of Llanowar),
  // and the counters of one kind on a kind of permanent its controller
  // controls ("+1/+1 counters on lands you control", Toph, the Blind Bandit).
  { const two = p.match(/^(the number of .+?) plus (the number of .+)$/i);
    if (two) { const parts = [parseCountPhrase(two[1]), parseCountPhrase(two[2])];
      return parts.every(c => c && !c.metric) ? { kind: 'count', metric: 'sum', parts } : null; } }
  { const on = p.match(/^the number of ([\w+/-]+) counters on ([\w']+) you control$/i);
    if (on) return { kind: 'count', metric: 'countersOn', counterType: on[1].toLowerCase(), filter: on[2].toLowerCase() }; }
  p = p.replace(/^the number of\s+/i, '');
  // EDHREC cluster 273 — "opponents who control a creature with power 4 or
  // greater" (Summon: Yojimbo): how many opponents' battlefields show one.
  const controlling = p.match(/^opponents who control an? (creature|artifact|enchantment|planeswalker)(?: with power (\d+) or greater)?$/i);
  if (controlling) return { kind: 'count', metric: 'opponentsControlling', type: controlling[1].toLowerCase(), ...(controlling[2] ? { minPower: Number(controlling[2]) } : {}) };
  // EDHREC cluster 180 — "card types among cards in all graveyards"
  // (Tarmogoyf), "… in your opponents' graveyards" (Nighthawk Scavenger).
  const typesAmong = p.match(/^card types among cards (in all graveyards|in your graveyard|in your opponents' graveyards)$/i);
  if (typesAmong) return { kind: 'count', metric: 'cardTypesAmong', of: COUNT_ZONES[typesAmong[1].toLowerCase()].of };
  // EDHREC cluster 138 — a SUM of two counts ("land you control and each
  // land card in your graveyard", Multani); both halves must read.
  const sum = p.match(/^(.+?) and each (.+)$/i);
  if (sum) {
    const parts = [parseCountPhrase(sum[1]), parseCountPhrase(sum[2])];
    if (parts.every(c => c && !c.metric)) return { kind: 'count', metric: 'sum', parts };
  }
  // …and "Aura you control that's attached to a creature" (Sage's Reverie).
  const attached = p.match(/^([\w']+) you control that['’]s attached to a creature$/i);
  if (attached) return { kind: 'count', metric: 'attachedToCreature', of: 'you', filter: attached[1].toLowerCase() };
  // EDHREC cluster 375 — "other creatures you control named Hare Apparent"
  // (Hare Apparent): the name after the scope, and "other" the counting card.
  { const namedAfter = p.match(/^(other )?([\w']+) you control named (.+)$/i);
    if (namedAfter) { const base = parseCountPhrase(`${namedAfter[1] || ''}${namedAfter[2]} you control`);
      return base && !base.metric ? { ...base, name: namedAfter[3].trim() } : null; } }
  // "differently named lands you control" (All-Fates Scroll): each name once.
  { const names = p.match(/^differently named (.+)$/i);
    if (names) { const base = parseCountPhrase(names[1]);
      return base && base.kind === 'count' && !base.metric ? { ...base, distinctNames: true } : null; } }
  // 0.8.4 S18 — "creatures named Biovisionary you control" (Biovisionary's
  // "if you control four or more creatures named Biovisionary"): a NAME
  // qualifier on an ordinary battlefield count. Peeled off here, so the
  // single-noun discipline below still applies to what is left; the name is
  // matched whole against the card's name at count time.
  let named = null;
  const namedM = p.match(new RegExp(`^([\\w']+) named (.+?)\\s+(${COUNT_SCOPE_ALT})$`,'i'));
  if (namedM) {
    named = namedM[2].trim();
    p = `${namedM[1]} ${namedM[3]}`;
  }
  // EDHREC cluster 248 — "creature you control with flying" (Winged
  // Portent): a keyword the counted permanents must have, peeled off the end.
  let withKeyword = null;
  const kwM = p.match(/^(.*\S)\s+with (flying|reach|trample|deathtouch|lifelink|vigilance|haste|menace|first strike|double strike|defender|hexproof|indestructible)$/i);
  if (kwM && new RegExp(`(?:${COUNT_SCOPE_ALT})$`, 'i').test(kwM[1])) { withKeyword = kwM[2].toLowerCase(); p = kwM[1]; }
  const m = p.match(COUNT_PHRASE_RE);
  if (!m) return null;
  const z = COUNT_ZONES[m[3].toLowerCase()];
  if (withKeyword && z?.zone !== 'battlefield') return null;
  if (!z) return null;
  const qualifier = (m[1] || '').trim().toLowerCase();
  // "tapped"/"untapped"/"attacking" are facts about a permanent on a
  // battlefield. On a graveyard or hand scope they describe nothing, and a
  // qualifier nobody can apply must refuse rather than be silently dropped.
  if (qualifier && z.zone !== 'battlefield') return null;
  let noun = m[2].toLowerCase().trim();
  // 0.8.0 S5 — "other enchantment on the battlefield" (Ancestral Mask): the
  // count excludes the source itself. Only a battlefield count can be
  // "other" than a permanent, and only when the evaluator is told who asks.
  const excludeSelf = /^other\s+/.test(noun);
  if (excludeSelf) {
    if (z.zone !== 'battlefield') return null;
    noun = noun.replace(/^other\s+/, '');
  }
  const qualifiers = withKeyword ? [{ keyword: withKeyword }] : [];
  for (;;) {
    const [head, ...rest] = noun.split(/\s+/);
    const q = rest.length ? countQualifierOf(head) : null;
    if (!q) break;
    qualifiers.push(q);
    noun = rest.join(' ');
  }
  // "creature tokens" (and "Treasure tokens"): the noun, as tokens.
  const tokenTail = noun.match(/^([\w'-]+) tokens?$/);
  if (tokenTail && !/^cards?$/.test(tokenTail[1])) { qualifiers.push({ word: 'token' }); noun = tokenTail[1]; }
  // 0.8.0 S5 — "artifact and/or enchantment you control" (All That Glitters):
  // a UNION of two type nouns, each of which must be a single readable word.
  // A plain "and" stays refused — "artifact and enchantment" would mean a
  // permanent that is both, and no count on a printed card says that.
  // EDHREC cluster 138 — "instant and sorcery cards in your graveyard"
  // (Haughty Djinn): off the battlefield, "A and B cards" is either kind of
  // card. On the battlefield a plain "and" stays refused (a permanent that
  // is both).
  const cardsAnd = z.zone !== 'battlefield' ? noun.match(/^([\w']+) and ([\w']+) cards?$/) : null;
  const union = cardsAnd || noun.match(/^([\w']+) and\/or ([\w']+)$/) || noun.match(/^([\w']+) or ([\w']+)$/);
  // EDHREC cluster 366 — and a list of creature types joined by ", and"
  // ("Squirrels, Bats, Lizards, and Rats", Valley Rotcaller): any of them.
  const typeAnd=/^[\w']+(?:, [\w']+)+, and [\w']+$/.test(noun)&&noun.replace(/, and /,', ').split(/,\s*/)
    .every(w=>singularCandidates(w).some(c=>CREATURE_TYPES_LOWER.has(c)));
  const listUnion=/^[\w']+(?:, [\w']+)+,? (?:and\/or|or) [\w']+$/.test(noun)||typeAnd
    ? noun.replace(/,? (?:and\/or|or|and) /,', ').split(/,\s*/) : null;
  const words = union ? null : noun.split(/\s+/);
  // ONE noun, with an optional "card(s)" head: "lands", "Swamps", "creature
  // cards", bare "cards". Anything longer is a count this vocabulary cannot
  // express and must refuse. A single unknown noun would count a FALSE zero,
  // but a lone plural in these scopes is a type or subtype word on every
  // printed count; compounds ("card types among cards") are where the lies live.
  let filter;
  if(listUnion)filter=listUnion;
  else if (union) filter = [union[1], union[2]];
  else if (words.length === 1) filter = /^cards?$/.test(words[0]) ? null : words[0];
  else if (words.length === 2 && /^cards?$/.test(words[1])) filter = words[0];
  else return null;
  // Inherited from parseXCount: a noun carrying a conjunction is two nouns.
  if (filter && !union && !listUnion && /\bother\b|\band\b|\bor\b/.test(filter)) return null;
  return {
    kind: 'count',
    zone: z.zone,
    of: z.of,
    filter,
    excludeSelf: excludeSelf || undefined,
    ...(named ? { name: named } : {}),
    ...(qualifiers.length ? { qualifiers } : {}),
    tapped: qualifier === 'tapped' ? true : qualifier === 'untapped' ? false : null,
    attacking: qualifier === 'attacking' ? true : null
  };
};

// 0.7.19 — "This creature and enchanted creature each get +X/+X, where X is
// the number of creature cards in all graveyards." (Nighthowler). A self-boost
// whose magnitude is a count, which no other arm in this file expresses:
// LORD_RE requires a printed [+-]\d+, and the attach scan reads a sentence
// addressed to "enchanted creature" alone.
//
// Anchored on the whole sentence, and BOTH subject forms are spelled out
// rather than made optional prose, because the difference decides whether the
// bestow host is boosted too.
// EDHREC cluster 471 — and "+X/+0" (Elturel Survivors).
const SELF_COUNT_BOOST_RE =
  /^this creature (?:and enchanted creature each )?gets? \+X\/\+(X|0), where X is (.+)$/i;

// 0.8.0 S5 — "This creature gets +1/+0 for each artifact you control."
// (Storm-Kiln Artist), "+1/+1 for each color among permanents you control"
// (Faeburrow Elder): a self-boost whose magnitude is a printed pair TIMES a
// count. Nighthowler's "+X/+X, where X is" form stays as it was; this one
// carries the per-unit deltas, and both are answered by `selfCountBoostOf`.
// EDHREC cluster 119 — and "This Spacecraft gets +1/+0 for each artifact
// you control" (Uthros Research Craft), which only matters once it is one.
const SELF_FOR_EACH_RE =
  /^this (?:creature|token|spacecraft|vehicle) gets? ([+-]\d+)\/([+-]\d+) for each (.+)$/i;

// EDHREC cluster 138 — counts only a subject gives meaning to, read by the
// statics alone and never shared with the atoms: the Auras or Equipment
// attached to the creature (Kor Spiritdancer, Bruenor), counters on it
// (Toxrill's slime), counters on the source (Lion Sash), and others of its
// name (Mirror Box).
export const relativeCountOf = (tail) => {
  const t = String(tail || '').trim().replace(/\.$/, '').replace(/[‘’]/g, "'");
  const attached = t.match(/^(auras?|equipment|auras? and equipment|auras? or equipment) attached to (?:it|them)$/i);
  if (attached) return { kind: 'count', metric: 'attachedToSubject', filter: attached[1].toLowerCase().split(/\s+(?:and|or)\s+/).map(w => w.replace(/s$/, '')) };
  const onIt = t.match(/^([\w+/-]+) counters? on (?:it|them)$/i);
  if (onIt) return { kind: 'count', metric: 'subjectCounters', counter: onIt[1] };
  const onSource = t.match(/^([\w+/-]+) counters? on this (?:equipment|aura|artifact|enchantment|creature|permanent|vehicle)$/i);
  if (onSource) return { kind: 'count', metric: 'sourceCounters', counter: onSource[1] };
  const sameName = t.match(/^other ([\w']+) you control with the same name as that creature$/i);
  if (sameName) return { kind: 'count', metric: 'sameNameAsSubject', filter: sameName[1].toLowerCase() };
  // EDHREC cluster 305 — every counter on the subject (Luxior, Giada's Gift);
  // a kind of counter on the source called by its name (Excalibur II); the
  // other creatures sharing a creature type with the subject (Stoneforge
  // Masterwork); the creatures with a base power or toughness of N (Sword of
  // the Squeak).
  if (/^counters? on (?:it|them)$/i.test(t)) return { kind: 'count', metric: 'subjectCounters', counter: '*' };
  const onNamed = t.match(/^([\w+/-]+) counters? on ([A-Z][\w',. -]*)$/);
  if (onNamed && !/^(?:It|Them|This)\b/.test(onNamed[2])) return { kind: 'count', metric: 'sourceCounters', counter: onNamed[1] };
  if (/^other creatures? you control that shares? a creature type with it$/i.test(t)) return { kind: 'count', metric: 'sharesTypeWithSubject' };
  // EDHREC cluster 471 — the lands of the player the creature attacks (Elturel Survivors).
  if (/^the number of lands defending player controls$/i.test(t)) return { kind: 'count', metric: 'defendingPlayerLands' };
  // EDHREC cluster 492 — the mana of a colour left in its controller's pool
  // (Omnath, Locus of Mana: "for each unspent green mana you have").
  const unspent = t.match(/^unspent (white|blue|black|red|green|colorless) mana you have$/i);
  if (unspent) return { kind: 'count', metric: 'unspentMana', color: { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G', colorless: 'C' }[unspent[1].toLowerCase()] };
  const baseStat = t.match(/^creatures? you control with base power or toughness (\d+)$/i);
  if (baseStat) return { kind: 'count', metric: 'baseStatCreatures', n: Number(baseStat[1]) };
  return null;
};

const RELATIVE_METRICS = new Set(['attachedToSubject', 'subjectCounters', 'sourceCounters', 'sameNameAsSubject', 'sharesTypeWithSubject', 'baseStatCreatures', 'defendingPlayerLands', 'unspentMana']);

/**
 * EDHREC cluster 138 — what an attach sentence says that no arm reads: its
 * head (a P/T change or a base set), a readable "for each", the keywords,
 * parameters, quotes, goad, type additions and blocking restrictions are
 * consumed, and the rest is returned ('' when nothing is left). The audit
 * refuses a sentence with an unread remainder. Conditional and "except" forms keep their own
 * arms' answers.
 */
export const attachSentenceRest = (sentence) => {
  const whole = String(sentence || '').trim().replace(/\.$/, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  if (!/^(?:equipped|enchanted) creature\b/i.test(whole)) return '';
  // "Gets +3/+3 unless it shares a color with …" (Heroic Defiance) is asked nowhere.
  if (/^(?:equipped|enchanted) creature gets [^"]*\bunless\b/i.test(whole)) return whole;
  if (/\b(?:as long as|if(?! able\b)|unless|while|except)\b/i.test(whole) || attachedTransformOf(whole) || paraphrasedKeyword(whole)) return '';
  // "gets +4/+2 and doesn't untap …" — the second half is a host lock (hostLocks.js).
  if (hostLockOf(whole)?.untap) return '';
  let s = whole.replace(/^(?:equipped|enchanted) creature\s+/i, '');
  // Only the grant family is read here: "gets +N/+N", a base set, "has |
  // gains …". Other verbs (can't attack, can attack as though it had haste,
  // assigns its damage as though …) are other arms' sentences.
  if (!/^(?:gets? [+-]\d+\s*\/\s*[+-]\d+|has base power|has |have |gains? )/i.test(s)) return '';
  s = attachBaseOf(whole)
    ? s.replace(/^has base power and toughness (?:X|\d+)\/(?:X|\d+)(?:, where X is .+?)?(?=,? and |$)/i, '')
    : s.replace(/^gets? [+-]\d+\s*\/\s*[+-]\d+/i, '');
  const readableEach = !!attachForEachOf(whole)?.count || FOR_EACH_ATTACHED.test(whole);
  s = s.replace(/^\s*for each .+?(?=,? and (?:has|gains?) |$)/i, readableEach ? '' : ' an unread count ');
  s = s.replace(/^\s*,?\s*(?:and\s+)?(?:has|have|gains?|is)\s+/i, ' ')
    .replace(/"[^"]*"/g, ' ').replace(/"[^"]*$/, ' ')
    .replace(/\b(?:protection|hexproof) from [^,]+?(?=,|$|\s+and\s+(?!from\b))/gi, ' ')
    .replace(/\bward (?:\{[^}]*\}|[—-][^,]+)/gi, ' ')
    .replace(/\bannihilator \d+\b/gi, ' ')
    // EDHREC cluster 354 — a granted mobilize (Infantry Shield) and a colour
    // and creature-type set (Nim Deathmantle's "is a black Zombie").
    .replace(/\bmobilize (?:\d+|X, where X is its power)\b/gi, ' ')
    .replace(/\bafflict \d+\b/gi, ' ')
    .replace(/\btoxic \d+\b/gi, ' ')
    .replace(/\b(?:rampage|poisonous|absorb) \d+\b/gi, ' ')
    .replace(attachSetOf(whole) ? /\bis an? (?:(?:white|blue|black|red|green)(?: and (?:white|blue|black|red|green))? )?[A-Z][a-z]+$/ : /^\b$/, ' ')
    .replace(/\b(?:is )?goaded\b/gi, ' ')
    .replace(/\b(?:attacks each combat|must be blocked) if able\b/gi, ' ')
    .replace(/\b(?:is )?an? [\w' -]+? in addition to its other types\b/gi, ' ')
    // EDHREC cluster 330 — and "by more than one creature" (Alpha Authority).
    .replace(/\bcan't be blocked(?: by creatures with power \d+ or less| except by [A-Z][a-z]+s| by more than one creature)?/gi, ' ');
  for (const kw of KEYWORD_WORDS) s = s.replace(new RegExp(`\\b${escapeRe(kw)}\\b`, 'gi'), ' ');
  // EDHREC cluster 169 — "loses <keyword>" is read (Colossus Hammer).
  return s.replace(/\b(?:and|has|have|gains?|is|loses?)\b|,/gi, ' ').replace(/\s+/g, ' ').trim();
};

// EDHREC cluster 305 — "Equipped creature gets +X/+0, where X is the number of
// rev counters on this Equipment" (Chainsaw) and "+X/+X, where X is the
// number of Forests you control" (Staff of Titania): { power, toughness, count }.
export const attachXPumpOf = (sentence) => {
  const m = String(sentence || '').trim().replace(/\.$/, '').replace(/[‘’]/g, "'")
    .match(/^(?:equipped|enchanted) creature gets \+(X|0)\/\+(X|0), where X is (?:the number of )?(.+)$/i);
  if (!m || (m[1] !== 'X' && m[2] !== 'X')) return null;
  const count = relativeCountOf(m[3]) || parseCountPhrase(m[3]);
  return count ? { power: m[1] === 'X', toughness: m[2] === 'X', count } : null;
};

/** EDHREC cluster 138 — an attach sentence's base P/T: {power, toughness, count?, tail?}, or null. */
export const attachBaseOf = (sentence) => {
  const m = String(sentence || '').trim().replace(/\.$/, '').replace(/[‘’]/g, "'")
    .match(/^(?:equipped|enchanted) creature has base power and toughness (X|\d+)\/(X|\d+)(?:, where X is (.+?))?(?:,? and (.+))?$/i);
  if (!m) return null;
  const x = m[1] === 'X' || m[2] === 'X';
  if (x && !(m[1] === 'X' && m[2] === 'X')) return null;
  const count = x ? parseCountPhrase(m[3] || '') : null;
  if (x && !count) return null;
  return { power: x ? 'X' : Number(m[1]), toughness: x ? 'X' : Number(m[2]), ...(count ? { count } : {}), tail: m[4] || null };
};

/** EDHREC cluster 138 — a mass base set: {scope, count?, power?, toughness}, or null. */
export const massBaseOf = (sentence) => {
  const m = String(sentence || '').trim().replace(/\.$/, '').replace(/[‘’]/g, "'")
    .match(/^creatures (you control|your opponents control) have base (?:power and toughness each equal to (.+)|toughness (\d+)|power and toughness (\d+)\/(\d+))$/i);
  // "Creatures you control with +1/+1 counters on them have base power and toughness 4/4, have flying, and are
  // Angels in addition to their other types." (Sigarda's Summons).
  const made = !m && String(sentence || '').trim().replace(/\.$/, '')
    .match(/^creatures you control with (\+1\/\+1) counters on them have base power and toughness (\d+)\/(\d+), have ([a-z ,]+), and are ([A-Z][a-z]+)s in addition to their other types$/i);
  if (made && creatureTypeCatalog.types.includes(made[5]) && parseKeywords(made[4]).length) return { scope: 'own', withCounter: made[1], power: Number(made[2]), toughness: Number(made[3]), keywords: parseKeywords(made[4]), addType: made[5] };
  if (!m) return null;
  const scope = /^you control$/i.test(m[1]) ? 'own' : 'others';
  if (m[2]) { const count = parseCountPhrase(m[2]); return count ? { scope, count } : null; }
  if (m[3]) return { scope, toughness: Number(m[3]) };
  return { scope, power: Number(m[4]), toughness: Number(m[5]) };
};

/** EDHREC cluster 138 — "The "legend rule" doesn't apply to permanents you control." (sba.js reads it.) */
export const legendRuleExemptionOf = (line) =>
  /^the ["“]legend rule["”] doesn['’]t apply to permanents you control\.?$/i.test(String(line || '').trim());

/** EDHREC cluster 138 — PER_SUBJECT_RE's shape with a count that reads, or null. */
export const perSubjectCountOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '').replace(/[‘’]/g, "'");
  if (FOR_EACH_OWN_COUNTER.test(s) || PER_ATTACK_ANTHEM_RE.test(s)) return null;
  const m = s.match(PER_SUBJECT_RE);
  if (!m) return null;
  const count = relativeCountOf(m[6]) || parseCountPhrase(m[6]);
  // "Artifact creatures and Heroes you control" (Cid, Timeless Artificer): either, not both at once.
  const either = m[2].split(/ and /i).map(subtypeWords), words = either[0];
  if (!count || !either.every(expressibleSubject)) return null;
  return { other: !!m[1], words, ...(either.length > 1 ? { either } : {}), scope: /^you control$/i.test(m[3]) ? 'own' : 'others', p: toNumber(m[4]), t: toNumber(m[5]), count };
};

/** EDHREC cluster 138 — LORD_X_RE with a count that reads, or null. */
export const lordXOf = (sentence) => {
  const m = String(sentence || '').trim().replace(/[‘’]/g, "'").match(LORD_X_RE);
  if (!m || (m[5] !== 'X' && m[7] !== 'X')) return null;
  const count = parseCountPhrase(m[8]);
  const headNoun = m[3] || '';
  const words = subtypeWords(((m[2] || '') + (/^creatures?$/i.test(headNoun) ? '' : ` ${headNoun}`)).trim());
  if (!count || !expressibleSubject(words)) return null;
  // A fixed half is a number, not the count: "+X/+0" adds nothing to toughness.
  return { other: !!m[1], words, count, powerSign: m[4] === '-' ? -1 : 1, toughnessSign: m[6] === '-' ? -1 : 1,
    ...(m[5] !== 'X' ? { powerFixed: Number(m[5]) } : {}), ...(m[7] !== 'X' ? { toughnessFixed: Number(m[7]) } : {}) };
};

/**
 * EDHREC cluster 138 — a static's count, for one subject (`host`) and one
 * source: the relative counts here, every other count through evaluateCount.
 * Null when a relative count has no subject to be relative to.
 */
export const evaluateStaticCount = (count, state, side, { statics = null, selfId = null, host = null, source = null } = {}) => {
  if (!count) return null;
  if (!RELATIVE_METRICS.has(count.metric)) return evaluateCount(count, state, side, { statics, selfId });
  if (count.metric === 'sourceCounters') return source ? (normalizeCounters(source)[count.counter] || 0) : null;
  // EDHREC cluster 492 — the source's controller's unspent mana of the colour.
  if (count.metric === 'unspentMana') return Math.max(0, Number(state[zoneKey(side, 'ManaPool')]?.[count.color]) || 0);
  // EDHREC cluster 305 — the printed base of the creatures on the source's side (Sword of the Squeak).
  if (count.metric === 'baseStatCreatures') return (state[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut &&
    /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && (Number(c.power) === count.n || Number(c.toughness) === count.n)).length;
  if (!host) return null;
  // EDHREC cluster 471 — none while it is not attacking a player.
  if (count.metric === 'defendingPlayerLands') return host.attacking && host.attackingPlayer
    ? (state[zoneKey(host.attackingPlayer, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bland\b/i.test(effectiveTypeLine(c, statics))).length : 0;
  if (count.metric === 'subjectCounters') return count.counter === '*'
    ? Object.values(normalizeCounters(host)).reduce((n, v) => n + Math.max(0, Number(v) || 0), 0)
    : normalizeCounters(host)[count.counter] || 0;
  if (count.metric === 'sharesTypeWithSubject') {
    const types = creatureTypeNames(host, statics);
    return types.length ? (state[zoneKey(side, 'Battlefield')] || []).filter(c => c.instanceId !== host.instanceId && !c.phasedOut &&
      /\bcreature\b/i.test(effectiveTypeLine(c, statics)) && creatureTypeNames(c, statics).some(type => types.includes(type))).length : 0;
  }
  if (count.metric === 'attachedToSubject') {
    return allOf(state, 'Battlefield').filter(c => !c.phasedOut && c.attachedTo === host.instanceId &&
      count.filter.some(w => new RegExp(`\\b${w}\\b`, 'i').test(effectiveTypeLine(c, statics)))).length;
  }
  // sameNameAsSubject: the others on the subject's side with its front-face name.
  const names = currentNames(state), key = normalizeCardName(String(names(host) || '').split(' // ')[0]);
  if (!key || host.faceDown || host.isFaceDown) return 0;
  return (state[zoneKey(side, 'Battlefield')] || []).filter(c => c.instanceId !== host.instanceId && !c.phasedOut &&
    !c.faceDown && !c.isFaceDown && countFilterMatches(c, count.filter, statics) &&
    normalizeCardName(String(names(c) || '').split(' // ')[0]) === key).length;
};

const selfCountBoostOf = (sentence, card = null) => {
  let s = String(sentence || '').trim().replace(/\.$/, '');
  // EDHREC cluster 138 — the card called by its name ("Jarad gets +1/+1 for
  // each creature card in your graveyard"), the same names `namesCard` reads.
  const names = card ? selfNamesOf(card).map(escapeRe) : [];
  if (names.length) s = s.replace(new RegExp(`^(?:${names.join('|')}) gets? `, 'i'), 'This creature gets ');
  const m = s.match(SELF_COUNT_BOOST_RE);
  if (m) {
    const count = parseCountPhrase(m[2]) || relativeCountOf(m[2]);
    return count ? { count, alsoHost: /and enchanted creature each/i.test(s), perPower: 1, perToughness: m[1] === '0' ? 0 : 1 } : null;
  }
  const each = s.match(SELF_FOR_EACH_RE);
  if (!each) return null;
  const count = parseCountPhrase(each[3]) || relativeCountOf(each[3]);
  return count ? { count, alsoHost: false, perPower: toNumber(each[1]), perToughness: toNumber(each[2]) } : null;
};

/**
 * 0.8.0 S5 — the "for each <count>" tail of an ATTACH sentence ("Equipped
 * creature gets +1/+1 for each land you control", Blackblade Reforged;
 * "for each other enchantment on the battlefield", Ancestral Mask; "for each
 * artifact and/or enchantment you control", All That Glitters; "for each
 * color among permanents you control", Conqueror's Flail). Returns the parsed
 * count, or null when the tail is not one this vocabulary can evaluate — in
 * which case the sentence refuses whole, as every other "for each" does.
 */
const attachForEachOf = (sentence) => {
  const s = String(sentence || '').trim().replace(/\.$/, '');
  // EDHREC cluster 138 — the count stops at ", and has|gains <keywords>"
  // (Ethereal Armor's first strike), and may be one of the subject-relative
  // counts (Lion Sash's counters on this Equipment). Returns { count, tail },
  // or null; a count nobody can read leaves `count` null.
  // EDHREC cluster 305 — and ", and is an Artificer in addition to its other types" (Machinist's Arsenal).
  const m = s.match(/\bfor each (.+?)(?:,? and (?:has|gains?|is) (.+))?$/i);
  if (!m) return null;
  if (FOR_EACH_ATTACHED.test(s)) return null;
  const count = parseCountPhrase(m[1]) || relativeCountOf(m[1]);
  // "Each other creature you control" is other than the creature that wears it (Bravado, Vampirism).
  return count ? { count, tail: m[2] || null, ofHost: /^other creatures?\b/i.test(m[1]) } : null;
};

/**
 * THE shared answer to "can the statics scan read this self-boost sentence?",
 * consulted by both this module and the compiler's clause classifier — the same
 * contract `attachClauseServed` has, for the same reason (architecture rule 9:
 * the compiler may only CLAIM a clause the scan can actually read).
 */
export const selfCountBoostServed = (sentence, card = null) => !!selfCountBoostOf(sentence, card);

/**
 * Does this card answer the descriptor's noun? Reads the DERIVED type line, so
 * a Roaming Throne stamped "Elf" counts for an Elf count — the same reason
 * `matchesSubtype` does. `singularCandidates` at MATCH time, not a singular
 * baked in at parse time: "Elves" and "Zombies" have no naive singular rule.
 */
const countFilterMatches = (card, word, statics = null) => {
  // typeLines never say "permanent". EDHREC cluster 548 — but a "permanent
  // card" in a graveyard is never an instant or a sorcery (Neo Exdeath's power).
  if (/^permanents?$/i.test(word)) return !/\b(?:instant|sorcery)\b/i.test(card?.typeLine || '');
  // EDHREC cluster 137 — a token copy carries the copied type line, so
  // "tokens" is the token flag, never a type-line word.
  if (/^tokens?$/i.test(word)) return !!card?.isToken;
  const tl = effectiveTypeLine(card,statics).toLowerCase();
  const candidates = singularCandidates(String(word).toLowerCase());
  if (candidates.some(cand => new RegExp(`\\b${escapeRe(cand)}s?\\b`, 'i').test(tl))) return true;
  // The type catalog (a Changeling is every creature type) only for a noun
  // that is a creature type: nothing else can be in its answer.
  if (!candidates.some(cand => CREATURE_TYPE_LOWER.has(cand))) return false;
  const types=creatureTypeNames(card,statics).map(t=>t.toLowerCase());
  return candidates.some(cand => types.includes(cand));
};

const countQualifierHolds = (card, { word, keyword }, statics) => {
  if (keyword) return hasKeywordWithStatics(card, keyword, statics);
  if (word === 'token') return !!card?.isToken;
  if (COLOR_LETTER[word]) return cardColors(card, statics).has(word);
  if (word === 'colorless') return cardColors(card, statics).size === 0;
  if (word === 'multicolored') return cardColors(card, statics).size > 1;
  if (CREATURE_TYPE_LOWER.has(word) && !COUNT_NON_TYPES.has(word)) return creatureTypeNames(card, statics).some(type => type.toLowerCase() === word);
  return new RegExp(`\\b${escapeRe(word)}\\b`, 'i').test(effectiveTypeLine(card, statics));
};

const sameText = (a, b) => String(a || '').toLowerCase().replace(/[‘’]/g, "'").trim() ===
  String(b || '').toLowerCase().replace(/[‘’]/g, "'").trim();

const matchesCount = (card, count, statics = null) => {
  if(count.zone==='battlefield'&&card.phasedOut)return false;
  if (Array.isArray(count.filter)) {
    if (!count.filter.some(w => countFilterMatches(card, w, statics))) return false;
  } else if (count.filter && !countFilterMatches(card, count.filter, statics)) return false;
  // 0.8.4 S18 — "creatures named Biovisionary": the whole name, as printed.
  if (count.name && !sameText(card?.name, count.name)) return false;
  if (count.qualifiers && !count.qualifiers.every(q => countQualifierHolds(card, q, statics) !== !!q.neg)) return false;
  if (count.tapped === true && !card.tapped) return false;
  if (count.tapped === false && card.tapped) return false;
  if (count.attacking && card.attacking !== true) return false;
  return true;
};

/**
 * How many of `cards` the descriptor counts. Exported for the callers that
 * already hold the exact list to count over (resolution.js picks the
 * controller's battlefield before it asks).
 */
export const countMatching = (cards, count, statics = null) => {
  if (!count) return null;
  const counted = (cards || []).filter(c => matchesCount(c, count, statics));
  return count.distinctNames ? new Set(counted.map(c => (c.faceDown ? '' : c.name)).filter(Boolean)).size : counted.length;
};

// The greatest number of creatures on ONE battlefield sharing a creature type.
// Subtypes are deduplicated per creature, so "Elf Warrior" contributes one to
// Elf and one to Warrior rather than letting a repeated word inflate a tribe.
// Reads the raw printed subtypes: a changeling ("is every creature type") is
// undercounted, which is the safe direction, and none is in the shipped decks.
const tribalMaxFor = (state, side) => {
  const byType = new Map();
  (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).filter(isCreature).forEach(c => {
    const dash = String(effectiveTypeLine(c)).split(/[—-]/)[1] || '';
    new Set(dash.trim().split(/\s+/)
      .map(t => t.replace(/[^A-Za-z']/g, '').toLowerCase())
      .filter(t => t.length > 1))
      .forEach(t => byType.set(t, (byType.get(t) || 0) + 1));
  });
  return byType.size === 0 ? 0 : Math.max(...byType.values());
};

/**
 * Evaluate a descriptor against the board, for `side`'s card. Returns a number,
 * or null meaning "not knowable here" — which every caller must treat as
 * refuse-whole, never as zero.
 *
 *   subjectSide  the side the effect ADDRESSES, for "their graveyard".
 */
const COLOR_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };

/**
 * 0.7.20 ZF — CR 700.5 devotion: every mana symbol containing the colour
 * counts once — {B}, the hybrid {B/G}, the Phyrexian {B/P}, the twobrid
 * {2/B} — and the generic and X symbols never do. Read off the printed cost
 * string rather than parseManaCost's tally, whose hybrid entries would need
 * unpacking and whose Phyrexian handling is not this function's to depend on.
 */
export const devotionOf = (cards, colorLetter) => {
  const colors=(Array.isArray(colorLetter)?colorLetter:[colorLetter]).filter(c=>/^[WUBRG]$/.test(c));
  if(!colors.length)return 0;
  const re = new RegExp(`\\{[^}]*[${colors.join('')}][^}]*\\}`, 'g');
  return (cards || []).filter(c=>!c.phasedOut).reduce((n, c) =>
    n + (String(c?.manaCost || '').match(re) || []).filter(s => !/\{[XYZ]\}/i.test(s)).length, 0);
};

export const colorsAmong = (cards,statics) => {
  const seen = new Set();
  (cards || []).filter(c=>!c.phasedOut).forEach(card=>cardColors(card,statics).forEach(color=>seen.add(color)));
  return seen.size;
};

// 0.8.4 S18 — the greatest number of `side`'s permanents answering the noun
// that share one name (Mechanized Production). Tokens count: a copy has the
// copied name, which is the whole point of the card.
export const sameNameMaxFor = (state, side, filter) => {
  const byName = new Map();
  (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || [])
    .filter(c => !filter || countFilterMatches(c, filter))
    .map(underItsName(state)).forEach(c => {
      const key = String(c?.name || '').toLowerCase().replace(/[‘’]/g, "'").trim();
      if (!key) return;
      byName.set(key, (byName.get(key) || 0) + 1);
    });
  return byName.size === 0 ? 0 : Math.max(...byName.values());
};

export const evaluateCount = (count, state, side, { subjectSide = null, selfId = null, statics = null } = {}) => {
  if (!count || !state) return null;
  // The four-seat series, step 1B — `side` is any seat id, never collapsed
  // onto one of two; an unknown token reads as the AI's, the bias this
  // evaluator always had.
  const own = asSeat(side, 'ai');
  if (count.metric === 'lifeTotal') return toNumber(state[zoneKey(own, 'Life')]);
  if (count.metric === 'speed') return speedOf(state, own);
  if (count.metric === 'opponentsPlayerCounters') return opponentsOf(state, own).reduce((n, seat) => n + (playerCountersOf(state, seat)[count.counterType] || 0), 0);
  if (count.metric === 'tribalMax') return tribalMaxFor(state, own);
  if (count.metric === 'sameNameMax') return sameNameMaxFor(state, own, count.filter);
  if (count.metric === 'devotion') return devotionOf(state[zoneKey(own, 'Battlefield')], count.color);
  // EDHREC cluster 545 — the materials still in exile under this permanent's
  // craft: their total power (a card's own, a characteristic-defining one
  // read where it is) or the colors among them. A card that was not crafted
  // counts nothing.
  if (count.metric === 'craftedPower' || count.metric === 'craftedColors') {
    const self = selfId ? allOf(state, 'Battlefield').find(c => c.instanceId === selfId) : null;
    const cards = self ? craftedWith(state, self) : [];
    if (count.metric === 'craftedColors') return colorsAmong(cards, null);
    return cards.reduce((n, c) => {
      const cda = parseCdaStats(c), own = cda?.readable && !cda.toughnessOnly ? evaluateCount(cda.count, state, c.owner, { statics, selfId: c.instanceId }) : null;
      return n + (own ?? toNumber(c.power));
    }, 0);
  }
  if (count.metric === 'colorsAmong') return colorsAmong((state[zoneKey(own, 'Battlefield')] || []).filter(c =>
    (!count.legendary || /\blegendary\b/i.test(effectiveTypeLine(c, statics))) && (!count.other || c.instanceId !== selfId)),statics);
  // EDHREC cluster 180 — a printed number plus a count; the card types among
  // the cards in a set of graveyards (a split card counts both halves).
  if (count.metric === 'plus') {
    const v = evaluateCount(count.part, state, side, { subjectSide, selfId, statics });
    return v === null ? null : count.n + v;
  }
  if (count.metric === 'ownTurn') return state.activePlayer === own ? evaluateCount(count.part, state, side, { subjectSide, selfId, statics }) : count.otherwise;
  if (count.metric === 'cardTypesAmong') {
    const seats = count.of === 'you' ? [own] : count.of === 'opponent' ? opponentsOf(state, own) : seatsOf(state);
    return distinctCardTypes(seats.flatMap(seat => state[zoneKey(seat, 'Graveyard')] || []).flatMap(cardTypeLinesOf)).length;
  }
  // EDHREC cluster 138 — the sum of two counts, the Auras attached to a
  // creature, the greatest mana value among a kind of permanent.
  if (count.metric === 'sum') {
    const values = count.parts.map(part => evaluateCount(part, state, side, { subjectSide, selfId, statics }));
    return values.some(v => v === null) ? null : values.reduce((n, v) => n + v, 0);
  }
  if (count.metric === 'countersOn') {
    return (state[zoneKey(own, 'Battlefield')] || []).filter(c => !c.phasedOut && countFilterMatches(c, count.filter, statics))
      .reduce((n, c) => n + (Number(normalizeCounters(c)[count.counterType]) || 0), 0);
  }
  if (count.metric === 'attachedToCreature') {
    const field = allOf(state, 'Battlefield');
    return (state[zoneKey(own, 'Battlefield')] || []).filter(c => !c.phasedOut && c.attachedTo &&
      (!count.filter || countFilterMatches(c, count.filter, statics)) &&
      field.some(host => host.instanceId === c.attachedTo && !host.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(host, statics)))).length;
  }
  if (count.metric === 'totalMv') {
    if (count.excludeSelf && !selfId) return null;
    return (state[zoneKey(own, 'Battlefield')] || []).filter(c => !c.phasedOut && !(count.excludeSelf && c.instanceId === selfId) &&
      (!count.filter || /^permanents?$/.test(count.filter) || countFilterMatches(c, count.filter, statics)))
      .reduce((n, c) => n + (Number(spellManaValue({ ...c, xValue: 0 })) || 0), 0);
  }
  if (count.metric === 'opponentsControlling') {
    const map = statics || computeStatics(state);
    return opponentsOf(state, own).filter(seat => (state[zoneKey(seat, 'Battlefield')] || []).some(c => !c.phasedOut &&
      new RegExp(`\\b${count.type}\\b`, 'i').test(effectiveTypeLine(c, map)) &&
      (count.minPower === undefined || effectiveStats(state, c).power >= count.minPower))).length;
  }
  if (count.metric === 'greatestMv') {
    return (state[zoneKey(own, 'Battlefield')] || []).filter(c => !c.phasedOut && (!count.filter || countFilterMatches(c, count.filter, statics)))
      .reduce((best, c) => Math.max(best, Number(spellManaValue({ ...c, xValue: 0 })) || 0), 0);
  }
  // "other <noun>" needs to know who is asking; without that it is not knowable.
  if (count.excludeSelf && !selfId) return null;
  // The seats whose piles the count reads. "your opponents'" is every LIVE
  // opponent (the one other pile at two seats, exactly as before); "all" is
  // every seat; "their" is the seat the atom addresses — any seat id, and no
  // seat at all is not knowable.
  const subject = asSeat(subjectSide, null);
  const chosen=count.of==='chosenPlayer'?allOf(state,'Battlefield').find(c=>c.instanceId===selfId)?.chosenPlayer:null;
  if(count.of==='chosenPlayer'&&(!chosen||isEliminated(state,chosen)))return 0;
  const ofSeats = {
    you: [own],
    opponent: opponentsOf(state, own),
    all: seatsOf(state),
    subject: subject ? [subject] : null,
    chosenPlayer: chosen?[chosen]:[]
  }[count.of];
  if (!ofSeats) return null;
  const suffix = { battlefield: 'Battlefield', graveyard: 'Graveyard', hand: 'Hand' }[count.zone];
  if (!suffix) return null;
  const zones = ofSeats.map(seat => state[zoneKey(seat, suffix)]);
  const counted = zones.flatMap(z => z || []).filter(c => !count.excludeSelf || c.instanceId !== selfId);
  return countMatching(suffix === 'Battlefield' && (count.name || count.distinctNames) ? counted.map(underItsName(state)) : counted, count, statics);
};

// Self-reference: the printed name, the short name legendaries use ("Kagemaro,
// First to Suffer" self-refs as "Kagemaro"), and BOTH oracle templatings
// (architecture rule 12) — newer cards say "this creature".
// EDHREC cluster 138 — the card's own names (front face, short name, a
// legendary first name: cardNames.selfNamesOf) and "this token" for a
// token's quoted definition.
const cdaSubjectRe = (card) => {
  const parts = selfNamesOf(card).map(escapeRe).filter(Boolean);
  // EDHREC cluster 372 — and "this Vehicle" (Lumbering Worldwagon).
  return `(?:${parts.length ? `${parts.join('|')}|` : ''}this creature|this permanent|this token|this vehicle)`;
};

/**
 * Reads a card's characteristic-defining P/T ability. Returns:
 *   null                         — not a star creature, or no CDA sentence
 *   { readable: false, raw }     — a CDA exists but the count is not in the
 *                                  vocabulary (Tarmogoyf's card types)
 *   { readable: true, count, toughnessPlus, powerOnly, raw }
 *
 * `text` narrows the scan to one clause (the compiler classifies per clause);
 * omitted, the whole rulesText is scanned.
 */
export const parseCdaStats = (card, text = null) => {
  const printedStar = /\*/.test(String(card?.power ?? '')) || /\*/.test(String(card?.toughness ?? ''));
  if (!printedStar) return null;
  const source = String(text ?? card?.rulesText ?? '');
  if (!source) return null;
  const subject = cdaSubjectRe(card);

  // "~'s power and toughness are each equal to the number of <count>."
  // EDHREC cluster 138 — and "equal to <any count the vocabulary reads>"
  // (Karn's "the greatest mana value among artifacts you control");
  // parseCountPhrase strips "the number of" itself.
  const each = source.match(new RegExp(
    `${subject}'s power and toughness are each equal to ([^.\\n]+)`, 'i'));
  if (each) {
    const always = parseCountPhrase(each[1]);
    // "During your turn, … During turns other than yours, … are each 2." (Angry Mob).
    const elsewhen = source.match(new RegExp(`during your turn, ${subject}'s power and toughness are each[^.\\n]+\\. during turns other than yours, ${subject}'s power and toughness are each (\\d+)`, 'i'));
    const count = always && elsewhen ? { kind: 'count', metric: 'ownTurn', part: always, otherwise: Number(elsewhen[1]) } : always;
    return count ? { readable: true, count, toughnessPlus: 0, powerOnly: false, raw: each[0] }
      : { readable: false, raw: each[0] };
  }

  // "~'s power and toughness are each equal to your life total." (Serra Avatar)
  const life = source.match(new RegExp(
    `${subject}'s power and toughness are each equal to your life total`, 'i'));
  if (life) {
    return { readable: true, count: parseCountPhrase('your life total'), toughnessPlus: 0, powerOnly: false, raw: life[0] };
  }

  // "~'s power is equal to the number of <count> and its toughness is equal to
  // that number plus N." (Lhurgoyf)
  const split = source.match(new RegExp(
    `${subject}'s power is equal to the number of (.+?),? and its toughness is equal to that number plus (\\d+)`, 'i'));
  if (split) {
    const count = parseCountPhrase(split[1]);
    return count ? { readable: true, count, toughnessPlus: toNumber(split[2]), powerOnly: false, raw: split[0] }
      : { readable: false, raw: split[0] };
  }

  // "~'s power is equal to the number of <count>." with a printed toughness
  // (Soulsurge Elemental, */4). Only the star half is defined. Cluster 138 —
  // any readable count ("your devotion to green", Renata).
  const powerOnly = source.match(new RegExp(
    `${subject}'s power is equal to ([^.\\n]+)`, 'i'));
  if (powerOnly) {
    const count = parseCountPhrase(powerOnly[1]);
    // The toughness may have a line of its own (Yavimaya Kavu).
    const other = source.match(new RegExp(`${subject}'s toughness is equal to ([^.\\n]+)`, 'i')), toughnessCount = other && parseCountPhrase(other[1]);
    if (other && !toughnessCount) return { readable: false, raw: other[0] };
    return count ? { readable: true, count, toughnessPlus: 0, powerOnly: true, ...(toughnessCount ? { toughnessCount } : {}), raw: powerOnly[0] }
      : { readable: false, raw: powerOnly[0] };
  }

  // EDHREC cluster 138 — the toughness half alone ("Daxos's toughness is
  // equal to your devotion to white", 2/*).
  const toughnessOnly = source.match(new RegExp(
    `${subject}'s toughness is equal to ([^.\\n]+)`, 'i'));
  if (toughnessOnly) {
    const count = parseCountPhrase(toughnessOnly[1]);
    return count ? { readable: true, count, toughnessPlus: 0, powerOnly: false, toughnessOnly: true, raw: toughnessOnly[0] }
      : { readable: false, raw: toughnessOnly[0] };
  }

  // Any other self-referential P/T definition: a CDA exists, the shape is not
  // in the vocabulary. Distinct from null so the star creature is known to
  // HAVE a definition we refused, rather than to have none.
  const other = source.match(new RegExp(
    `${subject}'s (?:base )?(?:power|toughness)[^.\\n]*(?:equal to|the number of)[^.\\n]*`, 'i'));
  if (other) return { readable: false, raw: other[0] };

  return null;
};

// ---------------------------------------------------------------------------
// Cost adjustment (0.3.1 S4)
// ---------------------------------------------------------------------------
//
// "Artifact spells you cast cost {1} less to cast" (Etherium Sculptor, Foundry
// Inspector, Enthusiastic Mechanaut) and "Nonartifact spells cost {1} more to
// cast" (Lodestone Golem). This is the only static that changes what a spell
// COSTS rather than what a permanent IS, so it needs its own hook into the
// mana solver rather than riding computeStatics' per-card deltas.
//
// Only GENERIC mana is adjusted, and it floors at zero — reducing a coloured
// pip is not a thing in Magic, and "cost {N} less" never makes a spell free of
// its colour requirements.

// The sentence itself is read in engine/spellPrices.js, whole or not at all.
const POWER_COST_RE = /(?:^|\n)Creature spells you cast with power (\d+) or greater cost \{(\d+)\} less to cast\.?$/im;
// EDHREC cluster 128 — "The first creature spell you cast each turn costs {2}
// less to cast." (Conduit of Ruin): the cast tally (events.js) counts the
// seat's spells and its noncreature ones, so its creature ones are the rest.
const FIRST_CREATURE_COST_RE = /(?:^|\n)The first creature spell you cast each turn costs \{(\d+)\} less to cast\.?$/im;
// EDHREC cluster 210 — "The first face-down creature spell you cast each turn
// costs {3} less to cast" (Kadena), read off the cast tally's face-down count.
const FIRST_FACE_DOWN_COST_RE = /(?:^|\n)The first face-down creature spell you cast each turn costs \{(\d+)\} less to cast\.?$/im;
const EITHER_COLOR_COST_RE = /(?:^|\n)Each spell you cast that's (white|blue|black|red|green) or (white|blue|black|red|green) costs \{(\d+)\} less to cast\.?$/im;

// EDHREC cluster 157 — a Class's lines below a level it has not reached state
// nothing yet (Fighter Class's "Equip abilities you activate cost {2} less").
const levelGatedLines = (card) => {
  const out = [];
  let gated = false;
  for (const raw of String(card?.rulesText || '').split('\n')) {
    const line = raw.trim();
    const level = isClass(card) ? line.match(/:\s*Level\s+(\d+)\s*$/i) : null;
    if (level) { gated = classLevelOf(card) < Number(level[1]); continue; }
    if (!gated && line) out.push(line);
  }
  return out;
};

// EDHREC cluster 157 — the spell cost clauses, each matched WHOLE: "Spells your opponents cast cost {1} more to cast" (Grand
// Arbiter Augustin IV, God-Pharaoh's Statue), "Artifact and enchantment
// spells your opponents cast cost {2} more" (Aura of Silence), "… cast from
// graveyards or from exile cost {2} more" (Aven Interrupter), "Spells you
// cast from your graveyard (or from exile) cost {2} less" (Emet-Selch, Doc
// Aurlock), "Colorless spells you cast with mana value 7 or greater cost {1}
// less" (It That Heralds the End), "Each spell you cast that's a Demon,
// Horror, or Nightmare costs {1} less" (Ancient Cellarspawn). A word this
// cannot read refuses the clause: a discount nobody can check is refused.
const COST_CLAUSE_WORDS = ['artifact', 'creature', 'enchantment', 'instant', 'sorcery', 'planeswalker', 'colorless', 'legendary', ...COLOR_WORDS];
export const spellCostClauseOf = rememberText((line) => {
  // EDHREC cluster 366 — "… cast during your turn cost {1} more" (Paladin
  // Class): the clause, only while it is its controller's turn.
  const turnGated = String(line || '').trim().replace(/\.$/, '').match(/^(.+? cast) during your turn( cost \{\d+\} (?:less|more) to cast)$/i);
  if (turnGated) { const inner = spellCostClauseOf(`${turnGated[1]}${turnGated[2]}`); return inner ? { ...inner, ownTurn: true } : null; }
  const t = String(line || '').trim().replace(/\.$/, '');
  // EDHREC cluster 500 — Thryx: the discount, beside its can't-be-countered half.
  const shielded = t.match(/^(spells you cast with mana value \d+ or greater cost \{\d+\} less to cast) and can'?t be countered$/i);
  if (shielded) return spellCostClauseOf(shielded[1]);
  const m = t.match(/^(?:(.+?) )?spells (you|your opponents) cast( from (?:your graveyard|graveyards)(?: or from exile)?| from exile)?( with mana value (\d+) or (greater|less))? cost \{(\d+)\} (less|more) to cast$/i);
  if (m) {
    const types = m[1] ? m[1].toLowerCase().split(/,\s*(?:and\s+|or\s+)?|\s+and\s+|\s+or\s+/).map(w => w.trim()).filter(Boolean) : [];
    if (types.some(w => !COST_CLAUSE_WORDS.includes(w.replace(/^non/, '')))) return spellPriceOf(t);
    const zones = m[3] ? [...(/graveyard/i.test(m[3]) ? ['graveyard'] : []), ...(/exile/i.test(m[3]) ? ['exile'] : [])] : null;
    return { types, who: /^you$/i.test(m[2]) ? 'you' : 'opponents', zones, ...(m[4] ? { mv: { n: Number(m[5]), dir: m[6].toLowerCase() } } : {}),
      amount: Number(m[7]), sign: /^less$/i.test(m[8]) ? -1 : 1 };
  }
  // EDHREC cluster 232 — "Noncreature spells you cast cost {X} less to cast,
  // where X is your speed." (Samut, the Driving Force): the amount is read as
  // the discount is asked.
  const bySpeed = t.match(/^(.+?) spells you cast cost \{X\} less to cast, where X is your speed$/i);
  if (bySpeed) {
    const types = bySpeed[1].toLowerCase().split(/,\s*(?:and\s+|or\s+)?|\s+and\s+|\s+or\s+/).map(w => w.trim()).filter(Boolean);
    if (types.some(w => !COST_CLAUSE_WORDS.includes(w.replace(/^non/, '')))) return null;
    return { types, who: 'you', zones: null, amount: 'speed', sign: -1 };
  }
  // EDHREC cluster 303 — "Creature spells with flying you cast cost {1} less
  // to cast." (Warden of Evos Isle), "Spells you cast from anywhere other
  // than your hand cost {2} less to cast." (Fortune Teller's Talent), "The
  // second spell you cast each turn costs {2} less to cast." (Alisaie
  // Leveilleur) and "The first artifact spell you cast each turn costs {1}
  // less to cast." (Artificer Class).
  // EDHREC cluster 551 — "Each creature spell you cast costs {1} less to cast
  // if it has mutate." (Pollywog Symbiote): a card that prints mutate, cast
  // for it or not.
  const mutating = t.match(/^each creature spell you cast costs \{(\d+)\} less to cast if it has mutate$/i);
  if (mutating) return { types: ['creature'], hasMutate: true, who: 'you', zones: null, amount: Number(mutating[1]), sign: -1 };
  const keyworded = t.match(/^creature spells with (flying|trample|deathtouch|lifelink|haste|vigilance|menace|reach) you cast cost \{(\d+)\} less to cast$/i);
  if (keyworded) return { types: ['creature'], keyword: keyworded[1].toLowerCase(), who: 'you', zones: null, amount: Number(keyworded[2]), sign: -1 };
  const notHand = t.match(/^spells you cast from anywhere other than your hand cost \{(\d+)\} less to cast$/i);
  if (notHand) return { types: [], who: 'you', zones: ['graveyard', 'exile', 'command', 'library'], amount: Number(notHand[1]), sign: -1 };
  const nth = t.match(/^(?:[A-Z][\w' -]* [—–] )?the (first|second) (artifact )?spell you cast each turn costs \{(\d+)\} less to cast$/i);
  if (nth) return { types: nth[2] ? ['artifact'] : [], who: 'you', zones: null, nth: { n: /^first$/i.test(nth[1]) ? 1 : 2, artifact: !!nth[2] }, amount: Number(nth[3]), sign: -1 };
  // EDHREC cluster 180 — Defense Grid: every player's spells, off their own turn.
  const grid = t.match(/^each spell costs \{(\d+)\} more to cast except during its controller['’]s turn$/i);
  if (grid) return { types: [], who: 'all', offTurn: true, zones: null, amount: Number(grid[1]), sign: 1 };
  const tribal = t.match(/^[Ee]ach spell you cast that's an? ([A-Z][\w'-]*(?:, [A-Z][\w'-]*)*,? or [A-Z][\w'-]*|[A-Z][\w'-]*) costs \{(\d+)\} less to cast$/);
  if (tribal) {
    const subtypes = tribal[1].split(/,\s*(?:or\s+)?|\s+or\s+/).map(w => w.trim()).filter(Boolean);
    if (!subtypes.every(w => creatureTypeCatalog.types.includes(w))) return null;
    return { types: [], subtypes, who: 'you', zones: null, amount: Number(tribal[2]), sign: -1 };
  }
  // EDHREC cluster 518 — Killian, Ink Duelist: "Spells you cast that target a
  // creature cost {2} less to cast." Read off the targets the caster announced
  // (CR 601.2c), before the total cost is locked in (CR 601.2f).
  const aimed = t.match(/^spells you cast that target a creature cost \{(\d+)\} less to cast$/i);
  if (aimed) return { types: [], who: 'you', zones: null, targetsCreature: true, amount: Number(aimed[1]), sign: -1 };
  // EDHREC cluster 540 — Strong Back: "Aura spells you cast that target
  // enchanted creature cost {3} less to cast." — the creature this Aura is
  // on, among the targets the caster announced (costAdjustmentFor asks).
  const worn = t.match(/^aura spells you cast that target enchanted creature cost \{(\d+)\} less to cast$/i);
  if (worn) return { types: ['aura'], who: 'you', zones: null, targetsHost: true, amount: Number(worn[1]), sign: -1 };
  // A kind of spell, a turn, a count or a condition of its own (engine/spellPrices.js).
  return spellPriceOf(t);
});
/**
 * EDHREC cluster 518 — the ids a spell being cast has targeted: its target, a
 * multi-target or grouped selection, the targets of its CHOSEN modes only (an
 * unchosen mode targets nothing), awaken's land. Only an instant, a sorcery
 * or an Aura spell (CR 303.4a) targets in the supported casting paths; a
 * creature spell's entry-target hint is not a target of that spell, and an
 * overloaded spell has none.
 */
export const castTargetIdsOf = (card, selection = {}) => {
  const sel = selection || {};
  if (card?.isOverloaded || sel.isOverloaded || card?.isAbility || card?.isTrigger) return new Set();
  // EDHREC cluster 551 — a mutating creature spell targets its creature (CR 702.140a).
  if (card?.mutating && card.mutateTargetId) return new Set([card.mutateTargetId]);
  if (card?.typeLine && !/\b(?:instant|sorcery|aura)\b/i.test(card.typeLine)) return new Set();
  const list = value => Array.isArray(value) ? value : [];
  return new Set([sel.targetCardId, ...list(sel.targetCardIds), ...list(sel.multiTargets || card?.multiTargets),
    ...list(sel.modeTargets || card?.modeTargets).map(t => t?.targetId), ...list(sel.targetGroups || card?.targetGroups).map(t => t?.targetId),
    card?.awakenTargetId].filter(Boolean));
};
// A spell that can't be cast without targeting a creature (CR 601.2c): an
// Aura with "Enchant creature" (CR 303.4a), or an instant or sorcery whose
// one required target is a creature — Murder, not Lightning Strike. Read
// where its targets aren't chosen yet (an affordability check, a priority
// stop); a modal, "up to" or overloaded spell is not one.
const CREATURE_ONLY_TARGET = /^(?:target )?(?:non\w+ |tapped |untapped |attacking |blocking )*creature(?: you control| an opponent controls| you don['’]t control| your opponents control)?$/i;
const castMustTargetCreature = spell => {
  if (!spell || spell.isOverloaded || spell.castFaceDown) return false;
  if (isAura(spell)) return enchantScope(spell) === 'creature';
  if (!/\b(?:instant|sorcery)\b/i.test(spell.typeLine || '') || soleModalClause(spell)) return false;
  const spec = compiledSpellTargetSpec(spell);
  return !!spec && (!spec.zone || spec.zone === 'battlefield') && !spec.kickedTarget && CREATURE_ONLY_TARGET.test(String(spec.hint || '').trim());
};
// A creature on the battlefield is "a creature" (CR 109.2): a card in a
// graveyard, a spell on the stack or a player is not. With no selection at
// all (null), the targets are unknown and only a spell that must target a
// creature counts.
const castTargetsCreature = (spell, state, map, selection) => {
  const ids = castTargetIdsOf(spell, selection || {});
  if (!ids.size) return selection == null && castMustTargetCreature(spell);
  return allOf(state, 'Battlefield').some(c => ids.has(c.instanceId) && !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, map)));
};
const spellCostClauseMatches = (clause, spell, state, side, map, selection = null) => {
  if (clause.targetsCreature && !castTargetsCreature(spell, state, map, selection)) return false;
  if (clause.types.length) {
    const tl = effectiveTypeLine(spell, map).toLowerCase(), colors = cardColors(spell);
    const one = w => { const neg = w.startsWith('non'), word = neg ? w.slice(3) : w;
      const has = word === 'colorless' ? colors.size === 0 : COLOR_WORDS.includes(word) ? colors.has(word) : new RegExp(`\\b${word}\\b`).test(tl);
      return neg ? !has : has; };
    if (!clause.types.some(one)) return false;
  }
  if (clause.subtypes && !creatureTypeNames(spell, map).some(t => clause.subtypes.includes(t))) return false;
  if (clause.zones && !clause.zones.includes(castZoneOf(state, side, spell))) return false;
  if (clause.mv) {
    const mv = spellManaValue({ ...spell, xValue: 0 });
    if (clause.mv.dir === 'greater' ? mv < clause.mv.n : mv > clause.mv.n) return false;
  }
  // EDHREC cluster 303 — a printed keyword on the spell; the turn's Nth spell (of a type).
  if (clause.keyword && !(spell.keywords || []).some(k => String(k).toLowerCase() === clause.keyword)) return false;
  if (clause.hasMutate && !hasMutate(spell)) return false;
  if (clause.nth) {
    const cast = state?.spellsCastThisTurn?.[asSeat(side, 'ai')] || {};
    if ((Number(clause.nth.artifact ? cast.artifact : cast.all) || 0) !== clause.nth.n - 1) return false;
  }
  return true;
};

// EDHREC cluster 157 — the activation discounts a permanent states for its
// controller's other permanents: "Activated abilities of creatures you
// control cost {2} less to activate. This effect can't reduce the mana in
// that cost to less than one mana." (Training Grounds; Forensic Gadgeteer's
// artifacts), "Equip abilities you activate cost {2} less to activate."
// (Fighter Class, from level 2).
const ACTIVATION_DISCOUNT_RE = /^activated abilities of (creatures|artifacts|lands|planeswalkers)( you control)? cost \{(\d+)\} less to activate\.?(?:\s*this effect can['’]t reduce the mana in that cost to less than one mana\.?)?$/i;
// EDHREC cluster 303 — Zirda, the Dawnwaker: "Abilities you activate that aren't mana abilities cost {2} less to activate. …"
const OWN_ABILITY_DISCOUNT_RE = /^abilities you activate that aren['’]t mana abilities cost \{(\d+)\} less to activate\.?(?:\s*this effect can['’]t reduce the mana in that cost to less than one mana\.?)?$/i;
// "During your turn, creatures you control have first strike and equip abilities you activate cost {1} less to
// activate." (Nahiri, Storm of Stone) says both halves for that turn only.
const EQUIP_DISCOUNT_RE = /^(during your turn, (?:.+ and )?)?equip abilities you activate cost \{(\d+)\} less to activate\.?$/i;
// EDHREC cluster 231 — Boom Scholar: "Exhaust abilities of other permanents you control cost {2} less to activate."
const EXHAUST_DISCOUNT_RE = /^exhaust abilities of other permanents you control cost \{(\d+)\} less to activate\.?$/i;
export const activationDiscountClauseOf = rememberText((line) => {
  const t = String(line || '').trim();
  if (boastDiscountClause(t)) return { boast: true, amount: 1, floorOne: false };
  const m = t.match(ACTIVATION_DISCOUNT_RE);
  // EDHREC cluster 303 — without "you control", every player's (Heartstone).
  if (m) return { of: m[1].toLowerCase().replace(/s$/, ''), amount: Number(m[3]), floorOne: /less than one mana/i.test(t), ...(m[2] ? {} : { everyone: true }) };
  const own = t.match(OWN_ABILITY_DISCOUNT_RE);
  if (own) return { anyAbility: true, amount: Number(own[1]), floorOne: /less than one mana/i.test(t) };
  const x = t.match(EXHAUST_DISCOUNT_RE);
  if (x) return { exhaust: true, amount: Number(x[1]), floorOne: false };
  const e = t.match(EQUIP_DISCOUNT_RE);
  if (e) return { equip: true, amount: Number(e[2]), floorOne: false, ...(e[1] ? { ownTurn: true } : {}) };
  // EDHREC cluster 540 — Strong Back: "Equip abilities you activate that
  // target enchanted creature cost {3} less to activate."
  const worn = t.match(/^equip abilities you activate that target enchanted creature cost \{(\d+)\} less to activate\.?$/i);
  return worn ? { equip: true, targetsHost: true, amount: Number(worn[1]), floorOne: false } : null;
});
/** EDHREC cluster 540 — does `side` control a discount on equip abilities aimed at one creature (Strong Back)? Then an equip's cost is read once its target is known. */
export const equipCostReadsTarget = (state, side) => (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).some(c => !c.phasedOut && c.attachedTo &&
  levelGatedLines(c).some(line => activationDiscountClauseOf(line)?.targetsHost));
/**
 * The generic mana `side`'s permanents take off an ability of `source` ({ amount, floorOne }); `target` is the permanent
 * it is aimed at, once known. No `source`: the ability of a card that is not on the battlefield (cycling, eternalize).
 * "Creatures you control" means permanents (CR 109.2), but "abilities you activate" reaches those as well.
 */
export const activationDiscountFor = (state, side, ability, source, target = null) => {
  if (!state || !side) return { amount: 0, floorOne: false };
  const map = computeStatics(state);
  let amount = 0, floorOne = false;
  const seat = asSeat(side, 'ai');
  // EDHREC cluster 303 — a discount that reaches every player's creatures (Heartstone) counts from any seat.
  for (const perm of seatsOf(state).flatMap(s => (state[zoneKey(s, 'Battlefield')] || []).map(c => ({ c, own: s === seat }))).map(x => ({ ...x.c, __own: x.own }))) {
    if (perm.phasedOut || hasLostAllAbilities(map, perm)) continue;
    for (const line of levelGatedLines(perm)) {
      const clause = activationDiscountClauseOf(line);
      if (!clause) continue;
      if (!perm.__own && !clause.everyone) continue;
      // EDHREC cluster 540 — only an equip aimed at the creature this Aura is on (Strong Back).
      if (clause.targetsHost && !(target?.instanceId && perm.attachedTo === target.instanceId)) continue;
      if (clause.ownTurn && state.activePlayer !== seat) continue;
      if (clause.anyAbility ? isManaAbility(ability) : !source) continue;
      if (clause.anyAbility) { amount += clause.amount; floorOne = floorOne || clause.floorOne; continue; }
      if (clause.exhaust ? !(ability?.exhaust && perm.instanceId !== source.instanceId)
        : clause.boast ? ability?.keyword !== 'boast' : clause.equip ? !(ability?.keyword === 'equip' || (ability?.effects || []).some(e => e.kind === 'equip'))
        : !new RegExp(`\\b${clause.of}\\b`).test(effectiveTypeLine(source, map).toLowerCase())) continue;
      amount += clause.amount * (clause.boast ? (state[zoneKey(side, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c,map)) && creatureTypeNames(c,map).includes('Dragon')).length : 1);
      floorOne = floorOne || clause.floorOne;
    }
  }
  return { amount, floorOne };
};

/**
 * Net generic mana adjustment for `side` casting `spell`, from every permanent
 * on BOTH battlefields. Negative is cheaper.
 *
 * "you cast" scopes an effect to its own controller; without it the effect is
 * symmetric and taxes or discounts both players (Lodestone Golem).
 */
/**
 * Does statics.js own a cost-modifier clause on this card? (0.5.0 B4)
 *
 * `costAdjustmentFor` needs a SPELL to answer with a number, which makes it
 * useless for asking "is this card's text owned by this rung at all" — the
 * question `coverage-report` has to ask. Herald's Horn is the case that
 * exposed it: the compiler files its cost line as unparsed spell text, because
 * statics.js owns it, so the report saw a card doing nothing.
 */
// EDHREC cluster 405 — Semblance Anvil: "Spells you cast that share a card
// type with the exiled card cost {2} less to cast." — the types stamped on
// the artifact as the card was imprinted (engine/imprintHand.js).
const IMPRINT_SHARE_COST_RE = /^spells you cast that share a card type with the exiled card cost \{(\d+)\} less to cast\.?$/im;
export const hasCostModifier = rememberRules((text) => {
  if (/^undaunted\b/im.test(text)) return true;
  if (IMPRINT_SHARE_COST_RE.test(text)) return true;
  if (POWER_COST_RE.test(text)) return true;
  if (EITHER_COLOR_COST_RE.test(text)) return true;
  if (FIRST_CREATURE_COST_RE.test(text)) return true;
  if (FIRST_FACE_DOWN_COST_RE.test(text)) return true;
  // EDHREC cluster 157 — the spell cost clauses, the activation discounts,
  // and the self-reductions below.
  if (text.split('\n').some(line => spellCostClauseOf(line.replace(MAX_SPEED_PREFIX, '')) || activationDiscountClauseOf(line) || selfCostMetricOf(line) || targetDiscountOf(line))) return true;
  // 0.6.0 E1 — affinity and explicit self-reduction have been EXECUTED by
  // selfCostReductionFor since 0.4.4 A3, but this predicate never learned
  // them, so the coverage report kept naming "Affinity for artifacts" as a
  // blocker on Emry — a clause the engine solves. Claim only nouns the
  // counter table counts: an unrecognised noun deliberately counts NOTHING,
  // and claiming it here would over-count.
  const noun = (text.match(AFFINITY_RE)?.[1] ||
    text.match(SELF_REDUCTION_RE)?.[2] || '').toLowerCase();
  if (noun && (AFFINITY_COUNTERS[noun] || AFFINITY_COUNTERS[`${noun}s`])) return true;
  // 0.8.0 S8 — the X-metric form, claimed only for a metric the table has.
  return !!xReductionMetricOf(text);
});

/**
 * 0.6.0 E1 — an attach/anthem sentence carrying a restriction this module's
 * vocabulary cannot express. parseKeywords grants only positive keywords, so
 * a dropped sibling clause made the report count a half-working card as
 * executable. E6 made the PLAIN "can't be blocked" real (the scan above), so
 * what this now names is what is still inexpressible: the "except …" form
 * (Canopy Cover), a conditional form (Security Bypass), a granted ward, and
 * a type grant "in addition to its other types" (Brotherhood Regalia).
 */
export const unclaimedStaticRestriction = (card) => {
  // 0.7.0 P5 — walked through `attachClauses`, the SAME sentences the grant
  // scan reads, rather than a raw split of the whole card. A raw split cuts a
  // triggered ability's line into fragments, and a fragment can carry both the
  // words "enchanted creature" and a stray quotation mark from the cut: Animate
  // Dead was named partial for `" Return enchanted creature card to the
  // battlefield…`, which is a piece of its ETB TRIGGER and not a static at all.
  // Asking about a sentence the grant scan never sees is asking about a
  // sentence the card does not have.
  {
    for (const raw of attachClauses(card)) {
      // EDHREC cluster 354 — a read controller condition governs the grant
      // behind it; what is asked is the grant.
      const s = attachControllerConditionOf(raw.trim())?.sentence || raw.trim();
      if (/\b(?:Aura|Equipment)\b/.test(card.typeLine || '') && /^(?:it|if it's|as long as it's|otherwise,) /i.test(s.replace(/’/g, "'")) && !furtherAttachOf(s) && !OTHERWISE_PT.test(s) &&
          String(card.rulesText || '').replace(/\([^)]*\)/g, '').includes(s)) return s; // reminder text is no instruction (CR 207.2)
      if (!s || !/\b(equipped|enchanted) creature\b/i.test(s)) continue;
      // 0.7.21 ZH — a transform sentence is claimed WHOLE by the transform
      // record; its "loses all abilities" is the effect, not a dropped rider.
      if (attachedTransformOf(s)) continue;
      // 0.7.0 P6 — three arms retired ONE-FOR-ONE with the capability that
      // replaces each, and not one of them before it. The `except` form is
      // served by `blockExcept`, the conditional form by HOST_CONDITIONS, the
      // `ward {N}` by `keywordParams.ward`, the type grant by `addedTypes`.
      // What is left below is what still genuinely reaches nobody.
      if (/\b(?:can't|cannot) be blocked\b/i.test(s) && /except/i.test(s) &&
          !blockExceptFrom(s)) return s;
      // Only recognized creature-subtype additions reach the type layer.
      if (/in addition to its other types/i.test(s)&&!addedTypesFrom(s).length) return s;
      // 0.7.0 P5 — the two arms that keep P5's item filter honest. Dropping an
      // unserveable keyword and granting its readable siblings is right for the
      // GRANT; it is not a reason to call the CARD covered. Without these,
      // Dragonfire Blade and Power Fist would flip to executable with half of
      // each printed sentence still doing nothing — the Aether Tunnel shape
      // 0.6.0 E1 was written to close, one keyword family over.
      if (/["“”]/.test(s)&&!attachedDamageAbilities(card).some(g=>g.raw.startsWith(s))&&
          !String(card.rulesText||'').split('\n').some(line=>damageTokenGrant(line)&&line.trim().startsWith(s))&&
          // EDHREC cluster 142 — a quoted trigger the bus delivers for the
          // host (Combat Research, Sticky Fingers, Kaldra Compleat).
          !hostQuotesServed(s)&&
          // EDHREC cluster 354 — the host's quoted prevention (Caduceus).
          ![...s.replace(/[“”]/g,'"').matchAll(/"([^"]+)"?/g)].every(q=>hostPreventionQuote(q[1]))&&
          // EDHREC cluster 143 — a quoted mana ability (Paradise Mantle).
          !attachedManaGrantOf(`${s}."`)&&!attachedManaGrantOf(s)) return s;
      // 0.8.2 S13 / EDHREC — a protection the parameter reader carries (the
      // Swords' colour list, Commander's Plate's outside-the-identity list,
      // "from everything") reaches the host through keywordParams; only a
      // "from" nobody reads (hexproof from monocolored) is still dropped.
      if (/\b(?:hexproof|protection|shroud)\s+from\b/i.test(s)) {
        const params = keywordParamsFrom(s);
        if (!params.protection && !params.protectionOutsideCommanderIdentity && !params.protectionChosenCardType && !params.hexproofFrom) return s;
        // EDHREC cluster 359 — a hexproof quality targeting.js reads is served.
        if (/\bshroud\s+from\b/i.test(s) || /\bhexproof\s+from\b/i.test(s) && !params.hexproofFrom) return s;
      }
      // EDHREC cluster 138 — anything else the arms do not read.
      if (attachSentenceRest(s)) return s;
    }
  }
  return null;
};

// EDHREC cluster 518 — `selection` is the cast's announced targets
// (castTargetIdsOf); a caller that cannot know them yet passes none (null),
// and a discount that needs them is taken only for a spell that must target
// a creature.
export const costAdjustmentFor = (spell, state, side, selection = null) => {
  if (!spell) return 0;
  let delta = 0;
  const temporary = state?.temporarySpellTaxes || [];
  // Eminence (The Ur-Dragon) counts from the command zone as well, but not for that card itself.
  const commanders = commandersInZone(state?.[zoneKey(side, 'CommandZone')]).map(entry => entry.commander)
    .filter(c => c.instanceId !== spell.instanceId && hasCostModifier(c));
  if (!temporary.length && !commanders.length && !allOf(state, 'Battlefield').some(hasCostModifier)) return 0;
  const map = computeStatics(state);

  spell={...spell,typeLine:creatureSpellTypeLine(spell,{battlefield:state[zoneKey(side,'Battlefield')],staticsMap:map})};
  const apply = (clause, source, owner) => {
    if (clause.who === 'all' ? (clause.offTurn && state?.activePlayer === side) : clause.who === 'you' ? owner !== side : owner === side) return;
    if (clause.ownTurn && state?.activePlayer !== owner) return;
    // EDHREC cluster 540 — "that target enchanted creature" (Strong Back): only a cast whose announced target is the creature this Aura is on.
    if (clause.targetsHost && !(source.attachedTo && castTargetIdsOf(spell, selection || {}).has(source.attachedTo))) return;
    if (!spellCostClauseMatches(clause, spell, state, side, map, selection)) return;
    if (clause.kinds === undefined) { delta += clause.sign * (clause.amount === 'speed' ? speedOf(state, owner) : clause.amount); return; }
    const view = { state, seat: owner, source, spell, statics: map, lineOf: c => effectiveTypeLine(c, map) };
    if (spellPriceReaches(clause, view, effectiveTypeLine(spell, map))) delta += spellPriceDelta(clause, view);
  };
  // EDHREC cluster 328 — a tax until its imposer's next turn (Elspeth
  // Conquers Death II): its clause, read as a permanent's would be.
  temporary.forEach(({ seat, clause }) => apply(clause, {}, seat));
  commanders.forEach(source => levelGatedLines(source).map(spellCostClauseOf).filter(clause => clause?.fromCommandZone)
    .forEach(clause => apply(clause, source, side)));

  seatsOf(state).forEach(owner => {
    (state?.[zoneKey(owner, 'Battlefield')] || []).forEach(source => {
      if (source.phasedOut || hasLostAllAbilities(map, source)) return;
      // EDHREC cluster 232 — a "Max speed —" discount only at max speed (Racers' Scoreboard).
      const text = speedGatedText(source.rulesText || '', state, owner);
      const shareCost=IMPRINT_SHARE_COST_RE.exec(text);
      if(shareCost&&owner===side&&Array.isArray(source.imprintedTypes)&&source.imprintedTypes.some(type=>new RegExp(`\\b${type}\\b`,'i').test(String(spell.typeLine||'').split('—')[0])))delta-=Number(shareCost[1]);
      const colorCost=EITHER_COLOR_COST_RE.exec(text);
      if(colorCost&&owner===side&&[colorCost[1],colorCost[2]].some(color=>cardColors(spell).has(color.toLowerCase())))delta-=Number(colorCost[3]);
      const firstFaceDown=FIRST_FACE_DOWN_COST_RE.exec(text);
      if(firstFaceDown&&owner===side&&spell?.castFaceDown&&!(Number(state?.spellsCastThisTurn?.[side]?.faceDown)>0))delta-=Number(firstFaceDown[1]);
      const firstCreature=FIRST_CREATURE_COST_RE.exec(text);
      if(firstCreature&&owner===side&&/\bcreature\b/i.test(spell.typeLine||'')){
        const cast=state?.spellsCastThisTurn?.[side];
        if(!cast||(Number(cast.all)||0)-(Number(cast.noncreature)||0)===0)delta-=Number(firstCreature[1]);
      }
      const powerCost=POWER_COST_RE.exec(text);
      if(powerCost && owner===side && /\bcreature\b/i.test(spell.typeLine||'') &&
        effectiveStats(state,{...spell,owner:side}).power >= Number(powerCost[1]))delta-=Number(powerCost[2]);
      // EDHREC cluster 157 — every other clause, line by line.
      for (const line of speedGatedLines(levelGatedLines(source), state, owner)) {
        const clause = spellCostClauseOf(line);
        if (clause) apply(clause, source, owner);
      }
    });
  });

  return delta;
};

/**
 * Apply a generic-mana adjustment to a parsed cost. Generic floors at zero;
 * coloured pips and X are untouched.
 */
export const adjustCost = (cost, delta) => {
  if (!cost || !delta) return cost;
  const generic = (cost.generic || 0) + delta;
  // EDHREC cluster 381 — a reduction past the printed generic still reduces
  // the X the caster chooses, which is part of the total cost (CR 601.2f):
  // Banquet Guests' affinity for Foods. The solver spends it against X.
  return { ...cost, generic: Math.max(0, generic), ...(generic < 0 && choosesGeneric(cost) ? { xReduction: (cost.xReduction || 0) - generic } : {}) };
};

// 0.4.4 A3 — a reduction printed on the SPELL ITSELF, scaling with a board
// count. `costAdjustmentFor` above scans permanents on both battlefields, and
// a spell being cast is in hand, so it was never looked at.
//
// Reported live: the validator blocked the AI casting Emry, Lurker of the Loch
// four times for "Not enough mana for {2}{U}" while it controlled Vault of
// Whispers — an ARTIFACT land — and an Island. Emry has affinity for
// artifacts, so it cost {1}{U}, and the AI had exactly two mana.
//
// Two spellings, because Scryfall gives the keyword AND its reminder text:
//   "Affinity for artifacts"
//   "This spell costs {1} less to cast for each artifact you control."
//
// The ability stands on a line of its own. "Creature spells you cast have affinity for artifacts" gives it to
// other spells (engine/spellPrices.js), and the card that says so is not cheaper itself (CR 702.41a).
const AFFINITY_RE = /^affinity for ([a-z]+)\.?(?=[ \t]*(?:\(|$))/im;
// 0.7.13 — the SCOPE is captured, not discarded. The old pattern made
// " you control" optional and then never looked at it, so Blasphemous Act's
// "for each creature ON THE BATTLEFIELD" silently read as "you control".
// Reported from a live game where the AI had six creatures and the player none:
// the spell stayed at its printed {8}{R} for the player and would have cost
// {2}{R}. Widened on the LITERAL words only — a card that says "you control"
// must keep counting one field, because over-discounting lets a spell be cast
// that cannot legally be paid for, which is the direction AFFINITY_COUNTERS is
// closed against.
// The clause ends there: "for each creature card in your graveyard", "… in
// your party" and "… that attacked this turn" count something else.
const SELF_REDUCTION_RE =
  /\bthis spell costs \{(\d+)\} less to cast for each ([a-z]+)\b( you control| on the battlefield)?(?=\s*(?:[.(]|$))/im;

// What each affinity noun counts. A closed list on purpose: an unrecognised
// noun must count NOTHING rather than guess, because a discount the engine
// invents lets a spell be cast that could not legally be paid for — the
// mirror image of the bug this fixes, and harder to notice.
const AFFINITY_COUNTERS = {
  artifacts: (c) => /\bartifact\b/.test(typeOf(c)),
  creatures: (c) => /\bcreature\b/.test(typeOf(c)),
  enchantments: (c) => /\benchantment\b/.test(typeOf(c)),
  lands: (c) => /\bland\b/.test(typeOf(c)),
  planeswalkers: (c) => /\bplaneswalker\b/.test(typeOf(c)),
  plains: (c) => /\bplains\b/.test(typeOf(c)),
  islands: (c) => /\bisland\b/.test(typeOf(c)),
  swamps: (c) => /\bswamp\b/.test(typeOf(c)),
  mountains: (c) => /\bmountain\b/.test(typeOf(c)),
  forests: (c) => /\bforest\b/.test(typeOf(c)),
  // EDHREC cluster 335 — "Affinity for Slivers" (Thrumming Hivepool), a
  // changeling counted too.
  slivers: (c) => /\bsliver\b/.test(typeOf(c)) || (c?.keywords || []).some(k => /^changeling$/i.test(k)),
  // EDHREC cluster 381 — Banquet Guests' Foods and Junk Winder's tokens.
  foods: (c) => /\bfood\b/.test(typeOf(c)),
  tokens: (c) => !!c?.isToken || /^token\b/.test(typeOf(c))
};

const typeOf = (c) => String(c?.typeLine || '').toLowerCase();

/**
 * How much cheaper this spell is because of its OWN text. Never positive.
 *
 * Counts permanents `side` controls for affinity and for "you control", which
 * is what both have always meant — and BOTH battlefields for the one printed
 * scope that says so, "for each <noun> on the battlefield". 0.7.13; see the
 * regex above for why the widening is anchored on the literal words.
 */
// 0.8.0 S8 — "This spell costs {X} less to cast, where X is <metric>."
// (The Great Henge, Ghalta, Excalibur). The metric is matched WHOLE from a
// closed table, for AFFINITY_COUNTERS' reason: a discount the engine invents
// lets a spell be cast that could not legally be paid for. Powers are read
// through `effectiveStats`, so an anthem counts for what it grants.
const SELF_X_REDUCTION_RE = /\bthis spell costs \{x\} less to cast, where x is ([^.(]+?)\.?(?:\s*\(|\s*$)/im;
const isHistoric = (c) => /\b(?:artifact|legendary|saga)\b/i.test(String(c?.typeLine || ''));
const X_METRICS = {
  // EDHREC cluster 157 — Cavern-Hoard Dragon, Metalwork Colossus.
  'the greatest number of artifacts an opponent controls': (field, state, side) =>
    opponentsOf(state, asSeat(side, 'ai')).reduce((best, seat) => Math.max(best, (state[zoneKey(seat, 'Battlefield')] || [])
      .filter(c => !c.phasedOut && /\bartifact\b/i.test(effectiveTypeLine(c, computeStatics(state)))).length), 0),
  'the total mana value of noncreature artifacts you control': (field, state) =>
    field.filter(c => { const tl = effectiveTypeLine(c, computeStatics(state)).toLowerCase(); return /\bartifact\b/.test(tl) && !/\bcreature\b/.test(tl); })
      .reduce((n, c) => n + (Number(spellManaValue({ ...c, xValue: 0 })) || 0), 0),
  'the greatest power among creatures you control': (field, state) =>
    field.filter(isCreature).reduce((best, c) => Math.max(best, effectiveStats(state, c).power || 0), 0),
  'the total power of creatures you control': (field, state) =>
    field.filter(isCreature).reduce((n, c) => n + Math.max(0, effectiveStats(state, c).power || 0), 0),
  'the total mana value of historic permanents you control': (field) =>
    field.filter(isHistoric).reduce((n, c) => n + (toNumber(c.cmc ?? c.manaValue) || 0), 0),
  // EDHREC cluster 303 — Earthquake Dragon.
  'the total mana value of dragons you control': (field, state) => {
    const map = computeStatics(state);
    return field.filter(c => !c.phasedOut && creatureTypeNames(c, map).includes('Dragon')).reduce((n, c) => n + (toNumber(c.cmc ?? c.manaValue) || 0), 0);
  }
};
const xReductionMetricOf = (text) => {
  const m = String(text || '').match(SELF_X_REDUCTION_RE);
  return m ? (X_METRICS[m[1].trim().toLowerCase()] || null) : null;
};

// A supported self-discount is a casting property, not a resolving spell
// effect. Require the entire clause so unknown counting qualifiers cannot
// be discarded by the compiler after a partial match.
export const selfCostClauseServed = text => {
  const line=String(text||'').replace(/\([^)]*\)/g,'').trim();
  const match=/^affinity for ([a-z]+)\.?$/i.exec(line)||/^this spell costs \{\d+\} less to cast for each ([a-z]+)(?: you control| on the battlefield)\.?$/i.exec(line);
  if(match){const noun=match[1].toLowerCase();if(AFFINITY_COUNTERS[noun]||AFFINITY_COUNTERS[noun+'s'])return true;}
  // EDHREC cluster 550 — and a discount for what the spell targets (engine/targetDiscount.js).
  return !!xReductionMetricOf(line) || !!selfCostMetricOf(line) || !!targetDiscountOf(line);
};

// EDHREC cluster 157 — the self-reductions counted per attacking creature
// (Embercleave "you control", Ancient Stone Idol any), per card type in the
// graveyard (Emrakul, the Promised End), per life the opponents lost this
// turn (Bloodsoaked Insight), and the flat one if an opponent controls no
// basic lands (Hagra Mauling). Matched whole; the count or the condition is
// read on the board as the spell is paid for.
const NUMBER_WORDS_SMALL = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };
const SELF_METRIC_RES = [
  // EDHREC cluster 456 — "for each creature that died this turn" (Blood for
  // the Blood God!): the turn's deaths, any player's. Read before the noun
  // forms, which took "creature" alone and counted the caster's creatures.
  [/^this spell costs \{(\d+)\} less to cast for each creature that died this turn\.?$/i, (m, state) => Number(state?.creaturesDiedThisTurn) || 0],
  [/^this spell costs \{(\d+)\} less to cast for each attacking creature( you control)?\.?$/i, (m, state, side) => {
    const map = computeStatics(state);
    return seatsOf(state).filter(seat => !m[2] || seat === asSeat(side, 'ai')).flatMap(seat => state[zoneKey(seat, 'Battlefield')] || [])
      .filter(c => !c.phasedOut && c.attacking && /\bcreature\b/i.test(effectiveTypeLine(c, map))).length;
  }],
  [/^this spell costs \{(\d+)\} less to cast for each card type among cards in your graveyard\.?$/i, (m, state, side) =>
    distinctCardTypes((state?.[zoneKey(asSeat(side, 'ai'), 'Graveyard')] || []).flatMap(cardTypeLinesOf)).length],
  [/^this spell costs \{(\d+)\} less to cast for each 1 life your opponents have lost this turn\.?$/i, (m, state, side) =>
    opponentsOf(state, asSeat(side, 'ai')).reduce((n, seat) => n + Math.max(0, Number(state?.lifeLostThisTurn?.[seat]) || 0), 0)],
  [/^this spell costs \{(\d+)\} less to cast if an opponent controls no basic lands\.?$/i, (m, state, side) =>
    opponentsOf(state, asSeat(side, 'ai')).some(seat => !(state[zoneKey(seat, 'Battlefield')] || []).some(c => /\bbasic\b/i.test(c.typeLine || '') && /\bland\b/i.test(c.typeLine || ''))) ? 1 : 0],
  // EDHREC cluster 303 — Mortality Spear, Winged Words, Wizard's Retort, Grim
  // Reaper's Sprint (morbid), Hour of Revelation, Ghostfire Slice, Drag to
  // the Roots (delirium), Scion of Draco (domain), The Magic Mirror and
  // Shadow of Mortality.
  [/^this spell costs \{(\d+)\} less to cast if you gained life this turn\.?$/i, (m, state, side) => (Number(state?.lifeGainedThisTurn?.[asSeat(side, 'ai')]) || 0) > 0 ? 1 : 0],
  // EDHREC cluster 558 — corrupted (Distorted Curiosity): an opponent's poison.
  [/^this spell costs \{(\d+)\} less to cast if an opponent has (one|two|three|four|five|six|seven|eight|nine|\d+) or more poison counters\.?$/i, (m, state, side) =>
    opponentsOf(state, asSeat(side, 'ai')).some(seat => (Number(playerCountersOf(state, seat).poison) || 0) >= (NUMBER_WORDS_SMALL[m[2].toLowerCase()] ?? Number(m[2]))) ? 1 : 0],
  [/^this spell costs \{(\d+)\} less to cast if you control a creature with (flying|deathtouch|lifelink|trample|haste|vigilance|menace|reach)\.?$/i, (m, state, side) => {
    const map = computeStatics(state);
    return (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).some(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, map)) && hasKeywordWithStatics(c, m[2].toLowerCase(), map)) ? 1 : 0;
  }],
  [/^[Tt]his spell costs \{(\d+)\} less to cast if you control an? ([A-Z][a-z]+)\.?$/, (m, state, side) => {
    const map = computeStatics(state);
    return (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).some(c => !c.phasedOut && (creatureTypeNames(c, map).includes(m[2]) ||
      // Not every type named so is a creature type: "if you control a Vehicle".
      (!creatureTypeCatalog.types.includes(m[2]) && new RegExp(`\\b${m[2]}\\b`).test(effectiveTypeLine(c, map))))) ? 1 : 0;
  }],
  [/^this spell costs \{(\d+)\} less to cast if a creature died this turn\.?$/i, (m, state) => (Number(state?.creaturesDiedThisTurn) || (state?.creatureDiedThisTurn ? 1 : 0)) > 0 ? 1 : 0],
  [/^this spell costs \{(\d+)\} less to cast if there are (ten|five|seven|\d+) or more nonland permanents on the battlefield\.?$/i, (m, state) => {
    const map = computeStatics(state), need = toNumber(m[2]) || { five: 5, seven: 7, ten: 10 }[m[2].toLowerCase()];
    return allOf(state, 'Battlefield').filter(c => !c.phasedOut && !/\bland\b/i.test(effectiveTypeLine(c, map))).length >= need ? 1 : 0;
  }],
  [/^this spell costs \{(\d+)\} less to cast if an opponent controls a multicolored permanent\.?$/i, (m, state, side) =>
    opponentsOf(state, asSeat(side, 'ai')).some(seat => (state[zoneKey(seat, 'Battlefield')] || []).some(c => !c.phasedOut && cardColors(c).size > 1)) ? 1 : 0],
  [/^this spell costs \{(\d+)\} less to cast as long as there are four or more card types among cards in your graveyard\.?$/i, (m, state, side) =>
    distinctCardTypes((state?.[zoneKey(asSeat(side, 'ai'), 'Graveyard')] || []).flatMap(cardTypeLinesOf)).length >= 4 ? 1 : 0],
  [/^this spell costs \{(\d+)\} less to cast for each basic land type among lands you control\.?$/i, (m, state, side) => {
    const map = computeStatics(state), lands = (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).filter(c => !c.phasedOut && /\bland\b/i.test(effectiveTypeLine(c, map)));
    return ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].filter(type => lands.some(c => new RegExp(`\\b${type}\\b`).test(effectiveTypeLine(c, map)))).length;
  }],
  [/^this spell costs \{(\d+)\} less to cast for each instant and sorcery card in your graveyard\.?$/i, (m, state, side) =>
    (state?.[zoneKey(asSeat(side, 'ai'), 'Graveyard')] || []).filter(c => /\b(?:instant|sorcery)\b/i.test(cardTypeLinesOf(c).join(' '))).length],
  [/^if your life total is less than your starting life total, this spell costs \{X\} less to cast, where X is the difference\.?$/i, (m, state, side) => {
    const seat = asSeat(side, 'ai'), start = Number(state?.startingLife?.[seat]);
    return Math.max(0, (Number.isFinite(start) ? start : 40) - (Number(state?.[zoneKey(seat, 'Life')]) || 0));
  }]
];
export const selfCostMetricOf = (line) => {
  // EDHREC cluster 303 — an ability word ("Morbid —", "Delirium —", "Domain —") is a label.
  const t = String(line || '').replace(/\([^)]*\)/g, '').trim().replace(/^[A-Z][\w' -]* [—–] /, '');
  for (const [re, count] of SELF_METRIC_RES) { const m = t.match(re); if (m) return { per: Number(m[1]) || 1, count: (state, side) => count(m, state, side) }; }
  // "Affinity for Frogs", "… for each creature in your party" (engine/perEachDiscounts.js).
  const each = perEachDiscountOf(t);
  return each && { per: each.per, count: (state, side) => each.count(state, asSeat(side, 'ai')) };
};

export const selfCostReductionFor = (spell, state, side, selection = null) => {
  const text = String(spell?.rulesText || '');
  // EDHREC cluster 550 — "This spell costs {N} less to cast if it targets
  // <kind>": off the announced targets (CR 601.2f); before they are chosen
  // (no selection), when anything at the table is of that kind.
  if (state && text.split('\n').some(targetDiscountOf)) {
    return -targetDiscountFor(spell, state, side, selection ? castTargetIdsOf(spell, selection) : null, computeStatics(state)) + 0;
  }
  if (/^undaunted\b/im.test(text)) return -opponentsOf(state, asSeat(side, 'ai')).length + 0;
  const xMetric = xReductionMetricOf(text);
  if (xMetric) return -xMetric(state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || [], state, side) + 0;
  // EDHREC cluster 157 — the per-count and conditional self-reductions.
  for (const line of text.split('\n')) {
    const metric = selfCostMetricOf(line);
    if (metric && state) return -metric.per * metric.count(state, side) + 0;
  }
  // EDHREC — Bolt Bend's "This spell costs {3} less to cast if you control a
  // creature with power 4 or greater": a conditional self-reduction, read
  // against LIVE power (counters and anthems count), closed to that shape.
  const conditional = text.match(/\bthis spell costs \{(\d+)\} less to cast if you control a creature with power (\d+) or greater\b/i);
  if (conditional) {
    const field = state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || [];
    const statics = state ? computeStatics(state) : null;
    const has = field.some(c => !c.phasedOut && isCreature(c) && getStats(c, statics ? staticsFor(statics, c) : undefined).power >= Number(conditional[2]));
    return has ? -Number(conditional[1]) + 0 : 0;
  }
  const affinity = text.match(AFFINITY_RE);
  const explicit = text.match(SELF_REDUCTION_RE);
  if (!affinity && !explicit) return 0;

  const noun = (affinity ? affinity[1] : explicit[2]).toLowerCase();
  const per = affinity ? 1 : toNumber(explicit[1]);
  const counter = AFFINITY_COUNTERS[noun] || AFFINITY_COUNTERS[`${noun}s`];
  if (!counter || !per) return 0;

  // Affinity is hard-wired to the controller's own field: the keyword has no
  // other scope, and only the explicit form can print one.
  const scope = affinity ? 'you control' : (explicit[3] || ' you control').trim();
  const field = scope === 'on the battlefield'
    ? allOf(state, 'Battlefield')
    : (state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []);
  // `+ 0` normalises -0, which JS produces for -per * 0 and which would read
  // as a "-0" discount anywhere this is displayed or logged.
  const statics=computeStatics(state);
  return -per * field.filter(c=>!c.phasedOut&&counter({...c,typeLine:effectiveTypeLine(c,statics)})).length + 0;
};

/** parsed cost + every applicable cost modifier on the board; `selection` is the cast's targets, when known. */
export const effectiveCost = (spell, cost, state, side, selection = null) => {
  const flash=requiredFlashCost(spell,state,side);
  const adjusted=adjustCost(flash?addCosts(cost,parseManaCost(flash)):cost,
    costAdjustmentFor(spell, state, side, selection) + selfCostReductionFor(spell, state, side, selection));
  // EDHREC cluster 562 — Offering (CR 702.48a): subtract the sacrificed permanent's mana cost.
  const offered=offeringReducedCost(adjusted, spell, state, selection);
  // EDHREC cluster 410 — K'rrik's and a Defiler's pips, paid with life or mana.
  const paid=state&&side?lifeForManaCost(offered,state,side,computeStatics(state),spell):offered;
  return state?.nextSpellImprovise?.[side]?{...paid,improvise:true}:paid;
};

// 0.4.2 Y4 — attack taxes (Propaganda, Ghostly Prison).
//
// This is NOT a resolution prompt and does not belong to the effect compiler:
// it is a continuous ability that changes the rules of the declare-attackers
// step, and it is charged per attacking creature, to the ATTACKING player, by
// a permanent the DEFENDER controls. Which is why the roadmap lists it apart
// from the "unless that player pays" interventions despite the similar
// wording — those interrupt a resolution, this one gates a turn-based action.
//
// Propaganda and Ghostly Prison print the clause verbatim, and copies stack:
// two Propagandas is {4} per attacker, so the amounts sum.
// Player-only taxes and taxes protecting planeswalkers stay separate.
const attackTaxes = (state, defendingSide, planeswalker=false) => {
 const field=state?.[zoneKey(asSeat(defendingSide,'ai'),'Battlefield')]||[];
 // EDHREC cluster 273 — a tax until the defender's next turn (Summon:
 // Yojimbo), on the player only: no permanent carries it.
 const temporary=planeswalker?[]:(state?.temporaryAttackTaxes||[]).filter(t=>t.seat===asSeat(defendingSide,'ai'))
  .map((t,i)=>({source:{instanceId:`temporaryTax:${t.seat}:${i}`,name:t.sourceName},amount:t.amount}));
 const candidates=field.filter(c=>!c.phasedOut).flatMap(source=>String(source.rulesText||'').split('\n').map(attackTaxShape).filter(shape=>shape&&(!planeswalker||shape.planeswalkers)).map(shape=>({source,shape})));
 if(!candidates.length)return temporary;
 const statics=computeStatics(state);
 const enchantments=field.filter(c=>!c.phasedOut&&/\benchantment\b/i.test(effectiveTypeLine(c,statics))).length;
 // EDHREC cluster 553 — Dáin, Lord of the Iron Hills: only while the defender has an enduring story.
 return [...temporary,...candidates.filter(({source,shape})=>!statics.get(source.instanceId)?.losesAbilities&&!(shape.whileUntapped&&source.tapped)&&
  !(shape.whileEnduringStory&&!staticConditionHolds({kind:'enduringStory'},state,asSeat(defendingSide,'ai'),source))).map(({source,shape})=>({source,amount:shape.countEnchantments?enchantments:shape.amount}))];
};
export const attackTaxFor = (state, defendingSide, planeswalker=false) => attackTaxes(state,defendingSide,planeswalker).reduce((n,t)=>n+t.amount,0);
export const attackTaxSources = (state, defendingSide, planeswalker=false) => [...new Set(attackTaxes(state,defendingSide,planeswalker).filter(t=>t.amount>0).map(t=>t.source))];

/**
 * Does this module actually EXECUTE a static clause on this card? (0.6.3 H3)
 *
 * The shared answer `hasCostModifier` and `decisionServedTrigger` already
 * provide for their rungs: the engine and scripts/coverage-report.mjs ask ONE
 * function, so a clause the engine quietly stopped granting cannot go on being
 * counted as coverage. H3 is exactly that situation — the compiler files a
 * clause as `static` from its wording, and whether anything is granted is a
 * different question that only this module can answer.
 *
 * It must cover EVERY static this module owns, not just the anthem: the first
 * draft answered only for LORD_RE/GRANT_RE and demoted every Equipment and
 * every cost reducer in the corpus. Measured, not assumed — Lightning Greaves,
 * Champion's Helm, Etherium Sculptor and Foundry Inspector were the proof.
 */
// EDHREC cluster 542 — a line granting loyalty abilities to a class, each of which the compiler reads whole.
const loyaltyGrantServed = (line) => { const lines = classLoyaltyGrantsOf(line); return !!lines && lines.every(text => loyaltyQuoteServed(text)); };
const ATTACK_ALONE_CLAUSE = /^(?:this creature|~) can only attack alone\.?$/i;
const LURE_STATIC_CLAUSE = /^all creatures able to block (?:this creature|~|enchanted creature|equipped creature|this creature or enchanted creature) do so\.?$/i;
export const ownsStaticGrant = (card) => {
  if (!card) return false;
  // EDHREC cluster 142 — an Aura's or Equipment's quoted trigger the bus
  // delivers for its creature (Combat Research, Sticky Fingers, Kaldra).
  if (String(card.rulesText || '').split('\n').some(line => hostQuotesServed(line.trim()))) return true;
  // EDHREC cluster 143 — and its quoted mana ability (Paradise Mantle,
  // Abundant Growth); a class grant of an activated ability that reads whole
  // (Bootleggers' Stash, Zombie Master).
  if (String(card.rulesText || '').split('\n').some(line => attachedManaGrantOf(line.replace(/\([^)]*\)/g, '').trim()))) return true;
  if (String(card.rulesText || '').split('\n').some(line => { const g = classActivatedGrantOf(line); return !!g && activatedQuoteServed(g.quote); })) return true;
  // EDHREC cluster 542 — a class grant of loyalty abilities that all read whole (Ichormoon Gauntlet).
  if (String(card.rulesText || '').split('\n').some(loyaltyGrantServed)) return true;
  if(String(card.rulesText||'').split('\n').some(lifeWardGrantOf))return true;
  if(printedLines(card).some(lifeForManaLine))return true;
  if(printedLines(card).some(line=>borrowedActivationsOf(line,card)||anyColorCreatureActivationLine(line)))return true;
  if(String(card.rulesText||'').split('\n').some(line=>devotionTypeOf(card,line)||ownTurnKeywordsOf(card,line)))return true;
  if(String(card.rulesText||'').split('\n').some(winLossRestrictionOf))return true;
  if(printedLines(card).some(line=>ALL_COLORS_STATIC_RE.test(line.trim())))return true;
  // EDHREC cluster 184 — Glacial Chasm, Grafdigger's Cage.
  if(printedLines(card).some(line=>OWN_CANT_ATTACK_RE.test(line.trim())||CAGE_ENTRY_RE.test(line.trim())||cantCastFromZonesOf(line)||freeCastStaticOf(line)||freeFirstEquipOf(line)))return true;
  if(printedLines(card).some(line=>powerBlockRestrictionOf(line,card)||sharedCreatureTypeAnthemOf(line)||typedCountAnthemOf(line)||typedWardTriggerOf(line)))return true;
  if(hasHauntedOneGrant(card.rulesText))return true;
  // EDHREC cluster 380 — "This creature enters prepared." (engine/prepare.js).
  if(isPrepareCard(card)&&printedLines(card).some(line=>entersPreparedLine(line,card)))return true;
  // EDHREC cluster 365 — a Background's grant, when every quote is read.
  if(printedLines(card).some(line=>{const quotes=commanderGrantQuotes(line);
    return quotes.length>0&&quotes.every(q=>isTriggerQuote(q)?commanderTriggerQuoteServed(q):staticClauseServed({...card,rulesText:q},q));}))return true;
  // EDHREC cluster 241 — a control Aura's "You control enchanted …" (the SBA sweep, engine/controlAuras.js).
  if(printedLines(card).some(isControlAuraLine))return true;
  if (staticClauses(card).some(namedActivationProhibitionServed)) return true;
  // EDHREC cluster 132 — the type locks, read by the stamp in computeStatics;
  // the cast limits, read by castForbiddenBySource and the block stamp.
  if (printedLines(card).some(s => !!activationProhibitionOf(s) || castLimitClause(s) || combatLimitClause(s, card))) return true;
  if (printedLines(card).some(line => CANT_REATTACK_RE.test(line.trim()))) return true;
  // Deck D — "Your opponents can't gain life." (Archfiend of Despair) and
  // its siblings, read by every life-gain writer through lifeGain.js.
  if (staticClauses(card).some(s => !!lifeGainProhibitionOf(s))) return true;
  // EDHREC — "[Creature] spells you control can't be countered", read by the
  // counter applier through engine/uncounterable.js.
  if (staticClauses(card).some(s => !!uncounterableSpellsOf(s))) return true;
  // Deck D — Urborg's board-wide land type grant, stamped on every land above.
  if (staticClauses(card).some(s => !!landTypeGrantOf(s))) return true;
  // EDHREC — the own-lands every-type grant (Dryad of the Ilysian Grove).
  if (staticClauses(card).some(s => !!ownLandsEveryTypeOf(s))) return true;
  // EDHREC cluster 406 — Planar Nexus's types and Mycosynth Lattice's artifacts.
  if (staticClauses(card).some(s => everyNonbasicTypeOf(s) || allPermanentsArtifactsOf(s))) return true;
  // EDHREC — the enters-tapped and casting-restriction statics, read by the
  // entry path and the cast-timing check.
  if (printedLines(card).some(s => !!entersTappedTypesOf(s) || !!nonTypeCreaturesEnterTappedOf(s) || !!cantCastDuringMyTurnOf(s) || cantCastDuringCombatOf(s) || cantCastOutsideHandOf(s))) return true;
  // EDHREC cluster 170 — Spelunking's untapped lands (the land entry reads
  // it) and Blood Moon's nonbasic lands (the scan above).
  if (printedLines(card).some(s => landsEnterUntappedServed(s) || !!nonbasicLandsAreOf(s))) return true;
  // EDHREC cluster 316 — the search hosers, read by every search path (engine/searchHosers.js).
  if (printedLines(card).some(searchHoserLine)) return true;
  if(String(card.rulesText||'').split('\n').some(counterTransformOf))return true;
  if(String(card.rulesText||'').split('\n').some(combatAssignmentShape))return true;
  if (String(card.rulesText || '').split('\n').some(activationHasteServed)) return true;
  if (grantsArtifactTypeWithCounters(card) || String(card.rulesText || '').split('\n').some(line => NONARTIFACT_PUMP.test(line.trim()))) return true;
  if (conditionalGrants(card).some(grant => ownsStaticGrant({ ...card, rulesText: grant.text }))) return true;

  // Cost modifiers and attack taxes are statics with their own hooks; neither
  // shows up in computeStatics' per-card deltas.
  if (hasCostModifier(card)) return true;
  if (printedLines(card).some(attackTaxShape) || printedLines(card).some(blockTaxShape)) return true;
  // 0.7.20 ZD — the extra land drop is a static with its own hook too: the
  // land-play gates on both sides read getExtraLandAllowance, never a delta.
  if (extraLandsPerTurnOf(card) > 0) return true;
  // EDHREC cluster 170 — the every-player extra land (getExtraLandAllowance with the state).
  if (staticClauses(card).some(eachPlayerExtraLandServed)) return true;
  // 0.7.21 ZH — a transform Aura's sentence is served by the record above.
  if (attachClauses(card).some(s => attachedTransformOf(s))) return true;
  // 0.7.21 ZL — the board-wide land mana grant, stamped by the scan above.
  if (staticClauses(card).some(landsManaGrantServed)) return true;
  // EDHREC — the quoted mana grants (Cryptolith Rite, Rishkar, Jaheira,
  // Goldspan Dragon; The World Tree through the conditionalGrants recursion).
  if (staticClauses(card).some(s => !!manaGrantOf(s))) return true;
  if (attachedDamageAbilities(card).length) return true;
  // 0.7.22 ZM — the graveyard land play, read by the land-play gates.
  if (staticClauses(card).some(graveyardLandPlayServed)) return true;
  // EDHREC cluster 261 — the graveyard cast permissions (engine/graveyardPermissions.js).
  if (staticClauses(card).some(s => !!graveyardPermissionOf(s))) return true;
  // 0.8.0 S6 — the top-of-library land play and the reveal/look statics
  // beside it (Oracle of Mul Daya, Courser of Kruphix), read by the ghost
  // hand and the land-play gates. A sentence that also lets spells be cast is
  // libraryCastingOf's alone.
  if (staticClauses(card).some(s => libraryCastingOf(s) || (topLandPlayServed(s) && !/\bcast\b/i.test(s)) || topRevealedServed(s))) return true;
  // 0.8.0 S7 — the untap-step statics, read by gameEngine's untap step.
  if (staticClauses(card).some(s => staysTappedServed(s) || storyStaysTappedServed(s, card) || untapsOnOthersServed(s) || untapsAllOnOthersServed(s) || untapLockServed(s))) return true;
  // 0.8.0 S11 — "attacks each combat if able", read by the attack declaration.
  if (staticClauses(card).some(mustAttackServed)) return true;
  // EDHREC clusters 149/153 — "can only attack alone" (engine/attackers.js)
  // and the Lure requirement (engine/blockRequirements.js).
  if (staticClauses(card).some(s => ATTACK_ALONE_CLAUSE.test(s) || LURE_STATIC_CLAUSE.test(s))) return true;
  // 0.8.2 S13 — the mana-bonus Aura sentence, stamped on the host above.
  if (manaBonusServed(card?.rulesText)) return true;
  // 0.8.5 S19 — a mana multiplier or a land echo, asked of the scan on a
  // probe board (the card beside a Forest) rather than of the phrase.
  if (manaScaleServed(card)) return true;
  // 0.8.3 S15 — a clone's entry sentence, served by the entry funnel.
  if (cloneShapeOf(card)) return true;
  // 0.8.0 S5 — a count-scaled attach clause ("for each land you control"),
  // asked by probe on a board where the count is non-zero — see
  // attachClauseServed for why an empty board cannot answer this.
  if (attachClauses(card).some(s => attachForEachOf(s) && attachClauseServed(s))) return true;
  // EDHREC cluster 305 — the +X pumps and the "During your turn" grants, asked the same way.
  if (attachClauses(card).some(s => (attachXPumpOf(s) || /^during your turn, (?:equipped|enchanted) creature /i.test(s)) && attachClauseServed(s))) return true;
  // EDHREC cluster 354 — a controller's condition ahead of the grant (Caduceus's 30 life), asked the same way.
  if (attachClauses(card).some(s => attachControllerConditionOf(s) && attachClauseServed(s))) return true;
  // EDHREC cluster 513 — a blocking-or-blocked-by condition (Sting's Goblin or Orc), asked the same way.
  if (attachClauses(card).some(s => combatTypeGrantOf(s) && attachClauseServed(s))) return true;
  // EDHREC cluster 247 — MIRRORS the scan's own-counter attach pump (Opaline Bracers).
  if (attachClauses(card).some(s => attachOwnCounterPumpOf(s))) return true;
  // EDHREC cluster 562 — Fortified land keyword grant (Darksteel Garrison).
  if (attachClauses(card).some(s => { const m = s.match(/^fortified land (?:has|have|gains?)\s+(.+?)\.?$/i); return m && expressibleKeywords(m[1], parseKeywords(m[1])).length > 0; })) return true;

  // Anthem / lord / keyword grants read a SENTENCE, and match any creature,
  // so ask the patterns directly rather than probing with one bystander whose
  // subtype a lord might not match.
  const grants = staticClauses(card).some(sentence => {
    // 0.7.19 — the count-sized self boost is asked by PATTERN for the reason
    // the comment above gives about lords: its magnitude is a board count, and
    // a probe board with empty graveyards answers ZERO, which `grantsAnything`
    // cannot tell apart from "granted nothing". The question here is whether
    // the SENTENCE is expressible, not whether it happens to be nonzero on
    // some board — the same distinction `probeHost` exists to preserve.
    if (selfCountBoostServed(sentence, card)) return true;
    // EDHREC cluster 61 — the per-attack anthem the scan above reads.
    if (PER_ATTACK_ANTHEM_RE.test(sentence)) return true;
    // EDHREC cluster 540 — and Kellan's count of what is attached to it.
    if (sourceAttachedAnthemOf(sentence, card)) return true;
    // EDHREC cluster 138 — MIRRORS the scan: the per-creature count first, no
    // other "for each" reaches the lord mirror, the "each …" lord said per
    // creature, and the +X/+X lord. Edit both.
    if (perSubjectCountOf(sentence)) return true;
    if (massBaseOf(sentence)) return true;
    if (legendRuleExemptionOf(sentence)) return true;
    if (FOR_EACH_ANY.test(sentence) && !FOR_EACH_OWN_COUNTER.test(sentence) && !PER_ATTACK_ANTHEM_RE.test(sentence)) return false;
    if (lordXOf(sentence)) return true;
    // EDHREC cluster 180 — MIRRORS the scan's two-subject lord (Death Baron).
    { const two = sentence.match(TWO_SUBJECT_LORD_RE); if (two && !conditionalTail(two[5])) return true; }
    // EDHREC cluster 360 — MIRRORS the scan's toughness damage and defender attack. Edit both.
    if (toughnessDamageOf(sentence) || defenderAttackOf(sentence)) return true;
    // EDHREC cluster 356 — MIRRORS the scan's wide lords. Edit both.
    if (!conditionalTail(sentence) && wideLordOf(sentence)) return true;
    const lordText = sentence.replace(/^each (other )?(.+?) you control gets /i, '$1$2 you control get ');
    const m = lordText.match(LORD_RE) || lordText.match(ALL_CHOSEN_LORD_RE) || lordText.match(OPP_LORD_RE);
    if (m) {
      const headNoun = m[3] || '';
      const sub = ((m[2] || '') + (/^creatures?$/i.test(headNoun) ? '' : ` ${headNoun}`)).trim();
      // EDHREC — MIRRORS the scan's LORD block: a conditional tail refuses; a
      // readable subject is served whatever keyword the tail drops, because
      // the P/T half always lands. Edit both, in the same commit.
      if (!conditionalTail(m[7]) && expressibleSubject(subtypeWords(sub))) return true;
    }
    // EDHREC cluster 108 — MIRRORS the scan's countered-permanent grant
    // (Innkeeper's Talent's ward for permanents with counters). Edit both.
    // EDHREC cluster 126 — MIRRORS the scan's Nowhere to Run stamps and the
    // legendary grant. Edit both.
    if (/^creatures your opponents control can be the targets of spells and abilities as though they didn'?t have hexproof$/i.test(sentence) ||
        /^ward abilities of those creatures don'?t trigger$/i.test(sentence)) return true;
    const legendaryGrant = sentence.match(/^each legendary (permanent|creature) you control has (.+)$/i);
    if (legendaryGrant) return !conditionalTail(legendaryGrant[2]) &&
      (expressibleKeywords(legendaryGrant[2], parseKeywords(legendaryGrant[2])).length > 0 || Object.keys(keywordParamsFrom(legendaryGrant[2])).length > 0);
    // EDHREC cluster 391 — MIRRORS the scan's grant to creatures attacking an opponent. Edit both.
    const foeAttackerGrant = sentence.match(FOE_ATTACKER_GRANT_RE);
    if (foeAttackerGrant) return expressibleKeywords(foeAttackerGrant[1], parseKeywords(foeAttackerGrant[1])).length > 0;
    // EDHREC cluster 123 — MIRRORS the scan's toxic-gated grant. Edit both.
    const toxicGrant = sentence.match(/^creatures you control with toxic have (.+)$/i);
    if (toxicGrant) return !conditionalTail(toxicGrant[1]) && expressibleKeywords(toxicGrant[1], parseKeywords(toxicGrant[1])).length > 0;
    // EDHREC cluster 169 — MIRRORS the scan's target-gated grants and keyword
    // loss; the player's hexproof is engine/playerProtection.js's.
    if (opponentsLoseKeywordOf(sentence) || PLAYER_HEXPROOF_STATIC_RE.test(sentence.trim())) return true;
    // EDHREC cluster 389 — a player's shroud and locked life total
    // (engine/playerProtection.js), and Solemnity's counters (engine/counterLocks.js).
    if (PLAYER_SHROUD_STATIC_RE.test(sentence.trim()) || LIFE_LOCK_STATIC_RE.test(sentence.trim()) || counterLockLine(sentence)) return true;
    // EDHREC cluster 398 — a player's protection from each opponent (engine/playerProtection.js).
    if (OPPONENTS_PROTECTION_STATIC_RE.test(sentence.trim())) return true;
    const qualified = qualifiedGrantOf(sentence);
    if (qualified) return !!qualifiedGrantGives(qualified);
    // EDHREC cluster 271 — MIRRORS the scan's Serra's Emissary grant. Edit both.
    if (YOU_AND_CREATURES_PROTECTION.test(sentence)) return true;
    const countered = sentence.match(/^(creatures?|permanents?) you control with (?:a |one or more )?counters? on (?:them|it) (?:have|has) (.+)$/i);
    if (countered) {
      if (conditionalTail(countered[2])) return false;
      return expressibleKeywords(countered[2], parseKeywords(countered[2])).length > 0 || Object.keys(keywordParamsFrom(countered[2])).length > 0;
    }
    const g = sentence.replace(/^each (other )?/i, '$1').match(GRANT_RE);
    if (!g) return false;
    // 0.7.19 — MIRRORS the scan's keyword-or-params test exactly. This block
    // re-derives what the GRANT_RE path does, and the two drifting is how the
    // report ends up refusing a grant the engine makes (or claiming one it
    // does not). Whoever edits either: edit both, in the same commit.
    if (conditionalTail(g[4])) return false;
    const kws = expressibleKeywords(g[4], parseKeywords(g[4]));
    if (kws.length === 0 && Object.keys(keywordParamsFrom(g[4])).length === 0) return false;
    const headNoun = (g[3] || '').toLowerCase();
    const broad = /^(creatures?|permanents?)$/.test(headNoun);
    const sub = ((g[2] || '') + (broad ? '' : ` ${headNoun}`)).trim();
    return expressibleSubject(subtypeWords(sub));
  });
  if (grants) return true;

  // 0.7.19 — the statics this module stamps on the card ITSELF: a
  // characteristic-defining base P/T (CR 604.3). It was invisible here, so
  // Psychosis Crawler, Bronze Guardian, Cultivator Colossus, Master of
  // Etherium, Lord of Extinction and Mendicant Core — whose CDAs have executed
  // correctly for releases — were filed "DEAD: statics (not owned)" by the
  // coverage report. That was a report-truth failure, not an engine gap.
  //
  // Asked by PROBE rather than by `parseCdaStats(card).readable`, deliberately.
  // "The vocabulary can read this phrase" and "computeStatics stamps a base
  // from it on a real board" are two different questions, and a scope that
  // parses but cannot be evaluated (a count of somebody the sentence alone
  // does not identify) would make the first answer yes and the second no. The
  // probe asks the rung, which is architecture rule 9 and cannot drift.
  if (selfStaticServed(card)) return true;

  // An attach grant only lands once the card is ATTACHED, so give it a host.
  const host = probeHost();
  const attached = { ...card, instanceId: '__probe_source__', attachedTo: host.instanceId };
  if (grantsAnything(computeStatics({ playerBattlefield: [attached, host], aiBattlefield: [] }).get(host.instanceId))) return true;
  // A grant sized by, or waiting for, what lies elsewhere (Lashwrithe's Swamps,
  // Empyrial Plate's hand, Bonehoard's graveyards, Kamahl's Desire's threshold)
  // gives nothing on a board without it, so it is asked again where it is there.
  return /\b(?:equipped|enchanted) creature\b/i.test(card?.rulesText || '') &&
    grantsAnything(computeStatics({ playerBattlefield: [attached, host, ...PROBE_LANDS], aiBattlefield: [], playerHand: PROBE_LANDS, playerGraveyard: PROBE_GRAVEYARD }).get(host.instanceId));
};
const PROBE_LANDS = ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].map(name => ({ instanceId: `__probe_${name}__`, name, typeLine: `Basic Land — ${name}`, rulesText: '', counters: 0 }));
const PROBE_GRAVEYARD = ['Creature — Bear', 'Artifact', 'Enchantment', 'Instant', 'Sorcery', 'Land', 'Creature — Elf'].map((typeLine, i) => ({ instanceId: `__probe_gone_${i}__`, name: `Probe ${i}`, typeLine, rulesText: '' }));

/**
 * 0.7.19 — does computeStatics stamp a characteristic-defining base on THIS
 * card's own record when it is alone on a battlefield? A CDA lands there
 * rather than on a bystander, so neither the lord/grant pattern block above
 * nor the attach probe below can see it.
 *
 * `basePower` is read directly rather than through `grantsAnything`, which
 * deliberately excludes it: that predicate answers "did the layer change what
 * some OTHER permanent is", and a CDA changes what this one is.
 */
const selfStaticServed = (card) => {
  const probe = { ...card, instanceId: '__probe_self__', attachedTo: null };
  const rec = computeStatics({
    playerBattlefield: [probe], aiBattlefield: [],
    playerGraveyard: [], aiGraveyard: [], playerHand: [], aiHand: [],
    playerLife: 40, aiLife: 40
  }).get('__probe_self__');
  return typeof rec?.basePower === 'number' || typeof rec?.baseToughness === 'number' || grantsAnything(rec);
};

/**
 * 0.7.0 P1 — the per-CLAUSE twin of `ownsStaticGrant`, and THE shared answer
 * for "does the statics rung serve this one sentence?".
 *
 * `ownsStaticGrant` asks about a CARD, which is the right question for a
 * bucket and the wrong one for a row. A card with two static sentences, one
 * expressible and one not, answers `true` — and the coverage report then
 * marked BOTH rows served. Same shape as every other over-count in §1a: a
 * verdict at the wrong granularity.
 *
 * Implemented by asking the very same function about a card wearing only that
 * sentence, so the two can never drift — the no-drift contract
 * `hasCostModifier` and `decisionServedTrigger` already have.
 *
 * Note this answers about the STATICS rung only. Whether the clause is *also*
 * a partial claim (a sibling restriction the vocabulary drops) is
 * `unclaimedStaticRestriction`'s separate question, and the caller must still
 * ask it — granting half a sentence is the over-claim nobody notices.
 */
/**
 * 0.7.0 P6 — ONE probe host, shared by every "does this rung own the clause?"
 * predicate in this file.
 *
 * It deliberately SATISFIES every condition in HOST_CONDITIONS — legendary,
 * every colour, attacking alone — because these predicates ask whether a
 * SENTENCE is expressible, not whether it happens to apply on some board. A
 * probe host that satisfied none of them answered "not owned" for every
 * conditional clause P6 exists to serve, which is the same class of mistake as
 * the 0.6.3 H7a probe handing every atom a target the game never supplies:
 * a measurement taken against a board that cannot occur.
 */
const probeHost = () => ({
  instanceId: '__probe_host__', name: 'Probe', typeLine: 'Legendary Creature — Probe',
  rulesText: '', manaCost: '{W}{U}{B}{R}{G}', power: 1, toughness: 1,
  counters: 0, attacking: true
});

// Effective type consumers and the local tribal-count projection read typeGrants.
const grantsAnything = (rec) => !!rec && (
  rec.powerDelta !== 0 || rec.toughnessDelta !== 0 ||
  // EDHREC cluster 251 — a host lock (engine/hostLocks.js).
  !!rec.cantAttack || !!rec.cantBlock || !!rec.doesntUntap || !!rec.activationProhibitedBy?.length ||
  typeof rec.basePower === 'number' || typeof rec.baseToughness === 'number' || Number.isFinite(rec.minBlockerPower) ||
  // EDHREC cluster 330 — the other block edges.
  Number.isFinite(rec.maxBlockers) || Number.isFinite(rec.maxBlockerPower) || !!rec.blockerPowerAtMostOwn ||
  // EDHREC cluster 336 — Teferi, Temporal Archmage's emblem.
  !!rec.instantLoyalty ||
  // EDHREC cluster 333 — a typed lord's "except by".
  !!rec.blockExceptTypes?.length ||
  rec.grantedKeywords.length > 0 || rec.typeGrants?.some(grant=>grant.addCreatureSubtypes?.length||grant.setCreatureSubtypes?.length) ||
  Object.keys(rec.keywordParams || {}).length > 0 || !!rec.blockExcept ||
  // EDHREC cluster 354 — a granted mobilize, a set colour, a host prevention.
  !!rec.mobilizeValues?.length || !!rec.colorOverride || !!rec.preventAllDamage || !!rec.afflictValues?.length ||
  // EDHREC cluster 558 — a granted toxic.
  !!rec.toxicValues?.length || !!rec.renownValues?.length ||
  // EDHREC cluster 560 — granted rampage, poisonous, and absorb.
  !!rec.rampageValues?.length || !!rec.poisonousValues?.length || !!rec.absorbValues?.length
);

// 0.8.2 S13 — the mana-bonus Aura sentence. The COLOUR may be printed or
// chosen as the Aura enters (Utopia Sprawl); a chosen colour that has not
// been chosen yet is no bonus at all. The amount may be counted ("{G} for each
// Elf on the battlefield", Elvish Guidance); words nobody reads refuse the line.
const MANA_BONUS_RE = /\bwhenever enchanted (?:land|forest|island|swamp|mountain|plains) is tapped for mana, its controller adds an additional ((?:\{[WUBRGC]\})+|one mana of the chosen colou?r)(?: for each ([^.(\n]+))?(?=\.?\s*(?:\(|\n|$))/i;
const COLOR_WORD_TO_LETTER = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G', w: 'W', u: 'U', b: 'B', r: 'R', g: 'G' };
// EDHREC — the BOARD forms, stamped by the scan on the seat's own
// permanents rather than an Aura's host: Crypt Ghast's "Whenever you tap a
// Swamp for mana, add an additional {B}" (a bonus on every Swamp the seat
// controls, by effective type) and Forsaken Monument's "Whenever you tap a
// permanent for {C}, add an additional {C}" (a typed echo on every permanent
// the seat controls — added only when the tap produced that type).
// EDHREC cluster 164 — and "a creature" (Leyline of Abundance, Badgermole Cub).
const MANA_BONUS_BOARD_RE = /^whenever you tap an? (swamp|island|forest|mountain|plains|land|permanent|creature|artifact) for mana, add an additional ((?:\{[WUBRGC]\})+)\.?$/i;
// EDHREC cluster 164 — the other mana triggers, each a bonus or an echo on the
// tapped permanent's own options (a mana trigger resolves at once, CR 605.1b):
//   Fertile Ground     "Whenever enchanted land is tapped for mana, its
//                      controller adds an additional one mana of any color."
//   Regal Behemoth     "Whenever you tap a land for mana while you're the
//                      monarch, add an additional one mana of any color."
//   Kinnan             "Whenever you tap a nonland permanent for mana, add one
//                      mana of any type that permanent produced." (an echo)
//   Mana Flare, Heartbeat of Spring, Dictate of Karametra — every player's
//                      lands echo ("that player adds one mana of any type
//                      that land produced").
//   Gauntlet of Power  every basic land tapped for the chosen colour adds one
//                      more of it, whoever controls it.
//   Virtue of Strength a multiplier on basic lands only.
const MANA_BONUS_ANY_ATTACHED_RE = /^whenever enchanted land is tapped for mana, its controller adds an additional one mana of any colou?r\.?$/i;
// EDHREC cluster 555 — the mana lines whose amount reads the initiative or a completed dungeon.
// The sentences of a mana line whose answer is not on the battlefield.
const MANA_FACT_RE = /:[^\n"“]*\badd\b[^\n]*\b(?:graveyards?|hand|this turn)\b/i;
const manaFactsOf = (card, state, side) => {
  const facts = {};
  String(card.rulesText || '').split('\n').forEach(line => {
    const effect = line.slice(line.indexOf(':') + 1).trim();
    if (!MANA_FACT_RE.test(line)) return;
    if (/^you played a land this turn$/i.test(manaInstead(effect)?.condition || '')) facts.playedLand = state?.activePlayer === side && (Number(state?.landsPlayedThisTurn) || 0) > 0;
    const clause = (effect.match(/^add ([^.\n]*)/i) || [])[1] || '';
    const amount = manaAmountDefinition(clause), among = manaPalette(clause)?.among;
    if (/ that entered this turn$/.test(amount || '')) facts.turn = turnOrdinal(state);
    else if (/^(?:the number of )?cards? you['’]ve drawn this turn$/.test(amount || '')) facts[amount] = Number(state?.drawsThisTurn?.[side]) || 0;
    else if (/^the amount of life you gained this turn$/.test(amount || '')) facts[amount] = Math.max(0, Number(state?.lifeGainedThisTurn?.[side]) || 0);
    const count = parseCountPhrase(amount || among);
    if (!count || count.metric || !['graveyard', 'hand'].includes(count.zone) || !['you', 'all', 'opponent'].includes(count.of)) return;
    if (amount) facts[amount] = evaluateCount(count, state, side, { selfId: card.instanceId });
    else {
      const seen = new Set((state?.[zoneKey(side, count.zone === 'hand' ? 'Hand' : 'Graveyard')] || [])
        .filter(c => count.of === 'you' && countMatching([c], count) > 0).flatMap(c => [...cardColors(c)].map(color => COLOR_LETTER[color])));
      facts[`among ${among}`] = ['W', 'U', 'B', 'R', 'G'].filter(c => seen.has(c));
    }
  });
  return Object.keys(facts).length ? facts : null;
};
const DUNGEON_MANA_RE = /\bif you(?: have the initiative|['’]ve completed a dungeon), add\b/i;
const MANA_BONUS_ANY_MONARCH_RE = /^whenever you tap a land for mana while you['’]re the monarch, add an additional one mana of any colou?r\.?$/i;
// EDHREC cluster 373 — and an artifact token's (Roxanne, Starfall Savant's Meteorites).
const MANA_ECHO_SUBJECT_RE = /^whenever you tap an? (nonland permanent|creature|permanent|artifact token) for mana, add one (?:additional )?mana of any type that (?:permanent|creature|artifact token) produced\.?$/i;
const MANA_ECHO_EVERY_PLAYER_RE = /^whenever a player taps a land for mana, that player adds (?:an additional )?one (?:additional )?mana of any type that land produced\.?$/i;
const MANA_ECHO_BASIC_CHOSEN_RE = /^whenever a basic land is tapped for mana of the chosen colou?r, its controller adds an additional one mana of that colou?r\.?$/i;
const MANA_MULTIPLIER_BASIC_RE = /^if you tap a basic land for mana, it produces (twice|two times|three times|thrice) as much of that mana instead\.?$/i;
export const manaTriggerServed = (sentence) => {
  const s = String(sentence || '').trim();
  return [MANA_BONUS_ANY_ATTACHED_RE, MANA_BONUS_ANY_MONARCH_RE, MANA_ECHO_SUBJECT_RE, MANA_ECHO_EVERY_PLAYER_RE, MANA_ECHO_BASIC_CHOSEN_RE, MANA_MULTIPLIER_BASIC_RE].some(re => re.test(s));
};
// EDHREC cluster 373 — and a land's (Ultima, Origin of Oblivion).
const MANA_ECHO_TYPED_RE = /^whenever you tap a (permanent|land) for \{([WUBRGC])\}, add an additional \{([WUBRGC])\}\.?$/i;
/** `{ subject, bonus }` for the board bonus sentence, or null. */
export const manaBoardBonusOf = (sentence) => {
  const m = String(sentence || '').trim().match(MANA_BONUS_BOARD_RE);
  if (!m) return null;
  const bonus = {};
  (m[2].match(/\{([WUBRGC])\}/gi) || []).forEach(sym => { const c = sym.slice(1, -1).toUpperCase(); bonus[c] = (bonus[c] || 0) + 1; });
  return { subject: m[1].toLowerCase(), bonus };
};
/** `{ letter }` for the typed permanent echo (the same letter tapped for and added), or null. */
export const manaTypedEchoOf = (sentence) => {
  const m = String(sentence || '').trim().match(MANA_ECHO_TYPED_RE);
  return m && m[2].toUpperCase() === m[3].toUpperCase() ? { letter: m[2].toUpperCase(), subject: m[1].toLowerCase() } : null;
};
const manaBonusLineServed = (sentence) => { const m = String(sentence || '').match(MANA_BONUS_RE); return !!m && (!m[2] || !!parseCountPhrase(m[2])); };
export const manaBonusServed = (sentence) => manaBonusLineServed(sentence) ||
  !!manaBoardBonusOf(sentence) || !!manaTypedEchoOf(sentence) || manaTriggerServed(sentence);
export const manaBonusOf = (source, counted = () => 0) => {
  const m = String(source?.rulesText || '').match(MANA_BONUS_RE);
  if (!m) return null;
  const count = m[2] ? parseCountPhrase(m[2]) : null, times = m[2] ? (count && counted(count)) || 0 : 1;
  if (!times) return null;
  if (/chosen colou?r/i.test(m[1])) {
    const letter = COLOR_WORD_TO_LETTER[String(source.chosenColor || '').toLowerCase()];
    return letter ? { [letter]: times } : null;
  }
  const out = {};
  (m[1].match(/\{([WUBRGC])\}/gi) || []).forEach(sym => { const c = sym.slice(1, -1).toUpperCase(); out[c] = (out[c] || 0) + times; });
  return out;
};

// ---------------------------------------------------------------------------
// 0.8.5 S19 — mana multipliers and land echoes. Reported from a game: Nyxbloom
// Ancient resolved and did nothing.
//
// "If you tap a permanent for mana, it produces three times as much of that
// mana instead" (Nyxbloom Ancient; Mana Reflection is "twice") is a
// replacement effect (CR 616.1) on the mana a PERMANENT's tap produces. The
// engine has no tap event and no mana-ability stack — every tap is a
// getManaProduction option that the solvers, the autotapper, the AI's
// validator and the manual float path all read — so the factor is stamped on
// every permanent of the multiplier's controller ("you tap") and rules.js
// scales each option's bundle where the option is minted. One implementation,
// every consumer. Two multipliers multiply (two Reflections = ×4, Nyxbloom
// under a Reflection = ×6): CR 616.1 lets the tapping player order them and
// the product is the same either way.
//
// A Treasure is tapped AND sacrificed for its mana, so it IS tapped for mana
// and is multiplied (CR 106.12, the Nyxbloom rulings); Lion's Eye Diamond
// sacrifices without tapping, getManaProduction never mints it, and it is
// not. Mana a TRIGGERED ability adds (the Wild Growth bonus, the echoes
// below) is the trigger's mana, not the tap's, and is not multiplied — the
// Mana Reflection rulings.
//
// The ECHO is the triggered sibling: "Whenever you tap a land for mana, add
// one mana of any type that land produced" (Mirari's Wake; Zendikar Resurgent
// says "one additional mana") and "Whenever a land's ability causes you to
// add one or more mana of the chosen color, add an additional one mana of
// that color" (Caged Sun). A mana trigger resolves at once, off the stack
// (CR 605.1b), so — exactly as 0.8.2 S13 serves Wild Growth — it is a bonus
// on the land's own option: one more of a colour that option already
// carries. Stamped on the controller's LANDS only ("you tap a land", "a
// land's ability causes YOU to add"); a Sun with no chosen colour echoes
// nothing. The every-player forms (Mana Flare, Vernal Bloom, Zhur-Taa
// Ancient, Gauntlet of Power) are a different scope and stay refused.
// ---------------------------------------------------------------------------
const MANA_MULTIPLIER_RE = /^if you tap a permanent for mana, it produces (twice|two times|three times|thrice) as much of that mana instead\.?$/i;
const MANA_MULTIPLIER_WORDS = { twice: 2, 'two times': 2, 'three times': 3, thrice: 3 };
export const manaMultiplierOf = (sentence) => {
  const m = String(sentence || '').trim().match(MANA_MULTIPLIER_RE);
  return m ? MANA_MULTIPLIER_WORDS[m[1].toLowerCase()] : null;
};
export const manaMultiplierServed = (sentence) => manaMultiplierOf(sentence) !== null;

const MANA_ECHO_RE = /^whenever you tap a land for mana, add one (?:additional )?mana of any type that land produced\.?$/i;
const MANA_ECHO_CHOSEN_RE = /^whenever a land's ability causes you to add one or more mana of the chosen colou?r, add an additional one mana of that colou?r\.?$/i;
export const manaEchoServed = (sentence) => {
  const s = String(sentence || '').trim();
  return MANA_ECHO_RE.test(s) || MANA_ECHO_CHOSEN_RE.test(s);
};
/** `{ any, colors }` — echoes of any produced type, and per chosen colour — or null. */
export const manaEchoOf = (source) => {
  let any = 0;
  const colors = {};
  // Without the reminder text: Zendikar Resurgent explains "type" behind the sentence.
  printedLines(source).forEach(line => {
    if (MANA_ECHO_RE.test(line)) { any += 1; return; }
    if (!MANA_ECHO_CHOSEN_RE.test(line)) return;
    const letter = COLOR_WORD_TO_LETTER[String(source.chosenColor || '').toLowerCase()];
    if (letter) colors[letter] = (colors[letter] || 0) + 1;
  });
  return (any > 0 || Object.keys(colors).length > 0) ? { any, colors } : null;
};

/**
 * Does the scan stamp a multiplier or an echo from THIS card? Asked of the
 * scan itself on a probe board — the card beside a Forest, the Forest's record
 * read back — never of the phrase. The probe wears a chosen colour so a Caged
 * Sun's SENTENCE is judged expressible (the probeHost rule); in play an
 * unchosen Sun echoes nothing.
 */
const manaScaleServed = (card) => {
  const forest = { instanceId: '__probe_forest__', name: 'Probe Forest', typeLine: 'Basic Land — Forest', rulesText: '', counters: 0 };
  const source = { ...card, instanceId: '__probe_scale__', attachedTo: null, chosenColor: card?.chosenColor || 'green' };
  const rec = computeStatics({
    [zoneKey('player', 'Battlefield')]: [source, forest], [zoneKey('ai', 'Battlefield')]: []
  }).get(forest.instanceId);
  return (rec?.manaMultiplier || 1) > 1 || (rec?.manaEcho || 0) > 0 ||
    Object.values(rec?.manaEchoColors || {}).some(n => n > 0);
};

/**
 * 0.7.0 P6 — THE shared answer to "can the attach scan read this sentence?",
 * consulted by BOTH this module and the compiler's `STATIC_RE`.
 *
 * Without it the rest of P6 is invisible. `STATIC_RE` requires
 * `(?:equipped|enchanted) creature (?:gets|has)` — adjacency — so "As long as
 * enchanted creature is green, it gets +1/+1 and has vigilance" compiles as
 * `spell`/`unparsed`, the coverage report's statics row is only reached for
 * `kind === 'static'`, and a statics.js-only change moves nothing at all.
 *
 * Architecture rule 9 is what makes this the right shape rather than simply
 * widening `STATIC_RE`: the compiler may only CLAIM a clause the scan can
 * actually read. One question, one answer, no drift.
 *
 * The probe host deliberately satisfies every condition in HOST_CONDITIONS —
 * legendary, every colour, attacking alone — because the question is whether
 * the SENTENCE is expressible, not whether it happens to apply on some board.
 */
export const attachClauseServed = (sentence) => {
  const s = String(sentence || '').trim();
  if (!s) return false;
  const host = probeHost();
  const source = {
    instanceId: '__probe_attach__', name: 'Probe Source', typeLine: 'Artifact — Equipment',
    rulesText: s, counters: 0, attachedTo: host.instanceId
  };
  // 0.8.0 S5 — a count-scaled clause is probed on a board where the count is
  // NON-ZERO (a coloured land, an artifact, an enchantment), or the probe
  // would read "nothing granted" for a sentence the scan serves perfectly.
  const forEach = attachForEachOf(s);
  const extras = forEach ? [
    { instanceId: '__probe_land__', name: 'Probe Land', typeLine: 'Land — Forest', rulesText: '', counters: 0, colors: ['G'] },
    { instanceId: '__probe_artifact__', name: 'Probe Artifact', typeLine: 'Artifact', rulesText: '', counters: 0, manaCost: '{1}{R}' },
    { instanceId: '__probe_enchantment__', name: 'Probe Enchantment', typeLine: 'Enchantment', rulesText: '', counters: 0, manaCost: '{W}' },
    // EDHREC cluster 138 — an Aura attached to the host, for the counts of
    // Auras attached (Sage's Reverie).
    ...(['attachedToSubject', 'attachedToCreature'].includes(forEach.count?.metric)
      ? [{ instanceId: '__probe_aura__', name: 'Probe Aura', typeLine: 'Enchantment — Aura', rulesText: '', counters: 0, attachedTo: host.instanceId }] : [])
  ] : [];
  // …and a counter on the source for "for each +1/+1 counter on this
  // Equipment" (Lion Sash).
  if (forEach?.count?.metric === 'sourceCounters') source.counters = { [forEach.count.counter]: 1 };
  // EDHREC cluster 305 — the same for the +X pumps (Chainsaw's rev counters,
  // Staff of Titania's Forests), a counter on the host (Luxior), and its
  // controller's turn ("During your turn", Bilbo's Ring).
  const xPump = attachXPumpOf(s);
  if (xPump?.count?.metric === 'sourceCounters') source.counters = { [xPump.count.counter]: 1 };
  const counted = forEach?.count || xPump?.count;
  const probedHost = counted?.metric === 'subjectCounters' ? { ...host, counters: { [counted.counter === '*' ? '+1/+1' : counted.counter]: 1 } }
    : counted?.metric === 'sharesTypeWithSubject' ? { ...host, typeLine: 'Legendary Creature — Soldier' } : host;
  const land = xPump ? [{ instanceId: '__probe_land__', name: 'Probe Land', typeLine: 'Land — Forest', rulesText: '', counters: 0, colors: ['G'] }] : [];
  // …and a creature the count can see: one sharing the host's type (Stoneforge Masterwork), a 1/1 (Sword of the Squeak), any other than the host (Bravado).
  if (forEach?.ofHost || ['sharesTypeWithSubject', 'baseStatCreatures'].includes(counted?.metric))
    land.push({ ...host, instanceId: '__probe_kin__', name: 'Probe Kin', typeLine: 'Creature — Soldier', power: '1', toughness: '1', attachedTo: undefined });
  // EDHREC cluster 513 — and the host blocked by a creature of the first named type (Sting's Goblin).
  const combatTyped = combatTypeGrantOf(s);
  const foes = combatTyped ? [{ instanceId: '__probe_foe__', name: 'Probe Foe', typeLine: `Creature — ${combatTyped.types[0]}`, rulesText: '', counters: 0, power: '1', toughness: '1', blocking: host.instanceId }] : [];
  return grantsAnything(computeStatics({ playerBattlefield: [source, combatTyped ? { ...probedHost, blockedBy: ['__probe_foe__'] } : probedHost, ...extras, ...land], aiBattlefield: foes, playerLife: 40, aiLife: 40, activePlayer: 'player' })
    .get(host.instanceId));
};

// EDHREC cluster 148 — a self static's "has …" is keywords and nothing else,
// each one this map expresses: "has hexproof and can't be blocked" (Slippery
// Scoundrel) and a quoted trigger (Stormsurge Kraken) are refused whole. The
// audit credits a conditional line through ownsStaticGrant, which applies
// its sentence.
const wholeKeywordTail = tail => {
  const items = String(tail || '').toLowerCase().split(/,\s*(?:and\s+)?|\s+and\s+/).map(item => item.trim()).filter(Boolean);
  const parsed = parseKeywords(tail);
  return items.length > 0 && items.every(item => KEYWORD_WORDS.includes(item)) &&
    expressibleKeywords(tail, parsed).length === parsed.length;
};

export const staticClauseServed = (card, sentence) => {
  // EDHREC cluster 290 — a chosen mode's line is asked as the line it is
  // while chosen (the static rung reads it then, keyed by `chosenMode`).
  const bullet = /^[•·*]/.test(String(sentence || '').trim()) && /\bAs this \w+ enters, choose \w+ or \w+\b/i.test(String(card?.rulesText || ''))
    ? String(sentence).trim().match(MODE_BULLET) : null;
  if (bullet) return staticClauseServed({ ...card, chosenMode: bullet[1].trim() }, bullet[2]);
  const s = String(sentence || '').trim();
  if (!s || !card) return false;
  // EDHREC cluster 223 — a soulbond pair grant is served as the attachment
  // grant it is read as; a quoted TRIGGER is not delivered to a pair.
  const pair = pairGrantSentence(s);
  if (pair) return !/"\s*(?:whenever|when|at)\b/i.test(pair) && staticClauseServed({ ...card, typeLine: 'Artifact — Equipment', rulesText: pair }, pair);
  // EDHREC cluster 546 — an anthem with a quoted activated ability (Homura's
  // Essence) is served when both of the lines it says are.
  { const both = anthemWithQuoteOf(s); if (both) return staticClauseServed(card, both.anthem) && staticClauseServed(card, both.grant); }
  if (targetLifeClause(card, s) !== null || skipDrawStepClause(s)) return true;
  // EDHREC cluster 410 — life for mana (engine/lifeForMana.js, read by every cost).
  if (lifeForManaLine(s)) return true;
  // EDHREC cluster 532 — Tinybones, Bauble Burglar's stash permission
  // (engine/stash.js, read by castableFromExile).
  if (stashPlayLine(s)) return true;
  // EDHREC cluster 539 — "While voting, you may vote an additional time."
  // (Tivit, Seller of Secrets; The Valeyard): engine/polls.js reads it off the
  // battlefield as a vote is cast.
  if (EXTRA_VOTE_RE.test(s)) return true;
  // EDHREC cluster 415 — the borrowed activated abilities (stamped above as granted activations).
  if (borrowedActivationsOf(s, card)) return true;
  // EDHREC cluster 416 — Agatha's Soul Cauldron's spending permission (abilities.js manaCostOf).
  if (anyColorCreatureActivationLine(s)) return true;
  // EDHREC cluster 349 — a typal lord's toxic (engine/toxic.js reads it).
  if (toxicLordOf(s)) return true;
  if(boastTwiceClause(s)||boastDiscountClause(s))return true;
  // EDHREC cluster 260 — Megatron, Tyrant's combat lock (castForbiddenBySource).
  if(cantCastDuringCombatOf(s))return true;
  // EDHREC cluster 487 — Phyrexian Censor's entry (opponentEntersTappedSource reads it).
  if(nonTypeCreaturesEnterTappedOf(s))return true;
  // EDHREC cluster 261 — the graveyard cast permissions.
  if(graveyardPermissionOf(s))return true;
  // EDHREC cluster 262 — the standing any-color mana permission (the solver),
  // and Augur of Autumn's coven-gated library permission, whose condition
  // libraryCasting.js reads itself.
  // EDHREC cluster 304 — every permission to cast from the top of the library
  // (engine/libraryCasting.js), lands included where it names them (triggers.js).
  if(anyColorSpendingLine(s)||libraryCastingOf(s))return true;
  if(equipGrantOf(s)||instantEquipOf(s)||riotGrantOf(s)||everyCreatureTypeGrantOf(s)||creatureLandGrantOf(s))return true;
  if(extraVillainousChoice(s))return true;
  // EDHREC cluster 231 — Elvish Refueler's exhaust permission (engine/exhaust.js, read by validateCosts).
  if(refuelClause(s))return true;
  // EDHREC cluster 380 — "This creature enters prepared." (engine/prepare.js).
  if(entersPreparedLine(s,card)&&isPrepareCard(card))return true;
  // EDHREC cluster 302 — the goad statics.
  if([GOADED_CANT_BLOCK_RE,ENCHANTED_GOADED_RE,POWER_GOAD_RE].some(re=>re.test(s.replace(/\([^)]*\)/g,'').trim())))return true;
  // EDHREC cluster 249 — the explore replacements, read by the explore emitter (engine/explore.js).
  if(/^if a creature you control would explore, instead (?:it explores, then it explores again|you scry 1, then that creature explores)\.?$/i.test(s))return true;
  if(grantsImprovise(s))return true;
  // EDHREC cluster 281 — Dazzling Theater's convoke grant (engine/convoke.js hasConvoke).
  if(grantsConvoke(s))return true;
  // …and Inquisitive Glimmer's unlock discount (engine/rooms.js, read by roomAction.js unlockCost).
  if(UNLOCK_DISCOUNT_LINE.test(s))return true;
  // EDHREC cluster 283 — a once-each-turn free cast (engine/onceFreeCast.js).
  if(onceFreeCastOf(s))return true;
  // EDHREC cluster 122 — Trouble in Pairs' skip, read where a turn begins.
  if(extraTurnSkipClause(s))return true;
  // EDHREC cluster 542 — Ichormoon Gauntlet's loyalty abilities (stamped as granted activations).
  if(loyaltyGrantServed(s))return true;
  // …and the untap step's limits (Winter Orb, Winter Moon; engine/untapLimits.js, read by progressPhase).
  if(untapLimitServed(s,card))return true;
  // …and Teferi, Master of Time's instant-speed loyalty (compiled timing, untap reset).
  if(instantLoyaltyClause(s))return true;
  // EDHREC cluster 543 — Oath of Teferi's two loyalty activations a turn (planeswalkers.js loyaltyLimitOf).
  if(twiceLoyaltyClause(s))return true;
  // EDHREC cluster 124 — Silver-Fur Master's ninjutsu discount (abilities.js manaCostOf).
  if(/^ninjutsu abilities you activate cost \{1\} less to activate\.?$/i.test(s))return true;
  // EDHREC cluster 146 — mana kept as steps end (engine/manaRetention.js, read by gameEngine.js).
  if(manaRetentionOf(s))return true;
  // EDHREC cluster 310 — Izzet Generatorium's energy bonus (engine/energyBonus.js).
  // EDHREC cluster 556 — and Aether Refinery's doubling, beside it.
  if(ENERGY_BONUS_LINE.test(String(s).trim())||ENERGY_DOUBLER_LINE.test(String(s).trim()))return true;
  // EDHREC clusters 149/153 — "This creature can only attack alone"
  // (engine/attackers.js) and the Lure requirement (engine/blockRequirements.js).
  if(ATTACK_ALONE_CLAUSE.test(s)||LURE_STATIC_CLAUSE.test(s))return true;
  // EDHREC cluster 535 — "You may choose not to untap this artifact during
  // your untap step." (engine/tappedHolds.js, asked by gameEngine's untap step).
  if(optionalUntapLine(s,card))return true;
  // …and the combat restrictions read off the creature's own line: "can't
  // attack unless defending player controls an Island" (marked above as the
  // seats it can't attack) and "can't be blocked by Walls" (services/combat.js
  // blockPairError).
  if(defenderAttackRestriction(s,card.name)||blockedByRestriction(s,card.name)||blockPowerRestriction(s,card.name)||opponentsBlockPowerLock(s))return true;
  // EDHREC cluster 334 — a counter-gated untap during each other player's
  // untap step (Quest for Renewal), which gameEngine's untap step reads with
  // its gate; staticClauses leaves every "as long as" sentence out.
  if(/^as long as there are \w+ or more [\w+/-]+ counters on this \w+, untap /i.test(String(s).trim())&&untapsAllOnOthersServed(s))return true;
  return ownsStaticGrant({ ...card, rulesText: s });
};

export const boastLimitFor = (state, side) => state.activePlayer === side && (state[zoneKey(side, 'Battlefield')] || []).some(c => !c.phasedOut && !hasLostAllAbilities(computeStatics(state), c) && String(c.rulesText || '').split('\n').some(boastTwiceClause)) ? 2 : 1;

export const targetLifeCostFor = (card, state, side, selection = {}) => {
  if (!state || !side) return 0;
  // EDHREC cluster 518 — the announced targets, read as Killian's discount reads them.
  const ids = castTargetIdsOf(card, selection);
  if (!ids.size) return 0;
  const map = computeStatics(state);
  return opponentsOf(state, side).reduce((total, who) => total + (state[zoneKey(who, 'Battlefield')] || []).reduce((n, c) =>
    n + (ids.has(c.instanceId) && !c.phasedOut && !hasLostAllAbilities(map,c) ? String(c.rulesText || '').split('\n').reduce((sum,line) => sum + (targetLifeClause(c,line) || 0), 0) : 0), 0), 0);
};

export const skipsDrawStep = (state, side) => {
  const map = computeStatics(state);
  return (state[zoneKey(side, 'Battlefield')] || []).some(c => !c.phasedOut && !hasLostAllAbilities(map, c) && String(c.rulesText || '').split('\n').some(skipDrawStepClause));
};
