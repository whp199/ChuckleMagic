import { eventSized, eventSizedWithoutEvent } from './eventAmount';
import {parseCounterStorage,counterStorageShape} from './counterStorageShape';
export {counterStorageShape} from './counterStorageShape';
import {counterMovementShape} from './counterMovementShape';
export {counterMovementShape} from './counterMovementShape';
import {everyCreatureTypeGrantOf,creatureLandGrantOf} from './continuousTypeShape';
import {attackRequirementOf} from './attackRequirements';
import {parseMillSelection,millSelectionShape} from './millSelectionShape';
import {foldLibraryDigs} from './libraryDigShape';
import {casualtiesFor} from './lastKnown';
export {millSelectionShape} from './millSelectionShape';
import {parseAnthemEmblem,anthemEmblemShape} from './anthemEmblem';
import {attackTaxShape} from './attackTaxShape';
import {libraryCastingOf} from './libraryCastingShape';
import {canCastFromTop} from './libraryCasting';
import {parseConsultation,consultationShape} from './consultationShape';
export {consultationShape} from './consultationShape';
import {targetedCopyShape,targetedCopySpec} from './targetedCopyShape';
export {targetedCopyShape,targetedCopySpec} from './targetedCopyShape';
import {combatPoisonShape} from './playerCounters';
import {withTransformCopyExceptions} from './transform';
import {parseLibrarySelection,librarySelectionShape} from './librarySelectionShape';
export {librarySelectionShape} from './librarySelectionShape';
// EDHREC cluster 66 — the card-selection spells' shapes (a leaf).
import { soleHandBottomDraw, lookHandSpellShape } from './cardSelectionShape';
export { soleHandBottomDraw, lookHandSpellShape } from './cardSelectionShape';
// EDHREC cluster 67 — Chain of Vapor's shape (a leaf), and the graveyard
// copy-cast shape the coverage report asks of the card (Mizzix's Mastery).
import { chainCopySpellShape } from './copyRiderShape';
export { chainCopySpellShape } from './copyRiderShape';
export { graveyardSpellShape } from './zoneTargets';
import {randomDiscardShape} from './randomDiscardShape';
import {splitLandSearchShape} from './splitLandSearchShape';
import {landReturnShape} from './landReturnShape';
import {hasLandFace} from './modalFaces';
import {commanderHandShape} from './commanderHandShape';
import {departureReturnShape} from './departureReturnShape';
import {graveyardTriggerAbility,graveyardArrivalEffect} from './graveyardTriggerShape';
import {selfArrivalAbilityOf,VOID_PLAY_EFFECT} from './graveyardReplacementShape';
import {damageTokenAtom, damageTokenGrant} from './damageTokenShape';
import {triggeredLibraryOrder} from './libraryOrderShape';
import {entryAttachmentShape} from './entryAttachmentShape';
import {apnapOrder} from './seats';
import {ownerOf} from './ownership';
import {cantBeSacrificed} from './selfRestrictions';
import {canChooseDraw} from './drawLimits';
import {powerTriggerShape} from './powerTriggerShape';
import {powerBlockRestrictionOf,powerTriggerDoublerOf} from './powerStaticShape';
import {counterChoiceShape} from './counterChoiceShape';
import {boardTriggerCondition} from './boardTriggerConditions';
import {selfTapDamage,selfManaTapToken} from './tappedTriggerShape';
import {drawAfterShape,drawAfterTargetSpec} from './drawAfterShape';
import {counterGrowthAbility} from './counterGrowthShape';
import {isUnearthAbility} from './unearthShape';
import {graveyardTokenCopyShape} from './graveyardTokenCopy';
import {allocatedManaShape} from './allocatedMana';
import {annihilatorCount} from './annihilator';
import {sacrificeReturnAbility} from './sacrificeReturnShape';
import {CHAPTER_LINE,romanNumber} from './sagaShape';
import {STRIVE_LINE, LAUNCH_LINE} from './strive';
import {FLASH_COST_LINE} from './flashCost';
import {sharedDrawTargetSpec} from './sharedDrawShape';
import {opponentSequenceTargetSpec} from './opponentSequenceShape';
import {opponentReanimateAtomOf} from './opponentReanimationShape';
import {handPutWalkShape} from './handPuts';
import {revealedHandShape,revealedHandTargetSpec} from './revealedHandShape';
import {GRAVEYARD_PILE_LINE} from './graveyardPile';
import {MIRACLE_LINE, EISENHORN_REVEAL} from './drawReveals';
import {hasConvoke} from './convoke';
import {hasImprovise} from './improvise';
import {hasDelve} from './delve';
import {sharedExileAbility,sharedPlayAbility} from './sharedExileShape';
import {FRENZY_TIMING,COMBAT_CAST_TIMING,frenzyClause,frenzyShape} from './frenzyShape';
import {sharedExilePlayable} from './sharedExile';
import {replicateTapCost,replicateTapCandidates,REPLICATE_HORROR_LINE} from './replicate';
import {SUSPEND_LINE,SUSPEND_GRAVEYARD_LINE} from './suspend';
import {GRAVEYARD_COLLECT_LINE} from './graveyardCollectorShape';
import {commanderIdentity} from './commandZone';
import {borrowedArtifactShape, borrowedArtifactSpec, activeBorrowedAbilities} from './borrowedAbilities';
import {splitSecondLine} from './splitSecond';
import {upkeepPaymentCost,echoCost,cumulativeUpkeepCost} from './upkeepPaymentShape';
import {targetRedirectionShape,targetRedirectionSpec} from './targetRedirectionSpec';
import { changeTargetSpec, soleChangeTarget } from './changeTargetSpec';
// EDHREC — re-exported so scripts/coverage-report.mjs can ask the shape of
// the abilities module it already loads.
export { changeTargetSpec, soleChangeTarget };
import { goadTargetSpec, graveyardSpellShape, graveyardTargetSpec, graveyardExileRiderShape, playerMillTargetSpec, graveyardBottomTargetSpec, playerBoardPumpSpec, playerCreatureCounterSpec, sacrificeOrDamageTargetSpec, entryDamageTargetSpec,activatedDamageTargetSpec,zoneTargetLegal } from './zoneTargets';
export { graveyardExileRiderShape };
import {namedActivationProhibitionServed, activationProhibitionOf} from './namedActivations';
import { castLimitClause } from './castLimitShape';
import { blockLimitThisCombatOf, combatLimitClause } from './combatLimitShape';
import {hasHauntedOneGrant} from './grantedTriggers';
import { counterTargetSpec, withinControllerGraveyard } from './counterTargets';
// Ability compiler (0.3.0 R1). Turns a card's oracle text into a structured
// cost -> effect IR so the game can execute card text instead of card names.
//
// House style follows statics.js: a named registry for exactness, regex
// templates for the common shapes, and *silently ignore what won't parse*.
// An ability we can't read compiles with confidence 'unparsed', which keeps
// the 0.2.1 ladder intact — registry, then oracle match, then the LLM enactor.
//
// The load-bearing correctness property, and the reason this module exists:
// COSTS ARE ONLY EVER READ FROM THE LEFT OF THE COLON ON A SINGLE CLAUSE.
// The code this replaces searched the whole card, so any card whose text
// merely contained the word "sacrifice" destroyed itself on activation, and
// "enters the battlefield tapped" was read as a tap cost. Structurally
// impossible here: parseCostAtoms returns null unless EVERY comma-separated
// segment left of the colon is a recognised cost atom, and a clause whose
// costs don't parse is not an activated ability at all.
//
// Effect atoms compile to the existing enactor mutation vocabulary
// (see aiValidation.js) rather than a new one, per the standing architecture
// rule: there stays exactly one state applier.

import { extortProperty, extortAbility } from './extort';
import {creatureTypeNames,CREATURE_TYPES,cardHasCreatureSubtype} from './creatureTypeEffects';
import { selfNamesOf } from './cardNames';
import {graveyardGrants,canCastSelfFromGraveyard} from './graveyardCasting';
export {conditionalGraveyardCastOf} from './graveyardCasting';
import {imprintCharacteristics} from './imprint';
import {cardColors} from './colors';
import {linkedCastCard} from './linkedCastExile';
import {printedCommanderPermission,chooseBackground} from './commanderPermission';
import {equippedAbilityCopyOf,hasOpposingEntryCopy} from './stackCopies';
import {sacrificeRollShape} from './sacrificeRollShape';
import {sacrificeArchiveAbility,archiveReturnEffect} from './sacrificeArchiveShape';
import {classLevelOf} from './classLevels';
import {STATION_BAND_RE,hasStationBands,chargeCountersOf,stationBandOf} from './station';
import { parseManaCost, formatManaCost, addCosts, getManaProduction, parseManaRestriction, MANA_COLORS, normalizeCounters, toNumber, getStats, hasKeywordWithStatics } from '../services/rules';
import {
  parseCdaStats, effectiveStats, attachClauseServed, selfCountBoostServed, activationHasteServed,
  parseCountPhrase, evaluateCount, countMatching, computeStatics, selfCostClauseServed
} from './statics';
import { tokenCopySpec, addTypesToLine } from './tokens';
import { attachmentHost } from './attachmentMemory';
import { spellManaValue } from './delayedMana';
// EDHREC cluster 113 — the aftermath half of a split card (Dusk // Dawn).
import { aftermathFaceIndex, splitFacesOf } from './splitFaces';
import { candidatesFor as costCandidatesFor } from './abilityCosts';
import { isPlayerProtected, isLifeLocked, legalPlayerTargets } from './playerProtection';
import { GIFT_RE, resolveGiftGates } from './gift';
import { activatesLoyaltyAtInstantSpeed } from './loyaltyTiming';
import { audienceFor, audiencesFor } from './decisions';
import { permissionLapsed, windowExpiry, turnOrdinal } from './phases';
import { selfImpulseMutation } from './selfImpulse';
import { resolutionCastAllowed } from './resolutionCastPermission';
import { extraLandStaticServed, graveyardLandPlayServed, canPlayLandsFromGraveyard, topLandPlayServed, topRevealedServed, canPlayLandsFromTop, staysTappedServed, untapsOnOthersServed, mustAttackServed } from '../services/triggers';
import { manaBonusServed, manaMultiplierServed, manaEchoServed, staticsFor } from './statics';
import { emblemStaticServed } from './statics';
import { quotedEmblemText, EMBLEM_STORM_RE } from './quotedEmblem';
import { discoverAtomOf, discoverWithTreasuresOf, soleDiscover } from './discover';
import { nthResolutionClause, nthResolutionAbility } from './nthResolution';
import { manaRetentionOf } from './manaRetention';
import { punisherAtomOf, repeatedPunisherOf, perCounterPunisherOf } from './punisherParse';
import { conditionBranchClause, conditionBranchAbility } from './conditionBranches';
import { cascadeGrantOf } from './resolutionCast';
export { soleDiscover } from './discover';
export { nthResolutionVariants } from './nthResolution';
export { conditionBranchVariants } from './conditionBranches';
import { attachedActivatedGrantsOf } from './grantedActivations';
import { attachTransformServed } from './statics';
import { zoneKey, asSeat, seatsOf, liveSeats, opponentsOf, isEliminated, seatIsAi, allOf, seatOfPermanent, labelFor, isSeatId, findPermanent } from './seats';
// Step 3D — the AI controller's chooser for a "target opponent" atom (plan
// §8.4), and the replacement layer the gain-equal-to-life-lost shape reads
// its opponents' RECORDED losses through (§0.4 R13). threat.js reaches
// statics.js, which this file already trades imports with; neither is called
// at load.
import { chooseOpponent } from './threat';
import { replaceMutation, effectiveTypeLine } from './replacements';

const text = (card) => String(card?.rulesText || '');

/**
 * Step 3D (plan §9.1) — the audience SCOPE a subject phrase names. Every
 * template that folds a phrase into `who: 'opponent'` stamps it beside the
 * `who`, so the emitters (and `audiencesFor`) know WHICH opponents: every
 * live one, a chosen one, the seat an attack was aimed at, the seat a damage
 * clause named. "Each player" is `scope: 'all'` — the caster included (CR
 * 102.1–102.3: a player is anyone in the game; an OPPONENT is another
 * player). Null for a phrase that names no audience (the caller keeps its
 * own reading); the tag is ADDITIVE, so every atom pinned before this step
 * still matches with `scope` added.
 */
const subjectScopeOf = (phrase) => {
  const p = String(phrase || '').toLowerCase().trim();
  if (/^each player$/.test(p)) return 'all';
  if (/^(?:each opponent|each other player|your opponents?|an opponent)$/.test(p)) return 'each';
  if (/^target (?:opponent|player)$/.test(p)) return 'target';
  if (/^defending player$/.test(p)) return 'defending';
  if (/^that player$/.test(p)) return 'damaged';
  return null;
};
const name = (card) => String(card?.name || '');

// ---------------------------------------------------------------------------
// Text normalisation
// ---------------------------------------------------------------------------

// 0.7.1 Q8 — the teens were missing, and the gap was invisible until a card
// printed one: Fractured Sanity mills FOURTEEN, so the sentence could not parse
// however good the template was. Completed through twenty rather than to the
// one number that was needed, because the next card to print "thirteen" would
// be the same bug again.
const NUMBER_WORDS = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, x: 'X'
};

/** "three" | "3" | "X" -> 3 | 'X'. Returns null when it isn't a count. */
export const toCount = (word) => {
  if (word === undefined || word === null) return null;
  const w = String(word).trim().toLowerCase();
  if (/^\d+$/.test(w)) return parseInt(w, 10);
  if (w in NUMBER_WORDS) return NUMBER_WORDS[w];
  return null;
};

// Longest-first: an alternation that lists `six` before `sixteen` matches the
// prefix and leaves "teen" behind.
const COUNT_RE = '(\\d+|a|an|one|two|three|four|five|sixteen|seventeen|eighteen|nineteen|six|seven|eight|nine|thirteen|fourteen|fifteen|ten|eleven|twelve|twenty|X)';

/**
 * 0.6.4 J3b — peel a trailing "…, where X is <definition>" off a target phrase.
 *
 * Reminder-style tails ride INSIDE the captured noun phrase because the damage
 * template's capture is greedy to end-of-sentence, so Scourge of Valkas parsed
 * `target: "any target, where X is the number of Dragons you control"`. That
 * matched no target vocabulary at all. The tail describes the AMOUNT.
 */
export const splitXDefinition = (phrase) => {
  const m = /^(.*?),?\s*where x is\s+(.+?)\.?$/i.exec(String(phrase || '').trim());
  if (!m) return { target: String(phrase || '').trim(), xDefinition: null };
  return { target: m[1].trim(), xDefinition: m[2].trim() };
};

/**
 * 0.6.4 J3b — an X defined by COUNTING permanents its controller has.
 *
 * A closed, measured vocabulary, the same shape and for the same reason as
 * statics.js's AFFINITY_COUNTERS: a definition this cannot express returns null
 * and the ability refuses, rather than being served with a number invented from
 * a phrase nobody read. 0.6.2 already learned what the alternative costs — an
 * amount the compiler could not compute became NaN, the applier's own `!amount`
 * guard swallowed it, and Scourge of Valkas reported executable while doing
 * nothing.
 *
 * Covers "the number of [tapped] <noun> you control", which is what the corpus
 * actually carries: Scourge of Valkas ("Dragons"), Alibou ("tapped artifacts").
 * Everything else — devotion, cards in hand, an opponent's board, life totals —
 * is deliberately not here until a card in the corpus needs it.
 */
export const parseXCount = (definition) => {
  const c = parseCountPhrase(definition);
  // The two damage templates that call this can only size themselves off the
  // CONTROLLER'S BATTLEFIELD — `anyTargetDamageAmount` picks that field before
  // it asks — so anything wider stays refused here even though the shared
  // vocabulary can now express it.
  // EDHREC cluster 137 — nor "other" or an adjective: countXPermanents
  // counts a plain list and knows neither who is asking nor the qualifiers.
  return c && c.zone === 'battlefield' && c.of === 'you' && !c.attacking && !c.excludeSelf && !c.qualifiers ? c : null;
};

/**
 * 0.6.4 J3b — evaluate a count descriptor against an explicit list of cards.
 *
 * 0.7.19 — the body moved to statics.js's `countMatching`, which is THE one
 * matcher. The local copy singularised the noun at PARSE time with a naive
 * rule, so "Elves" became "elve" and "Zombies" became "zomby": nouns that
 * match no type line, a confident FALSE ZERO on any tribe whose plural is not
 * a bare -s. It also read the PRINTED type line, so a permanent whose type the
 * statics layer changed was counted as what it used to be.
 */
export const countXPermanents = (descriptor, battlefield) =>
  countMatching(battlefield || [], descriptor);

/**
 * 0.7.19 — the closed X-DEFINITION vocabulary: a "where X is <definition>"
 * tail -> a tagged descriptor, or null (refuse).
 *
 * A superset of parseXCount, which stays untouched for its existing damage-atom
 * consumers. Same contract as AFFINITY_COUNTERS and parseCdaStats: a definition
 * this cannot express returns null and the atom refuses, rather than being
 * served with a number invented from a phrase nobody read. A bare X with no
 * definition and no spell-{X} context has NO default — 0.6.2 already paid for
 * a NaN amount the applier's own guard swallowed.
 */
// EDHREC cluster 139 — the casualty ledger's count: "creature destroyed this
// way" (Fumigate), "nontoken creature destroyed this way" (Blood Money),
// "permanent destroyed this way" (Bane of Progress), "permanent put into a
// graveyard this way" (Terastodon). Deliberately NOT in parseXDescriptor's
// shared vocabulary: only the four "for each" templates below read it, and a
// post-pass in parseEffectAtoms binds each reader to the removal before it in
// the same ability (or refuses the sentence). A count read anywhere else
// would parse and then find no ledger.
export const CASUALTY_X_KINDS = new Set(['casualties', 'casualtyStat']);
export const casualtyCountOf = (definition) => {
  const m = String(definition || '').trim().replace(/\.$/, '')
    .match(/^(nontoken )?(noncreature permanent|creature|permanent|artifact|enchantment|land|planeswalker)s? (destroyed|exiled|sacrificed|put into a graveyard) this way$/i);
  if (!m) return null;
  const noun = m[2].toLowerCase(), verb = m[3].toLowerCase();
  return { kind: 'casualties',
    ...(verb === 'put into a graveyard' ? { zone: 'graveyard' } : { verb: { destroyed: 'destroy', exiled: 'exile', sacrificed: 'sacrifice' }[verb] }),
    types: [noun === 'noncreature permanent' ? 'permanent' : noun],
    ...(noun === 'noncreature permanent' ? { notTypes: ['creature'] } : {}),
    ...(m[1] ? { nontoken: true } : {}) };
};

export const parseXDescriptor = (definition) => {
  const t = String(definition || '').trim();
  // EDHREC cluster 149 — "half the number of Zombies you control, rounded
  // down" (Endless Ranks of the Dead): this vocabulary's own size, halved.
  const halved = t.match(/^half (.+?), rounded (up|down)$/i);
  if (halved) {
    const of = parseXDescriptor(halved[1]);
    return of ? { kind: 'half', of, round: halved[2].toLowerCase() } : null;
  }
  if (/^(?:the number of )?opponents(?: you have)?$/i.test(t)) return { kind: 'opponents' };
  const powerCount = t.match(/^(?:the number of )?creatures? you control with power (\d+) or (greater|less)$/i);
  if (powerCount) return /^less$/i.test(powerCount[2]) ? { kind: 'creaturesWithPower', max: Number(powerCount[1]) } : { kind: 'creaturesWithPower', min: Number(powerCount[1]) };
  // 0.7.19 — the ZONE-COUNT half of this vocabulary is statics.js's
  // `parseCountPhrase`, which the CDA parser also calls. There is exactly one
  // list of countable phrases in the engine, and it is that one; the kinds
  // below are the descriptors that are not counts at all (a mana value, a
  // counter tally, a power) and stay here.
  const counted = parseCountPhrase(t);
  if (counted) return counted;
  if (/^that spell['’]s mana value$/i.test(t)) return { kind: 'subjectMv' };
  // 0.8.0 S10 — "on The One Ring": older templating names the card itself.
  // The name is carried on the descriptor and checked against the SOURCE at
  // resolution; a name that is not the source's refuses (it would be some
  // other permanent's tally, which this descriptor cannot read).
  const selfCounters = /^the number of ([\w+/-]+) counters on (?:(this creature|this permanent|this artifact|this enchantment|this land|it)|([A-Z][\w' ,-]*?))$/.exec(t);
  if (selfCounters) return { kind: 'selfCounters', counterType: selfCounters[1], ...(selfCounters[3] ? { on: selfCounters[3].trim() } : {}) };
  // EDHREC cluster 137 — the "for each" forms of the same tally: "for each
  // +1/+1 counter on this creature" (Mycoloth), "for each muster counter on
  // this enchantment" (Assemble the Legion), and "for each counter on it" of
  // any kind.
  const eachCounter = /^(?:an? )?(?:([\w+/-]+) )?counter on (?:(this creature|this permanent|this artifact|this enchantment|this land|it)|([A-Z][\w' ,-]*?))$/.exec(t);
  if (eachCounter) return { kind: 'selfCounters', counterType: eachCounter[1] || '*', ...(eachCounter[3] ? { on: eachCounter[3].trim() } : {}) };
  if (/^its power$/i.test(t)) return { kind: 'selfPower' };
  // "this creature's power" (Ouroboroid), "Halana and Alena's power": the
  // source's own power; a name that is not the source's refuses.
  if (/^this creature['’]s power$/i.test(t)) return { kind: 'selfPower' };
  const namedPower = /^([A-Z][\w' ,-]*?)['’]s power$/.exec(t);
  if (namedPower) return { kind: 'selfPower', on: namedPower[1].trim() };
  if (/^(?:the number of )?cards? you['’]ve drawn this turn$/i.test(t)) return { kind: 'drawsThisTurn' };
  if (/^the number of tokens you['’]ve created this turn$|^the number of tokens you created this turn$/i.test(t)) return { kind: 'tokensCreatedThisTurn' };
  // EDHREC cluster 118 — the fogs that pay for themselves: "the number of
  // creatures attacking you" (Arachnogenesis) and "the number of attacking
  // creatures" (Galadhrim Ambush), read when the spell resolves.
  if (/^(?:the number of )?creatures attacking you$/i.test(t)) return { kind: 'creaturesAttackingYou' };
  if (/^(?:the number of )?attacking creatures$/i.test(t)) return { kind: 'attackingCreatures' };
  if (/^that (?:artifact|creature|permanent)['’]s mana value$/i.test(t)) return { kind: 'targetMv' };
  // EDHREC — Aetherflux Reservoir: "for each spell you've cast this turn".
  // The per-turn tally pushSpellToStack keeps, read for the listener's own
  // seat; at a cast trigger it already counts the spell whose cast fired it.
  if (/^spells? you['’]ve cast this turn$/i.test(t)) return { kind: 'spellsCastThisTurn' };
  // EDHREC — the sizes the board or the paid cost define: "the sacrificed
  // creature's power" (Greater Good, Altar of Dementia — read off the paid
  // record, which carries the power as it was at payment), "the greatest
  // toughness among creatures you control" (Last March of the Ents),
  // "creature(s) you control with a +1/+1 counter on it" (Inspiring Call).
  if (/^the sacrificed creature['’]s power$/i.test(t)) return { kind: 'costPaid.sacrificedPower' };
  // EDHREC cluster 140 — its toughness (Momentous Fall) and mana value
  // (Sacrifice's mana), a creature's or an artifact's (Oswald Fiddlebender).
  if (/^the sacrificed (?:creature|artifact|permanent)['’]s toughness$/i.test(t)) return { kind: 'costPaid.sacrificedToughness' };
  if (/^the sacrificed (?:creature|artifact|permanent)['’]s mana value$/i.test(t)) return { kind: 'costPaid.sacrificedMv' };
  const greatest = t.match(/^(?:the )?greatest (power|toughness) among creatures you control$/i);
  if (greatest) return { kind: 'greatestStat', stat: greatest[1].toLowerCase() };
  const withCounter = t.match(/^creatures? you control with an? ([\w+/-]+) counter on (?:it|them)$/i);
  if (withCounter) return { kind: 'creaturesWithCounter', counterType: withCounter[1] };
  return null;
};

// EDHREC cluster 137 — a target pump-and-grant sized by X: "gains <keywords>
// and gets +X/+X …, where X is <def>" or "… gets +1/+0 for each <count>".
// "that creature's power" is the target's (template-local, never the shared
// vocabulary); a fixed half stays a number.
const targetPumpGrantX = (targetPhrase, keywordText, powerText, toughnessText, where, forEach) => {
  const parsed = parseKeywordList(keywordText);
  if (!parsed || parsed.protection?.includes('chosen')) return { kind: 'unparsed' };
  const xFrom = where ? (/^that creature['’]s power$/i.test(where) ? { kind: 'targetPower' } : parseXDescriptor(where))
    : forEach ? parseXDescriptor(forEach) : null;
  const half = text => /X/i.test(text) ? { value: 'X', sign: text[0] === '-' ? -1 : 1 } : forEach && Number(text) ? { value: 'X', sign: Number(text) } : { value: Number(text) };
  const power = half(powerText), toughness = half(toughnessText);
  const sized = power.value === 'X' || toughness.value === 'X';
  if (sized && !xFrom) return { kind: 'unparsed' };
  const another = /^another\b/i.test(targetPhrase), own = /you control$/i.test(targetPhrase);
  return { kind: 'targetPumpGrant', target: `${another ? 'another ' : ''}creature${own ? ' you control' : ''}`,
    power: power.value, toughness: toughness.value,
    ...(sized ? { xFrom, ...(power.sign !== undefined ? { powerSign: power.sign } : {}), ...(toughness.sign !== undefined ? { toughnessSign: toughness.sign } : {}) } : {}),
    keywords: parsed.keywords, protection: parsed.protection };
};

/**
 * 0.7.19 — THE one resolver every X-carrying emitter and the toMutations
 * pre-scan read. Returns a finite number, or null meaning "not knowable here".
 * Null is a real answer: the caller must refuse the WHOLE ability (never half
 * of it — the Hoard-Smelter lesson at the unparsed-sibling guard), and a
 * RESOLVED zero is a deliberate nothing, not a refusal.
 */
/**
 * 0.8.0 S10 — does a phrase name the source card? Its printed name, the
 * short name a legendary is referred to by ("Kagemaro" for "Kagemaro, First
 * to Suffer"), or the self words newer templating uses.
 */
/**
 * 0.8.3 S15 — a clone's entry replacement, or null.
 *   "You may have Phyrexian Metamorph enter the battlefield as a copy of any
 *    artifact or creature on the battlefield, except it's an artifact in
 *    addition to its other types."
 *   "You may have this creature enter as a copy of any creature on the
 *    battlefield with flying, except it's a Bird in addition to its other
 *    types."                                                     (Mockingbird)
 *   "… enter tapped as a copy of another creature, except …"   (Callidus Assassin)
 *   "… as a copy of a creature or planeswalker you control, except it enters
 *    with an additional +1/+1 counter on it if it's a creature, … and it
 *    isn't legendary if that permanent is legendary."          (Spark Double)
 * Every "except" rider must be in the vocabulary or the whole sentence
 * refuses.
 *
 * 0.8.4 S16 — and the UNTIL-END-OF-TURN form:
 *   "As this artifact enters, you may have it become a copy of any creature
 *    on the battlefield until end of turn, except it has haste." (Cursed Mirror)
 * Same choice, same entry funnel, but the copy is a durational effect:
 * `untilEndOfTurn` makes applyCloneOnto stamp the printed values as
 * `original*` for stripUntilEndOfTurn to restore at cleanup, and `keywords`
 * ("it has haste") is written into the copy's text for exactly that long.
 */
export const cloneShapeOf = (card) => {
  const text = String(card?.rulesText || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
  const short = String(card?.name || '').split(',')[0].trim();
  const subject = `(?:this creature|this artifact|this enchantment|this permanent|this land${short ? `|${short.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}` : ''})`;
  // EDHREC cluster 117 — "any nonland permanent" (Clever Impersonator).
  const FILTER = '((?:artifact or |nontoken |non-?legendary )?creature(?: or planeswalker)?|artifact or creature|artifact|creature|enchantment|land|nonland permanent)';
  const copyTrigger = text.match(new RegExp(`\\byou may have ${subject} enter(?: the battlefield)? tapped as a copy of any creature on the battlefield, except it has "(When this creature enters(?: the battlefield)?, destroy up to one other target creature with the same name as this creature\\.)"\\.?$`, 'i'));
  if(copyTrigger)return {tapped:true,another:false,filter:'creature',scope:'any',flyingOnly:false,
    addTypes:[],nonLegendary:false,extraCounter:null,untilEndOfTurn:false,keywords:[],addedAbilities:[copyTrigger[1]]};
  const enter = text.match(new RegExp(
    `\\byou may have ${subject} enter(?: the battlefield)?( tapped)? as a copy of (any|a|an|another) ${FILTER}( you control| on the battlefield)?( with flying)?( with mana value less than or equal to the amount of mana spent to cast this creature)?(?:, except ((?:[^".]|"[^"]*")+?))?(?:\\.|$)`, 'i'));
  const temp = enter ? null : text.match(new RegExp(
    `\\bas ${subject} enters(?: the battlefield)?, you may have it become a copy of (any|a|an|another) ${FILTER}( you control| on the battlefield)?( with flying)? until end of turn(?:, except (.+?))?(?:\\.|$)`, 'i'));
  const m = enter || temp;
  if (!m) return null;
  const [tapped, article, filter, scope, flying, riderText, maxManaSpent] = enter
    ? [m[1], m[2], m[3], m[4], m[5], m[7], m[6]]
    : [null, m[1], m[2], m[3], m[4], m[5]];
  const shape = {
    tapped: !!tapped,
    another: /^another$/i.test(article),
    filter: filter.toLowerCase(),
    scope: /you control/i.test(scope || '') ? 'own' : 'any',
    flyingOnly: !!flying,
    ...(maxManaSpent ? {maxManaSpent:true} : {}),
    addTypes: [], nonLegendary: false, extraCounter: null,
    untilEndOfTurn: !!temp, keywords: []
  };
  if (riderText) {
    // EDHREC cluster 117 — a quoted ability keeps its own commas and "and"s
    // (Phantasmal Image: `it has "When this creature becomes the target of a
    // spell or ability, sacrifice it."`): quotes are set aside while the
    // rider list is split.
    const quotes = [];
    const masked = riderText.replace(/"[^"]*"/g, q => `⟦${quotes.push(q) - 1}⟧`);
    const riders = masked.split(/,\s*(?:and\s+)?|\s+and\s+/).map(r => r.trim().replace(/⟦(\d+)⟧/g, (_, i) => quotes[Number(i)])).filter(Boolean);
    for (const r of riders) {
      // "it's a Shapeshifter Rogue in addition to its other types" (Glasspool
      // Mimic): each capitalised word is a type the copy adds.
      const added = r.match(/^it'?s an? ([A-Z][\w-]*(?: [A-Z][\w-]*)*) in addition to its other types$/i);
      if (added) { shape.addTypes.push(...added[1].split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1))); continue; }
      const quoted = r.match(/^it has "([^"]+)"$/i);
      if (quoted && quotedAbilityServed(quoted[1])) { shape.addedAbilities = [...(shape.addedAbilities || []), quoted[1].trim()]; continue; }
      if (/^it isn'?t legendary(?: if that (?:permanent|creature) is legendary)?$/i.test(r)) { shape.nonLegendary = true; continue; }
      if (/^it enters with an additional \+1\/\+1 counter on it(?: if it'?s a creature)?$/i.test(r)) { shape.extraCounter = '+1/+1'; continue; }
      if (/^it enters with an additional loyalty counter on it(?: if it'?s a planeswalker)?$/i.test(r)) continue; // planeswalkers are not copied here
      // 0.8.4 S16 — "it has haste": a keyword list, in the grantable
      // vocabulary or the whole sentence refuses (protection is a colour
      // choice this copy cannot carry).
      const has = r.match(/^it has (.+)$/i);
      const kws = has ? parseKeywordList(has[1]) : null;
      if (kws && kws.keywords.length > 0 && !(kws.protection && kws.protection.length)) { shape.keywords.push(...kws.keywords); continue; }
      return null;
    }
  }
  return shape;
};

export const namesCard = (phrase, card) => {
  const p = String(phrase || '').trim().toLowerCase().replace(/[‘’]/g, "'");
  if (!p) return false;
  if (/^(?:this (?:creature|permanent|artifact|enchantment|land|saga)|it)$/.test(p)) return true;
  // EDHREC cluster 131 — a legendary card's text uses its first name: "Samwise"
  // for Samwise the Stouthearted, "Galadriel" for Galadriel of Lothlórien.
  // Cluster 138 — the rule lives in cardNames.js, shared with the statics.
  return selfNamesOf(card).some(name => name.toLowerCase() === p);
};

export const resolveXAmount = (xFrom, { state = null, controller = 'player', sourceCard = null, targetId = null, subject = null, costPaid = null, subjectSide = null, xValue = null, casualties = null, eventAmount = null } = {}) => {
  switch (xFrom?.kind) {
    // EDHREC cluster 141 — "that much" / "that many": the number the firing
    // event carried (engine/eventAmount.js). No event, no number.
    case 'eventAmount':
      return Number.isFinite(eventAmount) && eventAmount >= 0 ? eventAmount : null;
    case 'opponents':
      return state ? opponentsOf(state, controller).length : null;
    case 'creaturesWithPower': {
      if (!state) return null;
      const statics = computeStatics(state);
      return (state[zoneKey(controller, 'Battlefield')] || [])
        .filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)))
        .filter(c => { const power = effectiveStats(state, c).power; return xFrom.max !== undefined ? power <= xFrom.max : power >= xFrom.min; }).length;
    }
    case 'spellX': {
      const x = Number(sourceCard?.xValue);
      return Number.isFinite(x) ? Math.max(0, x) : null;
    }
    case 'activationX':
      return Number.isSafeInteger(xValue) && xValue >= 0 ? xValue : null;
    case 'entryX':
      return Number.isSafeInteger(sourceCard?.entryX) && sourceCard.entryX >= 0 ? sourceCard.entryX : 0;
    // 0.7.19 — every zone count, through the one evaluator statics.js's CDA
    // stamp also calls. `subjectSide` is the player the ATOM addresses, which
    // only the emitter knows ("for each card in THEIR graveyard"); without one
    // a subject-scoped count returns null and the whole ability refuses, which
    // is the narrow direction.
    case 'count':
      return evaluateCount(xFrom, state, controller, { subjectSide, selfId: sourceCard?.instanceId ?? null,
        statics: xFrom.zone==='battlefield'||xFrom.qualifiers||['sum','attachedToCreature','greatestMv'].includes(xFrom.metric) ? computeStatics(state) : null });
    case 'subjectMv':
      // An {X} spell's printed cmc excludes its chosen X; the cast subject
      // carries xValue when the cast flow stamped one. A subject without it is
      // the accepted approximation, documented in the 0.7.19 plan.
      return subject ? (Number(subject.cmc) || 0) + (Number(subject.xValue) || 0) : null;
    case 'selfCounters': {
      if (xFrom.on && !namesCard(xFrom.on, sourceCard)) return null;
      // Read LIVE when the board is here: the compiled source is a snapshot
      // from cast or trigger time, and counters move between the two.
      const live = state
        ? allOf(state, 'Battlefield').find(c => c.instanceId === sourceCard?.instanceId)
        : null;
      const tally = card => xFrom.counterType === '*'
        ? Object.values(normalizeCounters(card)).reduce((n, v) => n + (Number(v) > 0 ? Number(v) : 0), 0)
        : normalizeCounters(card)[xFrom.counterType] || 0;
      if (live) return tally(live);
      // The departing copy keeps its counters by design (the freshOnEntry
      // comment in mutations.js): Chasm Skulker counts what it died with.
      return sourceCard ? tally(sourceCard) : null;
    }
    case 'selfPower': {
      if (!state || !sourceCard) return null;
      if (xFrom.on && !namesCard(xFrom.on, sourceCard)) return null;
      const onField = allOf(state, 'Battlefield').find(c => c.instanceId === sourceCard.instanceId);
      // EDHREC cluster 137 — a source that has left is read as it last
      // existed on the battlefield (CR 608.2h): the power stamped as it left,
      // anthems and equipment included (Elenda's Vampires).
      if (!onField && Number.isFinite(sourceCard.lastKnownPower)) return Math.max(0, sourceCard.lastKnownPower);
      const live = onField || sourceCard;
      const p = effectiveStats(state, live).power;
      return Number.isFinite(p) ? Math.max(0, p) : null;
    }
    case 'attackingCreatures':
    case 'creaturesAttackingYou': {
      if (!state) return null;
      const statics = computeStatics(state);
      return seatsOf(state).flatMap(seat => (state[zoneKey(seat, 'Battlefield')] || []).map(card => ({ card, seat })))
        .filter(({ card, seat }) => card.attacking && !card.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(card, statics)) &&
          (xFrom.kind === 'attackingCreatures' || card.attackingPlayer === controller ||
            // an unstamped attacker at two seats attacks the sole opponent
            (!card.attackingPlayer && !card.attackingWalkerId && opponentsOf(state, seat).length === 1 && opponentsOf(state, seat)[0] === controller)))
        .length;
    }
    case 'targetMv': {
      if (!state || !targetId) return null;
      const found = allOf(state, 'Battlefield')
        .find(c => c.instanceId === targetId);
      if (!found) return null;
      const mv = found.cmc ?? found.manaValue ?? found.convertedManaCost;
      return typeof mv === 'number' && Number.isFinite(mv) ? mv : null;
    }
    // EDHREC cluster 137 — the per-turn tallies gameEngine keeps per seat
    // (reset at the turn wrap; an unseeded board reads 0, as drawCard does).
    case 'drawsThisTurn':
      return state ? (state.drawsThisTurn?.[controller] || 0) : null;
    case 'tokensCreatedThisTurn':
      return state ? (state.tokensCreatedThisTurn?.[controller] || 0) : null;
    // Template-local sizes (never from parseXDescriptor): the power of the
    // atom's own subject ("counters equal to its power" on the entering
    // creature) and of its target ("+X/+X, where X is that creature's
    // power"), live; a negative power sizes nothing (CR 107.1b).
    case 'subjectPower':
    case 'targetPower': {
      const id = xFrom.kind === 'targetPower' ? targetId : subject?.instanceId;
      if (!state || !id) return null;
      // The subject as it last existed when it has already gone (the
      // source's own power does the same); a target that has gone is no
      // target at all.
      const onField = allOf(state, 'Battlefield').find(c => c.instanceId === id);
      if (!onField && xFrom.kind === 'subjectPower' && Number.isFinite(subject?.lastKnownPower)) return Math.max(0, subject.lastKnownPower);
      const live = onField || (xFrom.kind === 'subjectPower' ? subject : null);
      if (!live) return null;
      const p = effectiveStats(state, live).power;
      return Number.isFinite(p) ? Math.max(0, p) : null;
    }
    case 'spellsCastThisTurn':
      // Null without the tally (a board that never seeded it) rather than a
      // guessed zero: the ability refuses whole, which is the narrow answer.
      return state?.spellsCastThisTurn ? (state.spellsCastThisTurn[controller]?.all || 0) : null;
    case 'costPaid.sacrificed':
      return costPaid ? (costPaid.sacrificed || []).length : null;
    // EDHREC — the paid record's power, recorded at payment (abilityCosts);
    // an older record without it refuses rather than reading zero.
    case 'costPaid.sacrificedPower': {
      if (!costPaid) return null;
      const gone = costPaid.sacrificed || [];
      if (!gone.length || gone.some(s => !Number.isFinite(s.power))) return null;
      return gone.reduce((n, s) => n + Math.max(0, s.power), 0);
    }
    // EDHREC cluster 140 — the same record's toughness and mana value.
    case 'costPaid.sacrificedToughness': {
      if (!costPaid) return null;
      const gone = costPaid.sacrificed || [];
      if (!gone.length || gone.some(s => !Number.isFinite(s.toughness))) return null;
      return gone.reduce((n, s) => n + Math.max(0, s.toughness), 0);
    }
    case 'costPaid.sacrificedMv': {
      if (!costPaid) return null;
      const gone = costPaid.sacrificed || [];
      const mv = s => Number(s.manaValue ?? s.cmc);
      if (!gone.length || gone.some(s => !Number.isFinite(mv(s)))) return null;
      return gone.reduce((n, s) => n + Math.max(0, mv(s)), 0);
    }
    case 'greatestStat': {
      if (!state) return null;
      return (state[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || [])
        .filter(c => !c.phasedOut && /creature/i.test(effectiveTypeLine(c, computeStatics(state))))
        .reduce((best, c) => { const v = effectiveStats(state, c)[xFrom.stat]; return Number.isFinite(v) ? Math.max(best, v) : best; }, 0);
    }
    case 'creaturesWithCounter':
      return state ? (state[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || [])
        .filter(c => !c.phasedOut && /creature/i.test(effectiveTypeLine(c, computeStatics(state))) && (normalizeCounters(c)[xFrom.counterType] || 0) > 0).length : null;
    // EDHREC — the source's OWN X: a permanent's entry X (The Meathook
    // Massacre's "each creature gets -X/-X" on its own entry trigger) or a
    // spell's chosen X.
    case 'ownX': {
      if (Number.isSafeInteger(sourceCard?.entryX)) return Math.max(0, sourceCard.entryX);
      const x = Number(sourceCard?.xValue);
      return Number.isFinite(x) ? Math.max(0, x) : null;
    }
    case 'costPaid.tapped':
      return costPaid ? (costPaid.tapped || []).length : null;
    // EDHREC cluster 139 — the casualty ledger: "for each creature destroyed
    // this way" counts what the bound removal actually took; "its toughness"
    // after "If a creature is destroyed this way" is that creature's as it
    // last existed. No ledger (a read outside its batch) is no number.
    // EDHREC cluster 149 — HALF of another size, rounded as printed ("half
    // your life, rounded up", "half their library, rounded down", "half the
    // number of Zombies you control"). Half of nothing is nothing; a size this
    // vocabulary cannot read is no number.
    case 'half': {
      const n = resolveXAmount(xFrom.of, { state, controller, sourceCard, targetId, subject, costPaid, subjectSide, xValue, casualties, eventAmount });
      if (!Number.isFinite(n)) return null;
      const whole = Math.max(0, n);
      return xFrom.round === 'up' ? Math.ceil(whole / 2) : Math.floor(whole / 2);
    }
    // …and the two sizes it halves: a PLAYER's life total and library, the
    // player the atom addresses (`subjectSide`), else the controller.
    case 'playerLife': {
      const seat = subjectSide ?? controller;
      const life = Number(state?.[zoneKey(asSeat(seat, 'ai'), 'Life')]);
      return state && Number.isFinite(life) ? Math.max(0, life) : null;
    }
    case 'librarySize': {
      const seat = subjectSide ?? controller;
      return state ? (state[zoneKey(asSeat(seat, 'ai'), 'Library')] || []).length : null;
    }
    case 'casualties':
      return Array.isArray(casualties) ? casualtiesFor(casualties, xFrom).length : null;
    case 'casualtyStat': {
      if (!Array.isArray(casualties)) return null;
      const hit = casualtiesFor(casualties, xFrom);
      return hit.length ? Math.max(0, hit.reduce((n, r) => n + (Number(r[xFrom.stat]) || 0), 0)) : 0;
    }
    default:
      return null;
  }
};

/**
 * 0.7.19 — does this ability's COST list carry a count the controller sizes
 * ("Sacrifice X Treasures", "Tap X untapped creatures you control")? One
 * answer shared by the engine and coverage-report's probe, so the report can
 * supply a costPaid exactly where the game would, and nowhere else.
 */
export const hasVariableCountCost = (ability) =>
  (ability?.costs || []).some(c => c.count === 'X' || c.amount === 'X');


/**
 * Strip parenthetical reminder text.
 *
 * A line that is *entirely* parenthesised is usually NOT reminder text at all —
 * that is how Scryfall prints a land's real mana ability, "({T}: Add {B} or
 * {G}.)" — so it is unwrapped rather than dropped.
 *
 * 0.6.7 M1 — but sometimes it genuinely is reminder text, and unwrapping it made
 * the compiler mint an ability out of a sentence that CR 207.2 says has no rules
 * meaning at all. Measured across the seven presets: THIRTEEN distinct
 * wholly-parenthesised lines, and the split is total.
 *
 *   eleven  "{T}: Add {B} or {G}."     real mana abilities, every basic and dual
 *   two     "Gain the next level as a sorcery to add its ability."   (Class)
 *           "As this Saga enters and after your draw step, add a lore counter.
 *            Sacrifice after III."                                  (Saga)
 *
 * The discriminator is what an ability printed this way always has and reminder
 * text never does: a cost separator or a mana symbol. It is deliberately the
 * CONSERVATIVE test — anything ability-shaped is kept — because the two error
 * directions are not equal. A reminder wrongly kept is one dead row in a
 * measure; a real ability wrongly dropped is a card that silently does less.
 *
 * This matters more since 0.6.5: both of those sentences describe machinery the
 * engine now IMPLEMENTS (K3's levels, K4's lore counters), so counting them as
 * abilities the card fails to execute was doubly wrong — and the enactor was
 * being handed "Gain the next level as a sorcery" as something to resolve.
 */
const REMINDER_ONLY = (inner) => !/:/.test(inner) && !/\{[^}]+\}/.test(inner) ||
  /^This land isn't a spell, it's affected by summoning sickness, and it has "\{T\}: Add \{[WUBRG]\}\."$/i.test(inner.trim()) ||
  // EDHREC cluster 130 — "({C} represents colorless mana.)" (Warping Wail).
  /^\{C\} represents colorless mana\.?$/i.test(inner.trim());

export const stripReminder = (line) => {
  const trimmed = String(line || '').trim();
  const whole = trimmed.match(/^\((.*)\)$/s);
  if (whole && !whole[1].includes('(')) {
    return REMINDER_ONLY(whole[1]) ? '' : whole[1].trim();
  }
  return trimmed.replace(/\s*\([^()]*\)/g, '').trim();
};

// A keyword cost sitting at the end of a line, after another sentence:
// "Equipped creature gets +3/+3 and has trample. Equip {2}." Scryfall puts
// these on their own line, but the local card database and pasted decklists
// often collapse them, so we peel them off rather than lose the ability.
const TRAILING_KEYWORD_COST_RE =
  /\.\s+((?:equip|cycling|transmute|flashback|reconfigure|fortify|unearth|embalm|eternalize)\s*[—-]?\s*(?:\{[^}]+\}\s*)+|crew \d+)\.?\s*$/i;

/**
 * Split oracle text into one clause per ability. Newlines are the oracle's
 * own ability separator, so we trust them and do not split further — an
 * activated ability's effect is frequently several sentences — except to peel
 * a trailing keyword cost off a collapsed line.
 */
export const splitClauses = (rulesText) => {
  const out = [];
  String(rulesText || '').split(/\n+/).map(stripReminder).filter(Boolean).forEach(line => {
    let rest = line;
    const peeled = [];
    let m;
    while ((m = rest.match(TRAILING_KEYWORD_COST_RE)) !== null) {
      peeled.unshift(m[1].trim());
      rest = rest.slice(0, m.index + 1).trim();
    }
    if (rest) out.push(rest);
    out.push(...peeled);
  });
  return out;
};

// ---------------------------------------------------------------------------
// Cost parsing — left of the colon only
// ---------------------------------------------------------------------------

/**
 * Parse one comma-separated cost segment into an atom, or null if the segment
 * is not a cost. Returning null is what stops prose from being read as a cost.
 */
const parseCostSegment = (segment, card) => {
  const seg = String(segment || '').trim();
  if (!seg) return null;
  const lower = seg.toLowerCase();

  // A run of mana symbols, possibly including {T}/{Q} without a comma.
  if (/^(\{[^}]+\}\s*)+$/.test(seg)) {
    const symbols = seg.match(/\{[^}]+\}/g) || [];
    const atoms = [];
    const manaSymbols = [];
    symbols.forEach(sym => {
      const inner = sym.slice(1, -1).toUpperCase();
      if (inner === 'T') atoms.push({ kind: 'tap' });
      else if (inner === 'Q') atoms.push({ kind: 'untap' });
      else if (inner === 'E') atoms.push({ kind: 'energy', amount: 1 });
      else manaSymbols.push(sym);
    });
    if (manaSymbols.length > 0) {
      atoms.unshift({ kind: 'mana', cost: parseManaCost(manaSymbols.join('')) });
    }
    return atoms.length > 0 ? atoms : null;
  }

  if(/^pay life equal to the number of colors in your commanders['’] color identity$/i.test(lower))return [{kind:'life',amount:'commanderColors'}];

  // Pay N life
  let m = lower.match(new RegExp(`^pay ${COUNT_RE} life$`, 'i'));
  if (m) {
    const n = toCount(m[1]);
    return n === null ? null : [{ kind: 'life', amount: n }];
  }

  // Sacrifice <this> / Sacrifice N <filter>
  m = seg.match(new RegExp(`^sacrifice (?:${COUNT_RE} )?(.+)$`, 'i'));
  if (m) {
    const filter = m[2].trim();
    // EDHREC cluster 131 — a legendary's short name is itself too ("Sacrifice
    // Boromir", Boromir, Warden of the Tower).
    const self = filter.toLowerCase() === name(card).toLowerCase() || namesCard(filter, card) ||
      /^(this|it)\b/i.test(filter) ||
      filter.toLowerCase() === 'this permanent' ||
      filter.toLowerCase() === 'this creature';
    return [{
      kind: 'sacrifice',
      self,
      count: toCount(m[1]) ?? 1,
      filter: self ? null : filter
    }];
  }

  // Discard N card(s) / Discard your hand
  m = lower.match(new RegExp(`^discard ${COUNT_RE} cards?$`, 'i'));
  if (m) {
    const n = toCount(m[1]);
    return n === null ? null : [{ kind: 'discard', amount: n }];
  }
  if (/^discard your hand$/i.test(lower)) return [{ kind: 'discard', amount: 'hand' }];
  // EDHREC cluster 151 — a typed discard cost (Fauna Shaman's "Discard a
  // creature card"): the pick is limited to that type (abilityCosts.js).
  m = lower.match(/^discard an? (creature|land|artifact|enchantment|instant|sorcery|planeswalker) card$/i);
  if (m) return [{ kind: 'discard', amount: 1, filter: m[1].toLowerCase() }];

  // Remove N <type> counter(s) from ~
  m = seg.match(new RegExp(`^remove ${COUNT_RE} ([\\w+/-]+) counters? from (.+)$`, 'i'));
  if (m) {
    const n = toCount(m[1]);
    return n === null ? null : [{ kind: 'removeCounter', counterType: m[2], amount: n, from: m[3].trim() }];
  }

  // Exile <filter> from your graveyard
  m = seg.match(/^exile (.+?) from your graveyard$/i);
  if (m) {
    const bound = m[1].match(/^(?:an? )?(artifact|creature) card with mana value X$/i);
    return [{ kind: 'exile', zone: 'graveyard', filter: bound ? bound[1].toLowerCase() : m[1].trim(), ...(bound ? { manaValueX: true } : {}) }];
  }

  // EDHREC — the HAND costs. "Discard this card" (Channel's cost on the five
  // legendary lands) is the self-discard cycling already pays; "Exile this
  // card from your hand" (Simian and Elvish Spirit Guide) is a self-exile
  // paid from the hand — the applier finds the card there. Either decides
  // the ability's zone (activationZone 'hand') in the activated builder.
  if (/^discard this card$/i.test(seg)) return [{ kind: 'discard', self: true, amount: 1 }];
  if (/^exile this card from your hand$/i.test(seg)) return [{ kind: 'exileSelf', zone: 'hand' }];

  // 0.7.19 — "Exile this land" as a COST (Underdark Rift). parseCostAtoms is
  // all-or-nothing, so this one unreadable segment kept the WHOLE line out of
  // the activated branch: the colon never split, the roll and its consequence
  // compiled as two unparsed spell atoms, and the land had no ability at all.
  //
  // SELF only. "Exile a creature you control" is a different cost with a
  // different payer (a picker, candidatesFor, a needs slot) and reading it as
  // this one would exile the source instead of what the player chose.
  //
  // The effect and activation restrictions are classified separately. A
  // recognized exile cost alone does not establish support for the effect.
  m = seg.match(/^exile (this (?:land|artifact|creature|permanent|enchantment)|~)$/i);
  if (m) return [{ kind: 'exileSelf' }];
  // EDHREC cluster 64 — a legendary permanent's short name ("Exile Balthor"
  // on Balthor the Defiled): the part before the comma or the "the".
  const short = /\blegendary\b/i.test(card?.typeLine || '') ? name(card).split(',')[0].split(/\s+the\s+/i)[0].trim() : '';
  if (name(card) && (seg.toLowerCase() === `exile ${name(card).toLowerCase()}` || (short && seg.toLowerCase() === `exile ${short.toLowerCase()}`))) {
    return [{ kind: 'exileSelf' }];
  }

  // Tap N untapped <filter> you control  (Lathril's second cost)
  m = seg.match(new RegExp(`^tap ${COUNT_RE} untapped (.+?) you control$`, 'i'));
  if (m) {
    const n = toCount(m[1]);
    // 0.7.4 review refused the 'X' count because no consumer could handle
    // one; 0.7.19 taught all three — validateCosts requires at least one
    // candidate explicitly, costNeeds marks the need `variable` so the
    // modal's ready check accepts any count from `min` up, and
    // autoCostChoices pays with everything (Belisarius Cawl's "Tap X
    // untapped creatures you control"). payNonManaCosts records the tapped
    // ids so an effect sized by the payment can read X back.
    return n === null ? null : [{ kind: 'tapOther', amount: n, filter: m[2].trim() }];
  }

  // Return <filter> you control to its owner's hand
  m = seg.match(/^return (.+?) you control to (?:its|their) owner'?s? hand$/i);
  if (m) return [{ kind: 'returnToHand', filter: m[1].trim() }];

  return null;
};

/**
 * Parse a full cost list. Returns null unless EVERY segment is a cost atom.
 * This all-or-nothing rule is what prevents prose containing a colon from
 * being misread as an activated ability.
 */
export const parseCostAtoms = (left, card) => {
  const segments = String(left || '').split(',').map(s => s.trim()).filter(Boolean);
  if (segments.length === 0) return null;
  const atoms = [];
  for (const segment of segments) {
    const parsed = parseCostSegment(segment, card);
    if (!parsed) return null;
    atoms.push(...parsed);
  }
  return atoms;
};

// ---------------------------------------------------------------------------
// Effect parsing
// ---------------------------------------------------------------------------

const COLOR_WORDS = ['white', 'blue', 'black', 'red', 'green', 'colorless', 'multicolored'];
const TOKEN_NOISE = ['artifact', 'creature', 'enchantment', 'legendary', 'token', 'tokens', 'and'];

// Riders the CREATE_TOKEN applier cannot honour. A token clause carrying one
// of these must NOT be compiled — the enactor's guess beats our wrong one.
// Covers "that are tapped and attacking" (Hero of Bladehold), "a token that's
// a copy of" (Scute Swarm), and "instead" (mode-switching clauses).
const TOKEN_RIDERS = /\bthat(?:'s| are| is)\b|\bcopy of\b|\binstead\b|\btapped\b|\battacking\b/i;
// A second, different token in the same sentence ("… token with deathtouch
// and a 3/3 … token with lifelink" — Wurmcoil Engine).
const TOKEN_SECOND = /\band\s+(?:a|an|one|two|three|\d+)\b[^.]*\btokens?\b/i;

// Non-creature tokens whose characteristics the GAME defines, not the card
// printing them. Keyed by the words between the count and "token(s)".
export const PREDEFINED_TOKENS = {
  treasure: {
    subtype: 'Treasure', typeLine: 'Token Artifact — Treasure', color: null,
    power: null, toughness: null,
    rulesText: '{T}, Sacrifice this token: Add one mana of any color.'
  },
  clue: {
    subtype: 'Clue', typeLine: 'Token Artifact — Clue', color: null,
    power: null, toughness: null,
    rulesText: '{2}, Sacrifice this token: Draw a card.'
  },
  food: {
    subtype: 'Food', typeLine: 'Token Artifact — Food', color: null,
    power: null, toughness: null,
    rulesText: '{2}, {T}, Sacrifice this token: You gain 3 life.'
  },
  // 0.6.0 E7 — Cityscape Leveler's rider ("Its controller creates a tapped
  // Powerstone token"). The restricted mana is real text the B3 restriction
  // parser reads, exactly like Treasure's mana ability.
  powerstone: {
    subtype: 'Powerstone', typeLine: 'Token Artifact — Powerstone', color: null,
    power: null, toughness: null,
    rulesText: "{T}: Add {C}. This mana can't be spent to cast a nonartifact spell."
  }
};

/**
 * EDHREC cluster 117 — may a quoted ability a copy or a token is given be
 * written onto it? Only when it reads as a trigger the engine serves: its
 * effect clause must parse with nothing left over. A quote the engine cannot
 * run refuses the whole rider, which is what the Callidus pin asks of a clone
 * — dead text on a permanent is a card that silently does less.
 */
// EDHREC cluster 142 — the keywords a grant may list before its quote ("has
// menace and "…"", "has first strike, trample, …, and "…""), shared by the
// derived host trigger and the observers that deliver it.
const GRANT_KEYWORD = String.raw`(?:flying|first strike|double strike|trample|indestructible|haste|menace|vigilance|deathtouch|lifelink|reach|hexproof|shroud|defender|intimidate|fear|protection from [a-z]+|ward \{\d+\})`;
export const QUOTE_AFTER_KEYWORDS = String.raw`(?:${GRANT_KEYWORD}(?:,\s*${GRANT_KEYWORD})*,?\s+and\s+)?`;

// EDHREC cluster 142 — a trigger an Aura or Equipment grants its creature in
// quotation marks is served when the bus delivers it for the host (the
// derived host trigger, withQuotedGrants) and its effect parses: an attack,
// damage dealt (combat damage to a player included) or received, becoming
// the target or blocked. A "dies" or "enters" quote is not delivered for a
// host — the observers read the listener's own printed text.
const HOST_DELIVERED = [
  /^whenever this creature attacks\b/i,
  /^whenever this creature deals (?:combat )?damage\b/i,
  /^whenever this creature is dealt damage\b/i,
  /^whenever this creature becomes (?:the target of|blocked)\b/i
];
// One quote: delivered for the host, its effect parses, and the effect does
// not name the creature itself — the derived trigger resolves as the Aura or
// Equipment ("it connives", Security Bypass, is not served).
export const hostQuoteDeliverable = (quote) => {
  const q = String(quote || '').trim();
  return HOST_DELIVERED.some(re => re.test(q)) && quotedAbilityServed(q) &&
    !/\b(?:it|its|itself|this creature)\b/i.test(q.split(/,\s*/).slice(1).join(', '));
};
// A sentence: an Aura's or Equipment's grant ("Enchanted creature … has
// "…"") whose every quote is deliverable. A soulbond or class grant is not
// delivered for anyone (Tandem Lookout, Stormsurge Kraken).
// EDHREC cluster 143 — a quoted ACTIVATED ability (cost: effect, never mana)
// served when it compiles whole as the permanent that is given it.
export const activatedQuoteServed = (quote) => {
  const q = String(quote || '').trim().replace(/\.?$/, '.');
  if (!/^\{[^}]+\}(?:,\s*\{[^}]+\})*: (?!add\b)/i.test(q)) return false;
  const abilities = compilePrintedAbilities({ instanceId: 'grant_quote_probe', name: 'Probe', typeLine: 'Creature', rulesText: q, keywords: [] });
  return abilities.length === 1 && abilities[0].kind === 'activated' && (abilities[0].effects || []).length > 0 &&
    abilities[0].effects.every(e => e.kind !== 'unparsed') && (abilities[0].costs || []).every(c => c.kind !== 'unparsed');
};

// EDHREC cluster 143 — the emblem quotes the engine reads (quotedEmblem.js):
// a keyword or mana grant the statics layer reads off the emblem's virtual
// source, Ral's storm, and a trigger the bus stacks for the emblem — one
// whose event is any spell you cast or a creature dying, with every effect
// read.
const EMBLEM_TRIGGER_RE = /^whenever (?:you cast a spell|a creature (?:you control )?dies)$/i;
export const quotedEmblemServed = (text) => {
  const t = String(text || '').trim();
  if (EMBLEM_STORM_RE.test(t) || emblemStaticServed(t)) return true;
  if (!/^whenever\b/i.test(t)) return false;
  const abilities = compilePrintedAbilities({ instanceId: 'emblem_probe', name: 'Emblem', typeLine: 'Emblem', rulesText: t, keywords: [] });
  return abilities.length === 1 && abilities[0].kind === 'triggered' && EMBLEM_TRIGGER_RE.test(abilities[0].trigger || '') &&
    !abilities[0].interveningIf && (abilities[0].effects || []).length > 0 && abilities[0].effects.every(e => e.kind !== 'unparsed');
};

export const hostQuotesServed = (sentence) => {
  // (Reminder text is not rules text, and may quote a Treasure's ability.)
  const text = String(sentence || '').replace(/[“”]/g, '"').replace(/\([^)]*\)/g, '').trim();
  if (!/^(?:enchanted|equipped) (?:creature|permanent)\b/i.test(text)) return false;
  // (The statics' sentence walk splits at the quote's own period, so the
  // last quote may arrive without its closing mark.)
  const quotes = [...text.matchAll(/"([^"]+)"?/g)].map(m => m[1].trim());
  // EDHREC cluster 143 — or an activated ability it gives (Umbral Mantle),
  // where the attached reader grants it (engine/grantedActivations.js).
  const closed = (text.match(/"/g) || []).length % 2 ? `${text}"` : text;
  const granted = attachedActivatedGrantsOf(closed).map(q => q.replace(/\.$/, ''));
  return quotes.length > 0 && quotes.every(q => hostQuoteDeliverable(q) || granted.includes(q.replace(/\.$/, '')) && activatedQuoteServed(q));
};

const quotedAbilityServed = (quote) => {
  const split = splitTriggerClause(String(quote || '').trim().replace(/\.$/, ''), {});
  if (!split) return false;
  const effects = parseEffectAtoms(split.effect);
  return effects.length > 0 && effects.every(e => e.kind !== 'unparsed');
};

/**
 * EDHREC cluster 117 — the "except …" tail of a token copy: the copiable
 * values the copy is made with (CR 707.9b), so a later copy of the token has
 * them too. A closed vocabulary — anything else is null and the sentence
 * refuses:
 *   "it has haste" / "the token has <keywords>"          exceptKeywords
 *   "it isn't legendary" / "the token isn't legendary"    nonLegendary
 *   "the token has <keywords> and it isn't legendary"     both (Helm's family)
 *   "it has haste and "<ability>""                        + addedAbilities (Electroduplicate)
 *   "it's an artifact in addition to its other types"     addTypes (Molten Duplication)
 *   "it's a 1/1 red Balloon creature in addition to its other colors and
 *    types and it has flying and haste"                   the overlay (The Jolly Balloon Man)
 */
const COPY_COLOR_LETTERS = { white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' };
export const copyExceptionsOf = (text) => {
  const t = String(text || '').trim().replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\.$/, '');
  const keywordsOf = (list) => {
    const parsed = parseKeywordList(list);
    return parsed && parsed.keywords.length && !(parsed.protection && parsed.protection.length) ? parsed.keywords : null;
  };
  let m;
  if (/^(?:it|the token) (?:isn't|is not) legendary$/i.test(t) || /^it's not legendary$/i.test(t)) return { nonLegendary: true };
  // EDHREC cluster 119 — Adagia, Windswept Bastion: the copy IS legendary.
  if (/^it's legendary$/i.test(t)) return { legendary: true };
  if ((m = /^(?:it|the token) has (.+?) and (?:it|the token) (?:isn't|is not) legendary$/i.exec(t))) {
    const k = keywordsOf(m[1]);
    return k ? { exceptKeywords: k, nonLegendary: true } : null;
  }
  if ((m = /^(?:it|the token) has ([^"]+?)(?: and "([^"]+)")?$/i.exec(t))) {
    const k = keywordsOf(m[1]);
    if (!k || (m[2] && !quotedAbilityServed(m[2]))) return null;
    return { exceptKeywords: k, ...(m[2] ? { addedAbilities: [m[2].trim()] } : {}) };
  }
  if ((m = /^it's an? (artifact|creature|enchantment|land) in addition to its other types$/i.exec(t))) {
    return { addTypes: [m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase()] };
  }
  if ((m = /^it's a (\d+)\/(\d+) (white|blue|black|red|green) ([A-Z][a-z]+) creature in addition to its other colors and types and it has (.+)$/.exec(t))) {
    const k = keywordsOf(m[5]);
    return k ? { exceptPT: { power: Number(m[1]), toughness: Number(m[2]) }, addColors: [COPY_COLOR_LETTERS[m[3]]],
      addTypes: ['Creature'], addSubtypes: [m[4]], exceptKeywords: k } : null;
  }
  return null;
};

/**
 * "create two 1/1 white Soldier creature tokens with flying" ->
 * { kind:'token', amount:2, subtype:'Soldier', power:1, toughness:1, keywords:'flying' }
 *
 * Returns null unless the clause yields BOTH a power/toughness and a creature
 * subtype, so "create a 1/1 token" (no subtype) is refused rather than making
 * a token named "1/1".
 */
// EDHREC cluster 142 — a quoted ability a token is created with, taken only
// when it compiles WHOLE as the token's own: a trigger whose effect parses, or
// an activated or mana ability whose costs and effects parse. A static, or
// anything unread, refuses the token (the enactor reads it whole).
const tokenQuoteServed = (quote) => {
  const text = String(quote || '').trim();
  // A quote that grants keywords would read as the TOKEN's keywords (a token
  // carries its keywords in its rules text): refused.
  if (new RegExp(String.raw`\b(?:gains?|has|have)\s+${GRANT_KEYWORD}`, 'i').test(text)) return false;
  const abilities = compilePrintedAbilities({ instanceId: 'token_quote_probe', name: 'Token', typeLine: 'Token Creature', rulesText: text, keywords: [] });
  return abilities.length === 1 && abilities.every(a => {
    const parsed = (a.effects || []).length > 0 && a.effects.every(e => e.kind !== 'unparsed') && (a.costs || []).every(c => c.kind !== 'unparsed');
    if (a.kind === 'triggered') return parsed && quotedAbilityServed(text);
    return (a.kind === 'activated' || a.kind === 'mana') && parsed;
  });
};

export const parseTokenSpec = (sentence) => {
  let text = String(sentence || '');
  // EDHREC cluster 142 — "create a 1/1 black and green Pest creature token with
  // "When this token dies, you gain 1 life."" (Beledros Witherbloom, Sedgemoor
  // Witch), "… Wizard … with "Whenever you cast a noncreature spell, this token
  // deals 1 damage to each opponent."" (Circle of Power), "… Elf Druid … with
  // "{T}: Add {G}."" (Freyalise): the quote is the token's own printed line,
  // beside its keywords, so the bus and the mana solver read it as they read
  // any card, and a copy of the token has it too.
  {
    const quoted = text.replace(/[“”]/g, '"').match(/^(create (?:a|an|one|two|three|four|five|\d+|X) (?:(?!\bwith\b).)+? tokens?) with (?:(.+?),? and )?"([^"]+)"\.?$/i);
    // A quote this reader does not serve falls through to the older shapes
    // below (the can't-block, toxic, Spawn, self-count and defined-P/T tokens).
    if (quoted && tokenQuoteServed(quoted[3])) {
      const inner = parseTokenSpec(quoted[2] ? `${quoted[1]} with ${quoted[2]}` : quoted[1]);
      if (!inner || inner.kind !== 'token' || inner.rulesText || inner.power === 'X') return null;
      const keywords = String(inner.keywords || '').trim();
      return { ...inner, keywords: '',
        rulesText: [keywords && keywords[0].toUpperCase() + keywords.slice(1), quoted[3].trim().replace(/\.?$/, '.')].filter(Boolean).join('\n') };
    }
  }
  const cantBlockToken=text.match(/^(create .+? tokens?) with "(This (?:token|creature) can't block\.)"$/i);
  if(cantBlockToken){const token=parseTokenSpec(cantBlockToken[1]);return token?{...token,rulesText:cantBlockToken[2]}:null;}
  // EDHREC cluster 123 — the Phyrexian Mite: "create a 1/1 colorless
  // Phyrexian Mite artifact creature token with toxic 1 and "This token
  // can't block."" (Skrelv's Hive, Mirrex, White Sun's Twilight). The token's
  // rules text carries the keyword line toxic.js reads and the restriction.
  const toxicToken=text.match(/^(create .+? tokens?) with toxic (\d+)(?: and "(This (?:token|creature) can't block\.)")?$/i);
  if(toxicToken){const token=parseTokenSpec(toxicToken[1]);return token?{...token,rulesText:[`Toxic ${toxicToken[2]}`,toxicToken[3]].filter(Boolean).join('\n')}:null;}
  // EDHREC cluster 130 — the Eldrazi Spawn and Scion: a token whose quoted
  // ability is "Sacrifice this token: Add {C}." (Kozilek's Command, Glaring
  // Fleshraker, Awakening Zone); the token's own text is that mana ability.
  const manaToken = text.match(/^(create .+? tokens?) with "(Sacrifice this (?:token|creature): Add \{C\}\.)"$/i);
  if (manaToken) {
    const token = parseTokenSpec(manaToken[1]);
    return token ? { ...token, rulesText: 'Sacrifice this token: Add {C}.' } : null;
  }
  const staticToken = text.match(/^(create .+? token) with "([^"]+)"$/i);
  if (staticToken && selfCountBoostServed(staticToken[2])) {
    const token = parseTokenSpec(staticToken[1]);
    return token ? { ...token, rulesText: staticToken[2] } : null;
  }
  const damageSpirit = text.match(/^(create .+? token) with "(When this (?:token|creature) deals damage, sacrifice it\.)"$/i);
  if (damageSpirit) {
    const token = parseTokenSpec(damageSpirit[1]);
    return token ? { ...token, rulesText: damageSpirit[2] } : null;
  }
  // EDHREC cluster 138 — a token whose quoted text DEFINES its power and
  // toughness: "create a green Treefolk creature token with reach and "This
  // token's power and toughness are each equal to the number of lands you
  // control."" (Wrenn and Seven), the Smithy's Gnome Soldier. Claimed only
  // when the statics can read the definition; the token is a */* whose rules
  // text carries its keywords and the definition.
  const cdaToken = text.replace(/[“”]/g, '"').match(/^(create (?:a|an|one|two|three|\d+) (.+?) tokens?) with (?:([\w ,]+?) and )?"(This (?:token|creature)'s power and toughness are each equal to [^"]+?)\.?"\.?$/i);
  if (cdaToken) {
    const definition = `${cdaToken[4]}.`;
    if (!parseCdaStats({ name: 'Token', power: '*', toughness: '*', rulesText: definition })?.readable) return null;
    const inner = parseTokenSpec(cdaToken[1].replace(/^(create (?:a|an|one|two|three|\d+) )/i, '$11/1 '));
    if (!inner || typeof inner.amount !== 'number') return null;
    const keywords = cdaToken[3] ? cdaToken[3].trim() : '';
    if (keywords && !parseKeywordList(keywords)) return null;
    return { ...inner, power: '*', toughness: '*', keywords: '',
      rulesText: [keywords && keywords[0].toUpperCase() + keywords.slice(1), definition].filter(Boolean).join('\n'), cdaToken: true };
  }
  // EDHREC cluster 141 — "create that many <token>" (Hornet Nest): the
  // firing event's number. Treasure, Clue and Food keep their own atom
  // (damageTokenShape.js), claimed by an earlier template.
  const thatMany = text.match(/^create that many (.+?)\.?$/i);
  if (thatMany) {
    const token = parseTokenSpec(`create two ${thatMany[1]}`);
    return token && token.amount === 2 && !token.xFrom ? { ...token, amount: 'X', xFrom: { kind: 'eventAmount' } } : null;
  }
  // EDHREC cluster 149 — "create half X Food tokens, rounded up" (The Goose
  // Mother): the card's own X halved, bound as its sibling X atoms are.
  const halfX = text.match(/^create half X (.+?) tokens?, rounded (up|down)\.?$/i);
  if (halfX) {
    const token = parseTokenSpec(`create two ${halfX[1]} tokens`);
    return token && token.amount === 2 && !token.xFrom
      ? { ...token, amount: 'X', xFrom: { kind: 'half', of: { kind: 'costX' }, round: halfX[2].toLowerCase() } } : null;
  }
  const opponentCount = text.match(/^create a number of (.+?) tokens equal to the number of opponents you have$/i);
  if (opponentCount) return parseTokenSpec(`create a ${opponentCount[1]} token for each opponent`);
  // Play report 2026-09-22 — "create a number of <token> tokens equal to <X>"
  // (Threefold Thunderhulk: "… equal to its power") is the where-tail form
  // said the other way round: the same closed X vocabulary sizes it, and an
  // amount outside it refuses exactly as a where-tail would.
  const equalCount = text.match(/^create a number of (.+?) tokens equal to (.+?)\.?$/i);
  if (equalCount) return parseTokenSpec(`create X ${equalCount[1]} tokens, where X is ${equalCount[2]}`);
  const perOpponent = text.match(/^(create (?:a|an|one) .+?) for each opponent(?: you have)?$/i);
  if (perOpponent) {
    const token = parseTokenSpec(perOpponent[1]);
    return token ? { ...token, amount: 'X', xFrom: { kind: 'opponents' } } : null;
  }
  // EDHREC cluster 137 — "create N <token> for each <count>" (Brass's
  // Bounty's lands, Elven Ambush's Elves, Garruk's Wurms, Mycoloth's and
  // Hangarback Walker's counters): N per unit of a count the shared
  // vocabulary reads. Peeled before the keyword capture below, which took
  // "flying for each +1/+1 counter on …" for a keyword list and made ONE
  // token. A count it cannot read refuses.
  const perCount = text.match(/^(create (?:a|an|one|two|three|four|\d+) .+?) for each (?!opponent\b)(.+?)\.?$/i);
  if (perCount) {
    const xFrom = parseXDescriptor(perCount[2]) || casualtyCountOf(perCount[2]);
    const inner = xFrom ? parseTokenSpec(perCount[1]) : null;
    if (!inner || typeof inner.amount !== 'number') return null;
    return { ...inner, amount: 'X', per: inner.amount, xFrom };
  }
  // 0.7.19 — a ", where X is <definition>" tail is a fact about the AMOUNT
  // (or the P/T), not part of the token phrase — the same split the damage
  // template made in 0.6.4 J3b. Peeled BEFORE the rider guard so "that
  // spell's mana value" cannot trip the that-rider refusal. An X with no
  // tail, or a tail outside the closed vocabulary, refuses the whole spec:
  // an unreadable qualifier narrows, never widens.
  let xDesc = null;
  {
    const { target: mainText, xDefinition } = splitXDefinition(text);
    if (xDefinition) {
      xDesc = parseXDescriptor(xDefinition);
      if (!xDesc) return null;
      text = mainText;
    }
  }
  // 0.6.0 E7 — "a TAPPED Powerstone token" is an adjective the applier can
  // honour (CREATE_TOKEN takes `tapped`), unlike the "that are tapped and
  // attacking" rider TOKEN_RIDERS exists to refuse. Strip it before the
  // rider guard so the guard keeps catching the rider form.
  let entersTapped = false;
  const tappedPrefix = text.match(/^create (a|an|one|two|three|\d+) tapped /i);
  if (tappedPrefix) {
    entersTapped = true;
    text = text.replace(/^create ((?:a|an|one|two|three|\d+)) tapped /i, 'create $1 ');
  }
  if (TOKEN_RIDERS.test(text) || TOKEN_SECOND.test(text)) return null;

  // "named Koma's Coil" is a fixed printed name, not a rider: the token's
  // characteristics are still fully stated in the clause, so it is honoured
  // by carrying the name through — refusing it demoted every named-token
  // maker (Koma) to the enactor.
  const m = text.match(new RegExp(`^create ${COUNT_RE}\\s+(.+?)\\s+tokens?(?:\\s+named\\s+(.+?))?(?:\\s+with\\s+([^.]+))?$`, 'i'));
  if (!m) return null;

  // 0.7.19 — an amount of 'X' is accepted ONLY with a readable where-tail
  // (Deploy to the Front, Chasm Skulker). Martial Coup's bare "Create X …
  // tokens" — no tail, X defined by the spell's cost — is deliberately NOT
  // claimed here: its second clause needs the wipe emitted BEFORE the tokens,
  // an ordering the compiled path cannot express, so the named registry owns
  // that card whole.
  const amount = toCount(m[1]);
  if (amount === null) return null;
  if (amount === 'X' && !xDesc) return null;

  const body = m[2];
  const name = (m[3] || '').trim() || null;
  // 0.6.0 E1 — a conditional inside the keyword tail ("with menace if an
  // opponent lost 3 or more life this turn", Davros) is not a keyword list;
  // claiming it made the Dalek unconditional every end step. Refuse — the
  // enactor reads conditions correctly.
  if (/\b(?:if|unless)\b/i.test(`${m[3] || ''} ${m[4] || ''}`)) return null;

  // Predefined artifact tokens (0.3.3 U2b). These have no power/toughness, so
  // the creature path below rejects them — and "create two Treasure tokens" is
  // the second half of Big Score and Unexpected Windfall. Their rules text is
  // fixed by the game, not by the card that makes them, so it is safe to
  // supply here; the mana ability is real text that getManaProduction reads.
  const predefined = PREDEFINED_TOKENS[body.trim().toLowerCase()];
  if (predefined) {
    return {
      kind: 'token', amount, ...predefined,
      ...(amount === 'X' ? { xFrom: xDesc } : {}),
      ...(entersTapped ? { tapped: true } : {})
    };
  }

  // 0.7.19 — an X/X body (Shark Typhoon) is legal only as the DOUBLED form
  // with a readable where-tail, and only when the amount is not itself 'X':
  // one definition cannot claim two different Xes.
  const pt = body.match(/(X|\d+)\s*\/\s*(X|\d+)/i);
  if (!pt) return null;
  const ptX = /^x$/i.test(pt[1]) || /^x$/i.test(pt[2]);
  if (ptX && (!xDesc || amount === 'X' || !/^x$/i.test(pt[1]) || !/^x$/i.test(pt[2]))) return null;
  // A tail that defined an X no field carries was read and used by nothing —
  // refuse rather than silently dropping it.
  if (xDesc && amount !== 'X' && !ptX) return null;

  const subtype = body
    .replace(/(?:X|\d+)\s*\/\s*(?:X|\d+)/i, '')
    .trim()
    .split(/\s+/)
    .filter(w => w && !COLOR_WORDS.includes(w.toLowerCase()) && !TOKEN_NOISE.includes(w.toLowerCase()))
    .join(' ');
  if (!subtype) return null;

  const colors = COLOR_WORDS.filter(c => c !== 'colorless' && new RegExp(`\\b${c}\\b`, 'i').test(body));
  const color = COLOR_WORDS.find(c => new RegExp(`\\b${c}\\b`, 'i').test(body)) || null;

  // "artifact"/"enchantment" are stripped from the SUBTYPE as noise, but they
  // are card types the battlefield must keep: a Myr Battlesphere token minted
  // as plain "Token Creature — Myr" is invisible to every artifact gate —
  // Golbez's enters-surveil, his four/eight-artifact counts, affinity
  // (reported live). Synthesize the full type line here; the toMutations
  // token case already prefers an explicit e.typeLine.
  const extraTypes = ['artifact', 'enchantment']
    .filter(t => new RegExp(`\\b${t}\\b`, 'i').test(body))
    .map(t => t[0].toUpperCase() + t.slice(1));

  return {
    kind: 'token', amount, subtype, color,
    ...(colors.length > 1 ? { colors: colors.map(c => ({ white: 'W', blue: 'U', black: 'B', red: 'R', green: 'G' })[c]) } : {}),
    power: ptX ? 'X' : parseInt(pt[1], 10),
    toughness: ptX ? 'X' : parseInt(pt[2], 10),
    keywords: (m[4] || '').trim(),
    ...(xDesc && (amount === 'X' || ptX) ? { xFrom: xDesc } : {}),
    ...(extraTypes.length ? { typeLine: `Token ${extraTypes.join(' ')} Creature — ${subtype}` } : {}),
    ...(name ? { name } : {}),
    ...(entersTapped ? { tapped: true } : {})
  };
};

/**
 * 0.7.7 O1 — the filter of a to-hand recursion clause, read from the two
 * capture slots its template offers ("<A> card or a <B> card").
 *
 * Exported because effects.js's `recursionHandFilter` answers the same
 * question for the scripted rung, and a second copy of the join is exactly how
 * the rung and the compiled atom would come to disagree about what a clause
 * may pick. "card" means unrestricted — every caller reads it as "no filter",
 * because `matchesFilter(c, 'card')` is false for every real card.
 */
export const recursionFilterOf = (m) =>
  [m?.[1], m?.[2]].map(s => String(s || '').trim()).filter(Boolean).join(' or ') || 'card';

/**
 * 0.7.7 review — "return THIS card from your graveyard" names one specific
 * card (itself), not a class of them. No filter can express that, so the
 * template refuses and the clause falls to a rung that reads it properly.
 * Corpus: Spit Flame, Metalwork Colossus — the second sacrifices two artifacts
 * to activate, which is what makes an empty picker expensive rather than
 * merely wrong.
 */
const SELF_REF_FILTER = /^(this|it|that|these|those)$/i;

/**
 * 0.7.7 review — can the card this hideaway is printed on ever GIVE BACK what
 * hideaway exiles?
 *
 * Exiling is hideaway's cost half; the payoff is a separate clause with its own
 * condition, and only a payoff the `playHideaway` template reads can return the
 * card. Nothing downstream can substitute: the enactor is explicitly forbidden
 * from granting play permissions. So a hideaway whose payoff is unreadable must
 * not expand at all — see the refusal in classifyClause for why that is a
 * strict improvement over exiling into a void.
 *
 * A TRAILING condition is the tell. "play the exiled card without paying its
 * mana cost **if** creatures you control have total power 10 or greater" is one
 * clause the template cannot read; Cemetery Tampering's leading "Then if there
 * are twenty or more cards in your graveyard, you may play …" is a conditional
 * wrapper H1 taught the compiler to read, and its payoff clause is bare.
 */
/**
 * 0.7.19 — a hideaway payoff's TRAILING condition, or null.
 *
 * A closed vocabulary of exactly the two printed conditions this engine can
 * evaluate live. Anything else returns null, and null is what keeps the 0.7.7
 * refusal above intact: a hideaway whose condition cannot be read still refuses
 * WHOLE rather than exiling a card into a void it can never leave.
 *
 * Both arms are answered by `evaluateCondition`, the one place conditions are
 * decided, so there is no second reading of "was 7 damage dealt" to drift.
 */
const parseHideawayCondition = (text) => {
  const t = String(text || '').trim().replace(/\.$/, '');
  const dealt = t.match(/^an opponent was dealt (\d+) or more damage this turn$/i);
  // "AN opponent" is a set condition — any live opponent (step 3D, scope:each).
  if (dealt) return { kind: 'damageDealt', who: 'opponent', scope: 'each', min: parseInt(dealt[1], 10) };
  const power = t.match(/^creatures you control have total power (\d+) or greater$/i);
  if (power) return { kind: 'totalPower', min: parseInt(power[1], 10) };
  return null;
};

/**
 * 0.7.19 — the refusal is now CONDITION-AWARE rather than if-phobic.
 *
 * The 0.7.7 rule stands unchanged in substance: a hideaway whose payoff cannot
 * give the card back must not expand, because exiling is the cost half and the
 * enactor may not grant play permissions. What changed is that two of the
 * trailing conditions are now readable (`parseHideawayCondition`), and a payoff
 * this engine CAN evaluate is a payoff that can return the card.
 *
 * An unreadable trailing condition still refuses whole — that is the one-card
 * loss guard, and it is re-pinned by its own test.
 */
const hasReclaimablePayoff = (text) => {
  const m = String(text || '').match(/play the exiled cards?[^.]*/i);
  if (!m) return false;
  if (!/\bif\b/i.test(m[0])) return true;
  const trailing = m[0].match(/\bif\s+(.+)$/i);
  return !!trailing && !!parseHideawayCondition(trailing[1]);
};

// 0.7.15 ZJ — hoisted above EFFECT_TEMPLATES so a TEMPLATE can stop its own
// capture at the same clause boundary the swallowed-clause guard uses. One
// definition, read by both; two answers here would drift the way freshOnEntry
// and cleanBattlefield did (0.7.8 W8).
const CLAUSE_VERBS = [
  'scry', 'surveil', 'mill', 'goad', 'draw', 'draws', 'gain', 'gains', 'lose', 'loses',
  'destroy', 'exile', 'tap', 'untap', 'return', 'create', 'put', 'sacrifice',
  'discard', 'shuffle', 'search', 'reveal', 'proliferate', 'investigate',
  'regenerate', 'attach', 'transform', 'counter', 'copy', 'deal', 'deals'
];

const SWALLOWED_RE = new RegExp(
  `[,;]?\\s+(?:and|then)\\s+(?:you\\s+|it\\s+|that\\s+\\w+\\s+|they\\s+)?(?:${CLAUSE_VERBS.join('|')})\\b`,
  'i');

export const swallowedClause = (text) => SWALLOWED_RE.test(String(text || ''));

/**
 * 0.8.4 S16 — the atom for "becomes a copy of target <phrase>". The phrase
 * vocabulary is closed on both zones, and every field the two rungs read is
 * decided HERE so the emitter, the target spec and the graveyard pick cannot
 * read the sentence three ways.
 */
const BECOME_COPY_BATTLEFIELD_RE = /^(nontoken )?(land|artifact|creature|enchantment|permanent|planeswalker)( you control)?$/i;
const buildBecomeCopy = (phrase, untilEndOfTurn, keepOwnAbility) => {
  const inGraveyard = phrase.match(/^(.+?) cards? in your graveyard$/i);
  if (inGraveyard) {
    const filter = inGraveyard[1].trim().toLowerCase();
    if (!/^(permanent|land|artifact|creature|enchantment|planeswalker)$/.test(filter)) return { kind: 'unparsed' };
    return { kind: 'becomeCopyFromGraveyard', filter, untilEndOfTurn, keepOwnAbility };
  }
  const mv = phrase.match(/^(.+?) with mana value X$/i);
  const target = (mv ? mv[1] : phrase).trim();
  if (!BECOME_COPY_BATTLEFIELD_RE.test(target)) return { kind: 'unparsed' };
  return {
    kind: 'becomeCopyOfTarget', target: target.toLowerCase(), untilEndOfTurn, keepOwnAbility,
    ...(mv ? { xBinding: 'targetMv' } : {})
  };
};

// 0.8.5 S19 — the closed vocabulary of an exchange-control target filter
// (Oko, Thief of Crowns' −5). A filter outside it refuses the whole sentence:
// a permanent moved on a half-read filter has no way back.
const EXCHANGE_FILTER_RE = /^(?:artifact or creature|creature or artifact|creature|artifact|permanent|nonland permanent)(?: you control| an opponent controls| you don't control)?(?: with power \d+ or (?:less|greater))?$/i;

const EFFECT_TEMPLATES = [
  // EDHREC cluster 63 — Legion Warboss's token rider, ahead of the generic
  // "gains … until end of turn" reader that would otherwise take the sentence.
  { re: /^that token gains haste until end of turn and attacks this combat if able\.?$/i, build: () => ({ kind: 'tokenHasteAttackRider' }) },
  // EDHREC cluster 130 — Warping Wail's Scion: 'It has "Sacrifice this token: Add {C}."'
  { re: /^it has "sacrifice this (?:token|creature): add \{c\}\."\.?$/i, build: () => ({ kind: 'tokenQuotedRider', rulesText: 'Sacrifice this token: Add {C}.' }) },
  // EDHREC cluster 65 — the conditional spells. The addendum and the morbid
  // riders fold onto the clause before them across the card's clauses
  // (foldSpellRiders); the wipe's mana rider folds onto the sweep the way
  // Deadly Tempest's life loss does; "destroy each …" is the wipe reader's
  // other verb; All Is Dust is a sacrifice sweep by colour.
  { re: /^addendum — if you cast this spell during your main phase, put a \+1\/\+1 counter on each of those creatures and they gain vigilance until end of turn\.?$/i,
    build: () => ({ kind: 'addendumRider', counters: 1, keywords: ['vigilance'] }) },
  { re: /^morbid — that creature gets ([+-]\d+)\/([+-]\d+) until end of turn instead if a creature died this turn\.?$/i,
    build: (m) => ({ kind: 'morbidPumpRider', power: Number(m[1]), toughness: Number(m[2]) }) },
  { re: /^add (\{[WUBRGC]\}(?: or \{[WUBRGC]\})*) for each permanent destroyed this way\.?$/i,
    build: (m) => ({ kind: 'wipeManaRider', colors: [...m[1].matchAll(/\{([WUBRGC])\}/g)].map(x => x[1]) }) },
  { re: /^each player sacrifices all permanents they control that are one or more colors\.?$/i,
    build: () => ({ kind: 'wipe', filter: 'permanent', side: 'both', sacrifice: true, colored: true }) },
  // EDHREC cluster 64 — Rally the Ancestors: the X-capped mass return and
  // the upkeep exile that rides it (folded onto the return by the sentence
  // reader; alone it re-reads unparsed).
  { re: /^return each creature card with mana value X or less from your graveyard to the battlefield\.?$/i, build: () => ({ kind: 'returnAllGraveyard', cardType: 'creature', maxManaValue: 'X', xFrom: { kind: 'costX' } }) },
  { re: /^exile those creatures at the beginning of your next upkeep\.?$/i, build: () => ({ kind: 'returnedDepartureRider', action: 'exile', at: 'upkeep' }) },
  {re:/^(.+?) gains "(.+)"\.?$/i,whole:true,build:(m)=>{
    const body=m[2].replace(/'([^']+)'/g,'"$1"');
    const abilities=compileAbilities({name:'Granted ability',rulesText:body,typeLine:''});
    const a=abilities.length===1&&abilities[0];
    return a&&['mana','activated'].includes(a.kind)&&['exact','parsed'].includes(a.confidence)&&
      a.effects.length>0&&!a.effects.some(e=>e.kind==='unparsed')&&!a.costs.some(c=>c.kind==='unparsed')?
      {kind:'grantSelfActivated',target:m[1],ability:a}:{kind:'unparsed'};
  }},
  {re:/^double the power and toughness of each creature you control until end of turn\.?$/i,
    build:()=>({kind:'doubleCreatureStats'})},
  // EDHREC cluster 137 — "Target creature gets +X/+X until end of turn,
  // where X is the number of Gates you control." (Basilisk Gate): one sign
  // for both halves, sized by the closed X vocabulary.
  {re:/^target creature gets ([+-])X\/([+-])X until end of turn, where X is (.+?)\.?$/i,
    build:m=>{const xFrom=m[1]===m[2]?parseXDescriptor(m[3]):null;return xFrom?
      {kind:'pumpX',target:'creature',sign:m[1]==='-'?-1:1,xFrom}:{kind:'unparsed'};}},
  // EDHREC cluster 137 — doubling a power (CR 701.9: it gets +X/+0 where X
  // is its power, a negative power doubled going further down): the target's
  // (Bulk Up, Unleash Fury, The Skullspore Nexus), the attacking equipped
  // creature's (Two-Handed Axe), the source's own by name (Tifa Lockhart),
  // and each of a type you control (Thrakkus the Butcher).
  {re:/^double (?:target creature's power|the power of target creature) until end of turn\.?$/i,
    build:()=>({kind:'doublePower',who:'target',target:'target creature'})},
  {re:/^double its power until end of turn\.?$/i,build:()=>({kind:'doublePower',who:'subject'})},
  {re:/^[Dd]ouble ([A-Z][\w' ,-]*?)'s power until end of turn\.?$/,build:m=>({kind:'doublePower',who:'self',on:m[1].trim()})},
  {re:/^double the power of each ([\w-]+) you control until end of turn\.?$/i,build:m=>({kind:'doublePower',who:'each',filter:m[1]})},
  {re:/^target creature gets -1\/-1 until end of turn for each (.+?) you control\.?$/i,
    build:m=>{const xFrom=parseXDescriptor(`the number of ${m[1]} you control`);return xFrom?
      {kind:'pumpX',target:'creature',sign:-1,xFrom}:{kind:'unparsed'};}},
  {
    re: /^draw a card, then you lose life equal to the number of cards in your hand\.?$/i,
    build:()=>({kind:'drawAfter',draw:1,handSizeLifeLoss:true})
  },
  {
    re: new RegExp(`^target player draws ${COUNT_RE} cards?, then discards ${COUNT_RE} cards?\\.?$`,'i'),
    build:m=>({kind:'drawAfter',target:true,draw:toCount(m[1]),discard:toCount(m[2])})
  },
  {
    re: new RegExp(`^activate only if there are ${COUNT_RE} or more cards in your graveyard\\.?$`,'i'),
    build:m=>({kind:'activationCondition',condition:{kind:'graveyardCount',min:toCount(m[1])}})
  },

  {re:/^destroy each nonland permanent with mana value x whose controller was dealt combat damage by this creature this turn\.?$/i,
    build:()=>({kind:'damagedPlayerWipe'})},
  // EDHREC cluster 65 — "destroy each …" as the wipe reader's other verb
  // (Culling Ritual), AFTER Steel Hellkite's own sentence above.
  { re: /^destroy each (.+?)\.?$/i, build: (m, sentence) => parseWipeFilter(m[1].trim()) || { kind: 'unparsed', raw: sentence } },
  {re:/^activate only once each turn\.?$/i,build:()=>({kind:'activationLimit',limit:1})},
  // EDHREC cluster 62 — the multi-target blink and the mass phase-out on the
  // fixed-target session: "Exile two target artifacts, creatures, and/or
  // lands you control, then return those cards to the battlefield under your
  // control" (Ghostly Flicker), "up to two … under their owner's control"
  // (Displace), "any number of target nonland permanents you control, then
  // return …" (Brago's trigger); "Any number of target nonland permanents you
  // control phase out" (Clever Concealment; Guardian of Faith's "other target
  // creatures"). A type word outside the closed list refuses the sentence.
  { re: /^exile (two|three|four|up to two|up to three|up to four|any number of) target ([a-z/ ,]+?) you control, then return (?:those cards|them|each of them) to the battlefield under (your|their owner['’]s|its owner['’]s) control\.?$/i,
    build: m => { const types = multiTargetTypes(m[2]); return types ? { kind: 'fixedTargets', action: 'blink', ...multiTargetRange(m[1]), types, ownSideOnly: true, returnControl: /^your$/i.test(m[3]) ? 'you' : 'owner' } : { kind: 'unparsed' }; } },
  { re: /^(two|three|four|up to two|up to three|up to four|any number of) (other )?target ([a-z/ ,]+?) you control phase out\.?$/i,
    build: m => { const types = multiTargetTypes(m[3]); return types ? { kind: 'fixedTargets', action: 'phaseOut', ...multiTargetRange(m[1]), types, ownSideOnly: true, ...(m[2] ? { excludeSelf: true } : {}) } : { kind: 'unparsed' }; } },
  { re: /^(exile|destroy) up to (one|two|three|four|\d+) target artifacts and\/or enchantments\.?$/i,
    build: m => ({kind:'fixedTargets',action:m[1].toLowerCase(),types:['artifact','enchantment'],min:0,max:toCount(m[2])}) },
  { re: /^creatures target player controls get ([+-]\d+)\/([+-]\d+) until end of turn\.?$/i,
    build: m => ({kind:'massPump',targetPlayer:true,power:Number(m[1]),toughness:Number(m[2])}) },
  {re:/^regenerate this (?:creature|permanent)\.?$/i,build:()=>({kind:'regenerateSelf'})},
  // EDHREC cluster 130 — Golgari Charm, Wrap in Vigor; Dawn Charm, Asceticism.
  {re:/^regenerate each creature you control\.?$/i,build:()=>({kind:'regenerateAll'})},
  {re:/^regenerate target creature\.?$/i,build:()=>({kind:'regenerateTarget',target:'creature'})},
  {re:/^exile target instant or sorcery card from your graveyard\.?$/i,
    build:()=>({kind:'graveyardSpell',action:'linkedExile',audience:'own'})},
  {re:/^exile target instant or sorcery card from an opponent'?s graveyard\. you may cast it this turn, and mana of any type can be spent to cast that spell\. if that spell would be put into a graveyard, exile it instead\.?$/i,
    build:()=>({kind:'graveyardSpell',action:'borrowExile',audience:'opponent'})},
  {re:/^(?:you may )?cast target instant or sorcery card from an opponent'?s graveyard without paying its mana cost\.?$/i,
    build:()=>({kind:'graveyardSpell',action:'cast',audience:'opponent'})},
  {re:/^cast any number of cards exiled with this creature without paying their mana costs\.?$/i,
    build:()=>({kind:'castLinkedExile'})},
  { re: /^destroy (two|three|four|five|six|\d+) target creatures\.?$/i,
    build: m => ({kind:'fixedTargets',action:'destroy',types:['creature'],min:toCount(m[1]),max:toCount(m[1])}) },
  // EDHREC cluster 128 — the Eldrazi. "Exile two target permanents." (Ulamog,
  // the Ceaseless Hunger's cast trigger) and "Exile up to one target permanent
  // that's one or more colors." (Ugin, Eye of the Storms), on the fixed-target
  // session like the other counted targets.
  { re: /^(exile|destroy) (two|three|four|five|six|\d+) target (nonland )?permanents\.?$/i,
    build: m => ({kind:'fixedTargets',action:m[1].toLowerCase(),types:[m[3]?'nonland permanent':'permanent'],min:toCount(m[2]),max:toCount(m[2])}) },
  { re: /^exile up to (one|two|three) target permanents? that'?s one or more colors\.?$/i,
    build: m => ({kind:'fixedTargets',action:'exile',types:['permanent'],colored:true,min:0,max:toCount(m[1])}) },
  // "Defending player exiles the top twenty cards of their library." (Ulamog,
  // the Ceaseless Hunger's attack) — the defending scope `millPlayers` reads.
  { re: new RegExp(`^defending player exiles the top ${COUNT_RE} cards of their library\\.?$`, 'i'),
    build: m => { const amount = toCount(m[1]); return typeof amount === 'number' ? { kind: 'exileTopPlayers', who: 'opponent', scope: 'defending', amount } : { kind: 'unparsed' }; } },
  // "Target opponent exiles the top half of their library, rounded up." (Ulamog, the Defiler).
  { re: /^target opponent exiles the top half of their library, rounded (up|down)\.?$/i,
    build: m => ({ kind: 'exileTopHalfTarget', target: 'target opponent', round: m[1].toLowerCase() }) },
  // "Gain control of all creatures target player controls." (Emrakul, the World Anew).
  { re: /^gain control of all creatures target player controls\.?$/i, build: () => ({ kind: 'gainControlAllOfPlayer', target: 'target player' }) },
  // "Sacrifice all creatures you control." (Emrakul, the World Anew's departure).
  { re: /^sacrifice all creatures you control\.?$/i, build: () => ({ kind: 'sacrificeAllOwnCreatures' }) },
  { re: /^nonland permanents your opponents control lose indestructible until end of turn\.?$/i, build: () => ({kind:'opponentIndestructibleLoss'}) },
  // 0.7.19 — THE INLINE DICE CONSUMERS.
  //
  // 0.6.2 G3 read the roll and a TABLE of numbered outcome rows beneath it.
  // Every dice card in the shipped decks instead prints its consequence as the
  // NEXT SENTENCE of the same ability — "Roll a d6. Until end of turn, you may
  // have this artifact become an X/X …" — so the table assembler found no rows,
  // returned null, and the rung rolled nothing at all.
  //
  // Each atom below is RUNG-ONLY (see RUNG_ONLY_EFFECT_KINDS) and emits NOTHING
  // from toMutations, without exception. That is not an oversight: the number
  // these sentences read does not exist until the rung has rolled, so an atom
  // that emitted at compile time would be inventing one. The rung recognises a
  // whole shape (soleInlineDiceShape / soleRollTwoChoose) and builds the
  // mutations itself; anything that reaches an emitter is silence, which is the
  // correct answer for a consequence whose input is missing.
  {
    // Deliberately NOT "Roll two d20 and ignore the lower roll" (Berserker's
    // Frenzy): that card's two outcome rows are block-control the combat code
    // has no hooks for, and matching its roll would arm a rung that can run
    // neither row.
    re: /^rolls? two d(\d+) and choose one result\.?$/i,
    build: (m) => ({ kind: 'rollTwoChoose', sides: parseInt(m[1], 10), count: 2 })
  },
  {
    // Reckless Endeavor. The leading group is the card's own name as printed.
    re: /^[\w' ,:-]{1,40} deals damage equal to that result to each creature\.?$/i,
    build: () => ({ kind: 'resultDamageEachCreature', fromResult: 'chosen' })
  },
  {
    // "Then create a number of Treasure tokens equal to the other result."
    // The token itself is read by the EXISTING parseTokenSpec, so a body this
    // engine cannot mint (a copy, a rider it would have to drop) refuses the
    // whole sentence rather than creating something else — an unreadable
    // qualifier narrows.
    //
    // The rolled result is consumed by the one-die rung (Ancient Copper
    // Dragon); the chosen/other result belongs to the two-die rung. Bucknard's
    // whole roll-and-pass shape is parsed before these sentence templates.
    re: /^(?:then )?(?:you )?create a number of (.+?) tokens? equal to (that result|the other result|the result)\.?$/i,
    build: (m) => {
      const spec = parseTokenSpec(`create a ${m[1].trim()} token`);
      if (!spec) return { kind: 'unparsed' };
      return {
        kind: 'resultTokens', spec,
        fromResult: /other/i.test(m[2]) ? 'other' : /^the result$/i.test(m[2]) ? 'rolled' : 'chosen'
      };
    }
  },
  {
    // Wild Endeavor's second half. `min 0` at the search request is CR-correct
    // for a search with a stated quality (CR 701.19b — a player may fail to
    // find), and that is the ONLY reason the count is allowed to come up short;
    // a future exact-count search must not cite this comment for a clause that
    // names no quality.
    re: /^(?:then )?search your library for a number of basic land cards equal to the other result, put them onto the battlefield tapped, then shuffle\.?$/i,
    build: () => ({ kind: 'resultBasicLands', fromResult: 'other', tapped: true })
  },
  {
    // Ebony Fly. The keyword list goes through parseKeywordList, so a keyword
    // the engine cannot grant refuses the sentence instead of animating a
    // creature that is missing half of what it was promised.
    re: /^until end of turn, you may have this artifact become an x\/x ([\w ]+?) artifact creature(?: with ([\w, ]+))?, where x is the result\.?$/i,
    build: (m) => {
      const keywords = m[2] ? parseKeywordList(m[2]) : { keywords: [], protection: [] };
      if (!keywords) return { kind: 'unparsed' };
      return {
        kind: 'resultAnimateSelf',
        subtypes: m[1].trim().split(/\s+/).filter(Boolean)
          .map(w => w[0].toUpperCase() + w.slice(1).toLowerCase()),
        keywords: keywords.keywords,
        optional: true
      };
    }
  },
  {
    // Underdark Rift. Registered in TARGETING_KINDS so the ordinary activation
    // ask-flow gathers the target BEFORE any cost is paid (CR 601.2c).
    re: /^put (target artifact, creature, or planeswalker) into its owner'?s library just beneath the top x cards of that library, where x is the result\.?$/i,
    build: (m) => ({ kind: 'resultTuckTarget', target: m[1] })
  },
  {
    // Bag of Tricks, first half.
    re: /^reveal cards from the top of your library until you reveal a creature card with mana value equal to the result\.?$/i,
    build: () => ({ kind: 'resultRevealHunt', filter: 'creature' })
  },
  {
    // Bag of Tricks, second half. Also printed on Audacious Reshapers, whose
    // hunt sentence names an ARTIFACT card and stays unread — so that ability
    // still refuses whole (its shape needs a rollDice head it does not have),
    // and this atom's silence is what keeps it refused.
    re: /^put that card onto the battlefield and the rest on the bottom of your library in a random order\.?$/i,
    build: () => ({ kind: 'huntedToBattlefieldRestBottom' })
  },
  {
    // Maddening Hex. "That player" is the enchanted player, which only the
    // Aura's own attachment knows — hence rung-only rather than a `damage`
    // atom with an unreadable target phrase.
    re: /^this aura deals damage to that player equal to the result\.?$/i,
    build: () => ({ kind: 'resultDamageEnchanted' })
  },
  {
    // The leading "Then" survives on some sentence splits and not others, so
    // both forms are accepted rather than relying on which one the splitter
    // happened to hand over.
    re: /^(?:then )?attach this aura to another one of your opponents chosen at random\.?$/i,
    build: () => ({ kind: 'curseHopRandom' })
  },
  // Mana abilities. Matched first: they never use the stack.
  {
    re: new RegExp(`^add ${COUNT_RE} (\\{[WUBRGC]\\})$`, 'i'),
    build: m => Number.isSafeInteger(toCount(m[1]))
      ? {kind:'mana',produces:m[2].repeat(toCount(m[1]))} : {kind:'unparsed'}
  },
  {
    re: /^add two mana of different colors$/i,
    build: () => ({ kind: 'mana', differentColors: 2 })
  },
  {
    re: /^add ((?:\{[^}]+\}\s*)+)$/i,
    build: (m) => ({ kind: 'mana', produces: m[1].trim() })
  },
  // EDHREC — "Add one mana of any of the exiled card's colors" (Chrome Mox):
  // the colours stamped on the artifact when its imprint was exiled
  // (engine/imprintHand.js); services/rules.js getManaProduction reads them.
  {
    re: /^add one mana of any of the exiled card'?s colou?rs\.?$/i,
    build: () => ({ kind: 'mana', imprintedColors: true })
  },
  {
    // The trailing qualifier ("…in your commander's color identity", "…that a
    // land an opponent controls could produce") restricts WHICH colour, and
    // rules.js getManaProduction is what actually resolves that. Consume it
    // here so the U2 remainder rule does not read it as a dropped effect —
    // otherwise Command Tower, Arcane Signet, Fellwar Stone and Exotic Orchard
    // stop compiling as mana abilities at all.
    re: new RegExp(`^add ${COUNT_RE} mana of any (?:one )?color.*$`, 'i'),
    build: (m) => ({ kind: 'mana', anyColor: toCount(m[1]) ?? 1 })
  },
  {
    re: /^add (?:an amount of )?(\{[^}]+\}) (?:for each|equal to) (.+)$/i,
    build: (m) => {
      // EDHREC cluster 135 — "for each card in target opponent's hand"
      // (Jeska's Will): the target seat's hand, read as it resolves.
      const targetHand = m[2].trim().match(/^cards? in target (opponent|player)'s hand$/i);
      if (targetHand) return { kind: 'mana', produces: m[1], variable: m[2].trim(),
        xFrom: { kind: 'count', zone: 'hand', of: 'subject', filter: null, tapped: null, attacking: null },
        targetPlayer: targetHand[1].toLowerCase() };
      // EDHREC cluster 140 — "equal to the sacrificed creature's mana value"
      // (Sacrifice), read off the additional cost's record.
      const paid = /^the sacrificed /i.test(m[2].trim()) ? parseXDescriptor(m[2].trim()) : null;
      return { kind: 'mana', produces: m[1], variable: m[2].trim(),
        ...(parseCountPhrase(m[2]) ? {xFrom:parseCountPhrase(m[2])} : paid ? { xFrom: paid } : {}) };
    }
  },
  { re: /^add (\{[^}]+\}) or (\{[^}]+\})$/i, build: (m) => ({ kind: 'mana', choice: [m[1], m[2]] }) },
  // 0.8.2 S13 — mana sized by the board, served by getManaProduction:
  // Nykthos (devotion), Three Tree City (creatures of the chosen type),
  // Faeburrow Elder (one of each colour among your permanents); the two
  // "Choose a color." forms are matched whole in parseEffectAtoms.
  {
    re: /^for each colou?r among permanents you control, add one mana of that colou?r\.?$/i,
    build: () => ({ kind: 'mana', variable: 'colorsAmong' })
  },

  // Card flow
  // 0.6.0 E9a — Cultivator Colossus' loop payoff, one atom on purpose
  // ("repeat this process" is the rung's loop, not a separate effect).
  // Sits ABOVE the generic draw template, which would otherwise claim the
  // "draw a card" prefix and leave "and repeat this process" unparsed.
  {
    re: /^draw a card and repeat this process\.?$/i,
    build: () => ({ kind: 'drawAndRepeat' })
  },
  // 0.6.0 E9a — the put-land-from-hand decision (Growth Spiral's back
  // half, Cultivator Colossus' opener). Which land is a real choice, so
  // the atom emits nothing; the put-land rung serves it (the player's
  // pendingCardPick over the hand's lands, the AI's fresh-name policy).
  {
    re: /^put a land card from your hand onto the battlefield( tapped)?\.?$/i,
    build: (m) => ({ kind: 'putLandFromHand', tapped: !!m[1] })
  },
  // EDHREC cluster 150 — Kodama of the East Tree: a permanent card no costlier
  // than the permanent that entered, stamped as put by this ability.
  {
    re: /^put a permanent card with equal or lesser mana value from your hand onto the battlefield\.?$/i,
    build: () => ({ kind: 'putFromHand', types: ['permanent'], tapped: false, mvMax: 'subjectMv', putBy: true })
  },
  // 0.6.0 E10a — the TYPED put ("put a Construct, Robot, or Vehicle card
  // from your hand onto the battlefield", Dr. Eggman's villainous option).
  // Sits BELOW the land form, which keeps its own kind for the E9a rung.
  // Rung-only: which card is a choice.
  // EDHREC cluster 119 — and the mana-value cap Anticausal Vestige prints
  // ("a permanent card with mana value less than or equal to the number of
  // lands you control"), read at resolution by putCandidates.
  {
    re: /^put an? ((?:[\w-]+,?\s+)*?(?:or\s+)?[\w-]+) card( with mana value less than or equal to the number of lands you control)? from your hand onto the battlefield( tapped)?\.?$/i,
    build: (m) => {
      const types = m[1].split(/[,\s]+/).map(w => w.toLowerCase())
        .filter(w => w && w !== 'or' && w !== 'a' && w !== 'an');
      if (types.length === 0) return { kind: 'unparsed' };
      return { kind: 'putFromHand', types, tapped: !!m[3], ...(m[2] ? { mvMax: 'landsYouControl' } : {}) };
    }
  },
  // EDHREC cluster 150 — puts of SEVERAL cards, or by other players: "put any
  // number of creature cards from your hand onto the battlefield" (Ghalta;
  // Wrenn and Seven's lands, tapped), "up to N" (Ugin's −10), and the puts a
  // drawback gives away — "each opponent may put any number of artifact,
  // creature, enchantment, and/or land cards from their hand" (Tempting
  // Wurm), "each other player may put a creature card from their hand"
  // (Hunted Wumpus). The walk (engine/handPutWalk.js) asks each putter.
  {
    re: /^put (any number of|up to (?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)) ((?:[\w-]+,?\s+)*?(?:(?:and\/)?or\s+)?[\w-]+) cards from your hand onto the battlefield( tapped)?\.?$/i,
    build: (m) => {
      const types = putTypeWords(m[2]);
      const upTo = m[1].match(/^up to (.+)$/i);
      const count = upTo ? toCount(upTo[1]) : 'any';
      return types && (count === 'any' || (Number.isInteger(count) && count > 0))
        ? { kind: 'putFromHand', types, tapped: !!m[3], count, optional: true } : { kind: 'unparsed' };
    }
  },
  {
    re: /^each (opponent|other player) may put (any number of|an?) ((?:[\w-]+,?\s+)*?(?:(?:and\/)?or\s+)?[\w-]+) cards? from their hand onto the battlefield\.?$/i,
    build: (m) => {
      const types = putTypeWords(m[3]);
      return types ? { kind: 'putFromHand', types, tapped: false, count: /^any/i.test(m[2]) ? 'any' : 1, optional: true,
        putter: /opponent/i.test(m[1]) ? 'eachOpponent' : 'eachOther' } : { kind: 'unparsed' };
    }
  },
  // EDHREC cluster 59 — the riders on a hand-to-battlefield put (Sneak
  // Attack, Through the Breach): "That creature gains haste." and "Sacrifice
  // the creature at the beginning of the next end step." Riders, not effects
  // of their own: parseEffectAtoms folds each onto the putFromHand directly
  // before it (haste while THIS object stays; a delayed-departure record for
  // the end step, the dash shape) and refuses either without that partner,
  // for the reason the token riders give.
  { re: /^(?:that|the) creature gains haste\.?$/i, build: () => ({ kind: 'putHasteRider' }) },
  {
    re: /^(sacrifice|exile) (?:that|the) creature at the beginning of the next end step\.?$/i,
    build: (m) => ({ kind: 'putDepartureRider', action: m[1].toLowerCase() })
  },
  // 0.7.1 Q10 — Syphon Mind's payoff, and it must sit ABOVE the generic draw
  // template below. That one is unanchored at the end, so "You draw a card for
  // each card discarded this way" matches its "you draw a card" prefix and
  // swallows the remainder — the 0.3.3 U2 bug class. The remainder guard
  // currently catches it and files the clause unparsed, which is the safe
  // answer; this is the specific one.
  //
  // The count is the number of cards actually discarded, which in a two-player
  // game is one per other player who HELD one, so it is a board read rather
  // than a fixed number: an opponent with an empty hand discards nothing and
  // the caster draws nothing.
  // 0.7.20 ZD — "You may play an additional land this turn." (Explore) and
  // "up to two/three additional lands this turn" (Summer Bloom). A one-shot
  // that raises THIS turn's land allowance; the per-turn static form is a
  // static (services/triggers.js extraLandsPerTurnOf) and never reaches here.
  // "May" is not a decision to ask about: the allowance is permission, and
  // permission unused costs nothing.
  {
    re: /^(?:you may )?play (?:an additional land|up to (two|three) additional lands) this turn\.?$/i,
    build: (m) => ({ kind: 'extraLandDrop', amount: m[1] ? ({ two: 2, three: 3 })[m[1].toLowerCase()] : 1 })
  },
  // 0.7.20 ZF — "You gain life equal to the life lost this way." (Gray
  // Merchant of Asphodel, Exsanguinate, Debt to the Deathless). Sized by the
  // loss the SAME ability emitted just before it, which the emitter can read
  // off its own output — never a number of its own.
  {
    re: /^you gain life equal to the life lost this way\.?$/i,
    build: () => ({ kind: 'gainLifeLostThisWay' })
  },
  {
    re: /^you draw a card for each card discarded this way\.?$/i,
    build: () => ({ kind: 'drawPerDiscarded' })
  },
  // 0.7.20 ZB — Kefka, Court Mage: "each player discards a card. Then you draw
  // a card for each card TYPE among cards discarded this way." The count is
  // not knowable when the ability is emitted: the player's discard is a
  // choice served by `pendingDiscardRequest`, so the draw must wait for it.
  // The emitter turns this into DRAW_PER_DISCARDED_TYPES, which the applier
  // either resolves from the cards discarded in the same batch or DEFERS onto
  // the open request (engine/mutations.js). Reported live: the LLM narrated
  // this trigger, could not know what the player would pitch, and so the
  // player discarded and never drew — three times in one game.
  {
    re: /^you draw a card for each card type among cards discarded this way\.?$/i,
    build: () => ({ kind: 'drawPerDiscardedType' })
  },
  {
    // 0.8.0 S10 — The One Ring: "draw a card for each burden counter on The
    // One Ring". Counted at APPLY time (DRAW_PER_COUNTER), because the same
    // ability has just put a counter there and a snapshot would be one short.
    re: new RegExp(`^draw ${COUNT_RE} cards? for each ([\\w+/-]+) counters? on (.+?)\\.?$`, 'i'),
    build: (m) => ({ kind: 'drawPerSelfCounter', per: toCount(m[1]) ?? 1, counterType: m[2], on: m[3].trim() })
  },
  {
    re: /^draw a card for each (.+)$/i,
    build: (m) => {
      const xFrom = parseXDescriptor(m[1]) || casualtyCountOf(m[1]);
      return xFrom ? { kind: 'draw', who: 'you', amount: 'X', xFrom } : { kind: 'unparsed' };
    }
  },
  // EDHREC cluster 66 — Sea Gate Restoration. "Draw cards equal to the
  // number of cards in your hand plus one" is a hand read the emitter sizes
  // at resolution (the spell is on the stack by then, not in the hand); "You
  // have no maximum hand size for the rest of the game" is a seat flag the
  // cleanup step's hand-size reader honours beside its battlefield scan
  // (engine/handSize.js), mirrored and saved like the other seat maps.
  // EDHREC cluster 66 — Valakut Awakening: "Put any number of cards from
  // your hand on the bottom of your library, then draw that many cards plus
  // one." How many is the controller's decision, so the atom never emits;
  // the rung in engine/cardSelectionResolution.js asks a human and answers
  // by policy for a practice seat.
  { re: /^put any number of cards from your hand on the bottom of your library, then draw that many cards plus one\.?$/i, build: () => ({ kind: 'handBottomDraw', plus: 1 }) },
  // EDHREC cluster 108 — "draw that many cards" (Terrasymbiosis): the number
  // the trigger's event carried — the counters just placed — read off the
  // context by the emitter, which emits nothing without one.
  { re: /^(?:you )?draw that many cards\.?$/i, build: () => ({ kind: 'draw', who: 'you', amount: 'thatMany' }) },
  // EDHREC cluster 108 — "Do this only once each turn" is the once-per-turn
  // rider in its imperative wording (Terrasymbiosis); hoisted like "This
  // ability triggers only once each turn".
  // EDHREC cluster 145 (review) — the marker the triggered branch folds: into
  // an optional discover (Pantlaza's once limits the discover, not the
  // trigger), else hoisted to the trigger's once a turn as before.
  { re: /^do this only once each turn\.?$/i, build: () => ({ kind: 'onceEachTurnAction' }) },
  // EDHREC cluster 108 — The Earth Crystal's "Distribute two +1/+1 counters
  // among one or two target creatures you control": the TARGET COUNT decides
  // the split (both on one, one each on two), so no division is asked. Read
  // only when the count equals the counters — "three among one or two" would
  // leave a 2/1 or 1/2 choice this shape cannot express.
  {
    re: /^distribute (two|three|four) \+1\/\+1 counters among (one or two|one, two, or three|one, two, three, or four) target creatures you control\.?$/i,
    build: (m) => {
      const amount = toCount(m[1]), max = m[2].split(/,|\bor\b/).filter(s => s.trim()).length;
      return amount === max ? { kind: 'distributeCounters', counterType: '+1/+1', amount, min: 1, max, target: 'creature you control' } : { kind: 'unparsed' };
    }
  },
  // EDHREC cluster 67 — Sevinne's Reclamation's rider rides its graveyard
  // return (engine/graveyardReturns.js reads the pair). Never emits: the copy
  // is the caster's decision. Chain of Vapor's line is read whole below.
  { re: /^if this spell was cast from a graveyard, you may copy this spell and may choose a new target for the copy\.?$/i, build: () => ({ kind: 'selfCopyRider', when: 'castFromGraveyard', mayRetarget: true, optional: true }) },
  { re: /^draw cards equal to the number of cards in your hand plus one\.?$/i, build: () => ({ kind: 'draw', who: 'you', variable: 'handPlusOne' }) },
  { re: /^you have no maximum hand size for the rest of the game\.?$/i, build: () => ({ kind: 'noMaxHandSize' }) },
  // EDHREC — "Draw cards equal to <size>" (Greater Good's sacrificed power,
  // Last March of the Ents' greatest toughness): the same sized draw.
  // A CLOSED capture, not $-anchored: the template loop parses the tail
  // ("…, then discard three cards") as the sentence's suffix.
  {
    // EDHREC cluster 140 — "You draw …" too, and the paid record's other
    // stats ("the sacrificed artifact's mana value").
    re: /^(?:you )?draw cards equal to (the sacrificed (?:creature|artifact)['’]s (?:power|toughness|mana value)|(?:the )?greatest (?:power|toughness) among creatures you control)/i,
    build: (m) => {
      const xFrom = parseXDescriptor(m[1]);
      return xFrom ? { kind: 'draw', who: 'you', amount: 'X', xFrom } : { kind: 'unparsed' };
    }
  },
  {
    re: new RegExp(`^(?:you )?draw ${COUNT_RE} cards?`, 'i'),
    build: (m) => ({ kind: 'draw', amount: toCount(m[1]) ?? 1, who: 'you' })
  },
  {
    re: new RegExp(`^each opponent draws ${COUNT_RE} cards?`, 'i'),
    build: (m) => ({ kind: 'draw', amount: toCount(m[1]) ?? 1, who: 'opponent', scope: 'each' })
  },
  // EDHREC cluster 120 — "an opponent draws a card" (Baleful Mastery's
  // price): ONE opponent the controller chooses on resolution, a gift — so
  // the engine seat hands it to the opponent least able to use it.
  {
    re: new RegExp(`^an opponent draws ${COUNT_RE} cards?\\.?$`, 'i'),
    build: (m) => ({ kind: 'draw', amount: toCount(m[1]) ?? 1, who: 'opponent', scope: 'chosen', gift: true })
  },
  {
    // Symmetrical draw (Jace Beleren's +2, Howling Mine-style abilities).
    // Step 3D — `scope: 'all'`: every live seat, the caster included.
    re: new RegExp(`^each player draws ${COUNT_RE} cards?`, 'i'),
    build: (m) => ({ kind: 'draw', amount: toCount(m[1]) ?? 1, who: 'each', scope: 'all' })
  },
  {
    // 0.8.0 S9 — Loran of the Third Path: "You and target opponent each draw
    // a card." Two players: you and the one opponent is each player. Step 3D
    // — at a wider table "you and target opponent" is the caster plus ONE
    // chosen seat (`selfAndTarget`); "you and each opponent" is everyone.
    re: new RegExp(`^you and (target opponent|each opponent) each draw ${COUNT_RE} cards?\\.?$`, 'i'),
    build: (m) => ({ kind: 'draw', amount: toCount(m[2]) ?? 1, who: 'each', scope: /^each/i.test(m[1]) ? 'all' : 'selfAndTarget' })
  },
  // 0.6.0 E7b — Bloodgift Demon: "target player draws a card and loses 1
  // life." Must sit ABOVE the unanchored target-player-draws template, which
  // would otherwise claim the prefix and split the card into two atoms the
  // decision rung cannot recognise as one player-target choice.
  // 0.7.20 ZG — the count is COUNT_RE, not (a|an|one|\d+): Sign in Blood
  // prints "draws two cards", and the most-played card on this shape scored
  // refused over a number word the vocabulary already knew.
  {
    re: new RegExp(`^target player draws ${COUNT_RE} cards? and loses (\\d+) life\\.?$`, 'i'),
    build: (m) => ({ kind: 'targetPlayerDrawLose', draw: toCount(m[1]) ?? 1, lose: parseInt(m[2], 10) })
  },
  // 0.6.0 E8c — the punisher's opening clause (Combustible Gearhulk): the
  // TARGET OPPONENT decides whether the controller draws. Its other half is
  // the "If the player doesn't, …" sentence, parsed by the ifTheyDont
  // handler; solePunisher recognises the pair and only the punisher rung
  // may serve it.
  {
    re: new RegExp(`^target opponent may have you draw ${COUNT_RE} cards?\\.?$`, 'i'),
    build: (m) => ({ kind: 'punisherDraw', draw: toCount(m[1]) ?? 1 })
  },
  {
    re: new RegExp(`^target player draws ${COUNT_RE} cards?`, 'i'),
    build: (m) => ({ kind: 'draw', amount: toCount(m[1]) ?? 1, who: 'target', scope: 'player' })
  },
  // 0.6.0 E8c — the punisher's penalty, one atom on purpose: the damage
  // amount is the milled cards' total mana value, known only to the rung
  // that performs the mill, so splitting it would orphan the back-reference
  // ("those cards"). Reached through the ifTheyDont wrapper.
  // 0.7.15 ZJ — the same penalty sized by a COUNTER on the source rather than
  // by a printed number, and worded as life loss rather than damage. The rung
  // already emits CHANGE_LIFE for Gearhulk's "deals damage" (the 0.6.0 E7b
  // limitation), so these are one atom kind and not two — `millFromCounters`
  // is the only difference, and it is read at resolution because it counts a
  // counter this very trigger may be about to add.
  {
    re: /^(?:you )?mill X cards?, where X is the number of ([\w+/-]+) counters? on (?:.+?), and that player loses life equal to the total mana value of those cards\.?$/i,
    build: (m) => ({ kind: 'millSetDamage', millFromCounters: m[1].toLowerCase() })
  },
  {
    re: new RegExp(`^(?:you )?mill ${COUNT_RE} cards?, then this creature deals damage to that player equal to the total mana value of those cards\\.?$`, 'i'),
    build: (m) => ({ kind: 'millSetDamage', mill: toCount(m[1]) ?? 1 })
  },
  { re: new RegExp(`^mill ${COUNT_RE} cards?`, 'i'), build: (m) => ({ kind: 'mill', amount: toCount(m[1]) ?? 1 }) },
  { re: new RegExp(`^target player mills ${COUNT_RE} cards?\\.?$`, 'i'),
    build: m => ({kind:'millPlayer',target:'any player',amount:toCount(m[1])}) },
  // EDHREC cluster 130 — "Target player mills twice X cards." (Drown in Dreams).
  { re: /^target player mills twice X cards?\.?$/i,
    build: () => ({ kind: 'millPlayer', target: 'any player', amount: 'X', xFrom: { kind: 'spellX' }, per: 2 }) },
  // EDHREC cluster 130 — "Return all land cards from your graveyard to the
  // battlefield tapped." inside a sentence list (Will of the Sultai, Lumra).
  { re: /^return all (land|creature|artifact) cards from your graveyard to the battlefield( tapped)?\.?$/i,
    build: m => ({ kind: 'returnAllGraveyard', cardType: m[1].toLowerCase(), tapped: !!m[2] }) },
  // EDHREC — Altar of Dementia: "Target player mills cards equal to the
  // sacrificed creature's power", sized by the paid record.
  {
    re: /^target player mills cards equal to (the sacrificed creature['’]s power|(?:the )?greatest (?:power|toughness) among creatures you control)/i,
    build: m => { const xFrom = parseXDescriptor(m[1]); return xFrom ? { kind: 'millPlayer', target: 'any player', amount: 'X', xFrom } : { kind: 'unparsed' }; }
  },
  // 0.7.1 Q7b — Captain N'ghathrod: "Whenever a Horror you control deals combat
  // damage to a player, THAT PLAYER MILLS THAT MANY CARDS." Both halves of that
  // sentence come from the EVENT rather than the text — who was damaged, and
  // how much — which is why it needed the trigger context widened rather than a
  // cleverer regex.
  {
    re: /^that player mills that many cards\.?$/i,
    build: () => ({ kind: 'millDamagedPlayer' })
  },
  // 0.7.1 Q8 — a mill aimed at PLAYERS rather than at the caster. The existing
  // template is anchored `^mill N cards`, which is the "you mill" form, so
  // every one of these compiled unparsed and rule 9 refused the whole card:
  //   "Each opponent mills fourteen cards"   Fractured Sanity
  //   "Each player mills ten cards"          Breach the Multiverse
  //   "Each player mills two cards"          Extract from Darkness
  //   "defending player mills ten cards"     Nemesis of Reason
  //
  // `defending player` folds into `opponent` and says so: this engine is
  // two-player (`passedInSuccession >= 2` hardcodes it), so on an attack
  // trigger the defending player IS the opponent. In a wider game it would not
  // be, and that is the assumption to revisit rather than a shortcut to forget.
  {
    re: new RegExp(`^each (opponent|player) mills ${COUNT_RE} cards?$`, 'i'),
    build: (m) => {
      const amount = toCount(m[2]);
      return typeof amount === 'number'
        ? { kind: 'millPlayers', who: m[1].toLowerCase(), scope: /opponent/i.test(m[1]) ? 'each' : 'all', amount }
        : { kind: 'unparsed' };
    }
  },
  // EDHREC cluster 137 — "Each opponent mills cards equal to the number of
  // cards in your hand" (The Water Crystal): the same audience, sized by a
  // count the closed vocabulary reads.
  {
    re: /^each (opponent|player) mills cards equal to (.+?)\.?$/i,
    build: (m) => {
      const xFrom = parseXDescriptor(m[2].trim());
      return xFrom ? { kind: 'millPlayers', who: m[1].toLowerCase(), scope: /opponent/i.test(m[1]) ? 'each' : 'all', amount: 'X', xFrom }
        : { kind: 'unparsed' };
    }
  },
  {
    re: new RegExp(`^defending player mills ${COUNT_RE} cards?$`, 'i'),
    build: (m) => {
      const amount = toCount(m[1]);
      return typeof amount === 'number'
        ? { kind: 'millPlayers', who: 'opponent', scope: 'defending', amount }
        : { kind: 'unparsed' };
    }
  },
  { re: new RegExp(`^scry ${COUNT_RE}`, 'i'), build: (m) => ({ kind: 'scry', amount: toCount(m[1]) ?? 1 }) },

  // 0.4.3 Z3 — "look at the top N, then put them back in any order" (Ponder,
  // Brainstorm's back half, Index). Emits NO mutations: the ORDER is a
  // decision, so it is serviced by the reorder rung. `compiledSpellEffects`
  // refuses any card carrying this atom that the rung will not take, for the
  // same reason it refuses an unclaimed search — see the guard there.
  {
    re: new RegExp(`^look at the top ${COUNT_RE} cards? of your library,?\\s*(?:and |then )?put (?:them|it) back in any order$`, 'i'),
    build: (m) => ({ kind: 'reorderTop', amount: toCount(m[1]) ?? 1 })
  },
  { re: new RegExp(`^surveil ${COUNT_RE}`, 'i'), build: (m) => ({ kind: 'surveil', amount: toCount(m[1]) ?? 1 }) },
  // 0.6.0 E9b — Coiling Oracle's reveal-top-and-route trio. The three
  // sentences compile to three atoms; revealRouteShape recognises the trio
  // and toMutations emits ONE deterministic REVEAL_TOP_ROUTE — no decision
  // exists once the card is revealed. A partial trio refuses whole (the
  // guards in compiledTriggerMutations and compiledSpellEffects), so a lone
  // "reveal the top card" can never half-resolve.
  { re: /^reveal the top card of your library\.?$/i, build: () => ({ kind: 'revealTop' }) },
  { re: /^if it's a land card, put it onto the battlefield\.?$/i, build: () => ({ kind: 'routeLandBattlefield' }) },
  { re: /^otherwise, put (?:that card|it) into your hand\.?$/i, build: () => ({ kind: 'routeOtherHand' }) },
  {
    re:new RegExp(`^(?:have )?target (opponent|player) discards? ${COUNT_RE} cards? at random\\.?$`,'i'),
    build:m=>({kind:'randomDiscard',amount:toCount(m[2]),opponentOnly:m[1].toLowerCase()==='opponent'})
  },
  // 0.6.0 E8c — Oildeep Gearhulk's peek-and-pick, three sentences, three
  // atoms: the look, the optional pick (arrives through the may-handler
  // tagged optional), and the discard-then-draw payoff inside the ifYouDo
  // wrapper. soleHandPeekPick recognises the trio; none of these atoms may
  // ever emit inline — the pick is a decision only the rung can ask for.
  { re: /^look at target player's hand\.?$/i, build: () => ({ kind: 'lookTargetHand' }) },
  { re: /^choose a card from it\.?$/i, build: () => ({ kind: 'pickFromHand' }) },
  // 0.6.0 E8c-3 — Burning-Rune Demon's split-search opener. MUST sit ABOVE
  // the generic search template: that one whole-claims every "search your
  // library for … card" sentence and declines the exactly-two phrasing via
  // parseSearchSpec, and a matched-then-declined template BREAKS the loop.
  {
    re: /^search your library for exactly two cards not named ([^.]+?) that have different names\.?$/i,
    build: (m) => ({ kind: 'searchTwoSplit', notNamed: m[1].trim() })
  },
  // Search consumes the WHOLE sentence, including the "put it onto the
  // battlefield, then shuffle" tail. The tail is not a separate effect — it is
  // part of one search, and under the U2 remainder rule an unconsumed tail
  // would make every fetchland's text unparsed.
  //
  // 0.3.4 V1: the tail is now READ rather than merely swallowed, because where
  // the card goes is the whole difference between Demonic Tutor and Vampiric
  // Tutor. parseSearchSpec refuses anything it cannot place.
  {
    // The filter runs up to the word "card", NOT to the first comma — Farseek
    // is "a Plains, Island, Swamp, or Mountain card", and stopping at the
    // comma silently reduced it to Plains alone. A tutor that fetches the
    // wrong land is precisely the kind of confident-wrong-answer this engine
    // refuses elsewhere.
    // 0.4.3 Z1 — "your" OR "their". Path to Exile says "ITS CONTROLLER may
    // search THEIR library", and that whole shape was already handled: the
    // `Its controller …` branch in parseSentence (0.3.4 V3) strips the subject
    // and tags the atoms `who: 'targetController'`, and the `may` branch
    // (0.3.3 U4) tags them `optional`. Both fire before the template loop is
    // reached, so by the time this regex sees the sentence it reads
    // "search their library for a basic land card, …" and the ONLY thing
    // standing between the engine and rank #10 was the possessive pronoun.
    //
    // Worth recording plainly, because this project keeps re-learning it: the
    // first draft of this milestone added a whole separate third-person
    // template, which never matched — the earlier branch had already claimed
    // the sentence. Check what already owns a clause before writing a rung
    // for it.
    re: /^search (?:your|their) library(?: and\/or graveyard)? for (.+?)\s+cards?\b.*$/i, whole: true,
    build: (m, sentence) => parseSearchSpec(m[1].trim(), sentence) || { kind: 'unparsed' }
  },
  // EDHREC cluster 107 — "Each player searches their library for a basic land
  // card, puts it onto the battlefield, then shuffles" (Field of Ruin): the
  // same atom addressed to every live seat. The search rung walks them — a
  // seat the engine answers for searches by policy as a pre-atom of the
  // human's own request, or inline when no human is at the table.
  {
    re: /^each player searches (?:their|his or her) library for (.+?)\s+cards?\b.*$/i, whole: true,
    build: (m, sentence) => {
      const spec = parseSearchSpec(m[1].trim(), sentence);
      return spec ? { ...spec, who: 'each', scope: 'all' } : { kind: 'unparsed' };
    }
  },
  // EDHREC cluster 107 — Finale of Devastation's "If you search your library
  // this way, shuffle": the search rung shuffles the library it searched.
  { re: /^if you search your library this way, shuffle\.?$/i, build: () => ({ kind: 'shuffle', ifLibrarySearched: true }) },
  // EDHREC cluster 107 — Wishclaw Talisman's hand-over, an after-search
  // effect: the opponent is the controller's choice, settled by the search
  // rung before its search and stamped on the atom as `to`.
  { re: /^an opponent gains control of (?:this (?:artifact|permanent|creature|enchantment)|it)\.?$/i, build: () => ({ kind: 'passControlToOpponent' }) },
  // 0.6.0 E8c-3 — Burning-Rune Demon's split search: the follow-on atoms.
  // (The searchTwoSplit opener sits ABOVE the generic search template — a
  // matched-then-declined template BREAKS the loop, so below it these
  // sentences would never be reached.)
  { re: /^reveal those cards\.?$/i, build: () => ({ kind: 'revealChosen' }) },
  { re: /^an opponent chooses one of them\.?$/i, build: () => ({ kind: 'opponentChoosesOne' }) },
  {
    re: /^put the chosen card into your hand and the other into your graveyard(?:, then shuffle(?: your library)?)?\.?$/i,
    build: () => ({ kind: 'splitChosenHandGrave' })
  },

  // Discard (0.3.3 U2). "Discard N cards" — the discarding player picks, so
  // like search this is UI-driven for the human; the AI heuristic picks its
  // worst cards. toMutations emits a DISCARD the applier services.
  {
    re: new RegExp(`^(?:you )?discard ${COUNT_RE} cards?$`, 'i'),
    build: (m) => ({ kind: 'discard', amount: toCount(m[1]) ?? 1, who: 'you' })
  },
  {
    // 0.7.1 Q10 — "each OTHER player" was the one word that refused Syphon
    // Mind. Reported live: the opponent cast it and the player was never asked
    // to discard, because this template missed and rule 9 refused the whole
    // spell. In a two-player game "each other player" IS the opponent, which is
    // why it folds into the same `who` rather than needing a third value.
    re: new RegExp(`^each (?:other )?(?:opponent|player) discards ${COUNT_RE} cards?$`, 'i'),
    build: (m, sentence) => ({
      kind: 'discard', amount: toCount(m[1]) ?? 1,
      who: /each player/i.test(sentence) ? 'each' : 'opponent',
      scope: /each player/i.test(sentence) ? 'all' : 'each'
    })
  },
  {
    // 0.8.2 S13 — "that player discards a card" (the Swords' damaged player):
    // two players, the damaged one is the opponent. Step 3D — the scope says
    // which: a chosen seat (`target`) or the seat the damage clause named
    // (`damaged`).
    re: new RegExp(`^(target (?:opponent|player)|that player) discards ${COUNT_RE} cards?$`, 'i'),
    build: (m) => ({ kind: 'discard', amount: toCount(m[2]) ?? 1, who: 'opponent', scope: subjectScopeOf(m[1]) })
  },
  // 0.6.0 E8c — Oildeep's payoff clause: "that card" is the pick the request
  // channel carries, so this stays one atom with the draw folded in.
  {
    re: /^that player discards that card(?:, then draws a card)?\.?$/i,
    build: (m) => ({ kind: 'discardChosen', draw: /then draws a card/i.test(m[0]) ? 1 : 0 })
  },
  // "…, then shuffle" / "shuffle your library" tails. A real mutation exists
  // for this, so it is an atom rather than something to skip.
  { re: /^shuffle(?: your library)?$/i, build: () => ({ kind: 'shuffle' }) },

  // 0.6.0 E11a — the graveyard-gate cost (Kroxa and Kunoros: "you may
  // exile five cards from your graveyard") and the graveyard-to-library-top
  // recursion (Academy Ruins). WHICH cards is a choice; the graveyard-pick
  // rungs serve both. Never emitted inline.
  {
    re: new RegExp(`^exile ${COUNT_RE} cards? from your graveyard\\.?$`, 'i'),
    build: (m) => ({ kind: 'gyExileGate', count: toCount(m[1]) ?? 1 })
  },
  {
    re: /^put target ((?:[\w-]+\s+){0,3})cards? from your graveyard on top of your library\.?$/i,
    build: (m) => ({ kind: 'gyToTop', filter: (m[1] || '').trim() || 'card' })
  },
  // 0.6.0 E12a — the impulse-exile pair (Villainous Wealth; Kotis' half
  // once event payloads reach the compiled path). X is the SPELL's X, read
  // from the stack item at resolution, so both atoms are rung-only.
  {
    re: /^target opponent exiles the top x cards of their library\.?$/i,
    build: () => ({ kind: 'exileTopTargetX' })
  },
  // 0.6.0 E12b — Kotis' opener. X is the COMBAT DAMAGE just dealt, which
  // only the trigger's payload knows, so this is rung-only like its
  // Villainous Wealth sibling.
  {
    re: /^exile the top x cards of their library, where x is the amount of damage dealt\.?$/i,
    build: () => ({ kind: 'exileTopDamageX' })
  },
  {
    // The may-handler strips "you may" and recurses before the template
    // loop is reached, so the anchored form has to accept both.
    re: /^(?:you may )?cast any number of spells with mana value x or less from among them without paying their mana costs\.?$/i,
    build: () => ({ kind: 'castExiledFreeX' })
  },

  // ── 0.7.19 — the impulse-exile cluster. ───────────────────────────────────
  // Every atom below is RUNG-ONLY and every one of them is anchored on the
  // WHOLE printed sentence. Anchoring whole is what keeps a template from
  // arming a rung on text it only half-read: these all grant a PLAY
  // PERMISSION, and a permission granted without its qualifier is the one
  // over-claim this engine can never take back (the card is already exiled).

  // Etali, Primal Storm. One atom, not two: the exile and the free-cast
  // permission are the same grant, and serving only the exile half would be
  // the hideaway anti-pattern — a cost with no payoff.
  {
    re: /^(?:you may )?cast a spell with mana value (\d+) or less from your hand without paying its mana cost\.?$/i,
    build: m => ({ kind: 'castFromHandFree', maxManaValue: Number(m[1]) })
  },
  {
    re: /^(?:you may )?cast a spell with mana value x or less from your hand without paying its mana cost, where x is the number of attacking creatures\.?$/i,
    build: () => ({ kind: 'castFromHandFree', maxManaValue: 'attackers' })
  },
  {
    re: /^exile the top card of each player'?s library, then you may cast any number of spells from among those cards without paying their mana costs\.?$/i,
    build: () => ({ kind: 'impulseEachFree', amount: 1 })
  },
  {
    re: /^each player exiles cards from the top of their library until they exile a nonland card\.?$/i,
    build: () => ({ kind: 'exileEachUntilNonland' })
  },
  {
    re: /^(?:you may )?cast any number of spells from among the nonland cards exiled this way without paying their mana costs\.?$/i,
    build: () => ({ kind: 'castEachExiledNonlandFree' })
  },
  // Brainstealer Dragon's opener. The OPPONENTS' libraries, not each player's
  // — a distinct sentence from Etali's above, and the difference is whose card
  // leaves, so they stay separate atoms rather than one with a flag.
  {
    re: /^exile the top card of each opponent'?s library\.?$/i,
    build: () => ({ kind: 'exileTopOpponents', amount: 1 })
  },
  // The unbounded permission Brainstealer Dragon and Fiend of the Shadows both
  // print: no window, it lasts "for as long as it remains exiled". That is
  // E12a's shape (`permissionLapsed` treats a missing expiry as never lapsing),
  // and the CARD LEAVING EXILE is what ends it — `castableFromExile` re-checks
  // the zone at every read, which is the only reason an unbounded stamp is safe.
  //
  // The may-handler strips "You may" and recurses, so the anchored form has to
  // accept both. Gonti, Night Minister prints "THEY may play that card…",
  // which neither this nor the may-handler matches — it stays unread, because
  // "they" is the damaged creature's controller and not necessarily this
  // ability's controller, and guessing that wrong hands a card to the wrong side.
  {
    re: /^(?:you may )?play (?:that card|those cards) for as long as (?:it remains|they remain) exiled\.?$/i,
    build: () => ({ kind: 'playExiledUnbounded', verb: 'play' })
  },
  {
    re: /^exile cards equal to its power from the top of its owner's library\.?$/i,
    build: () => ({ kind: 'exileTopSubjectPower' })
  },
  {
    re: /^(?:you may )?cast spells from among those cards for as long as they remain exiled, and mana of any type can be spent to cast them\.?$/i,
    build: () => ({ kind: 'castExiledUnboundedAnyType' })
  },
  // Brainstealer's third sentence — a payment rider on the permission above,
  // honoured at the two cast-payment sites via `castCostUnderPermission`.
  {
    re: /^if you cast a spell this way, you may spend mana as though it were mana of any color to cast it\.?$/i,
    build: () => ({ kind: 'anyColorRider' })
  },
  // Fiend of the Shadows. "That player" is the one this creature just dealt
  // combat damage to, which only the trigger payload names — rung-only, and
  // the pair with the permission above is what `soleThief` checks.
  {
    re: /^that player exiles a card from their hand\.?$/i,
    build: () => ({ kind: 'exileHandOfDamaged' })
  },
  // Chaos Wand's dig trio. Three sentences, three atoms, all rung-only: the
  // walk down the library is a loop no mutation expresses, the free cast rides
  // a permission, and the leftovers go back at a moment only the rung knows.
  {
    re: /^target opponent exiles cards from the top of their library until they exile an instant or sorcery card\.?$/i,
    build: () => ({ kind: 'digToInstantSorcery' })
  },
  {
    re: /^(?:you may )?cast that card without paying its mana cost\.?$/i,
    build: () => ({ kind: 'castDugFree' })
  },
  {
    // The leading "Then" is stripped by parseSentence before any template is
    // consulted, so this is anchored on the remainder.
    re: /^put the exiled cards that weren'?t cast this way on the bottom of that library in a random order\.?$/i,
    build: () => ({ kind: 'bottomUncastDug' })
  },
  // Captain N'ghathrod's end step, printed as two sentences and split into two
  // by the sentence walker before any template is consulted — so they are two
  // atoms that only `soleStealMilled` may pair. "Put there from their library
  // this turn" is the whole restriction, answered by the `milledTurn` stamp
  // MILL now writes; without it there is no milled-this-turn memory anywhere.
  //
  // The destination atom is deliberately its own kind rather than a generic
  // "put onto the battlefield": "it" is the pick the sentence before it made,
  // and nothing but the rung holding that pick can deliver it.
  // 0.7.21 ZJ — Emry, Lurker of the Loch: "Choose target artifact card in your
  // graveyard. You may cast that card this turn." The first sentence is a
  // graveyard-zone pick (a resolution-time pick, CR 115.10c, like every
  // non-battlefield "target" here); the second is the playExiledWindow atom
  // the impulse cluster already parses. Rung-only, paired by
  // soleGraveyardCastWindow, served by the activated rung in resolution.js.
  // Reported live: the AI activated Emry twice, the LLM narrated "may cast
  // that card this turn", and its cast was then rejected for want of a real
  // permission on the card.
  {
    re: /^choose target ([\w' -]+?) card in your graveyard\.?$/i,
    build: (m) => ({ kind: 'chooseGraveyardCard', filterTypes: m[1].trim().toLowerCase().split(/\s+or\s+/) })
  },
  {
    re: /^choose target artifact or creature card in an opponent'?s graveyard that was put there from their library this turn\.?$/i,
    build: () => ({ kind: 'stealMilled', filter: ['artifact', 'creature'] })
  },
  {
    // MEASURED SIDE-EFFECT, and the reason it is safe: the corpus routing sweep
    // shows this sentence also appears inside Lorcan, Warlock Collector's
    // trigger, where it turns one `unparsed` atom into this one and lets the
    // `ifYouDo` wrapper around it parse. Lorcan's verdict does not move —
    // the ability still carries two unread clauses, this kind is rung-only, and
    // `soleStealMilled` demands `stealMilled` in front of it — so the card stays
    // refused exactly as before. Reclassifying a clause is not arming a rung.
    re: /^put it onto the battlefield under your control\.?$/i,
    build: () => ({ kind: 'putChosenUnderYourControl' })
  },
  // 0.6.2 G3 — the roll itself. "Roll a d20" / "roll a d6" / "roll two dice".
  // Rung-only: the RESULT decides which outcome row runs, and a number that
  // does not exist yet cannot be turned into mutations at compile time.
  {
    re: new RegExp(`^rolls? (?:a |an )?(?:d(\\d+)|${COUNT_RE} dice)\\.?$`, 'i'),
    build: (m) => ({
      kind: 'rollDice',
      count: m[1] ? 1 : (toCount(m[2]) ?? 1),
      // "roll two dice" with no die named is a d20 in every printed case in
      // this corpus; the die size is only ever spelled out as dN.
      sides: m[1] ? parseInt(m[1], 10) : 20
    })
  },
  // 0.6.2 G2 — look at the top N, take one, bottom the rest (Harald King of
  // Skemfar, Elvish Rejuvenator, Belisarius Cawl). Three atoms because the
  // three clauses are three sentences, and the middle one is the only part
  // that varies: what may be taken and where it goes.
  //
  // This is NOT the search rung. A tutor sees the whole library and SHUFFLES
  // afterwards; this sees exactly N cards and puts the leftovers on the
  // BOTTOM, leaving the rest of the library in the order it was already in.
  // Shuffling here would quietly destroy a scry or an Oracle of Mul Daya set-up.
  {
    re: new RegExp(`^look at the top ${COUNT_RE} cards? of your library\\.?$`, 'i'),
    build: (m) => ({ kind: 'lookTopN', amount: toCount(m[1]) ?? 1 })
  },
  {
    // "You may reveal an Elf, Warrior, or Tyvar card from among them and put
    // it into your hand." / "You may put a land card from among them onto the
    // battlefield tapped." The filter phrase goes through parseSearchFilter —
    // the same parser the tutor rung uses, so a filter this can express is
    // exactly a filter that rung can express, and the two cannot drift.
    re: /^(?:you may )?(?:reveal|put) ((?:[\w'-]+[,\s]+){0,6}?[\w'-]+) cards? from among them(?: and put (?:it|that card))? (?:into your hand|onto the battlefield)( tapped)?\.?$/i,
    build: (m, raw) => {
      const filter = parseSearchFilter(m[1]);
      if (!filter) return { kind: 'unparsed', raw };
      return {
        kind: 'takeLooked',
        filter,
        to: /onto the battlefield/i.test(raw) ? 'battlefield' : 'hand',
        tapped: Boolean(m[2]),
        // Every printed form of this is "you MAY". A mandatory one would need
        // the picker to refuse an empty answer, which it cannot do today.
        optional: /you may/i.test(raw)
      };
    }
  },
  {
    // The leftovers. "in a random order" is the printed wording and it is
    // load-bearing: a deterministic bottom is a stacked deck the player can
    // read off later.
    re: /^put the rest on the bottom of your library in a random order\.?$/i,
    build: () => ({ kind: 'bottomRest' })
  },
  // 0.7.19 — the same three clauses aimed at an OPPONENT's library (Gonti,
  // Lord of Luxury). They arrive as ONE sentence joined by commas rather than
  // as three, so they are chained through the template loop's suffix walk: the
  // first two are ^-anchored only, and the last closes the sentence.
  //
  // `whose:'opponent'` is the whole difference and it is a real one — the
  // library looked at, the bottom the leftovers go to, and the log side all
  // follow it. Defaulting to the controller (the field's absence) leaves every
  // G2 call site bit-identical, which is what keeps Harald and Elvish
  // Rejuvenator out of this change.
  {
    re: new RegExp(`^look at the top ${COUNT_RE} cards? of target opponent'?s library`, 'i'),
    build: (m) => ({ kind: 'lookTopN', amount: toCount(m[1]) ?? 1, whose: 'opponent' })
  },
  {
    // DECLARED LIMIT: exiled FACE UP. There is no face-down representation in
    // this engine and the enactor prompt names every exiled card, so hiding it
    // would be a claim the code cannot keep (the 0.7.7 W5 precedent, verbatim).
    re: /^exile one of them face down/i,
    build: () => ({ kind: 'takeLooked', filter: { any: true }, to: 'exile', grantCast: true })
  },
  {
    re: /^put the rest on the bottom of that library in a random order\.?$/i,
    build: () => ({ kind: 'bottomRest', whose: 'opponent' })
  },
  // Gonti permits spending any mana type, including for a colorless pip.
  {
    re: /^cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell\.?$/i,
    build: () => ({ kind: 'grantExiledCast', free: false, anyColor: true, anyType: true })
  },
  // 0.6.2 G1 — the SELF impulse: exile the top N of YOUR OWN library, then
  // play them inside a WINDOW. Its E12a sibling above exiles a target
  // opponent's library for free casts that never expire; this one is your
  // own library, at full cost, and it closes.
  //
  // Two atoms rather than one because the halves appear apart: Tectonic
  // Giant puts "Choose one of them." between them, which is a pick nothing
  // serves yet — so it compiles to three effects, `soleSelfImpulse` refuses
  // it, and the card stays honestly silent instead of half-resolving.
  {
    re: new RegExp(`^exile the top (?:${COUNT_RE} )?cards? of your library\\.?$`, 'i'),
    build: (m) => ({ kind: 'exileTopSelf', amount: toCount(m[1]) ?? 1 })
  },
  // 0.7.19 — Dream Pillager's opener. "That many" is the combat damage just
  // dealt, which lives ONLY on the trigger's payload, so the count is a NAMED
  // member ('damage') rather than a number: `soleSelfImpulse` splits it out the
  // way it already splits X, and only a rung that HAS the payload may serve it.
  // Coercing it to a number would slice zero cards and report success.
  {
    re: /^exile that many cards from the top of your library\.?$/i,
    build: () => ({ kind: 'exileTopSelf', amount: 'damage' })
  },
  {
    // "Until the end of your next turn, you may play those cards."  (Prosper,
    // Light Up the Stage, Ignite the Future)
    // "Until end of turn, you may cast spells from among them."     (Apex of Power)
    // The duration is the whole difference between the two, and getting it
    // wrong is invisible: a window that closes a turn late is a free extra
    // card, and one that closes early is a card the player watched vanish.
    re: /^until (?:the )?end of (your next )?turn, you may (?:play|cast) (?:that card|those cards|spells from among (?:them|those exiled cards))\.?$/i,
    build: (m, raw) => ({
      kind: 'playExiledWindow',
      duration: m[1] ? 'endOfNextTurn' : 'endOfTurn',
      // PLAY covers playing a land; CAST does not. Villainous Wealth says
      // cast, which is why the E12a stamp skips lands unconditionally — this
      // shape needs the distinction rather than that assumption.
      verb: /you may play/i.test(raw) ? 'play' : 'cast',
      free: false
    })
  },
  {
    // 0.7.3 S4 — the same window in its other printed templating: "You may
    // play it this turn." (Chaos Channeler's dice rows, Laelia-era wording).
    // The may-handler strips the leading "you may" and recurses, so this
    // template matches the STRIPPED inner form (and tolerates the unstripped
    // one, should a path reach it whole). Duration is end of THIS turn;
    // verb distinction as above.
    re: /^(?:you may )?(play|cast) (?:it|them|that card|those cards) this turn\.?$/i,
    build: (m) => ({
      kind: 'playExiledWindow',
      duration: 'endOfTurn',
      verb: m[1].toLowerCase() === 'play' ? 'play' : 'cast',
      free: false
    })
  },
  // 0.7.19 — Ignite the Future's third sentence. A RIDER on the window right
  // above it, not an effect of its own: it waives the cost of the cards the
  // window already granted, and only on the casting that came from a graveyard.
  // Rung-only, and read only as `soleSelfImpulse`'s optional third member —
  // whether this spell was cast from a graveyard is a fact about ONE cast, and
  // only the stack item knows it (the `exileOnResolve` flashback marker).
  {
    re: /^if this spell was cast from a graveyard, you may play cards this way without paying their mana costs\.?$/i,
    build: () => ({ kind: 'windowFreeIfGraveyard' })
  },
  // 0.7.19 — Apex of Power's second sentence, on the same terms: cast-from-hand
  // is a fact about one cast that only the stack item knows, and WHICH colour
  // is a decision. Rung-only; `soleApexShape` is the one answer that pairs it
  // with the impulse above it.
  {
    re: /^if this spell was cast from your hand, add ten mana of any one color\.?$/i,
    build: () => ({ kind: 'handCastMana', amount: 10 })
  },
  // 0.6.0 E11b — Scrap Trawler's inverted recursion: "return to your hand
  // target artifact card in your graveyard with lesser mana value" — the
  // comparison is against the trigger SUBJECT (the artifact that just
  // died), known only to the rung. Rung-only.
  {
    re: /^return to your hand target ((?:[\w-]+\s+){0,3})cards? in your graveyard with lesser mana value(?:\s+than\s+(?:it|that\s+\w+))?\.?$/i,
    build: (m) => ({ kind: 'gyToHandLesser', filter: (m[1] || '').trim() || 'card' })
  },
  // 0.7.7 H2 — hideaway's payoff half. "You may play the exiled card without
  // paying its mana cost" refers to the ONE card this permanent hid away, which
  // 0.7.7 W5 tagged `hideawayOf` when it exiled it — so the emitter has a way
  // to find it that does not depend on guessing which exiled card was meant.
  // 0.7.19 — the TRAILING condition Spinerock Knoll and Mosswort Bridge print
  // ("…if an opponent was dealt 7 or more damage this turn"). Read here rather
  // than left to the enactor because the emitter has to GATE on it: a payoff
  // that grants the free cast unconditionally is strictly better than printed,
  // which is the over-claim direction nobody notices. An unreadable condition
  // returns `unparsed` and the whole hideaway keeps refusing (0.7.7's guard).
  {
    re: /^plays? the exiled cards?(?:\s+without paying (?:its|their) mana costs?)?(?:\s+if\s+(.+?))?\.?$/i,
    build: (m, raw) => {
      if (!m[1]) return { kind: 'playHideaway', free: true };
      const condition = parseHideawayCondition(m[1]);
      return condition
        ? { kind: 'playHideaway', free: true, condition }
        : { kind: 'unparsed', raw };
    }
  },

  {
    re: /^change a target of target spell or ability to this creature\.?$/i,
    build: () => ({kind:'redirectTargetToSource'})
  },

  // Graveyard recursion (0.3.1 S3). Like `search`, these are UI-driven — the
  // player picks the card — so toMutations deliberately emits nothing and the
  // registry entry in effects.js services the choice. Parsing them here still
  // matters: it is what makes a loyalty ability like Liliana's −3 readable,
  // and what stops them counting as unknown text in the coverage report.
  {
    re: /^return this card from your graveyard to (your hand|the battlefield)( tapped)?\.?$/i,
    build: m => ({ kind: 'returnSelfFromGraveyard', destination: /hand/i.test(m[1]) ? 'hand' : 'battlefield', tapped: !!m[2] })
  },
  {
    re: /^return target (creature|permanent|artifact) card with mana value (\d+|X) or less from your graveyard to the battlefield(?:, where X is the amount of life you gained this turn)?\.?$/i,
    build: (m, raw) => m[2].toUpperCase() === 'X' && !/where X is the amount of life you gained this turn/i.test(raw)
      ? { kind: 'unparsed' }
      : { kind: 'graveyardReturn', filter: m[1].toLowerCase(),
        maxManaValue: m[2].toUpperCase() === 'X' ? 'lifeGainedThisTurn' : Number(m[2]) }
  },
  {
    re: /^put target card from a graveyard on top of its owner's library\.?$/i,
    build: () => ({kind:'graveyardReturn',filter:'card',anyGraveyard:true,destination:'library'})
  },
  {
    re: /^put target creature card from a graveyard onto the battlefield under your control\.?$/i,
    build: () => ({kind:'graveyardReturn',filter:'creature',anyGraveyard:true,optional:false})
  },
  {
    re: /^(?:you may\s+)?(?:returns?|puts?)\s+(?:target\s+|a\s+|each\s+)?((?:[\w-]+\s+){0,3})creature\s+cards?\s+from\s+(?:your|a|their)\s+graveyard\s+(?:to|onto)\s+the\s+battlefield/i,
    build: (m) => ({ kind: 'reanimate', filter: `${m[1] || ''}creature`.trim() })
  },
  {
    // 0.7.7 O1 — the filter slot reads a SECOND alternative: Overlord of the
    // Balemurk's "a non-Avatar creature card or a planeswalker card". One
    // 3-word run followed by `card` cannot reach across eight words and an
    // `or`, and there is no backtrack path, so the whole clause — mill and
    // all — collapsed to a single `unparsed` atom and the trigger did nothing
    // four times in one game. The two runs are joined with " or " because
    // `matchesFilter` already splits filters on `or` (abilityCosts.js), so the
    // disjunction is answered in the one place every filtered pool asks.
    re: /^(?:you may\s+)?returns?\s+(?:another\s+)?(?:target\s+|an\s+|a\s+)?((?:[\w-]+\s+){0,3})cards?(?:\s+or\s+(?:an\s+|a\s+)?((?:[\w-]+\s+){0,3})cards?)?\s+from\s+(?:your|a|their)\s+graveyard\s+to\s+(?:your|their)\s+hand/i,
    build: (m) => {
      const filter = recursionFilterOf(m);
      // Declining the way every other template does — "not mine", so the
      // sentence stays unread rather than becoming a filter nothing matches.
      return SELF_REF_FILTER.test(filter) ? { kind: 'unparsed' } : { kind: 'regrowth', filter };
    }
  },

  // ---- Life sized by a COUNT (0.7.19) ----
  //
  // ORDER IS LOAD-BEARING: every one of these sentences begins with a phrase
  // the plain templates below match. "You gain 1 life for each Elf on the
  // battlefield" matches `^you gain N life`, the suffix walk then hands
  // "for each Elf on the battlefield" to a parser that reads nothing, and the
  // WHOLE sentence refuses — which is exactly what happened to all five of
  // these cards before this block existed. They must be tried first.
  //
  // The magnitude rides the SAME `xFrom` rail every other X-valued atom uses,
  // so it inherits the guarantee that matters: `toMutations`' pre-scan refuses
  // the whole ability when the count cannot be evaluated, rather than emitting
  // a life change of NaN or of an invented zero. `per` is the multiplier the
  // sentence prints ("gain 1 life FOR EACH"), kept separate from the count so
  // a printed 2 and a count of 3 cannot be confused for each other.
  //
  // None of these atoms carries a `.target` field, deliberately: they resolve
  // INLINE on the compiled-trigger rail, which has nothing to ask a target
  // with. "Target opponent" is the only opponent in a two-player game, the
  // same resolution the plain `loses N life` template below already takes.
  {
    // Wellwisher, Dwynen Gilt-Leaf Daen.
    re: new RegExp(`^you gain ${COUNT_RE} life for each (.+)$`, 'i'),
    build: (m) => {
      const per = toCount(m[1]);
      const count = parseXDescriptor(m[2]) || casualtyCountOf(m[2]);
      return (typeof per === 'number' && count)
        ? { kind: 'life', who: 'you', sign: 1, per, xFrom: count }
        : { kind: 'unparsed' };
    }
  },
  {
    // Guiltfeeder. "Defending player" is the opponent here for the same reason
    // "target opponent" is: this engine seats exactly two players.
    // 0.8.0 S10 — The One Ring's upkeep: "you lose 1 life for each burden
    // counter on The One Ring". The descriptor names the card; resolution
    // checks it is the source and reads the live tally.
    re: new RegExp(`^you lose ${COUNT_RE} life for each ([\\w+/-]+) counters? on (.+?)\\.?$`, 'i'),
    build: (m) => {
      const per = toCount(m[1]);
      const xFrom = parseXDescriptor(`the number of ${m[2]} counters on ${m[3].trim()}`);
      return (typeof per === 'number' && xFrom?.kind === 'selfCounters')
        ? { kind: 'life', sign: -1, per, xFrom }
        : { kind: 'unparsed' };
    }
  },
  {
    // Step 3D — the subject phrase is captured for its SCOPE (each / target /
    // defending); the count moves one group along.
    re: new RegExp(`^(each opponent|target opponent|target player|defending player) loses ${COUNT_RE} life for each (.+)$`, 'i'),
    build: (m) => {
      const per = toCount(m[2]);
      const count = parseCountPhrase(m[3]);
      return (typeof per === 'number' && count)
        ? { kind: 'life', who: 'opponent', scope: subjectScopeOf(m[1]), sign: -1, per, xFrom: count }
        : { kind: 'unparsed' };
    }
  },
  {
    // Shaman of the Pack.
    re: /^(each opponent|target opponent|target player) loses life equal to the number of (.+)$/i,
    build: (m) => {
      const count = parseCountPhrase(m[2]);
      return count
        ? { kind: 'life', who: 'opponent', scope: subjectScopeOf(m[1]), sign: -1, per: 1, xFrom: count }
        : { kind: 'unparsed' };
    }
  },
  {
    // Skemfar Shadowsage, mode 1. The where-tail is the whole magnitude, so
    // the sentence is claimed only when the tail is in the vocabulary.
    re: /^each opponent loses X life, where X is (.+)$/i,
    build: (m) => {
      const count = parseCountPhrase(m[1]);
      return count
        ? { kind: 'life', who: 'opponent', scope: 'each', sign: -1, per: 1, xFrom: count }
        : { kind: 'unparsed' };
    }
  },
  {
    // Skemfar Shadowsage, mode 2.
    re: /^you gain X life, where X is (.+)$/i,
    build: (m) => {
      const count = parseCountPhrase(m[1]);
      return count
        ? { kind: 'life', who: 'you', sign: 1, per: 1, xFrom: count }
        : { kind: 'unparsed' };
    }
  },
  {
    // Marionette Master. `selfPower` reads the LIVE board through
    // effectiveStats, so the three +1/+1 counters Fabricate put on her are in
    // the number — and so is the anthem that was not there at compile time.
    re: /^(target opponent|each opponent|target player) loses life equal to this creature's power$/i,
    build: (m) => ({ kind: 'life', who: 'opponent', scope: subjectScopeOf(m[1]), sign: -1, per: 1, xFrom: { kind: 'selfPower' } })
  },

  // Life
  {
    // EDHREC — "that much" is the EVENT's amount, nowhere in the card's text:
    // the life just gained (Sanguine Bond, Vito, Enduring Tenacity) or the
    // life just lost (Exquisite Blood, Bloodthirsty Conqueror). Carried as
    // 'thatMuch' with the sign beside it, resolved by the emitter off the
    // trigger payload, refused WHOLE by the pre-scan when no event supplied
    // one — the 'X' precedent one template down. Ahead of the printed-count
    // templates so "that much" can never read as a count.
    re: /^(target opponent|each opponent|target player|that player) loses that much life\.?$/i,
    build: (m) => ({ kind: 'life', amount: 'thatMuch', sign: -1, who: 'opponent', scope: subjectScopeOf(m[1]) })
  },
  {
    re: /^you gain that much life\.?$/i,
    build: () => ({ kind: 'life', amount: 'thatMuch', sign: 1, who: 'you' })
  },
  // EDHREC cluster 141 — Angel of Destiny: the controller and the player the
  // creature hit (the event's defender).
  {
    re: /^you and that player each gain that much life\.?$/i,
    build: () => ({ kind: 'life', amount: 'thatMuch', sign: 1, who: 'selfAndDamaged' })
  },
  {
    re: new RegExp(`^you gain ${COUNT_RE} life`, 'i'),
    build: (m) => ({ kind: 'life', amount: toCount(m[1]) ?? 1, who: 'you' })
  },
  // EDHREC cluster 149 — halves. A life total halved and rounded as printed,
  // sized for the player the atom addresses AS IT RESOLVES (resolveXAmount's
  // 'half' over 'playerLife'): Ebonblade Reaper's own loss when it attacks,
  // the damaged player's (Ebonblade Reaper, Unstoppable Slasher's "they",
  // Quietus Spike).
  {
    re: /^you lose half your life, rounded (up|down)\.?$/i,
    build: m => ({ kind: 'life', who: 'you', sign: -1, per: 1, xFrom: { kind: 'half', of: { kind: 'playerLife' }, round: m[1].toLowerCase() } })
  },
  {
    re: /^(that player|they|target player|target opponent|each opponent) loses? half (?:their|his or her) life, rounded (up|down)\.?$/i,
    build: m => ({ kind: 'life', who: 'opponent', scope: /^they$/i.test(m[1]) ? 'damaged' : subjectScopeOf(m[1]), sign: -1, per: 1,
      xFrom: { kind: 'half', of: { kind: 'playerLife' }, round: m[2].toLowerCase() } })
  },
  // …and "that player's life total becomes N" (Master of Cruelties): the
  // player gains or loses the difference (CR 119.5), read as it resolves.
  {
    re: /^(that player|target player|target opponent|each opponent)['’]s life total becomes (\d+)\.?$/i,
    build: m => ({ kind: 'setLife', who: 'opponent', scope: subjectScopeOf(m[1]), value: Number(m[2]) })
  },
  // Soulgorger Orgg: "you lose all but 1 life" — and the amount lost is
  // remembered on the source for its leaves-the-battlefield half.
  // Master of Cruelties' rider: the source assigns no combat damage in THIS
  // combat (stamped with the combat, read by services/combatResolve.js).
  { re: /^this creature assigns no combat damage this combat\.?$/i, build: () => ({ kind: 'noCombatDamage' }) },
  { re: /^you lose all but (one|1) life\.?$/i, build: () => ({ kind: 'loseAllButOne' }) },
  { re: /^you gain life equal to the life you lost when it entered\.?$/i, build: () => ({ kind: 'gainEntryLifeLoss' }) },
  // A library halved: "target player mills half their library, rounded
  // down" (Traumatize; Overture's "target opponent"), and every opponent's
  // (Maddening Cacophony kicked).
  {
    re: /^(target player|target opponent) mills half (?:their|his or her) library, rounded (up|down)\.?$/i,
    build: m => ({ kind: 'millPlayer', target: /opponent/i.test(m[1]) ? 'opponent' : 'any player', amount: 'X',
      xFrom: { kind: 'half', of: { kind: 'librarySize' }, round: m[2].toLowerCase() } })
  },
  {
    re: /^each (opponent|player) mills half (?:their|his or her) library, rounded (up|down)\.?$/i,
    build: m => ({ kind: 'millPlayers', who: m[1].toLowerCase(), scope: /opponent/i.test(m[1]) ? 'each' : 'all', amount: 'X',
      xFrom: { kind: 'half', of: { kind: 'librarySize' }, round: m[2].toLowerCase() } })
  },
  // The card's own X halved: "draw half X cards, rounded down" (Wan Shi
  // Tong's entry). `costX` is rebound as its sibling atoms are (the entry's X
  // on a self-entry trigger, the spell's X on a spell).
  {
    re: /^(?:then )?draw half X cards?, rounded (up|down)\.?$/i,
    build: m => ({ kind: 'draw', who: 'you', amount: 'X', xFrom: { kind: 'half', of: { kind: 'costX' }, round: m[1].toLowerCase() } })
  },
  {
    // 0.7.20 ZF — an X here is the SPELL's own X (Exsanguinate, Torment of
    // Hailfire's cousins): carried as 'X' with the sign beside it, resolved by
    // the emitter off the stack item, refused by the pre-scan when there is
    // none. Before this `-(toCount('X'))` was NaN, which the emitter dropped
    // in silence — a loss that never happened while the rest of the card
    // resolved, exactly the half-resolution rule 9 forbids.
    re: new RegExp(`^you lose ${COUNT_RE} life`, 'i'),
    build: (m) => (toCount(m[1]) === 'X'
      ? { kind: 'life', amount: 'X', sign: -1, who: 'you' }
      : { kind: 'life', amount: -(toCount(m[1]) ?? 1), who: 'you' })
  },
  {
    // Step 3D — the subject is captured for its scope; "defending player
    // loses N life" joins the alternation (the same audience, one scope on).
    re: new RegExp(`^(each opponent|target player|target opponent|defending player) loses ${COUNT_RE} life`, 'i'),
    build: (m) => (toCount(m[2]) === 'X'
      ? { kind: 'life', amount: 'X', sign: -1, who: 'opponent', scope: subjectScopeOf(m[1]) }
      : { kind: 'life', amount: -(toCount(m[2]) ?? 1), who: 'opponent', scope: subjectScopeOf(m[1]) })
  },

  // 0.8.4 S18 — winning and losing the game. "You win the game" sits at
  // the end of a conditional on every printing in the corpus (Mechanized
  // Production, Hellkite Tyrant, Biovisionary); the atom itself is the
  // whole sentence, and the applier's WIN_GAME / LOSE_GAME write the same
  // record checkGameEnd does.
  { re: /^you win the game\.?$/i, build: () => ({ kind: 'winGame' }) },
  { re: /^you lose the game\.?$/i, build: () => ({ kind: 'loseGame', who: 'you' }) },
  { re: /^each opponent loses the game\.?$/i, build: () => ({ kind: 'loseGame', who: 'opponent', scope: 'each' }) },
  // EDHREC cluster 144 — Angel of Destiny: the players this creature attacked
  // this turn (the live source's attackedPlayersThisTurn — not a
  // planeswalker's controller).
  { re: /^each player this creature attacked this turn loses the game\.?$/i, build: () => ({ kind: 'loseGame', who: 'attackedBySource' }) },
  // …and Ghirapur Orrery's "that player draws three cards": the player whose
  // step it is (the event's player).
  { re: /^that player draws (\w+) cards?\.?$/i, build: (m) => {
    const n = toCount(m[1]);
    return Number.isSafeInteger(n) && n > 0 ? { kind: 'draw', amount: n, who: 'subjectController' } : { kind: 'unparsed' };
  } },
  // 0.8.4 S18 — a PLAYER's protection from everything (The One Ring). The
  // duration is part of the match: "until your next turn" is the only one
  // the stamp knows how to end.
  {
    re: /^you (?:gain|have) protection from everything until your next turn\.?$/i,
    build: () => ({ kind: 'playerProtection', who: 'you' })
  },
  // 0.8.4 S18 — phasing. "All permanents you control phase out" (Teferi's
  // Protection), "up to one target creature phases out" (Talon Gates of
  // Madara), and "It phases out" (Slip Out the Back) — the last aims at the
  // sentence before it, the way "it gains haste" does. "Up to one" is
  // `optional`, the field `triggerTargetSpec` reads and the E7 trigger rung
  // honours as a decline (the `destroy` template's spelling) — a private
  // `upTo` field the rung never read shipped first, and the AI with no
  // opposing creature fell to the enactor for a trigger it could decline.
  { re: /^all permanents you control phase out\.?$/i, build: () => ({ kind: 'phaseOut', all: 'you' }) },
  {
    re: /^(up to one )?target ((?:nonland |another )?(?:creature|artifact|enchantment|permanent|land)(?: you control| you don'?t control| an opponent controls)?) phases out\.?$/i,
    build: (m) => ({ kind: 'phaseOut', target: `target ${m[2]}`, ...(m[1] ? { optional: true } : {}) })
  },
  { re: /^it phases out\.?$/i, build: () => ({ kind: 'phaseOutIt' }) },

  // 0.7.13 — "Target player gains N life" (Titan of Industry mode 1).
  //
  // TWO things here are load-bearing and neither is obvious.
  //
  // `who: 'target'` rather than a hardcoded 'you'. There is no target-PLAYER
  // session anywhere in this engine — `legalTargets` iterates battlefields —
  // and this atom does not need one, because `audienceFor` (decisions.js)
  // already resolves 'target' to the controller, which is the same default four
  // corpus cards already ride through the `draw` template. Tagging it 'target'
  // rather than 'you' means that when a real player-target session does exist,
  // the atom is ALREADY marked as targeted and only the emitter changes.
  //
  // The numeric guard is not decoration: an X amount has no number to gain, and
  // \`amount: undefined\` would emit a CHANGE_LIFE of NaN.
  //
  // POPULATION CLAIM, WITH ITS EXPIRY: Titan of Industry is the only printing of
  // this shape in the 706-card cache as of 0.7.13. Per the 0.7.12 lesson that a
  // population claim in a comment is a time bomb with no fuse, the regression
  // test pins the refusals so the claim fails loudly rather than rotting.
  {
    re: new RegExp(`^target player gains ${COUNT_RE} life`, 'i'),
    build: (m) => {
      const n = toCount(m[1]);
      return typeof n === 'number' ? { kind: 'life', amount: n, who: 'target', scope: 'player' } : { kind: 'unparsed' };
    }
  },

  // 0.4.3 Z7 — a life amount READ OFF THE TARGET rather than printed. Feed the
  // Swarm (#84) is "Destroy target creature or enchantment. You lose life
  // equal to that permanent's mana value", and it was one of the three cards
  // 0.4.2 Y9 deliberately gave back when `generic-removal` stopped claiming
  // riders it could not execute.
  //
  // `amountRef` rather than a number, resolved at resolution against the live
  // board. The Y10 rule applies with force here: a non-numeric amount must
  // become a NUMBER before any arithmetic, and if it cannot be resolved the
  // atom emits NOTHING. "Pay X life" once did `playerLife - "X"` and set the
  // life total to NaN, which Math.max(0, NaN) cheerfully preserved.
  // ONE template, not two. "Its controller loses life equal to…" is the same
  // sentence in the third person, and parseSentence already strips the subject
  // and tags the atoms `who: 'targetController'` (0.3.4 V3) before the template
  // loop is reached — `loses` is deconjugated to `lose` on the way. Writing a
  // second template for it produces one that never matches, which is precisely
  // what the first draft of Z1 did.
  {
    // EDHREC — "that spell's mana value" (Imp's Mischief): the target on the STACK.
    re: /^(?:you\s+)?lose life equal to (?:that permanent'?s?|that spell'?s?|its) (?:mana value|converted mana cost)$/i,
    build: () => ({ kind: 'life', amountRef: 'targetMv', sign: -1, who: 'you' })
  },

  // 0.6.0 E7b — "this/that creature deals damage equal to its power to any
  // target" (Terror of the Peaks, Flayer of the Hatebound). The amount reads
  // the TRIGGERING creature's snapshot; WHO takes it is a choice the E7b
  // trigger rung asks on the Z5 channel. Never emitted inline.
  {
    re: /^(this creature|that creature|it) deals damage equal to (?:that creature's|its) power to (any target|target player or planeswalker)\.?$/i,
    build: (m) => ({ kind: 'damageSubjectPower', ...(m[1].toLowerCase() === 'this creature' ? { sourceSelf: true } : {}),
      ...(m[2].toLowerCase() === 'target player or planeswalker' ? { playersAndWalkers: true } : {}) })
  },
  // EDHREC — the activated fight (Brash Taunter's "{2}{R}, {T}: This creature
  // fights another target creature"). Rung-only: engine/fight.js reads the
  // announced target and deals both creatures' damage at once (CR 701.12).
  // "another" rides the target phrase so triggerTargetSpec excludes the source.
  {
    // EDHREC cluster 125 — "it fights up to one target creature you don't
    // control" (Kogla, Apex Altisaur): the same atom, the target optional.
    re: /^(?:this creature|this permanent|it) fights (up to one )?(another )?target (creature(?: [^.]*?)?)\.?$/i,
    build: (m) => ({ kind: 'fight', target: `${m[2] ? 'another ' : ''}${m[3].trim()}`, ...(m[1] ? { optional: true } : {}) })
  },
  // EDHREC — "it deals that much damage to target opponent" (Brash Taunter's
  // damage-received trigger): the amount is the EVENT's, nowhere in the
  // card's text, carried as 'thatMuch' exactly as the life atoms carry it and
  // refused whole by the pre-scan when no event supplied one. Ahead of the
  // generic damage template so "that much" can never read as a count.
  // EDHREC cluster 141 — and the faces the event names: "each other opponent"
  // (Kediss, Super State: all but the one hit), "the chosen player" (Stuffy
  // Doll), "that creature's controller" (Repercussion), "each creature that
  // player controls" (Balefire Dragon). "It" is the trigger's subject — the
  // commander, the enchanted creature — which deals the damage.
  {
    re: /^(it|this creature|this permanent|this enchantment|this artifact) deals that much damage to (target opponent|target player|each opponent|each player|you|each other opponent|the chosen player|that creature['\u2019]s controller|each creature that player controls)\.?$/i,
    build: (m) => ({ kind: 'damage', amount: 'thatMuch', target: m[2].toLowerCase().replace('\u2019', "'"), ...(/^it$/i.test(m[1]) ? { sourceIsSubject: true } : {}) })
  },
  // EDHREC cluster 141 — aimed on the seat the event hit: "that much damage
  // to target planeswalker that player controls" (Questing Beast), "… target
  // creature or planeswalker that player controls" (Chandra's Incinerator);
  // and "any target that isn't a Dragon" (Wrathful Red Dragon), the damaged
  // creature dealing it.
  {
    re: /^(it|this creature) deals that much damage to (target (?:creature or planeswalker|planeswalker|creature)) that player controls\.?$/i,
    build: (m) => ({ kind: 'damage', amount: 'thatMuch', target: m[2].toLowerCase(), targetSeatFromEvent: true, ...(/^it$/i.test(m[1]) ? { sourceIsSubject: true } : {}) })
  },
  {
    re: /^(it|this creature) deals that much damage to any target that isn['\u2019]t an? ([\w-]+)\.?$/i,
    build: (m) => ({ kind: 'damage', amount: 'thatMuch', target: 'any target', excludeType: m[2], ...(/^it$/i.test(m[1]) ? { sourceIsSubject: true } : {}) })
  },
  // EDHREC cluster 125 — "this creature deals damage equal to its power to
  // that player / each opponent" (Gleeful Arsonist, Giggling Skitterspike):
  // the source's power as the damage resolves, carried as 'sourcePower'.
  {
    re: /^(?:it|this creature|this permanent) deals damage equal to its power to (each opponent|that player|target opponent|target player)\.?$/i,
    build: (m) => ({ kind: 'damage', amount: 'sourcePower', target: m[1].toLowerCase() })
  },
  // 0.6.0 E10a — the villainous choice (CR 701.39): the OPPONENT facing
  // it chooses between the two options. Both options must parse whole or
  // the sentence refuses — Missy's "chaos ensues" keeps her honest.
  //
  // 0.7.12 Z5 — the lost-life qualifier (Davros, Dalek Creator) used to refuse
  // here, "until a life-lost-this-turn tracker exists (declared)". It shipped in
  // 0.6.7 M3 and nobody came back for it, so for two releases Davros fell to the
  // enactor — which, having no verb for handing a decision back, invented the
  // answer. Reported live, and it varied between resolutions of the SAME
  // trigger: once it created the token and silently skipped the choice while
  // logging that the player had faced one, once it chose "discard" for the
  // player and discarded a real card, once it chose twice under The Valeyard.
  // A half-resolved trigger narrated as complete is the confident wrong answer
  // this ladder exists to prevent — and the unapplied-clause guard could not
  // see it, because the token it DID create satisfied the only arm that looked.
  //
  // The qualifier is now carried, and the rung checks it against the tracker.
  {
    re: /^(?:then )?each opponent(?: who lost (\w+) or more life this turn)? faces a villainous choice — (.+?), or (.+)$/i, whole: true,
    build: (m) => {
      const optA = parseVillainousOption(m[2]);
      const optB = parseVillainousOption(m[3]);
      if (!optA || !optB) return { kind: 'unparsed' };
      const lost = m[1] ? toCount(m[1]) : null;
      if (m[1] && (lost === null || lost === 'X')) return { kind: 'unparsed' };
      return {
        kind: 'villainousChoice', optA, optB, rawA: m[2].trim(), rawB: m[3].trim(),
        ...(lost !== null ? { lostLifeAtLeast: lost } : {})
      };
    }
  },
  { re: /^it deals (\d+) damage to its controller\.?$/i,
    build: m => ({ kind: 'attackerDamagesController', amount: Number(m[1]) }) },
  // Damage
  // 0.7.19 — "deals X damage to any target AND YOU SCRY X" (Alibou), one atom
  // because the two halves share ONE X and one trigger. Sits ABOVE the generic
  // damage template, whose greedy capture swallows the scry into the target
  // phrase — the swallowed-clause guard then refuses the whole sentence, and
  // Alibou is that guard's own worked example. Rung-only: WHO takes the damage
  // is a decision only the resolution rung can ask, and the scry rides every
  // one of its options. The definition goes through parseXCount (the existing
  // permanent-count vocabulary) — anything wider refuses.
  {
    re: /^(?:[\w' ,-]+ )?deals x damage to any target and you scry x, where x is (.+?)\.?$/i, whole: true,
    build: (m) => {
      const d = parseXCount(m[1]);
      return d ? { kind: 'damageScryX', xCount: d } : { kind: 'unparsed' };
    }
  },
  // 0.6.4 J3b — an amount that comes from the COST, not from the board.
  // Bosh, Iron Golem: "{3}{R}, Sacrifice an artifact: … deals damage equal to
  // the sacrificed artifact's mana value to any target." Nothing on the
  // battlefield can answer this at resolution — the artifact is already in the
  // graveyard — so the value has to be carried forward from the payment, and
  // the atom records only WHERE it comes from. The rung refuses if the stack
  // item did not bring one, which is what keeps this from inventing a number.
  // Sits ABOVE the generic damage template, whose COUNT_RE cannot match "equal
  // to …" and which would otherwise leave the whole sentence unparsed.
  {
    // EDHREC cluster 140 — and the sacrificed creature's POWER (Fling,
    // Kazuul's Fury) or toughness, read off the same paid record.
    re: /deals? damage equal to the sacrificed [a-z]+['\u2019]s (mana value|power|toughness) to (.+)$/i,
    build: (m) => {
      const { target, xDefinition } = splitXDefinition(m[2].trim());
      // EDHREC cluster 140 — power and toughness are read by the any-target
      // rung only (Fling); a narrower target (Brion Stoutarm's "target player
      // or planeswalker") stays unread rather than resolving to nothing.
      if (!/^mana value$/i.test(m[1]) && !/^any target\.?$/i.test(target)) return { kind: 'unparsed' };
      const atom = { kind: 'damage', amount: 'X', target, amountFromCost: { 'mana value': 'sacrificedMv', power: 'sacrificedPower', toughness: 'sacrificedToughness' }[m[1].toLowerCase()] };
      if (xDefinition) atom.xDefinition = xDefinition;
      return atom;
    }
  },
  // EDHREC cluster 137 — "deals damage equal to the number of creatures you
  // control to target creature or planeswalker" (Kabira Takedown): an amount
  // the closed X vocabulary reads, aimed at a named target or at each
  // opponent. Anchored at "deals", so no earlier instruction is swallowed.
  {
    // The subject is a name or "this <type>": no comma and no leading
    // condition word, so an intervening "if …, this Class deals" (Alchemist's
    // Talent) stays unread rather than losing its condition.
    re: /^(?!(?:if|when|whenever|unless|as long as)\b)(?:[\w'-]+(?: [\w'-]+)* )?deals? damage equal to (.+?) to (target creature or planeswalker|target creature|target planeswalker|target player|target opponent|each opponent)\.?$/i,
    build: (m) => {
      if (/^twice\b|that player controls/i.test(m[1])) return { kind: 'unparsed' };
      const xFrom = parseXDescriptor(m[1].trim());
      return xFrom ? { kind: 'damage', amount: 'X', xFrom, target: m[2] } : { kind: 'unparsed' };
    }
  },
  {
    re: new RegExp(`deals? ${COUNT_RE} damage to (.+)$`, 'i'),
    build: (m) => {
      // 0.6.0 E1 — this template is unanchored, so it matched INSIDE Missy's
      // villainous-choice sentence and dealt 1 unconditional damage every end
      // step, no choice offered. A damage target is a noun phrase: a capture
      // that runs into another clause (", or …") or lives inside a villainous
      // choice is not this template's to claim.
      if (/faces a villainous choice/i.test(m.input || '')) return { kind: 'unparsed' };
      if (/,\s*or\b/i.test(m[2])) return { kind: 'unparsed' };
      // EDHREC cluster 137 — nor a sentence whose earlier instruction it would
      // swallow: "each player creates X Treasure tokens and this enchantment
      // deals X damage to each player" (Descent into Avernus), "put a +1/+1
      // counter on Vivi Ornitier and it deals 1 damage" — an instruction verb,
      // then "and", in the stretch before "deals" — nor damage inside a quoted
      // ability ('create a … token with "Whenever …, this token deals 1 damage
      // to each opponent."'). Trigger text before a comma (Syr Konrad) is not
      // an instruction.
      const before = (m.input || '').slice(0, m.index);
      if (/"/.test(before) || /\b(?:creates?|draws?|gains?|loses?|mills?|puts?|returns?|exiles|destroys?|sacrifices?|discards?|searches?|scry|surveil)\b[^,]*\band\b[^,]*$/i.test(before))
        return { kind: 'unparsed' };
      // EDHREC cluster 144 (review) — nor a condition no template read: "If
      // the player is your opponent and has four or more cards in hand, this
      // enchantment deals 2 damage to that player." (Fevered Visions) is not
      // unconditional damage.
      if (/^\s*if\b/i.test(before)) return { kind: 'unparsed' };
      // 0.6.4 J3b — "X damage to any target, WHERE X IS the number of Dragons
      // you control" put the whole definition inside the target phrase, so the
      // target read as `any target, where X is …` and matched nothing. The tail
      // is a separate fact about the AMOUNT, not part of the noun phrase.
      // Split it off; `xCount` is null when the definition is outside the
      // closed vocabulary, and the atom then still refuses on its non-finite
      // amount exactly as before.
      const { target: printedTarget, xDefinition } = splitXDefinition(m[2].trim());
      // EDHREC cluster 119 — "up to one target creature or planeswalker"
      // (Dawnsire): the same target, and choosing none is legal.
      const upToOne = printedTarget.match(/^up to one (target (?:creature|planeswalker|creature or planeswalker))$/i);
      const target = upToOne ? upToOne[1] : printedTarget;
      const atom = { kind: 'damage', amount: toCount(m[1]) ?? 1, target, ...(upToOne ? { targetMin: 0 } : {}) };
      if (xDefinition) {
        atom.xDefinition = xDefinition;
        const counted = parseXCount(xDefinition);
        if (counted) atom.xCount = counted;
        // EDHREC cluster 137 — an X aimed anywhere but "any target" (whose
        // rung sizes it off `xCount`) is read by the damage emitter itself.
        if (atom.amount === 'X' && !/^any target$/i.test(target)) {
          const xFrom = parseXDescriptor(xDefinition);
          if (xFrom) atom.xFrom = xFrom;
        }
      }
      return atom;
    }
  },

  // Counters
  {
    re: /^adapt (\d+)\.?$/i,
    build: m => ({kind:'adapt',amount:Number(m[1])})
  },
  {
    re: /^double the number of \+1\/\+1 counters on (this creature|each creature you control|that creature)\.?$/i,
    // EDHREC cluster 146 — "on that creature": the ability's own target (Scythecat Cub's branch).
    build: m => ({kind:'doubleCounters',scope:/^each/i.test(m[1])?'ownCreatures':/^that/i.test(m[1])?'thatTarget':'self'})
  },
  {
    re: /^put a \+1\/\+1 counter on each creature target player controls\.?$/i,
    build: () => ({kind:'playerCreatureCounters',targetPlayer:true,counterType:'+1/+1',amount:1})
  },
  {
    re: /^put (a|an|one|two|three|four|\d+) ([\w+/-]+) counters? on each of up to (one|two|three|four|\d+) target creatures\.?$/i,
    build:m=>({kind:'fixedTargets',action:'counter',types:['creature'],amount:toCount(m[1]),counterType:m[2],min:0,max:toCount(m[3])})
  },
  // EDHREC cluster 141 — "put that many <kind> counters on <recipient>": the
  // firing event's number (Quilled Greatwurm's damage on the creature that
  // dealt it, Simic Ascendancy's growth, Nykthos Paragon's life on each
  // creature). No event, no number: the X pre-scan refuses.
  {
    re: /^put that many ([\w+/-]+) counters? on (it|this (?:creature|permanent|artifact|enchantment|land)|each creature you control)\.?$/i,
    build: (m) => ({ kind: 'counter', amount: 'X', xFrom: { kind: 'eventAmount' }, counterType: m[1].toLowerCase(), target: m[2].trim() })
  },
  {
    // 0.7.15 ZJ — the target capture used to be a greedy `(.+)$`, so it ate the
    // NEXT clause: "put an influence counter on Palantír of Orthanc AND SCRY 2"
    // came back with target "Palantír of Orthanc and scry 2". The 0.6.2 G8
    // guard then correctly refused the whole sentence rather than silently
    // dropping the scry — and Palantír is literally the worked example in that
    // guard's own comment. Stopping at the SAME boundary G8 detects fixes the
    // cause instead of the symptom: still ^-anchored, so the "leftover is the
    // suffix" invariant holds and the existing suffix walk parses "scry 2" as
    // its own atom. G8 stays exactly as it is; it simply stops firing here.
    re: new RegExp(`^put ${COUNT_RE} ([\\w+/-]+) counters? on (.+?)(?=${SWALLOWED_RE.source}|$)`, 'i'),
    build: (m) => {
      // EDHREC cluster 137 — "put a +1/+1 counter on target creature FOR EACH
      // Elf you control" (Immaculate Magistrate): the count is not part of the
      // recipient. A count this vocabulary cannot read ("for each permanent
      // destroyed this way", Bane of Progress) refuses the sentence.
      const perEach = m[3].match(/^(.*?) for each (.+)$/i);
      if (perEach) {
        const target = perEach[1].trim(), xFrom = parseXDescriptor(perEach[2].trim()) || casualtyCountOf(perEach[2].trim());
        if (!xFrom || /^X$/i.test(m[1]) || /\btarget player\b/i.test(target) || /^each\b/i.test(target) && !counterSweepOf(target)) return { kind: 'unparsed' };
        return { kind: 'counter', amount: 'X', per: toCount(m[1]) ?? 1, xFrom, counterType: m[2], target };
      }
      if (/\btarget player\b/i.test(m[3]) || /^each\b/i.test(m[3]) && !counterSweepOf(splitXDefinition(m[3]).target)) return {kind:'unparsed'};
      // EDHREC cluster 130 — "Put X +1/+1 counters on target creature, where X
      // is the number of lands you control." (Will of the Sultai): the
      // where-tail is X's definition, not part of the target.
      const { target, xDefinition } = splitXDefinition(m[3]);
      if (xDefinition && /^X$/i.test(m[1])) {
        // EDHREC cluster 137 — the same tail on the source ("put X +1/+1
        // counters on this creature, where X is …"), on a sweep ("… on each
        // creature you control, where X is this creature's power",
        // Ouroboroid), and "on it, where X is its power" (Railway Brawler:
        // the ENTERING creature's power, template-local).
        const aimed = /^(?:another )?target\b/i.test(target);
        const self = /^this (?:creature|permanent|artifact|enchantment|land)$/i.test(target) || !!counterSweepOf(target);
        const xFrom = aimed || self ? parseXDescriptor(xDefinition)
          : /^it$/i.test(target) && /^its power$/i.test(xDefinition) ? { kind: 'subjectPower' } : null;
        return xFrom ? { kind: 'counter', amount: 'X', xFrom, counterType: m[2], target } : { kind: 'unparsed' };
      }
      // A bare X is the activation's or the spell's own X (Blast Zone, Black
      // Sun's Zenith), bound by the remaps; nothing else defines it.
      if (/^X$/i.test(m[1])) return { kind: 'counter', amount: 'X', xFrom: { kind: 'costX' }, counterType: m[2], target: m[3].trim() };
      return { kind: 'counter', amount: toCount(m[1]) ?? 1, counterType: m[2], target: m[3].trim() };
    }
  },

  // 0.4.3 Z5 — "create a Treasure token OR a Food token" (Tireless
  // Provisioner, #180). Two tokens the card lets you pick between, which is a
  // choice and therefore emits NOTHING here: `compiledTriggerMutations`
  // refuses any ability carrying one, so the trigger goes on the STACK, where
  // the request channel already works.
  //
  // Both halves must parse. If either does not, the whole clause is unreadable
  // rather than half-offered — a picker showing one option when the card
  // offers two is a confident wrong answer with a UI attached.
  {
    re: /^create (?:a|an|one) (.+?) tokens? or (?:a|an|one) (.+?) tokens?$/i,
    build: (m) => {
      const a = parseTokenSpec(`create a ${m[1].trim()} token`);
      const b = parseTokenSpec(`create a ${m[2].trim()} token`);
      if (!a || !b) return { kind: 'unparsed' };
      return {
        kind: 'chooseOne',
        options: [[a], [b]],
        labels: [`Create a ${m[1].trim()} token`, `Create a ${m[2].trim()} token`]
      };
    }
  },

  // Tokens. parseTokenSpec refuses anything it can't build faithfully, so the
  // sentence stays unparsed and falls through to the enactor.
  {re:/^create that many (?:Treasure|Clue|Food) tokens?\.?$/i,build:m=>damageTokenAtom(m[0])},
  {re:/^investigate that many times\.?$/i, build:() => ({kind:'investigateDamage'})},
  {
    re: /^investigate\.?$/i,
    build: () => ({ kind: 'token', amount: 1, ...PREDEFINED_TOKENS.clue })
  },
  // 0.6.0 E8b — Archfiend of Depravity: "that player chooses up to two
  // creatures they control, then sacrifices the rest." A decision made by
  // the STEP player (the opponent of the trigger's controller); served by
  // the keep-sacrifice rung, never emitted inline.
  // 0.6.7 M3 — Warlock Class's level 3. The amount is not on the card and not
  // on the board: it is how much life the opponent has LOST this turn, which
  // only a tracker can answer. Read at RESOLUTION, which is when the number is
  // final — the same reason Scourge of Valkas counts its Dragons then (J3b).
  // Deck D — Out of the Tombs: "mill cards equal to the number of eon
  // counters on it". The count is read when the mill APPLIES, after the
  // sibling counter placement (and any Doubling Season) has landed:
  // `amountFromCounters` rides the mutation and the applier counts the
  // live permanent.
  {
    re: /^mill cards equal to the number of ([\w+/-]+) counters? on (?:it|this (?:enchantment|artifact|creature|permanent|land))\.?$/i,
    build: (m) => ({ kind: 'mill', amountFromCounters: { counterType: m[1].toLowerCase() } })
  },
  {
    // Deck D — Archfiend of Despair prints the same clause with "that
    // player" for "they" ("each opponent loses life equal to the life that
    // player lost this turn"); one atom, two wordings, the same tracker.
    re: /^each opponent loses life equal to the life (?:they|that player) lost this turn\.?$/i,
    build: () => ({ kind: 'drainEqualLifeLost' })
  },

  // 0.6.7 M2 — the DUAL of the line below, and the more common printing:
  // "Each opponent sacrifices a creature of their choice." Same decision, made
  // by the same player, served by the same rung — stated as how many go rather
  // than how many stay. Birth of the Imperium's chapter II, Earth-Cult
  // Elemental's dice rows, and Dusk Mangler's ETB all use it, and the filter is
  // not always `creature`: Earth-Cult says `permanent`.
  {
    // 0.8.0 S9 — "that player" is the opponent whose step it is (Sheoldred,
    // Whispering One's "each opponent's upkeep"); two players, one opponent.
    // EDHREC — the count takes every printed number word (Blasphemous Edict's
    // "thirteen"), and "nontoken" (Accursed Marauder) narrows the pool the
    // rung offers — a token cannot be the one that goes.
    // EDHREC cluster 123 — "a creature or planeswalker of their choice", and
    // Vraska's Fall's rider "and gets a poison counter", which every seat
    // asked receives whatever it sacrificed (the settle's `poison`).
    // EDHREC cluster 130 — "a creature token" and "a planeswalker"
    // (Sheoldred's Edict's other modes); the token form is the pool's filter.
    re: /^(?:each player|each opponent|each other player|that player|target opponent) sacrifices (a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|twenty|\d+) (nontoken )?(creature or planeswalker|creature|planeswalker|permanent|artifact|enchantment|land)(?:s| (tokens?))? of their choice(?: and gets? (a|an|one|two|three|\d+) poison counters?)?\.?$/i,
    build: (m) => m[2] && m[4] ? { kind: 'unparsed', raw: m[0] } : ({
      kind: 'keepSacrifice',
      sacrifice: /^(a|an)$/i.test(m[1]) ? 1 : (toCount(m[1]) ?? 1),
      filter: m[4] ? `${m[3].toLowerCase()} token` : m[3].toLowerCase(),
      ...(m[2] ? { nontoken: true } : {}),
      ...(m[5] ? { poison: toCount(m[5]) ?? 1 } : {})
    })
  },
  {
    re: /^sacrifice (one|two|three|\d+) (land|creature|artifact|enchantment|permanent)s?\.?$/i,
    build:m=>({kind:'keepSacrifice',sacrifice:toCount(m[1]),filter:m[2].toLowerCase(),scope:'own'})
  },
  {
    re: /^(?:that player|each opponent) chooses up to (one|two|three|\d+) creatures? they control, then sacrifices the rest\.?$/i,
    build: (m) => ({ kind: 'keepSacrifice', keep: toCount(m[1]) ?? 1, filter: 'creature' })
  },
  // 0.6.0 E8 — Mirrorworks' payoff: "create a token that's a copy of that
  // artifact." A copy-LITE — name, type line, stats and rules text lifted
  // from the TRIGGERING artifact's snapshot on the stack item — well short
  // of CR 707, and emitting nothing without ctx.subject (silence).
  {
    // EDHREC cluster 117 — and its copy exceptions ("… a copy of it, except
    // the token isn't legendary", Miirym).
    re: /^create a token that's a copy of (?:that (?:artifact|creature|permanent)|it)(?:, except (.+?))?\.?$/i,
    build: (m) => {
      if (!m[1]) return { kind: 'tokenCopyOfSubject' };
      const except = copyExceptionsOf(m[1]);
      return except ? { kind: 'tokenCopyOfSubject', ...except } : { kind: 'unparsed' };
    }
  },
  {
    re: /^create two tokens that are copies of the exiled card\.?$/i,
    build: () => ({ kind: 'tokenCopyOfExiledCost', amount: 2 })
  },
  // 0.7.1 Q2 — Second Harvest. "For each token you control, create a token
  // that's a copy of that permanent." A pure board read over the controller's
  // own battlefield: no target, no choice, no rider. `that permanent` is the
  // token being iterated, which is why this is one atom and not a loop the
  // emitter has to be told about.
  //
  // Ordered ABOVE the generic token template deliberately: TOKEN_RIDERS refuses
  // `copy of` for parseTokenSpec, so without an earlier match this sentence
  // falls through to unparsed — which is exactly where it has been.
  {
    re: /^for each token you control, create a token that's a copy of that permanent\.?$/i,
    build: () => ({ kind: 'tokenCopyEachToken' })
  },
  // 0.7.1 Q4 — Rite of Replication. The kicked count is folded into THIS atom
  // by the post-pass in parseEffectAtoms, never emitted as a second one: the
  // card says "create five of those tokens INSTEAD", and two atoms would make
  // six.
  // 0.7.3 S3 — Endless Evil. "Create a token that's a copy of enchanted
  // creature, except the token is 1/1." The subject is a HOST BINDING — the
  // permanent the source is attached to — which no other copy atom can
  // express: in live play the trigger fell to the enactor, whose context
  // never mentions attachment, and the token copied the AI's OTHER creature.
  // The except-rider is applied at emit time, at the call site, so the
  // shared minter stays six fields for everyone else.
  {
    // 0.8.3 S15 — Helm of the Host's tail: "except the token isn't legendary
    // if equipped creature is legendary"; and "enchanted artifact"
    // (Mechanized Production's first sentence).
    re: /^create a token that's a copy of (?:enchanted|equipped) (?:creature|permanent|artifact)(?:, except the token (?:is (\d+)\/(\d+)|(isn't legendary(?: if (?:equipped|enchanted) creature is legendary)?)))?\.?$/i,
    build: (m) => ({
      kind: 'tokenCopyOfHost',
      ...(m[1] ? { exceptPT: { power: Number(m[1]), toughness: Number(m[2]) } } : {}),
      ...(m[3] ? { nonLegendary: true } : {})
    })
  },
  // EDHREC cluster 118 — the prevention family's "this turn" sentences, read
  // wherever they sit in a spell (the whole-text Fog and Inkshield forms stay
  // above): Obscuring Haze's damage from opponents' creatures, the Spider and
  // Elf fogs' damage from creatures without the subtype, and damage to the
  // controller (Riot Control, Selfless Squire's entry).
  { re: /^prevent all damage that would be dealt this turn by creatures your opponents control\.?$/i,
    build: () => ({ kind: 'combatShield', allDamage: true, sourceScope: 'fromOpponentCreatures' }) },
  { re: /^[Pp]revent all combat damage that would be dealt this turn by non-([A-Z][a-z]+) creatures\.?$/,
    build: m => ({ kind: 'combatShield', sourceScope: 'fromCreaturesNotOfSubtype', nonSubtype: m[1] }) },
  { re: /^prevent all damage that would be dealt to you this turn\.?$/i,
    build: () => ({ kind: 'combatShield', audience: 'you', allDamage: true }) },
  {
    // EDHREC cluster 117 — the rider with a bare pronoun: "It gains haste."
    // (Orthion), "They gain haste." (Orthion's five), "It gains haste and
    // "When this token dies, draw a card."" (Jaxis). `bare` marks the forms
    // whose "it" could mean anything: parseEffectAtoms keeps them only with a
    // token-minting sentence before them. The quoted ability is written into
    // the token's text. "… until end of turn" is the grantHasteIt /
    // grantKeywordsIt sentence, folded onto the token the same way.
    re: /^(?:it|they) gains? (?!.*until end of turn)([^"]+?)(?: and "([^"]+)")?\.?$/i,
    build: (m) => {
      const parsed = parseKeywordList(m[1]);
      return parsed && parsed.keywords.length > 0 && !(parsed.protection && parsed.protection.length) && (!m[2] || quotedAbilityServed(m[2]))
        ? { kind: 'lastTokenKeywords', keywords: parsed.keywords, bare: true, ...(m[2] ? { addedAbility: m[2].trim() } : {}) }
        : { kind: 'unparsed' };
    }
  },
  {
    // "That token gains haste." — a rider on the token the sentence before
    // it created; the emitter writes the keyword into that token's text.
    re: /^that token gains (.+?)( until end of turn)?\.?$/i,
    build: (m) => {
      const parsed = parseKeywordList(m[1]);
      return parsed && parsed.keywords.length > 0 && !(parsed.protection && parsed.protection.length)
        ? { kind: 'lastTokenKeywords', keywords: parsed.keywords, ...(m[2] ? { untilEndOfTurn: true } : {}) }
        : { kind: 'unparsed' };
    }
  },
  {
    // 0.8.3 S15 — the Enduring cycle: "if it was a creature, return it to the
    // battlefield under its owner's control. It's an enchantment."
    re: /^if it was a creature, return it to the battlefield under its owner'?s control\.?$/i,
    build: () => ({ kind: 'returnSelfAsEnchantment' })
  },
  { re: /^it'?s an enchantment\.?$/i, build: () => ({ kind: 'noteEnchantment' }) },
  {
    // 0.8.4 S16 — a permanent that BECOMES a copy of a target: "This land
    // becomes a copy of target land, except it has this ability" (Thespian's
    // Stage), "… of target nontoken artifact you control with mana value X"
    // (The Mycosynth Gardens), "… of target permanent card in your graveyard
    // until end of turn" (Shifting Woodland). Two kinds from one sentence
    // shape, because they are served by two different rungs: the battlefield
    // form is AIMED at activation (TARGETING_KINDS) and emits BECOME_COPY; the
    // graveyard form is a resolution-time pick (the Academy Ruins channel) and
    // is rung-only, so a copy leaking past the sole-shape rung refuses whole.
    // The target vocabulary is closed — a rider outside it ("except it's a
    // creature", "with mana value 3 or less") refuses the whole sentence.
    re: /^this (?:land|permanent|artifact|creature|enchantment) becomes a copy of target (.+?)( until end of turn)?(, except it has this ability)?$/i,
    build: (m) => buildBecomeCopy(m[1].trim(), !!m[2], !!m[3])
  },
  {
    // 0.8.4 S16 — an activation RESTRICTION, not an effect: "Activate only if
    // there are four or more card types among cards in your graveyard"
    // (Shifting Woodland's delirium). classifyClause's activated branch
    // hoists it onto `activationCondition` and drops the atom (the
    // activationTiming folding precedent); engine/abilityCosts.js
    // validateCosts enforces it, which is the one gate every activation
    // surface already asks — Tabletop, the AI validator, priority's walk and
    // the practice AI. Rung-only, so a copy that leaks past the fold refuses
    // the whole list rather than counting a restriction as done.
    re: /^activate only if you have the city['’]s blessing$/i,
    build: () => ({kind:'activationCondition',condition:{kind:'cityBlessing'}})
  },
  {
    re: new RegExp(`^activate only if there are ${COUNT_RE} or more card types among cards in your graveyard$`, 'i'),
    build: (m) => {
      const n = toCount(m[1]);
      return Number.isFinite(n) && n > 0
        ? { kind: 'activationCondition', condition: { kind: 'graveyardCardTypes', min: n } }
        : { kind: 'unparsed' };
    }
  },
  {
    re: /^activate only if you control no creatures( and only during your turn)?\.?$/i,
    build: m => ({kind:'activationCondition',condition:{kind:'noCreatures'},...(m[1]?{ownTurn:true}:{})})
  },
  // EDHREC — four more "Activate only if …" this engine can check, each on
  // the whole sentence, enforced by activationConditionHolds on every
  // surface: a board type (Spire of Industry's artifact), a power threshold
  // (Bonders' Enclave), and two per-turn facts the engine now tracks —
  // tokens created (Idol of Oblivion) and attackers declared (Minas Tirith).
  {
    re: /^activate only if you control an? (Plains|Island|Swamp|Mountain|Forest)(?: or an? (Plains|Island|Swamp|Mountain|Forest))?\.?$/i,
    build: m => ({kind:'activationCondition',condition:{kind:'controlsAnyType',types:m.slice(1).filter(Boolean).map(t=>t.toLowerCase())}})
  },
  {
    re: /^activate only if you control an? (artifact|creature|enchantment|land|planeswalker)\.?$/i,
    build: m => ({ kind: 'activationCondition', condition: { kind: 'controlsType', type: m[1].toLowerCase() } })
  },
  // EDHREC — the COUNT form (Inventors' Fair's "three or more artifacts").
  {
    re: new RegExp(`^activate only if you control ${COUNT_RE} or more (artifacts|creatures|enchantments|lands|planeswalkers)\\.?$`, 'i'),
    build: m => { const n = toCount(m[1]); return Number.isFinite(n) ? { kind: 'activationCondition', condition: { kind: 'controlsCount', type: m[2].toLowerCase().slice(0, -1), min: n } } : { kind: 'unparsed' }; }
  },
  {
    re: new RegExp(`^activate only if you control a creature with power ${COUNT_RE} or greater\\.?$`, 'i'),
    build: m => { const n = toCount(m[1]); return Number.isFinite(n) ? { kind: 'activationCondition', condition: { kind: 'creaturePowerAtLeast', min: n } } : { kind: 'unparsed' }; }
  },
  // EDHREC cluster 123 — Corrupted (Glistening Sphere): "Activate only if an
  // opponent has three or more poison counters."
  {
    re: new RegExp(`^activate only if an opponent has ${COUNT_RE} or more poison counters\\.?$`, 'i'),
    build: m => { const n = toCount(m[1]); return Number.isFinite(n) && n > 0 ? { kind: 'activationCondition', condition: { kind: 'opponentPoisonAtLeast', min: n } } : { kind: 'unparsed' }; }
  },
  {
    re: /^activate only if you created a token this turn\.?$/i,
    build: () => ({ kind: 'activationCondition', condition: { kind: 'createdTokenThisTurn' } })
  },
  {
    re: new RegExp(`^activate only if you attacked with ${COUNT_RE} or more creatures this turn( and only as a sorcery)?\\.?$`, 'i'),
    build: m => { const n = toCount(m[1]); return Number.isFinite(n) ? { kind: 'activationCondition', condition: { kind: 'attackedWithAtLeast', min: n },...(m[2]?{sorcery:true}:{}) } : { kind: 'unparsed' }; }
  },
  // EDHREC cluster 136 — the transforming cards' conditions (Bloodline Keeper,
  // Matzalantli, the Temples, Urabrask, Sheoldred), "as a sorcery" first or
  // last. After every specific form above; a body outside the closed list in
  // activationConditionBody stays unread.
  {
    re: /^activate only (as a sorcery and only )?if (.+?)( and only as a sorcery)?\.?$/i,
    build: m => { const condition = activationConditionBody(m[2]);
      return condition ? { kind: 'activationCondition', condition, ...((m[1] || m[3]) ? { sorcery: true } : {}) } : { kind: 'unparsed' }; }
  },
  {
    // 0.8.4 S16 — copying a SPELL on the stack: "copy target instant or
    // sorcery spell" (Dualcaster Mage, Twincast), "… , then return it to its
    // owner's hand" (Narset's Reversal), and the subject form "copy that
    // spell" (Reflections of Littjara, whose subject is the spell whose cast
    // fired the trigger). The target vocabulary is closed on INSTANT and
    // SORCERY: a copy of a permanent spell becomes a token as it resolves
    // (CR 707.10a), which the subject form serves — "a spell of the chosen
    // type" may be a creature — and the targeted form never has to, because
    // no printed target in the corpus says "target spell" unqualified.
    // Every consumer is the copy rung in resolution.js: the AI's pick and
    // policy, the player's two asks, and the COPY_SPELL applier.
    re: /^copy target (instant or sorcery spell|instant spell|sorcery spell)(, then return it to its owner'?s hand)?\.?$/i,
    build: (m) => ({ kind: 'copySpell', target: m[1].toLowerCase(), ...(m[2] ? { returnToHand: true } : {}) })
  },
  {
    // EDHREC cluster 115 — and the four-way "instant spell, sorcery spell,
    // activated ability, or triggered ability" (Return the Favor).
    re: /^copy target (triggered ability|activated ability|activated or triggered ability|permanent spell|instant or sorcery spell|instant spell, sorcery spell, activated ability, or triggered ability)( you control)?\.?$/i,
    build: m => ({ kind: 'targetedStackCopy', target: m[1].toLowerCase() + (m[2] || ''), ownOnly: !!m[2],
      types: /permanent/.test(m[1]) ? ['permanent'] :
        [...(/spell/.test(m[1]) ? ['instantSorcery'] : []), ...(/activated/.test(m[1]) ? ['activated'] : []), ...(/triggered/.test(m[1]) ? ['triggered'] : [])] })
  },
  { re: /^copy that spell\.?$/i, build: () => ({ kind: 'copySpell', subject: 'that spell' }) },
  {
    // 0.8.4 S16 — "You may choose new targets for the copy" is a RIDER on the
    // copy the sentence before it made, never an effect of its own:
    // parseEffectAtoms folds it onto the copySpell atom as `mayRetarget` and
    // refuses it without a partner. The "you may" prefix is stripped by
    // parseSentence before this template sees the sentence.
    re: /^choose new targets for (?:the|that) copy\.?$/i,
    build: () => ({ kind: 'copyNewTargets' })
  },
  {
    // 0.8.4 S16 — "Create a token that's a copy of target creature YOU
    // CONTROL" (The Fire Crystal). The filter rides on the atom so specFor
    // narrows the picker to the caster's own board — 0.7.0 P4's rule that an
    // unread qualifier must never widen.
    // EDHREC cluster 117 — the token-copy vocabulary: a count ("create five
    // tokens that are copies", Orthion), "another" (the source excluded:
    // Jaxis, Orthion, Extravagant Replication), "nonlegendary" (Kiki-Jiki),
    // the types "artifact or creature" (Molten Duplication) and "nonland
    // permanent" (Extravagant Replication), and every "except …" rider
    // `copyExceptionsOf` reads — the keyword form Helm and The Fire Crystal
    // printed first, "it isn't legendary" (Quantum Misalignment), "it's an
    // artifact in addition to its other types" (Molten Duplication), a quoted
    // ability (Electroduplicate) and a stat-and-type overlay (The Jolly
    // Balloon Man). A rider outside that vocabulary refuses the sentence.
    re: /^create (a token that's a copy|(?:two|three|four|five|six|seven|\d+) tokens that are copies) of (another )?target (nonlegendary )?(creature|artifact or creature|artifact or enchantment|nonland permanent|artifact|permanent)( you control)?(?:, except (.+?))?\.?$/i,
    build: (m) => {
      const amount = /^a token/i.test(m[1]) ? 1 : toCount(m[1].split(' ')[0]);
      if (!amount) return { kind: 'unparsed' };
      const except = m[6] ? copyExceptionsOf(m[6]) : {};
      if (!except) return { kind: 'unparsed' };
      const target = `${m[2] ? 'another ' : ''}${m[3] ? 'nonlegendary ' : ''}${m[4].toLowerCase()}${m[5] ? ' you control' : ''}`;
      return { kind: 'tokenCopyOfTarget', target, amount, ...except };
    }
  },
  {
    // 0.8.4 S16 — a DELAYED trigger on the token the sentence before it
    // minted: "Sacrifice it at the beginning of the next end step" (The Fire
    // Crystal), "Exile it / that token / those tokens at the beginning of the
    // next end step". A rider, not an effect of its own: parseEffectAtoms
    // refuses it without a token-minting partner directly before it, and the
    // emitter stamps the partner's CREATE_TOKEN so the applier marks each
    // minted token for the sweep the end-step event runs
    // (mutations.js sweepAtNextEndStep). `plural` is "those tokens"/"them":
    // every token the partner made, not only the last.
    re: /^(sacrifice|exile) (it|that token|those tokens|them) at the beginning of the next end step\.?$/i,
    build: (m) => ({
      kind: 'lastTokenAtNextEndStep',
      action: m[1].toLowerCase(),
      plural: /^(those tokens|them)$/i.test(m[2])
    })
  },
  {
    re: /^if this spell was kicked, create (a|one|two|three|four|five|\d+) of those tokens instead\.?$/i,
    build: (m) => ({ kind: 'kickedInstead', amount: toCount(m[1]) ?? 1 })
  },
  // 0.7.1 Q3 — a copy of the permanent whose OWN trigger this is, behind the
  // intervening-if that always accompanies it:
  //   Gruff Triplets    "if it isn't a token, create two tokens that are copies of it"
  //   Vaultborn Tyrant  "if it's not a token, create a token that's a copy of it,
  //                      except it's an artifact in addition to its other types"
  //
  // The intervening-if is not decoration and is not optional: without it, a
  // token copy makes its own copies and one Gruff Triplets fills the board.
  // It is carried as a flag on the atom and checked at EMIT time, when the
  // subject is known — the same shape Squad's `delete copyBase.squadCount`
  // uses to stop the same runaway.
  //
  // The `except` tail is served here and NOT on 0.7.0 P6's Aura path, and the
  // difference is real: a minted token's type line is written once at creation
  // and read by everyone as printed, so there is no layer to thread.
  {
    re: /^if it(?:'s| is)? (?:not|isn't) a token, create (a|an|one|two|three|four|five|\d+) tokens? that(?:'s a copy| is a copy| are copies) of it(?:, except it's an? ([A-Za-z]+) in addition to its other types)?\.?$/i,
    build: (m) => ({
      kind: 'tokenCopyOfSelf',
      amount: toCount(m[1]) ?? 1,
      notToken: true,
      ...(m[2] ? { addTypes: [m[2][0].toUpperCase() + m[2].slice(1).toLowerCase()] } : {})
    })
  },
  {
    // `whole`: the regex is only a trigger — parseTokenSpec reads the entire
    // sentence, so there is no remainder for the U2 remainder rule to chase.
    // Without this the match ("create ") looks like a 7-character prefix and
    // the rest of the sentence reads as unconsumed.
    // (The E8 copy-lite template must sit ABOVE this catch-all, which claims
    // every sentence starting with "create ".)
    re: /^create /i, whole: true,
    build: (m, sentence) => parseTokenSpec(sentence) || { kind: 'unparsed' }
  },

  // Removal / movement
  // 0.6.0 E8c — Chaos Defiler's pair: choose per opponent, then destroy at
  // random among the chosen. In heads-up the choice set is ONE permanent,
  // so the random pick is the chosen one — the CONTROLLER's decision, not a
  // target (no ward/hexproof), served only by the pick rung. Fires on
  // "enters or dies" — both events (triggerEventsOf).
  {
    re: /^for each opponent, choose an? (nonland permanent|permanent|creature|artifact|enchantment) that player controls\.?$/i,
    build: (m) => ({ kind: 'choosePerOpponent', filter: m[1].toLowerCase() })
  },
  {
    re: /^destroy one of them chosen at random\.?$/i,
    build: () => ({ kind: 'destroyChosenRandom' })
  },
  // 0.6.0 E8c — Demonic Junker: up to one TARGET creature per player (both
  // sides), plus the own-casualty counter rider. Targets, so canTarget
  // applies; the pick rung chains one request per side.
  {
    re: /^for each player, destroy up to one target creature that player controls\.?$/i,
    build: () => ({ kind: 'destroyPerPlayer' })
  },
  {
    re: new RegExp(`^if a creature you controlled was destroyed this way, put ${COUNT_RE} \\+1/\\+1 counters? on this (?:vehicle|creature|permanent)\\.?$`, 'i'),
    build: (m) => ({ kind: 'ownCasualtyCounters', amount: toCount(m[1]) ?? 1 })
  },
  // "up to one" and "another" are trigger phrasings (Cityscape Leveler,
  // Noxious Gearhulk); "up to one" makes the target optional — declining is a
  // real answer the E7 trigger rung honours. 0.6.0 E7.
  {
    re: /^destroy target permanent if (?:it is|it's) (white|blue|black|red|green)\.?$/i,
    build: m => ({kind:'destroy',target:'permanent',ifTargetColor:m[1].toLowerCase()})
  },
  {
    re: /^destroy (?:(up to one) )?(?:another )?target (.+?)\.?$/i,
    build: (m) => /\bif\b|\bunless\b/i.test(m[2]) ? {kind:'unparsed'} : ({
      kind: 'destroy', target: m[2].trim(),
      ...(m[1] ? { optional: true } : {})
    })
  },
  // (parseWipeFilter is defined below EFFECT_TEMPLATES; hoisted `function`
  //  declarations are in scope here because build() runs at match time.)
  // The wipe filter has to be one DESTROY_ALL can actually express, so this
  // takes a bare plural type word and an optional controller qualifier. It
  // used to accept any trailing text and pass it through as a "type", which
  // produced a filter matching nothing while still reporting the spell as
  // resolved — Ruinous Ultimatum ("destroy all nonland permanents your
  // opponents control") became a confident no-op. Anything not covered here
  // stays unparsed and goes to the enactor, which can read the real clause.
  // 0.7.5 U3 — Fell the Mighty: a wipe whose THRESHOLD is a target's stat.
  // parseWipeFilter's vocabulary is types-only, so this sentence compiled
  // unparsed, no cast-time target was ever collected, and the enactor —
  // handed a targeted spell with no target — correctly fizzled it under CR
  // 608.2b every single time. Anchored both ends; ordered ABOVE the generic
  // destroy-all so its capture never reaches parseWipeFilter.
  {
    re: /^destroy all creatures with power greater than target creature's power\.?$/i,
    build: () => ({
      kind: 'wipe', filter: 'creature', side: 'both', target: 'creature',
      threshold: { stat: 'power', cmp: 'gt', from: 'target' }
    })
  },
  {
    re: /^destroy all (.+?)\.?$/i,
    build: (m, sentence) => parseWipeFilter(m[1].trim()) || { kind: 'unparsed', raw: sentence }
  },
  // 0.7.13 — "Exile target player's graveyard" (Bojuka Bog, Nautiloid Ship,
  // Rakdos Charm's first mode).
  //
  // POSITION IS LOAD-BEARING: this must sit ABOVE the zone-noun refusal below,
  // not beside "exile all graveyards" further down. Placed there it is dead —
  // the generic `exile target …` template matches first and returns unparsed,
  // and a routing sweep over the whole corpus comes back byte-identical.
  //
  // "Target player" degenerates to the OPPONENT, which is not new policy: it is
  // the rule the damage emitter's FACE_PHRASE has used since 0.6.3 H7 and the
  // one resolution.js states in prose ("the only pick worth offering" in
  // heads-up). Only the possessive GRAVEYARD form — "hand", "library" and
  // "exile" keep falling to the refusal below, because EXILE_ZONE serves the
  // graveyard and nothing else.
  {
    // Round-3 game (2026-09-18) — and Angel of Finality's "exile all cards
    // from target player's graveyard", the same zone in more words.
    re: /^exile (?:all (?:the )?cards (?:from|in) )?target (?:player|opponent)['’]s graveyard\.?$/i,
    build: () => ({ kind: 'exileZone', zone: 'graveyard', side: 'opponent', scope: 'target' })
  },
  // 0.6.0 E8c-2 review — the captured noun must be a PERMANENT. "Exile
  // target player's graveyard" (Nautiloid Ship) is a ZONE, which
  // legalForFilter's catch-all would happily read as "any permanent" — the
  // AI then exiles a battlefield card in place of a graveyard, a
  // deterministic wrong action.
  //
  // 0.7.13 CORRECTS THE SECOND HALF of what this comment used to say. It read
  // "A zone noun refuses the sentence whole; the trigger stacks and the enactor
  // reads all of it." The first clause is still true and still the point — the
  // WRONG reading is refused here. But the graveyard form is no longer left to
  // the enactor: the template directly above serves it. Every other zone noun
  // still refuses exactly as before.
  // EDHREC cluster 60 — and the TYPED form with its audience (Deathrite
  // Shaman's "target land card from a graveyard", "target creature card from
  // a graveyard"). The type words and the pile's owner ride the atom; the
  // graveyard target spec (zoneTargets.js graveyardExileRiderShape) reads
  // them, so the picker offers only cards of that type in those piles. The
  // plain form compiles exactly as before. "Instant or sorcery card from
  // YOUR graveyard" is the linked-exile template's (Izzet Chemister), which
  // sits above this one.
  {
    re: /^exile target (?:((?:[\w-]+,?\s+)*?(?:or\s+)?[\w-]+) )?card from (a|your|an opponent'?s) graveyard\.?$/i,
    build: (m) => {
      const cardTypes = m[1] ? m[1].split(/[,\s]+/).map(w => w.toLowerCase()).filter(w => w && w !== 'or') : [];
      const audience = /^your$/i.test(m[2]) ? 'own' : /^an opponent/i.test(m[2]) ? 'opponent' : 'any';
      return { kind: 'exileTarget', target: 'card', zone: 'graveyard',
        ...(cardTypes.length ? { cardTypes } : {}), ...(audience !== 'any' ? { audience } : {}) };
    }
  },
  // EDHREC cluster 120 — Endurance's entry: the target player's graveyard to
  // the bottom of their library in a random order (GRAVEYARD_TO_LIBRARY_BOTTOM).
  {
    re: /^up to one target player puts all the cards from their graveyard on the bottom of their library in a random order\.?$/i,
    build: () => ({ kind: 'graveyardToBottom', targetMin: 0 })
  },
  // EDHREC cluster 120 — Solitude's entry: "exile up to one other target
  // creature" — the same exile, choosing none legal, never the source.
  {
    re: /^exile up to one (other )?target (creature|artifact|enchantment|planeswalker|nonland permanent)\.?$/i,
    build: (m) => ({ kind: 'exileTarget', target: `${m[1] ? 'another ' : ''}${m[2].toLowerCase()}`, targetMin: 0 })
  },
  {
    re: /^exile target (.+?)\.?$/i,
    build: (m) => /\b(graveyard|hand|library|exile)\b/i.test(m[1])
      ? { kind: 'unparsed' }
      : { kind: 'exileTarget', target: m[1].trim() }
  },
  {
    // EDHREC cluster 105 — "If this spell was kicked, exile target nonland
    // permanent instead" (Tear Asunder): the kicked cast aims wider. Folded
    // onto the exile atom before it (parseEffectAtoms' kickedInstead fold);
    // the target spec reads the fold off the CAST card's `isKicked`.
    re: /^if this spell was kicked, exile target (.+?) instead\.?$/i,
    build: (m) => /\b(graveyard|hand|library|exile)\b/i.test(m[1])
      ? { kind: 'unparsed' }
      : { kind: 'kickedInstead', target: m[1].trim() }
  },
  {
    // 0.8.1 — "Exile X target creatures" (Curse of the Swine): X targets
    // chosen by the caster after X is paid; the stack item carries them all.
    re: /^exile x target (creatures?|artifacts?|enchantments?|nonland permanents?|permanents?)\.?$/i,
    build: (m) => ({ kind: 'exileTargets', amount: 'X', filter: m[1].trim().replace(/s$/, '') })
  },
  {
    // "For each creature exiled this way, its controller creates a 2/2 green
    // Boar creature token." The controllers are read at emission, before the
    // exile is applied — and the token goes to each of them.
    re: /^for each creature exiled this way, its controller creates (?:a|an) (.+?)\.?$/i,
    build: (m) => {
      const spec = parseTokenSpec(`create a ${m[1].trim()}`);
      return spec && spec.kind !== 'unparsed' ? { kind: 'tokenPerExiledToController', spec } : { kind: 'unparsed' };
    }
  },
  // Back-reference to the target an earlier clause already chose — Dispatch
  // taps a creature, then exiles "that creature". Same targetId, so this is
  // just the same mutation without a fresh target.
  {
    re: /^(destroy|exile) (?:that|it)(?:\s+(?:creature|permanent|artifact|card))?\.?$/i,
    build: (m) => ({ kind: m[1].toLowerCase() === 'exile' ? 'exileTarget' : 'destroy', target: 'that' })
  },
  {
    re: /^return it to the battlefield tapped and transformed under its owner['’]?s control\.?$/i,
    build: () => ({kind:'returnDepartedSelf',tapped:true,transformed:true})
  },
  {
    re: /^return that card to the battlefield under your control\.?$/i,
    build: () => ({kind:'returnDepartedBattlefield'})
  },
  {
    re: /^return it to its owner'?s hand\.?$/i,
    build: () => ({kind:'returnSubjectHand'})
  },
  {
    // EDHREC cluster 132 — "Return up to one target …" (Teferi, Time Raveler's −3).
    // EDHREC cluster 135 — "another target" (Aether Channeler): the source is
    // excluded by triggerTargetSpec, the Brash Taunter precedent.
    re: /^return (up to one )?(another )?target (.+?) to (?:its|their) owner'?s? hand/i,
    build: (m) => ({ kind: 'bounce', target: `${m[2] ? 'another ' : ''}${m[3].trim()}`, ...(m[1] ? { targetMin: 0 } : {}) })
  },
  // 0.6.7 M4 — Kiora Bests the Sea God's chapter II, which is TWO sentences:
  // "Tap all nonland permanents target opponent controls." then "They don't
  // untap during their controller's next untap step." The second says "they",
  // meaning the ones just tapped, so it folds into the first in toMutations —
  // the pattern Act of Treason's "Untap it." already uses. Parsed as two atoms
  // because that is how the oracle prints them; delivered as one action.
  {
    re: /^tap all (nonland permanents|creatures|permanents|artifacts) target opponent controls\.?$/i,
    build: (m) => ({ kind: 'tapAllTargetOpponent', filter: m[1].toLowerCase(), scope: 'target' })
  },
  {
    // EDHREC cluster 130 — every opponent's (Cryptic Command's third mode).
    re: /^tap all (nonland permanents|creatures|permanents|artifacts) (?:your opponents control|you don'?t control)\.?$/i,
    build: (m) => ({ kind: 'tapAllTargetOpponent', filter: m[1].toLowerCase(), scope: 'each' })
  },
  {
    // The possessive is the fiddly part and it is worth spelling out: Scryfall
    // prints "their controller's" (curly apostrophe, s AFTER it) and would print
    // "their controllers'" for a plural. `controllers?['\u2019]?s?` accepts both
    // and neither reading loses the "next", which is what separates this
    // one-shot from Shipbreaker Kraken's ongoing "during their controllers'
    // untap steps for as long as you control this creature".
    re: /^they don'?[\u2019]?t untap during their controllers?['\u2019]?s? next untap step\.?$/i,
    build: () => ({ kind: 'skipNextUntap' })
  },
  // 0.8.0 S11 — "Untap another target permanent" (Kiora's Follower): "another"
  // is a targeting restriction the target spec already applies; the verb is
  // the same.
  { re: /^(tap|untap) (?:another )?target (.+?)\.?$/i, build: (m) => ({ kind: 'tapTarget', untap: /untap/i.test(m[1]), target: m[2].trim() }) },
  // 0.8.1 — "Its activated abilities can't be activated this turn" (Koma,
  // Cosmos Serpent's first mode): aimed at the permanent the sentence before
  // it tapped. A flag the activation gates read until cleanup.
  { re: /^its activated abilities can'?t be activated this turn\.?$/i, build: () => ({ kind: 'lockActivations' }) },
  // 0.8.1 — proliferate (Karn's Bastion, Cankerbloom's third mode,
  // Thrummingbird, Yawgmoth): "choose any number of permanents and/or
  // players, then give each another counter of each kind already there."
  // The choice is the applier's: a card-pick over every permanent with
  // counters and players with counters, with a policy for the AI.
  { re: /^proliferate\.?$/i, build: () => ({ kind: 'proliferate' }) },
  { re: /^they get that many poison counters\.?$/i, build: () => ({kind:'combatPoison'}) },

  // Counterspells (0.3.3 U3). The registry has had an entry since 0.2.x, but
  // it is name-matched against a hard-coded list ('counterspell', 'cancel',
  // 'deny', 'arcane denial') — Negate and every other counter in the game
  // missed it. This is the general form; the named entries still win, per the
  // ladder.
  //
  // No stack-targeting UI is needed: castWithPayment already defaults a
  // non-commander spell's target to the top of the stack, which is exactly
  // what a counterspell wants. The restriction is checked at APPLY time,
  // where the stack is actually visible.
  // EDHREC — the counter-unless-pay TAX: "Counter target <spell> unless its
  // controller pays {N}" (Spell Pierce, Flusterstorm, Mana Leak). Rung-only
  // (engine/counterTax.js): the TARGET's controller decides, so no mutation
  // can be emitted here. Ahead of the plain counter template, which refuses
  // the "unless" wording.
  {
    re: /^counter target (.+?) unless its controller pays ((?:\{[^}]+\})+)\.?$/i,
    build: (m) => {
      const what = m[1].trim().toLowerCase();
      const filter = parseCounterFilter(what);
      return filter ? { kind: 'counterUnlessPay', filter, filterText: what, manaCost: m[2] } : { kind: 'unparsed' };
    }
  },
  // EDHREC — Force of Negation's rider, folded onto the counter atom that
  // precedes it at the end of parseEffectAtoms.
  {
    re: /^if that spell is countered this way, exile it instead of putting it into its owner'?s graveyard\.?$/i,
    build: () => ({ kind: 'counterExileRider' })
  },
  {
    re: /^counter target spell if (?:it is|it's) (white|blue|black|red|green)\.?$/i,
    build: m => ({kind:'counterSpell',filter:{any:true},filterText:'spell',ifTargetColor:m[1].toLowerCase()})
  },
  {
    re: /^counter target (.+?)\.?$/i,
    build: (m) => {
      const what = m[1].trim().toLowerCase();
      // "unless its controller pays {3}" is an intervention — it needs the
      // choice UI the registry's hand-written entries provide. Refusing keeps
      // Rhystic-class cards on the rung that can actually ask.
      if (/\bunless\b|\bif its controller\b/.test(what)) return { kind: 'unparsed' };
      const filter = parseCounterFilter(what);
      if (!filter) return { kind: 'unparsed' };
      return { kind: 'counterSpell', filter, filterText: what };
    }
  },

  { re: /^goad target (creature(?: an opponent controls)?)\.?$/i,
    build: m => ({ kind: 'goad', target: m[1] }) },
  { re: /^goad all creatures you don'?t control\.?$/i,
    build: () => ({ kind: 'goad', allOpponents: true }) },
  { re: /^you become the monarch\.?$/i, build: () => ({ kind: 'becomeMonarch' }) },
  // EDHREC cluster 131 — "the Ring tempts you" (CR 701.54).
  { re: /^the ring tempts you\.?$/i, build: () => ({ kind: 'ringTempts' }) },
  // EDHREC cluster 132 — The Immortal Sun: "At the beginning of your draw step, draw an additional card."
  { re: /^draw an additional card\.?$/i, build: () => ({ kind: 'draw', amount: 1, who: 'you' }) },
  // Control change (0.3.2 T3). Two printed shapes and no more.
  //
  // Silence is the safe answer here more than anywhere else in the compiler: a
  // half-read control effect strands a permanent on the wrong side of the
  // board with no reversion marker, which no later sweep can undo. Anything
  // that does not match exactly compiles to nothing and falls to the enactor.
  //
  // The "until end of turn" form must be tested FIRST — the permanent form's
  // pattern is a prefix of it.
  {
    re: /^gain control of target (.+?) until end of turn$/i,
    build: (m) => ({ kind: 'gainControl', target: m[1].trim(), duration: 'endOfTurn' })
  },
  // 0.7.4 T3 — "for as long as you control this creature" (Mind Flayer's
  // Dominate Monster). Reported live: the steal never ended. The guard
  // below refuses conditional durations because "this engine has no marker
  // for" them — but since 0.3.2 T3 `controlSourceId` IS that marker: the
  // SBA sweep hands the permanent back when the source leaves play, and the
  // T3 side-check below completes the "you control" half. Only the
  // SELF-referencing form is claimed; Xantcha-class conditions stay refused.
  {
    re: /^gain control of target (.+?) for as long as you control (?:this creature|this permanent|it)\.?$/i,
    build: (m) => ({ kind: 'gainControl', target: m[1].trim(), boundToSource: true })
  },
  // EDHREC cluster 152 — the source by its NAME ("for as long as you control
  // Kellogg"); the emitter holds the name to the source.
  {
    re: /^gain control of target (.+?) for as long as you control ([^.]+?)\.?$/i,
    build: (m) => /^[A-Z]/.test(m[2]) && !/\b(?:this|that|those|it)\b/i.test(m[2])
      ? { kind: 'gainControl', target: m[1].trim(), boundToSource: true, boundName: m[2].trim() } : { kind: 'unparsed' }
  },
  // …and the riders that follow a control change: "Untap that permanent"
  // (Zealous Conscripts) folds onto it as "Untap it" does; "It becomes a
  // Vampire in addition to its other types" (Captivating Vampire) types it.
  { re: /^untap that (?:permanent|creature)\.?$/i, build: () => ({ kind: 'untapIt' }) },
  { re: /^[Ii]t becomes an? ([A-Z][\w-]*) in addition to its other types\.?$/, build: (m) => ({ kind: 'addTypeIt', types: [m[1]] }) },
  // "Target opponent gains control of this creature" (Humble Defector).
  { re: /^target opponent gains control of (?:this creature|this permanent|this artifact)\.?$/i, build: () => ({ kind: 'donateSelf', target: 'target opponent' }) },
  // A permanent passed to the event's player, untapped and grown (Alexios:
  // "that player gains control of Alexios, untaps it, and puts a +1/+1
  // counter on it"); the name is held to the source by the emitter.
  { re: /^that player gains control of ([^,.]+?), untaps it, and puts an? ([+-]\d+\/[+-]\d+) counter on it\.?$/i,
    build: (m) => ({ kind: 'passSelf', selfName: m[1].trim(), untap: true, counterType: m[2] }) },
  // "Each player gains control of all creatures they own" (Homeward Path).
  { re: /^each player gains control of all creatures they own\.?$/i, build: () => ({ kind: 'homeward' }) },
  {
    re: /^gain control of target (.+?)\.?$/i,
    // "…for as long as you control Xantcha", "…until you lose control of…" —
    // conditional durations this engine has no marker for. Reading them as
    // permanent control would strand the creature with no way back.
    build: (m) => /\b(?:for as long as|as long as|until|unless|instead)\b/i.test(m[1])
      ? { kind: 'unparsed' }
      : { kind: 'gainControl', target: m[1].trim() }
  },
  // 0.8.5 S19 — Oko, Thief of Crowns' +1: "Target artifact or creature loses
  // all abilities and becomes a green Elk creature with base power and
  // toughness 3/3." A PERMANENT characteristic-setting effect (CR 613 layers
  // 4, 5, 6 and 7b at once, no duration): the applier stamps the new base
  // values and records the pre-stamp ones for the zone change that ends the
  // effect (CR 400.7; engine/vanilla.js). Anchored at both ends, so the
  // until-end-of-turn siblings (Turn to Frog, Ovinize) refuse honestly rather
  // than strand a permanent as a Frog for good.
  {
    re: /^target (artifact or creature|creature or artifact|creature|artifact|nonland permanent|permanent) loses all abilities and becomes an? (colorless|white|blue|black|red|green) ([A-Z][\w-]*) creature with base power and toughness (\d+)\/(\d+)$/i,
    build: (m) => ({
      kind: 'becomeVanillaCreature', target: m[1].trim(), color: m[2].toLowerCase(),
      subtype: m[3], power: parseInt(m[4], 10), toughness: parseInt(m[5], 10)
    })
  },
  // 0.8.5 S19 — Oko's −5: "Exchange control of target artifact or creature
  // you control and target creature an opponent controls with power 3 or
  // less." TWO targets with DIFFERENT specs, so the atom carries `targets` (a
  // list) and deliberately NOT `target`: the single-target machinery
  // (hasTargetedEffect, triggerTargetSpec, the polarity aim) must not see one
  // target where the card prints two. `sequencedTargetSpecs` is the one
  // reader of the list. Each filter must be in EXCHANGE_FILTER_RE, or the
  // sentence refuses whole.
  { re: /^move a counter from target permanent you control onto (?:a second|another) target permanent$/i,
    build:()=>({kind:'moveCounter',targets:['permanent you control','permanent']}) },
  // EDHREC cluster 110 — Forgotten Ancient's upkeep: "move any number of
  // +1/+1 counters from this creature onto other creatures". A division
  // session on the trigger (the divided-damage session with counters as the
  // currency and "any number" as the total): the announcement collects the
  // other creatures and how many each gets, the rung moves them.
  { re: /^move any number of \+1\/\+1 counters from (?:this creature|~) onto other creatures\.?$/i,
    build: () => ({ kind: 'dividedCounters', counterType: '+1/+1', from: 'self', atMost: true }) },
  // EDHREC cluster 110 — Elspeth, Storm Slayer's 0: "Those creatures gain
  // flying until your next turn" — the creatures the sentence before it
  // counted (each creature you control), a grant that outlives the turn
  // and ends when its controller's next turn begins.
  { re: /^those creatures gain (.+?) until your next turn\.?$/i,
    build: (m) => { const parsed = parseKeywordList(m[1]); return parsed && parsed.keywords.length && !parsed.protection.length
      ? { kind: 'massGrantUntilNextTurn', keywords: parsed.keywords } : { kind: 'unparsed' }; } },
  {
    re: /^exchange control of target (.+?) and target (.+?)$/i,
    build: (m) => {
      const targets = [m[1].trim(), m[2].trim()];
      return targets.every(t => EXCHANGE_FILTER_RE.test(t))
        ? { kind: 'exchangeControl', targets }
        : { kind: 'unparsed' };
    }
  },
  // Act of Treason's follow-up sentences. They are separate sentences in the
  // oracle text, so they parse as their own atoms and fold into the preceding
  // gainControl in toMutations.
  { re: /^untap it$/i, build: () => ({ kind: 'untapIt' }) },
  // EDHREC — "Untap them." (Valley Floodcaller): the permanents the pump
  // just before it addressed, read off that atom's own GRANT_TEMP at emission
  // (the untapIt precedent one line up).
  { re: /^untap them\.?$/i, build: () => ({ kind: 'untapThem' }) },
  // EDHREC — "counter that spell" (Boromir, Warden of the Tower): the spell
  // whose cast fired the trigger, by the stack id the cast event carried.
  { re: /^counter that spell\.?$/i, build: () => ({ kind: 'counterSubjectSpell' }) },
  // EDHREC — connive (Ledger Shredder): draw, then discard, then a +1/+1
  // counter if the shed card was nonland. A decision the connive rung owns
  // (engine/connive.js); it never applies inline.
  { re: /^(?:this creature|it) connives\.?$/i, build: () => ({ kind: 'connive' }) },
  // 0.8.2 S13 — "untap all lands you control" (Bear Umbra's quoted trigger,
  // Sword of Feast and Famine's "you untap all lands you control").
  { re: /^(?:you )?untap all lands you control\.?$/i, build: () => ({ kind: 'untapLands', amount: 'all' }) },
  // EDHREC — "Untap all nonland permanents you control" (Dramatic Reversal),
  // "Untap all creatures you control", "Untap all artifacts you control": the
  // controller's tapped permanents of that class, one TAP_UNTAP_CARD each.
  {
    re: /^(?:you )?untap (?:all|each) (creatures?|artifacts?|nonland permanents?|permanents?) you control\.?$/i,
    build: (m) => { const f = m[1].toLowerCase(); return { kind: 'untapAll', filter: f.endsWith('s') ? f : `${f}s` }; }
  },
  // EDHREC cluster 61 — the additional combat phase's untap vocabulary:
  // "Untap all attacking creatures" (Najeela, Scourge of the Throne, Hellkite
  // Charger, Karlach), "Untap all creatures that attacked this turn"
  // (Relentless Assault), "untap all other creatures you control" (Combat
  // Celebrant) and "untap it and all Samurai you control" (Godo).
  // EDHREC cluster 63 — the attack payoffs: "it gets +1/+0 until end of turn
  // for each other attacking Goblin" (Goblin Rabblemaster), "… for each other
  // attacking creature that shares a creature type with it" (Shared
  // Animosity); Reconnaissance's removal from combat; Legion Warboss's token
  // rider ("That token gains haste until end of turn and attacks this combat
  // if able"), which folds onto the token before it.
  { re: /^(?:it|this creature) gets \+(\d+)\/\+(\d+) until end of turn for each other attacking (creature that shares a creature type with it|[A-Z][\w-]*)\.?$/i,
    build: (m) => ({ kind: 'attackingCountPump', power: Number(m[1]), toughness: Number(m[2]), ...(/shares a creature type/i.test(m[3]) ? { shared: true } : { subtype: m[3] }) }) },
  { re: /^remove target attacking creature you control from combat and untap it\.?$/i, build: () => ({ kind: 'removeFromCombat', target: 'attacking creature you control', untap: true }) },
  { re: /^(?:you )?untap all attacking creatures\.?$/i, build: () => ({ kind: 'untapAll', filter: 'attacking' }) },
  { re: /^(?:you )?untap all creatures that attacked this turn\.?$/i, build: () => ({ kind: 'untapAll', filter: 'attacked' }) },
  { re: /^(?:you )?untap all other creatures you control\.?$/i, build: () => ({ kind: 'untapAll', filter: 'creatures', excludeSelf: true }) },
  { re: /^(?:you )?untap it and all ([A-Z][\w-]*) you control\.?$/i, build: (m) => ({ kind: 'untapAll', filter: 'subtype', subtype: m[1], includeSelf: true }) },
  // EDHREC cluster 61 — the additional combat phase (Aggravated Assault,
  // Relentless Assault, Seize the Day, Aurelia, Godo, Port Razer, Moraug,
  // World at War, Hellkite Charger, Karlach, Najeela, Combat Celebrant).
  // WHEN it comes is the sentence's "after this …"; the ADD_COMBAT_PHASE
  // applier resolves that against the phase it is granted in, and
  // progressPhase lays the rest of the turn out as a queue of steps.
  { re: /^after this main phase, there(?:'s|’s| is) an additional combat phase followed by an additional main phase\.?$/i, build: () => ({ kind: 'extraCombat', after: 'mainPhase', main: true }) },
  { re: /^after this phase, there(?:'s|’s| is) an additional combat phase\.?$/i, build: () => ({ kind: 'extraCombat', after: 'phase', main: false }) },
  { re: /^there(?:'s|’s| is) an additional combat phase after this phase\.?$/i, build: () => ({ kind: 'extraCombat', after: 'phase', main: false }) },
  { re: /^after the second main phase this turn, there(?:'s|’s| is) an additional combat phase followed by an additional main phase\.?$/i, build: () => ({ kind: 'extraCombat', after: 'secondMain', main: true }) },
  // EDHREC cluster 123 — poison counters given outright: "Each opponent gets
  // a poison counter" (Infectious Inquiry, Prologue to Phyresis, Infectious
  // Bite), "target opponent gets a poison counter" (Venerated Rotpriest),
  // "that player gets two poison counters" (Fynn, the Fangbearer's damaged
  // player). The applier is ADD_PLAYER_COUNTER, the one combat poison and
  // proliferate use.
  { re: new RegExp(`^(each opponent|target opponent|target player|that player) gets? ${COUNT_RE} poison counters?\\.?$`, 'i'),
    build: (m) => toCount(m[2]) > 0 ? ({ kind: 'poison', amount: toCount(m[2]), who: 'opponent', scope: subjectScopeOf(m[1]) }) : ({ kind: 'unparsed' }) },
  // Vraska, Betrayal's Sting's −9: "If target player has fewer than nine
  // poison counters, they get a number of poison counters equal to the
  // difference."
  { re: /^if target player has fewer than nine poison counters, they get a number of poison counters equal to the difference\.?$/i,
    build: () => ({ kind: 'poisonToNine', who: 'target', target: 'player' }) },
  // EDHREC cluster 122 — extra turns (CR 500.7): "Take an extra turn after
  // this one" (Time Walk's family, Nexus of Fate, Temporal Mastery, Time
  // Sieve, Teferi's −10 "two"), "Target player takes an extra turn after this
  // one" (Time Warp, Time Stretch), and the two riders on "that turn": the
  // loss at its end step (Final Fortune) and the skipped untap step (Savor
  // the Moment), folded onto the extra turn before them.
  { re: new RegExp(`^(?:you )?take ${COUNT_RE} extra turns? after this one\\.?$`, 'i'), build: (m) => toCount(m[1]) ? ({ kind: 'extraTurn', who: 'you', count: toCount(m[1]) }) : ({ kind: 'unparsed' }) },
  { re: new RegExp(`^target player takes ${COUNT_RE} extra turns? after this one\\.?$`, 'i'), build: (m) => toCount(m[1]) ? ({ kind: 'extraTurn', who: 'target', target: 'player', count: toCount(m[1]) }) : ({ kind: 'unparsed' }) },
  { re: /^at the beginning of that turn(?:'s|’s) end step, you lose the game\.?$/i, build: () => ({ kind: 'extraTurnLossRider' }) },
  { re: /^skip the untap step of that turn\.?$/i, build: () => ({ kind: 'extraTurnSkipUntapRider' }) },
  // "At the beginning of that combat, untap all creatures you control /
  // that attacked this turn" (Moraug, World at War) rides the grant.
  { re: /^at the beginning of that combat, untap all (creatures you control|creatures that attacked this turn)\.?$/i, build: (m) => ({ kind: 'combatUntapRider', filter: /attacked/i.test(m[1]) ? 'attacked' : 'creatures' }) },
  // "They gain trample, lifelink, and haste until end of turn" after "Untap
  // all attacking creatures" (Najeela; Karlach's first strike): the pronoun
  // is the attacking creatures, so the atom folds onto that untap's set.
  { re: /^they gain (.+?) until end of turn\.?$/i, build: (m) => ({ kind: 'theyGainRider', keywords: m[1].split(/\s*,\s*(?:and\s+)?|\s+and\s+/).map(k => k.trim().toLowerCase()).filter(Boolean) }) },
  // 0.8.0 S7 — "Untap this artifact" (Basalt Monolith's {3}, Grim Monolith's
  // {4}, Mana Vault's upkeep "If you do, untap this artifact").
  { re: /^transform (.+?)\.?$/i, build: m => ({kind:'transformSelf',subjectName:m[1]}) },
  { re: /^untap (?:this (?:artifact|creature|permanent|land)|~)$/i, build: () => ({ kind: 'untapSelf' }) },

  // 0.6.5 K3 — a Class's level-up. The whole effect of "{1}{R}: Level 2" is
  // the words "Level 2": it puts the permanent into a band, and everything
  // printed under that band becomes an ability it has (see `abilityIsLive`).
  // The structure was already right — the clause compiled as an ACTIVATED
  // ability with the correct cost — and only this atom was missing, so the
  // effect read `unparsed` and the ability charged mana and did nothing.
  { re: /^level (\d+)$/i, build: (m) => ({ kind: 'levelUp', to: Number(m[1]) }) },

  // The prohibition modifies this effect's destruction mutations, including
  // overload's mass form, while leaving token/life riders intact.
  {
    re: /^(?:it|they|that (?:creature|permanent)|those (?:creatures|permanents)|(?:an?|those|the) (?:creature|permanent)s? destroyed this way|(?:creatures|permanents) destroyed this way) can'?t be regenerated\.?$/i,
    build: () => ({ kind: 'preventRegeneration' })
  },

  // 0.4.2 — Swords to Plowshares' rider. The amount is not in the text; it is
  // the exiled creature's power, read off the board at resolution. Dropping it
  // made the most-played removal in the format strictly better than printed:
  // the victim never got their life.
  //
  // Matched WITHOUT the "Its controller" prefix on purpose: parseSentence's
  // 0.3.4 V3 handler strips that prefix, deconjugates ("gains" → "gain") and
  // recurses, then tags whatever comes back with `who: 'targetController'`.
  // Writing the prefixed form here would never be reached.
  {
    re: /^gain life equal to (?:its|that creature'?s) power\.?$/i,
    build: () => ({ kind: 'lifeTargetPower' })
  },
  // 0.6.0 E7 — Noxious Gearhulk's rider. "Destroyed this way" is the
  // ability's own destroy: when the target is declined (the destroy is
  // optional), no mutations emit and the gain rightly never happens.
  {
    re: /^if a creature is destroyed this way, you gain life equal to its toughness\.?$/i,
    build: () => ({ kind: 'lifeTargetToughness' })
  },
  // EDHREC cluster 140 — a life change sized by what the cost took: "Each
  // opponent loses life equal to the sacrificed creature's power" (Jarad).
  {
    re: /^(each opponent|target opponent|target player) loses life equal to (the sacrificed (?:creature|artifact)['’]s (?:power|toughness|mana value))\.?$/i,
    build: (m) => ({ kind: 'life', who: 'opponent', scope: subjectScopeOf(m[1]), sign: -1, per: 1, xFrom: parseXDescriptor(m[2]) })
  },
  {
    re: /^you gain life equal to (the sacrificed (?:creature|artifact)['’]s (?:power|toughness|mana value))\.?$/i,
    build: (m) => ({ kind: 'life', who: 'you', sign: 1, per: 1, xFrom: parseXDescriptor(m[1]) })
  },
  // "You gain life equal to its power": whose power the ability decides
  // (bindItsStat) — a self-sacrifice's paid record (Syr Ginger) or the
  // creature that died (Conclave Mentor); anything else is unread.
  {
    re: /^you gain life equal to its (power|toughness)\.?$/i,
    build: (m) => ({ kind: 'life', who: 'you', sign: 1, per: 1, xFrom: { kind: 'itsStat', stat: m[1].toLowerCase() } })
  },
  // Nasty End's rider, folded onto the draw before it (parseEffectAtoms).
  {
    re: new RegExp(`^if the sacrificed creature was legendary, draw ${COUNT_RE} cards? instead\\.?$`, 'i'),
    build: (m) => ({ kind: 'sacrificedLegendaryInstead', amount: toCount(m[1]) })
  },
  // EDHREC cluster 139 — Starfall Invocation's promised gift: one of the
  // caster's own creature cards the wipe put into their graveyard.
  {
    re: /^return a creature card put into your graveyard this way to the battlefield under your control\.?$/i,
    build: () => ({ kind: 'returnCasualty', types: ['creature'] })
  },
  // EDHREC cluster 139 — Rise of the Witch-king's rider on its edict: folded
  // onto the keep-sacrifice atom before it (parseEffectAtoms), never alone.
  {
    re: /^if you sacrificed a creature this way, you may return another permanent card from your graveyard to the battlefield\.?$/i,
    build: () => ({ kind: 'sacrificedReturnRider', types: ['permanent'] })
  },

  // 0.4.2 Y6 — "Untap up to three lands." (Frantic Search). The rest of that
  // card — draw three, discard two — already compiled; this one clause was
  // all that kept it off the spell rung, and all-or-nothing meant the whole
  // card fell to the enactor.
  //
  // "up to" is a choice, but untapping your own land is pure upside with no
  // downside mode, so declining is never right and the count is capped by how
  // many are actually tapped. What the player would still choose is WHICH —
  // see the picker note in toMutations.
  {
    re: /^untap up to (\w+) lands?(?: you control)?$/i,
    build: (m) => {
      const n = toCount(m[1]);
      return n === null ? { kind: 'unparsed' } : { kind: 'untapLands', amount: n };
    }
  },
  {
    re: /^untap (\w+) lands?(?: you control)?$/i,
    build: (m) => {
      const n = toCount(m[1]);
      return n === null ? { kind: 'unparsed' } : { kind: 'untapLands', amount: n };
    }
  },

  // 0.4.2 Y6 — the Windfall template, shared by Whispering Madness and Molten
  // Psyche. Everyone pitches their hand and redraws to the LARGEST hand that
  // was pitched, so the count is not knowable from the text — it is read off
  // the board at resolution.
  {
    re: /^each player discards their hand,? then draws cards equal to the greatest number of cards (?:a|any) player discarded this way$/i,
    build: () => ({ kind: 'windfall' })
  },
  { re: /^it gains haste until end of turn$/i, build: () => ({ kind: 'grantHasteIt' }) },

  // 0.6.0 E4 — Deadly Tempest's rider sentence. The amount is computed by
  // the DESTROY_ALL applier itself (the count exists nowhere else), so this
  // atom only marks the preceding wipe.
  {
    re: /^each player loses life equal to the number of creatures (?:they controlled )?(?:that were )?destroyed this way\.?$/i,
    build: () => ({ kind: 'wipeLifeLoss' })
  },

  // 0.3.4 V4 — mass and targeted "until end of turn" effects.
  //
  // These are what modal spells are MADE of. Measuring the seven modal cards
  // in the top 200 showed the choice UI was never the blocker: almost none of
  // their modes compiled, so a mode picker would have unlocked nothing. Boros
  // Charm, Akroma's Will and Return of the Wildspeaker are all mass grants and
  // pumps, and those pay off well beyond modal.
  //
  // GRANT_TEMP already existed for these; what was missing was any way to
  // reach it from oracle text, and an exact cleanup (see mutations.js).
  {
    // EDHREC cluster 105 — "Creatures without flying can't block this turn"
    // (Sundering Eruption; Falter's family): every seat's creatures, the
    // ones with the named keyword excepted, for the turn — the same
    // `cantBlock` grant "target creature can't block this turn" makes.
    re: /^creatures without (flying|reach) can'?t block this turn\.?$/i,
    build: (m) => ({ kind: 'massGrant', keywords: ['cantBlock'], protection: [], filter: null, scope: 'creature', audience: 'all', without: m[1].toLowerCase() })
  },
  {
    // EDHREC cluster 57 — "You and permanents you control gain hexproof"
    // (Dawn's Truce): the player half is a hexproof stamp until end of turn
    // (engine/playerProtection.js); any other keyword means nothing to a
    // player and is granted to the permanents alone.
    re: /^(?!target\b)(you and )?(?:(.+?)\s+)?(creatures?|permanents?) you control (?:gain|gains|have|has) (.+?) until end of turn\.?$/i,
    build: (m) => {
      const alsoYou = !!m[1];
      m = [m[0], m[2], m[3], m[4]];
      // 0.6.0 E1 — "TARGET creature you control gains …" matched here with
      // filter='target', which matches nothing on any battlefield: a claimed
      // clause that granted nobody anything. A targeted grant is a different
      // shape (targetGrant); refuse rather than mass-apply.
      if (/\btarget\b/i.test(m[1] || '')) return { kind: 'unparsed' };
      const parsed = parseKeywordList(m[3]);
      if (!parsed) return { kind: 'unparsed' };
      return {
        kind: 'massGrant', keywords: parsed.keywords, protection: parsed.protection,
        filter: (m[1] || '').trim().toLowerCase() || null,
        scope: /permanent/i.test(m[2]) ? 'permanent' : 'creature',
        ...(alsoYou ? { alsoYou: true } : {})
      };
    }
  },
  {
    // EDHREC — the OPPONENTS' form (Massacre Wurm's entry: "creatures your
    // opponents control get -2/-2 until end of turn"): every other live
    // seat's field, the same temporary grant.
    re: /^creatures your opponents control get ([+-]\d+)\s*\/\s*([+-]\d+) until end of turn\.?$/i,
    build: (m) => ({ kind: 'massPump', audience: 'opponents', filter: null, power: parseInt(m[1], 10), toughness: parseInt(m[2], 10) })
  },
  {
    // EDHREC — a SUBTYPE LIST in place of the creature noun (Valley
    // Floodcaller: "Birds, Frogs, Otters, and Rats you control get +1/+1 until
    // end of turn"). Each plural names a creature type; a permanent carrying
    // any one of them is pumped. Capitalised words only — the lowercase card
    // types keep the "creatures you control" template below.
    re: /^((?:[A-Z][\w-]+, )+(?:and|or) [A-Z][\w-]+) you control get ([+-]\d+)\s*\/\s*([+-]\d+) until end of turn\.?$/,
    build: (m) => ({ kind: 'massPump', filter: null, subtypes: m[1].split(/\s*,\s*(?:and|or)?\s*|\s+(?:and|or)\s+/).filter(Boolean),
      power: parseInt(m[2], 10), toughness: parseInt(m[3], 10) })
  },
  // EDHREC cluster 142 (review) — ONE creature type for the noun, with or
  // without a keyword grant: "Wizards you control get +1/+0 and gain
  // lifelink until end of turn" (Circle of Power). Capitalised, and never a
  // card type, which keeps its own templates.
  {
    re: /^(?!(?:Creatures|Artifacts|Enchantments|Lands|Planeswalkers|Permanents|Tokens|Other)\b)([A-Z][\w-]+) you control get ([+-]\d+)\s*\/\s*([+-]\d+)(?: and gain (.+?))? until end of turn\.?$/,
    build: (m) => {
      const parsed = m[4] ? parseKeywordList(m[4]) : null;
      if (m[4] && !parsed) return { kind: 'unparsed' };
      return { kind: 'massPump', filter: null, subtypes: [m[1]], power: Number(m[2]), toughness: Number(m[3]),
        ...(parsed ? { keywords: parsed.keywords, protection: parsed.protection } : {}) };
    }
  },
  // EDHREC cluster 137 — the mass pumps sized by a count: "Creatures you
  // control get +X/+X until end of turn, where X is …" (Night of the Sweets'
  // Revenge, Tyvar), "All creatures get -1/-1 until end of turn for each
  // Swamp you control" (Mutilate: the printed pair per unit, a zero half
  // fixed), "Each non-Vampire creature gets -X/-X …, where X is …" (Olivia's
  // Wrath). The count is read as the effect applies — before the pump.
  {
    re: /^creatures you control get \+X\/\+X until end of turn, where X is (.+?)\.?$/i,
    build: m => { const xFrom = parseXDescriptor(m[1]); return xFrom ? { kind: 'massPump', filter: null, power: 'X', toughness: 'X', xFrom } : { kind: 'unparsed' }; }
  },
  {
    re: /^all creatures get ([+-]\d+)\/([+-]\d+) until end of turn for each (.+?)\.?$/i,
    build: m => {
      const xFrom = parseXDescriptor(m[3]), p = Number(m[1]), t = Number(m[2]);
      return xFrom ? { kind: 'massPump', audience: 'all', filter: null, power: p ? 'X' : 0, toughness: t ? 'X' : 0,
        ...(p ? { powerSign: p } : {}), ...(t ? { toughnessSign: t } : {}), xFrom } : { kind: 'unparsed' };
    }
  },
  {
    re: /^each (non-?[\w-]+ )?creature gets ([+-])X\/([+-])X until end of turn, where X is (.+?)\.?$/i,
    build: m => {
      const xFrom = parseXDescriptor(m[4]);
      return xFrom ? { kind: 'massPump', audience: 'all', filter: m[1] ? m[1].trim().toLowerCase() : null, power: 'X', toughness: 'X',
        powerSign: m[2] === '-' ? -1 : 1, toughnessSign: m[3] === '-' ? -1 : 1, xFrom } : { kind: 'unparsed' };
    }
  },
  // EDHREC cluster 137 — the target pump-and-grant with an X: "another target
  // creature you control gains haste and gets +X/+X until end of turn, where
  // X is that creature's power" (Xenagos: the TARGET's power, template-local).
  {
    re: /^((?:another )?target creature(?: you control)?) gains (.+?) and gets \+X\/\+X until end of turn, where X is (.+?)\.?$/i,
    build: m => targetPumpGrantX(m[1], m[2], '+X', '+X', m[3], null)
  },
  {
    re: /^(?!target\b)(?:(.+?)\s+)?creatures? you control gets? ([+-]\d+)\s*\/\s*([+-]\d+) until end of turn\.?$/i,
    build: (m) => {
      if (/\btarget\b/i.test(m[1] || '')) return { kind: 'unparsed' };  // E1, as above
      return {
        kind: 'massPump',
        filter: (m[1] || '').trim().toLowerCase() || null,
        power: parseInt(m[2], 10), toughness: parseInt(m[3], 10)
      };
    }
  },
  // EDHREC — The Meathook Massacre's entry: "each creature gets -X/-X until
  // end of turn", every creature on every battlefield, X the source's own
  // (its entry X on a permanent's trigger, a spell's chosen X otherwise).
  {
    re: /^creatures you control gain (.+?) and get \+X\/\+X until end of turn, where X is (.+?)\.?$/i,
    build: m => {
      const parsed=parseKeywordList(m[1]), xFrom=parseXDescriptor(m[2]);
      return parsed && xFrom ? {kind:'massPump',power:'X',toughness:'X',xFrom,
        keywords:parsed.keywords,protection:parsed.protection} : {kind:'unparsed'};
    }
  },
  {
    re: /^each creature you control with power (\d+) or greater gets ([+-]\d+)\/([+-]\d+) and gains (.+?) until end of turn\.?$/i,
    build: m => {
      const parsed=parseKeywordList(m[4]);
      return parsed ? {kind:'massPump',minPower:Number(m[1]),power:Number(m[2]),toughness:Number(m[3]),
        keywords:parsed.keywords,protection:parsed.protection} : {kind:'unparsed'};
    }
  },
  // EDHREC cluster 130 — "All creatures get -1/-1 until end of turn."
  // (Golgari Charm), every creature on every seat's field.
  {
    re: /^all creatures get ([+-]\d+)\s*\/\s*([+-]\d+) until end of turn\.?$/i,
    build: (m) => ({ kind: 'massPump', audience: 'all', filter: null, power: parseInt(m[1], 10), toughness: parseInt(m[2], 10) })
  },
  {
    re: /^each creature gets ([+-])X\/([+-])X until end of turn\.?$/i,
    build: (m) => ({ kind: 'massPump', audience: 'all', filter: null, power: 'X', toughness: 'X',
      powerSign: m[1] === '-' ? -1 : 1, toughnessSign: m[2] === '-' ? -1 : 1, xFrom: { kind: 'ownX' } })
  },
  // EDHREC cluster 107 — Finale of Devastation's threshold rider: "If X is
  // 10 or more, creatures you control get +X/+X and gain haste until end of
  // turn". The spell's own X, gated on the printed minimum; below it the
  // emitter logs and grants nothing.
  {
    re: /^if x is (\d+) or more, creatures you control get \+x\/\+x and gain (.+?) until end of turn\.?$/i,
    build: (m) => {
      const parsed = parseKeywordList(m[2]);
      return parsed ? { kind: 'massPump', filter: null, power: 'X', toughness: 'X', xFrom: { kind: 'ownX' },
        xMin: Number(m[1]), keywords: parsed.keywords, protection: parsed.protection } : { kind: 'unparsed' };
    }
  },
  {
    re: /^(?!target\b)(?:(.+?)\s+)?creatures you control get ([+-]\d+)\/([+-]\d+) and gain (.+?) until end of turn\.?$/i,
    build: (m) => {
      const parsed = parseKeywordList(m[4]);
      return parsed ? { kind: 'massPump', filter: (m[1] || '').trim().toLowerCase() || null,
        power: Number(m[2]), toughness: Number(m[3]), keywords: parsed.keywords, protection: parsed.protection }
        : { kind: 'unparsed' };
    }
  },
  {
    // "(?: you control)?" — 0.6.0 E3: the E1 fix stopped the MASS templates
    // from claiming "Target creature you control gains …"; this is the
    // template that actually owns that shape.
    re: /^(another )?target (attacking |legendary )?(creature|permanent)( you control)?( with a \+1\/\+1 counter on it)? gains? (.+?) until end of turn\.?$/i,
    build: (m) => {
      const parsed = parseKeywordList(m[6], { allowChosen: true });
      // 0.7.0 P4 — carry the FILTER. Without `target` the atom is invisible to
      // TARGETING_KINDS, so nothing ever aimed it and the emitter's
      // `if (targetId)` was never true. "you control" rides along so
      // `ownSideOnly` can narrow the picker to the caster's own board.
      if (!parsed) return { kind: 'unparsed' };
      const target = `${m[1] || ''}${m[2] || ''}${m[3]}${m[4] || ''}${m[5] || ''}`.trim();
      // EDHREC — the chosen colour is the resolution rung's question
      // (protectionColor.js); the atom is rung-only and aimed like targetGrant.
      if (parsed.protection.includes('chosen')) {
        return { kind: 'chosenColorProtection', target, keywords: parsed.keywords };
      }
      return { kind: 'targetGrant', target, keywords: parsed.keywords, protection: parsed.protection };
    }
  },
  // 0.6.0 E3 — pump AND grant in one sentence: "Target creature you control
  // gets +3/+3 and gains trample, hexproof, and indestructible until end of
  // turn." (Overprotect). GRANT_TEMP carries both halves in one mutation.
  {
    re: /^target creature( you control)? gets ([+-](?:\d+|X))\s*\/\s*([+-](?:\d+|X)) and gains (.+?) until end of turn\.?$/i,
    build: (m) => {
      const parsed = parseKeywordList(m[4]);
      if (!parsed) return { kind: 'unparsed' };
      return {
        kind: 'targetPumpGrant',
        // 0.7.19 — CARRY THE FILTER, the verbatim 0.7.0 P4 fix its `targetGrant`
        // sibling got twenty lines above. Without `target` the atom is invisible
        // to TARGETING_KINDS, so nothing ever aimed it and the emitter's
        // `if (targetId)` was never true: Slayers' Stronghold charged {R}{W} and
        // a tap for nothing, Overprotect was cast with no target, and Barbarian
        // Class's level-2 dice trigger — the whole reason the dice cluster
        // exists — had no spec for the E7 rung to read. "you control" rides
        // along so `ownSideOnly` narrows the picker to the caster's own board.
        target: `creature${m[1] || ''}`.trim(),
        power: /X/i.test(m[2]) ? 'X' : Number(m[2]), toughness: /X/i.test(m[3]) ? 'X' : Number(m[3]),
        ...(/X/i.test(m[2]+m[3]) ? {xFrom:{kind:'costX'},powerSign:m[2][0]==='-'?-1:1,toughnessSign:m[3][0]==='-'?-1:1} : {}),
        keywords: parsed.keywords, protection: parsed.protection
      };
    }
  },
  // 0.6.0 E6 — "Target creature can't be blocked this turn." (Rogue's
  // Passage). `unblockable` is a granted flag the block-legality checks
  // read (combat.js isUnblockableAttacker); GRANT_TEMP's cleanup wears it
  // off with every other until-end-of-turn grant.
  {
    re: /^target creature( with power \d+ or less)? can't be blocked this turn\.?$/i,
    build: m => ({ kind: 'targetGrant', target: 'creature'+(m[1]||''), keywords: ['unblockable'], protection: [] })
  },
  {
    re: /^up to one target creature can't be blocked this turn\.?$/i,
    build: () => ({kind:'targetGrant',target:'creature',targetMin:0,keywords:['unblockable'],protection:[]})
  },
  {
    re: /^target creature can't block this turn\.?$/i,
    build: () => ({ kind: 'targetGrant', target: 'creature', keywords: ['cantBlock'], protection: [] })
  },
  // EDHREC — Inspiring Call: "Those creatures gain indestructible until end
  // of turn" after "Draw a card for each creature you control with a +1/+1
  // counter on it" — the set the sized draw just counted. Folded at the
  // parseEffectAtoms tail onto that draw's counter type; unpartnered it
  // refuses.
  {
    re: /^those creatures gain (.+?) until end of turn\.?$/i,
    build: (m) => {
      const parsed = parseKeywordList(m[1]);
      return parsed ? { kind: 'grantCountedCreatures', keywords: parsed.keywords, protection: parsed.protection } : { kind: 'unparsed' };
    }
  },
  // 0.6.0 E3 — "It gains hexproof until end of turn." after a targeted
  // sentence (Snakeskin Veil). The haste-only form above keeps its Act of
  // Treason fold; this general one grants the SPELL'S target.
  //
  // 0.7.0 P4 — "That creature gains …" is the same sentence with the pronoun
  // spelled out, and was unparsed purely because the template only knew "it".
  // Both refer to the target the preceding sentence named; nothing about the
  // effect differs.
  {
    re: /^(?:it|that (?:creature|permanent|artifact|land)) gains (.+?) until end of turn\.?$/i,
    build: (m) => {
      const parsed = parseKeywordList(m[1]);
      return parsed
        ? { kind: 'grantKeywordsIt', keywords: parsed.keywords, protection: parsed.protection }
        : { kind: 'unparsed' };
    }
  },
  // 0.7.4 T7 — the SELF form: "This creature gains indestructible until end
  // of turn" (Arco-Flagellant's Endurant). Same closed keyword set; the
  // grant lands on the resolving SOURCE, no target session involved — the
  // S7 self-reference/target distinction, applied to grants.
  {
    // 0.8.1 — and the NAME form, "Koma gains indestructible until end of
    // turn": a capitalised subject that is not a target word is the card
    // itself, checked against the source at emission (namesCard).
    re: /^(?:[Tt]his (?:creature|permanent)|([A-Z][\w' ,-]*?)) gains (.+?) until end of turn\.?$/,
    build: (m) => {
      if (m[1] && /\b(target|creature|creatures|permanent|permanents|each|enchanted|equipped|player|opponent|it|they)\b/i.test(m[1])) return { kind: 'unparsed' };
      const parsed = parseKeywordList(m[2]);
      return parsed
        ? { kind: 'grantKeywordsSelf', keywords: parsed.keywords, protection: parsed.protection, ...(m[1] ? { on: m[1].trim() } : {}) }
        : { kind: 'unparsed' };
    }
  },
  // Cyberdrive Awakener: select the noncreature artifacts at resolution.
  // The existing animation mutation owns base stats, type retention and cleanup.
  {
    re: /^each noncreature artifact you control becomes an? (\d+)\/(\d+) artifact creature until end of turn\.?$/i,
    build: m => ({ kind: 'animateArtifacts', power: Number(m[1]), toughness: Number(m[2]) })
  },
  // 0.7.12 Z8 — MANLANDS. "Until end of turn, this land becomes a 4/4 white
  // and blue Elemental creature with flying and vigilance."
  //
  // The verb has existed since 0.7.10 Y1 (ANIMATE_PERMANENT) and the teardown
  // since 0.7.9 W8, but only the ENACTOR could reach it: no compiled template
  // emitted one. So a manland's ability compiled `partial`, rendered its
  // Activate button, CHARGED the mana — and then emitted nothing, which every
  // rung reads as "fall through". In Practice Mode that is mana spent and a
  // land unchanged, silently.
  //
  // Both printed templatings, and the SELF forms only. Modern oracle text says
  // "this land"; the named form ("Celestial Colonnade becomes …") is not served
  // because a template sees the sentence and never the card, and the app always
  // resolves current Scryfall text.
  //
  // Fixed-size self-animation preserves the named colors and card types.
  // Unsupported X/X values and quoted ability grants still refuse as a whole.
  {
    re: /^(?:until end of turn,\s*)?(?:this (?:land|artifact|creature|permanent)|it) becomes an? (\d+)\/(\d+)\s+([^.]*?)creature(?:\s+with\s+(.+?))?(?:\s+until end of turn)?\.?$/i,
    build: (m) => {
      const COLOR_WORDS = new Set([...ALL_COLORS, 'colorless', 'and', 'or', '']);
      const blob = String(m[3] || '').trim();
      const rest = blob.split(/\s+/).filter(w => !COLOR_WORDS.has(w.toLowerCase()) && w.toLowerCase() !== 'artifact');
      // A creature subtype is always capitalised. Anything lowercase left in
      // the blob is a CARD type ("artifact") or a word this cannot read, and
      // either way the sentence has not been understood.
      if (rest.some(w => !/^[A-Z][A-Za-z'-]*$/.test(w))) return { kind: 'unparsed' };
      let keywords = [];
      if (m[4]) {
        const parsed = parseKeywordList(m[4]);
        // Protection has no home on the animation verb's boolean flags (0.6.3
        // H4), so a protection rider refuses rather than being dropped.
        if (!parsed || (parsed.protection || []).length > 0) return { kind: 'unparsed' };
        keywords = parsed.keywords;
      }
      return {
        kind: 'animateSelf',
        power: Number(m[1]), toughness: Number(m[2]),
        subtypes: rest.slice(0, 3), keywords,
        ...(/\bartifact\b/i.test(blob) ? {cardTypes:['Artifact']} : {}),
        ...(/\b(?:white|blue|black|red|green|colorless)\b/i.test(blob) ? {colors:
          Object.entries({white:'W',blue:'U',black:'B',red:'R',green:'G'})
            .filter(([word])=>new RegExp(`\\b${word}\\b`,'i').test(blob)).map(([,pip])=>pip)} : {})
      };
    }
  },
  // 0.7.12 Z8 — "It can't be blocked this turn."
  //
  // Creeping Tar Pit's third sentence, and the reason the ONE manland in the
  // measured corpus would otherwise still refuse. combat.js has read a granted
  // `unblockable` flag since 0.6.0 E6 (Rogue's Passage grants it through
  // GRANT_TEMP), and `stripUntilEndOfTurn` removes whatever `tempGrants`
  // records — so the whole path already existed and nothing printed reached it.
  //
  // Deliberately NOT added to GRANTABLE_KEYWORDS: that set is the ENACTOR's
  // grant vocabulary, and widening it is a corpus-wide routing change that
  // wants its own sweep. This is one compiled atom with one emitter.
  //
  // Aimed the way the engine already disambiguates "it": at the spell's target
  // when there is one ("Target creature gets +2/+0. It can't be blocked this
  // turn.") and at the source when there is not, which is the manland case.
  {
    re: /^it can'?t be blocked this turn\.?$/i,
    build: () => ({ kind: 'grantUnblockable' })
  },
  // 0.7.12 Z8 — the sentence that always rides beside it. ANIMATE_PERMANENT
  // ADDS Creature to the type line without removing Land, so "It's still a
  // land." is honoured structurally and there is genuinely nothing to do — the
  // type preservation is handled by the animation mutation,
  // and recognising it is what lets the animation clause reach the rung at all
  // (a compiled ability refuses whole on any unparsed sibling).
  {
    re: /^it'?s still an? (land|artifact|creature|enchantment)\.?$/i,
    build: () => ({ kind: 'noop' })
  },
  // 0.6.0 E3 — "Draw cards equal to the greatest mana value among artifacts
  // you control." (One with the Machine) — a board read, like greatestPower.
  {
    re: /^draw cards equal to the greatest mana value among artifacts you control\.?$/i,
    build: () => ({ kind: 'draw', variable: 'greatestArtifactMv' })
  },
  // "Exile all graveyards" — a ZONE wipe, not a permanent wipe. Farewell's
  // fourth mode, and the reason the card refused entirely after V4 taught the
  // other three. Checked before the permanent form below, which would
  // otherwise try to read "graveyards" as a card type.
  {
    re: /^exile all graveyards\.?$/i,
    build: () => ({ kind: 'exileZone', zone: 'graveyard', side: 'both' })
  },
  // "Exile all artifacts" — the wipe template only ever read "destroy all",
  // which is three of Farewell's four modes.
  {
    re: /^exile all (.+?)\.?$/i,
    build: (m, sentence) => {
      const spec = parseWipeFilter(m[1].trim());
      return spec ? { ...spec, exile: true } : { kind: 'unparsed', raw: sentence };
    }
  },
  // "Draw cards equal to the greatest power among non-Human creatures you
  // control" — Return of the Wildspeaker. A board-derived count, so like the
  // conditionals it is resolved against live state in toMutations.
  {
    re: /^draw cards equal to the greatest power among (.+?) you control\.?$/i,
    build: (m) => {
      const raw = m[1].trim().toLowerCase().replace(/\bcreatures?\b/, '').trim();
      return { kind: 'draw', who: 'you', variable: 'greatestPower', filter: raw || null };
    }
  },
  // 0.7.19 — "draw cards equal to ITS power" (Prime Speaker Zegana's ETB):
  // the SOURCE's own live power, read off the battlefield copy at emission so
  // the counters entry itself just seeded are counted.
  {
    re: /^draw cards equal to its power\.?$/i,
    build: () => ({ kind: 'draw', who: 'you', variable: 'selfPower' })
  },
  // 0.7.19 — "Shuffle <this card's own name> into its owner's library"
  // (Blue Sun's Zenith's second sentence). The name half rides the atom and
  // toMutations' pre-scan refuses the WHOLE list unless it names the
  // resolving card — a shuffle claimed for some OTHER card is a clause this
  // emitter cannot keep. MOVE_CARD finds the resolving spell by id and a
  // self-moved spell skips the graveyard fallback, so the card really does
  // end up shuffled away instead of in a graveyard.
  {
    re: /^shuffle (this card|[\w' ,-]+?) into its owner['’]s library\.?$/i,
    build: (m) => ({ kind: 'shuffleSelfIntoLibrary', nameRef: m[1].trim() })
  },
  // EDHREC — "Amass Orcs 1" (Orcish Bowmasters; CR 701.47): put N +1/+1
  // counters on an Army you control, creating a 0/0 black Zombie Army token
  // first if you control none; the Army becomes the amassed type too. One
  // applier (AMASS) decides on the live board which of the two it is.
  {
    re: /^(?:then )?amass ([A-Z][a-z]+) (\d+)\.?$/i,
    build: (m) => ({ kind: 'amass', subtype: m[1], amount: Number(m[2]) })
  },

  // Pump
  // 0.7.19 — the SELF pump: "This creature gets +X/+0 until end of turn,
  // where X is <definition>", and the fixed-digit form ("{2}: This creature
  // gets +1/+0 until end of turn", Steel Hellkite) which no template read at
  // all. The grant lands on the resolving SOURCE — the S7 self-reference /
  // target distinction, applied to pumps. An X half needs a where-tail the
  // closed vocabulary can read, or the sentence refuses whole; a where-tail
  // beside all-digit halves is a tail nobody read and refuses too. A
  // `targetMv` definition (Hoard-Smelter) resolves only when a SIBLING atom
  // supplied the target — with none, the X pre-scan in toMutations refuses
  // the whole ability, never half of it.
  {
    re: /^this creature gets \+(x|\d+)\/\+(x|\d+) until end of turn(?:, where x is (.+?))?\.?$/i,
    build: (m) => {
      const hasX = /^x$/i.test(m[1]) || /^x$/i.test(m[2]);
      if (!hasX) {
        if (m[3]) return { kind: 'unparsed' };
        return { kind: 'selfPump', power: parseInt(m[1], 10), toughness: parseInt(m[2], 10) };
      }
      const desc = m[3] ? parseXDescriptor(m[3]) : null;
      if (!desc) return { kind: 'unparsed' };
      return {
        kind: 'selfPump',
        power: /^x$/i.test(m[1]) ? 'X' : parseInt(m[1], 10),
        toughness: /^x$/i.test(m[2]) ? 'X' : parseInt(m[2], 10),
        xFrom: desc
      };
    }
  },
  // 0.7.19 — the sacrifice-sized shrink: "Target creature gets -X/-X until
  // end of turn" (Grim Hireling, whose cost is "Sacrifice X Treasures").
  // Deliberately this narrow — the sign, the doubled X and the bare target —
  // so the corpus routing does not shift. X is what the payment consumed,
  // recorded by payNonManaCosts at the only moment it exists; the
  // compileAbilities-side gate re-tags the atom unparsed on any ability whose
  // cost list carries no count-'X' atom, so a pumpX can never claim a clause
  // whose X nothing records.
  {
    re: /^target creature gets -x\/-x until end of turn\.?$/i,
    build: () => ({ kind: 'pumpX', target: 'creature', sign: -1, xFrom: { kind: 'costPaid.sacrificed' } })
  },
  // EDHREC cluster 140 — Chatterfang's "+X/-X", X the Squirrels sacrificed.
  {
    re: /^target creature gets \+x\/-x until end of turn\.?$/i,
    build: () => ({ kind: 'pumpX', target: 'creature', powerSign: 1, toughnessSign: -1, xFrom: { kind: 'costPaid.sacrificed' } })
  },
  {
    re: /^target (.+?) gets ([+-]\d+)\s*\/\s*([+-]\d+)(?: until end of turn)?/i,
    build: (m) => ({
      kind: 'pump', target: m[1].trim(),
      power: parseInt(m[2], 10), toughness: parseInt(m[3], 10), duration: 'endOfTurn'
    })
  },

  // 0.7.19 — an activation-timing rider, not an effect: classifyClause's
  // activated branch hoists it onto ability.timing and drops the atom (the
  // kickedInstead folding precedent). Enforcement already exists on both
  // sides (Tabletop's sorcery-speed gate, priority.js's canRespond skip).
  // Per-turn activation limits are likewise hoisted and checked by
  // validateCosts before payment, including after a control change.
  {
    re: /^activate only as a sorcery\.?$/i,
    build: () => ({ kind: 'activationTiming', timing: 'sorcery' })
  },
  {
    re: /^activate (?:this ability )?only during your turn\.?$/i,
    build: () => ({kind:'activationTiming',timing:'ownTurn'})
  },
  {
    // EDHREC cluster 106 — "Activate only as an instant" (Lion's Eye
    // Diamond): the printed reminder that the ability follows instant
    // timing, which is every activated ability's default. A timing atom
    // that restricts nothing, so the line stops refusing the card.
    re: /^activate (?:this ability )?only as an instant\.?$/i,
    build: () => ({kind:'activationTiming',timing:'instant'})
  },
  {
    re: /^activate only during the end of combat step\.?$/i,
    build: () => ({ kind: 'activationTiming', step: 'endCombat' })
  },
  // EDHREC cluster 61 — "Activate only during combat" (Najeela): any combat
  // step of any turn; abilityCosts.js validateCosts enforces it.
  {
    re: /^activate only during combat\.?$/i,
    build: () => ({ kind: 'activationTiming', timing: 'combat' })
  },
  // 0.7.20 ZE — "This ability triggers only once each turn." (Morbid
  // Opportunist, Elvish Warmaster, Losheel). A fact about the ABILITY, not an
  // effect: the triggered branch hoists it onto `oncePerTurn` and drops the
  // atom, and engine/abilityTriggers.js enforces it with a per-turn stamp on
  // the permanent. Rung-only, so a copy that leaks past the fold refuses the
  // whole list rather than being silently dropped — the ifYouDo lesson.
  {
    re: /^this ability triggers only once each turn\.?$/i,
    build: () => ({ kind: 'oncePerTurn' })
  },
  // EDHREC cluster 145 — discover (engine/discover.js): a fixed number, or X
  // read off the event's subject (Monstrous Vortex, Pantlaza).
  {
    re: /^(?:you may )?discover (?:\w+|X, where X is that (?:spell['’]s mana value|creature['’]s toughness))\.?$/i,
    build: (m, sentence) => discoverAtomOf(sentence) || { kind: 'unparsed' }
  },
  // EDHREC — the change-the-target rung (engine/changeTarget.js): "with a
  // single target" is a targeting restriction the stack spec enforces; "or
  // ability" admits triggered and activated items. Rung-only.
  {
    re: /^change the target of target (spell or ability|spell) with a single target\.?$/i,
    build: (m) => ({ kind: 'changeTarget', mode: 'single', allowAbilities: /ability/i.test(m[1]), filterText: `${m[1]} with a single target` })
  },
  // "You may choose new targets …" reaches here WITHOUT its "you may" (the
  // may arm strips it and marks the atoms optional), so the inner form is
  // the one that matches; the outer form is kept for a direct parse.
  {
    re: /^(?:you may )?choose new targets for target (spell or ability|spell)\.?$/i,
    build: (m) => ({ kind: 'changeTarget', mode: 'new', optional: true, allowAbilities: /ability/i.test(m[1]), filterText: m[1] })
  },
  // EDHREC — Channel's cost rider on the five legendary lands (Boseiju,
  // Otawara, Eiganjo, Sokenzan, Takenuma): a fact about the ability's COST,
  // hoisted onto `activationReduction` by the activated builder and read by
  // manaCostOf with the board. Closed to the one printed count.
  {
    re: /^this ability costs \{(\d+)\} less to activate for each legendary creature you control\.?$/i,
    build: (m) => ({ kind: 'activationReduction', amount: Number(m[1]), per: 'legendaryCreature' })
  },
  // EDHREC — Talon Gates of Madara's "{4}: Put this card from your hand onto
  // the battlefield": the source itself moves, from the hand it is activated in.
  {
    re: /^put this card from your hand onto the battlefield\.?$/i,
    build: () => ({ kind: 'selfToBattlefield', from: 'hand' })
  },
  // EDHREC — Mistrise Village's one-shot shield for the controller's next spell.
  {
    re: /^the next spell you cast this turn can'?t be countered\.?$/i,
    build: () => ({ kind: 'nextSpellUncounterable' })
  },
  {
    re: /^the next spell you cast this turn has improvise\.?$/i,
    build: () => ({ kind: 'nextSpellImprovise' })
  },
  // EDHREC — Borne Upon a Wind / Emergence Zone: the turn's flash permission,
  // a per-seat flag castingTiming reads and the turn change clears. The
  // may-handler strips "You may" and recurses, so the inner form is matched,
  // and the may-handler leaves it mandatory (a permission, not a decision).
  {
    re: /^(?:you may )?cast spells this turn as though they had flash\.?$/i,
    build: () => ({ kind: 'flashThisTurn' })
  },
  // EDHREC cluster 132 — Teferi, Time Raveler's +1: "Until your next turn,
  // you may cast sorcery spells as though they had flash."
  {
    re: /^until your next turn, you may cast sorcery spells as though they had flash\.?$/i,
    build: () => ({ kind: 'flashUntilNextTurn', scope: 'sorcery' })
  },
  // EDHREC — Silence / Ranger-Captain of Eos: a cast lock on every other seat
  // for the rest of the turn, read by castForbiddenBySource at every cast site.
  {
    re: /^your opponents can'?t cast (spells|noncreature spells|creature spells) this turn\.?$/i,
    build: (m) => ({ kind: 'opponentsCantCastThisTurn', scope: m[1].toLowerCase().replace(/ spells$/, '') })
  }
];

/**
 * EDHREC — "Create N … tokens. They gain haste until end of turn." (Sokenzan,
 * Crucible of Defiance). The second sentence is about the tokens the first
 * one makes, so it folds onto the token atom as a granted-but-temporary
 * keyword the token factory stamps at creation (`grantedKeywords` sets the
 * flag, `temporaryKeywords` lists it for the end-of-turn teardown).
 */
const foldTokenHaste = (effects) => {
  const out = [];
  for (let i = 0; i < effects.length; i++) {
    const e = effects[i];
    const next = effects[i + 1];
    if (e.kind === 'token' && next?.kind === 'unparsed' && /^they gain haste until end of turn\.?$/i.test(String(next.raw || '').trim())) {
      out.push({ ...e, grantedKeywords: [...(e.grantedKeywords || []), 'haste'], temporaryKeywords: [...(e.temporaryKeywords || []), 'haste'] });
      i += 1;
      continue;
    }
    out.push(e);
  }
  return out;
};

/** EDHREC — a cost paid from the hand, or an effect that moves the source out of it, makes a HAND ability. */
const handActivationShape = (costs, effects) =>
  (costs || []).some(c => (c.kind === 'discard' && c.self) || (c.kind === 'exileSelf' && c.zone === 'hand')) ||
  (effects || []).some(e => e.kind === 'selfToBattlefield' && e.from === 'hand');

/**
 * "destroy all X" → a DESTROY_ALL filter, or null when the wording asks for
 * something the filter vocabulary cannot express.
 *
 * DESTROY_ALL understands { types, side, mvMax, mvMin, toughnessMax }. It has
 * no concept of "nonland", "non-Human", "with flying", "you don't control",
 * or any other exclusion, so those must NOT be smuggled through as a bogus
 * type — a filter that matches nothing still reports the spell as resolved.
 */
function parseWipeFilter(raw) {
  let text = String(raw).toLowerCase().trim();

  // Controller qualifier, stripped before the type is read.
  let side = 'both';
  // EDHREC cluster 139 — "you don't control" is every other seat: the
  // opponents' side the applier already names (Winds of Abandon and
  // Vandalblast overloaded, Plague Wind).
  const controlMatch = text.match(/\s+(you control|you don['’]t control|your opponents? controls?|each opponent controls?)$/);
  if (controlMatch) {
    side = /^you control/.test(controlMatch[1]) ? 'self' : 'opponent';
    text = text.slice(0, controlMatch.index).trim();
  }

  // EDHREC — a POWER threshold (Dusk's "creatures with power 3 or greater",
  // Elspeth, Sun's Champion's −3). Carried as the applier's `powerGt`, which
  // reads LIVE power (counters and anthems folded in — the Fell the Mighty
  // rule), so "3 or greater" is "greater than 2". Stripped before the type
  // is read; nothing else in the phrase is claimed.
  let powerGt;
  const powerFloor = text.match(/\s+with power (\d+) or greater$/);
  if (powerFloor) {
    powerGt = Number(powerFloor[1]) - 1;
    text = text.slice(0, powerFloor.index).trim();
  }
  // EDHREC cluster 65 — a MANA VALUE cap (Culling Ritual's "nonland permanent
  // with mana value 2 or less"), the applier's `mvMax`; stripped before the
  // type is read, like the power floor.
  let mvMax;
  const mvCap = text.match(/\s+with mana value (\d+) or less$/);
  if (mvCap) {
    mvMax = Number(mvCap[1]);
    text = text.slice(0, mvCap.index).trim();
  }
  // EDHREC cluster 130 — "tapped creatures" / "untapped creatures" (Split Up).
  let tapped;
  const tapState = text.match(/^(tapped|untapped)\s+/);
  if (tapState) { tapped = tapState[1] === 'tapped'; text = text.slice(tapState[0].length).trim(); }
  const withPower = (atom) => (atom ? { ...atom, ...(powerGt !== undefined ? { powerGt } : {}), ...(mvMax !== undefined ? { mvMax } : {}),
    ...(tapped !== undefined ? { tapped } : {}) } : atom);

  const TYPES = ['creature', 'artifact', 'enchantment', 'planeswalker', 'land', 'permanent', 'battle'];
  const nonToken=text.match(/^nontoken (creatures|artifacts|enchantments|planeswalkers|lands|permanents|battles)$/);
  if(nonToken)return withPower({kind:'wipe',filter:nonToken[1].replace(/s$/,''),side,nontoken:true});

  // 0.7.13 — a COMPOUND type filter: "Destroy all artifacts and enchantments"
  // (Cleansing Nova mode 2).
  //
  // THE APPLIER IS THE AUTHORITY, and it could already do this: DESTROY_ALL's
  // `filter.types` has been read DISJUNCTIVELY (`types.some(...)`,
  // mutations.js) since it was written, and the emitter below was collapsing it
  // to a one-element array. So this promises the applier nothing new — which is
  // the only ground on which widening this filter is allowed at all, after
  // 0.3.2's Ruinous Ultimatum shipped as a confident no-op.
  //
  // Three placement facts, each measured rather than reasoned:
  //  * AFTER the controller strip above, so ONE trailing qualifier covers both
  //    halves ("all artifacts and enchantments you control"). A PER-HALF
  //    qualifier leaves a half that is not a bare type, and the sentence
  //    refuses whole — which is what keeps In Garruk's Wake refused.
  //  * BEFORE the `non-` loop below, because `notTypes` is a SINGLE GLOBAL
  //    exclusion in the applier: merged across a compound it would silently
  //    apply to the other half too. A compound carrying an exclusion refuses.
  //  * " and " only, never " or ". Nothing prints "destroy all X or Y", and
  //    widening to `or` would let the overload converter turn a "destroy target
  //    A or B" clause into a two-type wipe.
  const parts = text.split(/\s+and\s+(?:all\s+)?/);
  if (parts.length > 1) {
    const types = [];
    for (const part of parts) {
      const one = part.trim().replace(/s$/, '');
      if (!TYPES.includes(one)) return null;
      types.push(one);
    }
    return withPower({ kind: 'wipe', filter: types, side, ...(side === 'opponent' ? { scope: 'each' } : {}) });
  }

  // 0.6.0 E4 — type EXCLUSIONS. "nonartifact creatures" (Their Name Is
  // Death) and "nonland permanents" (Ruinous Ultimatum — the governing
  // principle's poster card) were refused since 0.3.2 because DESTROY_ALL
  // had no notTypes; now it does, so the prefix parses. An exclusion word
  // that is not a plain type still refuses ("non-Human" stays out — the
  // filter cannot express subtypes).
  const notTypes = [];
  // Deck D — a creature SUBTYPE exclusion ("non-Zombie creatures", Liliana,
  // Death's Majesty's −7). The applier reads it with the board's statics
  // (`creatureTypeNames`: a changeling is every type), so it is allowed only
  // on a CREATURE head noun — a non-Zombie permanent is not a question the
  // type-name reader can answer.
  const notSubtypes = [];
  let ex;
  while ((ex = text.match(/^non-?([a-z]+)\s+/))) {
    if (TYPES.includes(ex[1])) notTypes.push(ex[1]); else notSubtypes.push(ex[1]);
    text = text.slice(ex[0].length).trim();
  }

  // EDHREC cluster 130 — a creature SUBTYPE head ("Dragon creatures", Crux of
  // Fate), read by the applier with the board's statics like the exclusion.
  let subtypes;
  const subtypeHead = text.match(/^([a-z][a-z-]*)\s+(creatures?)$/);
  if (subtypeHead && !TYPES.includes(subtypeHead[1]) && CREATURE_TYPES.some(t => t.toLowerCase() === subtypeHead[1])) {
    subtypes = [subtypeHead[1]]; text = subtypeHead[2];
  }
  const singular = text.replace(/s$/, '');
  if (!TYPES.includes(singular)) return null; // adjectives, subtypes
  if (notSubtypes.length > 0 && singular !== 'creature') return null;
  if (subtypes && notSubtypes.length > 0) return null;

  // 'self'/'opponent' are relative to the spell's controller, which toMutations
  // resolves — the filter itself only speaks 'player'/'ai'/'both'. Step 3D —
  // 'opponent' is EVERY live opponent ("your opponents control", "each
  // opponent controls"): the emitter resolves it to the seat list.
  return withPower({ kind: 'wipe', filter: singular, side, ...(side === 'opponent' ? { scope: 'each' } : {}), ...(notTypes.length > 0 ? { notTypes } : {}),
    ...(notSubtypes.length > 0 ? { notSubtypes } : {}), ...(subtypes ? { subtypes } : {}) });
}

/**
 * One sentence -> one or more atoms.
 *
 * 0.3.3 U2 — REMAINDER AWARENESS. Templates are anchored at the start but most
 * are not anchored at the end, so a template used to match a prefix and the
 * rest of the sentence vanished without trace:
 *
 *   "Draw two cards, then discard two cards"   -> draw 2.   Discard dropped.
 *   "you gain 2 life and draw two cards"       -> gain 2.   Draw dropped.
 *   "Draw two cards and create two Treasure tokens" -> draw 2. Tokens dropped.
 *
 * Twenty-odd cards across the four measured decks were affected; Cloudblazer
 * and Archon of Cruelty were doing half their ETB in real games. This is the
 * silent-drop failure the ladder exists to prevent, so the rule is now:
 *
 *   **a template that consumes only part of a sentence must let the remainder
 *   parse too, or the WHOLE sentence is unparsed.**
 *
 * Half a sentence is worse than none — the enactor can read the whole thing,
 * and it cannot know which half we already did.
 */
const SUBJECT_PREFIX = {
  each: 'each player ',
  opponent: 'each opponent ',
  you: 'you '
};

// Oracle text conjugates for its subject ("Its controller CREATES a token").
// Removing the subject leaves a third-person verb that no template matches,
// since every template is written in the imperative. This is the mirror image
// of SUBJECT_PREFIX above, which adds a subject back onto a bare tail.
const THIRD_PERSON = {
  creates: 'create', draws: 'draw', gains: 'gain', loses: 'lose',
  discards: 'discard', sacrifices: 'sacrifice', puts: 'put', exiles: 'exile',
  destroys: 'destroy', shuffles: 'shuffle', mills: 'mill', taps: 'tap',
  untaps: 'untap', returns: 'return', searches: 'search'
};

const deconjugate = (text) =>
  String(text || '').replace(/^(\w+)/, (verb) => THIRD_PERSON[verb.toLowerCase()] || verb);

// ---------------------------------------------------------------------------
// Search / tutors (0.3.4 V1)
// ---------------------------------------------------------------------------
//
// 31 of the 200 most-played Commander cards say "search your library", and 22
// were already covered — fetchlands by landEntry.js, Cultivate and friends by
// named registry entries. Checking that first is what kept this from being a
// pile of templates for cards that already work. The remaining 9 are the
// target, and they differ from each other in exactly one way: WHERE the card
// goes. Demonic Tutor and Vampiric Tutor have near-identical text and put the
// card in opposite places.
//
// So the destination is parsed, not assumed, and a search whose destination
// cannot be placed refuses outright.

const LAND_SUBTYPES = ['plains', 'island', 'swamp', 'mountain', 'forest'];
const CARD_TYPES = ['artifact', 'creature', 'enchantment', 'instant', 'sorcery',
  'planeswalker', 'land', 'battle'];
// 0.6.0 E3 — tutors with a NON-land subtype filter ("Search your library for
// a Construct card" — Scrapyard Recombiner). A CLOSED list on purpose, like
// AFFINITY_COUNTERS: an unrecognised word must refuse the search rather than
// become a filter that matches nothing — or worse, an adjective
// ("nonlegendary", a colour) silently read as a creature type.
// 0.6.2 G2 — legend names that appear INSIDE a printed filter list, as
// opposed to creature types. Grows by measurement, one card at a time; see the
// note in parseSearchFilter for why this cannot be a heuristic.
const TUTOR_NAMES = ['tyvar'];

const TUTOR_SUBTYPES = [
  'construct', 'golem', 'thopter', 'myr', 'equipment', 'vehicle', 'aura',
  'elf', 'goblin', 'zombie', 'vampire', 'merfolk', 'human', 'wizard',
  'cleric', 'warrior', 'soldier', 'knight', 'rogue', 'pirate', 'dragon',
  'demon', 'angel', 'spirit', 'elemental', 'giant', 'sliver', 'dinosaur',
  'cat', 'dog', 'bird', 'rat', 'squirrel', 'insect', 'spider', 'snake',
  'serpent', 'kraken', 'saga', 'gate',
  // EDHREC cluster 107 — The World Tree's "any number of God cards".
  'god'
];

/**
 * The filter phrase between "for" and "card" -> an explicit descriptor the
 * search UI and the AI heuristic both read. Returns null for wording this
 * cannot represent faithfully.
 *
 *   "a card"                              -> { any: true }
 *   "a basic land"                        -> { types: ['land'], basicOnly: true }
 *   "an artifact or enchantment"          -> { types: ['artifact','enchantment'] }
 *   "a Plains, Island, Swamp, or Mountain"-> { subtypes: [...] }
 */
export const parseSearchFilter = (phrase) => {
  // The article strip needs a word BOUNDARY, not trailing whitespace: Demonic
  // Tutor's filter phrase is the single word "a" ("search your library for a
  // card"), and requiring a space after the article refused the two most
  // played tutors in the format.
  let t = String(phrase || '').toLowerCase().trim()
    .replace(/\bcards?\b/g, '')
    // EDHREC cluster 107 — "any number of" is a count, read by parseSearchSpec.
    .replace(/^(?:up to \w+|any number of|a|an|one|two|three)\b\s*/, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!t) return { any: true };
  if(t==='noncreature, nonland')return {excludedTypes:['creature','land']};
  const colored = t.match(/^(white|blue|black|red|green|colorless) (.+)$/);
  if (colored) { const rest = parseSearchFilter(colored[2]); return rest ? {...rest, color:colored[1]} : null; }
  // EDHREC cluster 119 — the supertype (The Seriema's "a legendary creature
  // card"): a conjunctive qualifier, like `basic`, on whatever it qualifies.
  // EDHREC cluster 151 — and its negation (Unmarked Grave's "a nonlegendary
  // card"), read first: "nonlegendary" contains the word "legendary".
  if (/\bnon-?legendary\b/.test(t)) {
    const rest = parseSearchFilter(t.replace(/\bnon-?legendary\b/g, '').replace(/\s+/g, ' ').trim());
    return rest ? { ...rest, nonlegendary: true } : null;
  }
  if (/\blegendary\b/.test(t)) {
    const rest = parseSearchFilter(t.replace(/\blegendary\b/g, '').replace(/\s+/g, ' ').trim());
    return rest ? { ...rest, legendary: true } : null;
  }

  // EDHREC — "a land card with a basic land type" (Boseiju): any land whose
  // type line carries one of the five basic types, basic or not.
  const basicLandType = /\bwith a basic land type\b/.test(t);
  t = t.replace(/\bwith a basic land type\b/, '').replace(/\s+/g, ' ').trim();
  const basicOnly = /\bbasic\b/.test(t);
  t = t.replace(/\bbasic\b/g, '').trim();
  if (basicLandType && t === 'land') return { types: ['land'], basicLandType: true };
  if (!t) return { types: ['land'], basicOnly: true };

  // EDHREC cluster 134 — the dig filters: "a Dragon creature card" (Ureni),
  // "a non-Human creature card" (Kinnan), "a historic card" (Monumental
  // Henge, Weatherlight: artifacts, legendaries and Sagas), "a permanent card"
  // and "a nonland permanent card". Closed vocabulary, as everywhere here.
  {
    const typedCreature = t.match(/^(\w+) creature$/);
    if (typedCreature && TUTOR_SUBTYPES.includes(typedCreature[1])) return { types: ['creature'], subtypes: [typedCreature[1]], basicOnly };
    const notTyped = t.match(/^non-?(\w+) creature$/);
    if (notTyped && TUTOR_SUBTYPES.includes(notTyped[1])) return { types: ['creature'], excludedTypes: [notTyped[1]] };
    if (t === 'historic') return { anyOf: [{ types: ['artifact'] }, { legendary: true }, { subtypes: ['saga'] }] };
    if (t === 'permanent') return { types: ['artifact', 'creature', 'enchantment', 'planeswalker', 'land', 'battle'] };
    if (t === 'nonland permanent') return { types: ['artifact', 'creature', 'enchantment', 'planeswalker', 'battle'], excludedTypes: ['land'] };
  }

  // Split on the printed "or" / comma list.
  const parts = t.split(/,|\bor\b/).map(s => s.trim()).filter(Boolean);
  if (parts.length === 0) return { any: true };

  const subtypes = parts.filter(p => LAND_SUBTYPES.includes(p));
  if (subtypes.length === parts.length) {
    return { subtypes, types: ['land'], basicOnly };
  }
  const types = parts.filter(p => CARD_TYPES.includes(p));
  if (types.length === parts.length) return { types, basicOnly };

  // 0.6.0 E3 — a non-land subtype filter ("a Construct card"). The subtypes
  // field already drives matchesSearchFilter's type-line check; only the
  // closed vocabulary was missing.
  const tutorSubtypes = parts.filter(p => TUTOR_SUBTYPES.includes(p));
  if (tutorSubtypes.length === parts.length) {
    return { subtypes: tutorSubtypes, basicOnly };
  }

  // 0.6.2 G2 — a legend NAME in the list ("an Elf, Warrior, or Tyvar card").
  // Kaldheim prints these, and Harald leads the house Elves deck, so refusing
  // the whole filter over one word costs a real card.
  //
  // A CLOSED LIST, like every other vocabulary here, and the E3 test is why:
  // it pins that "a Lhurgoyf card" must still refuse. Capitalisation cannot
  // tell an unrecognised creature TYPE from a legend NAME — Lhurgoyf and Tyvar
  // are both single capitalised words, and reading Lhurgoyf as a name would
  // match cards with it in their title rather than cards of that type. Guessing
  // in this direction is the over-claim, so anything not on the list refuses.
  const rest = parts.filter(p => !tutorSubtypes.includes(p) && !types.includes(p));
  if (rest.length > 0 && rest.every(p => TUTOR_NAMES.includes(p))) {
    return {
      ...(tutorSubtypes.length > 0 ? { subtypes: tutorSubtypes } : {}),
      ...(types.length > 0 ? { types } : {}),
      names: rest,
      basicOnly
    };
  }

  return null; // an adjective or restriction this cannot express
};

/**
 * A whole "search your library …" sentence -> a search atom, or null.
 *
 * The destination is found by scanning the entire sentence rather than by
 * position, because oracle text puts it on either side of the shuffle:
 *   "…put that card into your hand, then shuffle"
 *   "…then shuffle and put that card on top"
 */
// EDHREC cluster 119 — two either-of filters, printed as whole phrases the
// filter-phrase reader cannot split: a card matching ANY member is legal.
const EITHER_OF_FILTERS = [
  // Waterlogged Teachings.
  [/\bfor an instant card or a card with flash\b/, () => ({ anyOf: [{ types: ['instant'] }, { keyword: 'flash' }] })],
  // Moonsilver Key.
  [/\bfor an artifact card with a mana ability or a basic land card\b/, () => ({ anyOf: [{ types: ['artifact'], manaAbility: true }, { types: ['land'], basicOnly: true }] })]
];

function parseSearchSpec(filterPhrase, sentence) {
  const s = String(sentence || '').toLowerCase();
  // EDHREC cluster 131 — "a card that shares a color with a legendary creature
  // you control" (Ringsight) is a restriction the filter cannot hold; read as
  // "a card" it would be a tutor for anything.
  if (/\bcards? that shares? a colou?r with\b/.test(s)) return null;
  const eitherOf = EITHER_OF_FILTERS.find(([re]) => re.test(s));
  const filter = eitherOf ? eitherOf[1]() : parseSearchFilter(filterPhrase);
  if (!filter) return null;
  if (!eitherOf) {
  // Restrictions after “card” belong to the search filter too. In
  // particular, Chord's chosen X cannot disappear at the template boundary.
  // EDHREC cluster 107 — the restriction ends at " and " as well as at
  // punctuation: Finale of Devastation prints "with mana value X or less AND
  // put it onto the battlefield", and the cap read through to the verb.
  const valueRestriction = s.match(/\bcards? with (?:mana value|converted mana cost) ([^,;.]+?)(?=\s+and\b|[,;.]|$)/);
  if (valueRestriction) {
    const maximum = valueRestriction[1].trim().match(/^(x|\d+) or less$/);
    const exact = valueRestriction[1].trim().match(/^(?:equal to )?(\d+)$/);
    // EDHREC cluster 140 — "equal to 1 plus the sacrificed creature's mana
    // value" (Birthing Pod, Neoform, Oswald's artifact): an exact X the
    // search rung reads off the paid record.
    const paidExact = valueRestriction[1].trim().match(/^equal to (\d+|one|two|three) plus the sacrificed (?:creature|artifact)['’]s mana value$/);
    if (paidExact) { filter.mvExact = 'X'; filter.mvFromSacrifice = toCount(paidExact[1]); }
    // EDHREC cluster 128 — "with mana value 7 or greater" (Conduit of Ruin).
    const minimum = valueRestriction[1].trim().match(/^(\d+) or greater$/);
    if (!maximum&&!exact&&!minimum&&!paidExact) return null;
    if(paidExact)filter.mvExact='X';
    else if(exact)filter.mvExact=Number(exact[1]);
    else if(minimum)filter.mvMin=Number(minimum[1]);
    else filter.mvMax = maximum[1] === 'x' ? 'X' : Number(maximum[1]);
    const paid = s.match(/where x is (\d+) plus the sacrificed creature['’]s mana value/);
    if (paid) filter.mvFromSacrifice = Number(paid[1]);
    else if (/where x is/.test(s)) return null;
  }
  const printedCost=s.match(/\bcards? with mana cost ([^,;.]+)/);
  if(printedCost){
    if(!/^\{\d+\}(?: or \{\d+\})*$/.test(printedCost[1].trim()))return null;
    filter.manaCosts=printedCost[1].trim().split(/ or /i).map(cost=>cost.toUpperCase());
  }
  // EDHREC — "a land card with a basic land type" (Boseiju): the restriction
  // sits past the filter phrase, in the sentence, like the mana-value cap.
  if (/\bland cards? with a basic land type\b/.test(s)) filter.basicLandType = true;
  // EDHREC cluster 119 — "a creature card with power 2 or less" (Imperial
  // Recruiter), "with toughness 2 or less" (Recruiter of the Guard): a cap on
  // the card's printed stat, read like the mana-value cap.
  const statRestriction = s.match(/\bcards? with (power|toughness) (\d+) or (less|greater)\b/);
  if (statRestriction) filter[`${statRestriction[1]}${statRestriction[3] === 'less' ? 'Max' : 'Min'}`] = Number(statRestriction[2]);
  // Any OTHER "card with …" is a restriction this filter cannot hold ("a card
  // with flash", "an artifact card with a mana ability", "with total mana
  // value 6 or less"): dropped, it searched for more than the card allows.
  // EDHREC cluster 119 — "any number of creature cards with total mana value
  // 6 or less" (Protean Hulk): a cap on the WHOLE pick, read by
  // searchSelectionLegal, which both seats' picks consult.
  const total = s.match(/\bcards? with total mana value (\d+) or less\b/);
  if (total) filter.totalMvMax = Number(total[1]);
  if (/\bcards? with (?!mana value |converted mana cost |mana cost |a basic land type\b|(?:power|toughness) \d+ or (?:less|greater)\b|total mana value \d+ or less\b)/.test(s)) return null;
  // EDHREC cluster 134 — an either-of filter ("a historic card") returns
  // before any cap in matchesSearchFilter: a cap beside it would be dropped.
  if (Array.isArray(filter.anyOf) && ['mvExact','mvMin','mvMax','manaCosts','basicLandType','powerMax','powerMin','toughnessMax','toughnessMin','totalMvMax'].some(k => filter[k] !== undefined)) return null;
  }

  // 0.6.0 E4 — "up to N" cards to ONE destination is expressible (Buried
  // Alive: the modal's slot already takes a count, and taking fewer is the
  // player's call). What still refuses: an exact plural ("two cards" must
  // find exactly two — the UI cannot force it) and any search whose finds
  // SPLIT across destinations (Cultivate: one to battlefield, one to hand),
  // which the destination scan below catches by seeing two of them.
  const phrase = filterPhrase.toLowerCase();
  const upTo = phrase.match(/\bup to (two|three|four|\d+)\b/);
  // EDHREC cluster 107 — "any number of God cards" (The World Tree): the
  // amount is every legal card; the request sizes its slot by the library.
  const anyNumber = /\bany number of\b/.test(phrase);
  const amount = anyNumber ? 'any' : upTo ? (toCount(upTo[1]) ?? 1) : 1;
  if (!upTo && !anyNumber && /\btwo\b|\bthree\b/.test(phrase)) return null;
  // EDHREC cluster 107 — "Search your library and/or graveyard" (Finale of
  // Devastation): the graveyard is a second pool for the same pick.
  const zones = /\blibrary and\/or graveyard\b/.test(s) ? ['library', 'graveyard'] : null;

  // Both persons, because 0.4.3 Z1 reads searches the OPPONENT performs:
  // Path to Exile says "into their hand" where Demonic Tutor says "into your
  // hand". Same destination, and a card whose destination cannot be placed
  // still refuses outright.
  const DEST_RES = [
    ['battlefield', /onto the battlefield/],
    ['hand', /into (?:your|their) hand/],
    ['top', /on top(?: of (?:your|their) library)?/],
    ['graveyard', /into (?:your|their) graveyard/]
  ];
  const hits = DEST_RES.filter(([, re]) => re.test(s));
  if (hits.length !== 1) return null;   // none, or a Cultivate-style split
  const destination = hits[0][0];

  return {
    kind: 'search',
    filter: { ...filter, ...(/that share a land type/.test(s) ? { sharedLandType: true } : {}) },
    destination,
    tapped: destination === 'battlefield' && /\btapped\b/.test(s),
    // EDHREC cluster 140 — "onto the battlefield with an additional +1/+1
    // counter on it" (Neoform): it enters with the counter.
    ...(destination === 'battlefield' && /\bwith an additional \+1\/\+1 counter on it\b/.test(s) ? { entryCounters: { '+1/+1': 1 } } : {}),
    ...(/\breveal (?:it|them|that card|those cards)\b/.test(s) ? { reveal: true } : {}),
    ...(zones ? { zones } : {}),
    amount
  };
}

/**
 * The single modal clause on a card, if it is fully readable and is the only
 * thing the card does. Like search, a modal alongside other effects cannot be
 * ordered correctly across the request/mutation split, so it refuses.
 */
export const soleModalClause = (card) => {
  const all = compileAbilities(card).filter(a =>
    a.kind !== 'property' && a.kind !== 'altCast' && a.kind !== 'additionalCost');
  if (all.length !== 1) return null;
  const modal = all[0];
  if (modal.kind !== 'modal' || modal.confidence === 'unparsed') return null;
  return modal;
};

/**
 * 0.6.2 G4 — the modal clause carried by an ABILITY (a trigger or an activated
 * ability), rather than by a spell. Returns the ability itself when its modes
 * are all readable, so it can be handed to the same `modalChoiceRange` /
 * `modalMutations` / `modalTargetSpecs` the spell rung uses — one modal
 * implementation, two entry points.
 *
 * All-or-nothing per mode, the same rule modal spells are held to: a player
 * could have picked the unreadable one.
 */
export const modalAbilityClause = (ability) => {
  if (ability?.announcedModes || ability?.modeOncePerTurn) return null;
  if (ability?.attackOrOpponentSpellTargeted) return null; // announcement and exile choice have their own continuation
  if (!ability || !Array.isArray(ability.modes) || ability.modes.length === 0) return null;
  if (ability.kind !== 'triggered' && ability.kind !== 'activated') return null;
  if (ability.confidence === 'unparsed') return null;
  return ability;
};

/**
 * How many modes may be chosen — a RANGE, not a count.
 *
 * "Choose one or more" is a minimum of one, not "choose all of them", and
 * "you may choose both instead" is permission rather than obligation. Treating
 * either as an exact count locks the player out: Farewell sat at a disabled
 * "Resolve (2 / 4)" until this was a range.
 */
export const modalChoiceRange = (modal, state, controller) => {
  if (!modal) return { min: 0, max: 0 };
  const total = modal.modes.length;
  // EDHREC cluster 115 — a spree whose modes are decisions the rungs serve one
  // at a time (a stack copy, a change of target) is cast with ONE mode.
  if (modal.spree && modal.modes.some(m => (m.effects || []).some(e => MODAL_DECISION_KINDS.includes(e.kind)))) return { min: 1, max: 1 };
  if (modal.choose === 'any') return { min: 1, max: total };
  // EDHREC cluster 130 — entwine: the printed count, or every mode for the cost.
  if (modal.entwine && Number.isInteger(modal.choose)) return { min: Math.min(modal.choose, total), max: total };
  if (modal.bothIfCommander) {
    const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
    if ((state?.[fieldKey] || []).some(c => c.isCommander && !c.phasedOut)) {
      return { min: 1, max: Math.min(2, total) };
    }
  }
  // EDHREC cluster 130 — "If you control a Wizard as you cast this spell, you
  // may choose two instead" (Flame of Anor).
  if (modal.modeBonus && state && evaluateCount(modal.modeBonus.count, state, asSeat(controller, 'ai'), { statics: computeStatics(state) }) > 0) {
    return { min: Math.min(modal.choose, total), max: Math.min(modal.modeBonus.max, total) };
  }
  const n = Math.min(modal.choose, total);
  return { min: n, max: n };
};

/** The MAXIMUM number of modes choosable. Kept for callers that want one number. */
export const modalChooseCount = (modal, state, controller) =>
  modalChoiceRange(modal, state, controller).max;

/**
 * Mutations for a set of chosen mode indices. `targetsByMode` (optional) maps
 * mode index -> targetId, so each targeted mode resolves against ITS OWN
 * target — one shared ctx.targetId aimed every destroy mode at the same
 * permanent, which is how Casualties of War "destroyed" one Sphere five times.
 */
/**
 * EDHREC cluster 135 — a modal spell's search mode: the whole mode is one
 * search the rung can run alone (no riders, no life, nothing after it), in the
 * caster's own library, to the hand, the top or the graveyard, no X cap.
 */
export const modeSearchSpec = (mode) => {
  const spec = soleSearchSpec([{ effects: mode?.effects || [] }]);
  if (!spec) return null;
  if (spec.riderEffects?.length || spec.lifeCost || spec.afterSearchEffects?.length) return null;
  if (spec.who && spec.who !== 'you') return null;
  if ((spec.zones || []).includes('graveyard')) return null;
  if (!['hand', 'top', 'graveyard'].includes(spec.destination)) return null;
  if (spec.filter?.mvMax === 'X' || spec.filter?.mvExact === 'X') return null;
  return spec;
};

/**
 * EDHREC cluster 135 — a spell mode served by an adapter rather than by
 * toMutations, which refuses the rung-only atoms these carry: a finite
 * self-impulse (Jeska's Will), "target player draws N and loses N" (Insatiable
 * Avarice), "target player creates a Treasure" and "target player draws two,
 * then discards two" (Prismari Command), a search (Thirsting Roots).
 * Spell modals only — the caller passes a modal with no trigger condition.
 */
export const modeAdapterShape = (mode) => {
  const effects = mode?.effects || [];
  const impulse = soleSelfImpulse({ effects });
  if (impulse && effects.length === 2 && Number.isFinite(impulse.amount) && !impulse.fromX && !impulse.fromDamage) return { kind: 'selfImpulse', shape: impulse };
  if (effects.length !== 1) return modeSearchSpec(mode) ? { kind: 'search', spec: modeSearchSpec(mode) } : null;
  const e = effects[0];
  if (e.kind === 'targetPlayerDrawLose' && Number.isInteger(e.draw) && Number.isInteger(e.lose)) return { kind: 'drawLose', e };
  if (e.kind === 'targetPlayerTokens' && e.token) return { kind: 'playerTokens', e };
  if (e.kind === 'drawAfter' && e.target === true && Number.isInteger(e.draw) && Number.isInteger(e.discard)) return { kind: 'loot', e };
  const search = modeSearchSpec(mode);
  return search ? { kind: 'search', spec: search } : null;
};
export const modeAdapterMutations = (shape, ctx) => {
  const { state, controller, sourceCard, targetId } = ctx;
  const seat = state && liveSeats(state).includes(targetId) ? targetId : null;
  switch (shape.kind) {
    case 'selfImpulse':
      return [selfImpulseMutation(shape.shape, state, controller, sourceCard?.name || 'Effect', shape.shape.amount)];
    case 'drawLose':
      return seat ? [{ type: 'DRAW_CARDS', controller: seat, amount: shape.e.draw }, { type: 'CHANGE_LIFE', target: seat, amount: -shape.e.lose }] : [];
    case 'playerTokens':
      return seat ? toMutations({ effects: [shape.e.token] }, { ...ctx, controller: seat }) : [];
    case 'loot':
      return seat ? [{ type: 'DRAW_CARDS', controller: seat, amount: shape.e.draw }, { type: 'DISCARD', controller: seat, amount: shape.e.discard }] : [];
    case 'search':
      // A human searches for themselves (resolution.js asks); only an engine
      // seat's cast searches by policy.
      return ctx.policySearch ? toMutations({ effects: [{ kind: 'searchPolicy', spec: shape.spec, sourceName: sourceCard?.name }] }, ctx) : [];
    default:
      return [];
  }
};
export const modalMutations = (modal, indices, ctx, targetsByMode = null) =>
  [...(indices || [])].sort((a, b) => a - b).flatMap(i => {
    const modeCtx = targetsByMode && Object.prototype.hasOwnProperty.call(targetsByMode, i)
      ? (Array.isArray(targetsByMode[i]) ? { ...ctx, targetIds: targetsByMode[i], targetId: targetsByMode[i][0] } : { ...ctx, targetId: targetsByMode[i] })
      : ctx;
    const adapter = !modal.trigger && modal.kind === 'modal' ? modeAdapterShape(modal.modes[i]) : null;
    return adapter ? modeAdapterMutations(adapter, modeCtx) : toMutations({ effects: modal.modes[i]?.effects || [] }, modeCtx);
  });

/**
 * Per-mode cast-time targeting specs for a sole modal clause, aligned by mode
 * index: `{ legal, hint }` where the mode's effect targets a permanent, null
 * where it does not (an untargeted mode needs no click). Returns null when the
 * card is not a sole modal — callers fall back to the single-target flow.
 * Variable target modes carry min/max; each selected target has its own
 * `{mode, targetId}` record on the stack item.
 */
export const modalTargetSpecs = (card) => {
  const modal = soleModalClause(card);
  // EDHREC cluster 135 — an "any target" mode names the spell as its source,
  // so every reader (the human picker, the validator, the practice seat)
  // checks protection against it, as the cast's own legality check does.
  return modal ? modeTargetSpecs(modal, { spell: true }).map(spec => spec?.zone === 'damageTargets' ? { ...spec, sourceCard: card } : spec) : null;
};

/** The same per-mode specs for a modal ABILITY (0.6.2 G4). */
export const modalAbilityTargetSpecs = (ability) => {
  const modal = modalAbilityClause(ability);
  return modal ? modeTargetSpecs(modal, { spell: false }) : null;
};

export const soleRevealPiles = abilities => abilities?.length===1 && abilities[0].effects?.length===1 && abilities[0].effects[0].kind==='revealPiles'
  ? abilities[0].effects[0] : null;

// EDHREC cluster 112 — the tempting offer as a spell's ONLY effect (Tempt with Discovery).
export const soleTemptingOffer = abilities => abilities?.length===1 && abilities[0]?.effects?.length===1 && abilities[0].effects[0].kind==='temptingOfferSearch'
  ? abilities[0].effects[0] : null;
export const soleMillReanimate = abilities => abilities?.length===1 && abilities[0]?.effects?.length===1 && abilities[0].effects[0].kind==='millThenReanimate'
  ? abilities[0].effects[0] : null;

// Optional targets belong to separate printed occurrences of “target”, not
// modes. Preserve their categories even when a card qualifies for several.
export const groupedGraveyardReturnShape = abilities => {
  const effects = (abilities || []).flatMap(a => a.effects || []);
  if (!effects.length || effects[0].kind !== 'groupedGraveyardReturn' ||
      effects.slice(1).some(e => e.kind !== 'exileSelfSpell') || effects.length > 2) return null;
  return {...effects[0], exileSelf:effects[1]?.kind === 'exileSelfSpell'};
};

export const opponentImpulseChoice = mode => mode?.effects?.length === 1 && mode.effects[0].kind === 'impulseOpponentChoice'
  ? mode.effects[0] : null;

const modeTargetSpecs = (modal, { spell = false } = {}) => modal.modes.map(mode => {
  const multiple = mode.effects?.find(e => e.kind === 'xRemovalTargets');
  if (multiple) return { zone:'battlefield', min:0, max:'X', types:multiple.types,
    hint:'up to X artifacts and/or enchantments',
    legal:(card, statics) => multiple.types.some(type => effectiveTypeLine(card, statics).toLowerCase().includes(type)) };
  const grant=mode.effects?.length===1&&mode.effects[0].kind==='fixedTargets'&&mode.effects[0].action==='grantKeywords'&&mode.effects[0];
  if(grant)return {...grant,zone:'battlefield',hint:'creatures',legal:(card,statics)=>/\bcreature\b/i.test(effectiveTypeLine(card,statics))};
  const redirect=changeTargetSpec(mode);if(redirect)return redirect;
  // EDHREC cluster 115 — a mode that copies a target stack object (Return the Favor).
  const copy=targetedCopySpec(mode);if(copy)return copy;
  if (opponentImpulseChoice(mode)) return {zone:'players',opponentOnly:true,hint:'opponent',legal:()=>false};
  // EDHREC cluster 135 — a spell mode's player and any-target aims. Spell
  // modals only: the resolution-time ability path reads battlefields alone.
  if (spell) {
    const adapter = modeAdapterShape(mode);
    if (adapter && ['drawLose', 'playerTokens', 'loot'].includes(adapter.kind))
      return { zone: 'players', hint: 'player', legal: () => false, beneficialTarget: true, ...(adapter.e.opponentOnly ? { opponentOnly: true, beneficialTarget: false, hint: 'opponent' } : {}) };
    const mana = mode.effects?.length === 1 && mode.effects[0].kind === 'mana' && mode.effects[0].targetPlayer;
    if (mana) return { zone: 'players', hint: mana === 'opponent' ? 'opponent' : 'player', legal: () => false, preferHandSize: true,
      ...(mana === 'opponent' ? { opponentOnly: true } : {}) };
    const damage = mode.effects?.length === 1 && mode.effects[0].kind === 'damage' && /^any target$/i.test(mode.effects[0].target || '') &&
      Number.isFinite(mode.effects[0].amount) && mode.effects[0];
    if (damage) return { zone: 'damageTargets', hint: 'any target', legal: () => false };
  }
  const player=playerBoardPumpSpec(mode)||playerCreatureCounterSpec(mode);if(player)return player;
  const counter = counterTargetSpec(mode); if (counter) return counter;
  const atom = (mode.effects || []).find(e => TARGETING_KINDS[e.kind] && e.target);
  return atom ? TARGETING_KINDS[atom.kind](atom) : null;
});

/**
 * 0.4.3 Z5 — the single `chooseOne` on an ability, if the ability is nothing
 * BUT that choice (plus its `optional` flag). Anything alongside it would have
 * to be ordered around the answer, which the request/mutation split cannot
 * express — the same rule search and reorder are held to.
 */
export const soleChoiceAtom = (ability) => {
  const effects = ability?.effects || [];
  const choices = effects.filter(e => e.kind === 'chooseOne');
  if (choices.length !== 1) return null;
  if (effects.some(e => e.kind !== 'chooseOne')) return null;
  return choices[0];
};

/** Mutations for one chosen option of a `chooseOne` atom. */
export const choiceOptionMutations = (choice, index, ctx) =>
  toMutations({ effects: choice?.options?.[index] || [] }, ctx);

/** Does a library card satisfy a parsed search filter? */
export const searchSelectionLegal = (cards, filter) => {
  if (filter?.distinctNames && new Set(cards.map(c => c.name)).size !== cards.length) return false;
  if (filter?.totalMvMax != null && cards.reduce((n, c) => n + (Number(c.cmc ?? c.manaValue) || 0), 0) > filter.totalMvMax) return false;
  if (filter?.sharedLandType && cards.length > 1) {
    const subtypes = c => String(c.typeLine || '').split(/[—–]/)[1]?.trim().toLowerCase().split(/\s+/) || [];
    if (!subtypes(cards[0]).some(type => cards.every(c => subtypes(c).includes(type)))) return false;
  }
  return true;
};

export const matchesSearchFilter = (card, filter, statics=null) => {
  // EDHREC cluster 119 — an either-of filter: legal when any member admits it.
  if (Array.isArray(filter?.anyOf)) return filter.anyOf.some(f => matchesSearchFilter(card, f, statics));
  if (filter?.keyword && !hasKeywordWithStatics(card, filter.keyword, statics)) return false;
  if (filter?.manaAbility && !compileAbilities(card).some(a => a.kind === 'mana')) return false;
  if(filter?.mvExact!=null&&spellManaValue({...card,xValue:0})!==filter.mvExact)return false;
  if(filter?.manaCosts&&!filter.manaCosts.includes(String(card?.manaCost||'').replace(/\s+/g,'').toUpperCase()))return false;
  if (filter?.color && (filter.color === 'colorless' ? cardColors(card).size !== 0 : !cardColors(card).has(filter.color))) return false;
  if (filter?.mvMax != null && (!Number.isFinite(filter.mvMax) ||
      Number(card?.cmc ?? card?.manaValue ?? 0) > filter.mvMax)) return false;
  if (filter?.mvMin != null && Number(card?.cmc ?? card?.manaValue ?? 0) < filter.mvMin) return false;
  if (filter?.legendary && !/\blegendary\b/i.test(effectiveTypeLine(card, statics))) return false;
  if (filter?.nonlegendary && /\blegendary\b/i.test(effectiveTypeLine(card, statics))) return false;
  // EDHREC cluster 119 — the printed-stat caps ("a creature card with power 2 or less").
  const printedStat = v => /\*/.test(String(v ?? '')) ? 0 : Number(v) || 0;
  if (filter?.powerMax != null && printedStat(card?.power) > filter.powerMax) return false;
  if (filter?.powerMin != null && printedStat(card?.power) < filter.powerMin) return false;
  if (filter?.toughnessMax != null && printedStat(card?.toughness) > filter.toughnessMax) return false;
  if (filter?.toughnessMin != null && printedStat(card?.toughness) < filter.toughnessMin) return false;
  if (!filter || filter.any) return true;
  const typeLine = effectiveTypeLine(card,statics).toLowerCase();
  const name = String(card?.name || '').toLowerCase();
  // EDHREC cluster 134 — a creature subtype is also read through the creature
  // type catalog, so a Changeling is a Human ("non-Human") and a Dragon.
  if(filter.excludedTypes?.some(type=>typeLine.includes(type)||cardHasCreatureSubtype(card,type,statics)))return false;
  if (filter.basicOnly && !typeLine.includes('basic')) return false;
  // EDHREC — a land with a basic land type (Boseiju's fetch for its victim).
  if (filter.basicLandType && !LAND_SUBTYPES.some(t => new RegExp(`\\b${t}\\b`).test(typeLine))) return false;
  if (filter.types && filter.types.length > 0) {
    if (!filter.types.some(t => typeLine.includes(t))) return false;
  }
  // 0.6.2 G2 — subtypes and NAMES are one disjunctive pool, because the
  // printed filter is one list: "an Elf, Warrior, or Tyvar card" is satisfied
  // by any of the three. `types` and `basicOnly` stay conjunctive qualifiers
  // ("a basic LAND card" is both). With no `names` — every filter written
  // before this — the pool is exactly the old subtype check.
  const pool = [
    ...(filter.subtypes || []).map(sub => () => typeLine.includes(sub) || name === sub || cardHasCreatureSubtype(card, sub, statics)),
    ...(filter.names || []).map(n => () => name.includes(n))
  ];
  if (pool.length > 0 && !pool.some(test => test())) return false;
  return true;
};

/**
 * The single compiled search on an ability, if it is the ONLY thing that
 * ability does. Anything alongside it would need the search's result before it
 * could be ordered correctly, and the request/mutation split cannot express
 * that — so a mixed clause stays on the enactor.
 */
// 0.4.2 Y3 — riders the SEARCH rung can service by itself.
//
// 0.3.4 V1's rule is unchanged and non-negotiable: a search atom is
// serviceable only by the search rung, and if that rung declines, nobody may
// (Vampiric Tutor once paid 2 life and never searched). What changes is what
// the rung ACCEPTS. A life payment needs no decision and no second UI — the
// search request already carries a `lifeCost` for fetch lands — so refusing
// the whole card over it left Vampiric, Imperial Seal and Grim Tutor
// executing nothing at all.
//
// Anything else still refuses the card outright. Widening this set is how a
// tutor comes to half-resolve, which is worse than delegating it.
//
// 0.4.3 Z1 adds the two REMOVAL riders, and they are a different kind of
// rider from `life`: a life payment is CHARGED by the request itself, while a
// removal must be APPLIED as a mutation before the request is issued (Path to
// Exile exiles the creature, and only then does its controller go looking for
// a land). They ride out in `riderEffects` for the caller to emit.
//
// The safety rule that comes with them is the 0.4.2 Y9 lesson stated as code:
// **a rider this set accepts must actually be executed.** `generic-removal`
// claimed five cards' riders and silently skipped them, which reported success
// while handing somebody a better deal than the one printed. So the caller
// emits `riderEffects` and refuses the whole card if they produce no
// mutations — see resolution.js.
// EDHREC cluster 105 — and a table-wide keyword grant (Sundering Eruption's
// "Creatures without flying can't block this turn"), which the caller emits
// with the removal; one that finds no creature to mark emits nothing and is
// not a refusal (resolution.js).
const SERVICEABLE_SEARCH_RIDERS = new Set(['life', 'exileTarget', 'destroy', 'massGrant']);

export const soleSearchSpec = (abilities) => {
  const all = (abilities || []).flatMap(a => a.effects || []);
  const searches = all.filter(e => e.kind === 'search');
  if (searches.length !== 1) return null;
  // EDHREC cluster 107 — and the two riders that must follow the search:
  // Finale of Devastation's threshold pump reaches the creature it fetched,
  // and Wishclaw Talisman's hand-over happens once the card is in hand.
  const afterSearchEffects = all.filter(e => ['shuffleSelfIntoLibrary','exileSelfSpell','scheduleUpkeepPayment','massPump','passControlToOpponent'].includes(e.kind));
  if (afterSearchEffects.some(e => all.indexOf(e) < all.indexOf(searches[0]))) return null;
  const others = all.filter(e => e.kind !== 'search' && e.kind !== 'shuffle' && !afterSearchEffects.includes(e));
  // EDHREC cluster 139 — a mass exile is a rider only of the per-seat search
  // it sizes (Winds of Abandon overloaded, Settle the Wreckage).
  if (others.some(e => !SERVICEABLE_SEARCH_RIDERS.has(e.kind) && !(e.kind === 'wipe' && e.exile && searches[0].who === 'casualtyControllers'))) return null;
  // Only life LOSS, which is a cost. A life gain rider would have to be
  // applied rather than charged, and the request has nowhere to put it — so
  // refuse instead of silently dropping the upside.
  if (others.some(e => e.kind === 'life' && !(typeof e.amount === 'number' && e.amount < 0))) return null;
  const lifeCost = others
    .filter(e => e.kind === 'life')
    .reduce((n, e) => n + Math.abs(e.amount), 0);
  const riderEffects = others.filter(e => e.kind !== 'life');
  return { ...searches[0], lifeCost, riderEffects, ...(afterSearchEffects.length ? {afterSearchEffects} : {}) };
};

// 0.4.3 Z3 — riders the REORDER rung services itself, applied AFTER the order
// is chosen. Ponder is the shape: look at three, put them back in any order,
// you may shuffle, draw a card. The shuffle and the draw are both ordinary
// mutations and both must happen after the decision, or Ponder draws the card
// the player just chose to bury.
//
// Deliberately tiny, for the same reason SERVICEABLE_SEARCH_RIDERS is: every
// kind added here is a kind the rung promises to execute, and a rider claimed
// but not executed is the 0.4.2 Y9 failure.
const SERVICEABLE_REORDER_RIDERS = new Set(['shuffle', 'draw']);

/**
 * The single compiled top-of-library reorder, if the rung can service the
 * whole card. Returns the atom plus `thenEffects` — what runs once the player
 * has answered, in printed order.
 */
export const soleReorderSpec = (abilities) => {
  const all = (abilities || []).flatMap(a => a.effects || []);
  const reorders = all.filter(e => e.kind === 'reorderTop');
  if (reorders.length !== 1) return null;
  const others = all.filter(e => e.kind !== 'reorderTop');
  if (others.some(e => !SERVICEABLE_REORDER_RIDERS.has(e.kind))) return null;
  return { ...reorders[0], thenEffects: others };
};

/**
 * 0.7.7 H1 — "twenty or more cards in your graveyard" -> a graveyard-SIZE
 * condition, the first this compiler can read for any zone but the
 * battlefield. Cemetery Tampering's upkeep payoff is gated on it, and without
 * a reader the whole sentence stayed `unparsed`, which took the readable mill
 * beside it down with it (architecture rule 9 refuses the ability whole).
 *
 * Narrow in the same way its battlefield sibling is: a plain count of CARDS.
 * "twenty or more creature cards in your graveyard" is a different question
 * and returns null rather than being answered as if the filter were not there.
 */
const parseGraveyardCondition = (text, whose) => {
  const m = String(text || '').toLowerCase().trim()
    .match(new RegExp(`^${COUNT_RE} or more cards?$`, 'i'));
  if (!m) return null;
  const n = toCount(m[1]);
  if (n === null || n === 'X') return null;
  // "AN opponent's graveyard" is a set condition — any live opponent's (step 3D).
  return /opponent/i.test(whose || '')
    ? { kind: 'graveyardCount', min: n, who: 'opponent', scope: 'each' }
    : { kind: 'graveyardCount', min: n, who: 'you' };
};

/**
 * "another Elf" / "an artifact" / "three or more artifacts" ->
 * { filter, min, another } — or null when the wording is beyond this.
 *
 * Deliberately narrow: ONE type or subtype word, an optional count, and an
 * optional "another". Compound conditions ("a Swamp or a Forest") are refused,
 * because a condition read half-right fires an effect that should not happen —
 * and unlike a mis-parsed effect there is nothing in the log to notice.
 */
const parseControlCondition = (text) => {
  const t = String(text || '').trim().toLowerCase().replace(/\.$/, '');
  const power = t.match(/^a creature with power (\d+) or greater$/);
  if (power) return { kind: 'creaturePower', min: Number(power[1]) };
  if (/^(?:a|your) commander$/.test(t)) return { kind: 'controlCommander' };

  // "three or more artifacts" FIRST — the "or" here is part of the count, not
  // a compound condition. Checking the compound guard before this rejected
  // every metalcraft/threshold card, Dispatch included.
  let m = t.match(new RegExp(`^${COUNT_RE} or more ([\\w-]+?)s?$`, 'i'));
  if (m) {
    const n = toCount(m[1]);
    return n === null || n === 'X' ? null : { filter: m[2], min: n, another: false };
  }
  // 0.8.4 S18 — two counts the shared vocabulary (statics.js
  // parseCountPhrase) expresses and the plain arm above cannot:
  //   "eight or more artifacts with the same name as one another"   (Mechanized Production)
  //   "four or more creatures named Biovisionary"                   (Biovisionary)
  // Each becomes a threshold over a count descriptor, evaluated by the one
  // evaluator every other count goes through. Ahead of the compound guard:
  // a card NAME may carry "and" or "or".
  const sameName = t.match(new RegExp(`^${COUNT_RE} or more ([\\w']+) with the same name as one another$`, 'i'));
  if (sameName) {
    const n = toCount(sameName[1]);
    const count = parseCountPhrase(`${sameName[2]} you control with the same name as one another`);
    return n === null || n === 'X' || !count ? null : { kind: 'countAtLeast', count, min: n, phrase: t };
  }
  const named = t.match(new RegExp(`^${COUNT_RE} or more ([\\w']+) named (.+)$`, 'i'));
  if (named) {
    const n = toCount(named[1]);
    const count = parseCountPhrase(`${named[2]} named ${named[3]} you control`);
    return n === null || n === 'X' || !count ? null : { kind: 'countAtLeast', count, min: n, phrase: t };
  }

  // A genuine compound ("a Swamp or a Forest", "an artifact and a creature")
  // is beyond this, and a half-read condition fires an effect that should not
  // happen — with nothing in the log to notice.
  if (/\bor\b|\band\b/.test(t)) return null;

  m = t.match(/^(another|an|a)\s+([\w-]+?)s?$/i);
  if (m) return { filter: m[2], min: 1, another: m[1].toLowerCase() === 'another' };
  return null;
};

/**
 * The condition on a free cast. "you control a commander" / "you control your
 * commander" is its own kind — a commander is not a type line, it is the
 * `isCommander` flag — so it does not go through parseControlCondition.
 * Anything else returns null and the spell is simply hard-cast.
 */
const parseCastCondition = (text) => {
  const t = String(text || '').toLowerCase().trim();
  if (/^you control (?:a|your) commander$/.test(t)) return { kind: 'controlCommander' };
  const control = t.match(/^you control (.+)$/);
  if (control) {
    const parsed = parseControlCondition(control[1]);
    if (parsed) return { kind: 'controlCount', ...parsed };
  }
  return null;
};

/**
 * The free-cast option on a card, if it has one this engine can evaluate.
 * Returns `{ condition }` or null.
 */
export const freeCastOption = (card) => {
  const clause = compileAbilities(card).find(a => a.kind === 'altCast' && a.freeCastCondition);
  return clause ? { condition: clause.freeCastCondition } : null;
};

/**
 * May this card be cast for free right now? Free is strictly better than
 * paying — there is no downside to decline — so callers take it automatically,
 * the same reasoning 0.3.3 U4 uses for "you may <upside>".
 */
/**
 * 0.4.2 Y7 — the overload cost printed on a card, or null.
 *
 * The rewrite it implies ("replace all instances of `target` with `each`") is
 * applied by `overloadEffects` rather than by editing the card's text, so the
 * normal cast and the overloaded cast compile from exactly the same source and
 * cannot drift apart.
 */
export const overloadCost = (card) =>
  compileAbilities(card).find(a => a.kind === 'altCast' && a.overloadCost)?.overloadCost || null;

/**
 * 0.7.19 — the evoke cost, or null. Same shape as `overloadCost` above.
 *
 * Unlike overload there is no `evokeEffects` counterpart to check: evoking does
 * not change what the spell DOES, only what it costs and how long the permanent
 * stays. The rider lives on the entry path (mutations.js), so the only question
 * a caller has is whether the card carries the keyword at all.
 */
export const evokeCostOf = (card) =>
  compileAbilities(card).find(a => a.kind === 'altCast' && a.evokeCost)?.evokeCost || null;

/** EDHREC cluster 58 — the dash cost, or null. Same shape as `evokeCostOf`. */
export const dashCostOf = (card) =>
  compileAbilities(card).find(a => a.kind === 'altCast' && a.dashCost)?.dashCost || null;

/** EDHREC cluster 119 — the warp cost, or null. Same shape as `dashCostOf`; offered from the hand only. */
export const warpCostOf = (card) =>
  compileAbilities(card).find(a => a.kind === 'altCast' && a.warpCost)?.warpCost || null;

/** EDHREC cluster 120 — the pitch alternative cost `{ condition, mana, costs }`, or null. */
export const pitchOf = (card) =>
  compileAbilities(card).find(a => a.kind === 'altCast' && a.pitch)?.pitch || null;

/** EDHREC cluster 120 — the cost atoms an evoke-by-pitching card adds when evoked (Solitude), or null. */
export const evokePitchOf = (card) =>
  compileAbilities(card).find(a => a.kind === 'altCast' && a.evokePitch)?.evokePitch || null;

/** Does a pitch cost's condition hold for `controller` right now? No condition always does. */
export const pitchConditionHolds = (state, condition, controller, card = null) => {
  if (!condition) return true;
  if (condition.kind === 'notYourTurn') return state?.activePlayer !== controller;
  if (condition.kind === 'opponentSpellsThisTurn')
    return opponentsOf(state || {}, asSeat(controller, 'ai')).some(seat => (state?.spellsCastThisTurn?.[seat]?.all || 0) >= condition.min);
  if (condition.kind === 'creaturesOnBattlefield') {
    const statics = computeStatics(state || {});
    return allOf(state || {}, 'Battlefield').filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics))).length >= condition.min;
  }
  if (condition.kind === 'controlCount') return evaluateCondition(state, condition, controller, card);
  return false;
};

/** In words, for the choice, the log and the model's prompt: "pay 1 life and exile a blue card from your hand". */
export const pitchDescription = (pitch) => [
  ...(pitch?.mana ? [`pay ${formatManaCost(pitch.mana) || '{0}'}`] : []),
  ...(pitch?.costs || []).map(atom => atom.kind === 'life' ? `pay ${atom.amount} life`
    : atom.kind === 'pitchExile' ? `exile ${atom.count === 1 ? `a ${atom.color} card` : `${atom.count} ${atom.color} cards`} from your hand`
    : atom.kind === 'sacrifice' ? `sacrifice a ${atom.nontoken ? 'nontoken ' : ''}${atom.color ? `${atom.color} ` : ''}creature` : atom.kind)
].join(' and ');

/**
 * Deck D — the impending offer `{ count, cost }`, or null. A PURE TEXT reader,
 * deliberately not `compileAbilities`: the statics scan asks this of every
 * permanent, and a compile from inside the scan re-enters the scan through
 * the attach-clause probe board (measured: a stack overflow on the first
 * human-seat Overlord). Same line the compiler files as the `altCast`.
 */
export const impendingOf = (card) => {
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = stripReminder(line.trim()).match(IMPENDING_RE);
    if (m) return { count: Number(m[1]), cost: parseManaCost(m[2].replace(/\s+/g, '')) };
  }
  return null;
};

export const bestowCostOf = card =>
  compileAbilities(card).find(a => a.kind === 'altCast' && a.bestowCost)?.bestowCost || null;

/**
 * The compiled spell effects of `card` as they resolve when OVERLOADED: every
 * single-target atom becomes its mass equivalent.
 *
 * Only the shapes with a real mass counterpart are converted. Anything else
 * returns null and the caller must refuse the overload — an overload that
 * quietly resolves as a single target is the confident wrong answer, and an
 * eight-mana Cyclonic Rift that bounces one creature is a disaster the player
 * cannot undo.
 */
export const overloadEffects = (card) => {
  const abilities = compiledSpellEffects(card);
  if (abilities.length === 0) return null;
  const converted = [];
  for (const ability of abilities) {
    const effects = [];
    for (const e of (ability.effects || [])) {
      if (e.kind === 'bounce') effects.push({ kind: 'massBounce', filter: e.target });
      // 0.7.12 Z3 — a clause that is genuinely nothing stays nothing when
      // overloaded. Without this arm, teaching the compiler Damn's
      // can't-be-regenerated rider would have made the card compile and STILL
      // refuse the overload, one line further down.
      else if (e.kind === 'noop' || e.kind === 'preventRegeneration') effects.push(e);
      // 0.7.12 Z3 — the mass form of `destroy` is the `wipe` atom the compiler
      // already owns, and `toMutations` already turns into DESTROY_ALL. Until
      // now `bounce` was the ONLY atom with a mass counterpart, so overload
      // reached exactly one card in Magic (Cyclonic Rift) out of twenty-eight.
      //
      // Routing through parseWipeFilter is what keeps this honest: a filter
      // DESTROY_ALL cannot express — Vandalblast's "artifact you don't
      // control", Break the Ice's "land that is snow" — comes back null and the
      // overload is refused, rather than becoming a wipe that hits the wrong
      // set. That is the 0.3.2 Ruinous Ultimatum lesson, and it is the reason
      // this converts through the filter parser instead of trusting `e.target`.
      else if (e.kind === 'destroy' && !e.optional) {
        const wipe = parseWipeFilter(e.target);
        if (!wipe) return null;
        effects.push(wipe);
      }
      // EDHREC cluster 67 — Mizzix's Mastery overloaded: every instant or
      // sorcery card in the caster's graveyard, read by the graveyard rung.
      else if (e.kind === 'graveyardSpell' && e.action === 'copyCast') effects.push({ ...e, each: true });
      // EDHREC cluster 139 — Winds of Abandon overloaded: "Exile each
      // creature you don't control. For each creature exiled this way, its
      // controller searches …": the exile's mass form, and the search sized
      // per seat by what that exile took.
      else if (e.kind === 'exileTarget' && !e.optional && !e.castWindow) {
        const wipe = parseWipeFilter(e.target);
        if (!wipe) return null;
        effects.push({ ...wipe, exile: true });
      }
      else if (e.kind === 'search' && e.perCasualty && e.who === 'targetController') effects.push({ ...e, who: 'casualtyControllers' });
      else return null;                       // no known mass form — refuse
    }
    converted.push({ ...ability, effects });
  }
  return converted;
};

/**
 * 0.6.0 E12a — may `controller` cast this card from where it currently
 * sits in EXILE? The permission stamped by an impulse exile is only worth
 * anything while the card is still in the exile pile it was stamped in:
 * the stamp rides the card object, and a card object outlives its zone
 * (it resolves, it dies, it gets recurred). The review drove the
 * consequence — a spent Doom Blade sitting stamped in a graveyard offered
 * CAST FREE forever. One answer, consulted by every read site, so the
 * zone check cannot be forgotten at one of them.
 */
export const castableFromExile = (card, state, controller) => {
  if(card?.castPermission?.sharedSource)return sharedExilePlayable(card,state,controller);
  if (!card || card.castPermission?.by !== controller) return false;
  if (card.castPermission.resolutionOnly && !resolutionCastAllowed(state, card, controller)) return false;
  // 0.6.2 G1 — a window that has closed is not a permission any more. The
  // end-of-turn sweep strips lapsed stamps, but this is the answer every read
  // site consults, and a stamp can reach a read site the sweep never saw: a
  // match saved mid-window and resumed, or a scenario built by hand. Same
  // reasoning as the zone check below — one answer, so it cannot be forgotten
  // at one of them.
  if (permissionLapsed(card.castPermission, state)) return false;
  // 0.7.19 — three NARROWING riders, for the permissions that are conditional
  // rather than merely timed (Theater of Horrors). Each is field-gated, so a
  // stamp without the field is bit-identical to before; each can only ever say
  // NO, which is the direction an unread qualifier must always move.
  //
  // They live here and nowhere else on purpose. This is the single answer the
  // ghost hand, both cast paths, the AI's cast and the validator all consult;
  // a copy at any one of those sites is a copy that will be forgotten at the
  // others (the 0.6.0 review's "spent Doom Blade offering CAST FREE forever").
  const p = card.castPermission;
  // "DURING YOUR TURN, … you may play" — a permission that is only live on its
  // controller's own turn.
  if (p.duringTurnOf && state?.activePlayer !== p.duringTurnOf) return false;
  // "IF AN OPPONENT LOST LIFE THIS TURN". Read off the M3 tracker, which the
  // one life applier and the combat writer both maintain. No tracker at all is
  // unknowable, and unknowable narrows to false — the `lifeLost` precedent.
  // Step 3D — ANY live opponent of the permission's holder (the sole one at
  // two seats); a departed seat's row is not read (§0.4 R14).
  if (p.requiresOpponentLostLife) {
    const lost = state?.lifeLostThisTurn || {};
    if (!opponentsOf(state || {}, asSeat(p.by, 'ai')).some(seat => (lost[seat] || 0) >= 1)) return false;
  }
  // "…exiled with THIS ENCHANTMENT" — the permission dies with its source. A
  // linked permission whose permanent has left the battlefield grants nothing,
  // and the cards stay exiled, exactly as printed.
  if (p.whileSourcePresent) {
    const fieldKey = zoneKey(asSeat(p.by, 'ai'), 'Battlefield');
    if (!(state?.[fieldKey] || []).some(c => c.instanceId === p.whileSourcePresent)) return false;
  }
  // EDHREC cluster 109 — "If you haven't cast a spell this turn, you may cast
  // that card" (Conduit of Worlds): the window is live only while its holder
  // has cast nothing this turn.
  if (p.onlyIfNoSpellsCastThisTurn && (state?.spellsCastThisTurn?.[asSeat(p.by, 'ai')]?.all || 0) > 0) return false;
  // EDHREC cluster 119 — warp's "on a later turn": not the turn it was exiled.
  if (Number.isFinite(p.notBeforeTurn) && turnOrdinal(state) < p.notBeforeTurn) return false;
  // 0.7.21 ZJ — the stamp names its zone. A graveyard window (Emry) is live
  // only while the card is in a GRAVEYARD; every older stamp names none and
  // keeps meaning exile, so nothing that existed before reads differently.
  const piles = seatsOf(state).map(seat => zoneKey(seat, p.zone === 'graveyard' ? 'Graveyard' : 'Exile'));
  return piles.some(k => (state?.[k] || []).some(c => c.instanceId === card.instanceId));
};

/**
 * 0.7.19 — the mana cost of casting `card` under the permission it is exiled
 * with: "mana of any type can be spent to cast that spell" (Gonti), "you may
 * spend mana as though it were mana of any color" (Brainstealer Dragon).
 *
 * Folds colored pips into generic. Only an any-type permission also waives
 * a colorless {C} requirement; an any-color permission must preserve it.
 *
 * GATED ON `castableFromExile`, at both call sites and again here. The whole
 * hazard is that a cost-folding helper reachable from a normal cast would let
 * any spell ignore its colour requirements; asking the one permission answer
 * means it can only ever fire for a card sitting in exile with the field set.
 * Returns the cost UNCHANGED for every card without it.
 */
export const playableExiledLands = (state,controller) => seatsOf(state).flatMap(side => state[zoneKey(side,'Exile')] || [])
  .filter(card => hasLandFace(card) && card.castPermission?.includeLands && castableFromExile(card,state,controller));

export const castCostUnderPermission = (card, state, controller, cost) => {
  if (!cost) return cost;
  if (!card?.castPermission?.anyColor && !card?.castPermission?.anyType) return cost;
  if (!castableFromExile(card, state, controller)) return cost;
  if(hasConvoke(card)||hasDelve(card)||hasImprovise(card,{improviseGranted:cost.improvise,battlefield:state[zoneKey(controller,'Battlefield')],staticsMap:computeStatics(state)}))return {...cost,manaSpendingPermission:{anyColor:!!card.castPermission.anyColor,anyType:!!card.castPermission.anyType}};
  const pips = cost.pips || {};
  const payableColors = MANA_COLORS.filter(c => c !== 'C' || card.castPermission.anyType);
  const colored = payableColors.reduce((n, c) => n + (pips[c] || 0), 0);
  const hybrid = (cost.hybrid || []).filter(group => group.some(color => payableColors.includes(color)));
  // Spending mana as though it were another color changes only the MANA
  // half of a Phyrexian symbol. Keep the alternative two-life payment, and
  // never also charge a generic mana for that same symbol.
  const phyrexian = (cost.phyrexian || []).map(pip => {
    const color = typeof pip === 'string' ? pip : pip.color;
    return payableColors.includes(color) ? { color, anyMana: true } : pip;
  });
  if (colored === 0 && hybrid.length === 0 && !phyrexian.some(pip => pip.anyMana)) return cost;
  return {
    ...cost,
    generic: (cost.generic || 0) + colored + hybrid.length,
    pips: { ...pips, ...Object.fromEntries(payableColors.map(c => [c, 0])) },
    hybrid: (cost.hybrid || []).filter(group => !hybrid.includes(group)),
    phyrexian
  };
};

/**
 * 0.7.2 — the Arena-style hand surface: every card `controller` may cast or
 * play RIGHT NOW from a zone other than their hand, tagged with the zone it
 * actually sits in so the hand fan can dress it in that zone's colour.
 * Exile is the only zone the engine grants today (the impulse castPermission
 * above) — and a permission for one side routinely sits in the OTHER side's
 * pile (E12a: exile is owner-keyed, Villainous Wealth casts out of the
 * opponent's), so both piles are scanned and castableFromExile re-checks
 * membership. A graveyard mechanic (flashback, escape, unearth…) joins as a
 * second entry here, not as a second surface.
 */
/**
 * 0.7.6 V6 — a spell whose targets are "any number of target …" (the Strive
 * family: Launch the Fleet, and the seven other variable-target cards in the
 * corpus).
 *
 * NOTHING in this engine can serve one: there is no variable-length target
 * session (only the mode-bound modal one), no channel for a granted quoted
 * ability, and no `attacking` field on CREATE_TOKEN — three absent layers,
 * measured. The enactor cannot cover for it either, because GRANT_TEMP is
 * scripted-only and outside the LLM's vocabulary.
 *
 * So the card is refused at CAST time, out loud. Reported live as "Launch the
 * Fleet also did not allow me to select one or more targets" — what the
 * player actually saw was the enactor correctly ruling "0 targets" on a
 * targeted spell nobody had asked them to aim, and their card going to the
 * graveyard. Rule 9 says a rung must not claim what it cannot execute; a
 * refusal the player can read beats a spell that eats itself.
 */
/**
 * 0.8.1 — a spell whose FIRST effect takes X targets ("Exile X target
 * creatures", Curse of the Swine): { filter, action } for the cast flow to
 * open an X-long target session once X is paid, or null.
 */
export const fixedSpellTargetSpec = (card, state, controller, item = null) => {
  if (!/\b(?:instant|sorcery)\b/i.test(card?.typeLine || '')) return null;
  const spells = compiledSpellEffects(card), effects = spells.flatMap(a => a.effects || []);
  if (effects.length !== 1 || effects[0].kind !== 'fixedTargets') return null;
  const e = effects[0], ownMain = item ? !!item.castDuringOwnMain :
    state?.activePlayer === controller && ['main1','main2'].includes(state?.currentPhase);
  return { ...e, max: e.ownMainBonus && !ownMain ? e.min : e.max };
};

export const variableTargetSpec = (card) => {
  const spells = compiledSpellEffects(card);
  if (spells.length !== 1) return null;
  const first = (spells[0].effects || [])[0];
  if (!first || first.kind !== 'exileTargets' || first.amount !== 'X') return null;
  return { filter: first.filter, action: 'exile' };
};

export const needsVariableTargets = (card) => {
  // 0.7.6 review — the SPELL's own text only. Reading the whole card refused
  // any PERMANENT whose ABILITY happens to say it: Perpetual Timepiece
  // ("{2}, Exile this artifact: Shuffle any number of target cards…") and
  // Ancient Brass Dragon, both in the user's own deck, became uncastable
  // with a message that misdescribed them. An activated or triggered ability
  // asks for its targets on its own rung, not at cast time.
  const tl = String(card?.typeLine || '').toLowerCase();
  if (!/\binstant\b|\bsorcery\b/.test(tl)) return false;
  // EDHREC cluster 109 — a graveyard X session serves its "any number".
  if (graveyardVariableSpec(card)) return false;
  return /\bany number of target\b/i.test(String(card?.rulesText || ''));
};

/**
 * 0.7.9 X6 — can this card be cast from a GRAVEYARD, and for what?
 *
 * Reported live: "Faithless Looting in graveyard with no indication it can be
 * cast from there", by a player holding zero cards. The parser was never the
 * gap — `compileAbilities` has yielded `{kind:'activated', keyword:'flashback',
 * confidence:'exact'}` with a parsed cost for a long time. The gap is that the
 * ghost hand is a view over one permission MECHANISM (`castPermission`, stamped
 * by impulse exile) rather than over the question "can this be cast from where
 * it is", so a graveyard card with printed flashback is invisible by
 * construction.
 *
 * EDHREC cluster 133 — the loop guard that once admitted only a compiled
 * spell is retired. Flashback exiles the card as it resolves (CR 702.34a),
 * and every disposal path now honours the stack item's `exileOnResolve`: the
 * resolved-spell filing on the table's request handlers, the applier, the
 * fallback, the enactor, a countered or fizzled spell and a copy's return to
 * hand. A flashback cost with a non-mana part (Deep Analysis's life, Dread
 * Return's sacrifice) is paid as additional costs.
 */
export const escapeCostOf = card => {
  const line = String(card?.rulesText || '').split('\n').map(stripReminder)
    .find(line => /^escape\s*[—-]/i.test(line));
  const match = line?.match(/^escape\s*[—-]\s*((?:\{[^}]+\})+),\s*exile (\w+) other cards from your graveyard\.?$/i);
  const count = match && toCount(match[2]);
  if (!match || !Number.isInteger(count) || count < 0) return null;
  const counters = String(card.rulesText || '').match(/this creature escapes with (\w+) \+1\/\+1 counters? on it/i);
  return { keyword: 'escape', cost: parseManaCost(match[1]), exileOnResolve: false,
    additionalCosts: [{ kind: 'exile', count, filter: 'card', zone: 'graveyard', other: true }],
    counters: counters ? toCount(counters[1]) || 0 : 0 };
};

/** EDHREC cluster 133 — who grants `card` flashback right now (the source's name), or null. */
export const grantedFlashbackSource = (card,state,controller) => {
  if(!state||!controller||!card)return null;
  const live=(state[zoneKey(asSeat(controller,'ai'),'Graveyard')]||[]).find(c=>c.instanceId===card.instanceId);
  if(!live||!/\b(?:instant|sorcery)\b/i.test(live.typeLine||'')||!live.manaCost||(splitFacesOf(live)||[]).length>1)return null;
  const g=live.flashbackGrant;
  if(g&&g.by===controller&&!permissionLapsed(g,state)&&live.graveyardObjectId===g.objectId)return g.sourceName||'a flashback grant';
  const lier=graveyardGrants(state,live,controller).find(x=>x.keyword==='flashback');
  return lier?'a flashback grant':null;
};

export const graveyardCastOptions = (card,state=null,controller=null) => {
  if (!card || /\bland\b/i.test(card.typeLine || '')) return [];
  const options = [], escape = escapeCostOf(card);
  if (escape) options.push({id:'printed-escape',...escape,alternative:true});
  if (/^retrace\b/im.test(card.rulesText || '')) {
    options.push({id:'printed-retrace',keyword:'retrace',cost:parseManaCost(card.manaCost),exileOnResolve:false,
      additionalCosts:[{kind:'discard',amount:1,filter:'land'}]});
  }
  if(canCastSelfFromGraveyard(state,card,controller))options.push({id:'printed-permission',keyword:'its printed permission',cost:parseManaCost(card.manaCost),exileOnResolve:false});
  // EDHREC cluster 113 — aftermath (Dusk // Dawn): the split card's second
  // half is cast from the graveyard for that half's own cost and exiled
  // afterwards (CR 702.127). The cast itself is of that FACE — the cast
  // sites swap it in (engine/splitFaces.js) — so the option names it.
  const aftermathIndex = aftermathFaceIndex(card);
  if (aftermathIndex >= 0) {
    const face = splitFacesOf(card)[aftermathIndex];
    options.push({ id: 'printed-aftermath', keyword: 'aftermath', cost: parseManaCost(face.manaCost || ''), exileOnResolve: true, alternative: true,
      face: aftermathIndex, faceName: face.name, faceText: String(face.rulesText || '').split('\n').filter(line => !/^aftermath\b/i.test(line)).join(' ') });
  }
  // EDHREC cluster 133 — printed flashback on any instant or sorcery: every
  // disposal path now honours `exileOnResolve` (the resolved-spell filing,
  // the applier, the fallback, the enactor, a countered or fizzled spell, a
  // copy's return to hand), so the loop guard that admitted only a compiled
  // spell is retired. A non-mana flashback cost rides as additional costs.
  const fb=compileAbilities(card).find(a=>a.kind==='activated'&&a.keyword==='flashback');
  if(fb&&fb.confidence!=='unparsed'&&/\b(?:instant|sorcery)\b/i.test(card.typeLine||'')){
    const mana=(fb.costs||[]).find(c=>c.kind==='mana'&&c.cost),rest=(fb.costs||[]).filter(c=>c.kind!=='mana');
    options.push({id:'printed-flashback',keyword:'flashback',cost:mana?.cost||parseManaCost(''),exileOnResolve:true,alternative:true,
      ...(rest.length?{additionalCosts:rest}:{})});
  }
  for(const grant of graveyardGrants(state,card,controller)){
    if(grant.keyword==='flashback')continue;
    options.push({id:`granted-${grant.keyword}`,keyword:grant.keyword,
      cost:parseManaCost(card.manaCost),exileOnResolve:false,...(grant.keyword==='escape'?{alternative:true}:{}),
      additionalCosts:grant.keyword==='escape'?[{kind:'exile',count:grant.exile,filter:'card',zone:'graveyard',other:true}]:[{kind:'discard',amount:1,filter:'land'}]});
  }
  // EDHREC cluster 133 — a granted flashback (Snapcaster Mage's or Past in
  // Flames' stamp until end of turn, Lier's standing grant): the card's own
  // mana cost, exiled as it resolves; one route whichever grants it. A split
  // card has no one mana cost to cast it for and gets no route.
  const granted=grantedFlashbackSource(card,state,controller);
  if(granted&&!options.some(o=>o.id==='granted-flashback'))
    options.push({id:'granted-flashback',keyword:'flashback',cost:parseManaCost(card.manaCost),exileOnResolve:true,alternative:true,sourceName:granted});
  return options;
};

// Selection rides the card through targeting, X, and additional-cost pickers.
// Never replace a disappeared selected grant with a different permission.
export const graveyardCastOption = (card,state=null,controller=null) => {
  const options=graveyardCastOptions(card,state,controller);
  return (card?.graveyardMode ? options.find(o=>o.id===card.graveyardMode) : options[0]) || null;
};
export {graveyardGrantOf} from './graveyardCasting';

/**
 * Every card `controller` may cast or play RIGHT NOW from a zone other than
 * their hand, tagged with the zone it sits in so the hand fan can dress it in
 * that zone's colour.
 *
 * 0.7.9 X6 — the graveyard arm. Own pile only: flashback reads "from YOUR
 * graveyard", and since owner is stamped and never inferred (architecture rule
 * 8) `playerGraveyard` holds only that player's cards — so the every-pile
 * scan the exile arm needs would be wrong here, not merely redundant.
 */
export const ghostHandEntries = (state, controller) => {
  const exiled = allOf(state, 'Exile')
    .filter(c => castableFromExile(c, state, controller))
    .map(card => ({ card, zone: 'exile' }));
  const graveKey = zoneKey(asSeat(controller, 'ai'), 'Graveyard');
  // 0.7.21 ZJ — and a graveyard card carrying a cast WINDOW (Emry's stamp):
  // no alternative cost, so `option` stays null and the normal cost applies;
  // `castableFromExile` is the one permission answer, zone-agnostic by
  // construction (it reads the stamp, never the pile).
  const buried = (state?.[graveKey] || [])
    .map(card => ({ card, zone: 'graveyard', option: graveyardCastOption(card,state,controller),
      permission: castableFromExile(card, state, controller) }))
    .filter(e => e.option || e.permission);
  // 0.7.22 ZM — and every LAND in the graveyard while a permanent grants
  // "you may play lands from your graveyard". A land is PLAYED, not cast, so
  // the entry carries no option and no permission; `landPlay` says why it is
  // here, and the land-play handlers re-check the grant at removal time.
  const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
  const landsFromGrave = canPlayLandsFromGraveyard(state?.[fieldKey])
    ? (state?.[graveKey] || [])
      .filter(c => hasLandFace(c) && !buried.some(b => b.card.instanceId === c.instanceId))
      .map(card => ({ card, zone: 'graveyard', option: null, permission: false, landPlay: true }))
    : [];
  // 0.8.0 S6 — and the TOP card of the library, when it is a land and a
  // permanent grants "you may play lands from the top of your library"
  // (Oracle of Mul Daya, Courser of Kruphix). Only ever the top card: the
  // entry is re-derived from the library each time, so playing it reveals the
  // next one by construction.
  const libraryKey = zoneKey(asSeat(controller, 'ai'), 'Library');
  const top = (state?.[libraryKey] || [])[0];
  const landFromTop = top && canPlayLandsFromTop(state?.[fieldKey]) && hasLandFace(top)
    ? [{ card: top, zone: 'library', option: null, permission: false, landPlay: true }]
    : [];
  const spellFromTop = top && canCastFromTop(state,top,controller) ? [{card:top,zone:'library',option:null,permission:true}] : [];
  return [...exiled, ...buried, ...landsFromGrave, ...landFromTop, ...spellFromTop];
};

export const canCastFree = (card, state, controller) => {
  if (resolutionCastAllowed(state, card, controller)) return !state.pendingResolutionCast.alternativeCost;
  const option = freeCastOption(card);
  if (!option) return false;
  const { condition } = option;
  if (condition.kind === 'controlCommander') {
    const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
    return (state?.[fieldKey] || []).some(c => c.isCommander);
  }
  if (condition.kind === 'controlCount') return evaluateCondition(state, condition, controller, card);
  return false;
};

/**
 * Is a control-condition true right now? Counts permanents on the controller's
 * battlefield whose type line mentions the filter word, which covers both card
 * types ("artifact") and creature subtypes ("Elf").
 */
/**
 * 0.8.4 S18 — the words for a condition that did not hold, shared by the
 * emit-time log and the applier's live CONDITIONAL so the two cannot drift.
 */
export const conditionDescription = (condition) => {
  if (!condition) return 'condition';
  if (condition.kind === 'graveyardCount') {
    return `${condition.min}+ cards in ${condition.who === 'opponent' ? "an opponent's" : 'your'} graveyard`;
  }
  if (condition.kind === 'castSelf') return 'it was not cast';
  if (condition.kind === 'exiledCardType') return `the exiled card was a ${condition.type} card`;
  if (condition.kind === 'countAtLeast') return condition.phrase;
  if (condition.kind === 'selfTapped') return 'it is tapped';
  if (condition.kind === 'lifeLost') return `an opponent lost ${condition.min}+ life this turn`;
  if (condition.kind === 'lifeGained') return `you gained ${condition.min}+ life this turn`;
  if (condition.kind === 'lifeOverStarting') return 'your life total is greater than your starting life total';
  if (condition.kind === 'altCostPaid') return `its ${condition.cost} cost was paid`;
  if (condition.kind === 'damageDealt') return `an opponent was dealt ${condition.min}+ damage this turn`;
  if (condition.kind === 'totalPower') return `total power ${condition.min}+`;
  return `${condition.min ?? 1}+ ${condition.filter}${condition.another ? ', another' : ''}`;
};

// The atoms that put a token on the battlefield — the one thing a
// same-ability conditional printed after them counts (Mechanized Production).
const MINT_ATOM_KINDS = ['token', 'tokenCopyOfTarget', 'tokenCopyOfHost', 'tokenCopyOfSubject', 'tokenCopyOfSelf', 'tokenCopyEachToken'];

// EDHREC cluster 137 — the late-bound count (COUNT_SIZED): the counts a
// sibling can change, the siblings that change them, the atoms whose emitters
// honour a unit X (`xUnit`), and the fields of each mutation that X sizes.
export const LIVE_COUNT_KINDS = new Set(['count', 'selfCounters', 'drawsThisTurn', 'tokensCreatedThisTurn', 'greatestStat', 'creaturesWithPower', 'creaturesWithCounter', 'selfPower', 'casualties', 'casualtyStat']);
// EDHREC cluster 139 — the atoms whose removal the casualty ledger records
// (their mutation is tagged `casualtyKey` by the reader that follows).
const CASUALTY_WRITER_KINDS = ['wipe', 'destroy', 'exileTarget', 'destroyOrExileType'];
const CASUALTY_WRITER_TYPES = ['DESTROY_ALL', 'SACRIFICE_ALL', 'MOVE_CARD'];
let casualtyKeySeq = 0;
const COUNT_CHANGER_KINDS = ['wipe', 'counter', 'draw', 'token', 'destroyAll'];
const COUNT_SIZED_KINDS = new Set(['token', 'counter', 'damage', 'draw', 'life', 'millPlayers', 'massPump', 'pumpX', 'targetPumpGrant']);
const countScaleOf = (atom, m) => {
  const pick = fields => Object.fromEntries(fields.filter(f => Number.isFinite(m[f])).map(f => [f, m[f]]));
  switch (m.type) {
    case 'CREATE_TOKEN': return pick(['amount', 'power', 'toughness'].filter(f => atom[f] === 'X'));
    case 'DRAW_CARDS': case 'MILL': case 'ADD_COUNTER': case 'CHANGE_LIFE': case 'DAMAGE_CREATURE':
      return pick(['amount']);
    case 'GRANT_TEMP': return pick([
      ...(atom.power === 'X' || atom.kind === 'pumpX' ? ['tempPower'] : []),
      ...(atom.toughness === 'X' || atom.kind === 'pumpX' ? ['tempToughness'] : [])]);
    default: return {};
  }
};

export const evaluateCondition = (state, condition, controller, sourceCard) => {
  if (!condition) return false;
  // EDHREC cluster 60 — the exiled card is the rung's to know (resolution.js
  // resolveGraveyardExile); read anywhere else, the condition does not hold.
  if (condition.kind === 'exiledCardType') return false;
  if (condition.kind === 'controlCommander') {
    return (state?.[zoneKey(controller, 'Battlefield')] || []).some(c => c.isCommander);
  }
  if (condition.kind === 'creaturePower') {
    return (state?.[zoneKey(controller, 'Battlefield')] || [])
      .some(c => /creature/i.test(c.typeLine || '') && effectiveStats(state, c).power >= condition.min);
  }
  // 0.8.0 S7 — the source's own tapped state, read off the LIVE permanent
  // (the compiled source is a snapshot from cast or trigger time).
  if (condition.kind === 'selfTapped') {
    const live = allOf(state, 'Battlefield')
      .find(c => c.instanceId === sourceCard?.instanceId) || sourceCard;
    return !!live?.tapped;
  }
  // 0.7.7 H1 — the graveyard arm lives HERE, next to the battlefield one, so
  // there is one answer to "did this condition hold" rather than a copy at each
  // call site. CORRECTED by the 0.7.7 review, which checked the claim this
  // comment used to make: there are exactly TWO non-test callers, and only one
  // of them can reach a `graveyardCount`. `canCastFree` (just above) dispatches
  // on `kind === 'controlCount'` and returns false otherwise, so a graveyard
  // condition never arrives there — a free-cast gated on graveyard size would
  // need that arm widened too. The conditional atom's emitter is the real
  // consumer today. No shape helper calls this at all.
  // Step 3D — "an opponent's graveyard" is ANY live opponent's (the sole
  // one at two seats); a departed seat's pile is not read (§0.4 R14).
  if (condition.kind === 'graveyardCount') {
    const min = condition.min ?? 1;
    if (condition.who === 'opponent') {
      return opponentsOf(state || {}, asSeat(controller, 'ai'))
        .some(seat => (state?.[zoneKey(seat, 'Graveyard')] || []).length >= min);
    }
    return (state?.[zoneKey(asSeat(controller, 'ai'), 'Graveyard')] || []).length >= min;
  }
  // 0.7.12 Z5 — "if an opponent lost 3 or more life this turn" (Davros, Dalek
  // Creator). The tracker this waited on shipped in 0.6.7 M3 —
  // `state.lifeLostThisTurn`, maintained at the one applier every life change
  // goes through and reset on every turn advance — and nothing came back to
  // collect it, so the clause went on refusing for two more releases.
  // EDHREC cluster 119 — "if you've gained N or more life this turn". No
  // tracker yet is a turn with no life gained, which is what it means.
  if (condition.kind === 'lifeGained') return (state?.lifeGainedThisTurn?.[asSeat(controller, 'ai')] || 0) >= (condition.min ?? 1);
  // EDHREC cluster 144 — "your life total is greater than your starting life
  // total" (Cosmos Elixir): the seat's opening life, 40 when unrecorded.
  if (condition.kind === 'lifeOverStarting') {
    const seat = asSeat(controller, 'ai'), start = state?.startingLife?.[seat];
    return (state?.[zoneKey(seat, 'Life')] ?? 0) >= (Number.isFinite(start) ? start : 40) + (condition.over ?? 1);
  }
  // EDHREC cluster 120 — the spell was cast for its alternative cost.
  if (condition.kind === 'altCostPaid') return !!sourceCard?.pitched;
  if (condition.kind === 'lifeLost') {
    const lost = state?.lifeLostThisTurn;
    // No tracker in the state (a pure parse, the coverage probe) is unknowable,
    // not false — but the caller treats false as "condition not met", and for
    // this atom that is the narrowing direction: nothing happens.
    if (!lost) return false;
    // Step 3D — "an opponent" is ANY live opponent (the sole one at two seats);
    // a departed seat's row is not read (§0.4 R14).
    if (condition.who === 'opponent') {
      return opponentsOf(state || {}, asSeat(controller, 'ai')).some(seat => (lost[seat] || 0) >= (condition.min ?? 1));
    }
    return (lost[asSeat(controller, 'ai')] || 0) >= (condition.min ?? 1);
  }
  // 0.7.19 — Spinerock Knoll's "an opponent was dealt 7 or more damage this
  // turn". DAMAGE, not life loss: paying 7 life to Necropotence must not open
  // the land, which is why this reads its own tracker instead of reusing
  // `lifeLostThisTurn`. Absent tracker reads 0 — unknowable narrows to unmet,
  // the `lifeLost` precedent directly above.
  if (condition.kind === 'damageDealt') {
    const dealt = state?.damageToPlayersThisTurn;
    if (!dealt) return false;
    if (condition.who === 'opponent') {
      return opponentsOf(state || {}, asSeat(controller, 'ai')).some(seat => (dealt[seat] || 0) >= (condition.min ?? 1));
    }
    return (dealt[asSeat(controller, 'ai')] || 0) >= (condition.min ?? 1);
  }
  // 0.7.19 — Mosswort Bridge's "creatures you control have total power 10 or
  // greater". Summed through `effectiveStats`, the one formulation, so an
  // anthem, an equipment and a star-P/T creature all count for what they
  // actually are rather than for what is printed.
  if (condition.kind === 'totalPower') {
    if (!state) return false;
    const key = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
    const total = (state[key] || [])
      .filter(c => String(c.typeLine || '').toLowerCase().includes('creature'))
      .reduce((n, c) => n + (effectiveStats(state, c).power || 0), 0);
    return total >= (condition.min ?? 1);
  }
  // 0.8.4 S18 — "if you cast it" (The One Ring): the `wasCast` stamp the
  // entry funnel writes, read off the LIVE permanent when the board is here
  // (the trigger's subject is the entering object and carries it too). A
  // permanent with no stamp at all was not cast — narrowing.
  if (condition.kind === 'castSelf') {
    const live = state
      ? allOf(state, 'Battlefield')
        .find(c => c.instanceId === sourceCard?.instanceId)
      : null;
    return !!(live || sourceCard)?.wasCast;
  }
  // 0.8.4 S18 — a threshold over a shared-vocabulary count (Mechanized
  // Production's same-name artifacts, Biovisionary's named creatures). An
  // unknowable count (null) is unmet, never met.
  if (condition.kind === 'countAtLeast') {
    const n = evaluateCount(condition.count, state, controller, { selfId: sourceCard?.instanceId || null });
    return n !== null && n >= (condition.min ?? 1);
  }
  const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
  const want = String(condition.filter || '').toLowerCase();
  if (!want) return false;
  const statics=state && computeStatics(state);
  const count = (state?.[fieldKey] || []).filter(c => {
    if (c.phasedOut) return false;
    if (condition.another && sourceCard && c.instanceId === sourceCard.instanceId) return false;
    return effectiveTypeLine(c,statics).toLowerCase().includes(want);
  }).length;
  return count >= (condition.min ?? 1);
};

// Effect atoms that COST their controller something. "You may <upside>" can be
// auto-taken; "You may <cost>" cannot, because the answer is a real decision.
const isSelfCost = (atom) =>
  (atom.kind === 'discard' && atom.who !== 'opponent') ||
  (atom.kind === 'life' && atom.amount < 0 && atom.who !== 'opponent') ||
  atom.kind === 'sacrifice' || atom.kind === 'sacrificeSelf';

/**
 * 0.6.0 E10a — one villainous-choice OPTION. "That player …" re-anchors
 * the subject to the FACING opponent (tagged who:'facingOpponent'); a
 * bare option keeps the controller as its subject ("You draw a card",
 * "you may put a … card from your hand …"). An unreadable option returns
 * null and the whole sentence refuses — a choice the opponent cannot
 * actually make both halves of is no choice at all.
 */
const parseVillainousOption = (text) => {
  let t = String(text || '').trim().replace(/\.$/, '');
  let facing = false;
  const thatPlayer = t.match(/^that (?:player|opponent)\s+(.+)$/i);
  if (thatPlayer) {
    facing = true;
    t = deconjugate(thatPlayer[1].trim());
  }
  const atoms = parseSentence(t);
  if (atoms.some(a => a.kind === 'unparsed')) return null;
  return facing ? atoms.map(a => ({ ...a, who: 'facingOpponent' })) : atoms;
};

/**
 * 0.6.2 — did a template SWALLOW a second clause it never compiled?
 *
 * A template's capture group takes the rest of the sentence, so a sentence that
 * joins two effects lands entirely inside one atom's field:
 *
 *   Alibou     damage.target  = "any target and you scry X, where X is …"
 *   Karazikar  tapTarget.target = "creature that player controls and goad it"
 *   Palantír   counter.target = "Palantír of Orthanc and scry 2"
 *
 * The atom then executes its first half and the rest is gone — silently, and
 * reported as a working card. This is the statics lesson (0.6.0 E1, a claim
 * that drops a sibling restriction is not coverage) applied one level down, at
 * the sentence.
 *
 * The discriminator is what follows the conjunction, and it has to be a
 * discriminator rather than a ban, because a target LIST reads the same way:
 *
 *   Plague Spitter  "each creature and each player"                 — one effect
 *   Magmaquake      "each creature without flying and each planeswalker"
 *   Hornet Queen    token.keywords "flying and deathtouch"
 *
 * A new clause starts with a SUBJECT PRONOUN or an effect VERB; a continued
 * list starts with a determiner or a noun. The verb list is closed, like every
 * other vocabulary in this file, and grows by measurement.
 */
const parseSentence = (sentence, depth = 0) => {
  // EDHREC cluster 152 — Coveted Jewel: "that player draws three cards and
  // gains control of this artifact" — the event's player draws, then takes it.
  const jewel = sentence.match(/^that player draws (\w+) cards? and gains control of (?:this artifact|this permanent|this creature)\.?$/i);
  if (jewel && Number.isSafeInteger(toCount(jewel[1])) && toCount(jewel[1]) > 0)
    return [{ kind: 'draw', amount: toCount(jewel[1]), who: 'subjectController', raw: sentence }, { kind: 'passSelf', raw: sentence }];
  if(/^put your commander into your hand from the command zone\.?$/i.test(sentence))return [{kind:'commanderToHand',raw:sentence}];
  // EDHREC cluster 147 — the punishers (engine/punisherParse.js): "… loses N
  // life unless they discard a card", and one per counter (Rottenmouth Viper).
  const punisher = punisherAtomOf(sentence) || perCounterPunisherOf(sentence);
  if (punisher) return [{ ...punisher, raw: sentence }];
  // EDHREC cluster 143 — "You get an emblem with "…"": taken only when the
  // engine reads the quote (quotedEmblemServed); otherwise the enactor's.
  const emblemText = quotedEmblemText(sentence);
  if (emblemText) return [quotedEmblemServed(emblemText) ? { kind: 'quotedEmblem', text: emblemText, raw: sentence } : { kind: 'unparsed', raw: sentence }];
  // EDHREC cluster 142 — a token created with a quoted ability is read by the
  // token spec first: the unanchored damage template would otherwise meet the
  // quote's "this token deals 1 damage …" and decline the whole sentence
  // (Circle of Power's and Mage Siege's Wizard).
  if (/^create\b/i.test(sentence) && /["“]/.test(sentence)) {
    const token = parseTokenSpec(sentence);
    if (token) return [{ ...token, raw: sentence }];
  }
  if (depth > 6) return [{ kind: 'unparsed', raw: sentence }];
  // EDHREC cluster 123 — the duration said first: "Until end of turn,
  // creatures you control get +1/+1 and gain trample and infect." (Triumph
  // of the Hordes) is the mass pump-and-grant with its tail moved.
  const leadingEndOfTurn = sentence.match(/^until end of turn, (creatures you control get [+-]\d+\/[+-]\d+ and gain .+?)\.?$/i);
  if (leadingEndOfTurn) return parseSentence(`${leadingEndOfTurn[1]} until end of turn`, depth + 1);
  const unblockableAnimation = sentence.match(/^((?:this (?:land|artifact|creature|permanent)|it) becomes .+ until end of turn) and can'?t be blocked this turn\.?$/i);
  if (unblockableAnimation) return [...parseSentence(unblockableAnimation[1],depth+1),...parseSentence("It can't be blocked this turn",depth+1)];
  if (/^tap target creature that player controls and goad it\.?$/i.test(sentence)) return [
    { kind: 'tapTarget', target: 'creature', goad: true, raw: sentence }];
  if (/^you and the attacking player each draw a card and lose 1 life\.?$/i.test(sentence)) return [
    { kind: 'attackerAndYouDrawLose', raw: sentence }];
  const diceCounters = sentence.match(/^if the result is greater than the damage dealt or the result is (\d+), double the number of \+1\/\+1 counters on that creature$/i);
  if (diceCounters) return [{ kind: 'resultDoubleSubjectCounters', alwaysOn: Number(diceCounters[1]), raw: sentence }];
  if (/^sacrifice (?:it|this (?:creature|permanent|token|artifact|enchantment|land|planeswalker|battle))$/i.test(sentence)) return [{ kind: 'sacrificeSelf', raw: sentence }];
  // EDHREC cluster 146 — "discard a card, then draw a card" (Ashling): the
  // rummage, the discard first — what follows it waits for a discard still
  // being chosen (toMutations marks it `afterDiscardOf`, mutations.js parks it).
  const rummage = sentence.match(/^(?:you )?(discard (?:a|an|one|two|three|\d+) cards?), then (draw (?:a|an|one|two|three|\d+) cards?)\.?$/i);
  if (rummage) {
    const shed = parseSentence(rummage[1], depth + 1), drawn = parseSentence(rummage[2], depth + 1);
    if (shed.length === 1 && shed[0].kind === 'discard' && drawn.length === 1 && drawn[0].kind === 'draw' && Number.isFinite(drawn[0].amount))
      return [{ ...shed[0], rummage: true, raw: sentence }, { ...drawn[0], raw: rummage[2] }];
  }
  // EDHREC cluster 108 — "Exile this artifact" as an EFFECT (Midnight Clock's
  // twelfth hour), the exile sibling of the self-sacrifice: the source
  // permanent leaves for exile when it is still the object that triggered.
  if (/^exile (?:this (?:artifact|creature|permanent|enchantment|land|planeswalker)|~)$/i.test(sentence)) return [{ kind: 'exileSelfPermanent', raw: sentence }];
  // EDHREC cluster 137 — the duration said first on a target pump-and-grant:
  // "Until end of turn, another target creature you control gains trample
  // and gets +X/+X, where X is …" (Summon: Titan III), "Until end of turn,
  // target creature gains trample and gets +1/+0 for each card you've drawn
  // this turn." (Fists of Flame).
  const leadingPumpGrant = sentence.match(/^until end of turn, ((?:another )?target creature(?: you control)?) gains (.+?) and gets ([+-](?:X|\d+))\/([+-](?:X|\d+))(?:, where X is (.+?)| for each (.+?))?\.?$/i);
  if (leadingPumpGrant) {
    const [, target, keywords, power, toughness, where, forEach] = leadingPumpGrant;
    return [{ ...targetPumpGrantX(target, keywords, power, toughness, where || null, forEach || null), raw: sentence }];
  }
  // "Until end of turn, double target creature's power and it gains first
  // strike." (Legion Leadership)
  const doubleAndGain = sentence.match(/^until end of turn, double target creature['’]s power and it gains (.+?)\.?$/i);
  if (doubleAndGain) {
    const parsed = parseKeywordList(doubleAndGain[1]);
    return parsed && !parsed.protection?.length ? [{ kind: 'doublePower', who: 'target', target: 'target creature', raw: sentence },
      { kind: 'grantKeywordsIt', keywords: parsed.keywords, protection: parsed.protection, raw: sentence }] : [{ kind: 'unparsed', raw: sentence }];
  }
  // EDHREC cluster 137 — "put a +1/+1 counter on Vivi Ornitier and it deals
  // 1 damage to each opponent": two instructions, the second's subject the
  // same permanent. Each half must read as one atom, or the sentence stays
  // unparsed (the damage template no longer swallows the counter).
  const counterThenDeals = sentence.match(/^(put (?:a|an|one|two|three|\d+) [\w+/-]+ counters? on (?:this creature|this permanent|~|[A-Z][\w' ,-]*?)) and (?:it|~|this creature) (deals \d+ damage to .+?)\.?$/);
  if (counterThenDeals) {
    const placed = parseSentence(counterThenDeals[1], depth + 1), dealt = parseSentence(`~ ${counterThenDeals[2]}`, depth + 1);
    if (placed.length === 1 && placed[0].kind === 'counter' && dealt.length === 1 && dealt[0].kind === 'damage')
      return [{ ...placed[0], raw: sentence }, { ...dealt[0], raw: sentence }];
  }
  // EDHREC cluster 137 — "For each land you control, create a Treasure
  // token." (Brass's Bounty): the count said first. Taken only when it reads
  // as a per-count mint; otherwise the sentence goes on as before, so Second
  // Harvest, Ezuri's Predation and Adeline keep their own shapes.
  // EDHREC cluster 139 — "For each nontoken creature destroyed this way, you
  // create …" (Blood Money): the "you" form only with a count that reads, so
  // a condition in the count ("… who controlled a creature returned this
  // way") can never be taken for the token's keywords.
  const leadingEach = sentence.match(/^for each (.+?), ((?:you )?)create (.+?)\.?$/i);
  if (leadingEach && (!leadingEach[2] || parseXDescriptor(leadingEach[1]) || casualtyCountOf(leadingEach[1]))) {
    const spec = parseTokenSpec(`create ${leadingEach[3]} for each ${leadingEach[1]}`);
    if (spec) return [{ ...spec, raw: sentence }];
  }
  // EDHREC cluster 137 — "… deals X damage to target creature or
  // planeswalker and you gain X life, where X is …" (Consuming Corruption,
  // Arabella): one X for the damage and the life (`sharedX`), read once.
  const damageAndGain = sentence.match(/^(.+? deals X damage to .+?) and you gain X life, where X is (.+?)\.?$/i);
  if (damageAndGain) {
    const hit = parseSentence(`${damageAndGain[1]}, where X is ${damageAndGain[2]}`, depth + 1);
    if (hit.length === 1 && hit[0].kind === 'damage' && hit[0].xFrom)
      return [{ ...hit[0], sharedX: 'damageAndGain', raw: sentence },
        { kind: 'life', who: 'you', sign: 1, per: 1, xFrom: hit[0].xFrom, sharedX: 'damageAndGain', raw: sentence }];
  }
  // EDHREC cluster 140 — "you gain X life and draw X cards, where X is …"
  // (the Disciples): one X for both halves, read once.
  const gainAndDraw = sentence.match(/^(?:you )?gain X life and draw X cards, where X is (.+?)\.?$/i);
  if (gainAndDraw) {
    const xFrom = parseXDescriptor(gainAndDraw[1]);
    return xFrom ? [{ kind: 'life', who: 'you', sign: 1, per: 1, xFrom, sharedX: 'gainAndDraw', raw: sentence },
      { kind: 'draw', who: 'you', amount: 'X', xFrom, sharedX: 'gainAndDraw', raw: sentence }] : [{ kind: 'unparsed', raw: sentence }];
  }
  // EDHREC cluster 137 — Descent into Avernus: "each player creates X
  // Treasure tokens and this enchantment deals X damage to each player,
  // where X is …" — one X for both halves (`sharedX`), read once.
  const descent = sentence.match(/^(?:then )?each player creates X (.+?) tokens? and (this \w+|~) deals X damage to each player, where X is (.+?)\.?$/i);
  if (descent) {
    const token = parseTokenSpec(`create X ${descent[1]} tokens, where X is ${descent[3]}`);
    const xFrom = parseXDescriptor(descent[3]);
    return token && xFrom ? [{ ...token, who: 'eachPlayer', sharedX: 'eachPlayerX', raw: sentence },
      { kind: 'damage', amount: 'X', target: 'each player', xFrom, sharedX: 'eachPlayerX', raw: sentence }]
      : [{ kind: 'unparsed', raw: sentence }];
  }
  // EDHREC cluster 136 — Westvale Abbey's "Transform this land, then untap
  // it.": one atom, the untap bound to the same object.
  const transformUntap = sentence.match(/^transform (this (?:land|creature|artifact|permanent|enchantment)|~), then untap it\.?$/i);
  if (transformUntap) return [{ kind: 'transformSelf', subjectName: transformUntap[1], untap: true, raw: sentence }];
  // EDHREC cluster 136 — "Exile Urabrask, then return it to the battlefield
  // transformed under its owner's control" (Sheoldred; Fable of the
  // Mirror-Breaker's chapter III "under your control"). The subject must name
  // the card itself (ownGrants), so no targeted blink reads as this.
  const exileReturn = sentence.match(/^exile (.+?), then return it to the battlefield transformed under (its owner['’]s|your) control\.?$/i);
  if (exileReturn) return [{ kind: 'exileReturnSelf', subjectName: exileReturn[1], transformed: true,
    control: /^your$/i.test(exileReturn[2]) ? 'you' : 'owner', raw: sentence }];
  if (/^Ferocious — /i.test(sentence)) return parseSentence(sentence.replace(/^Ferocious — /i, ''), depth + 1);
  // Deck D — the noun phrase grew a closed adjective slot and a scope tail:
  // "each NONLEGENDARY creature" (Piru, the Volatile's death trigger), "each
  // OTHER creature", "each creature YOU CONTROL". `massDamageFilterOf` owns
  // that vocabulary; a phrase it refuses (a colour word — colours are not on
  // the type line) re-reads as unparsed rather than sweeping the wrong set.
  // EDHREC — mass bounce: "Return all attacking creatures to their owner's
  // hand" (Aetherize), "Return all creatures to their owners' hands"
  // (Evacuation). The same closed noun phrase the mass-damage sweep reads,
  // plus the attacking qualifier; owners' hands, one MOVE_CARD each.
  // EDHREC cluster 130 — "all creature tokens" and "all nontoken creatures"
  // (Perplexing Test's two modes).
  const massBounce = sentence.match(/^return all (attacking )?((?:non-?[a-z]+ )*)(creature tokens|creatures|nonland permanents)( you control| you don'?t control| your opponents control)? to their owners?'s? hands?$/i);
  if (massBounce) {
    const head = massBounce[3].toLowerCase();
    const creatureHead = head !== 'nonland permanents';
    const nontoken = /\bnon-?token\b/i.test(massBounce[2]);
    const prefix = massBounce[2].replace(/\bnon-?token\s+/i, '');
    if (!creatureHead && massBounce[2]) return [{ kind: 'unparsed', raw: sentence }];
    if (head === 'creature tokens' && nontoken) return [{ kind: 'unparsed', raw: sentence }];
    const sweep = creatureHead ? massDamageFilterOf(`each ${prefix}creature${massBounce[4] || ''}`) : null;
    if (creatureHead && !sweep) return [{ kind: 'unparsed', raw: sentence }];
    if (sweep?.exclusions?.length) return [{ kind: 'unparsed', raw: sentence }];
    return [{ kind: 'massBounce', filter: `${creatureHead ? 'creature' : 'nonland permanent'}${massBounce[4] || ''}`.toLowerCase(),
      ...(massBounce[1] ? { attacking: true } : {}), ...(nontoken ? { nontoken: true } : {}), ...(head === 'creature tokens' ? { tokensOnly: true } : {}), raw: sentence }];
  }
  const massDamage = sentence.match(/^.+? deals (X|\d+) damage to (each (?:other )?(?:non-?[a-z]+ )*creature(?: you control| you don'?t control| your opponents control)?)( without flying)?( and each planeswalker)?(?:, where X is (.+))?$/i);
  if (massDamage) {
    const amount = /^x$/i.test(massDamage[1]) ? 'X' : Number(massDamage[1]);
    const xFrom = amount === 'X' ? (massDamage[5] ? parseXDescriptor(massDamage[5]) : { kind: 'spellX' }) : null;
    if ((amount === 'X' && !xFrom) || (amount !== 'X' && massDamage[5])) return [{ kind: 'unparsed', raw: sentence }];
    const sweep = massDamageFilterOf(massDamage[2]);
    if (!sweep) return [{ kind: 'unparsed', raw: sentence }];
    return [{ kind: 'massDamage', amount, ...(xFrom ? { xFrom } : {}), nonFlying: !!massDamage[3], planeswalkers: !!massDamage[4],
      ...(sweep.exclusions.length ? { exclusions: sweep.exclusions } : {}),
      ...(sweep.scope !== 'all' ? { scope: sweep.scope } : {}),
      ...(sweep.excludeSelf ? { excludeSelf: true } : {}),
      raw: sentence }];
  }

  // 0.7.15 ZJ — a leading "Then" LINKS this sentence to the one before it and
  // is never an effect of its own. The word is already stripped in three places
  // downstream — the suffix walk, the conditional arm, and the villainous
  // regex — and the sentence HEAD had no copy, so every template anchored with
  // `^` missed a sentence that opened with it. Measured over the corpus: 13
  // such clauses on 13 cards, of which exactly 2 become readable.
  //
  // The raw text of a refusal is restored to the ORIGINAL sentence, so an
  // unparsed atom handed to the enactor still reads what the card prints.
  const linked = sentence.replace(/^then\s+/i, '');
  if (linked !== sentence) {
    return parseSentence(linked, depth + 1)
      .map(a => (a.kind === 'unparsed' ? { ...a, raw: sentence } : a));
  }

  // 0.3.3 U4 — optional effects. "You may create a 1/1 Elf token" is the
  // single most common unreadable shape in the measured decks (54 clauses).
  //
  // Stripping "you may" and taking the effect follows precedent already in
  // this file: the reanimate and regrowth templates carry `(?:you may\s+)?`
  // and have since 0.3.1. It is safe ONLY for pure upside — a "may" whose
  // effect costs the controller something is a real decision, and guessing
  // yes would discard the player's cards for them. Those refuse, which is why
  // Thrilling Discovery and Bitter Reunion stay on the enactor.
  // 0.3.3 U4 — board conditionals. "Metalcraft — If you control three or more
  // artifacts, exile that creature." An ability-word prefix ("Metalcraft —",
  // "Landfall —", "Spell mastery —") is flavour naming the condition, not a
  // separate effect, so it is stripped.
  // 0.7.7 H1 — the same conditional shape counting a GRAVEYARD rather than a
  // battlefield: Cemetery Tampering's "Then if there are twenty or more cards
  // in your graveyard, you may play the exiled card…". A leading "Then" is the
  // sentence's link to the mill before it, not a separate effect.
  // 0.8.0 S7 — "if this artifact is tapped, it deals 1 damage to you" (Mana
  // Vault): an intervening-if on the source's own tapped state, read LIVE at
  // resolution like every other condition here.
  // 0.8.4 S18 — "if you cast it, …" (The One Ring's "When The One Ring
  // enters, if you cast it, you gain protection from everything until your
  // next turn"): an intervening-if on how the permanent ENTERED, read off
  // the `wasCast` stamp enterBattlefield writes from the stack-resolution
  // entry sites and nowhere else.
  // EDHREC cluster 60 — "If it was a creature card, put a +1/+1 counter on
  // this creature and you gain 1 life" (Scavenging Ooze): a condition on the
  // card the sentence before it exiled. Only the graveyard-exile rung knows
  // that card, so the rung answers it; evaluateCondition says no.
  const exiledWas = sentence.match(/^if it was an? ([\w-]+) card,\s*(.+)$/i);
  if (exiledWas) {
    const then = parseSentence(deconjugate(exiledWas[2].trim()), depth + 1);
    if (then.some(a => a.kind === 'unparsed')) return [{ kind: 'unparsed', raw: sentence }];
    return [{ kind: 'conditional', condition: { kind: 'exiledCardType', type: exiledWas[1].toLowerCase() }, then, raw: sentence }];
  }
  const castSelf = sentence.match(/^if you cast it,\s*(.+)$/i);
  if (castSelf) {
    const then = parseSentence(deconjugate(castSelf[1].trim()), depth + 1);
    if (then.some(a => a.kind === 'unparsed')) return [{ kind: 'unparsed', raw: sentence }];
    return [{ kind: 'conditional', condition: { kind: 'castSelf' }, then, raw: sentence }];
  }
  // 0.8.4 S18 — Teferi's Protection's first sentence, in both its Oracle
  // wordings. Read WHOLE: the life lock and the protection share one stamp,
  // and the phase-out of the older wording is its own atom. A sentence that
  // says less than either form is not this sentence.
  if (/^until your next turn, your life total can'?t change and you (?:gain|have) protection from everything\.?$/i.test(sentence)) {
    return [{ kind: 'playerProtection', who: 'you', lifeLock: true, raw: sentence }];
  }
  if (/^until your next turn, you (?:gain|have) protection from everything and all permanents you control phase out\.?$/i.test(sentence)) {
    return [
      { kind: 'playerProtection', who: 'you', raw: sentence },
      { kind: 'phaseOut', all: 'you', raw: sentence }
    ];
  }
  // EDHREC cluster 122 — Perch Protection's promised half, the same two
  // atoms in the other order: "all permanents you control phase out, and
  // until your next turn, your life total can't change and you gain
  // protection from everything".
  if (/^all permanents you control phase out, and until your next turn, your life total can'?t change and you (?:gain|have) protection from everything\.?$/i.test(sentence)) {
    return [
      { kind: 'phaseOut', all: 'you', raw: sentence },
      { kind: 'playerProtection', who: 'you', lifeLock: true, raw: sentence }
    ];
  }
  // EDHREC cluster 65 — Flare of Fortitude: the life lock for the TURN (the
  // same stamp, lapsing at the cleanup step) beside the mass grant.
  if (/^until end of turn, your life total can'?t change, and permanents you control gain hexproof and indestructible\.?$/i.test(sentence)) {
    return [
      { kind: 'playerProtection', who: 'you', everything: false, lifeLock: true, until: 'endOfTurn', raw: sentence },
      { kind: 'massGrant', keywords: ['hexproof', 'indestructible'], protection: [], filter: null, scope: 'permanent', raw: sentence }
    ];
  }
  const selfTapped = sentence.match(/^if (?:this (?:artifact|creature|permanent|land)|it) is tapped,\s*(.+)$/i);
  if (selfTapped) {
    const then = parseSentence(deconjugate(selfTapped[1].trim()), depth + 1);
    if (then.some(a => a.kind === 'unparsed')) return [{ kind: 'unparsed', raw: sentence }];
    return [{ kind: 'conditional', condition: { kind: 'selfTapped' }, then, raw: sentence }];
  }
  const cond = sentence.match(/^(?:[\w'\s]+\s*—\s*)?(?:then\s+)?if (?:you control\s+([^,]+)|there are\s+([^,]+?)\s+in (your|their|an opponent's) graveyard),\s*(.+)$/i);
  if (cond) {
    const condition = cond[1]
      ? parseControlCondition(cond[1])
      : parseGraveyardCondition(cond[2], cond[3]);
    const then = condition ? parseSentence(cond[4].trim(), depth + 1) : null;
    if (condition && then && !then.some(a => a.kind === 'unparsed')) {
      // 0.7.7 H1 — "if X, you may Y" IS an optional effect, and saying so is
      // what lets the may-gate see a contiguous optional tail. Only when EVERY
      // then-atom is optional: "if you control three artifacts, exile that
      // creature" stays mandatory, as printed.
      const allOptional = then.length > 0 && then.every(a => a.optional);
      return [{ kind: 'conditional', condition, then, raw: sentence, ...(allOptional ? { optional: true } : {}) }];
    }
    return [{ kind: 'unparsed', raw: sentence }];
  }

  // 0.7.12 Z5 — the intervening-if printed at the END of the sentence.
  //
  // Davros, Dalek Creator: "create a 3/3 black Dalek artifact creature token
  // with menace IF AN OPPONENT LOST 3 OR MORE LIFE THIS TURN." The block above
  // reads only a LEADING `if`, so the whole sentence was unreadable and the
  // card's entire end-step trigger fell to the enactor — which created the
  // token, narrated a villainous choice, and never asked anybody.
  //
  // Deliberately ONE condition wording rather than a general trailing-if
  // handler: a trailing clause is only a condition when it is one, and
  // "destroy target creature if it attacked this turn" is a different question
  // about a different subject. This matches the life-lost condition alone, and
  // only when the remainder parses whole.
  // EDHREC cluster 120 — "If the {1}{B} cost was paid, an opponent draws a
  // card." (Baleful Mastery): the rider of a spell's alternative cost, read
  // off the resolving card's `pitched` stamp.
  const altPaid = sentence.match(/^if the ((?:\{[^}]+\})+) cost was paid, (.+)$/i);
  if (altPaid) {
    const then = parseSentence(altPaid[2].trim(), depth + 1);
    if (then.length > 0 && !then.some(a => a.kind === 'unparsed'))
      return [{ kind: 'conditional', condition: { kind: 'altCostPaid', cost: altPaid[1] }, then, raw: sentence }];
    return [{ kind: 'unparsed', raw: sentence }];
  }
  // EDHREC cluster 119 — the same trailing form on the controller's own life
  // GAIN (Haliya, Guided by Light: "draw a card if you've gained 3 or more
  // life this turn"), read off the life-gain tracker the one applier keeps.
  const gainedIf = sentence.match(/^(.+?)\s+if you(?:'ve| have)? gained\s+(\w+)\s+or more life this turn\.?$/i);
  if (gainedIf) {
    const n = toCount(gainedIf[2]);
    const then = (n === null || n === 'X') ? null : parseSentence(gainedIf[1].trim(), depth + 1);
    if (then && then.length > 0 && !then.some(a => a.kind === 'unparsed')) {
      return [{ kind: 'conditional', condition: { kind: 'lifeGained', min: n }, then, raw: sentence }];
    }
    return [{ kind: 'unparsed', raw: sentence }];
  }
  const trailingIf = sentence.match(/^(.+?)\s+if an opponent lost\s+(\w+)\s+or more life this turn\.?$/i);
  if (trailingIf) {
    const n = toCount(trailingIf[2]);
    const then = (n === null || n === 'X') ? null : parseSentence(trailingIf[1].trim(), depth + 1);
    if (then && then.length > 0 && !then.some(a => a.kind === 'unparsed')) {
      return [{
        kind: 'conditional',
        condition: { kind: 'lifeLost', min: n, who: 'opponent', scope: 'each' },
        then, raw: sentence
      }];
    }
    return [{ kind: 'unparsed', raw: sentence }];
  }

  // 0.3.4 V3 — "Its controller <effect>". The subject is the controller of the
  // spell this one targeted, which is knowable only at resolution, so the
  // atoms are tagged and toMutations resolves the side from the live stack.
  //
  // Unlocks Swan Song's Bird and An Offer You Can't Refuse's Treasures — both
  // counters whose whole card was unreadable because of this one clause.
  // 0.6.0 E3 widened the subject: "That creature's controller creates a 3/3
  // green Frog Lizard creature token" (Rapid Hybridization) is the same
  // person as "its controller" — the controller of what this spell targeted.
  // 0.8.0 S11 — "you create a Treasure token" (Shiny Impetus): the subject
  // is the reader, which every create template already assumes.
  const youCreate = sentence.match(/^you (create .+)$/i);
  if (youCreate) return parseSentence(youCreate[1], depth + 1);
  // 0.8.2 S13 — "… and you untap all lands you control" (the Swords): the
  // untap is its own atom after whatever the head says.
  const untapTail = sentence.match(/^(.+?),? and you untap all lands you control\.?$/i);
  if (untapTail) {
    const head = parseSentence(deconjugate(untapTail[1].trim()), depth + 1);
    if (head.some(a => a.kind === 'unparsed')) return [{ kind: 'unparsed', raw: sentence }];
    return [...head, { kind: 'untapLands', amount: 'all', raw: sentence }];
  }
  // EDHREC — "That player may search their library …" (Boseiju, Who Endures)
  // is the same seat as "its controller" for the search that follows a removal
  // (the Assassin's Trophy shape the search rung already serves); the alias
  // is admitted for the search sentence only.
  const subjectMill=sentence.match(new RegExp(`^that (?:permanent|creature|artifact|land)['’]s controller mills ${COUNT_RE} cards?\\.?$`,'i'));
  if(subjectMill) return [{kind:'mill',who:'subjectController',amount:toCount(subjectMill[1])}];
  if(/^that player draws an additional card\.?$/i.test(sentence))return [{kind:'draw',who:'subjectController',amount:1}];
  const itsController = sentence.match(/^(?:(?:its|that (?:creature|permanent|card)'?s?) controller|that player(?= may search their library))\s+(.+)$/i);
  if (itsController) {
    const deconjugated = deconjugate(itsController[1].trim());
    let inner = parseSentence(deconjugated, depth + 1);
    // EDHREC — "Its controller gains 4 life" (Nature's Claim): the life
    // template reads a SUBJECT ("you gain 4 life"), so a bare verb phrase is
    // retried with one; the audience is re-tagged below either way.
    if (inner.some(a => a.kind === 'unparsed')) inner = parseSentence(`you ${deconjugated}`, depth + 1);
    if (inner.some(a => a.kind === 'unparsed')) return [{ kind: 'unparsed', raw: sentence }];
    return inner.map(a => ({ ...a, who: 'targetController' }));
  }

  // Deck D — the upkeep RANSOM: "sacrifice Piru unless you pay {R}{W}{B}"
  // (Piru, the Volatile; the Elder Dragon cycle prints the same shape). A
  // decision with a cost whose polarity is the pay-gate's mirror image —
  // paying keeps the permanent and nothing else happens; declining, or
  // being unable to pay, sacrifices it. Rung-only: the resolution rung asks
  // the player (the sacrifice is the decline arm of the ordinary pay-gate
  // prompt) or pays for an AI seat whenever it can, and the sacrifice goes
  // through MOVE_CARD so `dies` fires and the death trigger stacks. The
  // subject must name the SOURCE — its name, its short name, or a self
  // reference — which compileAbilities checks with the card in hand: a
  // clause ransoming some other permanent is not this shape.
  const sacrificeUnlessPay = sentence.match(/^sacrifice\s+(it|this (?:creature|permanent|artifact|enchantment|land)|[\w ,'’-]+?)\s+unless\s+you\s+pay\s+((?:\{[^}]+\})+)\.?$/i);
  if (sacrificeUnlessPay) {
    return [{ kind: 'sacrificeUnlessPay', nameRef: sacrificeUnlessPay[1].trim(), manaCost: sacrificeUnlessPay[2], raw: sentence }];
  }

  // 0.6.0 E8 — the controller pay-gate pair. "You may pay {2}." / "Then you
  // may discard two cards." is a real DECISION with a cost — exactly what
  // the may-handler's isSelfCost refusal below was protecting against
  // guessing. It compiles as a payGate atom the resolution rung serves with
  // a prompt (player) or a policy (AI); "If you do, <effect>" is its other
  // half. Checked BEFORE the may handler, which would otherwise eat it.
  const payGateMana = sentence.match(/^(?:then\s+)?(?:you\s+)?may\s+pay\s+((?:\{[^}]+\})+)\.?$/i);
  if (payGateMana) {
    return [{ kind: 'payGate', manaCost: payGateMana[1], raw: sentence }];
  }
  const payGateDiscard = sentence.match(/^(?:then\s+)?(?:you\s+)?may\s+discard\s+(a|an|one|two|three|\d+)\s+cards?\.?$/i);
  if (payGateDiscard) {
    return [{ kind: 'payGate', discard: toCount(payGateDiscard[1]) ?? 1, raw: sentence }];
  }
  // EDHREC cluster 131 — "you may pay 2 life. If you do, draw a card." (Call
  // of the Ring): a life payment, legal only while the life total covers it.
  const payGateLife = sentence.match(/^(?:then\s+)?(?:you\s+)?may\s+pay\s+(one|two|three|four|five|\d+)\s+life\.?$/i);
  if (payGateLife && toCount(payGateLife[1]) > 0) {
    return [{ kind: 'payGate', life: toCount(payGateLife[1]), raw: sentence }];
  }
  // 0.7.19 — "you may tap X untapped Myr you control" (Myr Battlesphere).
  // A tap-your-own-permanents COST whose X the CONTROLLER chooses; rung-only
  // (the resolution rung opens a picker for the player, taps everything for
  // the AI), so every generic emitter still refuses it. Checked before the
  // may-handler, which would otherwise eat the sentence as unparsed.
  const tapXOfYours = sentence.match(/^(?:you\s+)?may\s+tap\s+(x)\s+untapped\s+([a-z][\w' -]*?)s?\s+you\s+control\.?$/i);
  if (tapXOfYours) {
    return [{ kind: 'tapXOfYours', amount: 'X', filter: tapXOfYours[2].trim(), optional: true, raw: sentence }];
  }
  // EDHREC cluster 57 — gift (engine/gift.js). The keyword line compiles to
  // its own atom (a casting modifier: compiledSpellEffects sets it aside and
  // the cast asks the promise); "If the gift was promised, [instead] <effect>"
  // is a gate the promise stamped on the card resolves — an `instead` gate
  // replaces the effect before it (Into the Flood Maw's wider bounce), a
  // plain one adds its effects (Dawn's Truce's indestructible). An
  // unreadable tail refuses the whole sentence, the ifYouDo contract.
  // EDHREC cluster 58 — Ragavan's "create a Treasure token and exile the top
  // card of that player's library": one sentence, two atoms — the token, and
  // the damaged player's top card, whose window ("Until end of turn, you may
  // cast that card") is the next sentence's playExiledWindow. Served whole by
  // the damaged-player impulse rung (resolution.js).
  const treasureAndExile = sentence.match(/^(create (?:a|an|one|two|three|\d+) [^.]+? tokens?) and exile the top card of that player'?s library\.?$/i);
  if (treasureAndExile) {
    const tokens = parseSentence(treasureAndExile[1], depth + 1);
    if (tokens.some(a => a.kind !== 'token')) return [{ kind: 'unparsed', raw: sentence }];
    return [...tokens, { kind: 'exileTopThatPlayer', amount: 1, raw: sentence }];
  }
  const giftLine = sentence.match(GIFT_RE);
  if (giftLine) return [{ kind: 'gift', gift: giftLine[1].toLowerCase(), raw: sentence }];
  const giftGate = sentence.match(/^if the gift (?:was|has been) promised,\s*(instead\s+)?(.+)$/i);
  if (giftGate) {
    const tail = giftGate[2].trim().replace(/^(.+?)\s+also\s+(gain|gains|have|has|get|gets)\b/i, '$1 $2');
    const then = parseSentence(deconjugate(tail), depth + 1);
    if (then.some(a => a.kind === 'unparsed')) return [{ kind: 'unparsed', raw: sentence }];
    return [{ kind: 'giftGate', instead: !!giftGate[1], then, raw: sentence }];
  }
  // EDHREC cluster 61 — "untap all attacking creatures and after this phase,
  // there is an additional combat phase" (Hellkite Charger's payoff, Combat
  // Celebrant's exert payoff): one sentence, two atoms.
  const untapThenCombat = sentence.match(/^(untap all (?:attacking creatures|other creatures you control)) and (after this phase, there is an additional combat phase)\.?$/i);
  if (untapThenCombat) {
    const both = [...parseSentence(untapThenCombat[1], depth + 1), ...parseSentence(untapThenCombat[2], depth + 1)];
    if (!both.some(a => a.kind === 'unparsed')) return both;
  }
  const ifYouDo = sentence.match(/^if you do,\s*(.+)$/i);
  if (ifYouDo) {
    const then = parseSentence(deconjugate(ifYouDo[1].trim()), depth + 1);
    if (then.some(a => a.kind === 'unparsed')) return [{ kind: 'unparsed', raw: sentence }];
    return [{ kind: 'ifYouDo', then, raw: sentence }];
  }
  // 0.6.0 E8c — the punisher's other half (Combustible Gearhulk): the branch
  // taken when the TARGET OPPONENT declines. Same recursion contract as
  // ifYouDo — an unreadable tail refuses the whole sentence.
  // 0.6.0 E11a — the REFLEXIVE gate (CR 603.12): "When you do, <effect>"
  // fires only if the may-cost just above it was actually paid (Kroxa and
  // Kunoros). Same recursion contract as ifYouDo.
  const whenYouDo = sentence.match(/^when you do,\s*(.+)$/i);
  if (whenYouDo) {
    const then = parseSentence(deconjugate(whenYouDo[1].trim()), depth + 1);
    if (then.some(a => a.kind === 'unparsed')) return [{ kind: 'unparsed', raw: sentence }];
    return [{ kind: 'whenYouDo', then, raw: sentence }];
  }
  const ifTheyDont = sentence.match(/^if (?:the|that) player doesn'?t,\s*(.+)$/i);
  if (ifTheyDont) {
    const then = parseSentence(deconjugate(ifTheyDont[1].trim()), depth + 1);
    if (then.some(a => a.kind === 'unparsed')) return [{ kind: 'unparsed', raw: sentence }];
    return [{ kind: 'ifTheyDont', then, raw: sentence }];
  }

  const may = sentence.match(/^(?:you\s+)?may\s+(.+)$/i);
  if (may) {
    let inner = parseSentence(may[1].trim(), depth + 1);
    // EDHREC — "you may gain 1 life" (Soul's Attendant): the stripped tail
    // "gain 1 life" names no subject; re-read with the "you" the sentence
    // had, the subject-inheritance retry the template loop already makes.
    if (inner.some(a => a.kind === 'unparsed') && !/^you\b/i.test(may[1].trim())) {
      const retried = parseSentence(`you ${may[1].trim()}`, depth + 1);
      if (!retried.some(a => a.kind === 'unparsed')) inner = retried;
    }
    if (inner.some(a => a.kind === 'unparsed' || isSelfCost(a))) {
      return [{ kind: 'unparsed', raw: sentence }];
    }
    // 0.7.20 ZD — "you MAY play an additional land" is permission, not a
    // decision: an allowance unused costs nothing, and asking "do you want to
    // be allowed?" is a question with one answer. It stays mandatory so the
    // decision rungs never hold a Explore for a yes.
    // EDHREC — and "you MAY cast spells this turn as though they had flash"
    // (Borne Upon a Wind), a permission on the same terms.
    return inner.map(a => (a.kind === 'extraLandDrop' || a.kind === 'flashThisTurn' ? a : { ...a, optional: true }));
  }

  for (const { re, build, whole } of EFFECT_TEMPLATES) {
    const m = sentence.match(re);
    if (!m) continue;

    const atom = { ...build(m, sentence), raw: sentence };
    // A template may decline the match (parseTokenSpec, the wipe filter, the
    // conditional-duration guard on control). Declining means "not mine" —
    // keep looking rather than treating the sentence as read.
    if (atom.kind === 'unparsed') break;
    // 0.6.2 — ONE place, every template: if a capture swallowed a second
    // clause, the sentence was not read and must not pretend it was. Applied
    // here rather than inside each template so a template added later inherits
    // the guard instead of having to remember it.
    if (Object.entries(atom).some(([k, v]) =>
      k !== 'raw' && typeof v === 'string' && swallowedClause(v))) {
      return [{ kind: 'unparsed', raw: sentence }];
    }
    if (whole) return [atom];

    // Every remaining template is either ^-anchored or $-anchored, so the
    // leftover is always the suffix.
    const rest = sentence
      .slice((m.index || 0) + m[0].length)
      .replace(/^[\s,.;]*(?:and then|then|and)?\s*/i, '')
      .trim();
    if (!rest) return [atom];

    let restAtoms = parseSentence(rest, depth + 1);

    // Subject inheritance. Oracle text names the subject once and lets the
    // following clauses share it: "Each player draws a card, then discards a
    // card". The bare tail matches no template, so re-try it with the first
    // atom's subject restored.
    //
    // Deliberately NOT done for `who: 'target'` — "target player draws a card
    // and loses 1 life" is genuinely ambiguous without a targeting UI, and a
    // confident guess about who loses the life is worse than delegating.
    if (restAtoms.some(a => a.kind === 'unparsed') && SUBJECT_PREFIX[atom.who]) {
      const retried = parseSentence(SUBJECT_PREFIX[atom.who] + rest, depth + 1);
      // Step 3D — the prefix re-reads a "target opponent" tail as "each
      // opponent"; the head's SCOPE is the sentence's, so it is carried onto
      // every re-read atom that shares the head's subject (§14.1 risk 7): a
      // targeted drain's "and discards a card" stays targeted.
      if (!retried.some(a => a.kind === 'unparsed')) {
        restAtoms = atom.scope
          ? retried.map(a => (a.who === atom.who ? { ...a, scope: atom.scope } : a))
          : retried;
      }
    }

    if (restAtoms.some(a => a.kind === 'unparsed')) {
      return [{ kind: 'unparsed', raw: sentence }];
    }
    // The trailing atoms carry the whole sentence as `raw` for the enactor's
    // benefit only if they are ever surfaced; their own text is more useful.
    return [atom, ...restAtoms];
  }
  return [{ kind: 'unparsed', raw: sentence }];
};

/**
 * Parse the right side of a clause into effect atoms. Sentences that match no
 * template are preserved as { kind: 'unparsed' } so the enactor can still be
 * handed the original wording.
 */
// EDHREC cluster 62 — the count words and the type lists of the multi-target
// blink and phase-out sentences. "any number of" may be zero (CR 601.2c).
const multiTargetRange = (words) => {
  const w = String(words || '').toLowerCase().trim();
  if (w === 'one or two') return {min:1,max:2};
  if (w === 'any number of') return { min: 0, max: Number.MAX_SAFE_INTEGER };
  const n = toCount(w.replace(/^up to /, ''));
  return { min: /^up to /.test(w) ? 0 : n, max: n };
};
// EDHREC cluster 150 — the card types a put names: "creature", "artifact,
// creature, enchantment, and/or land", "permanent". Card types and the
// permanent word only; anything else refuses the put.
const PUT_TYPE_WORDS = new Set(['artifact', 'creature', 'enchantment', 'land', 'planeswalker', 'battle', 'permanent']);
const putTypeWords = (list) => {
  const words = String(list || '').toLowerCase().split(/\s*,\s*(?:and\/or\s+|and\s+|or\s+)?|\s+and\/or\s+|\s+and\s+|\s+or\s+/).map(w => w.trim()).filter(Boolean);
  return words.length && words.every(w => PUT_TYPE_WORDS.has(w)) ? words : null;
};
const MULTI_TARGET_TYPES = { artifacts: 'artifact', creatures: 'creature', enchantments: 'enchantment', lands: 'land',
  planeswalkers: 'planeswalker', permanents: 'permanent', 'nonland permanents': 'nonland permanent' };
const multiTargetTypes = (list) => {
  const words = String(list || '').toLowerCase().split(/\s*,\s*(?:and\/or\s+|and\s+|or\s+)?|\s+and\/or\s+|\s+and\s+|\s+or\s+/).map(w => w.trim()).filter(Boolean);
  const types = words.map(w => MULTI_TARGET_TYPES[w] || null);
  return words.length && types.every(Boolean) ? types : null;
};

// EDHREC cluster 151 — searches whose finds are split between the hand and
// the graveyard, or all sent to the graveyard with a rider on what was found:
// Final Parting, Jarad's Orders, Intuition, Gifts Ungiven, Oriq Loremage.
const SPLIT_TYPES = '(?:creature|land|artifact|enchantment|instant|sorcery|planeswalker)';
const splitSearchAtomOf = (text) => {
  const t = String(text || '').trim();
  const kept = new RegExp(`^search your library for (up to )?(two) (?:(${SPLIT_TYPES}) )?cards( and reveal them)?\\. Put one into your hand and the other into your graveyard\\. Then shuffle\\.?$`, 'i').exec(t);
  if (kept) return { kind: 'splitSearch', count: 2, upTo: !!kept[1], filter: kept[3] ? { types: [kept[3].toLowerCase()] } : { any: true },
    reveal: !!kept[4], chooser: 'you', chosenCount: 1, chosenTo: 'hand', restTo: 'graveyard', raw: t };
  const intuition = /^search your library for three cards and reveal them\. Target opponent chooses one\. Put that card into your hand and the rest into your graveyard\. Then shuffle\.?$/i.exec(t);
  if (intuition) return { kind: 'splitSearch', count: 3, upTo: false, filter: { any: true }, reveal: true,
    chooser: 'targetOpponent', chosenCount: 1, chosenTo: 'hand', restTo: 'graveyard', raw: t };
  const gifts = /^search your library for up to four cards with different names and reveal them\. Target opponent chooses two of those cards\. Put the chosen cards into your graveyard and the rest into your hand\. Then shuffle\.?$/i.exec(t);
  if (gifts) return { kind: 'splitSearch', count: 4, upTo: true, differentNames: true, filter: { any: true }, reveal: true,
    chooser: 'targetOpponent', chosenCount: 2, chosenTo: 'graveyard', restTo: 'hand', raw: t };
  const oriq = /^search your library for a card, put it into your graveyard, then shuffle\. If it's an instant or sorcery card, put a \+1\/\+1 counter on this creature\.?$/i.exec(t);
  if (oriq) return { kind: 'splitSearch', count: 1, upTo: false, filter: { any: true }, reveal: false, chooser: null,
    restTo: 'graveyard', foundRider: { types: ['instant', 'sorcery'], counterType: '+1/+1' }, raw: t };
  return null;
};
export const soleSplitSearch = (ability) => (ability?.effects?.length === 1 && ability.effects[0].kind === 'splitSearch' ? ability.effects[0] : null);

export const parseEffectAtoms = (right) => {
  // A tutor can put its destination in the next sentence. Keep the search
  // and that destination together; disposal remains a separate effect.
  right = String(right || '').replace(/(search (?:your|their) library for [^.]+)\.\s+(put that card [^.]+)/i, '$1, $2');
  const blockTax=String(right||'').trim().match(/^this turn, creatures can't block unless their controller pays \{(X|\d+)\} for each blocking creature they control\.?$/i);
  if(blockTax)return [{kind:'blockTax',amount:blockTax[1].toUpperCase()==='X'?'X':Number(blockTax[1]),...(blockTax[1].toUpperCase()==='X'?{xFrom:{kind:'activationX'}}:{})}];
  // EDHREC cluster 132 — Mirri, Weatherlight Duelist's attack trigger.
  const blockCap=blockLimitThisCombatOf(right);
  if(blockCap)return [{kind:'blockLimit',max:blockCap.max}];
  const restrictedMana = String(right || '').match(/^(.+?\.)\s+(Spend this mana only[^.]+\.?)$/i);
  if (restrictedMana) {
    const production = parseEffectAtoms(restrictedMana[1]);
    if (production.length && production.every(atom => atom.kind === 'mana'))
      return production.map(atom => ({...atom,restriction:parseManaRestriction(restrictedMana[2])}));
  }
  if (borrowedArtifactShape(right)) return [{kind:"borrowArtifactAbilities",raw:right}];
  // 0.8.2 S13 — two sentences that are ONE mana ability ("Choose a color.
  // Add an amount of mana of that color equal to …", Nykthos and Three Tree
  // City): matched whole before the sentence split would part them.
  const wholeText = String(right || '').replace(/\([^)]*\)/g, ' ').trim();
  // EDHREC cluster 147 — "Repeat the following process X times. Each
  // opponent loses 3 life unless …" (Torment of Hailfire): one punisher, X rounds.
  const repeatedPunisher = repeatedPunisherOf(wholeText);
  if (repeatedPunisher) return [{ ...repeatedPunisher, raw: wholeText }];
  // The library reference belongs to the whole shuffle/exile instruction.
  if (/^shuffle your library, then exile the top card\. Until end of turn, you may play that card without paying its mana cost\.?$/i.test(wholeText))
    return [{kind:'shuffle'},{kind:'exileTopSelf',amount:1},{kind:'playExiledWindow',duration:'endOfTurn',verb:'play',free:true}];
  const blockingTargets=wholeText.match(/^(one or two|(?:up to )?(?:two|three|four)) target creatures can't (block|be blocked) this turn\.?$/i);
  if(blockingTargets)return [{kind:'fixedTargets',action:'grantKeywords',types:['creature'],...multiTargetRange(blockingTargets[1]),
    keywords:[blockingTargets[2].toLowerCase()==='block'?'cantBlock':'unblockable'],raw:wholeText}];
  const attackRequirement=attackRequirementOf(wholeText);
  if(attackRequirement)return [{kind:'attackRequirement',...attackRequirement}];
  const consultation = parseConsultation(wholeText); if (consultation) return [{...consultation,raw:wholeText}];
  // One targeted return, with its board gate and a rider referring to the
  // returned card. Splitting the sentences used to discard Golbez's drain.
  const returnPower=wholeText.match(/^if you control (one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more (artifacts|creatures|enchantments|lands), return target (creature|artifact|enchantment|permanent) card from your graveyard to your hand\. Then if you control (one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more \2, each opponent loses life equal to that card['’]s power\.?$/i);
  if(returnPower)return [{kind:'graveyardReturn',filter:returnPower[3].toLowerCase(),destination:'hand',
    boardCondition:{filter:returnPower[2].slice(0,-1).toLowerCase(),min:toCount(returnPower[1]),another:false},
    returnedPowerDrain:{filter:returnPower[2].slice(0,-1).toLowerCase(),min:toCount(returnPower[4]),another:false},raw:wholeText}];

  // EDHREC cluster 62 — "Exile any number of target creatures you control.
  // Return those cards to the battlefield under their owner's control at the
  // beginning of the next end step." (Eerie Interlude): two sentences, one
  // fixed-target atom whose return is a delayed-departure record.
  const blinkLater = wholeText.match(/^exile (two|three|four|up to two|up to three|up to four|any number of) target ([a-z/ ,]+?) you control\. return those cards to the battlefield under their owner['’]s control at the beginning of the next end step\.?$/i);
  if (blinkLater) {
    const types = multiTargetTypes(blinkLater[2]);
    if (types) return [{ kind: 'fixedTargets', action: 'blinkEndStep', ...multiTargetRange(blinkLater[1]), types, ownSideOnly: true, raw: wholeText }];
  }
  // EDHREC cluster 139 — Terastodon: "you may destroy up to three target
  // noncreature permanents. For each permanent put into a graveyard this way,
  // its controller creates a 3/3 green Elephant creature token." One
  // fixed-target atom; the rider rides it, so the trigger keeps a single
  // effect (announced targets, the stack rung, the audit's decision arm) and
  // the rung reads the ledger its destroy wrote, per controller.
  const perCasualtyTokens = wholeText.match(/^(?:you may )?destroy up to (one|two|three|four) target (noncreature |nonland )?permanents?\. For each permanent put into a graveyard this way, its controller creates (.+?)\.?$/i);
  if (perCasualtyTokens) {
    const token = parseTokenSpec(`create ${perCasualtyTokens[3]}`);
    if (token && typeof token.amount === 'number' && !token.xFrom)
      return [{ kind: 'fixedTargets', action: 'destroy', types: [perCasualtyTokens[2] ? `${perCasualtyTokens[2].trim().toLowerCase()} permanent` : 'permanent'],
        min: 0, max: toCount(perCasualtyTokens[1]), perCasualtyToken: token, raw: wholeText }];
  }
  // EDHREC cluster 140 — the resolution-time sacrifice gate (engine/
  // sacrificeGate.js): "(You may) sacrifice another creature (you control).
  // (If you do,) <effect>", where "that creature's power" is the sacrificed
  // creature's, read off the gate's record. A "may" pairs with "If you do";
  // an effect that does not read whole refuses the sentence.
  const sacrificeGate = wholeText.match(/^(you may )?sacrifice another creature(?: you control)?\. (if you do, )?(.+?)\.?$/i);
  if (sacrificeGate && !!sacrificeGate[1] === !!sacrificeGate[2]) {
    const then = parseEffectAtoms(sacrificeGate[3].replace(/\bthat creature['’]s (power|toughness|mana value)\b/gi, "the sacrificed creature's $1"));
    // The gate asks no target: a payoff that names one is refused whole.
    if (then.length && !/\btarget\b/i.test(sacrificeGate[3]) && !then.some(a => a.kind === 'unparsed' || RUNG_ONLY_EFFECT_KINDS.includes(a.kind)))
      return [{ kind: 'sacrificeGate', optional: !!sacrificeGate[1], filter: 'creature', another: true, then, raw: wholeText }];
    return [{ kind: 'unparsed', raw: wholeText }];
  }
  // EDHREC cluster 140 — Momentous Fall: "You draw cards equal to the
  // sacrificed creature's power, then you gain life equal to its toughness."
  // "Its" is the sacrificed creature: both halves read the paid record.
  if (/^you draw cards equal to the sacrificed creature['’]s power, then you gain life equal to its toughness\.?$/i.test(wholeText))
    return [{ kind: 'draw', who: 'you', amount: 'X', xFrom: { kind: 'costPaid.sacrificedPower' }, raw: wholeText },
      { kind: 'life', who: 'you', sign: 1, per: 1, xFrom: { kind: 'costPaid.sacrificedToughness' }, raw: wholeText }];
  // EDHREC cluster 139 — Winds of Abandon: "Exile target creature you don't
  // control. For each creature exiled this way, its controller searches their
  // library for a basic land card. Those players put those cards onto the
  // battlefield tapped, then shuffle." One target, so one creature: Path to
  // Exile's shape with a search that is not optional. `perCasualty` marks the
  // search as "for each … exiled this way", which is what the overload reads.
  if (/^exile target creature you don['’]t control\. For each creature exiled this way, its controller searches their library for a basic land card\. Those players put those cards onto the battlefield tapped, then shuffle\.?$/i.test(wholeText))
    return [{ kind: 'exileTarget', target: "creature you don't control", raw: wholeText },
      { kind: 'search', filter: { types: ['land'], basicOnly: true }, destination: 'battlefield', tapped: true, amount: 1,
        optional: false, who: 'targetController', perCasualty: true, raw: wholeText }];
  // EDHREC cluster 139 — Settle the Wreckage: "Exile all attacking creatures
  // target player controls. That player may search their library for that
  // many basic land cards, put those cards onto the battlefield tapped, then
  // shuffle." The exile is a wipe of that player's attackers; the search is
  // sized, per seat, by what it exiled.
  if (/^exile all attacking creatures target player controls\. That player may search their library for that many basic land cards, put those cards onto the battlefield tapped, then shuffle\.?$/i.test(wholeText))
    return [{ kind: 'wipe', filter: 'creature', exile: true, attacking: true, targetPlayer: true, raw: wholeText },
      { kind: 'search', filter: { types: ['land'], basicOnly: true }, destination: 'battlefield', tapped: true, amount: 1,
        optional: true, who: 'casualtyControllers', perCasualty: true, raw: wholeText }];
  const landCopy=wholeText.match(/^(create .+? token)\. If you control (one|two|three|four|five|six|seven|eight|nine|ten|\d+) or more lands, create a token that's a copy of (.+?) instead\.?$/i);
  if(landCopy){
    const token=parseTokenSpec(landCopy[1]);
    if(token)return [{kind:'landThresholdTokenCopy',token,min:toCount(landCopy[2]),subjectName:landCopy[3],raw:wholeText}];
  }
  if(/^its controller may draw a card if its power is greater than each other creature's power\.?$/i.test(wholeText))
    return [{kind:'entryGreatestPowerDraw',raw:wholeText}];
  // EDHREC cluster 142 — the death-return grant, one template for the family:
  // "Until end of turn, target creature [you control] [gets +N/+M and] gains
  // "When this creature dies, return it to the battlefield tapped under its
  // owner's control[ with a +1/+1 counter on it][ and you create a Treasure
  // token]."" (Undying Malice, Feign Death, Supernatural Stamina, Fake Your
  // Own Death), and Malakir Rebirth's "Choose target creature. You lose 2
  // life." before it.
  {
    const grant = wholeText.replace(/[“”]/g, '"').match(/^(?:choose target creature\. you lose (\d+) life\. until end of turn, that creature|until end of turn, target (creature(?: you control)?)) (?:gets \+(\d+)\/\+(\d+) and )?gains "when this creature dies, return it to the battlefield tapped under its owner['’]s control( with a \+1\/\+1 counter on it)?( and you create a treasure token)?\."\.?$/i);
    if (grant) return [{ kind: 'targetDeathReturn', target: grant[2] ? grant[2].toLowerCase() : 'creature',
      ...(grant[1] ? { lifeLoss: Number(grant[1]) } : {}), ...(grant[3] ? { pump: { power: Number(grant[3]), toughness: Number(grant[4]) } } : {}),
      ...(grant[5] ? { counters: { '+1/+1': 1 } } : {}), ...(grant[6] ? { treasure: true } : {}), raw: wholeText }];
  }
  if(/^prevent all combat damage that would be dealt this turn\.?$/i.test(wholeText))return [{kind:'combatShield',raw:wholeText}];
  const preventionReward=/^prevent all combat damage that would be dealt to you this turn\. For each 1 damage prevented this way, (create .+?)\.?$/i.exec(wholeText);
  if(preventionReward){const token=parseTokenSpec(preventionReward[1]);if(token)return [{kind:'combatShield',audience:'you',rewardToken:token,raw:wholeText}];}
  if(/^untap target attacking creature\. Prevent all combat damage that would be dealt to and dealt by that creature this turn\.?$/i.test(wholeText))
    return [{kind:'combatShield',target:'attacking creature',untap:true,raw:wholeText}];
  if(/^target opponent reveals their hand\. You choose a creature or planeswalker card from it\. That player discards that card\.?$/i.test(wholeText))
    return [{kind:'revealedHandDiscard',types:['creature','planeswalker'],raw:wholeText}];
  const targetedSequence=wholeText.match(/^target opponent sacrifices an? (creature(?: or planeswalker)?|artifact|enchantment|land|permanent)(?: of their choice)?, discards (a|one|two|three|\d+) cards?, and loses (\d+) life\. You draw (a|one|two|three|\d+) cards? and gain (\d+) life\.?$/i);
  if(targetedSequence)return [{kind:'opponentSequence',targeted:true,sacrificeType:targetedSequence[1].toLowerCase(),
    discard:toCount(targetedSequence[2]),lifeLoss:Number(targetedSequence[3]),draw:toCount(targetedSequence[4]),lifeGain:Number(targetedSequence[5]),raw:wholeText}];
  if(/^each player sacrifices a creature or planeswalker of their choice\. Each player who can't discards a card\.?$/i.test(wholeText))
    return [{kind:'opponentSequence',audience:'all',sacrificeType:'creature or planeswalker',discard:1,discardIfUnable:true,lifeLoss:0,raw:wholeText}];
  const opponentSequence=wholeText.match(/^each opponent sacrifices an? (creature|artifact|enchantment|land|permanent)(?: of their choice)?, discards (a|one|two|three|\d+) cards?, and loses (\d+) life\.?$/i);
  if(opponentSequence)return [{kind:'opponentSequence',sacrificeType:opponentSequence[1].toLowerCase(),discard:toCount(opponentSequence[2]),lifeLoss:Number(opponentSequence[3]),raw:wholeText}];
  // EDHREC cluster 63 — attacking tokens: Adeline's one per opponent, each
  // attacking that opponent; Hero of Bladehold's "that are tapped and
  // attacking" (the trigger's own defender, through the emitter's context).
  const perOpponentAttacking=wholeText.match(/^for each opponent, (create .+? token) that(?:'s| is) tapped and attacking that player or a planeswalker they control\.?$/i);
  if(perOpponentAttacking){const token=parseTokenSpec(perOpponentAttacking[1]);if(token)return [{...token,attacking:true,tapped:true,perOpponent:true,raw:wholeText}];}
  const plainAttacking=wholeText.match(/^(create .+? tokens?(?: with .+?)?) that(?:'s| are) tapped and attacking\.?$/i);
  if(plainAttacking){const token=parseTokenSpec(plainAttacking[1]);if(token)return [{...token,attacking:true,tapped:true,raw:wholeText}];}
  const attackingGrant=wholeText.match(/^(create .+? tokens?(?: with .+?)?) that(?:'s| are) (tapped and )?attacking\. Then attacking creatures gain menace until end of turn\.?$/i);
  if(attackingGrant){
    const token=parseTokenSpec(attackingGrant[1]);
    if(token)return [{...token,attacking:true,tapped:!!attackingGrant[2],raw:attackingGrant[0]},
      {kind:'grantAttacking',keywords:['menace'],raw:'Attacking creatures gain menace until end of turn.'}];
  }
  const damageGrant=wholeText.match(/^until end of turn, permanents your opponents control gain ["“]When this permanent deals damage to the player who cast ([^"”]+?), sacrifice this permanent\. You lose (\d+) life\.["”]\.?$/i);
  if(damageGrant)return [{kind:'grantDamageSacrifice',lifeLoss:Number(damageGrant[2]),raw:wholeText}];
  if(/^exile up to one target creature card from an opponent's graveyard\. If you do, create a token that's a copy of this creature\.?$/i.test(wholeText))
    return [{kind:'exileGraveyardCopySelf',raw:wholeText}];
  if(/^destroy up to one other target creature with the same name as this creature\.?$/i.test(wholeText))
    return [{kind:'destroySameName',raw:wholeText}];
  const archiveReturn=archiveReturnEffect(wholeText);if(archiveReturn)return [archiveReturn];
  if(/^each opponent draws a card, then you draw a card for each opponent who drew a card this way\.?$/i.test(wholeText))
    return [{kind:'opponentsDrawThenSelf',raw:wholeText}];
  const lookChoose=wholeText.match(/^look at the top (one|two|three|four|five|\d+) cards? of your library\. Put one of them into your hand and the rest into your graveyard\.?$/i);
  if(lookChoose)return [{kind:'lookChooseGraveyard',amount:toCount(lookChoose[1]),raw:wholeText}];
  const millReanimate=wholeText.match(/^each player mills (one|two|three|four|five|\d+) cards?\. Then you put a creature card from a graveyard onto the battlefield under your control\.?$/i);
  if(millReanimate)return [{kind:'millThenReanimate',amount:toCount(millReanimate[1]),raw:wholeText}];
  if (LAUNCH_LINE.test(wholeText)) return [{kind:'fixedTargets',action:'grantAttackToken',types:['creature'],min:0,max:Number.MAX_SAFE_INTEGER,raw:wholeText}];
  const rummageUpTo=wholeText.match(/^discard up to (one|two|three|\d+) cards?, then draw that many cards\.?$/i);
  if(rummageUpTo)return [{kind:'rummageUpTo',max:toCount(rummageUpTo[1]),raw:wholeText}];
  const sacrificeReanimate=wholeText.match(/^sacrifice an? (artifact|creature|enchantment)\. If you do, return target \1 card from your graveyard to the battlefield\.?$/i);
  if(sacrificeReanimate)return [{kind:'sacrificeReanimate',cardType:sacrificeReanimate[1].toLowerCase(),raw:wholeText}];
  // EDHREC cluster 150 — Ugin, the Spirit Dragon's −10: the gain and the
  // draw, then up to seven permanent cards from the hand — the draw lands
  // before the put asks (the walk applies the atoms before it first).
  const uginTen=wholeText.match(new RegExp(`^you gain (\\d+) life, draw ${COUNT_RE} cards?, then put up to ${COUNT_RE} permanent cards from your hand onto the battlefield\\.?$`,'i'));
  if(uginTen&&Number.isInteger(toCount(uginTen[2]))&&Number.isInteger(toCount(uginTen[3])))
    return [{kind:'life',amount:Number(uginTen[1]),who:'you',raw:wholeText},{kind:'draw',amount:toCount(uginTen[2]),who:'you',raw:wholeText},
      {kind:'putFromHand',types:['permanent'],tapped:false,count:toCount(uginTen[3]),optional:true,raw:wholeText}];
  // EDHREC cluster 151 — the split searches (engine/splitSearch.js).
  const splitSearch=splitSearchAtomOf(wholeText);if(splitSearch)return [splitSearch];
  // EDHREC cluster 152 — Insurrection: every creature untapped, taken until
  // end of turn and hasty (the caster's own untapped and hasty too).
  if(/^untap all creatures and gain control of them until end of turn\. They gain haste until end of turn\.?$/i.test(wholeText))
    return [{kind:'threatenAll',filter:'creature',raw:wholeText}];
  // Bronze Bombshell's trigger: the non-owner who controls it sacrifices it;
  // if they do, it deals the damage to them.
  const bombshell=wholeText.match(/^that player sacrifices it\. If the player does, this creature deals (\d+) damage to the player\.?$/i);
  if(bombshell)return [{kind:'sacrificeSelfThenDamage',amount:Number(bombshell[1]),raw:wholeText}];
  // Gilded Drake: exchange control with up to one target creature an opponent
  // controls; no exchange, the Drake is sacrificed.
  if(/^exchange control of this creature and up to one target creature an opponent controls\. If you don't or can't make an exchange, sacrifice this creature\. This ability still resolves if its target becomes illegal\.?$/i.test(wholeText))
    return [{kind:'exchangeSelfWithTarget',target:'creature an opponent controls',optional:true,sacrificeIfNone:true,raw:wholeText}];
  // EDHREC cluster 151 — Old Stickfingers' cast trigger: reveal until X
  // creature cards, those to the graveyard, the rest to the bottom at random.
  if(/^reveal cards from the top of your library until you reveal X creature cards\. Put all creature cards revealed this way into your graveyard, then put the rest on the bottom of your library in a random order\.?$/i.test(wholeText))
    return [{kind:'revealUntilCount',matchType:'creature',amount:'X',xFrom:{kind:'ownX'},raw:wholeText}];
  // EDHREC cluster 149 — Maddening Cacophony: a printed mill, and the kicked
  // cast's "instead" — every opponent's library halved (the millPlayers
  // atom carries both; the emitter reads the cast's kicker).
  const kickedHalfMill=wholeText.match(new RegExp(`^each opponent mills ${COUNT_RE} cards?\\. If this spell was kicked, instead each opponent mills half their library, rounded (up|down)\\.?$`,'i'));
  if(kickedHalfMill&&typeof toCount(kickedHalfMill[1])==='number')
    return [{kind:'millPlayers',who:'opponent',scope:'each',amount:toCount(kickedHalfMill[1]),
      kickedInstead:{amount:'X',xFrom:{kind:'half',of:{kind:'librarySize'},round:kickedHalfMill[2].toLowerCase()}},raw:wholeText}];
  // EDHREC cluster 149 — Peer into the Abyss: Sign in Blood's shape with both
  // amounts halved off the chosen player, rounded up each time.
  if(/^target player draws cards equal to half the number of cards in their library and loses half their life\. Round up each time\.?$/i.test(wholeText))
    return [{kind:'targetPlayerDrawLose',draw:'halfLibrary',lose:'halfLife',round:'up',raw:wholeText}];
  // The Beamtown Bullies — the opponent whose turn it is takes the card, with
  // its riders; the player target restricts WHEN it may be activated.
  const opponentReanimate=opponentReanimateAtomOf(wholeText);
  if(opponentReanimate)return [{kind:'activationCondition',condition:{kind:'activeOpponentTarget'}},opponentReanimate];
  const emblem=parseAnthemEmblem(wholeText);if(emblem)return [emblem];
  // EDHREC cluster 145 — Hit the Mother Lode: discover 10 and its Treasures.
  const lode=discoverWithTreasuresOf(wholeText);if(lode)return [{...lode,raw:wholeText}];
  // EDHREC cluster 144 — "X if your life total is greater than your starting
  // life total. Otherwise, Y." (Cosmos Elixir): one condition, two branches.
  const startingBranch=wholeText.match(/^(.+?) if your life total is greater than your starting life total\. Otherwise, (.+?)\.?$/i);
  if(startingBranch){
    const then=parseSentence(startingBranch[1].trim()),otherwise=parseSentence(startingBranch[2].trim());
    if(then.length&&otherwise.length&&![...then,...otherwise].some(a=>a.kind==='unparsed'))
      return [{kind:'conditional',condition:{kind:'lifeOverStarting',over:1},then,otherwise,raw:wholeText}];
  }
  if(/^you get an emblem with "Whenever an artifact is put into your graveyard from the battlefield, return that card to the battlefield at the beginning of the next end step\."$/i.test(wholeText))return [{kind:'artifactReturnEmblem',raw:wholeText}];
  const controlLock=wholeText.match(/^choose target ([\w-]+) or (artifact|enchantment|creature|land|planeswalker) an opponent controls\. For as long as this creature remains on the battlefield, gain control of that permanent, it loses all abilities, and it can't attack or block\.?$/i);
  if(controlLock)return [{kind:'linkedControlLock',creatureType:controlLock[1],cardType:controlLock[2].toLowerCase(),raw:wholeText}];
  const revealEntry=wholeText.match(/^reveal cards from the top of your library until you reveal an? (artifact|creature|enchantment|land|planeswalker) card\. Put that card onto the battlefield and the rest on the bottom of your library in a random order\. This (?:creature|artifact|permanent) deals damage to you equal to the number of cards revealed this way\.?$/i);
  if(revealEntry)return [{kind:'revealEntrySelfDamage',cardType:revealEntry[1].toLowerCase(),raw:wholeText}];
  const playerSequence=wholeText.match(/^target player draws (a|one|two|three|\d+) cards?\. Another target player creates (.+?)\.?$/i);
  if(playerSequence){
    const token=parseTokenSpec(`create ${playerSequence[2]}`);
    if(token)return [{kind:'playerSequence',steps:[{kind:'draw',amount:toCount(playerSequence[1])},token],raw:wholeText}];
  }
  // EDHREC cluster 112 — Breach the Multiverse: "Each player mills ten cards.
  // For each player, choose a creature or planeswalker card in that player's
  // graveyard. Put those cards onto the battlefield under your control. Then
  // each creature you control becomes a Phyrexian in addition to its other
  // types." The mill-then-reanimate rung (Extract from Darkness), per player:
  // one pick from EACH graveyard, a type added for good to the caster's
  // creatures afterwards.
  const breach=wholeText.match(/^each player mills (one|two|three|four|five|six|seven|eight|nine|ten|\d+) cards?\. For each player, choose a (creature|creature or planeswalker) card in that player['’]s graveyard\. Put those cards onto the battlefield under your control\.(?: Then each creature you control becomes an? ([A-Z][\w-]*) in addition to its other types\.)?$/i);
  if(breach&&toCount(breach[1])!==null)return [{kind:'millThenReanimate',amount:toCount(breach[1]),perPlayer:true,
    types:/planeswalker/i.test(breach[2])?['creature','planeswalker']:['creature'],...(breach[3]?{addTypes:[breach[3]]}:{}),raw:wholeText}];
  // EDHREC cluster 112 — Tempt with Discovery: the tempting offer. Read whole
  // and served by engine/temptingOffer.js: the caster's land, each opponent's
  // may, one more land for the caster per opponent who accepted.
  if(/^tempting offer [—–-] search your library for a land card and put it onto the battlefield\. Each opponent may search their library for a land card and put it onto the battlefield\. For each opponent who searches a library this way, search your library for a land card and put it onto the battlefield\. Then each player who searched a library this way shuffles\.?$/i.test(wholeText))
    return [{kind:'temptingOfferSearch',filter:{types:['land']},destination:'battlefield',raw:wholeText}];
  // EDHREC cluster 111 — Ripples of Potential: "Proliferate, then choose any
  // number of permanents you control that had a counter put on them this way.
  // Those permanents phase out." Read whole: the phase-out is a second choice
  // over exactly the permanents the proliferate grew, so it rides the
  // proliferate atom as a flag the applier and its resumer read.
  if(/^proliferate, then choose any number of permanents you control that had a counter put on them this way\. Those permanents phase out\.?$/i.test(wholeText))
    return [{kind:'proliferate',phaseOutProliferated:true,raw:wholeText}];
  // EDHREC cluster 111 — Promise of Loyalty: "Each player puts a vow counter
  // on a creature they control and sacrifices the rest. Each of those
  // creatures can't attack you or planeswalkers you control for as long as
  // it has a vow counter on it." The keep-sacrifice walk with keep 1: the
  // creature that stays gets the counter and a lock on attacking the caster
  // that lasts exactly as long as the counter does.
  const vow=wholeText.match(/^each player puts an? ([\w+/-]+) counter on a creature they control and sacrifices the rest\. Each of those creatures can['’]t attack you or planeswalkers you control for as long as it has an? \1 counter on it\.?$/i);
  if(vow)return [{kind:'keepSacrifice',keep:1,filter:'creature',counter:vow[1].toLowerCase(),attackLock:true,raw:wholeText}];
  // EDHREC cluster 108 — Midnight Clock's twelfth hour: "shuffle your hand and
  // graveyard into your library, then draw seven cards. Exile this artifact."
  // Read whole so the draw cannot land without the shuffle before it.
  const clockStrikes=wholeText.match(/^shuffle your hand and graveyard into your library, then draw (\w+) cards?\. Exile (?:this artifact|~)\.?$/i);
  if(clockStrikes&&toCount(clockStrikes[1])!==null)return [{kind:'shuffleZonesIntoLibrary',zones:['hand','graveyard'],raw:wholeText},
    {kind:'draw',who:'you',amount:toCount(clockStrikes[1]),raw:wholeText},{kind:'exileSelfPermanent',raw:wholeText}];
  const passRoll=wholeText.match(/^roll a d(\d+) and create a number of (.+?) tokens equal to the result\. The player to your (right|left) gains control of this artifact\.?$/i);
  if(passRoll){
    const token=parseTokenSpec(`create a ${passRoll[2]} token`);
    if(token)return [{kind:'rollTokensPass',sides:Number(passRoll[1]),token,direction:passRoll[3].toLowerCase(),raw:wholeText}];
  }
  const playerTokens=wholeText.match(/^target (opponent|player) creates (.+?)\.?$/i);
  if(playerTokens){
    const token=parseTokenSpec(`create ${playerTokens[2]}`);
    if(token)return [{kind:'targetPlayerTokens',opponentOnly:playerTokens[1].toLowerCase()==='opponent',token,raw:wholeText}];
  }
  // EDHREC — the fight spells (Bridgeworks Battle's pump-then-fight, Prey
  // Upon's bare fight) and the target-power sweep (Chandra's Ignition) are
  // rung-only shapes served by engine/fight.js: two announced targets with
  // DIFFERENT specs for the fight (the second "up to one"), one own-side
  // target whose live power sizes the sweep. Read WHOLE so the pump can never
  // land without its fight, or the fight without its pump.
  const fightPump=wholeText.match(/^target creature you control gets \+(\d+)\/\+(\d+) until end of turn\. It fights (up to one )?target creature (you don'?t control|an opponent controls)\.?$/i);
  if(fightPump)return [{kind:'fightPump',targets:['creature you control',`creature ${fightPump[4].toLowerCase().replace(/’/g,"'")}`],
    power:Number(fightPump[1]),toughness:Number(fightPump[2]),secondOptional:!!fightPump[3],raw:wholeText}];
  // EDHREC cluster 125 — and "fights another target creature" (Ulvenwald
  // Tracker): any other creature, the distinctness the sequenced targets keep.
  const fightSpell=wholeText.match(/^target creature you control fights (up to one )?(?:another )?target creature(?: (you don'?t control|an opponent controls))?\.?$/i);
  if(fightSpell)return [{kind:'fightPump',targets:['creature you control',fightSpell[2]?`creature ${fightSpell[2].toLowerCase().replace(/’/g,"'")}`:'creature'],
    power:0,toughness:0,secondOptional:!!fightSpell[1],raw:wholeText}];
  if(/^target creature you control deals damage equal to its power to each other creature and each opponent\.?$/i.test(wholeText))
    return [{kind:'targetPowerSweep',target:'creature you control',raw:wholeText}];
  // EDHREC cluster 125 — Ezuri's Predation: "For each creature your opponents
  // control, create a 4/4 green Phyrexian Beast creature token. Each of those
  // tokens fights a different one of those creatures." Rung-only (fight.js).
  const predation=wholeText.match(/^for each creature your opponents control, (create an? .+? creature token)\. each of those tokens fights a different one of those creatures\.?$/i);
  if(predation){const token=parseTokenSpec(predation[1]);if(token&&token.amount===1)return [{kind:'tokensFightOpponents',token,raw:wholeText}];}
  // EDHREC cluster 125 — the one-sided "bite": "Target creature you control
  // deals damage equal to its power to target creature [or planeswalker] you
  // don't control" (Rabid Bite, Stump Stomp, Bite Down), with Ram Through's
  // trample excess and Infectious Bite's trailing poison. The fight spell's
  // shape with `oneSided`: only the first target deals damage (fight.js).
  const bite=wholeText.match(/^target creature you control deals damage equal to its power to (up to one )?target (creature or planeswalker|creature|planeswalker) (you don'?t control|an opponent controls)(?:\.\s+(.+?))?\.?$/i);
  if(bite){
    const tail=(bite[4]||'').trim();
    const trampleExcess=/^if the creature you control has trample, excess damage is dealt to that creature'?s controller instead$/i.test(tail);
    const after=tail&&!trampleExcess?parseEffectAtoms(tail):[];
    if(!after.some(a=>a.kind==='unparsed'))return [{kind:'fightPump',oneSided:true,
      targets:['creature you control',`${bite[2].toLowerCase()} ${bite[3].toLowerCase().replace(/’/g,"'")}`],
      power:0,toughness:0,secondOptional:!!bite[1],...(trampleExcess?{trampleExcess:true}:{}),...(after.length?{after}:{}),raw:wholeText}];
  }
  // EDHREC — imprint from hand (Chrome Mox, Isochron Scepter): "you may exile a
  // <filter> card from your hand" as a trigger effect, and the Scepter's copy
  // window. Both rung-only (engine/imprintHand.js); the filter rides the atom.
  const imprintHand=wholeText.match(/^you may exile (?:a|an) (nonartifact, nonland card|(?:instant|sorcery|creature|artifact|enchantment|planeswalker|land) card(?: with mana value (\d+) or less)?) from your hand\.?$/i);
  if(imprintHand){
    const filter=/^nonartifact, nonland/i.test(imprintHand[1])?{excludeTypes:['artifact','land']}
      :{types:[imprintHand[1].split(' ')[0].toLowerCase()],...(imprintHand[2]?{mvMax:Number(imprintHand[2])}:{})};
    return [{kind:'imprintFromHand',optional:true,filter,raw:wholeText}];
  }
  if(/^you may copy the exiled card\. If you do, you may cast the copy without paying its mana cost\.?$/i.test(wholeText))
    return [{kind:'imprintCopyCast',raw:wholeText}];
  // EDHREC cluster 127 — Dauthi Voidwalker's "Choose an exiled card an
  // opponent owns with a void counter on it. You may play it this turn without
  // paying its mana cost." (engine/voidPlay.js).
  {const voidPlay=VOID_PLAY_EFFECT.exec(wholeText);if(voidPlay)return [{kind:'voidPlay',counter:voidPlay[1].toLowerCase(),raw:wholeText}];}
  // EDHREC cluster 128 — Kozilek, the Great Distortion's "if you have fewer
  // than seven cards in hand, draw cards equal to the difference", and Hydroid
  // Krasis's "you gain half X life and draw half X cards. Round down each
  // time." (X is the cast spell's, read off the spell the trigger belongs to).
  {const upTo=wholeText.match(/^if you have fewer than (\w+) cards in hand, draw cards equal to the difference\.?$/i);
   if(upTo&&toCount(upTo[1])!==null)return [{kind:'drawToHandSize',size:toCount(upTo[1]),raw:wholeText}];}
  if(/^you gain half x life and draw half x cards\. round down each time\.?$/i.test(wholeText))return [{kind:'halfXGainDraw',round:'down',raw:wholeText}];
  // EDHREC — the reanimation Aura's entry (Animate Dead) and the shared
  // leave-sacrifice (Animate Dead, Necromancy); engine/reanimationAura.js.
  if(/^if it'?s on the battlefield, it loses ["“]enchant creature card in a graveyard["”] and gains ["“]enchant creature put onto the battlefield with this aura\.?["”]\.? return enchanted creature card to the battlefield under your control and attach this aura to it\.?$/i.test(wholeText))
    return [{kind:'graveyardAuraReturn',raw:wholeText}];
  if(/^that creature'?s controller sacrifices it\.?$/i.test(wholeText))return [{kind:'sacrificeAttachedCreature',raw:wholeText}];
  const destroyUnlessType=wholeText.match(/^destroy target (attacking creature|creature)\. If that creature is an? ([\w-]+), exile it instead\.?$/i);
  if(destroyUnlessType)return [{kind:'destroyOrExileType',target:destroyUnlessType[1].toLowerCase(),exileType:destroyUnlessType[2],raw:wholeText}];
  if(/^destroy target creature\. Its controller loses life equal to its power plus its toughness\.?$/i.test(wholeText))
    return [{kind:'destroyAndLoseStats',target:'creature',raw:wholeText}];
  if(/^gain control of all artifacts that player controls\.?$/i.test(wholeText))return [{kind:'gainDamagedPlayerArtifacts',raw:wholeText}];
  const groupedReturn = wholeText.match(/^return (up to one target (?:artifact|enchantment|instant|sorcery|planeswalker|creature|land) card(?:, (?:and )?up to one target (?:artifact|enchantment|instant|sorcery|planeswalker|creature|land) card)+) from your graveyard to your hand\.?$/i);
  if (groupedReturn) return [{kind:'groupedGraveyardReturn',types:[...groupedReturn[1].matchAll(/target (\w+) card/gi)].map(m=>m[1].toLowerCase()),raw:wholeText}];
  // EDHREC cluster 109 — "Return up to three target land cards from your
  // graveyard to your hand" (Life from the Loam): the grouped return with
  // one group per card, all of one type, and DISTINCT objects — the same
  // card cannot fill two groups the way a multitype card fills two typed ones.
  // EDHREC cluster 113 — Dawn: "Return all creature cards with power 2 or less
  // from your graveyard to your hand." Every matching card, read live when
  // the mutation applies; the power ceiling reads the printed power.
  const allToHand = wholeText.match(/^return all (creature|artifact|enchantment|instant|sorcery|land|planeswalker) cards(?: with power (\d+) or less)? from your graveyard to your hand\.?$/i);
  if (allToHand) return [{ kind: 'graveyardToHandAll', cardType: allToHand[1].toLowerCase(), ...(allToHand[2] != null ? { powerMax: Number(allToHand[2]) } : {}), raw: wholeText }];
  const countedReturn = wholeText.match(/^return up to (two|three|four) target (artifact|enchantment|instant|sorcery|planeswalker|creature|land) cards from your graveyard to your hand\.?$/i);
  if (countedReturn) return [{kind:'groupedGraveyardReturn',types:Array(toCount(countedReturn[1])).fill(countedReturn[2].toLowerCase()),distinct:true,raw:wholeText}];
  // EDHREC cluster 109 — Agadeem's Awakening: "Return from your graveyard to
  // the battlefield any number of target creature cards that each have a
  // different mana value X or less." A graveyard X session on the cast flow
  // (engine/graveyardVariable.js): X first, then up to X+1 creature cards of
  // distinct mana values; the rung returns those still there.
  if (/^return from your graveyard to the battlefield any number of target creature cards that each have a different mana value X or less\.?$/i.test(wholeText))
    return [{kind:'graveyardVariableReturn',types:['creature'],mvMax:'X',distinctManaValues:true,raw:wholeText}];
  // EDHREC cluster 109 — Conduit of Worlds: Emry's cast window with two
  // riders — the window opens only if no spell was cast this turn, and using
  // it locks the seat out of further casts this turn.
  // (The activated compile hands the timing sentence through; it is hoisted after.)
  const conduitWindow = wholeText.match(/^choose target (nonland permanent|permanent|artifact|creature|enchantment|planeswalker) card in your graveyard\. If you haven['’]t cast a spell this turn, you may cast that card\. If you do, you can['’]t cast additional spells this turn\.?(\s*Activate only as a sorcery\.?)?$/i);
  if (conduitWindow) return [{kind:'chooseGraveyardCard',filterTypes:[conduitWindow[1].toLowerCase()],raw:wholeText},
    {kind:'playExiledWindow',duration:'endOfTurn',verb:'cast',free:false,onlyIfNoSpellsCastThisTurn:true,lockCastsAfter:true,raw:wholeText},
    ...(conduitWindow[2]?[{kind:'activationTiming',timing:'sorcery',raw:conduitWindow[2].trim()}]:[])];
  const targetAnimation=wholeText.match(/^target (land(?: you control)?) becomes an? (X|\d+)\/(X|\d+) ([A-Z][\w-]*) creature with (.+?) until end of turn(?:, where X is (.+?))?\. It'?s still a land\.?$/i);
  if(targetAnimation){
    const grant=parseKeywordList(targetAnimation[5]),variable=/X/i.test(targetAnimation[2]+targetAnimation[3]);
    const xFrom=variable&&targetAnimation[6]?parseXDescriptor(targetAnimation[6]):null;
    const subtype=CREATURE_TYPES.find(type=>type.toLowerCase()===targetAnimation[4].toLowerCase());
    if(!subtype||!grant||grant.protection.length||variable&&!xFrom||!variable&&targetAnimation[6])return [{kind:'unparsed',raw:wholeText}];
    return [{kind:'targetAnimation',target:targetAnimation[1].toLowerCase(),
      power:/^X$/i.test(targetAnimation[2])?'X':Number(targetAnimation[2]),
      toughness:/^X$/i.test(targetAnimation[3])?'X':Number(targetAnimation[3]),xFrom,
      subtypes:[subtype],keywords:grant.keywords,raw:wholeText}];
  }
  const typeGrant=wholeText.match(/^target (nonland permanent|permanent|creature) becomes an artifact in addition to its other types until end of turn\.?$/i);
  if(typeGrant)return [{kind:'targetTypeGrant',target:typeGrant[1].toLowerCase(),addTypes:['Artifact'],raw:wholeText}];
  const massCharacteristics=wholeText.match(/^until end of turn, creatures you control have base power and toughness (X|\d+)\/\1 and gain all creature types\.?$/i);
  if(massCharacteristics)return [{kind:'massCharacteristics',power:/^X$/i.test(massCharacteristics[1])?'X':Number(massCharacteristics[1]),
    xFrom:{kind:'activationX'},allCreatureTypes:true,raw:wholeText}];
  const counterGrant=wholeText.match(/^put (a|an|one|two|three|four|\d+) ([\w+/-]+) counters? on each creature you control\. Those creatures gain (.+?) until end of turn\.?$/i);
  if(counterGrant){const grant=parseKeywordList(counterGrant[3]);return grant?[{kind:'massGrant',keywords:grant.keywords,protection:grant.protection,
    counters:{type:counterGrant[2],amount:toCount(counterGrant[1])},raw:wholeText}]:[{kind:'unparsed',raw:wholeText}];}
  const millSelection=parseMillSelection(wholeText);
  if(millSelection)return [{...millSelection,raw:wholeText}];
  const librarySelection=parseLibrarySelection(wholeText);
  if(librarySelection)return [{...librarySelection,raw:wholeText}];
  const revealPiles = wholeText.match(/^reveal the top (one|two|three|four|five|six|\d+) cards? of your library\. An opponent separates those cards into two piles\. Put one pile into your hand and the other into your graveyard\.?$/i);
  if (revealPiles) return [{kind:'revealPiles',amount:toCount(revealPiles[1]),raw:wholeText}];
  const opponentImpulse = wholeText.match(/^exile the top (one|two|three|four|five|six|\d+) cards? of target opponent's library\. Choose one of them\. Until the end of your next turn, you may play that card, and you may spend mana as though it were mana of any color to cast it\.?$/i);
  if (opponentImpulse) return [{kind:'impulseOpponentChoice',amount:toCount(opponentImpulse[1]),raw:wholeText}];
  if (/^look at the top card of your library\. If it's a creature card of the chosen type, you may reveal it and put it into your hand\.?$/i.test(wholeText))
    return [{ kind: 'lookTopChosenCreature', raw: wholeText }];
  if (/^you may reveal cards from the top of your library until you reveal a creature card that shares a creature type with it\. Put that card into your hand and the rest on the bottom of your library in a random order\.?$/i.test(wholeText))
    return [{kind:'revealSharedCreatureType',raw:wholeText}];
  if (/^choose a creature type\. Reveal cards from the top of your library until you reveal X creature cards of the chosen type, where X is the number of creatures you control of that type\. Put those cards onto the battlefield, then shuffle the rest of the revealed cards into your library\.?$/i.test(wholeText))
    return [{kind:'kindredSummons',raw:wholeText}];
  const sacrificeDamage = wholeText.match(/^(?:it|this creature|[\w ,'’-]+) deals (\d+) damage to target opponent unless that player sacrifices a creature(?: of their choice)?\.?$/i);
  if (sacrificeDamage) return [{kind:'damageUnlessSacrifice',target:'opponent',amount:Number(sacrificeDamage[1]),raw:wholeText}];
  if (/^starting with you, each player may choose an artifact or enchantment you don't control\. Destroy each permanent chosen this way\.?$/i.test(wholeText))
    return [{kind:'purification',raw:wholeText}];
  if (/^each opponent reveals cards from the top of their library until they reveal a land card, then puts those cards into their graveyard\.?$/i.test(wholeText))
    return [{kind:'revealUntilLandToGraveyard',raw:wholeText}];
  if (/^destroy target creature with mana value less than or equal to the number of cards in its controller's graveyard\.?$/i.test(wholeText)) return [{kind:'destroy',target:'creature',controllerGraveyardCap:true,raw:wholeText}];
  if (/^you may discard all the cards in your hand\. If you do, draw that many cards\.?$/i.test(wholeText)) return [{kind:'handRenewal',audience:'own',draw:'discarded',raw:wholeText}];
  if (/^each player may discard their hand and draw seven cards\.?$/i.test(wholeText)) return [{kind:'handRenewal',audience:'all',draw:7,raw:wholeText}];
  // EDHREC — Wheel of Fortune: the MANDATORY whole-table renewal; nobody is asked.
  // EDHREC cluster 106 — Last March of the Ents: a draw sized by the
  // greatest toughness (or power) among the caster's creatures, then any
  // number of creature cards from the now-larger hand onto the battlefield.
  // Two atoms; the put rung applies the draw first, then asks (resolution.js).
  { const march = wholeText.match(/^draw cards equal to the greatest (power|toughness) among creatures you control, then put any number of creature cards from your hand onto the battlefield\.?$/i);
    if (march) return [
      { kind: 'draw', who: 'you', variable: march[1].toLowerCase() === 'power' ? 'greatestPower' : 'greatestToughness', filter: null, raw: wholeText },
      { kind: 'putFromHand', types: ['creature'], tapped: false, count: 'any', raw: wholeText }
    ]; }
  { const wheel = wholeText.match(/^each player discards (?:their|his or her) hand, then draws (\w+) cards?\.?$/i);
    if (wheel && Number.isFinite(toCount(wheel[1]))) return [{kind:'handRenewal',audience:'all',draw:toCount(wheel[1]),mandatory:true,raw:wholeText}]; }
  if (/^create a token that's a copy of target creature card in your graveyard, except it's an artifact in addition to its other types\. It gains haste\. Sacrifice it at the beginning of the next end step\.?$/i.test(wholeText)) return [{ kind:'graveyardTokenCopy', audience:'own', artifact:true, haste:true, delayedAction:'sacrifice', raw:wholeText }];
  if(/^add X mana in any combination of colors, where X is the total power of attacking creatures\. Spend this mana only to cast spells\. Until end of turn, you don'?t lose this mana as steps and phases end\.?$/i.test(wholeText)) return [{kind:'attackersMana',raw:wholeText}];
  if(/^add X mana in any combination of colors, where X is the greatest power among creatures you control\.?$/i.test(wholeText))
    return [{kind:'mana',variable:'greatestCreaturePower',raw:wholeText}];
  if(/^add one mana of any type that a land you control could produce\.(?: If this creature has a \+1\/\+1 counter on it, add three mana of that type instead\.)?$/i.test(wholeText))
    return [{kind:'mana',reflectsLands:true,raw:wholeText}];
  const retainedMana=wholeText.match(/^add ((?:\{[WUBRGC]\})+)\. Until end of turn, you don'?t lose this mana as steps and phases end\.?$/i);
  if(retainedMana)return [{kind:'mana',produces:retainedMana[1],retainThroughTurn:true,raw:wholeText}];
  const ritualCount=wholeText.match(/^add ((?:\{[WUBRGC]\})+), then add (\{[WUBRGC]\}) for each (.+?)\.?$/i);
  if(ritualCount){const count=parseCountPhrase(ritualCount[3]);return count
    ? [{kind:'mana',produces:ritualCount[1],raw:wholeText},{kind:'mana',produces:ritualCount[2],variable:ritualCount[3],xFrom:count,raw:wholeText}]
    : [{kind:'unparsed',raw:wholeText}];}
  const turnMana=wholeText.match(/^until end of turn, whenever a player taps an? (Island|Swamp|Forest|Mountain|Plains|land|permanent) for mana, that player adds an additional ((?:\{[WUBRGC]\})+)\.?$/i);
  if(turnMana)return [{kind:'temporaryManaBonus',subject:turnMana[1].toLowerCase(),produces:turnMana[2],raw:wholeText}];
  if(/^add X mana in any combination of colors\. Spend this mana only to cast Dragon spells or activate abilities of Dragons\.?$/i.test(wholeText))
    return [{kind:'mana',counterPayment:true,variable:'chosenCounters',restriction:{raw:'Dragon spells or activated abilities of Dragons',dragonSpellsOrAbilities:true},raw:wholeText}];
  const combinedMana=wholeText.match(/^add (one|two|three|four|five|six|\d+) mana in any combination of colors\.?$/i);
  if(combinedMana)return [{kind:'mana',anyCombination:toCount(combinedMana[1]),raw:wholeText}];
  if (/^exile target artifact or enchantment\. If you cast this spell during your main phase, you may exile up to one other target artifact or enchantment\.?$/i.test(wholeText)) return [{kind:'fixedTargets',action:'exile',types:['artifact','enchantment'],min:1,max:2,ownMainBonus:true,raw:wholeText}];
  if (/^exile target instant or sorcery card from a graveyard and copy it\. You may cast the copy without paying its mana cost\.?$/i.test(wholeText)) return [{kind:'graveyardSpell',action:'copyCast',audience:'any',raw:wholeText}];
  // EDHREC cluster 67 — Mizzix's Mastery: the same copy-cast from the caster's
  // OWN graveyard, its self-exile printed in the same line (`exileSelf`), and
  // an overload that makes "target" "each" (overloadEffects).
  const mizzix = wholeText.match(/^exile target card that'?s an instant or sorcery from your graveyard\. for each card exiled this way, copy it,? and you may cast the copy without paying its mana cost\.(?: exile ([^.]+)\.)?$/i);
  if (mizzix) return [{kind:'graveyardSpell',action:'copyCast',audience:'own',...(mizzix[1]?{exileSelf:true}:{}),raw:wholeText}];
  // EDHREC cluster 67 — Chain of Vapor, read whole: the "may sacrifice"
  // sentence would otherwise reach the generic may-handler first. Three atoms,
  // the trio engine/copyRiders.js reads (chainCopySpellShape).
  const chain = wholeText.match(/^return target (nonland permanent) to its owner'?s hand\. then that permanent'?s controller may sacrifice a land of their choice\. if the player does, they may copy this spell and may choose a new target for that copy\.?$/i);
  if (chain) return [{kind:'bounce',target:chain[1].toLowerCase(),raw:`Return target ${chain[1]} to its owner's hand`},
    {kind:'chainSacrifice',who:'targetController',what:'land',raw:wholeText},{kind:'chainCopy',mayRetarget:true,raw:wholeText}];
  if (/^exile target instant or sorcery card from an opponent'?s graveyard\. you may cast it this turn, and mana of any type can be spent to cast that spell\. if that spell would be put into a graveyard, exile it instead\.?$/i.test(wholeText)) return [{kind:'graveyardSpell',action:'borrowExile',audience:'opponent',raw:wholeText}];
  // EDHREC cluster 133 — the flashback grants. Snapcaster Mage's entry and
  // the Flashback instant: one target card of the caster's own; Past in
  // Flames: every instant and sorcery card there as it resolves (CR 611.2c).
  if (/^target instant or sorcery card in your graveyard gains flashback until end of turn\. the flashback cost is equal to its mana cost\.?$/i.test(wholeText))
    return [{kind:'graveyardSpell',action:'grantFlashback',audience:'own',raw:wholeText}];
  if (/^each instant and sorcery card in your graveyard gains flashback until end of turn\. the flashback cost is equal to its mana cost\.?$/i.test(wholeText))
    return [{kind:'grantFlashbackAll',raw:wholeText}];
  // EDHREC cluster 133 — Torrential Gearhulk: a free cast of the caster's own
  // instant, exiled only in place of the graveyard (a bounce still goes home).
  const gearhulk = wholeText.match(/^(?:you may )?cast target (instant|instant or sorcery) card from your graveyard without paying its mana cost\. if that spell would be put into your graveyard, exile it instead\.?$/i);
  if (gearhulk) return [{kind:'graveyardSpell',action:'cast',audience:'own',types:gearhulk[1].toLowerCase().split(/\s+or\s+/),exileIfGraveyard:true,raw:wholeText}];
  if (/^return all artifact cards from your graveyard to the battlefield\. They gain haste until end of turn\.?$/i.test(wholeText)) return [{kind:'returnAllArtifacts',haste:true,raw:wholeText}];
  // EDHREC cluster 64 — the symmetric mass reanimation. "Each player returns
  // all creature cards from their graveyard" (Twilight's Call; Balthor with a
  // colour pair) is every seat's own pile under its own control; "each
  // creature card with mana value X or less" (Rally the Ancestors) caps the
  // pile by the spell's X and its next sentence exiles the returned objects
  // at the caster's next upkeep; Thrilling Encore takes only the creatures
  // that reached a graveyard from the battlefield this turn; Living Death is
  // the three-step swap, one applier.
  if(/^each player exiles all creature cards from their graveyard, then sacrifices all creatures they control, then puts all cards they exiled this way onto the battlefield\.?$/i.test(wholeText))
    return [{kind:'livingDeath',raw:wholeText}];
  // EDHREC cluster 65 — Approach of the Second Sun, read whole: the win on
  // the second cast from hand, else the tuck seventh from the top and the life.
  const secondSun = wholeText.match(/^if this spell was cast from your hand and you['’]ve cast another spell named (.+?) this game, you win the game\. otherwise, put \1 into its owner['’]s library seventh from the top and you gain (\d+) life\.?$/i);
  if (secondSun) return [{ kind: 'secondSunApproach', name: secondSun[1], depth: 7, life: Number(secondSun[2]), raw: wholeText }];
  if(/^each player returns all creature cards from their graveyard to the battlefield\.?$/i.test(wholeText))
    return [{kind:'returnAllGraveyard',cardType:'creature',each:true,raw:wholeText}];
  const eachColored=wholeText.match(/^each player returns all (white|blue|black|red|green) and all (white|blue|black|red|green) creature cards from their graveyard to the battlefield\.?$/i);
  if(eachColored){const letter={white:'W',blue:'U',black:'B',red:'R',green:'G'};
    return [{kind:'returnAllGraveyard',cardType:'creature',each:true,colors:[letter[eachColored[1].toLowerCase()],letter[eachColored[2].toLowerCase()]],raw:wholeText}];}
  if(/^put onto the battlefield under your control all creature cards in all graveyards that were put there from the battlefield this turn\.?$/i.test(wholeText))
    return [{kind:'returnAllGraveyard',cardType:'creature',from:'all',diedThisTurn:true,raw:wholeText}];
  const returnAll=wholeText.match(/^return all (land|creature|artifact) cards from your graveyard to the battlefield( tapped)?\.?$/i);
  if(returnAll)return [{kind:'returnAllGraveyard',cardType:returnAll[1].toLowerCase(),tapped:!!returnAll[2],raw:wholeText}];
  const takeGraves=wholeText.match(/^put all (creature|artifact) cards from all graveyards onto the battlefield under your control\.?$/i);
  if(takeGraves)return [{kind:'returnAllGraveyard',cardType:takeGraves[1].toLowerCase(),from:'all',raw:wholeText}];
  if (/^nonland permanents your opponents control lose indestructible until end of turn\.?$/i.test(wholeText)) return [{kind:'opponentIndestructibleLoss',raw:wholeText}];
  if (/^permanents your opponents control lose hexproof and indestructible until end of turn\.?$/i.test(wholeText)) return [{kind:'opponentKeywordLoss',keywords:['hexproof','indestructible'],raw:wholeText}];
  if (/^they lose life equal to its mana value\.?$/i.test(wholeText)) return [{ kind: 'subjectOwnerManaLoss', raw: wholeText }];
  if (/^each opponent loses X life, where X is the number of other attacking creatures\.?$/i.test(wholeText)) return [{ kind: 'otherAttackersLifeLoss', raw: wholeText }];
  if (/^draw two cards for each opponent who controls fewer creatures than you\.?$/i.test(wholeText)) return [{ kind: 'drawPerSmallerOpponent', amount: 2, raw: wholeText }];
  const counterMana = wholeText.match(/^add (\{[WUBRGC]\}) for each ([\w+-]+) counter on this (?:enchantment|artifact|permanent)\.?$/i);
  if (counterMana) return [{ kind: 'mana', produces: counterMana[1], counterType: counterMana[2].toLowerCase(), variable: `${counterMana[2]} counter on this permanent`, raw: wholeText }];
  if (/^if that creature was a Horror, return this card to its owner's hand\.?$/i.test(wholeText)) {
    return [{ kind: 'returnAuraAfterHostDies', subtype: 'Horror', raw: wholeText }];
  }
  if (/^create /i.test(wholeText)) {
    const parts = wholeText.replace(/\.$/, '').split(/,\s+(?:and\s+)?(?=(?:a|an|one|two|three|\d+)\s+\d+\/\d+)/i);
    if (parts.length > 1) {
      const tokens = parts.map((part, i) => parseTokenSpec(i ? `create ${part}` : part));
      if (tokens.every(Boolean)) return [{ kind: 'tokenGroup', tokens, raw: wholeText }];
    }
  }
  // EDHREC — "they" is the same seat as "that player": the event's actor
  // (Sheoldred's drawer; Massacre Wurm's dying creature's controller).
  if (/^(?:that player|they) loses? \d+ life\.?$/i.test(wholeText)) {
    return [{ kind: 'subjectControllerLifeLoss', amount: Number(wholeText.match(/\d+/)[0]), raw: wholeText }];
  }
  if (/^target player sacrifices a creature(?: of their choice)?\. you gain life equal to that creature's toughness\.?$/i.test(wholeText)) {
    return [{ kind: 'sacrificeGainToughness', target: 'player', raw: wholeText }];
  }
  if (/^each opponent exiles cards from the top of their library until they exile a nonland card\. you may cast any number of spells from among those nonland cards without paying their mana costs\.?$/i.test(wholeText)) {
    return [{ kind: 'opponentNonlandFreeCast', raw: wholeText }];
  }
  if (/^choose a creature type\. creatures that aren't of the chosen type get -3\/-3 until end of turn\.?$/i.test(wholeText)) {
    return [{ kind: 'chooseTypePump', scope: 'otherTypes', power: -3, toughness: -3, flags: [], raw: wholeText }];
  }
  if (/^choose a creature type\. creatures you control of the chosen type get \+1\/\+0 and gain indestructible until end of turn\.?$/i.test(wholeText)) {
    return [{ kind: 'chooseTypePump', scope: 'ownType', power: 1, toughness: 0, flags: ['indestructible'], raw: wholeText }];
  }
  // EDHREC — the same cast-time creature-type choice ahead of a MASS effect:
  // "Destroy all creatures that aren't of the chosen type" (Kindred
  // Dominance), "Return all creatures that aren't of the chosen type to their
  // owners' hands" (Raise the Palisade), "Draw a card for each permanent you
  // control of that type" (Distant Melody). Rung-only, like chooseTypePump:
  // the options are built on the live board at resolution and the human picks
  // from them; the AI takes the best-scored one (creatureTypeEffects.js).
  if (/^choose a creature type\. destroy all creatures that aren['’]t of the chosen type\.?$/i.test(wholeText)) {
    return [{ kind: 'chooseTypeEffect', effect: 'destroyOthers', raw: wholeText }];
  }
  if (/^choose a creature type\. return all creatures that aren['’]t of the chosen type to their owners['’] hands\.?$/i.test(wholeText)) {
    return [{ kind: 'chooseTypeEffect', effect: 'bounceOthers', raw: wholeText }];
  }
  if (/^choose a creature type\. draw a card for each permanent you control of that type\.?$/i.test(wholeText)) {
    return [{ kind: 'chooseTypeEffect', effect: 'drawPerOwn', raw: wholeText }];
  }
  if (/^exile target creature\. until the end of your next turn, you may cast that card and you may spend mana as though it were mana of any color to cast that spell\.?$/i.test(wholeText)) {
    return [{ kind: 'exileTarget', target: 'target creature', castWindow: { duration: 'endOfNextTurn', anyColor: true }, raw: wholeText }];
  }
  if (/^each player rolls a d20\. if one or more opponents had the highest result, (?:this creature|chaos dragon) can't attack those players or planeswalkers they control this combat\.?$/i.test(wholeText)) {
    return [{ kind: 'combatRollRestrictions', sides: 20, raw: wholeText }];
  }
  if (/^choose a colou?r\. add an amount of mana of that colou?r equal to your devotion to that colou?r\.?$/i.test(wholeText)) {
    return [{ kind: 'mana', anyColor: 1, variable: 'devotion', raw: wholeText }];
  }
  if (/^choose a colou?r\. add an amount of mana of that colou?r equal to the number of creatures you control of the chosen type\.?$/i.test(wholeText)) {
    return [{ kind: 'mana', anyColor: 1, variable: 'chosenTypeCount', raw: wholeText }];
  }
  // EDHREC — Sensei's Divining Top's tap: "Draw a card, then put this artifact
  // on top of its owner's library." Matched WHOLE ahead of the clause
  // splitter (which parts the sentence at "then" and refuses the self-move
  // half): one atom for the pair, because the self-move must follow the draw
  // and the source is the permanent whose ability this is.
  if (/^draw a card, then put this (?:artifact|creature|enchantment|land|permanent) on top of its owner['’]s library\.?$/i.test(wholeText)) {
    return [{ kind: 'drawThenSelfToTop', raw: wholeText }];
  }
  const sentences = String(right || '')
    // Reminder text in parentheses is never rules text.
    .replace(/\([^)]*\)/g, ' ')
    // EDHREC cluster 117 — and after a closing quote: `It gains haste and
    // "When this token dies, draw a card." Sacrifice it …` (Jaxis) is two
    // sentences, the first ending inside its quotation.
    .split(/(?<=\.)\s+|(?<=\.")\s+(?=[A-Z])/)
    .map(s => s.trim().replace(/\.$/, ''))
    .filter(Boolean);

  // EDHREC cluster 134 — a library dig (a head, its picks and its rest) is one
  // atom, folded before the sentences are read one by one.
  let atoms = foldLibraryDigs(sentences, { parseFilter: parseSearchFilter, parseX: parseXDescriptor })
    .flatMap(sentence => typeof sentence === 'string' ? parseSentence(sentence) : [sentence]);

  // EDHREC cluster 139 — a casualty count reads the ledger its own removal
  // wrote: it needs that removal EARLIER in this list, and a kind the late
  // emitter sizes. Anything else re-reads as unparsed here, so no acceptor
  // keyed on 'unparsed' can credit a count that would find no ledger.
  // EDHREC cluster 140 — "If the sacrificed creature was legendary, draw
  // three cards instead" (Nasty End) replaces the fixed draw before it.
  {
    const insteadAt = atoms.findIndex(a => a.kind === 'sacrificedLegendaryInstead');
    if (insteadAt !== -1) {
      const drawAt = insteadAt - 1, draw = atoms[drawAt];
      atoms = draw?.kind === 'draw' && Number.isFinite(draw.amount) && Number.isFinite(atoms[insteadAt].amount) && !draw.optional
        ? [...atoms.slice(0, drawAt), { ...draw, legendaryInstead: atoms[insteadAt].amount }, ...atoms.slice(insteadAt + 1)]
        : atoms;
      atoms = atoms.map(a => a.kind === 'sacrificedLegendaryInstead' ? { kind: 'unparsed', raw: a.raw } : a);
    }
  }
  // EDHREC cluster 139 — "If you sacrificed a creature this way, you may
  // return another permanent card …" rides the edict before it (Rise of the
  // Witch-king), so the ability keeps ONE effect the edict's walk serves; with
  // no edict before it the sentence is unparsed.
  {
    const riderAt = atoms.findIndex(a => a.kind === 'sacrificedReturnRider');
    if (riderAt !== -1) {
      const edictAt = riderAt - 1;
      atoms = atoms[edictAt]?.kind === 'keepSacrifice' && Number.isFinite(atoms[edictAt].sacrifice) && !atoms[edictAt].counter
        ? [...atoms.slice(0, edictAt), { ...atoms[edictAt], returnAfter: { types: atoms[riderAt].types, another: true, optional: true } }, ...atoms.slice(riderAt + 1)]
        : atoms;
      // A second rider (or one with no edict before it) is never folded.
      atoms = atoms.map(a => a.kind === 'sacrificedReturnRider' ? { kind: 'unparsed', raw: a.raw } : a);
    }
  }
  // A count nested in a condition's `then` is never late-emitted, so it
  // could only parse and then do nothing: refused with its condition. The
  // gift gate is flattened before emission and binds like a plain atom.
  const readsCasualties = a => CASUALTY_X_KINDS.has(a.xFrom?.kind) || a.kind === 'returnCasualty' ||
    (a.kind === 'giftGate' && (a.then || []).some(readsCasualties));
  const nestsCasualtyReader = a => a.kind !== 'giftGate' && Array.isArray(a.then) &&
    a.then.some(x => readsCasualties(x) || nestsCasualtyReader(x));
  if (atoms.some(a => readsCasualties(a) || nestsCasualtyReader(a))) {
    atoms = atoms.map((a, i) => nestsCasualtyReader(a) ? { kind: 'unparsed', raw: a.raw } : !readsCasualties(a) ? a
      : (!CASUALTY_X_KINDS.has(a.xFrom?.kind) || COUNT_SIZED_KINDS.has(a.kind)) && atoms.slice(0, i).some(w => CASUALTY_WRITER_KINDS.includes(w.kind))
        ? a : { kind: 'unparsed', raw: a.raw });
  }

  // EDHREC cluster 117 — the token riders with a bare pronoun. "It gains
  // haste." after a token copy is about the TOKEN (Orthion); so is "It gains
  // haste until end of turn." (Molten Duplication), which after any other
  // sentence keeps meaning the target or the trigger's subject. A bare rider
  // with no minting sentence before it (past other token riders) re-reads as
  // unparsed, for the reason the end-step rider below gives.
  if (atoms.some(a => (a.kind === 'lastTokenKeywords' && a.bare) || a.kind === 'grantHasteIt' || a.kind === 'grantKeywordsIt')) {
    const MINTS = ['token', 'tokenCopyOfTarget', 'tokenCopyOfHost', 'tokenCopyOfSubject', 'tokenCopyOfSelf', 'tokenCopyEachToken'];
    const RIDERS = ['lastTokenKeywords', 'lastTokenAtNextEndStep'];
    const afterMint = (i) => { let j = i - 1; while (j >= 0 && RIDERS.includes(atoms[j].kind)) j -= 1; return j >= 0 && MINTS.includes(atoms[j].kind); };
    atoms = atoms.map((a, i) => {
      if (a.kind === 'lastTokenKeywords' && a.bare) return afterMint(i) ? a : { kind: 'unparsed', raw: a.raw };
      if ((a.kind === 'grantHasteIt' || (a.kind === 'grantKeywordsIt' && !(a.protection || []).length && a.keywords?.length)) && afterMint(i))
        return { kind: 'lastTokenKeywords', keywords: a.kind === 'grantHasteIt' ? ['haste'] : a.keywords, untilEndOfTurn: true, raw: a.raw };
      return a;
    });
  }

  // 0.8.4 S16 — "Sacrifice it at the beginning of the next end step" is a
  // rider on the token the sentence before it minted (The Fire Crystal). With
  // no such partner it re-reads as unparsed HERE, for the reason E9b and Q4
  // below give: a rider that reaches the emitter alone leaks past every
  // acceptor keyed on 'unparsed' and half-serves the card. The partner may
  // sit behind another token rider ("That token gains haste").
  if (atoms.some(a => a.kind === 'lastTokenAtNextEndStep')) {
    const MINT_KINDS = ['token', 'tokenCopyOfTarget', 'tokenCopyOfHost', 'tokenCopyOfSubject', 'tokenCopyOfSelf', 'tokenCopyEachToken'];
    const RIDER_KINDS = ['lastTokenKeywords', 'lastTokenAtNextEndStep'];
    atoms = atoms.map((a, i) => {
      if (a.kind !== 'lastTokenAtNextEndStep') return a;
      let j = i - 1;
      while (j >= 0 && RIDER_KINDS.includes(atoms[j].kind)) j -= 1;
      return j >= 0 && MINT_KINDS.includes(atoms[j].kind) ? a : { kind: 'unparsed', raw: a.raw };
    });
  }
  // EDHREC cluster 59 — the put riders fold onto the putFromHand directly
  // before them ("That creature gains haste. Sacrifice the creature at the
  // beginning of the next end step."), one after the other; a rider with no
  // put before it re-reads as unparsed, as the token riders do.
  if (atoms.some(a => a.kind === 'putHasteRider' || a.kind === 'putDepartureRider')) {
    const folded = [];
    for (const a of atoms) {
      const partner = folded.length ? folded[folded.length - 1] : null;
      if (a.kind === 'putHasteRider' || a.kind === 'putDepartureRider') {
        if (partner?.kind === 'putFromHand') folded[folded.length - 1] = { ...partner, ...(a.kind === 'putHasteRider' ? { haste: true } : { departure: a.action }) };
        else folded.push({ kind: 'unparsed', raw: a.raw });
        continue;
      }
      folded.push(a);
    }
    atoms = folded;
  }

  // EDHREC cluster 61 — "At the beginning of that combat, untap all …" rides
  // the extraCombat before it (Moraug, World at War); "They gain … until end
  // of turn" rides an "untap all attacking creatures" (Najeela, Karlach) as
  // the attacking-creature grant. Either with no partner re-reads unparsed.
  // EDHREC cluster 64 — "Exile those creatures at the beginning of your next
  // upkeep" rides the mass return before it (Rally the Ancestors); alone it
  // has nothing to name and re-reads unparsed.
  if (atoms.some(a => a.kind === 'returnedDepartureRider')) {
    const folded = [];
    for (const a of atoms) {
      const partner = folded.length ? folded[folded.length - 1] : null;
      if (a.kind === 'returnedDepartureRider') {
        if (partner?.kind === 'returnAllGraveyard') folded[folded.length - 1] = { ...partner, departure: { action: a.action, at: a.at } };
        else folded.push({ kind: 'unparsed', raw: a.raw });
        continue;
      }
      folded.push(a);
    }
    atoms = folded;
  }
  // EDHREC cluster 63 — Legion Warboss's token rider folds onto the token
  // before it: haste until end of turn, and the token attacks this combat.
  if (atoms.some(a => a.kind === 'tokenHasteAttackRider')) {
    const folded = [];
    for (const a of atoms) {
      const partner = folded.length ? folded[folded.length - 1] : null;
      if (a.kind === 'tokenHasteAttackRider') {
        if (partner?.kind === 'token') folded[folded.length - 1] = { ...partner, grantedKeywords: [...(partner.grantedKeywords || []), 'haste'], temporaryKeywords: [...(partner.temporaryKeywords || []), 'haste'], mustAttackThisCombat: true };
        else folded.push({ kind: 'unparsed', raw: a.raw });
        continue;
      }
      folded.push(a);
    }
    atoms = folded;
  }
  // EDHREC cluster 130 — the Scion's quoted mana ability folds onto the token
  // before it; alone it names no token.
  if (atoms.some(a => a.kind === 'tokenQuotedRider')) {
    const folded = [];
    for (const a of atoms) {
      const partner = folded.length ? folded[folded.length - 1] : null;
      if (a.kind === 'tokenQuotedRider') {
        if (partner?.kind === 'token' && !partner.rulesText) folded[folded.length - 1] = { ...partner, rulesText: a.rulesText };
        else folded.push({ kind: 'unparsed', raw: a.raw });
        continue;
      }
      folded.push(a);
    }
    atoms = folded;
  }
  // EDHREC cluster 122 — the riders on "that turn" ride the extra turn before
  // them; alone they name no turn and re-read unparsed.
  if (atoms.some(a => a.kind === 'extraTurnLossRider' || a.kind === 'extraTurnSkipUntapRider')) {
    const folded = [];
    for (const a of atoms) {
      const partner = folded.length ? folded[folded.length - 1] : null;
      if (a.kind === 'extraTurnLossRider' || a.kind === 'extraTurnSkipUntapRider') {
        if (partner?.kind === 'extraTurn') folded[folded.length - 1] = { ...partner, ...(a.kind === 'extraTurnLossRider' ? { loseAtEndStep: true } : { skipUntap: true }) };
        else folded.push({ kind: 'unparsed', raw: a.raw });
        continue;
      }
      folded.push(a);
    }
    atoms = folded;
  }
  if (atoms.some(a => a.kind === 'combatUntapRider' || a.kind === 'theyGainRider')) {
    const folded = [];
    for (const a of atoms) {
      const partner = folded.length ? folded[folded.length - 1] : null;
      if (a.kind === 'combatUntapRider') {
        if (partner?.kind === 'extraCombat') folded[folded.length - 1] = { ...partner, untapAtCombat: a.filter };
        else folded.push({ kind: 'unparsed', raw: a.raw });
        continue;
      }
      if (a.kind === 'theyGainRider') {
        if (partner?.kind === 'untapAll' && partner.filter === 'attacking' && a.keywords.length) folded.push({ kind: 'grantAttacking', keywords: a.keywords, raw: a.raw });
        else folded.push({ kind: 'unparsed', raw: a.raw });
        continue;
      }
      folded.push(a);
    }
    atoms = folded;
  }

  // 0.8.4 S16 — "You may choose new targets for the copy" modifies the copy
  // the sentence before it made (Dualcaster Mage, Twincast, Reflections of
  // Littjara). Folded here for the same reason the kicker rider below is: a
  // rider that reached the emitter as its own atom would be an optional
  // nothing the may-gate rung held a question for, and a rider with no
  // partner would leak past every acceptor keyed on 'unparsed'.
  if (atoms.some(a => a.kind === 'copyNewTargets')) {
    const folded = [];
    atoms.forEach(a => {
      if (a.kind !== 'copyNewTargets') { folded.push(a); return; }
      const prev = folded[folded.length - 1];
      if (prev && ['copySpell', 'targetedStackCopy'].includes(prev.kind)) folded[folded.length - 1] = { ...prev, mayRetarget: true };
      else folded.push({ kind: 'unparsed', raw: a.raw });
    });
    atoms = folded;
  }

  // 0.6.0 E9b review — the route atoms are known to the parser but only
  // the EXACT mandatory trio is known to the emitter; anything else would
  // leak past every acceptor keyed on 'unparsed' alone (the modal gate,
  // the shape helpers, the targeted-trigger rung — four confirmed holes,
  // one cause). A partial or optional trio re-reads as unparsed HERE, so
  // every existing 'unparsed' refusal closes them without carrying its
  // own route list — one answer, no drift (rule 10).
  const ROUTE_KINDS = ['revealTop', 'routeLandBattlefield', 'routeOtherHand'];
  if (atoms.some(a => ROUTE_KINDS.includes(a.kind)) && !revealRouteShape(atoms)) {
    return atoms.map(a => ROUTE_KINDS.includes(a.kind) ? { kind: 'unparsed', raw: a.raw } : a);
  }

  // 0.7.1 Q4 — "If this spell was kicked, create five of those tokens INSTEAD"
  // modifies the sentence before it; it is not an effect of its own. Folded
  // here, at parse time, for the same reason E9b normalises its route atoms
  // here: a rider that reached the emitter as a separate atom would make Rite
  // of Replication produce SIX tokens, and a rider with no partner would leak
  // past every acceptor keyed on 'unparsed'. One answer, no list to drift.
  // EDHREC — Force of Negation: "If that spell is countered this way, exile it
  // instead …" is a rider on the counter before it, folded so the ability
  // keeps ONE effect and the stack spec still sees it.
  // EDHREC — "Those creatures gain …" takes the counter type of the sized
  // draw before it (Inspiring Call); without one there is no "those".
  const countedIdx = atoms.findIndex(a => a.kind === 'grantCountedCreatures');
  if (countedIdx !== -1) {
    const drawIdx = atoms.findIndex((a, i) => i < countedIdx && a.xFrom?.kind === 'creaturesWithCounter');
    if (drawIdx === -1) return atoms.map(a => a.kind === 'grantCountedCreatures' ? { kind: 'unparsed', raw: a.raw } : a);
    const folded = atoms.slice();
    folded[countedIdx] = { ...folded[countedIdx], counterType: atoms[drawIdx].xFrom.counterType };
    return folded;
  }
  const riderIdx = atoms.findIndex(a => a.kind === 'counterExileRider');
  if (riderIdx !== -1) {
    const counterIdx = atoms.findIndex((a, i) => i < riderIdx && (a.kind === 'counterSpell' || a.kind === 'counterUnlessPay'));
    if (counterIdx === -1) return atoms.map(a => a.kind === 'counterExileRider' ? { kind: 'unparsed', raw: a.raw } : a);
    const folded = atoms.slice();
    folded[counterIdx] = { ...folded[counterIdx], exileInstead: true };
    folded.splice(riderIdx, 1);
    return folded;
  }
  const kickIdx = atoms.findIndex(a => a.kind === 'kickedInstead');
  if (kickIdx !== -1 && atoms[kickIdx].target) {
    // EDHREC cluster 105 — the target form (Tear Asunder) folds onto the
    // exile atom before it; with no such atom the sentence is unparsed.
    const exileIdx = atoms.findIndex((a, i) => i < kickIdx && a.kind === 'exileTarget');
    if (exileIdx === -1) return atoms.map(a => a.kind === 'kickedInstead' ? { kind: 'unparsed', raw: a.raw } : a);
    const folded = atoms.slice();
    folded[exileIdx] = { ...folded[exileIdx], kickedTarget: atoms[kickIdx].target };
    folded.splice(kickIdx, 1);
    return folded;
  }
  if (kickIdx !== -1) {
    const copyIdx = atoms.findIndex(a => a.kind === 'tokenCopyOfTarget');
    if (copyIdx === -1) {
      return atoms.map(a => a.kind === 'kickedInstead' ? { kind: 'unparsed', raw: a.raw } : a);
    }
    const folded = atoms.slice();
    folded[copyIdx] = { ...folded[copyIdx], kickedAmount: atoms[kickIdx].amount };
    folded.splice(kickIdx, 1);
    return folded;
  }
  return atoms;
};

// ---------------------------------------------------------------------------
// Clause classification
// ---------------------------------------------------------------------------

// Shapes statics.js already owns — skipped here so there is one owner.
// Mirrors that module's LORD_RE (including the bare-plural form, "Other Elves
// you control get …"), its keyword-grant form, and its cost-modifier layer.
//
// The cost half was added in 0.3.1 S6. Without it, Etherium Sculptor, Foundry
// Inspector, Enthusiastic Mechanaut and Lodestone Golem compiled as unreadable
// spell text and were reported as doing nothing — even though statics.js had
// been discounting their spells correctly since S4. Every rung has to know
// which other rung owns a clause, or the measurement lies about the engine.
const STATIC_RE = new RegExp([
  '(?:other\\s+)?[\\w\' ]*\\byou control (?:get|have|gain)\\b',
  '(?:equipped|enchanted) creature (?:gets|has)',
  // "Artifact spells you cast cost {1} less to cast" / "Nonartifact spells
  // cost {1} more to cast" — the S4 cost-adjustment layer.
  '\\bspells?(?:\\s+you\\s+cast)?\\s+cost\\s+\\{\\d+\\}\\s+(?:less|more)\\s+to\\s+cast'
].join('|'), 'i');

// Keywords a GRANT_TEMP flag can actually express — hasKeyword reads
// `card[kw] === true`, and the end-of-turn cleanup removes exactly what was
// granted. A closed list on purpose: granting a keyword nothing implements
// would look like it worked and change nothing in play.
// 0.7.10 Y2 — exported so the enactor validator bounds its GRANT_TEMP with
// THIS list rather than a second copy of it. Two teardowns of one concept
// drift, and the suite cannot see it (0.7.9 W8's lesson, one release old).
export const GRANTABLE_KEYWORDS = new Set([
  'flying', 'first strike', 'double strike', 'deathtouch', 'lifelink',
  'trample', 'haste', 'hexproof', 'indestructible', 'vigilance', 'menace',
  'reach', 'shroud', 'defender', 'undying', 'fear',
  // EDHREC cluster 123 — infect and wither, enforced on every damage path
  // since clusters 47–48 (combat.js, the DAMAGE_CREATURE applier): granted
  // until end of turn by Tainted Strike, Triumph of the Hordes, Inkmoth
  // Nexus's animation, and torn down with the turn's other grants.
  'infect', 'wither'
]);

const ALL_COLORS = ['white', 'blue', 'black', 'red', 'green'];

/**
 * "flying, vigilance, and double strike" -> { keywords, protection }, or null
 * if any entry is unknown.
 *
 * Protection is separated out because it is not a boolean: targeting.js reads
 * a LIST of colours, so granting it needs the colours carried explicitly
 * (0.3.4 V5). "protection from all colors" is Akroma's Will.
 */
const parseKeywordList = (text, { allowChosen = false } = {}) => {
  const parts = String(text || '').toLowerCase()
    .split(/,|\band\b/).map(s => s.trim()).filter(Boolean);
  if (parts.length === 0) return null;

  const keywords = [];
  const protection = [];
  for (const p of parts) {
    // EDHREC — "protection from the color of your choice" (Mother of Runes,
    // Sejiri Shelter): the colour is a resolution-time decision, carried as
    // the marker 'chosen' for the ONE template that hands it to its rung;
    // every other grant shape refuses it rather than granting a colour named
    // "chosen".
    if (/^protection from the colou?r of your choice$/.test(p)) {
      if (!allowChosen) return null;
      protection.push('chosen');
      continue;
    }
    // "protection from EACH color" is what Akroma's Will actually prints —
    // the fixture written from memory said "all colors" and the card refused.
    const prot = p.match(/^protection from (each colou?r|all colou?rs|white|blue|black|red|green)$/);
    if (prot) {
      if (/colou?rs?$/.test(prot[1]) && /^(each|all)/.test(prot[1])) protection.push(...ALL_COLORS);
      else protection.push(prot[1]);
      continue;
    }
    if (!GRANTABLE_KEYWORDS.has(p)) return null;
    keywords.push(p);
  }
  return { keywords, protection: [...new Set(protection)] };
};

// Properties of the spell honoured by other rungs (see classifyClause).
// EDHREC — Bolt Bend's conditional self-discount is a PROPERTY of the spell,
// not an effect: statics.js's selfCostReductionFor reads the printed line
// when the cost is paid, and the casting-modifier filter keeps it out of
// the resolution list.
const SPELL_PROPERTY_RE = /^(?:this spell can'?t be countered|this spell costs \{\d+\} less to cast if you control a creature with power \d+ or greater)\.?$/i;

// ---------------------------------------------------------------------------
// Alternative casting costs — "pitch" spells (0.3.4 V2)
// ---------------------------------------------------------------------------
//
// "If you control a commander, you may cast this spell without paying its mana
// cost." Four of these sit in the top 200 and every one of them was fully
// blocked by this single line: Fierce Guardianship compiled its counter
// perfectly and still fell to the enactor.
//
// IGNORING AN ALTERNATIVE COST IS SAFE; ignoring an ADDITIONAL one is not.
// Paying a spell's printed mana cost is always legal, so a card whose
// alternative cost we cannot model simply gets cast the normal way. That is
// the opposite of 0.3.3 U2b's additional costs, which MUST be charged or the
// player gets the effect for free — hence the two are separate clause kinds.
const ALT_COST_RE = /\brather than pay (?:this spell'?s|its) mana cost\b|\bcast this spell without paying its mana cost\b/i;

// EDHREC cluster 120 — the PITCH costs: an alternative cost paid with
// something other than the printed mana, offered where its condition holds.
//   Force of Will      "You may pay 1 life and exile a blue card from your hand
//                       rather than pay this spell's mana cost."
//   Force of Negation  "If it's not your turn, you may exile a blue card …"
//   Commandeer         "… exile two blue cards from your hand …"
//   Snuff Out          "If you control a Swamp, you may pay 4 life …"
//   Mindbreak Trap     "If an opponent cast three or more spells this turn,
//                       you may pay {0} …"
//   Blasphemous Edict  "You may pay {B} … if there are thirteen or more
//                       creatures on the battlefield."
//   Baleful Mastery    "You may pay {1}{B} …"
//   the Flares         "You may sacrifice a nontoken white creature …"
// `{ condition, mana, costs }`: `mana` replaces the printed cost (none is {0});
// `costs` are cast-cost atoms the additional-cost machinery already pays —
// life, a filtered sacrifice — and `pitchExile`, cards of a colour exiled from
// the hand (never the spell itself; an exile, not a discard). A payment or a
// condition outside this vocabulary returns null, and the card is hard-cast.
const PITCH_COLORS = ['white', 'blue', 'black', 'red', 'green'];
const parsePitchCondition = (text) => {
  const t = String(text || '').toLowerCase().trim();
  if (/^it['’]s not your turn$/.test(t)) return { kind: 'notYourTurn' };
  const spells = t.match(/^an opponent cast (\w+) or more spells this turn$/);
  if (spells && Number.isInteger(toCount(spells[1]))) return { kind: 'opponentSpellsThisTurn', min: toCount(spells[1]) };
  const creatures = t.match(/^there are (\w+) or more creatures on the battlefield$/);
  if (creatures && Number.isInteger(toCount(creatures[1]))) return { kind: 'creaturesOnBattlefield', min: toCount(creatures[1]) };
  const control = parseCastCondition(t);
  return control && control.kind !== 'controlCommander' ? control : null;
};
export const parsePitchCost = (clause) => {
  const t = String(clause || '').trim().replace(/\.$/, '');
  const m = t.match(/^(?:if (.+?), )?you may (.+?) rather than pay this spell['’]s mana cost(?: if (.+))?$/i);
  if (!m || (m[1] && m[3])) return null;
  const conditionText = m[1] || m[3];
  const condition = conditionText ? parsePitchCondition(conditionText) : null;
  if (conditionText && !condition) return null;
  let mana = null;
  const costs = [];
  for (const part of m[2].split(/\s+and\s+/)) {
    let x;
    if ((x = part.match(/^pay (\d+) life$/i))) costs.push({ kind: 'life', amount: Number(x[1]) });
    else if ((x = part.match(/^pay ((?:\{[^}]+\})+)$/i)) && !mana) mana = parseManaCost(x[1]);
    else if ((x = part.match(/^exile (a|an|one|two|three) (\w+) cards? from your hand$/i)) && PITCH_COLORS.includes(x[2].toLowerCase()))
      costs.push({ kind: 'pitchExile', count: toCount(x[1]), color: x[2].toLowerCase() });
    else if ((x = part.match(/^sacrifice a nontoken (\w+) creature$/i)) && PITCH_COLORS.includes(x[1].toLowerCase()))
      costs.push({ kind: 'sacrifice', count: 1, filter: 'creature', nontoken: true, color: x[1].toLowerCase() });
    else return null;
  }
  if (!mana && !costs.length) return null;
  return { condition, mana, costs };
};
// EDHREC cluster 120 — "Evoke—Exile a white card from your hand." (Solitude,
// Endurance, Fury, Grief, Subtlety): evoke for no mana, the pitch its cost.
const EVOKE_PITCH_RE = /^evoke\s*[—-]\s*exile (a|an|one|two) (white|blue|black|red|green) cards? from your hand\.?$/i;

// 0.4.2 Y7 — Overload (Cyclonic Rift, #48 and the highest-ranked card this
// release can still reach).
//
// Overload is an ALTERNATIVE COST, exactly like the ones 0.3.4 V2 already
// classifies, and V2's reasoning transfers without change: ignoring an
// alternative cost is safe because paying the printed cost is always legal.
// A Cyclonic Rift cast for {1}{U} really does bounce one permanent — that is
// the card, not an approximation of it. What was happening instead was worse:
// the unreadable "Overload {6}{U}" line sank the whole spell under
// all-or-nothing, so the card did NOTHING at either cost.
//
// The overload MODE itself — "replace all instances of target with each" —
// rides on this as a cast-time choice; see `overloadCost` below.
const OVERLOAD_RE = /^overload\s+((?:\{[^}]+\}\s*)+)$/i;
// 0.7.19 — "Evoke {2}{U}" / "Evoke—{2}{U}". Both printed separators.
const EVOKE_RE = /^evoke\s*[—-]?\s*((?:\{[^}]+\}\s*)+)$/i;
// EDHREC cluster 58 — "Dash {1}{R}" (Ragavan): an alternative cost whose riders
// the ENTRY path owns — haste, and a return to hand at the next end step.
const DASH_RE = /^dash\s*[—-]?\s*((?:\{[^}]+\}\s*)+)$/i;
const WARP_RE = /^warp\s*[—-]?\s*((?:\{[^}]+\}\s*)+)$/i;
// Deck D — "Impending 5—{1}{B}" (the Overlords). An alternative cost like
// evoke; what it adds is a rider the ENTRY path and the statics scan own: the
// permanent enters with N time counters and is not a creature while it has
// any (CR 702.177), and the end step's tier-1 countdown removes one.
const IMPENDING_RE = /^impending\s+(\d+)\s*[—–-]\s*((?:\{[^}]+\}\s*)+)$/i;
// 0.7.19 — "Spectacle {R}" (Light Up the Stage). Overload's terms exactly, and
// V2's doctrine verbatim: paying the printed cost is always legal, so an
// alternative cost this engine never OFFERS narrows and cannot widen. The cost
// is deliberately NOT recorded — `overloadCost` and `evokeCost` exist because a
// cast site reads them, and a field nothing reads would read as an offer that
// is not there. What this line buys is the card: the bare keyword compiled as
// unparsed spell text and the all-or-nothing gate refused Light Up the Stage's
// fully-parsed impulse window along with it.
const SPECTACLE_RE = /^spectacle\s+(?:\{[^}]+\}\s*)+$/i;

// 0.7.19 — Theater of Horrors' standing permission. A clause ANOTHER RUNG owns
// (abilities.js' "can't be countered" precedent): the permission is delivered by
// the `castPermission` stamp its upkeep trigger writes and honoured by
// `castableFromExile`, so there is nothing for this ability to DO at resolution.
//
// Classifying it alone would be a widening — it is what lets the compiler stop
// refusing the card — so the pairing is enforced in `compileAbilities` below:
// the stamp is only ever appended to an upkeep trigger that is exactly the
// matching exile. A bare exile trigger without this sentence stays refused.
const LINKED_EXILE_PERMISSION_RE =
  /^during your turn, if an opponent lost life this turn, you may play lands and cast spells from among cards exiled with this (?:enchantment|card|permanent)\.?$/i;
// 0.7.19 — Rout. Anchored to the whole printed sentence rather than a loose
// "as though it had flash": a card granting flash to something ELSE must not
// be swallowed by an arm that claims a casting cost and executes nothing.

// The free-cast half we CAN model: no cost at all, gated on a board condition.
// "If you control a commander, you may cast this spell without paying its mana
// cost." Force of Will's "pay 1 life and exile a blue card" is a real cost and
// is deliberately not modelled — that card just gets hard-cast.
const FREE_CAST_RE = /^if (.+?), you may cast this spell without paying its mana cost\.?$/i;

// Printed counter restrictions -> a serialisable filter the applier evaluates
// against the stack item. Deliberately a closed list: a restriction that is
// not here leaves the clause unparsed, because countering the wrong spell is
// exactly as bad as countering nothing and much harder to notice.
const COUNTER_FILTERS = {
  'spell': { any: true },
  'spell, activated ability, or triggered ability': { any: true, allowAbilities: true },
  "spell with mana value less than or equal to the number of cards in its controller's graveyard": { any:true, controllerGraveyardCap:true },
  'noncreature spell': { exclude: ['creature'] },
  'noncreature spell or ability': { exclude: ['creature'], allowAbilities:true },
  'instant spell, sorcery spell, activated ability, or triggered ability': { include:['instant','sorcery'], allowAbilities:true },
  'activated or triggered ability': { abilityOnly: true },
  // EDHREC cluster 130 — Dawn Charm, Rebuff the Wicked.
  'spell that targets you': { any: true, targetsController: true },
  'spell that targets a permanent you control': { any: true, targetsControllerPermanent: true }
};

const COUNTERABLE_TYPES = ['artifact', 'creature', 'enchantment', 'instant', 'sorcery', 'planeswalker', 'battle'];

/**
 * A printed counter restriction -> a serialisable filter, or null.
 *
 * The named table above holds the shapes that are not simple type lists.
 * Everything else is parsed: "instant or sorcery spell", "enchantment,
 * instant, or sorcery spell" (Swan Song) and any other comma/or list of card
 * types. Still a closed vocabulary — an unknown word anywhere in the list
 * refuses the whole thing, because countering the wrong spell is as bad as
 * countering nothing and much harder to notice.
 */
const parseCounterFilter = (what) => {
  const t = String(what || '').toLowerCase().trim();
  if (t in COUNTER_FILTERS) return COUNTER_FILTERS[t];
  const color = t.match(/^(white|blue|black|red|green) spell$/);
  if (color) return {any:true,color:color[1]};
  // EDHREC cluster 130 — "multicolored spell" (Null Elemental Blast).
  const colorCount = t.match(/^(multicolored|monocolored|colorless) spell$/);
  if (colorCount) return { any: true, colorCount: colorCount[1] };

  // EDHREC — "spell with mana value N" (Mental Misstep): an exact mana value.
  const mv = t.match(/^spell with mana value (\d+)$/);
  if (mv) return { any: true, mvExact: Number(mv[1]) };
  const m = t.match(/^(.+?)\s+spell$/);
  if (!m) return null;
  const parts = m[1].split(/,|\bor\b/).map(s => s.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  if (!parts.every(p => COUNTERABLE_TYPES.includes(p))) return null;
  return { include: parts };
};

// "As an additional cost to cast this spell, discard a card."
// Wizards also prints "…to cast this ability" and names the card outright.
const ADDITIONAL_COST_RE =
  /^as an additional cost to (?:cast|activate) (?:this spell|this ability|.+?),\s*(.+)$/i;

// Keyword costs that are activated abilities written without a colon.
const KEYWORD_COST_RE = /^(equip|cycling|transmute|flashback|reconfigure|fortify|unearth|embalm|eternalize|harmonize)\s*[—-]?\s*((?:\{[^}]+\}\s*)+)$/i;

// 0.7.9 — which zone each of those is activated (or cast) FROM. They are all
// written the same way, without a colon, which is why they share a regex — but
// they do not share a zone, and nothing recorded that. `activatableAbilities`
// is the BATTLEFIELD surface, so it was offering all of them on a permanent in
// play: measured, "Unearth {8}" on Cityscape Leveler and "Cycling {3}" on a
// Zagoth Triome, both of which charge real mana and emit nothing. Anything not
// listed here defaults to 'battlefield'.
const KEYWORD_ZONE = {
  cycling: 'hand',
  transmute: 'hand',
  flashback: 'graveyard',
  unearth: 'graveyard',
  embalm: 'graveyard',
  eternalize: 'graveyard',
  // EDHREC — Harmonize (Nature's Rhythm): a graveyard cast for its own cost.
  harmonize: 'graveyard'
};
// 0.7.19 — typecycling. A CLOSED list of the printed land types plus "basic
// land": an open `(\w+)cycling` would claim wordings whose filter phrase
// parseSearchFilter cannot express (Slivercycling, Wizardcycling) and offer a
// tutor for a card pool the search modal would show empty.
const LANDCYCLING_RE =
  /^((?:basic land|plains|island|swamp|mountain|forest)cycling)\s*[—-]?\s*((?:\{[^}]+\}\s*)+)$/i;
const CREW_RE = /^crew (\d+)$/i;
// 0.7.1 Q4 — the printed keyword line only; `getKickerCost` still owns the cost.
const KICKER_LINE_RE = /^kicker\s*(?:\{[^}]+\}\s*)+$/i;
// 0.7.19 — and its "any number of times" sibling, on the same terms:
// `getMultikickerCost` owns the cost, this only stops the line refusing the
// card. Its own regex rather than an alternation in KICKER_LINE_RE, because
// the two keywords are charged by DIFFERENT functions and sharing a pattern is
// how "Multikicker" came to be read as "Kicker" in the first place.
const MULTIKICKER_LINE_RE = /^multikicker\s*(?:\{[^}]+\}\s*)+$/i;
const ESCALATE_TAP_LINE_RE = /^escalate\s*[—–-]\s*tap an untapped creature you control\.?$/i;
// EDHREC cluster 115 — the mana form: "Escalate {G}", "Escalate {1}{R}".
const ESCALATE_MANA_LINE_RE = /^escalate\s*((?:\{[^}]+\})+)\.?$/i;
// EDHREC cluster 130 — "Entwine {2}" (Tooth and Nail, Savage Beating): pay it
// and choose every mode (CR 702.42).
const ENTWINE_LINE_RE = /^entwine\s*((?:\{[^}]+\})+)\.?$/i;
// EDHREC cluster 115 — a spree mode: "+ {1} — Copy target instant spell…".
const SPREE_MODE_RE = /^\+\s*((?:\{[^}]+\})+)\s*[—–-]\s*(.+)$/;
// EDHREC cluster 135 — Tiered's head and its "• Name — {cost} — effect" bullets.
const TIERED_HEAD_RE = /^tiered(?:\s*\([^)]*\))?\.?$/i;
const TIERED_MODE_RE = /^•\s*(.+?)\s+[—–]\s+((?:\{[^}]+\})+)\s+[—–]\s+(.+)$/;

// Non-targeted damage to the controller does not stop a mana ability from
// resolving immediately (CR 605.1a). Keep other effects on their own routes.
const isMana = (effects) => effects.some(e => e.kind === 'mana') && effects.every(e =>
  e.kind === 'mana' || (e.kind === 'damage' && /^you$/i.test(e.target || '') &&
    Number.isFinite(e.amount) && e.amount >= 0));

// A bare token count X needs an explicit producer. Keep the standalone token
// parser conservative; bind only a complete single effect on a paid-X ability
// or the self-entry trigger of a permanent whose mana cost contains X.
// EDHREC cluster 149 — a card's own {X} inside a halved size ("draw half X
// cards", "create half X Food tokens") is rebound with the plain form: the
// entry's X on a self-entry trigger, the spell's X on a spell.
const readsCostX = atom => atom?.xFrom?.kind === 'costX' || (atom?.xFrom?.kind === 'half' && atom.xFrom.of?.kind === 'costX');
const rebindCostX = (atom, kind) => atom?.xFrom?.kind === 'costX' ? { ...atom, xFrom: { kind } }
  : atom?.xFrom?.kind === 'half' && atom.xFrom.of?.kind === 'costX' ? { ...atom, xFrom: { ...atom.xFrom, of: { kind } } } : atom;
const bindCostXTokens = (effects,kind) => {
  if(effects.length!==1 || effects[0].kind!=='unparsed' || !/^create x\s/i.test(effects[0].raw||''))return effects;
  const token=parseTokenSpec(effects[0].raw.replace(/^create x\s/i,'Create a ').replace(/\.$/,''));
  return token ? [{...token,amount:'X',xFrom:{kind},raw:effects[0].raw}] : effects;
};

/** Loyalty abilities use U+2212 MINUS SIGN in oracle text, not a hyphen. */
const LOYALTY_RE = /^([+−-]?\d+):\s*(.+)$/s;

// An ABILITY WORD ("Landfall — ", "Magecraft — ", "Imprint — ") is italic
// flavor with no rules meaning whatsoever (CR 207.2c). The trigger regexes
// anchor on when/whenever/at, so the prefix made every such card compile as an
// unparsed SPELL and go silent — Tireless Provisioner and Storm-Kiln Artist
// both did nothing at all, despite their trigger text parsing perfectly the
// moment the prefix is removed.
//
// The trailing trigger keyword is the whole guard, and it is load-bearing:
// modal spells open with "Choose one —" against the same em-dash, and that IS
// a real rules structure owned by the modal rung (0.3.4 V4). "Choose one" is
// never followed by a trigger keyword, so requiring one cannot eat a mode
// list.
// 0.6.5 K2 — the optional leading bullet. A mode chapter is printed
// "• Dragons — Whenever a creature you control leaves the battlefield, …", and
// the bullet alone broke the ^[A-Z] anchor, so the entire chapter compiled as an
// unparsed SPELL. Its damage atom was correct and sitting right there; nothing
// could reach it because the ability was the wrong KIND and carried no trigger.
// The trailing trigger-keyword guard below is untouched and still does the real
// work: a modal spell's "• Destroy target artifact." has no em-dash, and
// "• Break Their Chains — Destroy target artifact." has one but is not followed
// by a trigger word, so neither is eaten.
// 0.7.6 V4 — the name may be longer than three words, and may be hyphenated.
// Measured live: "Benediction of the Omnissiah — When this creature enters,
// draw a card" (Sicarian Infiltrator) is FOUR words, so the ability word was
// never stripped, the clause never classified as triggered, and all four of a
// Squad-3 cast's ETBs fell to the LLM instead of drawing deterministically.
// "Grav-cannon" (Space Marine Devastator) needs the hyphen for the same
// reason. The trailing lookahead is the load-bearing guard and is untouched:
// it is what keeps "Choose one —" mode lists and bullet chapters from being
// eaten, because neither is followed by a trigger word.
const ABILITY_WORD_RE = /^(?:•\s*)?[A-Z][A-Za-z'’-]*(?: [A-Z]?[a-z'’-]+){0,4}!?\s+—\s+(?=(?:when|whenever|at the beginning)\b)/i;

const stripAbilityWord = (clause) => clause.replace(ABILITY_WORD_RE, '');

// 0.6.5 K4 — "I — <effect>", "II — <effect>", "III — <effect>". Anchored, and
// only consulted for a card whose type line says Saga, so an ordinary sentence
// opening with a capital I cannot be mistaken for chapter one.
const CHAPTER_CLAUSE_RE = CHAPTER_LINE;

/**
 * Split "When[ever] <condition>, <effect>" at the comma that ends the
 * condition — NOT simply the first comma, because legendary card names carry
 * their own: "Whenever Lathril, Blade of the Elves deals combat damage to a
 * player, create ..." must not split after "Whenever Lathril".
 *
 * The card's own name is masked to an equal-length string with its commas
 * neutralised, so indices map straight back onto the original clause.
 */
/**
 * EDHREC — the SUBTYPES a cast trigger names ("an Aura, Equipment, or Vehicle
 * spell", "a Dragon spell"): capitalised words only, so the lowercase card
 * types stay with subjectTypeOf. Null when the trigger names none.
 */
/** "Otters" → "Otter", "Elves" → "Elf": the type word a plural names. */
// EDHREC cluster 136 — the "Activate only if …" bodies the generic condition
// rule reads: a creature-type count ("five or more Vampires", the type
// capitalised as printed), permanents, permanent types in your graveyard, a
// player's small hand, an opponent's graveyard, and instants and sorceries
// cast this turn.
const activationConditionBody = (text) => {
  const t = String(text || '').trim();
  let m = t.match(/^you control (\S+) or more ([A-Z][a-z-]+s)$/);
  if (m) {
    const n = toCount(m[1]), singular = singularTypeWord(m[2]);
    return Number.isFinite(n) && CREATURE_TYPES.includes(singular) ? { kind: 'controlsCount', subtype: singular, min: n } : null;
  }
  const count = (re, build) => { const hit = t.match(new RegExp(re, 'i')); const n = hit && toCount(hit[1]); return Number.isFinite(n) ? build(n) : undefined; };
  return count(`^you control ${COUNT_RE} or more permanents$`, n => ({ kind: 'controlsCount', type: 'permanent', min: n }))
    ?? count(`^there are ${COUNT_RE} or more permanent types among cards in your graveyard$`, n => ({ kind: 'graveyardCardTypes', min: n, permanentTypes: true }))
    ?? count(`^a player has ${COUNT_RE} or fewer cards in (?:their )?hand$`, n => ({ kind: 'anyPlayerHandAtMost', max: n }))
    ?? count(`^an opponent has ${COUNT_RE} or more cards in their graveyard$`, n => ({ kind: 'opponentGraveyardAtLeast', min: n }))
    ?? count(`^you['’]ve cast ${COUNT_RE} or more instant and/or sorcery spells this turn$`, n => ({ kind: 'instantSorceryCastAtLeast', min: n }))
    ?? null;
};

const singularTypeWord = (plural) => String(plural || '')
  .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  .replace(/ves$/, 'f').replace(/ies$/, 'y').replace(/s$/, '');

const castSubtypesOf = (trigger) => {
  const m = String(trigger || '').match(/^[Ww]henever (?:you cast|an opponent casts|a player casts) an? ((?:[A-Z][\w-]+, )*[A-Z][\w-]+,? (?:or|and) [A-Z][\w-]+|[A-Z][\w-]+) spell$/);
  if (!m) return null;
  const list = m[1].split(/\s*,\s*(?:and|or)?\s*|\s+(?:and|or)\s+/).filter(Boolean);
  return list.length ? list : null;
};

const OPPONENT_SECOND_EVENT_RE = /^whenever an opponent attacks you with two or more creatures, draws their second card each turn, or casts their second spell each turn\b/i;
const splitTriggerClause = (clause, card) => {
  const cardName = name(card);
  let masked = clause;
  if (cardName.includes(',')) {
    masked = clause.split(cardName).join(cardName.replace(/,/g, ' '));
    // Also mask the short form ("Aesi" from "Aesi, Tyrant of Gyre Strait")
  }
  // EDHREC — Sram: "Whenever you cast an Aura, Equipment, or Vehicle spell,
  // draw a card." The list's commas are not the clause boundary. Masked with
  // a same-length placeholder so the slice below still reads the original.
  masked = masked.replace(/\b(?:an?) (?:[A-Z][\w-]+, )+(?:or|and) [A-Z][\w-]+ spell\b/g, (m) => m.replace(/,/g, '\u0001'));
  // EDHREC cluster 122 — Trouble in Pairs: "Whenever an opponent attacks you
  // with two or more creatures, draws their second card each turn, or casts
  // their second spell each turn, you draw a card." The compound's commas
  // are not the boundary either.
  masked = masked.replace(OPPONENT_SECOND_EVENT_RE, (m) => m.replace(/,/g, '\u0001'));
  // EDHREC cluster 125 — Giggling Skitterspike: "attacks, blocks, or becomes the target of a spell".
  masked = masked.replace(/^whenever this creature attacks, blocks, or becomes the target of a spell\b/i, (m) => m.replace(/,/g, '\u0001'));
  // EDHREC cluster 145 (review) — Kozilek's Unsealing: "a creature spell with
  // mana value 4, 5, or 6" — the numbers' commas are not the boundary.
  masked = masked.replace(/\bspells? with (?:power|toughness|mana value) \d+(?:, \d+)+, or \d+\b/gi, (m) => m.replace(/,/g, '\u0001'));
  const idx = masked.indexOf(',');
  if (idx === -1) return null;
  return {
    trigger: clause.slice(0, idx).trim(),
    effect: clause.slice(idx + 1).trim()
  };
};

// EDHREC cluster 146 — the branches of "If this is the second time this
// ability has resolved this turn, …", parsed beside the ability compiled
// without them. A branch's "that creature" is the ability's own target
// (Scythecat Cub). Any branch not read leaves the whole ability unread.
const withNthResolution = (ability, nth, clause) => {
  if (ability?.kind !== 'triggered' || (ability.effects || []).some(e => e.kind === 'unparsed'))
    return { ...ability, raw: clause, effects: [{ kind: 'unparsed', raw: clause }], confidence: 'unparsed' };
  const aimed = (ability.effects || []).find(e => /\btarget\b/i.test(String(e.target || '')));
  const branches = nth.branches.map(b => ({ ...b, effects: parseEffectAtoms(b.text).map(e =>
    e.scope === 'thatTarget' ? (aimed ? { ...e, target: aimed.target } : { kind: 'unparsed', raw: e.raw }) : e) }));
  if (branches.some(b => !b.effects.length || b.effects.some(e => e.kind === 'unparsed')))
    return { ...ability, raw: clause, effects: [{ kind: 'unparsed', raw: clause }], confidence: 'unparsed' };
  return { ...ability, raw: clause, nthResolution: branches };
};

// EDHREC cluster 147 — the monarch branch ("If you're the monarch, …
// instead"), parsed beside the ability compiled without it; any branch not
// read leaves the whole ability unread.
const withConditionBranches = (ability, branched, clause) => {
  if (ability?.kind !== 'triggered' || (ability.effects || []).some(e => e.kind === 'unparsed'))
    return { ...ability, raw: clause, effects: [{ kind: 'unparsed', raw: clause }], confidence: 'unparsed' };
  const branches = branched.branches.map(b => ({ ...b, effects: parseEffectAtoms(b.text) }));
  if (branches.some(b => !b.effects.length || b.effects.some(e => e.kind === 'unparsed')))
    return { ...ability, raw: clause, effects: [{ kind: 'unparsed', raw: clause }], confidence: 'unparsed' };
  return { ...ability, raw: clause, conditionBranches: branches };
};

const classifyClause = (clause, card, index) => {
  const branched = !nthResolutionClause(clause) && conditionBranchClause(clause);
  if (branched) {
    // A card stamped with the answer its resolution read (`conditionHolds`)
    // compiles as that resolution, so a rung that re-matches reads the same.
    const full = withConditionBranches(classifyClause(branched.baseClause, card, index), branched, clause);
    return typeof card?.conditionHolds === 'boolean' && full.conditionBranches ? conditionBranchAbility(full, card.conditionHolds) : full;
  }
  const nth = nthResolutionClause(clause);
  if (nth) {
    // A card stamped with the count it is resolving for (the counting rung's
    // `nthOrdinal`) compiles as that resolution, so a rung that re-matches
    // the ability from the card reads the same effects.
    const full = withNthResolution(classifyClause(nth.baseClause, card, index), nth, clause);
    return card?.nthOrdinal && full.nthResolution ? nthResolutionAbility(full, card.nthOrdinal) : full;
  }
  const base = { id: `${card?.instanceId || name(card)}#${index}`, source: card?.instanceId ?? null, raw: clause };
  const counterStorage=parseCounterStorage(clause,card);if(counterStorage)return {...base,...counterStorage};
  const nextUpkeepCost=/\b(?:instant|sorcery)\b/i.test(card?.typeLine||'')&&upkeepPaymentCost(clause);
  if(nextUpkeepCost)return {...base,kind:'spell',costs:[],effects:[{kind:'scheduleUpkeepPayment',manaCost:nextUpkeepCost}],confidence:'exact'};
  const echo=echoCost(clause);
  if(echo)return {...base,kind:'triggered',keyword:'echo',trigger:'At the beginning of your upkeep',costs:[],
    interveningIf:{kind:'echo'},effects:[{kind:'echoPayment',manaCost:echo}],confidence:'exact'};
  // EDHREC cluster 104 — cumulative upkeep: echo's sibling, every upkeep,
  // the cost times the age counters (put on at resolution, upkeepPayments.js).
  const cumulative=cumulativeUpkeepCost(clause);
  if(cumulative)return {...base,kind:'triggered',keyword:'cumulativeUpkeep',trigger:'At the beginning of your upkeep',costs:[],
    effects:[{kind:'cumulativeUpkeep',cost:cumulative}],confidence:'exact'};
  // EDHREC cluster 61 — dethrone (Scourge of the Throne): an attack trigger
  // gated on the defender's life, the intervening-if Scourge's own trigger
  // reads; its payoff is the plain self counter.
  if(/^dethrone\.?$/i.test(clause))return {...base,kind:'triggered',keyword:'dethrone',trigger:'Whenever this creature attacks',
    effectText:'put a +1/+1 counter on it',costs:[],effects:[{kind:'counter',amount:1,counterType:'+1/+1',target:'it',raw:'put a +1/+1 counter on it'}],
    interveningIf:{kind:'attackingMostLife'},confidence:'exact'};
  // EDHREC cluster 63 — battle cry (Hero of Bladehold): each OTHER attacking
  // creature gets +1/+0; mentor (Legion Warboss): a counter on target
  // attacking creature with lesser power, the target the trigger's own.
  if(/^battle cry\.?$/i.test(clause))return {...base,kind:'triggered',keyword:'battle cry',trigger:'Whenever this creature attacks',
    effectText:'Each other attacking creature gets +1/+0 until end of turn.',costs:[],effects:[{kind:'battleCryPump'}],confidence:'exact'};
  const mobilize=/^mobilize (\d+)\.?$/i.exec(clause);
  if(mobilize)return {...base,kind:'triggered',keyword:'mobilize',trigger:'Whenever this creature attacks',costs:[],
    effects:[{kind:'token',amount:Number(mobilize[1]),power:1,toughness:1,color:'red',colors:['R'],subtype:'Warrior',
      tapped:true,attacking:true,delayedDeparture:{action:'sacrifice',group:true}}],confidence:'exact'};
  if(/^mentor\.?$/i.test(clause))return {...base,kind:'triggered',keyword:'mentor',trigger:'Whenever this creature attacks',
    effectText:'Put a +1/+1 counter on target attacking creature with lesser power.',costs:[],mentor:true,
    effects:[{kind:'counter',amount:1,counterType:'+1/+1',target:'target attacking creature with lesser power',raw:'put a +1/+1 counter on target attacking creature with lesser power'}],confidence:'exact'};
  if(/^melee\.?$/i.test(clause))return {...base,kind:'triggered',keyword:'melee',trigger:'Whenever this creature attacks',
    effectText:'This creature gets +1/+1 until end of turn for each opponent you attacked this combat.',costs:[],effects:[{kind:'meleePump'}],confidence:'exact'};
  if(/^exalted\.?$/i.test(clause))return {...base,kind:'triggered',keyword:'exalted',trigger:'Whenever a creature you control attacks alone',
    effectText:'That creature gets +1/+1 until end of turn.',costs:[],effects:[{kind:'attackAlonePump',power:1,toughness:1}],confidence:'exact'};
  if(/^prowess\.?$/i.test(clause))return {...base,kind:'triggered',keyword:'prowess',trigger:'Whenever you cast a noncreature spell',
    effectText:'This creature gets +1/+1 until end of turn.',costs:[],effects:[{kind:'selfPump',power:1,toughness:1}],confidence:'exact'};
  const graft=/^graft (\d+)\.?$/i.exec(clause);
  if(graft)return {...base,kind:'triggered',keyword:'graft',trigger:'Whenever another creature enters',
    interveningIf:{kind:'graft'},costs:[],effects:[{kind:'graft'}],confidence:'exact'};
  if(/^evolve\.?$/i.test(clause))return {...base,kind:'triggered',keyword:'evolve',trigger:'Whenever another creature you control enters',
    interveningIf:{kind:'evolve'},costs:[],effects:[{kind:'evolve'}],confidence:'exact'};
  const sacrificeReturn=sacrificeReturnAbility({rulesText:clause});if(sacrificeReturn)return {...base,...sacrificeReturn};
  const annihilator=/^annihilator (\d+)\.?$/i.exec(clause);
  if(annihilator)return {...base,kind:'triggered',keyword:'annihilator',trigger:'Whenever this creature attacks',costs:[],
    effects:[{kind:'defenderSacrifice',amount:Number(annihilator[1])}],confidence:'exact'};
  // EDHREC cluster 128 — "Ulamog has annihilator X, where X is the number of +1/+1 counters on it."
  if(/^(?:[\w' ,-]+? has )?annihilator x, where x is the number of \+1\/\+1 counters on it\.?$/i.test(clause))
    return {...base,kind:'triggered',keyword:'annihilator',trigger:'Whenever this creature attacks',costs:[],
      effects:[{kind:'defenderSacrifice',amount:'X',amountFrom:{kind:'selfCounters',counterType:'+1/+1'}}],confidence:'exact'};
  if(STRIVE_LINE.test(clause))return {...base,kind:'property',property:'strive',costs:[],effects:[],confidence:'exact'};
  // EDHREC cluster 131 — "A deck can have up to nine cards named Nazgûl." (and
  // "any number of cards named …"): a deckbuilding rule, not a game ability;
  // the decklist importer repeats a card by its quantity without a singleton check.
  if(/^a deck can have (?:any number of|up to \w+) cards named [^.]+\.?$/i.test(clause))return {...base,kind:'property',property:'deckRule',costs:[],effects:[],confidence:'exact'};
  if(GRAVEYARD_PILE_LINE.test(clause))return {...base,kind:'triggered',graveyardPile:true,trigger:'Self graveyard pile',costs:[],effects:[{kind:'graveyardPile'}],confidence:'exact'};
  if(MIRACLE_LINE.test(clause))return {...base,kind:'property',property:'miracle',costs:[],effects:[],confidence:'exact'};
  // EDHREC cluster 59 — "Splice onto Arcane {2}{R}{R}" (Through the Breach): a
  // casting option this engine does not offer, and no effect of the card cast
  // normally; a property line, like miracle, so the spell's own text stands.
  if(/^splice onto (?:arcane|instant or sorcery)\b/i.test(clause))return {...base,kind:'property',property:'splice',costs:[],effects:[],confidence:'exact'};
  // EDHREC cluster 109 — "Dredge N" (Life from the Loam): a draw replacement
  // the draw loop reads from the graveyard (engine/drawReplacements.js); a
  // property line, so the spell's own text stands.
  const dredgeLine=/^dredge (\d+)\.?$/i.exec(clause);
  if(dredgeLine)return {...base,kind:'property',property:'dredge',amount:Number(dredgeLine[1]),costs:[],effects:[],confidence:'exact'};
  // EDHREC cluster 113 — "Aftermath" (Dusk // Dawn's second half): a casting
  // permission the graveyard-cast options read (engine/splitFaces.js); a
  // property line, so the half's own text stands.
  if(/^aftermath\.?$/i.test(clause))return {...base,kind:'property',property:'aftermath',costs:[],effects:[],confidence:'exact'};
  // EDHREC cluster 114 — "Fuse" (Wear // Tear): a way to cast both halves at
  // once that this engine does not offer; a property line, so the half's own
  // text stands and the card is cast as one half.
  if(/^fuse\.?$/i.test(clause))return {...base,kind:'property',property:'fuse',costs:[],effects:[],confidence:'exact'};
  // EDHREC cluster 115 — "Spree" (Return the Favor): the modes that follow
  // carry their own costs and are grouped into a costed modal by
  // groupModalClauses; the keyword line itself is a casting property.
  if(/^spree\.?$/i.test(clause))return {...base,kind:'property',property:'spree',costs:[],effects:[],confidence:'exact'};
  if(TIERED_HEAD_RE.test(clause.trim()))return {...base,kind:'property',property:'tiered',costs:[],effects:[],confidence:'exact'};
  if(EISENHORN_REVEAL.test(clause))return {...base,kind:'triggered',firstDrawReveal:true,trigger:'When you reveal your first drawn instant or sorcery',costs:[],effects:[{kind:'firstDrawToken'}],confidence:'exact'};
  if(/^convoke\.?$/i.test(clause))return {...base,kind:'property',property:'convoke',costs:[],effects:[],confidence:'exact'};
  if(/^improvise\.?$/i.test(clause))return {...base,kind:'property',property:'improvise',costs:[],effects:[],confidence:'exact'};
  if(splitSecondLine(clause))return {...base,kind:'static',keyword:'splitSecond',costs:[],effects:[],confidence:'exact'};
  if(selfCostClauseServed(clause))return {...base,kind:'property',property:'selfCostReduction',costs:[],effects:[],confidence:'exact'};
  if(FRENZY_TIMING.test(clause)||COMBAT_CAST_TIMING.test(clause))return {...base,kind:'property',property:'castTiming',costs:[],effects:[],confidence:'exact'};
  if(frenzyShape(card)&&frenzyClause(clause))return {...base,kind:'spell',frenzy:true,costs:[],effects:[{kind:'frenzyPart'}],confidence:'exact'};
  const shared=sharedExileAbility({rulesText:clause})||sharedPlayAbility({rulesText:clause});if(shared)return {...base,...shared};
  const archive=sacrificeArchiveAbility({rulesText:clause});if(archive)return {...base,...archive};
  if (/^exploit\.?$/i.test(clause)) return {...base,kind:'triggered',keyword:'exploit',
    trigger:'When this creature enters',costs:[],effects:[{kind:'exploit'}],confidence:'exact'};
  const equippedCopy=equippedAbilityCopyOf(clause);
  if(equippedCopy)return {...base,kind:'triggered',trigger:'Whenever an ability of equipped creature is activated',costs:[],effects:[{kind:'equippedAbilityCopy',cost:equippedCopy.cost,...(equippedCopy.mandatory?{mandatory:true}:{})}],confidence:'exact'};
  if(hasOpposingEntryCopy(clause))return {...base,kind:'triggered',trigger:'Whenever an opposing entering creature ability triggers',
    costs:[],effects:[{kind:'opposingEntryCopy'}],confidence:'exact'};
  if(/^demonstrate\.?$/i.test(clause))return {...base,kind:'triggered',keyword:'demonstrate',trigger:'When you cast this spell',costs:[],effects:[{kind:'demonstrate'}],confidence:'exact'};
  if(/^storm\.?$/i.test(clause))return {...base,kind:'triggered',keyword:'storm',trigger:'When you cast this spell',costs:[],effects:[{kind:'storm'}],confidence:'exact'};
  if(printedCommanderPermission(card,clause))return {...base,kind:'property',costs:[],effects:[],confidence:'exact',property:'commanderPermission'};
  if(chooseBackground({rulesText:clause}))return {...base,kind:'property',costs:[],effects:[],confidence:'exact',property:'chooseBackground'};
  if(imprintCharacteristics({rulesText:clause}))return {...base,kind:'property',costs:[],effects:[],confidence:'exact',property:'imprintCharacteristics'};
  if (/^ascend$/i.test(clause)) return {...base,kind:'property',costs:[],effects:[],confidence:'exact',property:'ascend'};
  if (/instant|sorcery/i.test(card?.typeLine || '') && /^counter target spell, activated ability, or triggered ability\. Its controller loses life equal to the number of creatures you control\.?$/i.test(clause)) {
    return { ...base, kind: 'spell', costs: [], confidence: 'parsed', effects: [{ kind: 'counterSpell',
      filter: { any: true, allowAbilities: true }, filterText: 'spell, activated ability, or triggered ability', lifeLossCreatures: true }] };
  }
  if (/instant|sorcery/i.test(card?.typeLine || '') && /^counter target spell\.\s+its controller may draw up to two cards at the beginning of the next turn['’]s upkeep\.?$/i.test(clause)) {
    return { ...base, kind: 'spell', costs: [], confidence: 'parsed',
      effects: [{ kind: 'counterSpell', filter: { any: true }, filterText: 'spell', drawAtNextUpkeep: 2 }] };
  }
  if (/instant|sorcery/i.test(card?.typeLine || '') && /^you draw a card at the beginning of the next turn['’]s upkeep\.?$/i.test(clause)) {
    return { ...base, kind: 'spell', costs: [], confidence: 'parsed', effects: [{ kind: 'delayedUpkeepDraw', amount: 1 }] };
  }
  if (/^the first spell you cast from exile each turn has cascade\.?$/i.test(clause)) {
    return { ...base, kind: 'property', property: 'firstExileCascade', effects: [], confidence: 'exact' };
  }
  // EDHREC cluster 145 — cascade granted by mana value (Imoti; Zhulodok's
  // colorless spells from hand, twice): counted at cast (cascadeGrantsFor).
  if (cascadeGrantOf(clause)) {
    return { ...base, kind: 'property', property: 'cascadeGrant', effects: [], confidence: 'exact' };
  }

  // Mana Drain's two sentences form ONE spell effect. Capture the target's
  // value while countering it; the main-phase transition owns the delayed
  // trigger. Exact text shape, so an unreadable rider still refuses the spell.
  if (/instant|sorcery/i.test(card?.typeLine || '') &&
      /^counter target spell\.\s+at the beginning of your next main phase, add an amount of \{C\} equal to that spell['’]s mana value\.?$/i.test(clause)) {
    return {
      ...base, kind: 'spell', costs: [], timing: null, targetSpec: null,
      confidence: 'parsed',
      effects: [{ kind: 'counterSpell', filter: { any: true }, filterText: 'spell', manaAtNextMain: true }]
    };
  }

  // Additional cast cost (0.3.3 U2b). "As an additional cost to cast this
  // spell, discard a card." is a COST, not spell text — it is paid on the way
  // to the stack, not on resolution. Classifying it here keeps it out of the
  // effect atoms entirely, so the spell rung sees only what the spell does.
  //
  // Rule 1 applies unchanged: parseCostAtoms is all-or-nothing, so a cost this
  // engine cannot charge leaves the clause unparsed and the whole card falls
  // to the enactor rather than being cast for free.
  // Casting/resolution PROPERTIES of the spell itself, not things it does.
  // "This spell can't be countered" is honoured by the COUNTER_STACK_ITEM
  // applier, which reads the card's own text — so it is a clause another rung
  // already owns, exactly like an anthem belongs to statics.js. Without this
  // Dovin's Veto compiled its counter perfectly and still fell to the enactor
  // because of the line above it.
  // An alternative casting cost is not something the spell DOES.
  // 0.8.2 S14 — the Phyrexian reminder printed as rules text ("{U/P} can be
  // paid with either {U} or 2 life", Gitaxian Probe): a fact about paying
  // the cost, served by the solver, not an effect of the spell.
  if (/^\{[WUBRG]\/P\} can be paid with either \{[WUBRG]\} or 2 life\.?$/i.test(clause)) {
    return { ...base, kind: 'property', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  if (ALT_COST_RE.test(clause)) {
    const free = clause.match(FREE_CAST_RE);
    const pitch = free ? null : parsePitchCost(clause);
    return {
      ...base, kind: 'altCast', costs: [], effects: [], timing: null, targetSpec: null,
      confidence: 'exact',
      freeCastCondition: free ? parseCastCondition(free[1]) : null,
      ...(pitch ? { pitch } : {})
    };
  }
  const evokePitch = clause.match(EVOKE_PITCH_RE);
  if (evokePitch) {
    return {
      ...base, kind: 'altCast', costs: [], effects: [], timing: null, targetSpec: null,
      confidence: 'exact', freeCastCondition: null,
      evokeCost: parseManaCost(''), evokePitch: [{ kind: 'pitchExile', count: toCount(evokePitch[1]), color: evokePitch[2].toLowerCase() }]
    };
  }

  // 0.4.2 Y7 — "Overload {6}{U}". Same class as any other alternative cost.
  const overload = clause.match(OVERLOAD_RE);
  if (overload) {
    return {
      ...base, kind: 'altCast', costs: [], effects: [], timing: null, targetSpec: null,
      confidence: 'exact', freeCastCondition: null,
      overloadCost: parseManaCost(overload[1].trim())
    };
  }

  // 0.7.19 — "Evoke {2}{U}". An alternative cost like overload above, filed the
  // same way. What it adds over overload is a rider the ENTRY path owns: the
  // permanent is sacrificed when it enters, which mutations.js does after the
  // ETB has fired, so an evoked Mulldrifter still draws its two cards.
  const impending = clause.match(IMPENDING_RE);
  if (impending) {
    return {
      ...base, kind: 'altCast', costs: [], effects: [], timing: null, targetSpec: null,
      confidence: 'exact', freeCastCondition: null,
      impending: { count: Number(impending[1]), cost: parseManaCost(impending[2].replace(/\s+/g, '')) }
    };
  }
  const evoke = clause.match(EVOKE_RE);
  if (evoke) {
    return {
      ...base, kind: 'altCast', costs: [], effects: [], timing: null, targetSpec: null,
      confidence: 'exact', freeCastCondition: null,
      evokeCost: parseManaCost(evoke[1].replace(/\s+/g, ''))
    };
  }
  // EDHREC cluster 119 — "Warp {1}{W}": cast from the HAND for the warp cost;
  // the permanent is exiled at the beginning of the next end step and its
  // owner may cast it from exile on a later turn (mutations.js, the entry).
  const warp = clause.match(WARP_RE);
  if (warp) {
    return {
      ...base, kind: 'altCast', costs: [], effects: [], timing: null, targetSpec: null,
      confidence: 'exact', freeCastCondition: null,
      warpCost: parseManaCost(warp[1].replace(/\s+/g, ''))
    };
  }
  const dash = clause.match(DASH_RE);
  if (dash) {
    return {
      ...base, kind: 'altCast', costs: [], effects: [], timing: null, targetSpec: null,
      confidence: 'exact', freeCastCondition: null,
      dashCost: parseManaCost(dash[1].replace(/\s+/g, ''))
    };
  }

  if (extortProperty({rulesText:clause}).own) return {...base,...extortAbility(base.id)};
  if (extortProperty({rulesText:clause}).grants) return {...base,kind:'static',grantsExtort:true,costs:[],effects:[],confidence:'exact'};
  if(hasHauntedOneGrant(clause))return {...base,kind:'static',costs:[],effects:[],confidence:'exact'};
  if (/^undaunted\.?$/i.test(clause)) return {...base,kind:'property',property:'undaunted',costs:[],effects:[],confidence:'exact'};
  const bestow = clause.match(/^bestow\s*[—-]?\s*((?:\{[^}]+\}\s*)+)$/i);
  if (bestow) return { ...base, kind: 'altCast', costs: [], effects: [], timing: null,
    targetSpec: null, confidence: 'exact', bestowCost: parseManaCost(bestow[1].replace(/\s+/g, '')) };

  // 0.7.19 — "Spectacle {R}". Same class as overload and evoke above.
  if(SUSPEND_LINE.test(clause)||/^suspend\.?$/i.test(clause))return {...base,kind:'property',keyword:'suspend',effects:[],confidence:'exact'};
  const graveyardArrival=graveyardTriggerAbility(clause,card);
  if(graveyardArrival)return {...base,...graveyardArrival};
  // EDHREC cluster 127 — "When Kozilek is put into a graveyard from anywhere,
  // its owner shuffles their graveyard into their library" / "When Vigor is
  // put into a graveyard from anywhere, shuffle it into its owner's library":
  // stacked by observeGraveyardArrivals, resolved by graveyardReplacement.js.
  const selfArrival=selfArrivalAbilityOf(clause,card);
  if(selfArrival)return {...base,...selfArrival};
  if(GRAVEYARD_COLLECT_LINE.test(clause))return {...base,kind:'triggered',graveyardCollector:true,trigger:"a creature card is put into an opponent's graveyard from anywhere",
    effects:[{kind:'graveyardCollect',raw:clause}],confidence:'exact'};
  if(SUSPEND_GRAVEYARD_LINE.test(clause))return {...base,kind:'triggered',suspendGraveyard:true,trigger:'a card is put into an opponent’s graveyard',
    effects:[{kind:'suspendCounter'}],confidence:'exact'};
  if (SPECTACLE_RE.test(clause)) {
    return {
      ...base, kind: 'altCast', costs: [], effects: [], timing: null, targetSpec: null,
      confidence: 'exact', freeCastCondition: null
    };
  }

  // 0.7.19 — Theater of Horrors' standing play permission. Filed as a
  // `property`: something another rung honours, not something this one does.
  // `isCastingModifier` already drops properties from `compiledSpellEffects`,
  // and the permission itself is delivered by the trigger arm below.
  if (LINKED_EXILE_PERMISSION_RE.test(clause)) {
    return {
      ...base, kind: 'property', costs: [], effects: [], timing: null,
      targetSpec: null, confidence: 'exact', linkedExilePermission: true
    };
  }

  // 0.7.19 — Rout's "You may cast this spell as though it had flash if you pay
  // {2} more to cast it."
  //
  // Timing and payment use the same reader; this sentence is not an effect
  // to perform when the spell resolves.
  if (FLASH_COST_LINE.test(clause)) {
    return {
      ...base, kind: 'altCast', costs: [], effects: [], timing: null, targetSpec: null,
      confidence: 'exact', freeCastCondition: null
    };
  }

  if (SPELL_PROPERTY_RE.test(clause)) {
    return {
      ...base, kind: 'property', costs: [], effects: [], timing: null,
      targetSpec: null, confidence: 'exact'
    };
  }

  const additional = clause.replace(/^[A-Za-z][\w'’-]*(?: [A-Za-z][\w'’-]*)*\s+—\s+(?=as an additional cost)/i,'').match(ADDITIONAL_COST_RE);
  if (additional) {
    if(/^you may exile a creature card from your graveyard\.?$/i.test(additional[1]))return {
      ...base,kind:'additionalCost',costs:[{kind:'exile',zone:'graveyard',filter:'creature',count:1,optional:true,linkedToSource:true}],
      effects:[],timing:null,targetSpec:null,confidence:'exact'
    };
    const text = additional[1].trim().replace(/\.$/, '');
    // Alternative additional costs choose one complete branch. An "or"
    // within a type filter ("artifact or creature") is not a cost choice.
    if (/\bor\s+(?:sacrifice|discard|pay|reveal|exile|tap|untap|remove|return)\b/i.test(text)) {
      const branches = text.split(/,\s*(?:or\s+)?(?=sacrifice|discard|pay)|\s+or\s+(?=sacrifice|discard|pay)/i);
      // EDHREC — "pay 5 life or pay {2}" (Redirect Lightning): a "pay {…}"
      // branch is MORE MANA on top of the spell's cost (CR 601.2f), read here
      // as a mana atom because parseCostAtoms only knows mana written bare
      // ("{2}, {T}:"). `additionalCastManaCost` folds the chosen branch into
      // the cast's cost before the reducers, as kicker is; the payment
      // validators ignore the atom because the mana solver charges it.
      const parseBranch = part => {
        const mana = part.match(/^pay ((?:\{[^}]+\}\s*)+)$/i);
        return mana ? [{ kind: 'mana', cost: parseManaCost(mana[1].replace(/\s+/g, '')) }] : parseCostAtoms(part, card);
      };
      const options = branches.map(part => parseBranch(part.trim()));
      const supported = atom => atom.kind === 'life'
        ? Number.isInteger(atom.amount) && atom.amount >= 0
        : atom.kind === 'mana' ? !!atom.cost && atom.cost.x === 0 && !atom.cost.phyrexian?.length && !atom.cost.hybrid?.length
        : atom.kind === 'discard' ? Number.isInteger(atom.amount) && atom.amount > 0
          : atom.kind === 'sacrifice' && !atom.self && Number.isInteger(atom.count) && atom.count > 0 &&
            !/\b(?:pay|discard|reveal|exile|tap|untap|remove|return|sacrifice)\b/i.test(atom.filter || '');
      if (options.length > 1 && options.every(atoms => atoms?.length === 1 && atoms.every(supported))) return {
        ...base, kind: 'additionalCost', costs: [{ kind: 'choice', options,
          labels: branches.map(part => part.trim().replace(/^./, c => c.toUpperCase())) }],
        effects: [], timing: null, targetSpec: null, confidence: 'exact'
      };
      // Never fall through to the permissive sacrifice-filter parser when
      // one branch needs a payment flow this slice does not serve.
      return { ...base, kind: 'spell', costs: [], timing: null, targetSpec: null,
        effects: [{ kind: 'unparsed', raw: clause }], confidence: 'unparsed' };
    }
    const costs = parseCostAtoms(text, card);
    // Only costs the cast flow can actually charge. `discard` has a picker for
    // the player and a heuristic for the AI; `life` needs no choice at all;
    // `sacrifice` reuses the activated-ability cost picker (0.4.2 Y1b) and is
    // charged through payNonManaCosts, so it fires `dies` like any other
    // sacrifice. Anything else (exile from graveyard, reveal…) would need its
    // own selection UI, and charging a cost partially — or skipping it —
    // hands the player a free spell. Leave it unparsed so the whole card goes
    // to the enactor.
    const CHARGEABLE = new Set(['discard', 'life', 'sacrifice']);
    if (costs && costs.length > 0 && costs.every(c => CHARGEABLE.has(c.kind))) {
      return {
        ...base, kind: 'additionalCost', costs, effects: [], timing: null,
        targetSpec: null, confidence: 'exact'
      };
    }
    return {
      ...base, kind: 'spell', costs: [], timing: null, targetSpec: null,
      effects: [{ kind: 'unparsed', raw: clause }], confidence: 'unparsed'
    };
  }

  // 0.6.5 K4 — a Saga chapter. "I — Create an 8/8 blue Kraken creature token
  // with hexproof." is a TRIGGERED ability (CR 714.2b: it triggers when the
  // lore counter arrives), and the printed roman-numeral prefix is the only
  // thing that made it read as unparsed spell text. Stripped for
  // classification exactly as an ability word is; `base.raw` keeps the print.
  //
  // The chapter NUMBER is not encoded in the trigger text — it is already on
  // the ability's `stage`, and `abilityIsLive` compares it to the permanent's
  // lore count. That is why the event can be a single "a lore counter arrived"
  // rather than one event per chapter: exactly one chapter is live at a time,
  // and the layer that owns the answer decides which.
  const chapter = CHAPTER_CLAUSE_RE.exec(clause);
  if (chapter && /\bsaga\b/i.test(String(card?.typeLine || ''))) {
    const effectText = chapter[2].trim();
    const effects = parseEffectAtoms(effectText);
    return {
      ...base, kind: 'triggered', costs: [], timing: 'triggered',
      trigger: 'a lore counter is put on this Saga',
      effectText, effects, targetSpec: null,
      confidence: effects.every(e => e.kind !== 'unparsed') ? 'parsed' : 'unparsed'
    };
  }

  // Triggered — checked before the colon test so "When ...: ..." can't be
  // mistaken for an activated ability. An ability-word prefix is stripped for
  // classification only; `base.raw` keeps the printed text so logs and the
  // enactor still see what the card actually says.
  // 0.8.3 S15 — "You may have ~ enter as a copy of any creature on the
  // battlefield" (Phyrexian Metamorph, Spark Double, Mockingbird, Clone):
  // served by the entry funnel (mutations.js), which asks the player or
  // picks for the AI before the permanent arrives.
  // EDHREC cluster 61 — Combat Celebrant's exert: "If this creature hasn't
  // been exerted this turn, you may exert it as it attacks. When you do,
  // untap all other creatures you control and after this phase, there is an
  // additional combat phase." Read as an optional attack trigger whose cost
  // is the exert and whose reflexive "when you do" is the payoff: the
  // resolution rung asks the human and answers for the practice seat, and
  // the once-a-turn gate is the object's `exertedThisTurn` stamp.
  const exert = String(clause || '').replace(/\s*\([^)]*\)/g, '').trim().match(/^if this creature hasn['’]t been exerted this turn, you may exert it as it attacks\.\s*when you do,\s*(.+?)\.?$/i);
  if (exert) {
    const effects = parseEffectAtoms(exert[1]);
    return { ...base, kind: 'triggered', costs: [], timing: 'triggered', trigger: 'Whenever this creature attacks', effectText: exert[1], effects,
      exertGate: true, targetSpec: null, confidence: effects.every(e => e.kind !== 'unparsed') ? 'parsed' : 'unparsed' };
  }
  if (cloneShapeOf({ rulesText: clause, name: name(card) })) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  // 0.8.2 S13 — the Wild Growth sentence reads like a trigger and is served
  // as a STATIC bonus on the enchanted land (statics.js manaBonusOf), so it
  // is claimed here, ahead of the trigger classification.
  if (manaBonusServed(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  // EDHREC cluster 146 — "You don't lose unspent red mana as steps and phases
  // end." and its kin: read where a pool empties (engine/manaRetention.js).
  if (manaRetentionOf(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  // 0.8.5 S19 — a mana multiplier ("If you tap a permanent for mana, it
  // produces three times as much of that mana instead") and a land echo
  // ("Whenever you tap a land for mana, add one mana of any type that land
  // produced") are statics of the tapping seat's permanents (statics.js
  // manaMultiplierOf / manaEchoOf, read by getManaProduction). Claimed here,
  // ahead of the trigger classification, only where that rung reads them.
  if (manaMultiplierServed(clause) || manaEchoServed(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  const triggerText = stripAbilityWord(clause);
  if (/^(when|whenever|at )/i.test(triggerText)) {
    const split = splitTriggerClause(triggerText, card);
    const effectText = split ? split.effect : '';
    // CR 614 replacement. "…instead" rewrites what a SIBLING sentence does, so
    // compiling the siblings and dropping the replacement is a confident wrong
    // answer — Scute Swarm would make a 1/1 Insect on its sixth land when the
    // card says it makes a copy of itself. Only a recognized whole-effect
    // replacement may pass this guard. TOKEN_RIDERS refuses "instead" per SENTENCE; this
    // is the same rule at the ability level, where the replacement lives in a
    // different sentence from the thing it replaces.
    const hasReplacement = /\binstead\b/i.test(effectText);
    if (hasReplacement && !graveyardSpellShape({effects:parseEffectAtoms(effectText)}) &&
        !(parseEffectAtoms(effectText).length===1 && ['destroyOrExileType','landThresholdTokenCopy'].includes(parseEffectAtoms(effectText)[0].kind))) {
      return {
        ...base, kind: 'triggered', costs: [], timing: 'triggered',
        trigger: split ? split.trigger : triggerText,
        effectText,
        effects: [{ kind: 'unparsed', raw: clause }],
        targetSpec: null, confidence: 'unparsed'
      };
    }
    // 0.7.20 ZE — "This ability triggers only once each turn" is a fact about
    // the ability (the activationTiming folding precedent): hoisted onto
    // `oncePerTurn` and dropped from the list, so the readable effects beside
    // it are not refused over a rider engine/abilityTriggers.js enforces.
    const boardCondition=boardTriggerCondition(effectText);
    const landComparison = effectText.match(/^if that player controls more lands than you,\s*(.+)$/i);
    const monarchCondition = effectText.match(/^if you'?re the monarch,\s*(.+)$/i);
    const creatureDeath=effectText.match(/^if a creature died this turn,\s*(.+)$/i);
    // EDHREC — Boromir: "if no mana was spent to cast it" is an intervening
    // if read off the cast event (abilityTriggers.js interveningConditionHolds).
    // EDHREC cluster 144 — or "to cast that spell" (Roiling Vortex).
    const noManaSpent = effectText.match(/^if no mana was spent to cast (?:it|that spell),\s*(.+)$/i);
    // EDHREC cluster 61 — the additional-combat gates: Moraug's "if it's your
    // main phase", Karlach's "if it's the first combat phase of the turn" and
    // Scourge of the Throne's "if it's attacking the player with the most
    // life or tied for most life" (abilityTriggers.js interveningConditionHolds).
    const mainPhaseCondition = effectText.match(/^if it['’]s your main phase,\s*(.+)$/i);
    const firstCombatCondition = effectText.match(/^if it['’]s the first combat phase of the turn,\s*(.+)$/i);
    const mostLifeCondition = effectText.match(/^if it['’]s attacking the player with the most life or tied for most life,\s*(.+)$/i);
    // EDHREC cluster 131 — "if you chose a creature other than Gandalf as your
    // Ring-bearer" (Gandalf, Galadriel, Faramir), read off the event.
    const ringOtherMatch = effectText.match(/^if you chose a creature other than (.+?) as your ring-bearer,\s*(.+)$/i);
    const ringOther = ringOtherMatch && namesCard(ringOtherMatch[1], card) ? ringOtherMatch : null;
    let triggeredEffects = parseEffectAtoms(boardCondition ? boardCondition.effect : landComparison ? landComparison[1] : monarchCondition ? monarchCondition[1] : creatureDeath ? creatureDeath[1] : noManaSpent ? noManaSpent[1]
      : mainPhaseCondition ? mainPhaseCondition[1] : firstCombatCondition ? firstCombatCondition[1] : mostLifeCondition ? mostLifeCondition[1] : ringOther ? ringOther[2] : effectText);
    const namedPump=/^(.+?) gets \+(\d+)\/\+(\d+) until end of turn\.?$/i.exec(effectText);
    if(namedPump&&namesCard(namedPump[1],card))triggeredEffects=[{kind:'selfPump',power:Number(namedPump[2]),toughness:Number(namedPump[3]),raw:effectText}];
    const castSubtypes = castSubtypesOf(split?.trigger);
    const selfEntry = split?.trigger?.match(/^when (.+?) enters(?: the battlefield)?$/i);
    const equipmentEntry=/^whenever an Equipment (?:you control enters|enters(?: the battlefield)? under your control)$/i.test(split?.trigger||'');
    const selfOrEquipment=/^whenever (.+?) or another Equipment (?:you control enters|enters(?: the battlefield)? under your control)$/i.exec(split?.trigger||'');
    const attachment=/^(you may )?attach (?:it|that Equipment) to target (legendary )?creature you control\.?$/i.exec(effectText);
    if(attachment&&(selfEntry&&namesCard(selfEntry[1],card)||equipmentEntry||selfOrEquipment&&namesCard(selfOrEquipment[1],card)))
      triggeredEffects=[{kind:'attachEntryEquipment',scope:selfEntry?'self':selfOrEquipment?'selfOrEquipment':'equipment',
        optional:!!attachment[1],legendary:!!attachment[2],target:`${attachment[2]||''}creature you control`,raw:effectText}];
    if (selfEntry && namesCard(selfEntry[1],card) && /\{X\}/i.test(card?.manaCost||'')) {
      triggeredEffects = bindCostXTokens(triggeredEffects,'entryX').map(e => rebindCostX(e, 'entryX'));
    }
    const powerBranch=/^draw a card if its power is (\d+) or greater\. Otherwise, put (one|two|three|\d+) \+1\/\+1 counters? on it\.?$/i.exec(effectText);
    if(powerBranch)triggeredEffects=[{kind:'entryPowerBranch',minPower:Number(powerBranch[1]),draw:1,counters:toCount(powerBranch[2]),raw:effectText}];
    const powerTokens=/^put a \+1\/\+1 counter on it, then create a number of (.+?) tokens equal to (.+?)['’]s power\.?$/i.exec(effectText);
    if(powerTokens&&namesCard(powerTokens[2],card)){
      const token=parseTokenSpec(`create a ${powerTokens[1]} token`);
      if(token)triggeredEffects=[{kind:'counterThenPowerTokens',token,raw:effectText}];
    }
    if(/^return a land you control to its owner['’]s hand\.?$/i.test(effectText))triggeredEffects=[{kind:'returnControlledLand',raw:effectText}];
    const sacrificeForSelf=/^sacrifice (.+?) unless you sacrifice (?:a|an) (land|creature|artifact|enchantment)\.?$/i.exec(effectText);
    if(sacrificeForSelf&&namesCard(sacrificeForSelf[1],card))triggeredEffects=[{kind:'sacrificeUnlessPermanent',cardType:sacrificeForSelf[2].toLowerCase(),raw:effectText}];
    const mandatorySacrifice=/^sacrifice (?:a|an) (creature|artifact|enchantment|land)\. If you can't, sacrifice (.+?)\.?$/i.exec(effectText);
    if(mandatorySacrifice&&namesCard(mandatorySacrifice[2],card))triggeredEffects=[{kind:'sacrificeUnlessPermanent',cardType:mandatorySacrifice[1].toLowerCase(),mandatory:true,raw:effectText}];
    const addSelf=/^you may put (?:a|an|one) ([\w+/-]+) counter on (.+?)\.?$/i.exec(boardCondition?.effect||effectText);
    if(addSelf&&namesCard(addSelf[2],card))triggeredEffects=[{kind:'addSelfCounter',counterType:addSelf[1].toLowerCase(),raw:effectText}];
    const removeSelf=effectText.match(/^you may remove (?:a|an|one) ([\w+/-]+) counter from (.+?)\.?$/i);
    if(removeSelf&&namesCard(removeSelf[2],card))triggeredEffects=[{kind:'removeSelfCounter',counterType:removeSelf[1],raw:effectText}];
    const linkedPump=/^if a card is exiled with it, it gets \+X\/\+X until end of turn, where X is the power of the exiled card\.?$/i.test(effectText);
    if(linkedPump)triggeredEffects=[{kind:'linkedExilePump',raw:effectText}];
    const chosenPlayerCast=/^whenever the chosen player casts a spell$/i.test(split?.trigger||'')&&/^that player mills a card\.?$/i.test(effectText);
    if(chosenPlayerCast)triggeredEffects=[{kind:'chosenPlayerMill',raw:effectText}];
    const optionalOtherCounter=/^put (?:a|an|one) ([\w+/-]+) counter on up to one other target creature\.?$/i.exec(effectText);
    if(optionalOtherCounter)triggeredEffects=[{kind:'counter',amount:1,counterType:optionalOtherCounter[1].toLowerCase(),target:'other target creature',raw:effectText}];
    // EDHREC cluster 120 — and Fury's "among any number of target creatures
    // and/or planeswalkers": the same division, no player among the targets.
    const dividedDamage=/^(?:it|this creature) deals (\d+) damage divided as you choose among any number of (targets|target creatures and\/or planeswalkers)\.?$/i.exec(effectText);
    if(dividedDamage)triggeredEffects=[{kind:'dividedDamage',amount:Number(dividedDamage[1]),...(/creatures/i.test(dividedDamage[2])?{permanentsOnly:true}:{}),raw:effectText}];
    const dragonTargeted = /^whenever a Dragon you control becomes the target of a spell or ability an opponent controls$/i.test(split?.trigger || '') &&
      /^(?:this creature|Thunderbreak Regent) deals 3 damage to that player\.?$/i.test(effectText);
    if (dragonTargeted) triggeredEffects = [{kind:'targetingPlayerDamage',amount:3,raw:effectText}];
    // EDHREC cluster 145 (review) — "using mana produced by <this>" is a
    // qualifier no gate reads (Tecutlan): the trigger is the enactor's.
    if (/\busing mana produced by\b/i.test(split?.trigger || '')) triggeredEffects = [{ kind: 'unparsed', raw: effectText }];
    // EDHREC cluster 145 (review) — "Do this only once each turn": an optional
    // discover carries it (the discover rung spends it only when it
    // discovers); anything else is the trigger's once a turn, as before.
    {
      const at = triggeredEffects.findIndex(e => e.kind === 'onceEachTurnAction');
      if (at >= 0) triggeredEffects = at > 0 && triggeredEffects[at - 1].kind === 'discover' && triggeredEffects[at - 1].optional
        ? triggeredEffects.flatMap((e, i) => i === at ? [] : i === at - 1 ? [{ ...e, onceEachTurn: true }] : [e])
        : triggeredEffects.map(e => e.kind === 'onceEachTurnAction' ? { kind: 'oncePerTurn' } : e);
    }
    const oncePerTurn = triggeredEffects.some(e => e.kind === 'oncePerTurn');
    if (oncePerTurn) triggeredEffects = triggeredEffects.filter(e => e.kind !== 'oncePerTurn');
    // EDHREC cluster 134 — a trigger's search capped at "mana value X or less"
    // has no X to read (the search rung reads a spell's, and a trigger's
    // wrapper has none), so it stays unread (Invasion of Ikoria).
    triggeredEffects = triggeredEffects.map(e => e.kind === 'search' && ((e.filter?.mvMax === 'X' && e.filter.mvFromSacrifice == null) ||
      // EDHREC cluster 140 — nor an exact X from a sacrifice no trigger pays.
      e.filter?.mvExact === 'X')
      ? { kind: 'unparsed', raw: e.raw } : e);
    const conditionalWin=/^if\b/i.test(effectText) && triggeredEffects.length===1 && triggeredEffects[0].kind==='conditional' &&
      triggeredEffects[0].then?.length===1 && triggeredEffects[0].then[0].kind==='winGame';
    return {
      ...base, kind: 'triggered', costs: [], timing: 'triggered',
      trigger: split ? split.trigger : triggerText,
      effectText,
      effects: triggeredEffects,
      ...(linkedPump?{interveningIf:{kind:'linkedCastCard'}}:{}),
      ...(ringOther?{interveningIf:{kind:'ringBearerOther'}}:{}),
      ...(chosenPlayerCast?{chosenPlayerCast:true}:{}),
      ...(optionalOtherCounter?{optionalOtherCounter:true}:{}),
      ...(dragonTargeted ? {dragonTargeted:true} : {}),
      // EDHREC cluster 134 — any creature type, not only Dragons (Risen Reef's
      // Elementals, Pantlaza's Dinosaurs).
      ...(entrySelfOrTypeOf(split?.trigger, card) ? {entrySelfOrType:entrySelfOrTypeOf(split?.trigger, card)} : {}),
      ...(/^whenever this creature or another artifact you control enters$/i.test(split?.trigger || '') ? {entrySelfOrCardType:'artifact'} : {}),
      ...(/^whenever this creature or another creature enters from your graveyard$/i.test(split?.trigger || '') ? { entersFromGraveyard: 'selfOrAnother' } : {}),
      ...(/^whenever a nonland permanent an opponent owns enters the battlefield under your control$/i.test(split?.trigger || '') ? { opponentOwnedEntry: true } : {}),
      ...(/^whenever one or more artifact creatures you control enter$/i.test(split?.trigger || '') ? { artifactCreatureEntry: true } : {}),
      // EDHREC — the opponent-draw qualifiers (see abilityTriggers.js).
      ...(/\bdraws their second card each turn$/i.test(split?.trigger || '') ? { drawOrdinal: 2 } : {}),
      ...(/^when this creature enters and whenever an opponent draws a card except the first one they draw in each of their draw steps$/i.test(split?.trigger || '')
        ? { entersOrOpponentDraw: { exceptFirstOfDrawStep: true } } : {}),
      ...(/^whenever you attack a player$/i.test(split?.trigger || '') ? { playerAttack: 'own' } : {}),
      ...(/^whenever an opponent attacks another one of your opponents$/i.test(split?.trigger || '') ? { playerAttack: 'opponent' } : {}),
      ...(/^whenever a goaded creature attacks$/i.test(split?.trigger || '') ? { goadedAttack: true } : {}),
      // EDHREC cluster 125 — Giggling Skitterspike's three-event compound.
      ...(/^whenever this creature attacks, blocks, or becomes the target of a spell$/i.test(split?.trigger || '') ? { attackBlockOrSpellTargeted: true } : {}),
      ...(/^whenever an attacking creature you control or a blocking creature an opponent controls dies$/i.test(split?.trigger || '')
        ? { combatDeathRoles: true } : {}),
      ...(boardCondition?{interveningIf:{kind:'boardTrigger',condition:boardCondition.kind,...(boardCondition.params?{params:boardCondition.params}:{})}}:{}),
      ...(landComparison ? { interveningIf: { kind: 'subjectHasMoreLands' } } : {}),
      ...(monarchCondition ? { interveningIf: { kind: 'isMonarch' } } : {}),
      ...(noManaSpent ? { interveningIf: { kind: 'noManaSpent' } } : {}),
      ...(mainPhaseCondition ? { interveningIf: { kind: 'yourMainPhase' } } : {}),
      ...(firstCombatCondition ? { interveningIf: { kind: 'firstCombatOfTurn' } } : {}),
      ...(mostLifeCondition ? { interveningIf: { kind: 'attackingMostLife' } } : {}),
      // EDHREC — the cast qualifiers abilityTriggers.js reads: Sram's subtype
      // list (not card types, so subjectTypeOf cannot see them) and Ledger
      // Shredder's ordinal.
      ...(castSubtypes ? { castSubtypes } : {}),
      ...(/^whenever a player casts their second spell each turn$/i.test(split?.trigger || '') ? { castOrdinal: 2 } : {}),
      // EDHREC cluster 141 (review) — "whenever you cast your first spell
      // during each opponent's turn" (Alela, Cunning Conqueror; Wavebreak
      // Hippocamp): the first of that turn; the turn gate reads the rest.
      ...(/^whenever you cast your first spell during each opponent['’]s turn$/i.test(split?.trigger || '') ? { castOrdinal: 1 } : {}),
      // EDHREC cluster 122 — Trouble in Pairs' three-event compound.
      ...(OPPONENT_SECOND_EVENT_RE.test(split?.trigger || '') ? { opponentSecondEvent: true } : {}),
      ...(creatureDeath ? {interveningIf:{kind:'creatureDiedThisTurn'}} : {}),
      ...(conditionalWin ? {interveningIf:{kind:'boardCondition',condition:triggeredEffects[0].condition}} : {}),
      ...(triggeredEffects.length===1&&triggeredEffects[0].boardCondition?{interveningIf:{kind:'boardCondition',condition:triggeredEffects[0].boardCondition}}:{}),
      ...(imprintCharacteristics(card) && triggeredEffects.length===1 && triggeredEffects[0].kind==='exileTarget' &&
        triggeredEffects[0].target==='nontoken creature' ? {imprintCharacteristics:true} : {}),
      ...(oncePerTurn ? { oncePerTurn: true } : {}),
      targetSpec: null,
      confidence: split ? 'parsed' : 'unparsed'
    };
  }

  // Loyalty
  const loyalty = clause.match(LOYALTY_RE);
  if (loyalty) {
    const delta = parseInt(loyalty[1].replace('−', '-'), 10);
    const effects = parseEffectAtoms(loyalty[2]);
    return {
      ...base, kind: 'loyalty',
      costs: [{ kind: 'loyalty', amount: delta }],
      // Without this the log reads "+2: +2: Each player draws a card."
      effectText: loyalty[2].trim(),
      effects,
      // EDHREC cluster 122 — Teferi, Master of Time's loyalty abilities are
      // activated any time he could cast an instant, on any player's turn.
      timing: activatesLoyaltyAtInstantSpeed(card) ? 'instant' : 'sorcery', targetSpec: null,
      confidence: effects.every(e => e.kind !== 'unparsed') ? 'parsed' : 'partial'
    };
  }

  // EDHREC cluster 124 — ninjutsu (CR 702.49): "[Cost], Reveal this card from
  // your hand, Return an unblocked attacking creature you control to its
  // owner's hand: Put this card onto the battlefield from your hand tapped
  // and attacking." A hand ability (commander ninjutsu: the command zone
  // too), open once blockers are declared (the `ninjutsuWindow` condition);
  // the returned creature's defender rides the payment to the entry.
  const ninjutsu = clause.match(/^(commander )?ninjutsu\s*((?:\{[^}]+\})+)\.?$/i);
  if (ninjutsu) return { ...base, kind: 'activated', keyword: 'ninjutsu', activationZone: 'hand',
    ...(ninjutsu[1] ? { commanderNinjutsu: true } : {}),
    costs: [{ kind: 'mana', cost: parseManaCost(ninjutsu[2]) }, { kind: 'returnToHand', filter: 'unblocked attacking creature', unblockedAttacker: true }],
    effects: [{ kind: 'ninjutsu', ...(ninjutsu[1] ? { commanderNinjutsu: true } : {}) }],
    effectText: 'Put this card onto the battlefield tapped and attacking.',
    // Silver-Fur Master: "Ninjutsu abilities you activate cost {1} less to activate."
    activationReduction: { amount: 1, per: 'ninjutsuDiscount' },
    activationCondition: { kind: 'ninjutsuWindow' }, timing: 'instant', targetSpec: null, confidence: 'exact' };

  // Keyword costs (Equip {2}, Cycling {1}, Crew 3)
  const legendaryEquip=clause.match(/^equip legendary creature\s*((?:\{[^}]+\}\s*)+)\.?$/i);
  if(legendaryEquip)return {...base,kind:'activated',keyword:'equip',activationZone:'battlefield',
    costs:[{kind:'mana',cost:parseManaCost(legendaryEquip[1].replace(/\s+/g,''))}],
    effects:[{kind:'equip',raw:clause,target:'target legendary creature you control',legendary:true}],
    timing:'sorcery',targetSpec:{scope:'ownCreature'},confidence:'exact'};
  const keyword = clause.match(KEYWORD_COST_RE);
  if (keyword) {
    const kw = keyword[1].toLowerCase();
    const kwCost = parseManaCost(keyword[2].replace(/\s+/g, ''));
    // EDHREC — HARMONIZE (Nature's Rhythm): "You may cast this card from your
    // graveyard for its harmonize cost. You may tap a creature you control to
    // reduce that cost by an amount of generic mana equal to its power. Then
    // exile this spell." REFUSED as a cast option — the graveyard cast with a
    // creature-tap reduction and an X has no rung — but read as the keyword
    // line it is, so the spell's own search (the sentence beside it) stands
    // alone: a casting modifier is not part of resolution (isCastingModifier).
    // Nothing offers it: the clause stays unparsed and the graveyard surface
    // drops it, the cycling-X precedent.
    if (kw === 'harmonize') {
      return {
        ...base, kind: 'activated', keyword: kw, activationZone: 'graveyard',
        costs: [{ kind: 'mana', cost: kwCost }],
        effects: [{ kind: 'unparsed', raw: clause }],
        timing: 'sorcery', targetSpec: null, confidence: 'unparsed'
      };
    }
    // 0.7.19 — CYCLING is a real activated ability, written without a colon:
    // "{cost}, Discard this card: Draw a card." Until now it compiled to an
    // inert {kind:'cycling'} atom that no emitter had a case for, so the
    // ability was exact, charged mana, and did nothing. The reminder text is
    // the only place the rules meaning is printed and stripReminder deletes
    // it, so the cost and the draw are both written out here — the Fabricate
    // and Hideaway precedent for a keyword whose meaning lives in reminder text.
    //
    // The {kind:'cycling'} atom is retired: it had no consumer anywhere
    // (grepped) and keeping a kind no rung serves is how an ability looks
    // served while emitting nothing.
    if(kw==='transmute'){
      const effectText=`Search your library for a card with mana value ${spellManaValue({...card,xValue:0})}, reveal it, put it into your hand, then shuffle.`;
      const spec=kwCost.x===0?parseSearchSpec('a card',effectText):null;
      return {...base,kind:'activated',keyword:kw,activationZone:'hand',
        costs:[{kind:'mana',cost:kwCost},{kind:'discard',self:true,amount:1}],
        effects:[spec||{kind:'unparsed',raw:clause}],effectText,
        timing:'sorcery',targetSpec:null,confidence:spec?'exact':'unparsed'};
    }
    if (kw === 'cycling') {
      // REFUSED: an X in the cycling cost. Nothing on the activation path asks
      // the player for X — beginAbilityActivation solves with xValue 0 — so
      // offering it would charge {1}{U} for a cost printed {X}{1}{U} and,
      // on Shark Typhoon, hand its "create an X/X Shark" cycle trigger an X
      // that was never chosen. Silence is the safe answer: the clause stays
      // unparsed, `handActivatableAbilities` drops it, and no button appears.
      if (kwCost.x > 0) {
        return {
          ...base, kind: 'activated', keyword: kw, activationZone: 'hand',
          costs: [{ kind: 'mana', cost: kwCost }],
          effects: [{ kind: 'unparsed', raw: clause }],
          timing: 'instant', targetSpec: null, confidence: 'unparsed'
        };
      }
      return {
        ...base, kind: 'activated', keyword: kw, activationZone: 'hand',
        costs: [
          { kind: 'mana', cost: kwCost },
          // `self` names the card itself — cycling discards THIS card, so no
          // picker opens and no other card in hand can pay for it.
          { kind: 'discard', self: true, amount: 1 }
        ],
        effects: [{ kind: 'draw', amount: 1, who: 'you', raw: 'Draw a card.' }],
        // finalizeAbilityActivation puts effectText on the stack item's
        // rulesText; without it the log and the enactor read "Cycling {2}".
        effectText: 'Draw a card.',
        timing: 'instant', targetSpec: null, confidence: 'exact'
      };
    }
    return {
      ...base, kind: 'activated',
      keyword: kw,
      // 0.7.9 — WHERE it is activated from. Every one of these is written the
      // same way, without a colon, but they do not all live in the same zone:
      // equip/fortify/reconfigure act on the battlefield, cycling is activated
      // from HAND, and unearth/embalm/eternalize from the GRAVEYARD. Nothing
      // recorded that, so `activatableAbilities` — which is the battlefield
      // surface — offered all of them on a permanent in play.
      activationZone: KEYWORD_ZONE[keyword[1].toLowerCase()] || 'battlefield',
      costs: [{ kind: 'mana', cost: parseManaCost(keyword[2].replace(/\s+/g, '')) },
        ...(['embalm','eternalize'].includes(kw)?[{kind:'exileSelf',zone:'graveyard'}]:[])],
      effects: [{ kind: keyword[1].toLowerCase(), raw: clause, ...(kw === 'equip' ? {target:'target creature you control'} : {}) }],
      timing: /^(?:equip|fortify|reconfigure|unearth|embalm|eternalize)$/i.test(keyword[1]) ? 'sorcery' : 'instant',
      targetSpec: /^equip|fortify|reconfigure$/i.test(keyword[1]) ? { scope: 'ownCreature' } : null,
      confidence: 'exact'
    };
  }

  // EDHREC cluster 133 — flashback with a non-mana cost, written with a dash:
  // "Flashback—{1}{U}, Pay 3 life." (Deep Analysis), "Flashback—Sacrifice
  // three creatures." (Dread Return). The costs are paid as the card is cast
  // from the graveyard (graveyardCastOptions: the mana as its cost, the rest
  // as additional costs); a cost this engine cannot pay stays unparsed.
  {
    const fb = /^flashback\s*[—-]\s*(.+?)\.?$/i.exec(clause);
    if (fb && !KEYWORD_COST_RE.test(clause)) {
      const atoms = parseCostAtoms(fb[1]) || [];
      // A count this engine can charge: an integer, never X ("Exile X blue
      // cards", "Discard X cards" stay unparsed), and an exile with a number.
      const counted = a => a.kind === 'mana' || (a.kind === 'life' || a.kind === 'discard' ? Number.isInteger(a.amount) && a.amount > 0 : Number.isInteger(a.count) && a.count > 0);
      const ok = atoms.length > 0 && atoms.filter(a => a.kind === 'mana').length <= 1 &&
        atoms.every(a => ['mana', 'life', 'sacrifice', 'discard', 'exile'].includes(a.kind) && !a.self && counted(a));
      return { ...base, kind: 'activated', keyword: 'flashback', activationZone: 'graveyard', costs: ok ? atoms : [],
        effects: [{ kind: 'flashback', raw: clause }], timing: 'instant', targetSpec: null, confidence: ok ? 'exact' : 'unparsed' };
    }
  }

  // 0.7.19 — TYPECYCLING ("Basic landcycling {1}", "Plainscycling {2}",
  // "Mountaincycling {2}"). KEYWORD_COST_RE lists the literal word `cycling`
  // and is anchored, so every one of these compiled as unparsed SPELL text and
  // nothing downstream could see it. Same shape as cycling above — a hand
  // activated ability whose cost is mana plus discarding itself — but the
  // effect is the tutor the reminder text describes rather than a draw.
  //
  // The filter goes through parseSearchSpec, the SAME function every printed
  // "Search your library for …" sentence uses, so the vocabulary cannot drift
  // into a second copy. The sentence is synthesized from the printed reminder
  // wording because stripReminder has already deleted the real one.
  // parseSearchSpec returning null (a filter phrase the closed vocabulary
  // cannot express) falls through to silence rather than guessing a filter.
  const landcycling = clause.match(LANDCYCLING_RE);
  if (landcycling) {
    const lcCost = parseManaCost(landcycling[2].replace(/\s+/g, ''));
    const typeWord = landcycling[1].replace(/cycling$/i, '');
    const filterPhrase = /^basic land$/i.test(typeWord)
      ? 'a basic land card'
      : `a ${typeWord} card`;
    const spec = parseSearchSpec(filterPhrase,
      `Search your library for ${filterPhrase}, reveal it, put it into your hand, then shuffle.`);
    if (spec && lcCost.x === 0) {
      return {
        ...base, kind: 'activated', keyword: 'landcycling', activationZone: 'hand',
        costs: [
          { kind: 'mana', cost: lcCost },
          { kind: 'discard', self: true, amount: 1 }
        ],
        effects: [{ ...spec, raw: clause }],
        effectText: `Search your library for ${filterPhrase}, reveal it, put it into your hand, then shuffle.`,
        timing: 'instant', targetSpec: null, confidence: 'exact'
      };
    }
  }

  // 0.7.1 Q4 — a bare "Kicker {N}" LINE. The cost is already charged: the cast
  // flow reads it straight off the rules text through `getKickerCost`, exactly
  // as Squad's is. What the line did was compile as unparsed SPELL text, and
  // architecture rule 9 then refused the whole card for it — Rite of
  // Replication's real clause never got a hearing. Filed as an additionalCost
  // carrying NO cost atoms: it charges nothing (additionalCastCosts flatMaps
  // `a.costs || []`) and leaves the ability denominator, mirroring the 0.6.2
  // Squad audit fix rather than inventing a new shape.
  // 0.7.19 — Multikicker, filed exactly as Kicker above and for the same
  // reason: the line compiled as unparsed SPELL text and rule 9 refused the
  // whole card for it. Carries NO cost atoms — the cast flow charges it from
  // `getMultikickerCost` — so it charges nothing here and drops out of the
  // ability denominator.
  if (REPLICATE_HORROR_LINE.test(clause) && replicateTapCost(card)) {
    return {...base,kind:'additionalCost',keyword:'replicate',costs:[replicateTapCost(card)],
      effects:[],timing:null,targetSpec:null,confidence:'exact'};
  }
  if (ESCALATE_TAP_LINE_RE.test(clause)) {
    return {...base,kind:'additionalCost',keyword:'escalate',
      costs:[{kind:'tapOther',count:1,filter:'creature'}],effects:[],timing:null,targetSpec:null,confidence:'exact'};
  }
  // EDHREC cluster 115 — "Escalate {G}" (Collective Resistance): that much
  // more mana for each mode chosen beyond the first, added to the cost the
  // cast pays (additionalCastCosts multiplies it by the modes chosen).
  const entwine = ENTWINE_LINE_RE.exec(clause);
  if (entwine) {
    return {...base,kind:'additionalCost',keyword:'entwine',
      costs:[{kind:'mana',cost:parseManaCost(entwine[1])}],effects:[],timing:null,targetSpec:null,confidence:'exact'};
  }
  const escalateMana = ESCALATE_MANA_LINE_RE.exec(clause);
  if (escalateMana) {
    return {...base,kind:'additionalCost',keyword:'escalate',
      costs:[{kind:'mana',cost:parseManaCost(escalateMana[1])}],effects:[],timing:null,targetSpec:null,confidence:'exact'};
  }
  if (KICKER_LINE_RE.test(clause) || MULTIKICKER_LINE_RE.test(clause)) {
    return {
      ...base, kind: 'additionalCost', costs: [], effects: [], timing: null,
      targetSpec: null, confidence: 'exact'
    };
  }

  // 0.7.4 T4 — Fabricate N. The reminder text is the ONLY place the rules
  // meaning is written, and stripReminder deletes it, so the bare keyword
  // line compiled as unparsed spell text and no ETB ever existed — reported
  // live as "Marionette Master did not ask me which fabricate trigger I
  // wanted". Expanded here into the real two-option choice ETB (a synthetic
  // trigger, the Saga-chapter precedent), served end to end by machinery
  // that already exists: the funnel refuses any chooseOne inline, the
  // trigger stacks, and the Z5 choice rung asks the player (the AI takes
  // option 0, the printed first option — counters). The token option's
  // explicit typeLine is load-bearing: TOKEN_NOISE drops 'artifact', and a
  // non-artifact Servo would never feed Marionette's own drain.
  // 0.7.7 W5 — Hideaway N. Reported live: "No hideaway triggers for Cemetery
  // Tampering." Like Fabricate below it, the keyword's rules meaning lives
  // ONLY in the reminder text that stripReminder deletes, so the line
  // compiled as unparsed spell text — and the bus still stacked a hollow ETB
  // (hasSelfTrigger reads the raw reminder), handing the enactor a wrapper
  // whose text read only "Enters the battlefield ability of X." The enactor
  // cannot serve it either: it is not allowed to grant play permissions.
  // Expanded here into the look-pick shape the engine already serves, with
  // 'exile' as the destination.
  //
  // DECLARED LIMIT: the card is exiled FACE UP. There is no face-down
  // representation anywhere in this engine, and the enactor prompt names
  // every exiled card, so hiding it would be a claim the code cannot keep.
  const hideaway = clause.match(/^hideaway (\d+)\.?$/i);
  if (hideaway) {
    const n = parseInt(hideaway[1], 10);
    // 0.7.7 review — DO NOT hide a card away that can never come back.
    //
    // Exiling is the cost half of hideaway; the payoff is a separate sentence
    // ("you may play the exiled card…") with its own condition. Cemetery
    // Tampering's condition is a graveyard count, which H1 taught the compiler
    // to read. Mosswort Bridge's is "creatures you control have total power 10
    // or greater" and Spinerock Knoll's is "an opponent was dealt 7 or more
    // damage this turn" — neither readable, and the enactor is explicitly
    // forbidden from granting play permissions, so nothing downstream can give
    // the card back. Expanding anyway turns a land that did NOTHING at v0.7.6
    // into a strict one-card loss every game, which is worse than the bug.
    //
    // Found by the whole-diff review after H4 made these two lands' ETB fire
    // for the first time. Rule 9: refuse the keyword whole, and the card falls
    // to the enactor exactly as it did before.
    //
    // The discriminator is where the condition sits. Cemetery Tampering's is
    // LEADING — "Then if there are twenty or more cards in your graveyard, you
    // may play the exiled card" — which H1's conditional parser reads. The two
    // lands' are TRAILING — "play the exiled card without paying its mana cost
    // IF creatures you control have total power 10 or greater" — which the
    // playHideaway template does not, and which is exactly why their payoff
    // compiles to `unparsed`.
    if (!hasReclaimablePayoff(stripReminder(card?.rulesText || ''))) {
      return { ...base, kind: 'spell', effects: [{ kind: 'unparsed', raw: clause }], confidence: 'none' };
    }
    return {
      ...base, kind: 'triggered', keyword: 'hideaway',
      trigger: 'When this permanent enters',
      effects: [
        { kind: 'lookTopN', amount: n, raw: `look at the top ${n} cards of your library` },
        // `{ any: true }` rather than a noun: hideaway hides ANY one of the
        // looked-at cards, and this is the one filter shape BOTH readers
        // understand — matchesSearchFilter (the AI's pick) and the picker's
        // buildSelectableCheck (the player's). A bare string satisfies
        // neither, which is how the first cut left every card unselectable.
        { kind: 'takeLooked', filter: { any: true }, to: 'exile', hideaway: true, raw: 'exile one' },
        { kind: 'bottomRest', raw: 'put the rest on the bottom in a random order' }
      ],
      costs: [], timing: null, targetSpec: null, confidence: 'exact'
    };
  }

  const fabricate = clause.match(/^fabricate (\d+)\.?$/i);
  if (fabricate) {
    const n = parseInt(fabricate[1], 10);
    return {
      ...base, kind: 'triggered', keyword: 'fabricate',
      trigger: 'When this creature enters',
      effects: [{
        kind: 'chooseOne',
        options: [
          [{ kind: 'counter', amount: n, counterType: '+1/+1', target: 'this creature', raw: `put ${n} +1/+1 counter(s) on it` }],
          [{ kind: 'token', amount: n, power: 1, toughness: 1, color: 'colorless',
             name: 'Servo', subtype: 'Servo', typeLine: 'Token Artifact Creature — Servo',
             raw: `create ${n} 1/1 colorless Servo artifact creature token(s)` }]
        ],
        labels: [`Put ${n} +1/+1 counter${n === 1 ? '' : 's'} on it`,
                 `Create ${n} 1/1 colorless Servo artifact creature token${n === 1 ? '' : 's'}`],
        raw: clause
      }],
      costs: [], timing: null, targetSpec: null, confidence: 'exact'
    };
  }

  // EDHREC cluster 119 — "Station" (its reminder is struck): tap another
  // untapped creature you control, put charge counters equal to its power on
  // this permanent, as a sorcery. The power is read at resolution, or as the
  // creature last existed if it has left (costPaid.tappedPowers).
  if (/^station$/i.test(clause)) {
    const bands = [...new Set(String(card?.rulesText || '').split('\n').map(stationBandOf).filter(n => n !== null))];
    return {
      ...base, kind: 'activated', keyword: 'station',
      costs: [{ kind: 'tapOther', amount: 1, filter: 'creature' }],
      effectText: `Put charge counters equal to the tapped creature's power on "${name(card)}".${bands.length ? ` Its station abilities turn on at ${bands.map(n => `${n}+`).join(' and ')} charge counters.` : ''}`,
      effects: [{ kind: 'stationCharge' }],
      timing: 'sorcery', targetSpec: null, confidence: 'exact'
    };
  }

  const crew = clause.match(CREW_RE);
  if (crew) {
    return {
      ...base, kind: 'activated', keyword: 'crew',
      costs: [{ kind: 'crew', power: parseInt(crew[1], 10) }],
      effects: [{ kind: 'crew', raw: clause }],
      timing: 'instant', targetSpec: null, confidence: 'exact'
    };
  }

  // Activated: <costs> : <effects>. The cost list must parse in full.
  const colon = clause.indexOf(':');
  if (colon > 0) {
    // 0.7.4 T7 — an ability WORD on an activated ability ("Endurant — Pay 3
    // life: …"). stripAbilityWord fires only before trigger keywords (its
    // lookahead is load-bearing for "Choose one —" lists), so every
    // Word — cost: effect clause compiled as dead unparsed text — SEVEN
    // corpus abilities, Arco-Flagellant's Endurant and Inquisitor Greyfax's
    // Hunt for Heresy among them. The retry is gated on parseCostAtoms's
    // all-or-nothing rule, which is the same guard the lookahead provides:
    // a mode list's left-of-colon never parses entirely as cost atoms.
    let left = clause.slice(0, colon);
    // EDHREC — the ability word that names the hand activation (Channel).
    const channelWord = /^Channel\s+—\s+/i.test(left.trim());
    let costs = parseCostAtoms(left, card);
    if (!costs) {
      const stripped = left.replace(/^(?:•\s*)?[A-Z][\w'’-]*(?: [A-Za-z'’-]+)*\s+—\s+/, '');
      if (stripped !== left) {
        const retry = parseCostAtoms(stripped, card);
        if (retry) costs = retry;
      }
    }
    if (costs) {
      // EDHREC cluster 140 — a card called by its own name in its activated
      // effect ("Dina gets +X/+0 until end of turn, where X is the
      // sacrificed creature's power"): the self-pump "This creature gets …".
      const namedSelf = clause.slice(colon + 1).trim().match(/^(.+?) gets (?=[+-])/);
      const effectText = namedSelf && !/^(?:this|target|each|another|enchanted|equipped)\b/i.test(namedSelf[1]) && namesCard(namedSelf[1], card)
        ? `This creature gets ${clause.slice(colon + 1).trim().slice(namedSelf[0].length)}` : clause.slice(colon + 1).trim();
      // EDHREC cluster 134 — a dig's X may be the creatures the cost tapped
      // (Belisarius Cawl's "Tap X untapped creatures you control").
      let effects = parseEffectAtoms(effectText).map(e=>e.xFrom?.kind==='costX'
        ? costs.some(c=>c.kind==='mana'&&c.cost.x>0) ? {...e,xFrom:{kind:'activationX'}}
          : e.kind==='libraryDig'&&costs.some(c=>c.kind==='tapOther'&&c.amount==='X') ? {...e,xFrom:{kind:'costPaid.tapped'}}
          : {kind:'unparsed',raw:e.raw} : e);
      const activationLimit=effects.find(e=>e.kind==='activationLimit');
      if(activationLimit)effects=effects.filter(e=>e.kind!=='activationLimit');
      // 0.7.19 — "Activate only as a sorcery" is a fact about the ABILITY,
      // not an effect: hoisted onto `timing` and dropped from the list (the
      // kickedInstead folding precedent), so the readable effects beside it
      // are not refused over a rider another layer already enforces.
      const timingAtom = effects.find(e => e.kind === 'activationTiming');
      if (timingAtom) effects = effects.filter(e => e.kind !== 'activationTiming');
      // 0.8.4 S16 — "Activate only if …" this engine CAN check (Shifting
      // Woodland's delirium): hoisted onto `activationCondition` on the same
      // terms, and validateCosts enforces it on every surface.
      const conditionAtom = effects.find(e => e.kind === 'activationCondition');
      if (conditionAtom) effects = effects.filter(e => e.kind !== 'activationCondition');
      // EDHREC — Channel's cost rider is a fact about the COST (hoisted, dropped
      // from the list); the tokens' haste sentence folds onto the token atom.
      const reductionAtom = effects.find(e => e.kind === 'activationReduction');
      if (reductionAtom) effects = effects.filter(e => e.kind !== 'activationReduction');
      effects = foldTokenHaste(effects);
      if (costs.some(c=>c.kind==='mana' && c.cost.x>0)) effects=bindCostXTokens(effects,'activationX');
      // 0.7.19 — a pumpX's X is the count the COST consumed; on an ability
      // whose cost list records no 'X' count there is nothing to read, so the
      // atom re-tags unparsed and the ability refuses whole downstream.
      if (effects.some(e => e.kind === 'pumpX' && e.xFrom?.kind==='costPaid.sacrificed') &&
          !costs.some(c => c.count === 'X' || c.amount === 'X')) {
        effects = effects.map(e => e.kind === 'pumpX' && e.xFrom?.kind==='costPaid.sacrificed' ? { kind: 'unparsed', raw: e.raw } : e);
      }
      const mana = isMana(effects);
      return {
        ...base,
        kind: mana ? 'mana' : 'activated',
        ...(effects.some(e=>e.counterPayment)?{counterSourceName:name(card)}:{}),
        ...(activationLimit?{activationLimit:activationLimit.limit}:{}),
        costs,
        effects,
        ...(isGraveyardReturnAbility({ effects }) ? { activationZone: 'graveyard' } : {}),
        // EDHREC — a hand cost (Channel's discard, the Spirit Guides' exile) or
        // a self-move out of the hand (Talon Gates) makes a HAND ability; the
        // Channel word rides as the keyword the hand button names.
        ...(handActivationShape(costs, effects) ? { activationZone: 'hand', ...(channelWord ? { keyword: 'channel' } : {}) } : {}),
        ...(reductionAtom ? { activationReduction: { amount: reductionAtom.amount, per: reductionAtom.per } } : {}),
        // The clause right of the colon — what the ability actually does,
        // without repeating the cost. Logs and the enactor read this.
        effectText,
        // Mana abilities never use the stack; everything else is instant
        // speed unless a sorcery-only rider says otherwise.
        // 0.6.5 K3 — CR 716.2b: a Class's level-up is sorcery-speed, and the
        // card states it once in reminder text at the top ("Gain the next level
        // as a sorcery to add its ability") rather than on each level line, so
        // the rider test below can never see it.
        ...(timingAtom?.step ? { activationStep: timingAtom.step } : {}),
        ...(timingAtom?.timing === 'combat' ? { activationPhase: 'combat' } : {}),
        ...(timingAtom?.timing==='ownTurn' || conditionAtom?.ownTurn || /\bactivate\b[^.]*\bonly during your turn\b/i.test(clause) ? {activationTurn:'own'} : {}),
        timing: (timingAtom?.timing === 'sorcery' || conditionAtom?.sorcery || effects.some(e => e.kind === 'levelUp')) ? 'sorcery'
          : /activate (?:this ability )?only any time you could cast a sorcery/i.test(clause)
            ? 'sorcery' : 'instant',
        targetSpec: effects.some(e => /^target/i.test(e.raw || '')) ? { scope: 'any' } : null,
        ...(conditionAtom ? { activationCondition: conditionAtom.condition } : {}),
        // 'partial' = the cost is known but at least one effect isn't. Still
        // activatable: we can charge the right cost and hand ability.raw to
        // the enactor. Refusing to activate these would throw away most of
        // the parser's value.
        confidence: effects.every(e => e.kind !== 'unparsed') ? 'parsed' : 'partial'
      };
    }
  }

  // CDA-defined P/T (CR 604.3) — statics.js owns it, exactly like an anthem:
  // computeStatics evaluates the count and getStats reads the base. Claim
  // ONLY what parseCdaStats itself says it can read — the same function the
  // engine executes with, so this cannot drift into claiming Tarmogoyf's
  // "card types among cards", which stays unparsed and scores honestly.
  if (everyCreatureTypeGrantOf(clause) || creatureLandGrantOf(clause) || parseCdaStats(card, clause)?.readable) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }

  // Static — statics.js owns these. Checked after the activated test so that
  // "{2}: Creatures you control get +1/+1 until end of turn" stays an
  // activated ability rather than becoming a permanent anthem.
  //
  // 0.3.4 V4: "until end of turn" is the line between the two. An ANTHEM is
  // ongoing and belongs to statics.js; a PUMP is a one-shot and belongs to the
  // mass-grant/mass-pump templates. STATIC_RE matches "creatures you control
  // get/gain" either way, so without this guard Boros Charm's and Return of
  // the Wildspeaker's modes compiled to an empty static and did nothing.
  // 0.7.0 P6 — STATIC_RE requires "(equipped|enchanted) creature (gets|has)"
  // ADJACENT, so a conditional attach clause ("As long as enchanted creature is
  // green, it gets +1/+1 and has vigilance") never reached this branch and
  // compiled as unparsed spell text. `attachClauseServed` is statics.js's own
  // answer to whether its scan can read the sentence — asked rather than
  // re-derived, so architecture rule 9 holds: the compiler claims the clause
  // only where the rung can actually execute it.
  // 0.7.19 — `selfCountBoostServed` joins the pair for the reason rule 9 gives:
  // the compiler may only file a clause as `static` when the statics scan can
  // actually read it, and Nighthowler's "+X/+X, where X is …" is a shape
  // STATIC_RE's printed [+-]\d+ cannot see.
  if ((powerBlockRestrictionOf(clause) || powerTriggerDoublerOf(clause) || STATIC_RE.test(clause) || attachClauseServed(clause) || selfCountBoostServed(clause, card) || activationHasteServed(clause) || namedActivationProhibitionServed(clause) || activationProhibitionOf(clause) || castLimitClause(clause) || combatLimitClause(clause, card)) &&
      !/until end of turn/i.test(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }

  // 0.7.20 ZD — "You may play an additional land on each of your turns." A
  // static owned by services/triggers.js's extraLandsPerTurnOf, which both
  // land-play gates read. Claimed here only where that reader reads it —
  // architecture rule 9, the attachClauseServed contract.
  if (extraLandStaticServed(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  // 0.7.22 ZM — "You may play lands from your graveyard", the same way.
  if (graveyardLandPlayServed(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  // 0.8.0 S6 — "You may play lands from the top of your library" and the
  // reveal/look statics beside it (Oracle of Mul Daya, Courser of Kruphix),
  // claimed where services/triggers.js reads them. Citadel's "play lands AND
  // cast spells" claims only when the sentence carries no life-for-mana tail:
  // the cast half is not served, and a half-claim is what rule 9 forbids.
  if (attackTaxShape(clause) || libraryCastingOf(clause) || (topLandPlayServed(clause) && !/cast spells/i.test(clause))) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  if (topRevealedServed(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  // 0.8.0 S7 — the untap-step statics (Mana Vault, the Monoliths, Bender's
  // Waterskin), claimed where gameEngine's untap step reads them.
  if (staysTappedServed(clause) || untapsOnOthersServed(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  // EDHREC cluster 61 — Moraug's per-attack anthem (statics.js's scan reads
  // it) and Port Razer's "can't attack a player it has already attacked this
  // turn" (attackers.js canAttackSeat reads it).
  if (/^each creature you control gets [+-]\d+\/[+-]\d+ for each time it has attacked this turn\.?$/i.test(clause) ||
      /^this creature can['’]t attack a player it has already attacked this turn\.?$/i.test(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  // EDHREC cluster 149 — "This creature can only attack alone" (Master of
  // Cruelties), claimed where the attack declaration reads it
  // (engine/attackers.js `attacksOnlyAlone`).
  if (/^(?:this creature|~) can only attack alone\.?$/i.test(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  // 0.8.0 S11 — "attacks each combat if able", claimed where the attack
  // declaration (engine/attackers.js) reads it.
  if (mustAttackServed(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }
  // 0.7.21 ZH — a transform Aura's sentence ("Enchanted creature loses all
  // abilities and is a green Elk creature with base power and toughness
  // 3/3"), claimed only where statics.js's reader reads it.
  if (attachTransformServed(clause)) {
    return { ...base, kind: 'static', costs: [], effects: [], timing: null, targetSpec: null, confidence: 'exact' };
  }

  // Everything else is spell text / an unreadable clause.
  // 0.8.4 S18 — "Exile Teferi's Protection." on an instant or sorcery: the
  // spell's own disposal, by name or as "this spell". Only a non-permanent
  // card can say it of itself as an EFFECT; on a permanent the same words
  // are a cost (parseCostAtoms's exileSelf) or an effect on the permanent.
  {
    const tl = String(card?.typeLine || '').toLowerCase();
    const selfExile = clause.trim().replace(/\.$/, '').match(/^exile (this spell|~|.+)$/i);
    const said = String(selfExile?.[1] || '').toLowerCase().replace(/[‘’]/g, "'");
    if (/\binstant\b|\bsorcery\b/.test(tl) && selfExile &&
        (/^(this spell|~)$/.test(said) || (name(card) && said === name(card).toLowerCase().replace(/[‘’]/g, "'")))) {
      return {
        ...base, kind: 'spell', costs: [], effects: [{ kind: 'exileSelfSpell', raw: clause }],
        timing: null, targetSpec: null, confidence: 'parsed'
      };
    }
  }
  const effects = parseEffectAtoms(clause).map(atom => {
    if(readsCostX(atom))return /\{X\}/i.test(card?.manaCost||'')
      ? rebindCostX(atom,'spellX') : {kind:'unparsed',raw:atom.raw};
    const self = atom.kind === 'unparsed' && String(atom.raw || '').match(/^exile (.+?)\.?$/i);
    return /\b(?:instant|sorcery)\b/i.test(card?.typeLine || '') && self &&
      (self[1].toLowerCase() === String(name(card)).toLowerCase() || /^this spell$/i.test(self[1]))
      ? {kind:'exileSelfSpell',raw:atom.raw} : atom;
  });
  return {
    ...base, kind: 'spell', costs: [], effects, timing: null, targetSpec: null,
    confidence: effects.every(e => e.kind !== 'unparsed') ? 'parsed' : 'unparsed'
  };
};

// ---------------------------------------------------------------------------
// Registry — exact overrides for cards the templates get wrong
// ---------------------------------------------------------------------------

const REGISTRY = {};

/** Register an exact ability list for a card name (overrides the parser). */
export const registerAbilities = (cardName, abilities) => {
  REGISTRY[String(cardName).toLowerCase()] = abilities;
};

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * compileAbilities(card) -> Ability[]. Pure and cheap; callers that need it
 * per-render memoize on card identity.
 */
// ---------------------------------------------------------------------------
// Modal spells (0.3.4 V4)
// ---------------------------------------------------------------------------
//
// "Choose one —" followed by • bullet lines. splitClauses hands those back as
// separate clauses, so they are regrouped here before classification.
//
// Measuring first showed the choice UI was never what blocked these cards:
// almost none of the MODES compiled, so a picker would have unlocked nothing.
// The mass grant / mass pump / exile-all templates came first for that reason,
// and this is what completes the arc.
const MODAL_HEAD_RE = /^choose (one|two|three|one or more|up to one|up to two)\s*[—-]?\s*\.?$/i;
// 0.6.2 G4 — the same header with a TRIGGER or COST in front of it: "When this
// creature enters, choose one —". A modal SPELL prints the header on its own
// line, which is why only the bare form existed; a modal ABILITY prints its
// condition first, and the bullets that follow were being compiled as three
// unrelated unreadable clauses.
// 0.8.1 — and the ACTIVATED form, "Sacrifice another Serpent: Choose one —"
// (Koma, Cosmos Serpent): the separator is a colon, and the colon travels
// on the condition so classifyModal reads a cost rather than a trigger.
const MODAL_ABILITY_HEAD_RE = /^(.*\S)\s*([,:])\s*choose (one|two|three|one or more|up to one|up to two)( that hasn't been chosen this turn)?\s*[—–-]?\s*\.?$/i;
// Akroma's Will and Jeska's Will: "Choose one. If you control a commander as
// you cast this spell, you may choose both instead."
const MODAL_HEAD_COMMANDER_RE = /^choose (one|two)\.\s*if you control (?:a|your) commander[^.]*\.?$/i;

const CHOOSE_COUNTS = { one: 1, two: 2, three: 3, four: 4, five: 5, 'one or more': 'any', 'up to one': 1, 'up to two': 2 };
// EDHREC cluster 130 — the Confluences: "Choose three. You may choose the same
// mode more than once." A mode chosen twice is treated as if it appeared twice
// (CR 700.2d), so the modes are expanded when the card is compiled.
const MODAL_HEAD_REPEAT_RE = /^choose (one|two|three|four|five)\.\s*you may choose the same mode more than once\.?$/i;
// EDHREC cluster 130 — Flame of Anor: "Choose one. If you control a Wizard as
// you cast this spell, you may choose two instead."
const MODAL_HEAD_CONTROLS_RE = /^choose (one|two)\.\s*if you control (?:a|an) (?!commander\b)([a-z][a-z-]*) as you cast this spell,\s*you may choose (two|three) instead\.?$/i;

/**
 * Regroups a "Choose one —" header and its bullets into one modal clause.
 * Returns the clause list with the group replaced, or the input unchanged.
 */
const groupModalClauses = (clauses) => {
  const out = [];
  // EDHREC cluster 130 — an Entwine line lets the spell choose every mode.
  const entwined = clauses.some(c => typeof c === 'string' && ENTWINE_LINE_RE.test(c.trim()));
  for (let i = 0; i < clauses.length; i++) {
    const head = clauses[i];
    // EDHREC cluster 115 — Spree: the "+ {cost} — effect" lines under the
    // keyword are one "choose one or more" modal whose modes carry their own
    // costs. The keyword line stays, as the casting property it is.
    if (typeof head === 'string' && /^spree\.?$/i.test(head.trim())) {
      const modes = [], modeCosts = [];
      let j = i + 1;
      while (j < clauses.length && typeof clauses[j] === 'string' && SPREE_MODE_RE.test(clauses[j].trim())) {
        const m = SPREE_MODE_RE.exec(clauses[j].trim());
        modeCosts.push(m[1]); modes.push(m[2].trim());
        j++;
      }
      out.push(head);
      if (modes.length === 0) continue;
      out.push({ __modal: true, raw: ['Choose one or more —', ...modes.map((m, k) => `• + ${modeCosts[k]} — ${m}`)].join('\n'),
        condition: null, choose: 'any', bothIfCommander: false, spree: true, modeCosts, modes });
      i = j - 1;
      continue;
    }
    // EDHREC cluster 135 — Tiered: "• Name — {cost} — effect" bullets, one
    // chosen, its cost added. A spree whose cast takes exactly one mode, so
    // every spree reader (the added cost, the validator, the practice seat's
    // one-mode trim) serves it unchanged. The keyword line stays, as the
    // casting property it is.
    if (typeof head === 'string' && TIERED_HEAD_RE.test(head.trim())) {
      const modes = [], modeCosts = [];
      let j = i + 1;
      while (j < clauses.length && typeof clauses[j] === 'string' && TIERED_MODE_RE.test(clauses[j].trim())) {
        const m = TIERED_MODE_RE.exec(clauses[j].trim());
        modeCosts.push(m[2]); modes.push(`${m[1].trim()} — ${m[3].trim()}`);
        j++;
      }
      out.push(head);
      if (modes.length === 0) continue;
      out.push({ __modal: true, raw: ['Choose one —', ...modes.map((m, k) => `• ${modeCosts[k]} — ${m}`)].join('\n'),
        condition: null, choose: 1, bothIfCommander: false, spree: true, tiered: true, modeCosts, modes });
      i = j - 1;
      continue;
    }
    const plain = head.match(MODAL_HEAD_RE);
    const withCommander = head.match(MODAL_HEAD_COMMANDER_RE);
    const repeat = head.match(MODAL_HEAD_REPEAT_RE);
    const controlsBonus = head.match(MODAL_HEAD_CONTROLS_RE);
    const bonusCount = controlsBonus ? parseCountPhrase(`${controlsBonus[2]}s you control`) : null;
    const withBonus = controlsBonus && bonusCount ? controlsBonus : null;
    const asAbility = (!plain && !withCommander && !repeat && !withBonus) ? head.match(MODAL_ABILITY_HEAD_RE) : null;
    if (!plain && !withCommander && !repeat && !withBonus && !asAbility) { out.push(head); continue; }

    const modes = [];
    let j = i + 1;
    while (j < clauses.length && /^\s*•/.test(clauses[j])) {
      modes.push(clauses[j].replace(/^\s*•\s*/, '').trim());
      j++;
    }
    if (modes.length === 0) { out.push(head); continue; }
    const matched = plain || withCommander || repeat || withBonus || asAbility;
    out.push({
      __modal: true,
      ...(repeat ? { repeatModes: true } : {}),
      ...(entwined && !asAbility ? { entwine: true } : {}),
      ...(withBonus ? { modeBonus: { count: bonusCount, max: CHOOSE_COUNTS[withBonus[3].toLowerCase()] } } : {}),
      raw: [head, ...modes.map(m => `• ${m}`)].join('\n'),
      // 0.6.2 G4 — the condition the modes hang off, or null for a modal
      // spell (whose "condition" is simply being cast).
      condition: asAbility ? `${asAbility[1].trim()}${asAbility[2] === ':' ? ':' : ''}` : null,
      choose: CHOOSE_COUNTS[matched[asAbility ? 3 : 1].toLowerCase()] ?? 1,
      // EDHREC cluster 135 — "choose up to one": no mode is forced.
      ...(/^up to\b/i.test(matched[asAbility ? 3 : 1] || '') ? { upTo: true } : {}),
      bothIfCommander: !!withCommander,
      ...(asAbility?.[4]?{modeOncePerTurn:true}:{}),
      modes
    });
    i = j - 1;
  }
  return out;
};

/**
 * EDHREC cluster 135 — one mode of a collapsed modal trigger as the whole
 * ability: its effects and text, the trigger's id, condition and
 * intervening-if kept, and `modeSlice` naming the mode. Every trigger rung that
 * reads `card.ability` then serves the mode as it serves a one-mode ability.
 */
export const collapsedModeAbility = (ability, index) => {
  const mode = ability?.modes?.[index];
  if (!mode) return null;
  const rest = { ...ability };
  for (const key of ['modes', 'announcedModes', 'collapseModes', 'choose', 'bothIfCommander']) delete rest[key];
  return { ...rest, effects: mode.effects, effectText: mode.text, raw: mode.text, modeSlice: { index, text: mode.text }, confidence: 'parsed' };
};

/**
 * 0.6.5 K1 — which STAGE of its card an ability belongs to.
 *
 * Three printed families put several abilities on one permanent and let the
 * permanent's state decide which of them exist:
 *
 *   Class    "{1}{R}: Level 2" and everything printed AFTER it, until the next
 *            level marker. Positional — the card states the band by layout, not
 *            by wording, which is why this runs over the clause list rather than
 *            over each clause alone.
 *   Saga     "I —", "II —", "III —".
 *   mode     "• Khans —", "• Dragons —" under an as-enters "choose X or Y".
 *
 * An ability with no stage is unstaged and always live, so every card that works
 * today is untouched.
 *
 * THE BUG THIS EXISTS FOR: Barbarian Class's level-3 ability
 * ("Whenever a creature you control attacks alone…") was classified, matched by
 * `matchTriggeredAbilities` on the attack event, and `triggerReachable` returned
 * true — while the Class sat at level 1 with no level counters at all. Measured,
 * not inferred. Practice Mode was saved only by accident: the effect is unparsed
 * so it emits nothing and drops to the enactor, which with an LLM configured is
 * handed a trigger the card does not have yet. 0.6.3 H3 closed exactly this for
 * the STATICS rung and left the trigger rung open.
 */
const LEVEL_MARKER_RE = /^(?:\{[^}]*\}\s*,?\s*)+:\s*level\s+(\d+)$/i;
const CHAPTER_MARKER_RE = CHAPTER_LINE;
const MODE_BULLET_RE = /^\s*•\s*([A-Za-z][\w' -]*?)\s*[—–-]\s*/;
const AS_ENTERS_MODE_RE = /\bas [^,]+ enters(?: the battlefield)?, choose ([A-Za-z]+) or ([A-Za-z]+)\b/i;



const stagesForClauses = (clauses, card) => {
  const typeLine = String(card?.typeLine || '').toLowerCase();
  const isClass = /\bclass\b/.test(typeLine);
  const isSaga = /\bsaga\b/.test(typeLine);
  const modeNames = AS_ENTERS_MODE_RE.exec(String(card?.rulesText || ''));

  const stages = new Array(clauses.length).fill(null);
  let level = null;
  // EDHREC cluster 119 — a station band: "N+ | …" and every line after it
  // until the next band (engine/station.js). The frame prints the bands last,
  // so nothing after the first header is unbanded.
  const station = hasStationBands(card);
  let band = null;
  clauses.forEach((clause, i) => {
    const raw = typeof clause === 'string' ? clause.trim() : String(clause?.raw || '').trim();

    if (station) {
      const header = stationBandOf(raw);
      if (header !== null) band = header;
      if (band !== null) stages[i] = { kind: 'station', n: band };
      return;
    }

    if (isClass) {
      const marker = LEVEL_MARKER_RE.exec(raw);
      if (marker) {
        // The level-up ability itself is always available — it is how you get
        // there. Everything printed after it belongs to the level it grants.
        level = Number(marker[1]);
        return;
      }
      if (level !== null) stages[i] = { kind: 'level', n: level };
      return;
    }

    if (isSaga) {
      const chapter = CHAPTER_MARKER_RE.exec(raw);
      if (chapter) stages[i] = { kind: 'chapter', n: romanNumber(chapter[1]) };
      return;
    }

    if (modeNames) {
      const bullet = MODE_BULLET_RE.exec(raw);
      if (!bullet) return;
      const picked = bullet[1].toLowerCase();
      // Only the names the header actually offered. A bullet naming anything
      // else is not a mode of this card and must not be gated as one.
      if (picked === modeNames[1].toLowerCase() || picked === modeNames[2].toLowerCase()) {
        stages[i] = { kind: 'mode', name: picked };
      }
    }
  });
  return stages;
};

/**
 * 0.6.5 K1 — does this permanent currently HAVE this ability?
 *
 * THE shared answer, with the same no-drift contract `ownsStaticGrant`,
 * `decisionServedTrigger` and `hasCostModifier` already carry: every consumer
 * that decides whether an ability exists asks this, and `coverage-report` asks
 * it too, so the measurement cannot count an ability the game will not fire.
 *
 * Unstaged is always live. A stage the permanent has not reached is not.
 */
/**
 * 0.6.5 K1 — can the engine put a permanent INTO this stage at all?
 *
 * Separate from `abilityIsLive`, and the separation is the point.
 * `abilityIsLive` answers "does this permanent have this ability right now",
 * which is a question about the board. This answers "could it ever", which is a
 * question about what the ENGINE can do — and it is what `coverage-report` has
 * to ask, because counting an ability whose stage nothing can reach is the
 * over-count trap this project has hit at every new rung.
 *
 * It is a hand-maintained capability list on purpose. Each milestone that builds
 * one of these flips its flag in the same commit, so the coverage movement it
 * claims is exactly the movement it caused:
 *
 *   mode     K2 — the as-enters named-mode choice
 *   level    K3 — the `Level N` atom and LEVEL_UP
 *   chapter  K4 — lore counters on entry and after the draw step
 *
 * Same no-drift contract as `triggerReachable`: one answer, engine and report.
 */
export const STAGE_MACHINERY = {
  mode: true,      // K2 — the as-enters named-mode choice

  level: true,     // K3 — the `Level N` atom and LEVEL_UP
  chapter: true,  // K4 — lore counters on entry and after the draw step
  station: true   // EDHREC cluster 119 — the Station ability's charge counters
};

export const stageReachable = (ability) => {
  const stage = ability?.stage;
  if (!stage) return true;
  return !!STAGE_MACHINERY[stage.kind];
};

/**
 * 0.6.5 K3 — CR 716.2c: a Class's level-up ability can be activated only if the
 * Class's level is EXACTLY one less than the level it grants.
 *
 * Without this, "{2}{R}: Level 3" is activatable on a level-1 Class and skips
 * level 2 entirely — the player pays one cost and gains two bands, including the
 * abilities from the band they never bought. That is the over-claim direction,
 * and it is the one nobody notices because the card appears to work.
 *
 * Not folded into `abilityIsLive`: the level-up abilities themselves are
 * UNSTAGED and always present — they are how you get to the next band — and this
 * is a timing restriction on activating one, not a question about which
 * abilities the permanent has.
 */
export const canLevelUp = (card, ability) => {
  const step = (ability?.effects || []).find(e => e.kind === 'levelUp');
  if (!step) return true;
  const current = classLevelOf(card);
  return current === step.to - 1;
};

export const abilityIsLive = (card, ability) => {
  const stage = ability?.stage;
  if (!stage) return true;
  const counters = normalizeCounters(card);
  if (stage.kind === 'level') return classLevelOf(card) >= stage.n;
  if (stage.kind === 'chapter') return (counters.lore || 0) === stage.n;
  if (stage.kind === 'station') return chargeCountersOf(card) >= stage.n;
  if (stage.kind === 'mode') {
    return String(card?.chosenMode || '').toLowerCase() === String(stage.name || '').toLowerCase();
  }
  return true;
};

const compilePrintedAbilities = (card) => {
  if (!card) return [];
  // The replacement sentence sizes the single mana instruction. Keeping it
  // with that instruction prevents applying both the base and threshold mana.
  const splitLand=splitLandSearchShape(card);
  if(splitLand)return [{id:`${card.instanceId||name(card)}#0`,source:card.instanceId??null,kind:'spell',costs:[],raw:text(card),effects:[splitLand],confidence:'exact'}];
  const threshold=/\b(?:instant|sorcery)\b/i.test(card.typeLine||'') && String(text(card)).trim().match(/^Add ((?:\{[WUBRGC]\})+)\.\s*Threshold — Add ((?:\{[WUBRGC]\})+) instead if there are (\w+) or more cards in your graveyard\.?$/i);
  if(threshold && Number.isInteger(toCount(threshold[3])))return [{id:`${card.instanceId||name(card)}#0`,source:card.instanceId??null,kind:'spell',costs:[],raw:text(card),
    effects:[{kind:'mana',produces:threshold[1],threshold:{min:toCount(threshold[3]),produces:threshold[2]}}],confidence:'exact'}];
  const sacrificeRoll=sacrificeRollShape(card);
  if(sacrificeRoll)return [{id:`${card.instanceId||name(card)}#0`,source:card.instanceId??null,kind:'spell',costs:[],
    raw:card.rulesText,effects:[sacrificeRoll],confidence:'exact'}];
  const override = REGISTRY[name(card).toLowerCase()];
  if (override) {
    return [...override.map((a, i) => ({
      id: `${card.instanceId || name(card)}#r${i}`,
      source: card.instanceId ?? null,
      confidence: 'exact',
      ...a
    })),...(card.copyAddedAbilities||[]).map((clause,i)=>classifyClause(clause,card,override.length+i))];
  }
  const clauses = groupModalClauses(splitClauses(text(card)).flatMap(clause=>{
    // Printed keyword lists can contain a numeric attack keyword. Do not
    // extract it from an ability that grants it to another permanent.
    if(/(?:^|,\s*)annihilator \d+(?:,|\.?$)/i.test(clause)&&
      clause.split(/,\s*/).every(part=>/^(?:annihilator \d+|flying|trample|haste|vigilance|reach|menace|deathtouch|lifelink|first strike|double strike|indestructible|protection from [\w ]+)\.?$/i.test(part)))
      return clause.split(/,\s*/);
    // EDHREC — a reanimation Aura's paragraph carries TWO triggers (Animate
    // Dead, Necromancy): the entry that returns the card, then "When this
    // Aura leaves the battlefield, that creature's controller sacrifices it."
    // Split so the leave clause compiles as its own trigger.
    const leaveSplit=clause.match(/^(When this (?:Aura|enchantment) enters, .+?)\s+(When this (?:Aura|enchantment) leaves the battlefield, that creature's controller sacrifices it\.?)$/i);
    if(leaveSplit)return [leaveSplit[1],leaveSplit[2]];
    const chapter=/\bsaga\b/i.test(card.typeLine||'')&&CHAPTER_LINE.exec(clause);
    return chapter&&chapter[1].includes(',')?chapter[1].split(/,\s*/).map(n=>`${n} — ${chapter[2]}`):[clause];
  }));
  // 0.6.5 K1 — the stage is a property of WHERE the clause sits on the card, so
  // it is computed over the whole list before any clause is classified.
  const stages = stagesForClauses(clauses, card);
  const abilities = clauses.map((clause, i) => {
    // EDHREC cluster 119 — a band's "N+ | " is layout, not text: the ability
    // is classified without it and carries the band as its stage.
    const printed = stages[i]?.kind === 'station' && typeof clause === 'string' ? clause.replace(STATION_BAND_RE, '') : clause;
    const ability = (printed && printed.__modal)
      ? classifyModal(printed, card, i)
      : classifyClause(printed, card, i);
    return stages[i] ? { ...ability, stage: stages[i] } : ability;
  });
  const ownGrants=a=>{
    const effects=a.effects?.map(e=>{
      // EDHREC cluster 136 — "you may transform this Equipment" (Dowsing
      // Dagger): the Equipment names itself, for a transform only.
      const selfNamed=(phrase,kind)=>namesCard(phrase,card)||(kind==='transformSelf'&&/^this equipment$/i.test(String(phrase||'').trim())&&
        /\bequipment\b/i.test(card?.typeLine||''));
      const invalidSelf=['grantSelfActivated','transformSelf','landThresholdTokenCopy','exileReturnSelf'].includes(e.kind)&&!selfNamed(e.target||e.subjectName,e.kind);
      const death=e.kind==='returnDepartedSelf'&&e.transformed&&/^when (.+?) dies$/i.exec(a.trigger||'');
      return invalidSelf || e.kind==='returnDepartedSelf'&&e.transformed&&(!death||!namesCard(death[1],card))?{kind:'unparsed',raw:e.raw}:e;
    });
    return {...a,...(effects?{effects}:{}),...(a.modes?{modes:a.modes.map(ownGrants)}:{})};
  };
  return withQuotedGrants(linkExilePermission(foldSpellRiders(abilities.map(ownGrants).map(a => bindItsStat(a, card)), card)), card);
};

// EDHREC cluster 65 — a rider printed as its own clause of an instant or
// sorcery folds onto the clause before it: Tragic Slip's "Morbid — That
// creature gets -13/-13 until end of turn instead …" onto the pump, and
// Unbreakable Formation's "Addendum — If you cast this spell during your
// main phase, …" onto the mass grant. A rider with no partner re-reads
// unparsed, so the card falls to the enactor whole rather than half.
const SPELL_RIDER_PARTNERS = { morbidPumpRider: 'pump', addendumRider: 'massGrant' };
// EDHREC cluster 140 — "you gain life equal to its power": "its" is the
// source a self-sacrificing activated ability paid with (Syr Ginger, read off
// the paid record) or the creature a dies trigger watched die (Conclave
// Mentor, as it last existed). Anywhere else it names nothing readable.
function bindItsStat(ability, card) {
  if (!(ability?.effects || []).some(e => e.xFrom?.kind === 'itsStat')) return ability;
  const selfSacrifice = (ability.costs || []).some(c => c.kind === 'sacrifice' && c.self);
  const dies = String(ability.trigger || '').trim().match(/^when (.+?) dies$/i);
  const diesSelf = ability.kind === 'triggered' && !!dies && (/^(?:this creature|~)$/i.test(dies[1]) || namesCard(dies[1], card));
  return { ...ability, effects: ability.effects.map(e => {
    if (e.xFrom?.kind !== 'itsStat') return e;
    if (ability.kind === 'activated' && selfSacrifice) return { ...e, xFrom: { kind: e.xFrom.stat === 'power' ? 'costPaid.sacrificedPower' : 'costPaid.sacrificedToughness' } };
    if (diesSelf && e.xFrom.stat === 'power') return { ...e, xFrom: { kind: 'subjectPower' } };
    return { kind: 'unparsed', raw: e.raw };
  }) };
}

function foldSpellRiders(abilities, card) {
  if (!/\binstant\b|\bsorcery\b/i.test(card?.typeLine || '')) return abilities;
  if (!abilities.some(a => a.kind === 'spell' && a.effects?.length === 1 && SPELL_RIDER_PARTNERS[a.effects[0].kind])) return abilities;
  const out = [];
  for (const a of abilities) {
    const rider = a.kind === 'spell' && a.effects?.length === 1 && SPELL_RIDER_PARTNERS[a.effects[0].kind] ? a.effects[0] : null;
    if (!rider) { out.push(a); continue; }
    const prev = out.length ? out[out.length - 1] : null;
    const partner = prev?.kind === 'spell' && prev.effects?.length ? prev.effects[prev.effects.length - 1] : null;
    if (partner?.kind === SPELL_RIDER_PARTNERS[rider.kind]) {
      const merged = rider.kind === 'morbidPumpRider'
        ? { ...partner, morbid: { power: rider.power, toughness: rider.toughness } }
        : { ...partner, addendum: { counters: rider.counters, keywords: rider.keywords } };
      out[out.length - 1] = { ...prev, effects: [...prev.effects.slice(0, -1), merged], raw: `${prev.raw || ''} ${a.raw || ''}`.trim(),
        ...(prev.effectText ? { effectText: `${prev.effectText} ${a.raw || ''}`.trim() } : {}) };
      continue;
    }
    out.push({ ...a, effects: [{ kind: 'unparsed', raw: rider.raw || a.raw }], confidence: 'unparsed' });
  }
  return out;
}

// EDHREC cluster 152 — "for as long as you control Kellogg": a name that is
// not this card's own is a wording the compiler cannot read (Xantcha-class).
const foreignBound = (e, card) => !!e?.boundName && !namesCard(e.boundName, card);
const withOwnBoundName = (a, card) => {
  if (!(a.effects || []).some(e => foreignBound(e, card))) return a;
  const effects = a.effects.map(e => foreignBound(e, card) ? { kind: 'unparsed', raw: e.raw } : e);
  return { ...a, effects, confidence: effects.every(e => e.kind === 'unparsed') ? 'unparsed' : 'partial' };
};
export const compileAbilities = (card, statics) => [
  ...(statics?.get(card?.instanceId)?.losesAbilities ? [] : compilePrintedAbilities(card).map(a => withOwnBoundName(withOwnRansomOnly(a, card), card))),
  ...activeBorrowedAbilities(card, statics),
  ...(statics?.get(card?.instanceId)?.equipGrants||[]).flatMap(grant=>
    compilePrintedAbilities({...card,rulesText:`Equip ${grant.cost}`,keywords:[]}).filter(a=>a.keyword==='equip')
      .map(a=>({...a,id:`${card.instanceId}#equipGrant.${grant.sourceId.replace(/^(?:player|ai\d*)_/, '')}.${grant.sourceEnteredAt}.${grant.index}`,equipGrant:grant}))),
  ...(statics?.get(card?.instanceId)?.attachedDamageGrants||[]).flatMap(grant=>
    compilePrintedAbilities({...card,rulesText:grant.text,keywords:[]}).filter(a=>a.kind==='activated')
      .map(a=>({...a,id:`${card.instanceId}#attached.${grant.sourceId.replace(/^(?:player|ai\d*)_/, '')}.${grant.sourceEnteredAt}.${grant.index}`,attachmentGrant:grant}))),
  // EDHREC cluster 143 — the activated abilities granted in quotation marks
  // (statics `grantedActivations`), compiled as this permanent and only when
  // they read whole.
  ...(statics?.get(card?.instanceId)?.grantedActivations||[]).flatMap(grant=>
    compilePrintedAbilities({...card,rulesText:grant.text,keywords:[]}).filter(a=>a.kind==='activated'&&
      (a.effects||[]).length>0&&a.effects.every(e=>e.kind!=='unparsed')&&(a.costs||[]).every(c=>c.kind!=='unparsed'))
      .map(a=>({...a,id:`${card.instanceId}#granted.${grant.sourceId.replace(/^(?:player|ai\d*)_/, '')}.${grant.sourceEnteredAt}.${grant.index}`,activationGrant:grant})))
];

/**
 * 0.8.2 S13 — the channel for a GRANTED QUOTED TRIGGER. "Enchanted creature
 * gets +2/+2 and has 'Whenever this creature attacks, untap all lands you
 * control.'" (Bear Umbra; Combat Research, Security Bypass, Power Fist): the
 * statics scan serves the +2/+2 and deliberately drops the quote, and the
 * event bus already fires host-bound observers for the attached permanent's
 * attack and combat damage — what was missing was a compiled ability for the
 * resolution to run. Each quoted trigger becomes a DERIVED triggered ability
 * of the Aura or Equipment, scoped to its host, so `matchTriggeredAbilities`
 * finds it like any other. Derived rows are not printed lines: the coverage
 * report skips them, and the static row that carries the quote is the one
 * that scores.
 */
const withQuotedGrants = (abilities, card) => {
  const out = [...abilities];
  abilities.forEach((a, i) => {
    if (a.kind !== 'static') return;
    // Copy exceptions apply only after choosing the copy replacement. They
    // are not abilities granted to an attachment's host on the printed card.
    if(cloneShapeOf({...card,rulesText:a.raw}))return;
    // The damage-token grant (The Reaver Cleaver, Power Fist) owns its quote:
    // it rides the damage event itself, and a derived trigger here would fire
    // a second time.
    if(damageTokenGrant(String(a.raw||'')))return;
    // EDHREC cluster 142 — and after a list of KEYWORDS: "has menace and
    // "…"" (Sticky Fingers), "has first strike, trample, indestructible,
    // haste, and "…"" (Kaldra Compleat). Anything else before the quote (a
    // condition) is not a list this reads.
    const re = new RegExp(String.raw`(?:has|have|gains?)\s+${QUOTE_AFTER_KEYWORDS}"((?:When|Whenever|At the beginning)[^"]*)"`, 'gi');
    let m;
    while ((m = re.exec(String(a.raw || ''))) !== null) {
      const quote = m[1].trim().replace(/\.$/, '');
      const split = splitTriggerClause(quote, card);
      if (!split) continue;
      const effects = parseEffectAtoms(split.effect);
      out.push({
        id: `${card?.instanceId || name(card)}#${i}q${out.length}`,
        source: card?.instanceId ?? null,
        raw: quote, kind: 'triggered', costs: [], timing: 'triggered',
        trigger: split.trigger, effectText: split.effect, effects, targetSpec: null,
        scope: 'host', derived: true,
        confidence: effects.every(e => e.kind !== 'unparsed') ? 'parsed' : 'unparsed'
      });
    }
  });
  return out;
};

/**
 * 0.7.19 — Theater of Horrors. A CARD-LEVEL rewrite (the `diceTable` precedent:
 * some facts are only true of two clauses read together).
 *
 * The upkeep trigger exiles; a separate standing sentence says when those cards
 * may be played. Neither half is worth anything alone — an exile with no payoff
 * is the hideaway anti-pattern this project already refused once — so the
 * permission is welded onto the trigger that creates the cards it governs, and
 * the rung serves the pair or nothing.
 *
 * Deliberately narrow in BOTH directions. A bare `exileTopSelf` upkeep trigger
 * with no such sentence is untouched and stays refused; the sentence with no
 * matching trigger stays an inert `property`. The qualifiers ride the atom and
 * are evaluated LIVE by `castableFromExile`, never baked in here — "an opponent
 * lost life this turn" is true at different moments than it is at compile time.
 */
const linkExilePermission = (abilities) => {
  const hasClause = abilities.some(a => a.kind === 'property' && a.linkedExilePermission);
  if (!hasClause) return abilities;
  return abilities.map(a => {
    if (a.kind !== 'triggered') return a;
    if (!/^at the beginning of your upkeep/i.test(a.trigger || '')) return a;
    const effects = a.effects || [];
    if (effects.length !== 1 || effects[0].kind !== 'exileTopSelf') return a;
    if (effects[0].amount === 'X' || effects[0].amount === 'damage') return a;
    return {
      ...a,
      effects: [...effects, {
        kind: 'linkedExilePermission',
        requiresOpponentLostLife: true,
        duringControllersTurn: true,
        includeLands: true,
        raw: 'during your turn, if an opponent lost life this turn, you may play those cards'
      }]
    };
  });
};

/**
 * A modal clause -> an ability whose `modes` each carry their own effect
 * atoms. All-or-nothing per mode: a mode whose text is unreadable makes the
 * WHOLE card unreadable, because the player could have picked that one.
 */
const classifyModal = (clause, card, index) => {
  const modes = clause.modes.map(text => {
    const effectText = text.replace(/^[A-Za-z][A-Za-z'’ -]*\s+[—–]\s+/, '');
    // This target-count continuation is served for spells, not modal abilities.
    const multiple = !clause.condition && /instant|sorcery/i.test(card.typeLine || '') &&
      effectText.match(/^(destroy|exile) up to X target artifacts and\/or enchantments\.?$/i);
    return {text, effects:multiple ? [{kind:'xRemovalTargets',action:multiple[1].toLowerCase(),
      types:['artifact','enchantment'],raw:effectText}] : parseEffectAtoms(effectText)};
  });
  // This continuation resolves one spell mode; other modal decision shapes
  // must not claim support until they can resume the remaining modes.
  // EDHREC cluster 130 — the counter-unless-pay tax and the keep-sacrifice
  // edict are decision modes too: the single-mode continuation hands them to
  // their own rungs (Izzet Charm, Sheoldred's Edict).
  const decisionModes = modes.filter(m => m.effects.some(e => ['impulseOpponentChoice','changeTarget','counterUnlessPay','keepSacrifice'].includes(e.kind)));
  // EDHREC cluster 130 — a mode must DO something when chosen. The chosen modes
  // resolve through toMutations, which has no case for an atom only a
  // dedicated rung serves (a search, a fight, an impulse) — such a mode did
  // nothing at all while the card was credited (Jeska's Will, Prismari
  // Command, Bushwhack). A decision mode is dispatched to its rung instead.
  const modeAtomEmits = e => MODAL_DECISION_KINDS.includes(e.kind) || !(RUNG_ONLY_EFFECT_KINDS.includes(e.kind) ||
    ['search', 'handRenewal', 'putLandFromHand'].includes(e.kind) ||
    e.kind === 'mana' && ((e.variable && !e.xFrom) || e.choice || e.anyColor));
  // EDHREC cluster 135 — a mode that resolves as the whole ability because
  // every atom emits and any target it names has a trigger spec.
  // A mode targets when it prints "target"; "on this creature" does not.
  const emitsAlone = m => m.effects.every(e => !['unparsed','revealPiles','groupedGraveyardReturn'].includes(e.kind) && modeAtomEmits(e)) &&
    (!/\btarget\b/i.test(m.text) || !!triggerTargetSpec({ kind: 'triggered', trigger: clause.condition, effects: m.effects }));
  // "Choose one that hasn't been chosen this turn" (Monument to Endurance,
  // Gala Greeters): each mode is announced and resolved alone, so any mode
  // that resolves alone is served (the announced arm aims a targeted one).
  const supportedRestricted = !clause.modeOncePerTurn || clause.choose === 1 && !clause.upTo && modes.every(emitsAlone);
  // EDHREC cluster 115 — a spree modal's decision modes (Return the Favor's
  // copy and change-target) are served one at a time: modalChoiceRange caps
  // such a cast at one mode, so the single-mode continuation applies.
  // EDHREC cluster 135 — a trigger mode whose target says "another": the
  // resolution-time modal path cannot keep the source out, so such a modal
  // collapses to its announced mode instead (triggerTargetSpec excludes it).
  const anotherTarget = !!clause.condition && modes.some(m => m.effects.some(e => /\banother\b/i.test(e.target || '')));
  // EDHREC cluster 135 — a spell mode an adapter serves (modeAdapterShape).
  // A search mode is credited once per card, never beside a decision mode or
  // a repeated one, and only as mode 0 or in a one-mode cast, so no earlier
  // mode's mutations ever have to run before the human's search opens.
  const adapted = m => !clause.condition ? modeAdapterShape(m) : null;
  const searchModes = modes.map((m, i) => adapted(m)?.kind === 'search' ? i : -1).filter(i => i >= 0);
  const searchCredited = searchModes.length === 1 && !clause.repeatModes && !decisionModes.length &&
    (searchModes[0] === 0 || (clause.choose === 1 && !clause.bothIfCommander && !clause.modeBonus && !clause.entwine));
  const modeReadable = m => (adapted(m) && (adapted(m).kind !== 'search' || searchCredited)) ||
    m.effects.every(e => !['unparsed','revealPiles','groupedGraveyardReturn'].includes(e.kind) && modeAtomEmits(e));
  let allReadable = supportedRestricted && modes.every(modeReadable) &&
    (!decisionModes.length || (!clause.condition && (clause.choose === 1 || clause.spree) && !clause.bothIfCommander && !clause.modeBonus && !clause.repeatModes &&
      decisionModes.every(m => m.effects.length === 1)));
  if (anotherTarget) allReadable = false;
  // EDHREC cluster 135 — a mode a trigger rung serves when it is the whole
  // ability: every atom emits and any target has a trigger spec, or the mode is
  // a fight, a finite self-impulse or a finite look-pick. A closed list: a
  // shape joins it only with its rung reading `card.ability` (modeSlice).
  const servedAlone = m => {
    const c = { kind: 'triggered', trigger: clause.condition, effects: m.effects };
    if (soleFight(c)) return true;
    const impulse = soleSelfImpulse(c);
    if (impulse && Number.isFinite(impulse.amount) && !impulse.fromX && !impulse.fromDamage && m.effects.length === 2) return true;
    if (Number.isFinite(soleLookPick(c)?.amount)) return true;
    return emitsAlone(m);
  };
  const base = {
    id: `${card.instanceId || name(card)}#${index}`,
    source: card.instanceId ?? null,
    raw: clause.raw,
    costs: [], effects: [], targetSpec: null,
    choose: clause.choose,
    bothIfCommander: clause.bothIfCommander,
    ...(clause.modeBonus ? { modeBonus: clause.modeBonus } : {}),
    ...(clause.repeatModes ? { repeatModes: true } : {}),
    ...(clause.entwine ? { entwine: true } : {}),
    ...(clause.spree ? { spree: true, modeCosts: [...clause.modeCosts] } : {}),
    ...(clause.tiered ? { tiered: true } : {}),
    ...(clause.modeOncePerTurn?{modeOncePerTurn:true}:{}),
    // EDHREC cluster 130 — a mode that may be chosen more than once appears
    // that many times (CR 700.2d): printed mode i, taken the k-th time, is
    // index i*copies+k, so every later reader sees distinct modes.
    modes: clause.repeatModes && Number.isInteger(clause.choose) && clause.choose > 1
      ? modes.flatMap((m, i) => Array.from({ length: clause.choose }, (_, k) => ({ ...m, repeatOf: i,
        ...(k ? { text: `${m.text} (${['', 'second', 'third', 'fourth', 'fifth'][k]} time)` } : {}) })))
      : modes,
    confidence: allReadable ? 'parsed' : 'unparsed'
  };

  // 0.6.2 G4 — a modal ABILITY is a triggered (or activated) ability that
  // happens to be modal, and it has to LOOK like one: `matchTriggeredAbilities`
  // finds triggers by `kind` and `trigger`, so classifying this as a bare
  // `modal` would leave it unreachable from the event bus no matter how well
  // its modes compiled.
  if (clause.condition) {
    if (/^whenever this creature attacks or becomes the target of a spell an opponent controls$/i.test(clause.condition) &&
        modes.length === 2 && /^this creature deals 3 damage to each opponent\.?$/i.test(modes[0].text) &&
        /^Exile the top two cards of your library\. Choose one of them\. Until the end of your next turn, you may play that card\.?$/i.test(modes[1].text)) return {
      ...base,kind:'triggered',timing:'triggered',trigger:clause.condition,effectText:clause.raw,
      attackOrOpponentSpellTargeted:true,effects:[{kind:'tectonicChoice',raw:clause.raw}],confidence:'parsed'
    };
    const colon = clause.condition.indexOf(':');
    if (colon > 0) {
      const costs = parseCostAtoms(clause.condition.slice(0, colon), card);
      if (costs) {
        return {
          ...base, kind: 'activated', costs, timing: 'instant',
          effectText: clause.raw
        };
      }
      return { ...base, kind: 'spell', timing: null, confidence: 'unparsed' };
    }
    // EDHREC cluster 135 — the mode collapse: a one-mode trigger whose modes
    // cannot all resolve on the modal path, but each can alone, has its mode
    // chosen as it is put on the stack (CR 603.3c) and becomes that mode.
    if (!allReadable && clause.choose === 1 && !clause.upTo && supportedRestricted && modes.every(servedAlone)) return {
      ...base, kind: 'triggered', timing: 'triggered', announcedModes: true, collapseModes: true, confidence: 'parsed',
      trigger: clause.condition, effectText: clause.raw
    };
    return {
      ...base, kind: 'triggered', timing: 'triggered',
      ...(allReadable && clause.choose === 1 && (clause.modeOncePerTurn || modes.length === 2 && (
        modes[0].effects.length === 1 && modes[0].effects[0].kind === 'destroy' && modes[0].effects[0].target === 'creature' &&
        modes[1].effects.length === 1 && modes[1].effects[0].kind === 'massPump' && modes[1].effects[0].targetPlayer ||
        modes.every(mode=>mode.effects.length===1&&(mode.effects[0].kind==='token'||mode.effects[0].kind==='massGrant'&&mode.effects[0].counters))))
        ? {announcedModes:true} : {}),
      trigger: clause.condition,
      effectText: clause.raw
    };
  }

  return { ...base, kind: 'modal', timing: null };
};

// ---------------------------------------------------------------------------
// Compiled SPELL text (0.3.2 T3)
// ---------------------------------------------------------------------------
//
// Until now the compiled rung was reachable only for activated and triggered
// abilities. A sorcery whose text the compiler read perfectly still went to
// the LLM enactor, because resolution.js had no branch for `kind: 'spell'` —
// and in Practice Mode it fell through to the standard cleanup and did
// nothing at all. `deck-report` counted those cards as readable, so the
// coverage number described what the PARSER understood rather than what the
// ENGINE did. This is the missing rung.
//
// The bar for using it is deliberately higher than for abilities: EVERY
// clause must be readable. Resolving half of a two-clause spell is worse than
// delegating the whole thing, and unlike an activated ability there is no
// cost already paid that would be wasted by falling through.

const isSpellClause = (a) => a.kind === 'spell';

// Keyword abilities that change how a spell is CAST, not what it does when it
// resolves. They are `kind: 'activated'`, so without this a single "Flashback
// {2}{R}" line made the whole card ineligible for the spell rung — Faithless
// Looting compiled its draw and discard perfectly and still went to the LLM.
//
// Ignoring them here is only safe because casting from the graveyard is not
// implemented at all (it is on the backlog as "cast-from-exile UI"). A hard
// cast resolves correctly, which is the only cast that can happen. If
// alternative casting zones ever land, this set must be revisited — the
// self-exile rider on flashback is a resolution effect.
// 0.7.1 Q8 — `cycling` joined them, and it is the safest member of the set.
// Flashback and friends are ignored here on the argument that casting from the
// graveyard is unimplemented, so only a hard cast can happen; cycling does not
// CAST the card at all — it discards it and draws — so there is no resolution
// path for this rung to get wrong. Without it, Fractured Sanity's one printed
// clause ("Each opponent mills fourteen cards") compiled perfectly and the card
// still went to the enactor, refused whole for a line that has nothing to do
// with what the spell does.
// 0.7.19 — `landcycling` joins on exactly cycling's argument above: it discards
// the card and tutors, so the spell is never cast and this rung can get nothing
// wrong. Without it, a typecycling line on a future SPELL would refuse the whole
// card the way "Basic landcycling {1}" refused everything around it before the
// compile arm existed.
const CASTING_MODIFIER_KEYWORDS = new Set(['flashback', 'retrace', 'jump-start', 'cycling', 'landcycling', 'transmute', 'harmonize']);
export const isGraveyardReturnAbility = ability => {
  const hasReturn = effects => (effects || []).some(e => e.kind === 'returnSelfFromGraveyard' ||
    (e.kind === 'ifYouDo' && hasReturn(e.then)));
  return hasReturn(ability?.effects);
};
const isCastingModifier = (a) =>
  !!escapeCostOf({ rulesText: a.raw }) ||
  // EDHREC cluster 57 — the "Gift a …" line: the promise is made at cast.
  ((a.effects || []).length === 1 && a.effects[0].kind === 'gift') ||
  /^this creature escapes with \w+ \+1\/\+1 counters? on it\.?$/i.test(String(a.raw || '').trim()) ||
  /^cascade(?:\s*,\s*cascade)*\.?$/i.test(String(a.raw || '').trim()) ||
  ['demonstrate','storm','splitSecond'].includes(a.keyword) ||
  /^(?:retrace|delve)\.?$/i.test(String(a.raw || '').trim()) ||
  /^rebound\.?$/i.test(String(a.raw || '').trim()) ||
  // EDHREC cluster 59 — the splice line (Through the Breach): a casting
  // option, never a resolution effect of the card cast on its own.
  (a.kind === 'property' && a.property === 'splice') ||
  // EDHREC cluster 109 — dredge functions in the graveyard, never on resolution.
  (a.kind === 'property' && a.property === 'dredge') ||
  // EDHREC cluster 113 — aftermath is how the half is cast, not what it does.
  (a.kind === 'property' && a.property === 'aftermath') ||
  // EDHREC cluster 114 — fuse likewise.
  (a.kind === 'property' && a.property === 'fuse') ||
  // EDHREC cluster 115 — spree: the modes' costs are paid at cast.
  (a.kind === 'property' && a.property === 'spree') ||
  // EDHREC cluster 135 — tiered likewise: the chosen tier's cost is paid at cast.
  (a.kind === 'property' && a.property === 'tiered') ||
  // This ability functions in the graveyard, independently of the spell.
  (['triggered', 'activated'].includes(a.kind) && isGraveyardReturnAbility(a)) ||
  (a.kind === 'activated' && CASTING_MODIFIER_KEYWORDS.has(String(a.keyword || '').toLowerCase())) ||
  // 0.7.1 Q8 — the TRIGGER that belongs to one of those keywords. "When you
  // cycle this card, each opponent mills four cards" fires when the card is
  // DISCARDED, which is a path on which the spell was never cast at all, so it
  // is no more part of resolution than the cycling cost is.
  //
  // Deliberately this narrow, and NOT "any triggered ability on a spell": a
  // DELAYED trigger genuinely is part of what a spell does — "Exile target
  // creature. At the beginning of the next end step, return it" would exile
  // permanently if this rung skipped the return. Anchored on the keyword's own
  // event, so only the companion is skipped.
  (a.kind === 'triggered' && /^when(?:ever)? you cycle this card\b/i.test(a.trigger || '')) ||
  // 0.3.3 U2b: an additional cast cost is charged on the way to the stack, so
  // it is not part of what the spell DOES. The cast flow reads it separately
  // via additionalCastCosts(); ignoring it here is what lets Tormenting Voice
  // and friends reach the spell rung at all.
  a.kind === 'additionalCost' ||
  // 0.3.3 U3: "This spell can't be countered" is a property another rung
  // honours, not an effect this one has to produce.
  a.kind === 'property' ||
  // 0.3.4 V2: an alternative casting cost is read by the cast flow, not by
  // resolution. Safe to skip here precisely because paying the printed cost is
  // always legal — unlike an ADDITIONAL cost, which must be charged.
  a.kind === 'altCast';

export const spellHasNoResolutionEffects = card => {
  const abilities = compileAbilities(card);
  return abilities.length > 0 && abilities.every(isCastingModifier);
};

/**
 * The additional cast costs printed on a card, as cost atoms — the same
 * vocabulary activated abilities use, so validateCosts / costNeeds /
 * autoCostChoices / payNonManaCosts all service them unchanged. That reuse is
 * the point: there stays exactly one place that charges a cost.
 *
 * Returns [] when the card has none, or when the printed cost is one this
 * engine cannot charge (parseCostAtoms is all-or-nothing).
 */
export const escalateTapCost = card => compileAbilities(card)
  .find(ability => ability.kind === 'additionalCost' && ability.keyword === 'escalate')?.costs.find(atom => atom.kind === 'tapOther') || null;
// EDHREC cluster 115 — the mana form of escalate, and the spree modal whose modes carry costs.
export const escalateManaCost = card => compileAbilities(card)
  .find(ability => ability.kind === 'additionalCost' && ability.keyword === 'escalate')?.costs.find(atom => atom.kind === 'mana')?.cost || null;
export const spreeModalOf = card => compileAbilities(card).find(ability => ability.kind === 'modal' && ability.spree) || null;
// EDHREC cluster 130 — the entwine cost, or null.
export const entwineManaCost = card => compileAbilities(card)
  .find(ability => ability.kind === 'additionalCost' && ability.keyword === 'entwine')?.costs.find(atom => atom.kind === 'mana')?.cost || null;
const repeatManaCost = (cost, n) => { let sum = parseManaCost(''); for (let i = 0; i < n; i++) sum = addCosts(sum, cost); return sum; };
const MODAL_DECISION_KINDS = ['impulseOpponentChoice', 'changeTarget', 'targetedStackCopy', 'counterUnlessPay', 'keepSacrifice'];

export const additionalCastCosts = (card, state, controller, choices = null, selection = {}) => {
  const modes = selection.chosenModes ?? card?.chosenModes;
  const printed = compileAbilities(card)
    .filter(a => a.kind === 'additionalCost')
    .flatMap(a => a.keyword === 'escalate'
      ? (Array.isArray(modes) && modes.length > 1 ? a.costs.map(atom => atom.kind === 'mana'
        ? {...atom, cost: repeatManaCost(atom.cost, modes.length - 1)}
        : {...atom,count:atom.count*(modes.length-1)}) : [])
      // EDHREC cluster 130 — entwine is paid when every mode is chosen.
      : a.keyword === 'entwine' ? (Array.isArray(modes) && modes.length > 1 && modes.length === (soleModalClause(card)?.modes.length ?? -1) ? a.costs : [])
      : a.keyword === 'replicate' ? a.costs.map(atom=>({...atom,count:Array.isArray(selection.tapIds)?selection.tapIds.length:0}))
      : a.costs || []);
  const buried = state?.[zoneKey(asSeat(controller, 'ai'), 'Graveyard')]
    ?.some(c => c.instanceId === card.instanceId);
  // EDHREC cluster 115 — spree: each chosen mode adds its own printed cost.
  const spree = spreeModalOf(card);
  const spreeCosts = spree && Array.isArray(modes)
    ? modes.filter(index => spree.modeCosts?.[index]).map(index => ({ kind: 'mana', cost: parseManaCost(spree.modeCosts[index]) })) : [];
  // EDHREC cluster 120 — a pitched cast pays its pitch atoms (Force of Will's
  // life and blue card), an evoked Solitude its pitched card, beside anything
  // the card adds of its own.
  const pitched = card?.pitched ? pitchOf(card)?.costs || [] : [];
  const evokePitched = card?.evoked ? evokePitchOf(card) || [] : [];
  let choiceIndex = 0;
  return [...printed, ...spreeCosts, ...pitched, ...evokePitched, ...(buried ? graveyardCastOption(card,state,controller)?.additionalCosts || [] : [])].flatMap(atom => {
    if (atom.kind !== 'choice') return [atom];
    const selected = choices?.[choiceIndex++];
    return Number.isInteger(selected) && atom.options[selected] ? atom.options[selected] : [atom];
  });
};

/**
 * EDHREC — the MANA an additional cost adds to the cast ("pay 5 life or pay
 * {2}", Redirect Lightning, once the mana branch is chosen), as one parsed
 * cost, or null when the chosen costs add none. Every cast path adds it to
 * the printed cost BEFORE the reducers (CR 601.2f: additional costs, then
 * reductions), exactly where kicker is added — and an alternative cost waives
 * the printed mana, never this.
 */
export const additionalCastManaCost = (card, state, controller, choices = null, selection = {}) => {
  const atoms = additionalCastCosts(card, state, controller, choices, selection).filter(atom => atom.kind === 'mana' && atom.cost);
  if (!atoms.length) return null;
  return atoms.reduce((sum, atom) => addCosts(sum, atom.cost), parseManaCost(''));
};

const tapCostCandidates = (card,state,controller,costs) => {
  const atoms=costs.filter(atom=>atom.kind==='tapOther');
  if(!atoms.length)return [];
  return (state?.[zoneKey(controller,'Battlefield')]||[]).filter(candidate=>candidate.instanceId!==card.instanceId &&
    atoms.every(atom=>(atom.replicate?replicateTapCandidates(card,state,controller):costCandidatesFor(state,controller,atom,card)).some(c=>c.instanceId===candidate.instanceId)));
};

/** Tapping another creature as a spell cost never uses that creature's {T} ability. */
export const castTapCandidates = (card,state,controller,choices=null,selection={}) =>
  tapCostCandidates(card,state,controller,additionalCastCosts(card,state,controller,choices,selection));

export const castTapSelection = (card,state,controller,selectedIds=null,choices=null,selection={}) => {
  const costs=additionalCastCosts(card,state,controller,choices,selection),candidates=tapCostCandidates(card,state,controller,costs);
  const count=costs.filter(atom=>atom.kind==='tapOther').reduce((n,atom)=>n+atom.count,0);
  const ids=selectedIds??candidates.slice(0,count).map(c=>c.instanceId);
  return {count,candidates,ids,ok:Array.isArray(ids)&&ids.length===count&&new Set(ids).size===count&&
    ids.every(id=>candidates.some(c=>c.instanceId===id))};
};

/** Shared eligibility for the cast-cost picker and the AI's chosen discards. */
export const castDiscardCandidates = (card, state, controller, choices = null) => {
  const atoms = additionalCastCosts(card, state, controller, choices).filter(a => a.kind === 'discard');
  return (state?.[zoneKey(controller, 'Hand')] || []).filter(c => c.instanceId !== card.instanceId &&
    atoms.every(a => !a.filter || (a.filter === 'land' && /\bland\b/i.test(c.typeLine || ''))));
};

export const castDiscardSelection = (card, state, controller, selectedIds = null, choices = null) => {
  const atoms = additionalCastCosts(card, state, controller, choices).filter(a => a.kind === 'discard');
  const candidates = castDiscardCandidates(card, state, controller, choices);
  const count = atoms.reduce((n, a) => n + (a.amount === 'hand' ? candidates.length : a.amount), 0);
  const ids = selectedIds ?? candidates.slice(0, count).map(c => c.instanceId);
  const ok = Array.isArray(ids) && ids.length === count && new Set(ids).size === count &&
    ids.every(id => candidates.some(c => c.instanceId === id));
  return { ok, ids, count };
};

export const castExileCandidates = (card, state, controller, choices = null) => {
  const atoms = additionalCastCosts(card, state, controller, choices).filter(a => a.kind === 'exile');
  return (state?.[zoneKey(controller, 'Graveyard')] || []).filter(c => c.instanceId !== card.instanceId &&
    atoms.every(atom => costCandidatesFor(state, controller, atom, card).some(candidate => candidate.instanceId === c.instanceId)));
};

export const castExileSelection = (card, state, controller, selectedIds = null, choices = null) => {
  const atoms = additionalCastCosts(card, state, controller, choices).filter(a => a.kind === 'exile');
  const count = atoms.reduce((n, a) => n + (a.count || 0), 0);
  const min=atoms.reduce((n,a)=>n+(a.optional?0:a.count||0),0);
  const linked=atoms.some(a=>a.linkedToSource);
  const candidates = castExileCandidates(card, state, controller, choices);
  if(linked)candidates.sort((a,b)=>effectiveStats(state,b).power-effectiveStats(state,a).power);
  const ids = selectedIds ?? candidates.slice(0, count).map(c => c.instanceId);
  return { count, min, optional:min<count, linked, ids, ok: Array.isArray(ids) && ids.length>=min && ids.length<=count && new Set(ids).size === ids.length &&
    ids.every(id => candidates.some(c => c.instanceId === id)) };
};

/**
 * EDHREC cluster 120 — the hand cards a pitch may exile: each of the atom's
 * colour, never the spell being cast. `pitchCandidatesFor` answers over an
 * atom list, so the validator can ask without recomputing the costs.
 */
const pitchCandidatesFor = (card, state, controller, atoms) => atoms.length
  ? (state?.[zoneKey(asSeat(controller, 'ai'), 'Hand')] || []).filter(c => c.instanceId !== card?.instanceId &&
    atoms.every(atom => cardColors(c).has(atom.color)))
  : [];
const pitchPick = (card, state, controller, atoms, selectedIds) => {
  const count = atoms.reduce((n, atom) => n + (atom.count || 0), 0);
  const candidates = pitchCandidatesFor(card, state, controller, atoms);
  // The engine's default gives up the cheapest cards of the colour.
  const ids = selectedIds ?? [...candidates].sort((a, b) => (a.cmc || 0) - (b.cmc || 0)).slice(0, count).map(c => c.instanceId);
  return { count, candidates, ids, ok: Array.isArray(ids) && ids.length === count && new Set(ids).size === count &&
    ids.every(id => candidates.some(c => c.instanceId === id)) };
};
export const castPitchCandidates = (card, state, controller) =>
  pitchCandidatesFor(card, state, controller, additionalCastCosts(card, state, controller).filter(a => a.kind === 'pitchExile'));
export const castPitchSelection = (card, state, controller, selectedIds = null) =>
  pitchPick(card, state, controller, additionalCastCosts(card, state, controller).filter(a => a.kind === 'pitchExile'), selectedIds);

/**
 * EDHREC cluster 120 — may `controller` cast `card` for its pitch cost right
 * now? The condition, and every non-mana payment payable (the mana, if any,
 * is the caller's solver's question).
 */
export const pitchAvailable = (card, state, controller) => {
  const pitch = pitchOf(card);
  if (!pitch || !pitchConditionHolds(state, pitch.condition, controller, card)) return false;
  return validateAdditionalCastPayment({ ...card, pitched: true }, state, controller, {}).ok;
};

/** Validate non-mana casting costs before any resource is spent. */
const validateCastCostAtoms = (card, state, controller, costs, selection = {}, payment = null) => {
  const fail = reason => ({ ok: false, reason, costs, discardIds: [], sacrificeIds: [], tapIds: [], pitchIds: [], lifeCost: 0 });
  if (costs.some(atom => atom.kind === 'choice')) return fail('Choose one additional cost before casting.');
  // EDHREC cluster 120 — the cards a pitch exiles from the hand.
  const pitch = pitchPick(card, state, controller, costs.filter(atom => atom.kind === 'pitchExile'), selection.pitchIds);
  if (!pitch.ok) return fail(`Exile ${pitch.count} ${costs.find(atom => atom.kind === 'pitchExile')?.color || ''} card(s) from your hand other than this spell to pay its alternative cost.`);
  let lifeCost = 0;
  for (const atom of costs.filter(atom => atom.kind === 'life')) {
    const amount = Number.isFinite(atom.amount) ? atom.amount : Number(selection.xLife ?? selection.xValue);
    if (!Number.isInteger(amount) || amount < 0) return fail('Choose a nonnegative whole number for the life cost.');
    lifeCost += amount;
  }
  if (lifeCost > 0 && isLifeLocked(state, controller)) return fail("Your life total cannot change, so you cannot pay life.");
  const manaLife = Math.max(0, Number(payment?.lifePaid) || 0);
  const manaPain = (payment?.tapPlan || []).reduce((sum, tap) => {
    if (!(tap.pain > 0) || isLifeLocked(state, controller)) return sum;
    const mutation = replaceMutation(state, { type: 'CHANGE_LIFE', target: controller, amount: -tap.pain,
      isDamage: true, sourceCard: { name: tap.name, typeLine: '', instanceId: tap.instanceId }, sourceSide: controller }, controller)?.mutation;
    return sum + Math.max(0, -(mutation?.amount || 0));
  }, 0);
  // Paying exactly the available life is legal; strategy may decline it.
  if (lifeCost > 0 && lifeCost > (Number(state?.[zoneKey(controller, 'Life')]) || 0) - manaLife - manaPain)
    return fail(`You do not have ${lifeCost} life available after paying for mana.`);

  const discardAtoms = costs.filter(atom => atom.kind === 'discard');
  const discards = (state?.[zoneKey(controller, 'Hand')] || []).filter(c => c.instanceId !== card.instanceId &&
    discardAtoms.every(atom => !atom.filter || (atom.filter === 'land' && /\bland\b/i.test(c.typeLine || ''))));
  const discardCount = discardAtoms.reduce((n, atom) => n + (atom.amount === 'hand' ? discards.length : atom.amount), 0);
  const discardIds = selection.discardIds ?? [...discards].sort((a,b) => (b.cmc || 0) - (a.cmc || 0))
    .slice(0, discardCount).map(c => c.instanceId);
  if (!Array.isArray(discardIds) || discardIds.length !== discardCount || new Set(discardIds).size !== discardCount ||
      discardIds.some(id => !discards.some(c => c.instanceId === id)))
    return fail(`The additional cost is to discard ${discardCount} eligible card(s).`);

  const sacrificeAtoms = costs.filter(atom => atom.kind === 'sacrifice');
  const needs = sacrificeAtoms.flatMap(atom => {
    const count = atom.count ?? 1;
    if (!Number.isInteger(count) || count < 0 || atom.self) return [null];
    return Array.from({ length: count }, () => costCandidatesFor(state, controller, atom, card)
      .filter(c => c.instanceId !== card.instanceId).sort((a,b) => (Number(a.power) || 0) - (Number(b.power) || 0)));
  });
  if (needs.some(need => !need)) return fail('This sacrifice cost cannot be paid while casting.');
  const supplied = selection.sacrificeIds;
  if (supplied != null && (!Array.isArray(supplied) || supplied.length !== needs.length || new Set(supplied).size !== supplied.length))
    return fail(`Choose ${needs.length} distinct permanent(s) to sacrifice.`);
  const choose = (index, picked) => {
    if (index === needs.length) return picked;
    for (const candidate of needs[index]) {
      if (picked.includes(candidate.instanceId) || (supplied && !supplied.includes(candidate.instanceId))) continue;
      const result = choose(index + 1, [...picked, candidate.instanceId]);
      if (result) return result;
    }
    return null;
  };
  const sacrificeIds = choose(0, []);
  if (!sacrificeIds) return fail('Choose eligible permanents you control to sacrifice as the additional cost.');
  if ((payment?.tapPlan || []).some(tap => tap.sacrifice && sacrificeIds.includes(tap.instanceId)))
    return fail('A permanent cannot be sacrificed both for mana and for the additional cost.');
  const tapAtoms=costs.filter(atom=>atom.kind==='tapOther');
  const tapCount=tapAtoms.reduce((sum,atom)=>sum+atom.count,0),tapCandidates=tapCostCandidates(card,state,controller,costs);
  const tapIds=selection.tapIds??(tapCount===0?[]:null);
  if(!Array.isArray(tapIds)||tapIds.length!==tapCount||new Set(tapIds).size!==tapCount||
    tapIds.some(id=>!tapCandidates.some(c=>c.instanceId===id)))return fail(`Choose ${tapCount} distinct untapped creature(s) you control for the additional cost.`);
  if((payment?.tapPlan||[]).some(tap=>tapIds.includes(tap.instanceId)&&(!tap.preFloated||tap.sacrifice)))
    return fail('A creature cannot be tapped both for mana and for the additional cost.');
  // A card pitched cannot also be discarded for the same cast.
  if (pitch.ids.some(id => discardIds.includes(id))) return fail('A card cannot be both exiled and discarded to pay for one cast.');
  return { ok: true, reason: null, costs, discardIds, sacrificeIds, tapIds, pitchIds: pitch.ids, lifeCost,
    remainingLife: (Number(state?.[zoneKey(controller, 'Life')]) || 0) - lifeCost - manaLife - manaPain };
};

/** Serializable choice indexes refer to branches in their printed order. */
export const additionalCastCostOptions = (card, state, controller) => {
  const atoms = additionalCastCosts(card, state, controller);
  return atoms.filter(atom => atom.kind === 'choice').map((choice, choiceIndex) => ({
    choiceIndex,
    options: choice.options.map((costs, optionIndex) => {
      const result = validateCastCostAtoms(card, state, controller, costs);
      const candidates = costs.flatMap(atom => atom.kind === 'discard'
        ? (state?.[zoneKey(controller, 'Hand')] || []).filter(c => c.instanceId !== card.instanceId &&
          (!atom.filter || (atom.filter === 'land' && /\bland\b/i.test(c.typeLine || ''))))
        : atom.kind === 'sacrifice' ? costCandidatesFor(state, controller, atom, card).filter(c => c.instanceId !== card.instanceId) : []);
      const mana = costs.filter(atom => atom.kind === 'mana' && atom.cost).reduce((sum, atom) => addCosts(sum, atom.cost), parseManaCost(''));
      return { optionIndex, label: choice.labels[optionIndex], costs, available: result.ok,
        candidates, reason: result.reason, lifeCost: costs.filter(atom => atom.kind === 'life').reduce((n,atom) => n + atom.amount, 0),
        // EDHREC — the mana this branch ADDS to the spell's cost, for the modal,
        // the model's prompt and the practice planner; null when none.
        manaCost: costs.some(atom => atom.kind === 'mana') ? formatManaCost(mana) : null };
    })
  }));
};

export const validateAdditionalCastPayment = (card, state, controller, selection = {}, { payment = null, checkTarget = false } = {}) => {
  // EDHREC cluster 115 — the mana escalate and a spree hold the modes to the same standard as the tap escalate.
  // EDHREC cluster 130 — entwine only where its modal is served: a card whose
  // modes are not (Tooth and Nail) is cast as it was, for the enactor.
  if(escalateTapCost(card)||escalateManaCost(card)||spreeModalOf(card)||(entwineManaCost(card)&&soleModalClause(card))){
    const modal=soleModalClause(card),modes=selection.chosenModes??card?.chosenModes;
    const range=modalChoiceRange(modal,state,controller);
    if(!modal||!Array.isArray(modes)||modes.length<range.min||modes.length>range.max||new Set(modes).size!==modes.length||
      modes.some(index=>!Number.isInteger(index)||index<0||index>=modal.modes.length))
      return {ok:false,reason:'Choose valid distinct modes before paying the escalate cost.',costs:[],discardIds:[],sacrificeIds:[],tapIds:[],lifeCost:0};
  }
  const choices = selection.additionalCostChoices;
  const groups = additionalCastCosts(card, state, controller).filter(atom => atom.kind === 'choice');
  if ((groups.length || choices != null) && (!Array.isArray(choices) || choices.length !== groups.length ||
      choices.some((option, index) => !Number.isInteger(option) || !groups[index]?.options[option])))
    return { ok: false, reason: 'Choose one valid option for each additional cost.', costs: [], discardIds: [], sacrificeIds: [], tapIds: [], lifeCost: 0 };
  const targetSpec = checkTarget && additionalCostSpellTargetSpec(card);
  if (targetSpec && !zoneTargetLegal(state, targetSpec, controller, selection.targetCardId))
    return { ok: false, reason: `Choose a legal ${targetSpec.hint} target before paying costs.`, costs: [], discardIds: [], sacrificeIds: [], tapIds: [], lifeCost: 0 };
  return validateCastCostAtoms(card, state, controller, additionalCastCosts(card, state, controller, choices, selection), selection, payment);
};

/**
 * 0.6.0 E8c→E11a — the effect kinds only a DECISION RUNG may serve. They
 * emit no mutations, so any generic emitter (the spell rung, the compiled
 * trigger path, the compiled-ability rung via toMutations' head guard)
 * must refuse a list containing one WHOLE. One list, three consumers —
 * the E11a review found the activated path guarding nothing precisely
 * because this used to live inline in compiledSpellEffects alone.
 */
const RUNG_ONLY_EFFECT_KINDS = [
  'storeDepartedCounters', 'moveSelfCounters', 'moveCounter', 'targetedStackCopy', 'exileUntil',
  // EDHREC cluster 145 (review) — discover is the discover rung's alone: a
  // pay gate paid into it (Digsite Conservator) and did nothing.
  'discover',
  // EDHREC cluster 147 — the punisher walk (engine/punisher.js).
  'punisher',
  // EDHREC cluster 140 — the resolution-time sacrifice gate (engine/sacrificeGate.js).
  'sacrificeGate',
  // EDHREC cluster 127 — the void-counter play (Dauthi Voidwalker).
  'voidPlay',
  // EDHREC cluster 108 — the split is the resolution rung's, by the target count.
  'distributeCounters',
  // EDHREC cluster 109 — the graveyard X session's return (Agadeem's Awakening).
  'graveyardVariableReturn',
  // EDHREC cluster 110 — the counter division on the trigger (Forgotten Ancient).
  'dividedCounters',
  // EDHREC cluster 112 — the tempting offer (Tempt with Discovery), engine/temptingOffer.js.
  'temptingOfferSearch',
  'returnControlledLand',
  'returnDepartedSelf',
  'returnDepartedBattlefield',
  'commanderToHand',
  'entryPowerBranch','counterThenPowerTokens','attackAlonePump','meleePump',
  'removeSelfCounter','addSelfCounter',
  'drawAfter',
  'graft','evolve',
  'frenzyPart',
  'sharedExileTop', 'sharedExilePlay',
  'opposingEntryCopy',
  'redirectTargetToSource',
  'opponentSequence',
  'exileGraveyardCopySelf',
  'destroySameName',
  'lookChooseGraveyard',
  'sacrificeRollReanimate',
  'rollArchiveReturn',
  'millThenReanimate',
  'tectonicChoice', 'impulseOpponentChoice', 'revealPiles', 'groupedGraveyardReturn',
  'chooseTypePump', 'chooseTypeEffect',
  'castFromHandFree',
  'combatRollRestrictions', 'rollTokensPass', 'targetPlayerTokens', 'playerSequence', 'revealEntrySelfDamage', 'damagedPlayerWipe','activationLimit','linkedControlLock','rummageUpTo','sacrificeReanimate','artifactReturnEmblem','anthemEmblem',
  // The Beamtown Bullies — the opponent's reanimation (engine/opponentReanimation.js).
  'opponentReanimate',
  // EDHREC cluster 151 — the split searches (engine/splitSearch.js).
  'splitSearch',
  'lookTargetHand', 'pickFromHand', 'discardChosen',
  // EDHREC cluster 66 — Valakut Awakening's count is the controller's decision.
  'handBottomDraw',
  // EDHREC cluster 67 — the self-copy riders are decisions of the seat the text names.
  'selfCopyRider', 'chainSacrifice', 'chainCopy',
  'punisherDraw', 'ifTheyDont', 'millSetDamage',
  'keepSacrifice', 'damageSubjectPower', 'targetPlayerDrawLose',
  'changeTarget', 'counterUnlessPay',
  // EDHREC — the fight family and the target-power sweep (engine/fight.js).
  'fight', 'fightPump', 'targetPowerSweep', 'tokensFightOpponents',
  // EDHREC — imprint from hand and the imprinted copy (engine/imprintHand.js).
  'imprintFromHand', 'imprintCopyCast',
  // EDHREC — the reanimation Aura's entry return (engine/reanimationAura.js).
  'graveyardAuraReturn',
  // EDHREC — the chosen-colour protection grant (Mother of Runes, Sejiri Shelter).
  'chosenColorProtection',
  'choosePerOpponent', 'destroyChosenRandom', 'destroyPerPlayer', 'ownCasualtyCounters',
  'searchTwoSplit', 'revealChosen', 'opponentChoosesOne', 'splitChosenHandGrave',
  'villainousChoice', 'putFromHand', 'gyExileGate', 'whenYouDo', 'gyToTop', 'gyToHandLesser',
  // 0.7.1 Q6b — `ifYouDo` was missing from the one list whose purpose is
  // "kinds only a decision rung may serve". Its own sibling `whenYouDo` is
  // right there, FIVE shape helpers already treat it as undeliverable, and
  // toMutations has never had a case for it — so it fell to `default:` and was
  // silently dropped.
  //
  // Reported live: Wharf Infiltrator's "you may draw a card. If you do,
  // discard a card." The draw was emitted (the `optional` flag is not read
  // either) and the discard vanished, so the trigger was a FREE CARD — strictly
  // better than printed, which is the over-claim direction nobody notices
  // because the card appears to work.
  //
  // Same class as 0.6.0 E9b: an atom the parser knows and the emitter does not
  // leaks past every acceptor keyed on 'unparsed' unless this list knows it.
  'ifYouDo',
  'exileTopTargetX', 'exileTopDamageX', 'castExiledFreeX',
  'exileTopSubjectPower', 'castExiledUnboundedAnyType',
  'exileTopSelf', 'playExiledWindow',
  'lookTopN', 'takeLooked', 'bottomRest', 'librarySelection', 'millSelection',
  'rollDice', 'tapXOfYours',
  // 0.7.19 — the INLINE dice consumers, listed in the same commit as the
  // templates that build them. Every one reads a number that does not exist
  // until the rung has rolled, so none of them may ever emit: an atom of this
  // family reaching a generic emitter means the shape was not recognised, and
  // the honest result of an unrecognised shape is silence. Membership here also
  // makes diceTable refuse any outcome ROW carrying one (the 0.6.7 M2b guard),
  // which is what stops a row from parsing perfectly and doing nothing.
  'rollTwoChoose', 'resultDamageEachCreature', 'resultTokens', 'resultBasicLands',
  'resultAnimateSelf', 'resultTuckTarget', 'resultRevealHunt',
  'huntedToBattlefieldRestBottom', 'resultDamageEnchanted', 'curseHopRandom', 'resultDoubleSubjectCounters',
  // 0.7.19 — the impulse-exile cluster. Every one of these grants or shapes a
  // PLAY PERMISSION, and a permission is the one thing a half-delivering
  // emitter can never take back: the card is already in exile by then. So they
  // are listed here in the same commit as the templates that build them, and
  // each is paired into a shape (`soleSelfImpulse`, `soleApexShape`,
  // `soleEachImpulse`, `soleOpponentImpulse`, `soleThief`, `soleChaosDig`,
  // `soleOpponentLookSteal`, `soleLinkedImpulse`, `soleStealMilled`) that no
  // generic emitter can reach.
  'lookTopChosenCreature', 'targetingPlayerDamage', 'revealSharedCreatureType', 'kindredSummons', 'damageUnlessSacrifice', 'sacrificeUnlessPay', 'purification', 'windowFreeIfGraveyard', 'handCastMana', 'impulseEachFree', 'opponentNonlandFreeCast', 'sacrificeGainToughness',
  'exileTopOpponents', 'playExiledUnbounded', 'anyColorRider',
  'exileEachUntilNonland', 'castEachExiledNonlandFree', 'combatPoison',
  'exileHandOfDamaged', 'digToInstantSorcery', 'castDugFree', 'bottomUncastDug',
  'stealMilled', 'putChosenUnderYourControl', 'grantExiledCast',
  'linkedExilePermission',
  // 0.7.19 — Alibou's damage-and-scry: WHO takes the damage is a decision
  // only the resolution rung can ask, and the scry rides every option.
  'damageScryX',
  // 0.7.19 — an activation-timing rider the activated branch folds onto
  // ability.timing and drops. One reaching an emitter means the fold never
  // ran — refuse whole rather than silently counting a restriction as done.
  'activationTiming',
  // 0.7.20 ZE — the once-per-turn rider, on the same terms (and cluster
  // 145's action form, folded onto an optional discover).
  'oncePerTurn', 'onceEachTurnAction',
  // 0.8.4 S16 — the activation restriction the activated branch folds onto
  // ability.activationCondition, and the graveyard form of "becomes a copy of
  // target …" (Shifting Woodland), served only by the resolution rung's
  // graveyard pick.
  'activationCondition', 'becomeCopyFromGraveyard', 'embalm', 'eternalize', 'entryGreatestPowerDraw',
  // 0.7.21 ZJ — the graveyard pick half of Emry's cast window.
  'chooseGraveyardCard',
  // 0.7.7 O3 — the graveyard recursions, which have said so in prose since
  // 0.3.1 S3 and were never on the list: "toMutations deliberately emits
  // nothing and the registry entry in effects.js services the choice". Stated
  // intent is not a guard. Any generic emitter handed a list containing one
  // accepted it and delivered [] for that atom — the same silent drop `ifYouDo`
  // was making right above, found the same way.
  //
  // They are the first entries here a rung serves by OPENING A PICKER rather
  // than by emitting, which is what MAY_GATE_PICKER_KINDS below is for.
  'regrowth', 'reanimate', 'graveyardReturn'
];

/**
 * 0.7.7 O3 — the rung-only kinds the MAY-GATE rung can nonetheless deliver,
 * because it delivers them by opening the graveyard picker the scripted
 * recursion entries already use, not by emitting mutations.
 *
 * They stay in RUNG_ONLY_EFFECT_KINDS: every generic emitter must still refuse
 * a list containing one. This is the narrower statement that exactly one rung
 * knows what to do with them, and only in the optional tail it prompts for —
 * `pre` is emitted through toMutations and has no picker to open.
 */
export const MAY_GATE_PICKER_KINDS = ['regrowth', 'reanimate'];

/**
 * 0.7.7 H3 — split an effect list at its first CONDITIONAL.
 *
 * "You may mill three cards. THEN if there are twenty or more cards in your
 * graveyard, you may play the exiled card." The three cards the mill just put
 * there count toward the twenty. `toMutations` computes a whole list against
 * ONE state, so a condition sitting after a mill is judged on a graveyard that
 * no longer exists by the time the payoff would happen — and wrong at exactly
 * the boundary the card is printed for (18 + 3 reads as false).
 *
 * Callers emit the head, APPLY it, then emit the tail against the result. The
 * split is returned rather than done here because only the caller has
 * `applyMutations`; doing it inside this file would be a cycle.
 */
export const splitAtCondition = (effects) => {
  const i = (effects || []).findIndex(e => e.kind === 'conditional');
  return i === -1
    ? { head: effects || [], tail: [] }
    : { head: effects.slice(0, i), tail: effects.slice(i) };
};

/**
 * The compiled spell abilities of a card, or [] when the card is not a fully
 * readable instant/sorcery. Permanents are excluded — they enter the
 * battlefield, their text becomes statics/triggers, and their "spell" clauses
 * are descriptions of what they do later, not one-shot effects.
 */
export const compiledSpellEffects = (card) => {
  const typeLine = (card?.typeLine || '').toLowerCase();
  if (!/instant|sorcery/.test(typeLine)) return [];
  if (card?.isToken || card?.isAbility || card?.isTrigger) return [];
  if(frenzyShape(card))return compileAbilities(card).filter(a=>a.frenzy);

  const all = compileAbilities(card);
  if (all.length === 0) return [];
  // EDHREC cluster 57 — the gift gates read the promise stamped at cast; an
  // unstamped card (the report's probe, a card in hand) reads as unpromised.
  const abilities = all.filter(a => !isCastingModifier(a)).map(a => resolveGiftGates(a, !!card?.giftPromised));
  if (abilities.length === 0) return [];
  // All-or-nothing: one unreadable clause and the whole card falls through.
  if (!abilities.every(a => isSpellClause(a) && a.confidence !== 'unparsed')) return [];
  if (abilities.some(a => (a.effects || []).some(e => e.kind === 'unparsed'))) return [];

  // 0.3.4 V1. A `search` atom emits NO mutations — it is serviced by the
  // search rung, which only takes a card whose sole effect is the search. So a
  // card that pairs a search with anything else would resolve the "anything
  // else" and drop the search on the floor.
  //
  // Caught in live play, not by tests: Vampiric Tutor is "Search your library
  // … put that card on top. You lose 2 life." It paid the 2 life and never
  // searched — a confident wrong answer, and one that costs the player life
  // for nothing. If the search rung will not take it, nobody may.
  const hasSearch = abilities.some(a => (a.effects || []).some(e => e.kind === 'search'));
  if (hasSearch && !soleSearchSpec(abilities)) return [];

  // 0.4.3 Z3 — identical rule for the reorder atom, and it is worth spelling
  // out because the failure is subtler than the tutor's. Ponder is
  // [reorderTop, shuffle?, draw]: the moment `reorderTop` PARSES, this rung
  // would happily emit the shuffle and the draw and report success, having
  // silently skipped the only part of the card the player cares about. A
  // decision that emits no mutations always looks like nothing to the rung
  // above it, which is why every request-serviced atom needs this guard.
  const hasReorder = abilities.some(a => (a.effects || []).some(e => e.kind === 'reorderTop'));
  if (hasReorder && !soleReorderSpec(abilities)) return [];

  // 0.6.0 E8 — a pay-gate is a decision only the pay rung may serve: without
  // this guard the plain spell rung would apply the PRE-atoms and silently
  // drop the gate and its payoff (Thrilling Discovery gaining 2 and doing
  // nothing else — the half-resolution trap). A shape the rung will not take
  // refuses the whole card.
  //
  // 0.7.1 Q6b — this now ESCAPES explicitly rather than merely declining to
  // refuse. It used to rely on `ifYouDo` being absent from
  // RUNG_ONLY_EFFECT_KINDS, so a gate shape simply fell past this guard and
  // past that one. Adding the kind to the list — which is where it always
  // belonged — made the later check refuse Thrilling Discovery, and only its
  // test said so. The escape is the same shape `soleImpulseExile` and
  // `soleSelfImpulse` use below: a shape a rung WILL take returns here.
  const hasGate = abilities.some(a => (a.effects || []).some(e => e.kind === 'payGate' || e.kind === 'ifYouDo'));
  if (hasGate) {
    return (abilities.length === 1 && solePayGateShape(abilities[0])) ? abilities : [];
  }

  // 0.6.0 E8c — the decision atoms the TRIGGER rungs own emit no mutations,
  // so a spell carrying one would half-resolve exactly like an unclaimed
  // search. No spell in the measured corpus carries these shapes today
  // (spells phrase punishers as "any player may…"), but the invariant is
  // cheap: if no rung will take the decision, nobody may.
  // 0.6.0 E12a — the impulse-exile pair escapes for its own rung, the way
  // the pay-gate and put-land shapes do: the rung reads the spell's X off
  // the stack item, which only resolution knows.
  // E12b review — the SPELL escape takes only the spell-X member. The
  // damage member is a trigger's, and letting it through here would land
  // it on the generic spell rung, which emits nothing and reports success.
  if(abilities.length===1&&librarySelectionShape(abilities[0]))return abilities;
  // EDHREC cluster 66 — the card-selection spells' two decision shapes.
  if (soleHandBottomDraw(abilities) || lookHandSpellShape(abilities)) return abilities;
  // EDHREC cluster 106 — the draw-then-put (Last March of the Ents) escapes
  // for the put rung, which applies the draw and then asks.
  if (abilities.length === 1 && drawThenPutShape(abilities[0])) return abilities;
  if (soleRevealPiles(abilities)) return abilities;
  if (soleGraveyardReturnSpell(abilities)) return abilities;
  // EDHREC cluster 67 — Chain of Vapor's bounce-sacrifice-copy trio.
  if (chainCopySpellShape(abilities)) return abilities;
  if (groupedGraveyardReturnShape(abilities)) return abilities;
  // EDHREC cluster 109 — the graveyard X session (Agadeem's Awakening)
  // escapes for its rung, which reads the announced targets and the spell's X.
  if (abilities.length === 1 && (abilities[0].effects || []).length === 1 && abilities[0].effects[0].kind === 'graveyardVariableReturn') return abilities;
  // EDHREC cluster 145 — a sole discover (Hit the Mother Lode) escapes for the discover rung.
  if (abilities.length === 1 && soleDiscover(abilities[0])) return abilities;
  // EDHREC cluster 147 — a punisher spell (Torment of Hailfire) escapes for the punisher rung.
  if (abilities.length === 1 && punisherShape(abilities[0])) return abilities;
  // EDHREC cluster 112 — the tempting offer (Tempt with Discovery) escapes for
  // its rung, engine/temptingOffer.js, which asks each opponent and searches.
  if (soleTemptingOffer(abilities)) return abilities;
  if (abilities.length === 1 && soleImpulseExile(abilities[0])?.xFrom === 'spellX') return abilities;
  // 0.6.2 G1 — the self-impulse escapes on the same terms: the rung has to
  // stamp a window whose expiry only the live turn ordinal knows.
  // 0.7.19 — NARROWED away from the damage member. No printed SPELL sizes an
  // impulse by combat damage, but the escape must not be the place that finds
  // out: the spell rung has no payload to read and would exile nothing.
  if (abilities.length===1 && soleExileTop(abilities[0])) return abilities;
  if (abilities.length === 1 && soleSelfImpulse(abilities[0]) &&
    !soleSelfImpulse(abilities[0]).fromDamage) return abilities;
  // 0.7.19 — Apex of Power. The same escape one clause wider: the impulse plus
  // the cast-from-hand mana rider, which only the stack item can decide and
  // which asks the player a colour. Card-level, so it sits with the other
  // card-level escapes rather than inside the per-ability loop.
  if (soleApexShape(abilities)) return abilities;
  if (handResolutionCastShape(abilities)) return abilities;
  if (soleCreatureTypePump(abilities)) return abilities;
  if (soleChooseTypeEffect(abilities)) return abilities;
  if (soleMillReanimate(abilities)) return abilities;
  // Deck D — the mandatory mill-then-choose (Incarnation Technique) escapes
  // for its own rung on the same terms: the pick is made from the graveyard
  // after the mill, which only resolution can open.
  if (abilities.length === 1 && soleMillThenPick(abilities[0])) return abilities;
  // EDHREC — the edict SPELL (Blasphemous Edict): the keep-sacrifice shape
  // escapes for its own rung, which walks every printed seat through the
  // same request the trigger printing has always used.
  if (abilities.length === 1 && soleKeepSacrifice(abilities[0])) return abilities;
  // EDHREC cluster 59 — the hand-to-battlefield put SPELL (Through the
  // Breach) escapes for the put rung, which asks or answers which card and
  // hands the riders to the entry; cluster 60 — a typed graveyard exile with
  // riders as a spell escapes for the graveyard-exile rung the same way.
  if (abilities.length === 1 && (solePutFromHandShape(abilities[0]) || handPutWalkShape(abilities[0]) || soleSplitSearch(abilities[0]) || graveyardExileRiderShape(abilities[0]))) return abilities;
  // EDHREC — the change-the-target spell escapes for its own rung; a life
  // rider (Imp's Mischief) rides along, anything else refuses whole.
  if (soleChangeTarget(abilities)) return abilities;
  if (consultationShape(abilities)) return abilities;
  // EDHREC — the counter-unless-pay tax escapes for its own rung.
  if (abilities.length === 1 && abilities[0].effects?.length === 1 && abilities[0].effects[0].kind === 'counterUnlessPay') return abilities;
  if (abilities.length===1&&abilities[0].effects?.length===1&&abilities[0].effects[0].kind==='lookChooseGraveyard')return abilities;
  if (abilities.length===1&&abilities[0].effects?.length===1&&abilities[0].effects[0].kind==='sacrificeRollReanimate')return abilities;
  if (abilities.length===1&&abilities[0].effects?.length===1&&abilities[0].effects[0].kind==='opponentSequence')return abilities;
  if (soleKindredSummons(abilities)) return abilities;
  // EDHREC — the chosen-colour protection spell (Sejiri Shelter) escapes for its rung.
  if (soleChosenColorProtection(abilities)) return abilities;
  // EDHREC — the hand-renewal spell (Wheel of Fortune) escapes for the renewal rung.
  if (soleHandRenewal(abilities)) return abilities;
  if (soleOpponentNonlandCast(abilities)) return abilities;
  if (soleSacrificeGain(abilities)) return abilities;
  // 0.7.19 — "Roll two dN and choose one result", on the same terms as the
  // impulse escapes above: the two numbers do not exist until the rung has
  // rolled, and CHOOSING between them is a request only the stack item can
  // carry. Reckless Endeavor and Wild Endeavor were the first spells in the
  // corpus to reach the dice rung at all — before this line no spell item could.
  if (abilities.length === 1 && soleRollTwoChoose(abilities[0])) return abilities;
  // 0.7.20 ZG — two decisions the trigger and activated rungs have served
  // since 0.6.x and no SPELL could reach: "target player draws N and loses N"
  // (Sign in Blood) and flat damage to "any target" (Lightning Bolt — rank
  // 154, the most-played card that parsed and did nothing). Both are a choice
  // between a face and something else, which is the decision channel's
  // shape; resolution.js's spell block raises the same request the activated
  // block does. The any-target escape takes only a FINITE printed amount —
  // the J3b rule — so a counted or cost-sized X keeps refusing here.
  if (abilities.length === 1 && soleTargetPlayerDrawLose(abilities[0])) return abilities;
  if (abilities.length === 1 && soleAnyTargetDamage(abilities[0]) &&
      Number.isFinite(soleAnyTargetDamage(abilities[0]).amount)) return abilities;
  // EDHREC — the fight spells (Bridgeworks Battle, Prey Upon) and the
  // target-power sweep (Chandra's Ignition) are rung-only: engine/fight.js
  // reads the announced targets and deals the damage, so the spell passes
  // through whole for that rung — the soleAnyTargetDamage escape one line up.
  if (abilities.length === 1 && (fightSpellShape(abilities) || targetPowerSweepShape(abilities) || predationShape(abilities))) return abilities;
  if (abilities.some(a => (a.effects || []).some(e => RUNG_ONLY_EFFECT_KINDS.includes(e.kind)))) return [];

  // 0.6.0 E9a — putLandFromHand mirrors the pay-gate escape: a spell whose
  // SOLE shape is pre-atoms + one put-land passes through for the put-land
  // rung; any other arrangement would half-resolve and refuses whole.
  const hasPutLand = abilities.some(a => (a.effects || []).some(e =>
    e.kind === 'putLandFromHand' || e.kind === 'drawAndRepeat'));
  if (hasPutLand && !(abilities.length === 1 && solePutLandShape(abilities[0]))) return [];

  // (E9b's partial-trio hazard is closed at PARSE time: parseEffectAtoms
  // re-reads a partial or optional trio as unparsed, which the guards
  // above already refuse — one answer, no list to drift.)

  return abilities;
};

/**
 * 0.8.5 S19 — a target filter named for a person: "artifact or creature you
 * control" reads "your artifact or creature", "creature an opponent controls
 * with power 3 or less" reads "their creature with power 3 or less". The
 * two-target session's toasts and the AI validator's refusals say which
 * target is being chosen in these words.
 */
const targetLabelFor = (filter) => {
  const f = String(filter || '').trim();
  const own = f.match(/^(.+?) you control\b(.*)$/i);
  if (own) return `your ${own[1]}${own[2]}`;
  const theirs = f.match(/^(.+?) (?:an opponent controls|you don'?t control)\b(.*)$/i);
  if (theirs) return `their ${theirs[1]}${theirs[2]}`;
  return f;
};

/** Effect kinds that need a target chosen before the spell can resolve. */
const specFor = (e) => ({
  legal: (card, statics, state) => legalForFilter(e.target)(card, statics) &&
    (!e.controllerGraveyardCap || withinControllerGraveyard(state, card)),
  hint: e.controllerGraveyardCap ? `${e.target} with mana value no greater than its controller's graveyard size` : e.target,
  ...(e.controllerGraveyardCap ? {controllerGraveyardCap:true} : {}),
  // 0.6.2 G4 — battlefield unless the filter says "spell", in which case the
  // question is about the stack. Every consumer reads this rather than
  // assuming the battlefield.
  zone: e.zone || targetZoneFor(e.target),
  // "you don't control" / "an opponent controls" — whose objects qualify.
  opponentOnly: /\byou don'?t control\b|\ban opponent controls\b/i.test(String(e.target || '')),
  // 0.7.0 P4 — the sibling, and it is NOT optional. `opponentOnly` existed
  // alone, so "target creature YOU CONTROL" offered the whole table. Every
  // other spec in this file narrows; this was the one direction that widened,
  // and adding `counter` below is what would have made it reachable: Snakeskin
  // Veil is "Put a +1/+1 counter on target creature you control", and offering
  // the opponent's board would have let the player buff the AI's blocker.
  ownSideOnly: /\byou control\b/i.test(String(e.target || '')) &&
    !/\byou don'?t control\b/i.test(String(e.target || '')),
  label: targetLabelFor(e.target)
});

/**
 * 0.7.0 P4 — `specFor`, but only for a clause whose `target` field actually
 * SAYS "target".
 *
 * This is `counter`'s guard specifically, and it is the same test
 * `toMutations`' ADD_COUNTER branch makes before refusing an unaimed atom — so
 * the spec and the emitter cannot disagree about which clauses are aimable. It
 * matters because a `counter` atom's `target` holds the whole phrase, and on a
 * SELF counter that phrase is the card's own name: Chasm Skulker's "put a
 * +1/+1 counter on Chasm Skulker" is truthy there, and turning it into a target
 * spec made the trigger demand a target nobody supplies, so the counter never
 * landed at all. An existing test caught exactly that.
 */
const targetedSpecFor = (e) =>
  /\btarget\b/i.test(String(e.target || '')) ? specFor(e) : null;

const TARGETING_KINDS = {
  attachEntryEquipment:specFor,
  // EDHREC cluster 152 — Humble Defector's target opponent; Gilded Drake's
  // "up to one target creature an opponent controls".
  donateSelf: () => ({ zone: 'players', opponentOnly: true, hint: 'opponent', legal: () => false }),
  exchangeSelfWithTarget: e => ({ ...specFor(e), min: 0, max: 1 }),
  // EDHREC cluster 146 — the doubling aimed at the ability's target.
  doubleCounters: e => (e.target ? specFor(e) : null),
  // EDHREC cluster 130 — Dawn Charm's and Asceticism's "Regenerate target creature".
  regenerateTarget: specFor,
  equip: e => ({...specFor(e), legal: (card, statics) => !card.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(card, statics)) && (!e.legendary||/\blegendary\b/i.test(effectiveTypeLine(card,statics)))}),
  destroyOrExileType: specFor,
  destroyAndLoseStats:e=>({...specFor(e),battlefieldIdentity:true}),
  damageUnlessSacrifice: () => ({zone:'players',opponentOnly:true,hint:'opponent',legal:()=>false}),
  // EDHREC cluster 147 — "Target player loses 3 life unless …" (Tergrid's Lantern).
  punisher: e => (e.who === 'target' ? { zone: 'players', ...(e.opponentOnly ? { opponentOnly: true } : {}), hint: e.opponentOnly ? 'opponent' : 'player', legal: () => false } : null),
  millPlayer: (e) => ({zone:'players',hint:e?.target==='opponent'?'opponent':'player',...(e?.target==='opponent'?{opponentOnly:true}:{}),legal:()=>false}),
  // EDHREC cluster 128 — Ulamog, the Defiler's "target opponent", Emrakul, the World Anew's "target player".
  exileTopHalfTarget: () => ({zone:'players',opponentOnly:true,hint:'opponent',legal:()=>false}),
  gainControlAllOfPlayer: () => ({zone:'players',hint:'player',legal:()=>false}),
  sacrificeGainToughness: () => ({ zone: 'players', hint: 'player', legal: () => false }),
  goad: specFor,
  gainControl: specFor,
  // 0.8.5 S19 — Oko's +1 ("Target artifact or creature loses all abilities and
  // becomes a green Elk creature …"). The emitter refuses an unaimed atom, so
  // this is the P4 case: aimed, it emits the whole effect.
  becomeVanillaCreature: specFor,
  destroy: specFor,
  // 0.7.5 U3 — the thresholded wipe carries a real target ref. Plain wipes
  // (Day of Judgment) compile with NO e.target field, and the `!e.target`
  // guard below this table keeps them spec-less — the S1 phantom-target
  // lesson, honored by field discipline rather than by keeping the kind out.
  wipe: specFor,
  exileTarget: specFor,
  bounce: specFor,
  tapTarget: specFor,
  combatShield:e=>e.target?specFor(e):null,
  // EDHREC cluster 63 — Reconnaissance's "target attacking creature you control".
  removeFromCombat: specFor,
  // EDHREC cluster 123 — Vraska's −9 aims at a player (an opponent, by any
  // sensible policy; the rules allow any player).
  poisonToNine: () => ({ zone: 'players', hint: 'player', legal: () => false, poisonToNine: true }),
  // EDHREC cluster 122 — "Target player takes an extra turn after this one"
  // aims at a PLAYER, any player (the caster is the usual choice).
  extraTurn: e => e.who === 'target' ? { zone: 'players', hint: 'player to take the extra turn', legal: () => false, extraTurn: true } : null,
  pump: specFor,
  // 0.7.19 — the cost-sized shrink exists ONLY for its "Target creature"
  // printing, and its emitter (unlike generic `pump`, which has none) serves
  // a supplied targetId — so activation asks for the target through the same
  // flow every other kind here uses.
  pumpX: specFor,
  // 0.7.0 P4 — two atoms whose emitters have worked all along and which were
  // never in this table, so nothing ever aimed them.
  //
  // H7a's warning above is about adding a kind whose EMITTER CANNOT SERVE it.
  // These are the opposite case and the precedent supports them: `ADD_COUNTER`
  // already refuses an unaimed atom of its own accord, so handed a targetId it
  // emits the complete effect and handed none it emits nothing. Measured:
  // Snakeskin Veil went from `spellParsedNoEmit` to executing, Eutropia from
  // silent, and Rogue's Passage's "{4}, {T}: Target creature can't be blocked
  // this turn" from dead.
  //
  // Both use the DECLINING builder, exactly as H7 gave `damage`. `e.target` is
  // truthy on a SELF counter too — Chasm Skulker's "put a +1/+1 counter on
  // Chasm Skulker" carries its own name there — and turning that into a target
  // spec makes the trigger demand a target nobody supplies, so the counter
  // never lands. Which is what happened the first time this table grew, and
  // what an existing test caught. The discriminator is the one the emitter
  // itself uses: the clause must literally say "target".
  // 0.7.1 Q4 — Rite of Replication. The emitter refuses without a targetId and
  // the atom carries its filter, so this behaves exactly like `destroy` above.
  tokenCopyOfTarget: e => ({...specFor(e),...(e.nonLegendary?{battlefieldIdentity:true}:{})}),
  // 0.8.4 S16 — "This land becomes a copy of target land" (Thespian's Stage),
  // "… target nontoken artifact you control with mana value X" (The Mycosynth
  // Gardens). The emitter refuses without a targetId and reads the target's
  // copiable values, so this is the tokenCopyOfTarget case again. The
  // graveyard form is a different kind and never reaches this table.
  becomeCopyOfTarget: specFor,
  // 0.8.4 S16 — "copy target instant or sorcery spell" (Dualcaster Mage,
  // Twincast). The target lives on the STACK, which specFor's zone already
  // says; the emitter refuses without an id, and the copy rung in
  // resolution.js owns the pick, the retarget ask and the AI policy. The
  // subject form ("copy that spell") carries no `target`, so this builder is
  // never reached for it — hasTargetedEffect and triggerTargetSpec both gate
  // on the field.
  copySpell: specFor,
  counter: targetedSpecFor,
  // `targetGrant` needs no such guard: the kind exists ONLY for a clause that
  // begins "Target …", and both templates that build it now carry the filter
  // in `target` ("creature", "creature you control"). specFor is reached only
  // when that field is set, so an atom without one still aims nothing.
  targetAnimation: e=>({...specFor(e),battlefieldIdentity:true}),
  targetTypeGrant: specFor,
  targetGrant: specFor,
  targetDeathReturn:e=>({...specFor(e),battlefieldIdentity:true}),
  // EDHREC — aimed like targetGrant; the colour is chosen at resolution.
  chosenColorProtection: specFor,
  // 0.7.19 — `targetGrant`'s pump-and-grant sibling, added the day its template
  // learned to carry a filter. Same argument P4 made for the two atoms above:
  // the EMITTER has worked all along (`case 'targetPumpGrant'` emits GRANT_TEMP
  // with both halves and refuses without a targetId), so handed an id it emits
  // the complete effect and handed none it emits nothing. The kind exists only
  // for a clause that literally begins "Target creature", which is why it takes
  // the plain builder rather than the declining one.
  targetPumpGrant: specFor,
  // EDHREC cluster 137 — only the target form of a doubling is aimed.
  doublePower: e => e.who === 'target' ? specFor({ ...e, target: 'creature' }) : null,
  // 0.7.19 — Underdark Rift's tuck. Rung-only for the EFFECT (the depth is a
  // die result that does not exist at compile time) and aimable for the TARGET:
  // the two are separate questions, and the activation ask-flow must gather the
  // target before a cost is paid (CR 601.2c) whoever ends up executing it.
  resultTuckTarget: specFor,
  // 0.8.4 S18 — "up to one target creature phases out" (Talon Gates of
  // Madara). The emitter refuses an unaimed atom, so this is the P4 case.
  phaseOut: specFor,
  // EDHREC — the activated fight and the target-power sweep: both aimed at
  // activation/cast time, both served by the fight rung rather than an emitter.
  fight: specFor,
  targetPowerSweep: specFor,
  // Flat damage to a permanent can be aimed before casting/activation.
  // DAMAGE_CREATURE handles creature damage and planeswalker loyalty loss.
  // Other phrases need their own player choices, qualifiers, or timing gates.
  // EDHREC — "target attacking or blocking creature" (Eiganjo, Seat of the
  // Empire's Channel) joins the closed list; legalForFilter reads both flags.
  // EDHREC cluster 137 — and an amount sized by X (Kabira Takedown,
  // Consuming Corruption), which the emitter reads as it resolves.
  damage: e => (Number.isFinite(e.amount) || (e.amount === 'X' && !!e.xFrom) || e.amount === 'thatMuch') &&
    /^target (?:attacking creature|blocking creature|attacking or blocking creature|creature|planeswalker|creature or planeswalker)$/i.test(e.target || '')
    ? specFor(e) : null,
};

/** A permanent-type filter from oracle wording ("creature", "artifact you control"). */
const legalForFilter = (filter) => {
  const want = String(filter || '').toLowerCase();
  const color = want.match(/^(non)?(white|blue|black|red|green|colorless|multicolored|monocolored)\b/);
  // Negative types must not become positive requirements: "nonartifact
  // creature" excludes artifacts and requires a creature. This also keeps
  // "nonland permanent" from requiring the very type it excludes.
  const excludedTypes=[...want.matchAll(/\bnon-?(artifact|creature|enchantment|planeswalker|land|battle)\b/g)].map(m=>m[1]);
  // 0.8.4 S16 — "nontoken" (The Mycosynth Gardens: "target nontoken artifact
  // you control"). A token is read off the object, not the type line —
  // "Token Artifact — Treasure" contains "artifact" and passed. Narrowing only.
  const nontoken = /\bnontoken\b/.test(want);
  // EDHREC — "nonbasic land" (Boseiju's Channel): a land whose type line is
  // not Basic. Read here so a basic land is never a legal target for it.
  const nonbasic = /\bnonbasic\b/.test(want);
  // 0.8.5 S19 — "with power N or less" / "or greater" (Oko's −5: "target
  // creature an opponent controls with power 3 or less"). Read through the
  // statics map when the caller has one, so an anthem's +1/+1 counts — the
  // printed clause asks about the creature's power NOW; a caller with no map
  // reads counters and pumps only. Stripped before the type scan so its "or"
  // does not read as an or-list of types.
  const powerCap = want.match(/\bwith power (\d+) or (less|greater)\b/);
  // EDHREC cluster 130 — "with power or toughness N or less" (Warping Wail).
  const eitherCap = want.match(/\bwith power or toughness (\d+) or less\b/);
  const scan = want.replace(/\bnon-?(artifact|creature|enchantment|planeswalker|land|battle)\b/g, ' ')
    .replace(/\bwith power or toughness \d+ or less\b/g, ' ').replace(/\bwith power \d+ or (?:less|greater)\b/g, ' ');
  // 0.8.4 S16 — a filter that names a SPELL ("target instant or sorcery
  // spell", Dualcaster Mage) is asked of the stack, where the types that
  // matter are the two the battlefield never carries. Added only for spell
  // filters, so no permanent filter's scan changes.
  const TYPES = ['creature', 'artifact', 'enchantment', 'planeswalker', 'land',
    ...(/\bspell\b/.test(want) ? ['instant', 'sorcery'] : [])];

  // 0.6.3 H6b — EVERY type word in the filter, not just the first one, and
  // whether they are an OR-list or a conjunction. `TYPES.find` dropped the
  // rest of the phrase, and 0.6.3 H6 turned that from a silent miss into a
  // stated falsehood by putting the filter in front of the player:
  //   "artifact or enchantment"  (Dispeller's Capsule) matched `artifact`
  //     first, so no enchantment was a legal target — while the refusal read
  //     «that ability targets artifact or enchantment».
  //   "artifact creature"        (Pia Nalaar) matched `creature` first, so
  //     Llanowar Elves was offered to the player AND accepted from the AI.
  // An "or" list is satisfied by ANY of its types; anything else is a
  // qualifier chain and must satisfy ALL of them.
  const types = TYPES.filter(t => new RegExp(`\\b${t}s?\\b`).test(scan));
  const anyOf = /\bor\b/.test(scan);
  // EDHREC cluster 63 — "attacking creature" (Reconnaissance, mentor).
  const attacking = /\battacking\b/.test(want), blocking = /\bblocking\b/.test(want);
  return (c, staticsMap = null) => {
    if ((attacking || blocking) && !((attacking && c?.attacking) || (blocking && c?.blocking))) return false;
    const tl = effectiveTypeLine(c, staticsMap).toLowerCase();
    if(color){
      const colors=cardColors(c,staticsMap),quality=color[2];
      const matches=quality==='colorless'?colors.size===0:quality==='multicolored'?colors.size>1:quality==='monocolored'?colors.size===1:colors.has(quality);
      if(color[1]?matches:!matches)return false;
    }
    // EDHREC — "attacking or blocking" is either combat role; a bare
    // "blocking" is the blocker's flag, as "attacking" has always been.
    if (/\battacking or blocking\b/.test(want)) { if (!c?.attacking && !c?.blocking) return false; }
    else if (/\battacking\b/.test(want) && !c?.attacking) return false;
    else if (/\bblocking\b/.test(want) && !c?.blocking) return false;
    if (excludedTypes.some(type=>new RegExp(`\\b${type}\\b`).test(tl))) return false;
    // EDHREC cluster 117 — "nonlegendary" (Kiki-Jiki's target).
    if (/\bnonlegendary\b/.test(want) && /\blegendary\b/.test(tl)) return false;
    if (nonbasic && tl.includes('land') && /\bbasic\b/.test(tl)) return false;
    if (want.includes('with a +1/+1 counter on it') && !(normalizeCounters(c)['+1/+1']>0)) return false;
    if (nontoken && (c?.isToken || /^token\b/.test(tl))) return false;
    if (/\blegendary\b/.test(want) && !/\blegendary\b/.test(tl)) return false;
    if (powerCap && !eitherCap) {
      const withMap = !!staticsMap && typeof staticsMap.get === 'function';
      const power = getStats(c, withMap ? staticsFor(staticsMap, c) : undefined).power;
      const n = parseInt(powerCap[1], 10);
      if (powerCap[2] === 'less' ? power > n : power < n) return false;
    }
    if (eitherCap) {
      const withMap = !!staticsMap && typeof staticsMap.get === 'function';
      const { power, toughness } = getStats(c, withMap ? staticsFor(staticsMap, c) : undefined);
      const n = parseInt(eitherCap[1], 10);
      if (!(power <= n || toughness <= n)) return false;
    }
    if (types.length === 0) return true;         // "target permanent"
    return anyOf ? types.some(t => tl.includes(t)) : types.every(t => tl.includes(t));
  };
};

/**
 * 0.6.2 G4 — which ZONE a target filter is asking about.
 *
 * "target spell" is an object on the STACK, and nothing here knew that: the
 * type scan above finds no permanent type in "spell you don't control", falls
 * through to its "target permanent" default, and would have let Hullbreaker
 * Horror's first mode bounce any permanent on the board. A filter naming a
 * spell and a filter naming a permanent are different questions asked of
 * different zones, and the spec has to carry which.
 */
const targetZoneFor = (filter) =>
  /\bspell\b/i.test(String(filter || '')) ? 'stack' : 'battlefield';

/**
 * 0.6.0 E8 — the pay-gate shape: readable pre-atoms, ONE payGate, then ONE
 * ifYouDo whose atoms are all readable (Thrilling Discovery: gain 2 /
 * may-discard-two / draw 3; Mirrorworks: may-pay-{2} / copy token). Any
 * other arrangement is a decision the rung cannot faithfully order — null,
 * and the whole card stays on the enactor.
 */
export const solePayGateShape = (ability) => {
  const effects = ability?.effects || [];
  const gi = effects.findIndex(e => e.kind === 'payGate');
  if (gi === -1) return null;
  const pre = effects.slice(0, gi);
  const rest = effects.slice(gi + 1);
  if (rest.length !== 1 || rest[0].kind !== 'ifYouDo') return null;
  // E9a review closed the same latent hole here as in solePutLandShape: a
  // targeted atom resolved with targetId null silently ignores the target.
  // E11a: the whole rung-only family is undeliverable here — toMutations
  // refuses lists containing one, so a gate accepting it would PAY into
  // an empty payoff.
  const undeliverable = (e) => ['unparsed', 'payGate', 'ifYouDo', 'chooseOne', 'search', 'reorderTop', 'putLandFromHand', 'drawAndRepeat'].includes(e.kind) ||
    RUNG_ONLY_EFFECT_KINDS.includes(e.kind) ||
    // 0.8.5 S19 — a two-target atom needs the sequenced session no gate opens.
    needsSequencedTargets(e) ||
    !!(TARGETING_KINDS[e.kind] && e.target);
  if (pre.some(undeliverable)) return null;
  if ((rest[0].then || []).some(undeliverable)) return null;
  return { pre, gate: effects[gi], then: rest[0].then || [] };
};

/**
 * Deck D — the MANDATORY mill-then-choose shape: readable, emitting pre-atoms
 * (one of them a mill) and then ONE non-optional, non-targeted graveyard
 * picker ("Mill five cards, then return a creature card from your graveyard
 * to the battlefield": Incarnation Technique, Tomb Fortress). The may-gate
 * shape serves the OPTIONAL twin (Overlord of the Balemurk); this one is
 * served by the mill-then-pick rung, which lands the pre-atoms and then
 * picks from the graveyard AS IT STANDS — the milled cards are legal choices.
 */
export const soleMillThenPick = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length < 2) return null;
  const picker = effects[effects.length - 1];
  if (!MAY_GATE_PICKER_KINDS.includes(picker.kind) || picker.optional) return null;
  if (/\btarget\b/i.test(String(picker.raw || ''))) return null;
  const pre = effects.slice(0, -1);
  if (!pre.some(e => e.kind === 'mill')) return null;
  const undeliverable = (e) => e.kind === 'unparsed' || e.optional || RUNG_ONLY_EFFECT_KINDS.includes(e.kind) ||
    MAY_GATE_PICKER_KINDS.includes(e.kind) || ['payGate', 'ifYouDo', 'chooseOne', 'search', 'reorderTop', 'putLandFromHand', 'drawAndRepeat'].includes(e.kind) ||
    !!(TARGETING_KINDS[e.kind] && e.target && /\btarget\b/i.test(String(e.raw || '')));
  if (pre.some(undeliverable)) return null;
  return { pre, picker };
};

/**
 * Deck D — the upkeep ransom shape: exactly ONE sacrificeUnlessPay atom
 * ("sacrifice Piru unless you pay {R}{W}{B}"). The subject check against
 * the source is compileAbilities' (it has the card); a foreign subject never
 * reaches this shape because it was re-read as unparsed there.
 */
export const soleSacrificeUnlessPay = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 1 || effects[0].kind !== 'sacrificeUnlessPay') return null;
  return { nameRef: effects[0].nameRef, manaCost: effects[0].manaCost };
};

/** Does a ransom clause's subject name this card — "it", "this creature", its name or its short name ("Piru")? */
export const ransomNamesSource = (nameRef, sourceCard) => {
  const ref = String(nameRef || '').trim().toLowerCase();
  if (!ref) return false;
  if (/^(?:it|this (?:creature|permanent|artifact|enchantment|land))$/.test(ref)) return true;
  const full = String(sourceCard?.name || '').trim().toLowerCase();
  if (!full) return false;
  return ref === full || ref === full.split(',')[0].trim();
};

/**
 * Deck D — the compile-time half of the ransom check: a sacrificeUnlessPay
 * atom whose subject is not THIS card re-reads as unparsed, so neither the
 * rung nor the coverage report can claim a clause that ransoms something
 * else. Every other ability is returned as it was (same object).
 */
const withOwnRansomOnly = (ability, card) => {
  const effects = ability?.effects;
  if (!Array.isArray(effects) || !effects.some(e => e.kind === 'sacrificeUnlessPay' && !ransomNamesSource(e.nameRef, card))) return ability;
  return { ...ability, confidence: 'unparsed',
    effects: effects.map(e => (e.kind === 'sacrificeUnlessPay' && !ransomNamesSource(e.nameRef, card)) ? { kind: 'unparsed', raw: e.raw } : e) };
};

/**
 * Deck D — the MASS-damage noun phrase the `massDamage` template reads:
 * "each nonlegendary creature" (Piru, the Volatile's death trigger), "each
 * other creature", "each creature you control", and the bare "each creature"
 * it always read. The vocabulary is deliberately small: the head noun is
 * `creature`, the only adjectives are `non-<word>` EXCLUSIONS read against
 * the type line (nonlegendary, non-Dragon, nonartifact, nontoken), the only
 * tails are the controller scopes, and "other" excludes the source. A colour
 * negation reads the card's colours, not its type line, so it refuses; so
 * does every other qualifier — a sweep that hits the wrong set is worse than
 * one the enactor reads. ("without flying" and "and each planeswalker" are
 * the template's own riders, outside this phrase.)
 * Returns `{ excludeSelf, exclusions, scope }` or null.
 */
const COLOUR_WORDS = new Set(['white', 'blue', 'black', 'red', 'green', 'colorless', 'colourless', 'multicolored', 'monocolored']);
// Counter sweeps use a closed conjunction of card and creature types. A known
// sweep over an empty board resolves normally; an unknown qualifier refuses.
// EDHREC cluster 138 — and the other seats' permanents: "each creature you
// don't control" (Toxrill), "each creature your opponents control" (Archfiend
// of Ifnir), every other live seat's field.
const counterSweepOf = target => {
  const m=String(target||'').trim().replace(/\.$/,'').replace(/[‘’]/g,"'").match(/^each (other )?(.+?)( that entered this turn)?( you control| you don't control| your opponents control)?$/i);
  if(!m)return null;
  const cardTypes=['permanent','artifact','creature','enchantment','planeswalker','land','battle'];
  const color=m[2].match(/^(white|blue|black|red|green) (.+)$/i),phrase=color?color[2]:m[2];
  const words=phrase.toLowerCase().split(/\s+/).map(w=>cardTypes.includes(w.replace(/s$/,''))?w.replace(/s$/,''):w);
  if(!words.length||words.some(w=>!cardTypes.includes(w)&&!CREATURE_TYPES.some(t=>t.toLowerCase()===w)))return null;
  const others=/don't|opponents/i.test(m[4]||'');
  return {words,own:!!m[4]&&!others,...(others?{others:true}:{}),excludeSelf:!!m[1],enteredThisTurn:!!m[3],color:color?.[1].toLowerCase()};
};
export const massDamageFilterOf = (phrase) => {
  const m = String(phrase || '').trim().match(/^each\s+(other\s+)?((?:non-?[a-z]+\s+)*)creatures?(\s+you control|\s+you don'?t control|\s+your opponents control)?$/i);
  if (!m) return null;
  const exclusions = [];
  for (const adj of m[2].trim().split(/\s+/).filter(Boolean)) {
    const word = adj.replace(/^non-?/i, '').toLowerCase();
    if (!word || COLOUR_WORDS.has(word)) return null;
    exclusions.push(word);
  }
  const tail = (m[3] || '').trim().toLowerCase();
  const scope = !tail ? 'all' : /^you control$/.test(tail) ? 'own' : 'opponents';
  return { excludeSelf: !!m[1], exclusions, scope };
};

/** Is this battlefield permanent inside a mass-damage filter, read with the board's statics? */
export const massDamageMatches = (filter, card, statics) => {
  const typeLine = effectiveTypeLine(card, statics).toLowerCase();
  if (!/\bcreature\b/.test(typeLine)) return false;
  for (const word of filter.exclusions) {
    if (word === 'legendary') { if (/\blegendary\b/.test(typeLine)) return false; continue; }
    if (word === 'token') { if (card.isToken) return false; continue; }
    if (['artifact', 'enchantment', 'land', 'planeswalker', 'creature', 'battle'].includes(word)) {
      if (new RegExp(`\\b${word}\\b`).test(typeLine)) return false;
      continue;
    }
    if (creatureTypeNames(card, statics).some(t => t.toLowerCase() === word)) return false;
  }
  return true;
};

/** Does this ability deal mass damage? A triggered one uses the stack, where a response can still save a creature. */
export const massDamageEffect = (ability) =>
  (ability?.effects || []).some(e => e.kind === 'massDamage');

/**
 * 0.7.19 — Myr Battlesphere's attack shape: exactly [tapXOfYours (amount X),
 * ifYouDo] where the payoff raw is the printed "+X/+0 … deals X damage to the
 * player or planeswalker it's attacking" pump-and-burn. The pump half is
 * swallowed into the damage atom's raw by the template (verified on the real
 * oracle text), so the shape authenticates against the RAW and the serving
 * rung supplies pumpPer/damagePer = 1 itself. Anything else — a different
 * payoff, an extra atom — is null and the enactor keeps the card.
 */
export const soleTapXPump = (ability) => {
  if (ability?.kind !== 'triggered') return null;
  const effects = ability?.effects || [];
  if (effects.length !== 2) return null;
  const [tap, gate] = effects;
  if (tap.kind !== 'tapXOfYours' || String(tap.amount).toUpperCase() !== 'X') return null;
  if (gate.kind !== 'ifYouDo') return null;
  if (!/gets \+x\/\+0 until end of turn and deals x damage to the player or planeswalker (?:it's|it is) attacking/i
    .test(String(gate.raw || ''))) return null;
  if (!tap.filter) return null;
  return { filter: tap.filter, pumpPer: 1, damagePer: 1 };
};

/**
 * 0.7.3 S7 — the may-gate shape: "you may <effect>" with NO payment attached,
 * the payGate's free sibling. The parser has tagged these atoms `optional`
 * since 0.3.3 U4 and no emitter ever read the flag, so every may that
 * compiled took itself — 22 abilities measured across corpus+presets, two of
 * them rules violations nobody could refuse (Frilled Mystic auto-countered,
 * including its controller's own wanted spell; Vrondiss auto-damaged its own
 * creature on every roll).
 *
 * The shape: every atom deliverable (the payGate predicate, which also
 * excludes every rung-served decision family via RUNG_ONLY — so the 19
 * already-served optionals, gyExileGate through the search family, are never
 * double-asked), no targeted optional (those are the E7 rung's Esc-decline
 * seam), and the optional atoms forming a contiguous TAIL so a mandatory
 * atom never resolves after the ask. Anything else stays on the enactor,
 * which can read a may.
 */
export const soleMayGateShape = (ability) => {
  const effects = ability?.effects || [];
  const firstOpt = effects.findIndex(e => e.optional);
  if (firstOpt === -1) return null;
  // A SELF-reference is not a target: Forgotten Ancient's counter atom
  // carries target "this creature", which toMutations resolves through
  // sourceCard with no session. The parser strips the word "target" from the
  // filter but keeps it in `raw`, so the RAW is what discriminates — only an
  // atom whose printed clause actually says TARGET belongs to the E7 rung's
  // Esc-decline seam.
  const reallyTargets = (e) =>
    !!(TARGETING_KINDS[e.kind] && e.target && /\btarget\b/i.test(String(e.raw || '')));
  // 0.7.7 O3 — a picker kind is deliverable HERE and only here, and only in
  // the optional tail: `pre` goes through toMutations, which has no picker to
  // open. One picker per prompt, so a tail carrying two of them stays on the
  // enactor rather than silently serving the first.
  const servedByPicker = (e, i) => i >= firstOpt && MAY_GATE_PICKER_KINDS.includes(e.kind);
  const undeliverable = (e, i) => ['unparsed', 'payGate', 'ifYouDo', 'chooseOne', 'search', 'reorderTop', 'putLandFromHand', 'drawAndRepeat'].includes(e.kind) ||
    (RUNG_ONLY_EFFECT_KINDS.includes(e.kind) && !servedByPicker(e, i)) ||
    reallyTargets(e);
  if (effects.some(undeliverable)) return null;
  if (effects.slice(firstOpt).some(e => !e.optional)) return null;
  if (effects.filter((e, i) => servedByPicker(e, i)).length > 1) return null;
  return { pre: effects.slice(0, firstOpt), may: effects.slice(firstOpt) };
};

/**
 * 0.6.0 E8b — the keep-N-sacrifice-the-rest shape (Archfiend of Depravity),
 * as the ability's ONLY effect. The audience is the step player.
 */
// EDHREC cluster 136 — an edict, then a transform of the source (Kefka,
// Court Mage's "{8}: Each opponent sacrifices a permanent of their choice.
// Transform Kefka."): the edict walks as it always does, and the transform
// rides the walk as `after`, applied once the walk settles (CR 608.2c).
export const keepSacrificeRiderShape = (ability) => {
  if (!['activated', 'loyalty'].includes(ability?.kind)) return null;
  const effects = ability.effects || [];
  if (effects.length < 2 || effects[0].kind !== 'keepSacrifice') return null;
  const after = effects.slice(1);
  if (!after.every(e => e.kind === 'transformSelf' && !e.optional && !e.untap)) return null;
  if (!/^each (?:opponent|player)\b/i.test(String(effects[0].raw || '').trim())) return null;
  return { edict: effects[0], after };
};
// The only mutation an edict's `after` may carry: a transform of the source
// as announced. A save or a resumed walk cannot smuggle anything else in.
export const isTransformRider = m => m?.type === 'TRANSFORM' && typeof m.cardId === 'string' &&
  (m.enteredAt === null || Number.isFinite(m.enteredAt)) && Number.isInteger(m.count) && m.count >= 0 &&
  Object.keys(m).every(k => ['type', 'cardId', 'enteredAt', 'count'].includes(k));

export const soleKeepSacrifice = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 1 || effects[0].kind !== 'keepSacrifice') return null;
  return effects[0];
};

/**
 * 0.6.7 M2 — what a keep-sacrifice choice may pick from.
 *
 * THE shared answer, because this question is asked in four places: the rung
 * that decides whether anything happens, the AI's policy pick, the modal's
 * candidate list, and the completion handler that works out what was left
 * behind. Three of those hardcoded `creature`, which was right while Archfiend
 * was the only card with the shape and silently wrong the moment Earth-Cult
 * Elemental's "permanent" arrived. A pool computed four ways is four chances to
 * disagree about what the player was even choosing from.
 */
export const sacrificePool = (cards, filter = 'creature', { nontoken = false, staticsMap = null } = {}) => {
  // EDHREC cluster 130 — "a creature token of their choice" (Sheoldred's Edict).
  const tokenOnly = / token$/.test(String(filter)), types = String(filter).replace(/ token$/, '');
  return (cards || []).filter(c => !c.phasedOut && !cantBeSacrificed(c) &&
    // EDHREC — "a nontoken creature of their choice" (Accursed Marauder).
    !(nontoken && c.isToken) && !(tokenOnly && !c.isToken) &&
    // EDHREC cluster 123 — "a creature or planeswalker" (Vraska's Fall).
    (types === 'permanent' || types.split(' or ').some(f => effectiveTypeLine(c,staticsMap).toLowerCase().includes(f))));
};

/**
 * How many of the pool actually go, for either printing of the shape.
 * `keep` counts what stays (Archfiend), `sacrifice` counts what goes.
 */
export const sacrificeCountFor = (shape, poolSize) => {
  if (!shape) return 0;
  if (Number.isFinite(shape.sacrifice)) return Math.min(shape.sacrifice, poolSize);
  return Math.max(0, poolSize - (shape.keep ?? 0));
};

/**
 * 0.6.0 E8c — Oildeep Gearhulk's peek-and-pick shape: look at target
 * player's hand / may choose a card from it / if you do, that player
 * discards that card (then draws). Exactly these three atoms, in order.
 * The decision is the CONTROLLER's; only the hand-pick rung may serve it.
 */
export const soleHandPeekPick = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 3) return null;
  const [look, pick, gate] = effects;
  if (look.kind !== 'lookTargetHand' || pick.kind !== 'pickFromHand') return null;
  if (gate.kind !== 'ifYouDo') return null;
  const then = gate.then || [];
  if (then.length !== 1 || then[0].kind !== 'discardChosen') return null;
  return { draw: then[0].draw || 0 };
};

/**
 * 0.6.0 E8c — Chaos Defiler's choose-and-destroy shape: choose a permanent
 * per opponent, destroy at random among the chosen — which in heads-up is
 * the chosen one. The CONTROLLER decides; only the pick rung may serve it.
 */
export const soleChooseDestroy = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 2) return null;
  if (effects[0].kind !== 'choosePerOpponent' || effects[1].kind !== 'destroyChosenRandom') return null;
  return { filter: effects[0].filter };
};

/**
 * 0.6.0 E8c — Demonic Junker's per-player destroy shape: up to one target
 * creature per player, with the own-casualty counter rider. The CONTROLLER
 * targets both sides; only the pick rung may serve it.
 */
export const soleDestroyPerPlayer = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 2) return null;
  if (effects[0].kind !== 'destroyPerPlayer' || effects[1].kind !== 'ownCasualtyCounters') return null;
  return { counters: effects[1].amount || 0 };
};

/**
 * 0.6.0 E11a — Kroxa and Kunoros' reflexive graveyard gate: may exile N
 * cards from your graveyard / When you do, reanimate a target creature
 * from it. The CONTROLLER pays and picks; only the graveyard-gate rung
 * may serve it.
 */
export const soleGraveyardReturn = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 1) return null;
  if (effects[0].kind === 'graveyardReturn') return { ...effects[0], destination: 'battlefield' };
  if (effects[0].kind === 'gyToTop') return { ...effects[0], maxManaValue: null, destination: 'library' };
  return null;
};

export const soleGraveyardGate = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 2) return null;
  const [gate, then] = effects;
  if (gate.kind !== 'gyExileGate' || then.kind !== 'whenYouDo') return null;
  const inner = then.then || [];
  if (inner.length !== 1 || inner[0].kind !== 'reanimate') return null;
  return { exileCount: gate.count || 1, filter: inner[0].filter || 'creature' };
};

/**
 * 0.6.0 E11a — Academy Ruins' shape: an ability whose sole effect puts a
 * target card from your graveyard on top of your library.
 */
export const soleGyToTop = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 1 || effects[0].kind !== 'gyToTop') return null;
  return { filter: effects[0].filter || 'card' };
};

/**
 * 0.6.0 E12a — the impulse-exile shape: exile the top X of a target
 * opponent's library, then MAY cast the cheap ones for free from exile
 * (Villainous Wealth). Both halves are one action to the rung: the exile
 * stamps a cast PERMISSION on each card, and the permission is what the
 * cast pipeline later honours.
 */
export const soleImpulseExile = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 2) return null;
  if (effects[1].kind !== 'castExiledFreeX') return null;
  // WHERE X comes from is the whole difference between the two members:
  // the spell's own X (Villainous Wealth) or the combat damage just dealt
  // (Kotis), which lives on the trigger's payload.
  const xFrom = effects[0].kind === 'exileTopTargetX' ? 'spellX'
    : effects[0].kind === 'exileTopDamageX' ? 'damage'
      : null;
  if (!xFrom) return null;
  return { xFrom, free: true };
};

/**
 * 0.6.2 G3 — a die roll and its outcome table.
 *
 * The rows print as their own lines ("1—9 | Exile the top card of your
 * library.") and therefore compile as their own abilities, which is why this
 * is assembled at the CARD level rather than inside one clause: the roll and
 * its consequences are separate abilities that only mean anything together.
 *
 * Returns { sides, count, ability, rows: [{ min, max, effects, text }] } for
 * the ability that rolls, or null. A table with a gap or an unreadable row is
 * refused WHOLE — a d20 that silently does nothing on a 12 is worse than one
 * the engine admits it cannot run.
 */
const ROW_RE = /^(\d+)(?:\s*[—–-]\s*(\d+))?\s*\|\s*(.+)$/;

export const diceTable = (card) => {
  const abilities = compileAbilities(card);
  const rollIndex = abilities.findIndex(a =>
    (a.effects || []).some(e => e.kind === 'rollDice'));
  if (rollIndex === -1) return null;
  const roll = (abilities[rollIndex].effects || []).find(e => e.kind === 'rollDice');

  const rows = [];
  for (let i = rollIndex + 1; i < abilities.length; i++) {
    const m = String(abilities[i].raw || '').match(ROW_RE);
    if (!m) break;                       // the table ends at the first non-row
    const effects = parseEffectAtoms(m[3]);
    // 0.7.3 S4 — a row that IS the G1 self-impulse shape is servable after
    // all: the dice rung hands it to selfImpulseMutation exactly as the G1
    // trigger rung does for the identical sentence pair, so the row is
    // TAGGED here and read there — never resolved as plain mutations. An X
    // impulse stays refused: a dice row has no X to read. This is what turns
    // Chaos Channeler's three tiers into one/two/three ghost cards in hand.
    const impulse = soleSelfImpulse({ effects });
    if (impulse && !impulse.fromX && impulse.amount !== null) {
      rows.push({
        min: parseInt(m[1], 10),
        max: m[2] ? parseInt(m[2], 10) : parseInt(m[1], 10),
        effects,
        text: m[3],
        selfImpulse: impulse
      });
      continue;
    }
    // Earth-Cult Elemental: collect each player's choice before sacrificing
    // the chosen permanents together. The dice resolver owns this decision.
    const sacrifice = soleKeepSacrifice({ effects });
    if (sacrifice) {
      rows.push({ min: Number(m[1]), max: Number(m[2] || m[1]), effects,
        text: m[3], keepSacrifice: sacrifice });
      continue;
    }
    if (effects.some(e => e.kind === 'unparsed')) return null;   // refuse whole
    // 0.6.7 M2b — and refuse a row carrying a RUNG-ONLY shape, which is a
    // different failure from being unreadable and a worse one.
    //
    // Rows resolve as plain mutations. A rung-only atom emits nothing inline by
    // design — that is what makes it rung-only — so such a row would parse
    // perfectly, emit an empty list, and the card would roll its die and do
    // NOTHING while reporting executable. 0.6.2 G3 pinned Earth-Cult Elemental
    // as refused with exactly this reasoning in its comment, and that test is
    // what caught it when M2 taught the parser its sacrifice rows: the parse
    // succeeded and the guard below did not yet exist.
    //
    // Checked against the shared list rather than by naming kinds here, so a
    // future rung cannot quietly become servable in a dice row it was never
    // written for.
    if (effects.some(e => RUNG_ONLY_EFFECT_KINDS.includes(e.kind))) return null;
    rows.push({
      min: parseInt(m[1], 10),
      max: m[2] ? parseInt(m[2], 10) : parseInt(m[1], 10),
      effects,
      text: m[3]
    });
  }
  if (rows.length === 0) return null;

  // Every face has to land somewhere. A d20 whose rows cover 1-19 would do
  // nothing at all on a 20 and report success doing it.
  const covered = new Set();
  rows.forEach(r => { for (let n = r.min; n <= r.max; n++) covered.add(n); });
  for (let face = 1; face <= roll.sides; face++) if (!covered.has(face)) return null;

  return { sides: roll.sides, count: roll.count, ability: abilities[rollIndex], rows };
};

/** The row a result lands in, or null when the table does not cover it. */
export const diceRowFor = (table, result) =>
  (table?.rows || []).find(r => result >= r.min && result <= r.max) || null;

/**
 * 0.7.19 — the INLINE dice shape: "Roll a dN." followed by consequence
 * sentences in the SAME ability, rather than by numbered table rows.
 *
 * Sits BESIDE diceTable, never in front of it: the resolution rung asks for a
 * table first and only consults this when there is none, so Component Pouch,
 * Chaos Channeler, Earth-Cult Elemental and Danse Macabre take exactly the path
 * they took at 0.7.18.
 *
 * Whole-or-nothing, for the same reason the table is: the recognised consumer
 * chains below are the only ones the rung can build mutations for, and a roll
 * followed by a sentence nobody can read is a die thrown for no reason. One
 * extra atom, one unreadable atom, a second roll — any of them is null, and
 * null means the card stays honestly on the enactor.
 *
 * Returns { sides, consumers } or null.
 */
const INLINE_DICE_CHAINS = [
  ['resultTokens'],
  ['resultDoubleSubjectCounters'],
  ['resultAnimateSelf'],
  ['resultTuckTarget'],
  ['resultRevealHunt', 'huntedToBattlefieldRestBottom'],
  ['resultDamageEnchanted'],
  ['resultDamageEnchanted', 'curseHopRandom']
];

export const soleInlineDiceShape = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length < 2) return null;
  const roll = effects[0];
  // One die only, and it must be the FIRST sentence: a consumer that reads
  // "the result" before the roll has happened is a sentence this rung would
  // have to reorder, and reordering a card's own text is inventing one.
  if (roll.kind !== 'rollDice' || roll.count !== 1) return null;
  const rest = effects.slice(1);
  const kinds = rest.map(e => e.kind);
  if(rest.some(e=>e.kind==='resultTokens'&&e.fromResult!=='rolled'))return null;
  const matched = INLINE_DICE_CHAINS.some(chain =>
    chain.length === kinds.length && chain.every((k, i) => k === kinds[i]));
  if (!matched) return null;
  return { sides: roll.sides, consumers: rest };
};

/**
 * 0.7.19 — "Roll two dN and choose one result", then two consequences: one
 * sized by the CHOSEN result and one by the OTHER (Reckless Endeavor, Wild
 * Endeavor).
 *
 * Exactly one 'chosen' consumer and exactly one 'other' consumer, in either
 * printed order, and nothing else. Two 'other's would leave the chosen result
 * unread, which is a choice that changes nothing — the shape of a modal whose
 * answer is ignored, and worse than refusing.
 */
const ROLL_TWO_CONSUMERS = ['resultDamageEachCreature', 'resultTokens', 'resultBasicLands'];

export const soleRollTwoChoose = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 3) return null;
  const [roll, ...rest] = effects;
  if (roll.kind !== 'rollTwoChoose') return null;
  if (!rest.every(e => ROLL_TWO_CONSUMERS.includes(e.kind))) return null;
  const chosenEffect = rest.find(e => e.fromResult === 'chosen') || null;
  const otherEffect = rest.find(e => e.fromResult === 'other') || null;
  if (!chosenEffect || !otherEffect) return null;
  return { sides: roll.sides, chosenEffect, otherEffect, order: rest };
};

/**
 * 0.6.2 G2 — look at the top N, take at most one, bottom the rest.
 *
 * One answer for the resolution rung, `decisionServedTrigger` and
 * coverage-report. An X count (Belisarius Cawl's "look at the top X cards",
 * where X is the number of creatures tapped to pay the cost) is refused: the
 * cost payment knows X and this rung does not, and G1 already paid for
 * learning that a silent 0 reads as executable.
 */
// "Whenever this creature or another Elemental you control enters": the
// creature type, as the catalog spells it, or null.
// EDHREC cluster 145 — the card's own name too ("Whenever Pantlaza or
// another Dinosaur you control enters").
const entrySelfOrTypeOf = (trigger, card = null) => {
  const m = String(trigger || '').match(/^whenever (.+?) or another ([\w'-]+) you control enters$/i);
  if (!m || !(/^this creature$/i.test(m[1]) || (card && namesCard(m[1], card)))) return null;
  return CREATURE_TYPES.find(type => type.toLowerCase() === m[2].toLowerCase()) || null;
};
export const soleLookPick = (ability) => {
  const effects = ability?.effects || [];
  // EDHREC cluster 134 — the trio is folded into a `libraryDig` now; its one-
  // slot, bottom-in-a-random-order form reads back as the same object, so the
  // look-pick rungs and their human picker keep serving it.
  if (effects.length === 1 && effects[0].kind === 'libraryDig') {
    const dig = effects[0], slot = dig.slots?.[0];
    if (dig.slots.length !== 1 || dig.until || dig.reveal === 'all' || slot.max !== 1 || ![0, 1].includes(slot.min) ||
      !['hand', 'battlefield'].includes(slot.to) || slot.ifPreviousNone || slot.entryCounters || slot.chosenType ||
      slot.mvMax !== undefined || dig.rest.to !== 'bottom' || dig.rest.order !== 'random' || dig.rest.nonMatchingTo) return null;
    const pick = { filter: slot.filter, to: slot.to, tapped: Boolean(slot.tapped), optional: slot.min === 0 };
    if (dig.amount === 'X') return dig.xFrom?.kind === 'costPaid.tapped' &&
      (ability?.costs || []).some(c => c.kind === 'tapOther' && c.amount === 'X') ? { amountFromCost: 'tappedCount', ...pick } : null;
    return Number.isInteger(dig.amount) && dig.amount > 0 ? { amount: dig.amount, ...pick } : null;
  }
  if (effects.length !== 3) return null;
  if (effects[0].kind !== 'lookTopN') return null;
  if (effects[1].kind !== 'takeLooked') return null;
  if (effects[2].kind !== 'bottomRest') return null;
  const amount = effects[0].amount;
  // 0.7.19 — the SECOND member: an amount of 'X' whose X is the number of
  // permanents the COST tapped (Belisarius Cawl's "Tap X untapped creatures
  // you control: Look at the top X cards"). Only an ability whose cost list
  // records a tapOther-'X' atom carries a number anyone can read back, so
  // anything else with an 'X' amount still refuses. Per the E12b rule a
  // multi-member shape is NARROWED at every consumer: the trigger rung and
  // decisionServedTrigger take only the finite `amount` member, the new
  // activated rung and decisionServedActivated take only `amountFromCost`.
  if (amount === 'X') {
    const fromTap = (ability?.costs || []).some(c => c.kind === 'tapOther' && c.amount === 'X');
    if (!fromTap) return null;
    return {
      amountFromCost: 'tappedCount',
      filter: effects[1].filter,
      to: effects[1].to,
      tapped: Boolean(effects[1].tapped),
      optional: Boolean(effects[1].optional)
    };
  }
  if (typeof amount !== 'number' || amount <= 0) return null;
  return {
    amount,
    filter: effects[1].filter,
    to: effects[1].to,
    tapped: Boolean(effects[1].tapped),
    optional: Boolean(effects[1].optional),
    // 0.7.7 W5 — present ONLY for hideaway, so every existing consumer and
    // the shape tests that pin this object with toEqual see it unchanged.
    // The exiled card is tagged with its source so the payoff ("you may play
    // the exiled card") finds exactly the one this permanent hid.
    ...(effects[1].hideaway ? { hideaway: true } : {})
  };
};

/**
 * 0.6.2 G1 — the self-impulse shape: exile the top N of your own library,
 * then play them until a window closes. Prosper's Mystic Arcanum, Light Up
 * the Stage, Ignite the Future.
 *
 * One answer, consulted by the resolution rung, the spell escape,
 * `decisionServedTrigger` and coverage-report — the E12b review's lesson was
 * that a shape read in four places by four different truthiness checks drifts,
 * and the report is one of the four.
 */
export const soleExileTop = ability => {
  const e=ability?.effects?.length===1?ability.effects[0]:null;
  return e?.kind==='exileTopSelf'&&!e.optional&&Number.isInteger(e.amount)&&e.amount>=0?e:null;
};

export const soleSelfImpulse = (ability) => {
  let effects = ability?.effects || [];
  const shuffleFirst=effects[0]?.kind==='shuffle';
  // Only the activated resolver owns this sequence today.
  if(shuffleFirst){if(ability.kind!=='activated')return null;effects=effects.slice(1);}
  // 0.7.19 — an optional THIRD atom, and exactly one kind of it: Ignite the
  // Future's "if this spell was cast from a graveyard, you may play cards this
  // way without paying their mana costs". Anything else in the third slot is a
  // clause nobody serves and refuses the whole shape, as before.
  if (effects.length === 3) {
    if (effects[2].kind !== 'windowFreeIfGraveyard') return null;
  } else if (effects.length !== 2) return null;
  if (effects[0].kind !== 'exileTopSelf') return null;
  if (effects[1].kind !== 'playExiledWindow') return null;
  // `toCount` returns the STRING 'X' for an X count, and Commune with Lava
  // ("exile the top X cards of your library") is in a shipped deck. Coercing
  // that to a number yields NaN, which slices ZERO cards — the card would
  // have reported executable and done nothing, which is the over-claim this
  // project has been burned by six times. X is its own member of the shape,
  // and only a rung that HAS an X may serve it.
  const raw = effects[0].amount ?? 1;
  const fromX = raw === 'X';
  // 0.7.19 — the same argument one step further: Dream Pillager's count is the
  // combat damage just dealt, a number that exists ONLY on a trigger payload.
  // Its own member, so only a rung holding that payload may serve it.
  const fromDamage = raw === 'damage';
  const amount = (fromX || fromDamage) ? null : Math.max(0, parseInt(raw, 10) || 0);
  return {
    amount,
    fromX,
    duration: effects[1].duration === 'endOfNextTurn' ? 'endOfNextTurn' : 'endOfTurn',
    verb: effects[1].verb === 'play' ? 'play' : 'cast',
    free: Boolean(effects[1].free),
    // 0.7.19 — both new members are present ONLY when true, the `hideaway`
    // precedent on `soleLookPick` above: a dozen G1 tests pin this object with
    // toEqual, and an always-present false would break every one of them while
    // saying nothing. Every consumer narrows on the member it serves.
    ...(fromDamage ? { fromDamage: true } : {}),
    ...(shuffleFirst ? { shuffleFirst: true } : {}),
    ...(effects.length === 3 ? { freeIfGraveyard: true } : {})
  };
};

/**
 * 0.7.19 — Apex of Power's CARD shape: the self-impulse, then a rider that adds
 * ten mana of one colour if the spell was cast from hand.
 *
 * Card-level rather than ability-level because the two clauses are two
 * sentences and therefore two abilities, and neither is worth anything without
 * the other: the mana alone is a ritual the card does not print, and the
 * impulse alone silently eats the half of the card that pays for what it exiles.
 *
 * One answer for the `compiledSpellEffects` escape, the spell rung and
 * coverage-report, per the standing rule for multi-consumer shapes.
 */
export const soleApexShape = (abilities) => {
  if (!Array.isArray(abilities) || abilities.length !== 2) return null;
  const impulse = soleSelfImpulse(abilities[0]);
  // Narrowed to the FIXED-count member: this rung reads no spell X and no
  // damage payload, so either of those would exile a number nobody measured.
  if (!impulse || impulse.fromX !== false || impulse.fromDamage) return null;
  const rider = abilities[1]?.effects || [];
  if (rider.length !== 1 || rider[0].kind !== 'handCastMana') return null;
  const mana = Math.max(0, parseInt(rider[0].amount, 10) || 0);
  if (mana === 0) return null;
  return { impulse, mana };
};

/**
 * 0.7.19 — Theater of Horrors: a fixed-count self-exile carrying the standing
 * permission `compileAbilities` welded onto it. The qualifiers are CARRIED, not
 * evaluated — `castableFromExile` decides them live, at every read, because
 * "an opponent lost life this turn" is true at different moments than it is
 * when the trigger resolves.
 */
export const soleLinkedImpulse = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 2) return null;
  if (effects[0].kind !== 'exileTopSelf') return null;
  if (effects[1].kind !== 'linkedExilePermission') return null;
  const raw = effects[0].amount ?? 1;
  if (raw === 'X' || raw === 'damage') return null;
  return {
    amount: Math.max(0, parseInt(raw, 10) || 0),
    requiresOpponentLostLife: effects[1].requiresOpponentLostLife !== false,
    duringControllersTurn: effects[1].duringControllersTurn !== false,
    includeLands: effects[1].includeLands !== false
  };
};

/**
 * 0.7.19 — Etali, Primal Storm: ONE atom, because the exile and the free cast
 * are one grant. Both libraries lose their top card and the controller may cast
 * either without paying.
 */
export const soleEachImpulse = (ability) => {
  const effects = ability?.effects || [];
  // Conqueror's two sentences are indivisible: the scan has no independent
  // emitter, and the permission applies only to this resolution's cards.
  if (effects.length === 2 && effects[0].kind === 'exileEachUntilNonland' &&
      !effects[0].optional && effects[1].kind === 'castEachExiledNonlandFree') {
    return { untilNonland: true };
  }
  if (effects.length !== 1 || effects[0].kind !== 'impulseEachFree') return null;
  return { amount: Math.max(1, parseInt(effects[0].amount, 10) || 1) };
};

// Dead Man's Chest reads the departed host's power and owner. The whole
// permission belongs to the same trigger; neither sentence can run alone.
export const soleHostDeathImpulse = ability => {
  const effects = ability?.effects || [];
  if (ability?.kind !== 'triggered' || !/^when(?:ever)? enchanted creature dies$/i.test(ability.trigger || '') ||
      effects.length !== 2 || effects[0].kind !== 'exileTopSubjectPower' || effects[0].optional ||
      effects[1].kind !== 'castExiledUnboundedAnyType') return null;
  return { free: false, includeLands: false, anyColor: true, anyType: true };
};

export const handResolutionCastShape = abilities => {
  const effects = (abilities || []).flatMap(a => a.effects || []);
  const last = effects.at(-1);
  if (last?.kind !== 'castFromHandFree' || effects.slice(0, -1).some(e => e.kind !== 'draw')) return null;
  return { maxManaValue: last.maxManaValue, pre: effects.slice(0, -1) };
};

export const soleCreatureTypePump = abilities => {
  const effects = (abilities || []).flatMap(a => a.effects || []);
  return effects.length === 1 && effects[0].kind === 'chooseTypePump' ? effects[0] : null;
};

/** EDHREC — the sole cast-time creature-type choice ahead of a mass effect (see chooseTypeEffect). */
export const soleChooseTypeEffect = abilities => {
  const effects = (abilities || []).flatMap(a => a.effects || []);
  return effects.length === 1 && effects[0].kind === 'chooseTypeEffect' ? effects[0] : null;
};

/** EDHREC — the sole "gains protection from the color of your choice" grant (Mother of Runes' tap, Sejiri Shelter). */
export const soleChosenColorProtection = abilities => {
  const effects = (abilities || []).flatMap(a => a.effects || []);
  return effects.length === 1 && effects[0].kind === 'chosenColorProtection' ? effects[0] : null;
};

/** EDHREC — the sole hand renewal on a SPELL (Wheel of Fortune), served by the same rung the trigger form uses. */
export const soleHandRenewal = abilities => {
  const effects = (abilities || []).flatMap(a => a.effects || []);
  return effects.length === 1 && effects[0].kind === 'handRenewal' ? effects[0] : null;
};

export const soleKindredSummons = abilities => {
  const effects = (abilities || []).flatMap(a => a.effects || []);
  return effects.length === 1 && effects[0].kind === 'kindredSummons' ? effects[0] : null;
};

export const soleOpponentNonlandCast = abilities => {
  const effects = (abilities || []).flatMap(a => a.effects || []);
  return effects.length === 1 && effects[0].kind === 'opponentNonlandFreeCast' ? effects[0] : null;
};

export const soleSacrificeGain = abilities => {
  const effects = (abilities || []).flatMap(a => a.effects || []);
  return effects.length === 1 && effects[0].kind === 'sacrificeGainToughness' ? effects[0] : null;
};

/**
 * 0.7.19 — Brainstealer Dragon: exile the opponents' top card, play it for as
 * long as it stays exiled, optionally paying with any colour.
 *
 * The rider is OPTIONAL and its absence is meaningful, so it is read as a
 * member rather than demanded: a printing without it grants the same permission
 * at full colour requirements.
 */
export const soleOpponentImpulse = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length < 2 || effects.length > 3) return null;
  if (effects[0].kind !== 'exileTopOpponents') return null;
  if (effects[1].kind !== 'playExiledUnbounded') return null;
  if (effects.length === 3 && effects[2].kind !== 'anyColorRider') return null;
  return {
    amount: Math.max(1, parseInt(effects[0].amount, 10) || 1),
    anyColor: effects.length === 3
  };
};

/**
 * 0.7.19 — Fiend of the Shadows: the damaged player exiles a card from their
 * hand, and the controller may play it for as long as it remains exiled.
 *
 * NOT free: "you may play that card" grants permission and waives nothing —
 * the same distinction 0.7.19 had to add to the AI's cast path for the
 * `playExiledWindow` shapes, where the missing `.free` check was letting the AI
 * cast for nothing what the player was charged for in full.
 */
export const soleThief = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 2) return null;
  if (effects[0].kind !== 'exileHandOfDamaged') return null;
  if (effects[1].kind !== 'playExiledUnbounded') return null;
  return { includeLands: true };
};

/**
 * 0.7.19 — Gonti, Lord of Luxury: the G2 look-pick aimed at an OPPONENT's
 * library, with the exiled pick carrying a cast permission.
 *
 * A separate shape from `soleLookPick` rather than a fourth member on it. That
 * shape is pinned by toEqual in three suites and read by two rungs; this one
 * looks at a different library, bottoms to a different library and stamps a
 * permission, which is three differences, not one flag.
 */
export const soleOpponentLookSteal = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 4) return null;
  if (effects[0].kind !== 'lookTopN' || effects[0].whose !== 'opponent') return null;
  if (effects[1].kind !== 'takeLooked' || effects[1].to !== 'exile') return null;
  if (effects[2].kind !== 'bottomRest' || effects[2].whose !== 'opponent') return null;
  if (effects[3].kind !== 'grantExiledCast') return null;
  const amount = Math.max(0, parseInt(effects[0].amount, 10) || 0);
  if (amount === 0) return null;
  return {
    amount,
    filter: effects[1].filter,
    free: effects[3].free === true,
    anyColor: effects[3].anyColor === true,
    anyType: effects[3].anyType === true
  };
};

/**
 * 0.7.19 — Chaos Wand: dig an opponent's library down to the first instant or
 * sorcery, cast it free, bottom what the dig turned up.
 *
 * All three atoms or nothing. The dig is the cost, the cast is the payoff and
 * the bottoming is what stops the dug cards sitting in exile forever; any two
 * of them without the third is a different card.
 */
export const soleChaosDig = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 3) return null;
  if (effects[0].kind !== 'digToInstantSorcery') return null;
  if (effects[1].kind !== 'castDugFree') return null;
  if (effects[2].kind !== 'bottomUncastDug') return null;
  return { free: true };
};

/**
 * 0.7.19 — Captain N'ghathrod's end step: take an artifact or creature card
 * that hit an opponent's graveyard FROM THEIR LIBRARY this turn.
 *
 * The printed type list is carried rather than re-derived at the rung: reading
 * a restriction in two places is how it gets dropped in one of them.
 */
export const soleStealMilled = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 2) return null;
  if (effects[0].kind !== 'stealMilled') return null;
  if (effects[1].kind !== 'putChosenUnderYourControl') return null;
  const filter = effects[0].filter;
  if (!Array.isArray(filter) || filter.length === 0) return null;
  return { filter };
};

/**
 * 0.6.0 E11b — Scrap Trawler's shape: a trigger whose sole effect returns
 * a lesser-mana-value card from the graveyard to hand, compared against
 * the trigger's SUBJECT (the artifact that just hit the graveyard).
 */
export const soleGyToHandLesser = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 1 || effects[0].kind !== 'gyToHandLesser') return null;
  return { filter: effects[0].filter || 'card' };
};

/**
 * 0.6.0 E11a — the ACTIVATED-ability twin of decisionServedTrigger: one
 * shared answer for the engine's rung and the coverage report, so the two
 * cannot drift. True when an activated ability's effect is fully served
 * by a decision rung despite emitting no inline mutations.
 */
/**
 * 0.7.21 ZJ — an activated ability that is exactly "choose target <type> card
 * in your graveyard" + "you may cast/play that card this turn" (Emry, Lurker
 * of the Loch). One answer for the rung, decisionServedActivated and the
 * coverage report.
 */
export const soleGraveyardCastWindow = (ability) => {
  // EDHREC cluster 109 — a rung that re-parses the printed text sees the
  // "Activate only as a sorcery" atom beside the two; it is not an effect.
  const effects = (ability?.effects || []).filter(e => e.kind !== 'activationTiming');
  if (effects.length !== 2) return null;
  const [pick, window] = effects;
  if (pick.kind !== 'chooseGraveyardCard' || window.kind !== 'playExiledWindow') return null;
  if (window.duration !== 'endOfTurn' || window.free) return null;
  // EDHREC cluster 109 — Conduit of Worlds' two riders ride the shape.
  return { filterTypes: pick.filterTypes, verb: window.verb,
    ...(window.onlyIfNoSpellsCastThisTurn ? { onlyIfNoSpellsCastThisTurn: true } : {}),
    ...(window.lockCastsAfter ? { lockCastsAfter: true } : {}) };
};

/**
 * EDHREC cluster 109 — Agadeem's Awakening's graveyard X session: the
 * spell's sole effect returns any number of target creature cards with
 * distinct mana values X or less from the caster's graveyard. The cast flow
 * collects the targets once X is paid (engine/graveyardVariable.js), the
 * rung returns those still in the graveyard.
 */
export const graveyardVariableSpec = (card) => {
  if (!/\b(?:instant|sorcery)\b/i.test(card?.typeLine || '')) return null;
  const spells = compiledSpellEffects(card);
  if (spells.length !== 1) return null;
  const effects = spells[0].effects || [];
  if (effects.length !== 1 || effects[0].kind !== 'graveyardVariableReturn') return null;
  return { zone: 'graveyard', ownSideOnly: true, types: effects[0].types, mvMax: 'X', distinctManaValues: !!effects[0].distinctManaValues,
    destination: 'battlefield', hint: `${effects[0].types.join(' or ')} cards with different mana values X or less in your graveyard` };
};

/**
 * 0.8.4 S16 — Shifting Woodland's shape: an activated ability whose sole
 * effect makes the source a copy of a permanent card in its controller's
 * graveyard. One answer for the resolution rung, decisionServedActivated and
 * the coverage report.
 */
export const soleBecomeCopyFromGraveyard = (ability) => {
  if (ability?.kind !== 'activated') return null;
  const effects = ability?.effects || [];
  if (effects.length !== 1 || effects[0].kind !== 'becomeCopyFromGraveyard') return null;
  return { filter: effects[0].filter || 'permanent', untilEndOfTurn: !!effects[0].untilEndOfTurn, keepOwnAbility: !!effects[0].keepOwnAbility };
};

/**
 * 0.8.4 S16 — is this activated ability's {X} BOUND to its target's mana
 * value ("… target nontoken artifact you control with mana value X", The
 * Mycosynth Gardens)? CR 601.2b puts X before targets, but the only X the
 * printed sentence allows is the chosen target's mana value, so the
 * activation flows on both sides choose the target FIRST and charge X from
 * it (Tabletop's beginAbilityActivation, aiExecutor). One answer, both sides.
 */
export const xBoundToTargetMv = (ability) =>
  ability?.kind === 'activated' &&
  (manaCostOf(ability)?.x || 0) > 0 &&
  (ability.effects || []).some(e => e.kind === 'becomeCopyOfTarget' && e.xBinding === 'targetMv');

/** EDHREC cluster 127 — the activated void-counter play (Dauthi Voidwalker), or null. */
export const soleVoidPlay = (ability) => ability?.kind === 'activated' && (ability.effects || []).length === 1 &&
  ability.effects[0].kind === 'voidPlay' ? ability.effects[0] : null;

export const decisionServedActivated = (ability) => {
  // EDHREC cluster 136 — Kefka's edict, then its transform.
  if (keepSacrificeRiderShape(ability)) return true;
  if(counterMovementShape(ability))return true;
  if(soleVoidPlay(ability))return true;
  // EDHREC cluster 108 — The Earth Crystal's distribution: the announced
  // targets decide the split; the rung places the counters.
  if (ability?.kind === 'activated' && distributeCountersShape(ability)) return true;
  if (['activated','loyalty'].includes(ability?.kind) && targetedCopyShape(ability)) return true;
  if(['activated','loyalty'].includes(ability?.kind)&&librarySelectionShape(ability))return true;
  // EDHREC cluster 134 — Wrenn and Realmbreaker's −2 (the mill-pick rung serves loyalty items).
  if(['activated','loyalty'].includes(ability?.kind)&&millSelectionShape(ability))return true;
  if(commanderHandShape(ability))return true;
  if(['activated','loyalty'].includes(ability?.kind)&&Number.isFinite(soleLookPick(ability)?.amount))return true;
  if(drawAfterShape(ability))return true;
  if(isUnearthAbility(ability))return true;
  if(graveyardTokenCopyShape(ability))return true;
  // EDHREC — the activated fight (Brash Taunter): engine/fight.js deals both
  // creatures' damage at once from the announced target; nothing emits inline.
  if (soleFight(ability)) return true;
  // EDHREC cluster 125 — the two-target fight or bite ability (Domri's −2, Ulvenwald Tracker).
  if (soleFightPumpAbility(ability)) return true;
  // EDHREC — Isochron Scepter's copy window (engine/imprintHand.js).
  if (soleImprintCopyCast(ability)) return true;
  // EDHREC — Sensei's Divining Top's "{1}: Look at the top three cards of your
  // library, then put them back in any order": the reorder rung now takes an
  // ACTIVATED ability on the same terms as Ponder. Taught here in the same
  // commit as the rung.
  if (ability?.kind === 'activated' && soleReorderSpec([ability])) return true;
  // EDHREC — Mother of Runes' tap: the colour is the rung's question.
  if (ability?.kind === 'activated' && soleChosenColorProtection([ability])) return true;
  // Deck D — Tomb Fortress: mill four, then choose a creature card to return.
  if (['activated', 'loyalty'].includes(ability?.kind) && soleMillThenPick(ability)) return true;
  // EDHREC — the edict as a loyalty ability (Liliana, Dreadhorde General's −4).
  if (['activated', 'loyalty'].includes(ability?.kind) && soleKeepSacrifice(ability)) return true;
  if(['activated','loyalty'].includes(ability?.kind)&&graveyardTargetSpec(ability)?.graveyardIdentity)return true;
  // EDHREC cluster 59 — the hand-to-battlefield put (Sneak Attack, Elvish
  // Piper): the put rung asks or answers which card.
  if (['activated', 'loyalty'].includes(ability?.kind) && (solePutFromHandShape(ability) || handPutWalkShape(ability))) return true;
  // EDHREC cluster 150 — the activated put-land (Horizon of Progress, PuPu UFO).
  if (['activated', 'loyalty'].includes(ability?.kind) && solePutLandShape(ability)) return true;
  // EDHREC cluster 151 — Oriq Loremage's search and rider (engine/splitSearch.js).
  if (['activated', 'loyalty'].includes(ability?.kind) && soleSplitSearch(ability)) return true;
  // EDHREC cluster 60 — the typed graveyard exile with its riders (Deathrite
  // Shaman, Scavenging Ooze): the graveyard-exile rung exiles the announced
  // target and settles the riders, the colour included.
  if (['activated', 'loyalty'].includes(ability?.kind) && graveyardExileRiderShape(ability)) return true;
  if(targetRedirectionShape(ability))return true;
  if(['activated','loyalty'].includes(ability?.kind)&&ability.effects?.length===1&&ability.effects[0].kind==='opponentSequence')return true;
  if(['activated','loyalty'].includes(ability?.kind)&&ability.effects?.length===1&&['rummageUpTo','sacrificeReanimate','artifactReturnEmblem'].includes(ability.effects[0].kind))return true;
  if(['activated','loyalty'].includes(ability?.kind)&&anthemEmblemShape(ability))return true;
  // EDHREC cluster 145 (review) — an activated discover (Quintorius Kand's
  // −3, Buried Treasure): the discover rung takes ability items too.
  if (['activated', 'loyalty'].includes(ability?.kind) && soleDiscover(ability)) return true;
  // EDHREC cluster 147 — an activated punisher (Tergrid's Lantern).
  if (['activated', 'loyalty'].includes(ability?.kind) && punisherShape(ability)) return true;
  if (ability?.kind !== 'activated') return false;
  if (ability.effects?.length===1 && ['playerSequence','revealEntrySelfDamage','damagedPlayerWipe'].includes(ability.effects[0].kind)) return true;
  if (soleRollTokensPass(ability)) return true;
  if (playerMillTargetSpec(ability)) return true;
  if (graveyardTargetSpec(ability) || ability.effects?.[0]?.kind==='castLinkedExile') return true;
  if (soleExileTop(ability) || soleSelfImpulse(ability)?.fromX === false) return true;
  if (soleGyToTop(ability)) return true;
  // 0.8.4 S16 — Shifting Woodland's graveyard copy, served by the
  // resolution rung's pick. Taught here in the same commit as the rung.
  if (soleBecomeCopyFromGraveyard(ability)) return true;
  // 0.7.21 ZJ — Emry's graveyard cast window, served by the activated rung.
  if (soleGraveyardCastWindow(ability)) return true;
  // Cost-sized activated look-picks read the recorded tapped permanents.
  if (soleLookPick(ability)?.amountFromCost === 'tappedCount') return true;
  // 0.7.19 — Chaos Wand's dig. The rung walks the opponent's library, stamps
  // the hit and bottoms the rest; nothing is emitted inline. Taught here in the
  // same commit as that rung, per the standing rule.
  if (soleChaosDig(ability)) return true;
  // 0.7.19 — the INLINE dice shapes (Ebony Fly's may-animate, Underdark Rift's
  // tuck, Bag of Tricks' hunt). The rung rolls, logs the number and builds the
  // mutations itself; nothing is emitted inline, which is exactly the state
  // this shared answer exists to record. Taught in the same commit as the rung.
  if (soleInlineDiceShape(ability)) return true;
  // 0.6.4 J3 — Shivan Hellkite's `{1}{R}: deals 1 damage to any target`. The
  // resolution rung asks the player (or answers for the AI) and emits nothing
  // inline, which is exactly the shape this answer exists to record.
  //
  // Taught here in the SAME commit as the rung, because this project has been
  // bitten by the alternative often enough to have written the rule down: a
  // rung that resolves by asking the UI measures as zero movement until the
  // report learns about it, and then the milestone looks like it did nothing.
  return !!soleAnyTargetDamage(ability);
};

/**
 * 0.7.15 ZJ — can a PRE-ATOM be delivered alongside a decision atom?
 *
 * One answer, read by both `soleVillainous` and `solePunisher`. It lived
 * inline in the first of those and the second had no copy at all, which is why
 * `solePunisher` demanded EXACTLY two effects and refused Palantír of Orthanc
 * — a card whose readable counter and scry sit in front of the same shape.
 * Two answers here would drift the way freshOnEntry and cleanBattlefield did.
 */
const undeliverablePreAtom = (e) => [
  'unparsed', 'payGate', 'ifYouDo', 'ifTheyDont', 'chooseOne', 'search',
  'reorderTop', 'putLandFromHand', 'drawAndRepeat'
].includes(e.kind) ||
  RUNG_ONLY_EFFECT_KINDS.includes(e.kind) ||
  // 0.7.15 ZJ — THE WORD, not the presence of the field. `e.target` holds the
  // subject PHRASE, and a SELF-REFERENCE fills it too ("Palantír of Orthanc",
  // "this creature"), which a decision rung can deliver perfectly well — the
  // emitters resolve it to the source themselves. This is verbatim the rule
  // the counter emitter states in its own comment, and reading the field as a
  // flag here refused Palantír's readable influence counter and scry, and with
  // them the whole card. A phrase that says "target" still needs a chosen
  // target no rung can ask for, and still refuses.
  !!(TARGETING_KINDS[e.kind] && /\btarget\b/i.test(e.target || ''));

/**
 * 0.6.0 E10a — the villainous-choice shape: readable pre-atoms (Dr.
 * Eggman's draw), then ONE villainousChoice as the LAST effect. The
 * FACING opponent decides; only the villainous rung may serve it.
 */
export const soleVillainous = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length === 0) return null;
  const last = effects[effects.length - 1];
  if (last.kind !== 'villainousChoice') return null;
  const pre = effects.slice(0, -1);
  if (pre.some(undeliverablePreAtom)) return null;
  return {
    pre, optA: last.optA, optB: last.optB, rawA: last.rawA, rawB: last.rawB,
    // 0.7.12 Z5 — carried through so the rung can check it against the live
    // tracker; the shape helper stays pure and reads no state.
    ...(last.lostLifeAtLeast != null ? { lostLifeAtLeast: last.lostLifeAtLeast } : {})
  };
};

/**
 * 0.6.0 E9b — Coiling Oracle's trio: reveal top / land → battlefield /
 * otherwise → hand, in the printed order. Deterministic once revealed, so
 * toMutations emits ONE REVEAL_TOP_ROUTE for the whole ability — inline,
 * no rung. A PARTIAL trio refuses whole everywhere.
 */
export const revealRouteShape = (effects) => {
  const e = effects || [];
  if (e.length !== 3) return null;
  if (e[0].kind !== 'revealTop' || e[1].kind !== 'routeLandBattlefield' || e[2].kind !== 'routeOtherHand') return null;
  // An OPTIONAL reveal ("you may reveal …") is a decision this emitter
  // would wrongly auto-take — not the trio; refused (→ unparsed upstream).
  if (e.some(a => a.optional)) return null;
  return { match: 'land', matchTo: 'battlefield', otherTo: 'hand' };
};

/**
 * 0.6.0 E9a — the put-land-from-hand shape: readable pre-atoms (Growth
 * Spiral's draw), then ONE putLandFromHand as the LAST effect. WHICH land
 * is the decision only the put-land rung may serve; compiledSpellEffects
 * lets a sole-shape spell through for that rung the way it does pay-gates.
 */
export const solePutLandShape = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length === 0) return null;
  const last = effects[effects.length - 1];
  if (last.kind !== 'putLandFromHand') return null;
  const pre = effects.slice(0, -1);
  const undeliverable = (e) => [
    'unparsed', 'payGate', 'ifYouDo', 'ifTheyDont', 'chooseOne', 'search',
    'reorderTop', 'putLandFromHand', 'drawAndRepeat'
  ].includes(e.kind) ||
    RUNG_ONLY_EFFECT_KINDS.includes(e.kind) ||
    needsSequencedTargets(e) ||
    // E9a review — a TARGETED pre-atom would resolve with targetId null
    // and silently ignore the player's chosen target. No corpus card
    // pairs one with a put-land today; refuse whole if one ever does.
    !!(TARGETING_KINDS[e.kind] && e.target);
  if (pre.some(undeliverable)) return null;
  return { pre, tapped: !!last.tapped, optional: !!last.optional };
};

/**
 * 0.6.0 E9a — Cultivator Colossus' repeating opener: may put a land from
 * hand (tapped) / if you do, draw a card and repeat. The rung owns the
 * loop; "repeat this process" is not a separate effect.
 */
export const soleLandRepeat = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 2) return null;
  const [put, gate] = effects;
  if (put.kind !== 'putLandFromHand' || gate.kind !== 'ifYouDo') return null;
  const then = gate.then || [];
  if (then.length !== 1 || then[0].kind !== 'drawAndRepeat') return null;
  return { tapped: !!put.tapped, draw: 1 };
};

/**
 * 0.6.0 E8c-3 — Burning-Rune Demon's split-search shape: may search for
 * exactly two differently named cards / if you do, reveal them / an
 * opponent chooses one / chosen to hand, other to graveyard, shuffle.
 * Two deciders: the CONTROLLER searches, the OPPONENT splits.
 */
export const soleSearchSplit = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 4) return null;
  const [search, gate, chooses, split] = effects;
  if (search.kind !== 'searchTwoSplit' || gate.kind !== 'ifYouDo') return null;
  const then = gate.then || [];
  if (then.length !== 1 || then[0].kind !== 'revealChosen') return null;
  if (chooses.kind !== 'opponentChoosesOne' || split.kind !== 'splitChosenHandGrave') return null;
  return { notNamed: search.notNamed, optional: !!search.optional };
};

/**
 * 0.6.0 E8c — Combustible Gearhulk's punisher shape: target opponent may
 * have you draw N; if they don't, mill M and deal the milled total mana
 * value to that player. The decision is the TARGET OPPONENT's; only the
 * punisher rung may serve it.
 */
export const solePunisher = (ability) => {
  const effects = ability?.effects || [];
  // 0.7.15 ZJ — readable PRE-ATOMS, the treatment soleVillainous has had since
  // 0.6.0 E10a and this never got. Palantír of Orthanc puts an influence
  // counter on itself and scries 2 BEFORE the same punisher pair, so `!== 2`
  // refused the whole card and it fell to the enactor — which has no verb for
  // handing a non-card-pick decision to a human, so the model took the
  // player's choice for them.
  if (effects.length < 2) return null;
  const [drawAtom, gate] = effects.slice(-2);
  if (drawAtom.kind !== 'punisherDraw' || gate.kind !== 'ifTheyDont') return null;
  const then = gate.then || [];
  if (then.length !== 1 || then[0].kind !== 'millSetDamage') return null;
  const pre = effects.slice(0, -2);
  if (pre.some(undeliverablePreAtom)) return null;
  return {
    pre, draw: drawAtom.draw, mill: then[0].mill,
    // Null for Gearhulk, whose mill is printed. When set, the rung counts the
    // named counter on the SOURCE after the pre-atoms have landed.
    millFromCounters: then[0].millFromCounters || null
  };
};

/**
 * 0.6.0 E8/E7b — is this triggered ability fully served by one of the
 * DECISION rungs (pay-gate, keep-sacrifice, any-target damage, player
 * target)? One answer for the engine's refusal guard and the coverage
 * report both, so the two can never drift.
 */
/**
 * 0.6.4 J3 — a compiled ability that is NOTHING BUT flat damage to "any target".
 *
 * SOLE atom, deliberately. Alibou is "deals X damage to any target AND you scry
 * X" and must refuse whole rather than silently drop the scry — 0.6.0 E1's
 * swallowed-remainder rule, which this project has now been bitten by often
 * enough to make it the default answer.
 *
 * A non-finite amount also refuses. Scourge of Valkas ("X, where X is the number
 * of Dragons you control") and Bosh ("equal to the sacrificed artifact's mana
 * value") parse an amount this rung cannot compute, and 0.6.2 already learned
 * that emitting NaN produces a mutation the applier's own guard swallows — an
 * ability that reports success and does nothing. Refusing drops them to the
 * enactor, which is honest. Recorded as follow-up J3b.
 */
/**
 * 0.7.19 — Alibou's shape: ONE atom, damage to any target AND a scry, both
 * sized by the same counted X. Sole on purpose (the swallowed-remainder rule);
 * the resolution rung appends the scry to every damage option so the two
 * halves cannot come apart. One answer for the rung, decisionServedTrigger and
 * coverage-report.
 */
export const soleDamageScryX = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 1) return null;
  if (effects[0].kind !== 'damageScryX') return null;
  if (!effects[0].xCount) return null;
  return { xCount: effects[0].xCount };
};

/**
 * 0.7.20 ZG — a SPELL that is nothing but "target player draws N cards and
 * loses N life" (Sign in Blood). The trigger rung has served this shape since
 * 0.6.0 E7b (Bloodgift Demon); the spell escape and the spell-side rung in
 * resolution.js read this one answer, and so does coverage-report.
 */
export const soleTargetPlayerDrawLose = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 1 || effects[0].kind !== 'targetPlayerDrawLose') return null;
  return effects[0];
};
/**
 * EDHREC cluster 149 — the draw and the loss for ONE player: printed numbers
 * (Sign in Blood) or halves of that player's library and life, rounded as
 * printed (Peer into the Abyss), read before anything is drawn.
 */
export const drawLoseAmountsFor = (state, atom, side) => {
  const half = n => (atom?.round === 'up' ? Math.ceil(n / 2) : Math.floor(n / 2));
  const library = (state?.[zoneKey(asSeat(side, 'ai'), 'Library')] || []).length;
  const life = Math.max(0, Number(state?.[zoneKey(asSeat(side, 'ai'), 'Life')]) || 0);
  return { draw: atom?.draw === 'halfLibrary' ? half(library) : atom?.draw,
    lose: atom?.lose === 'halfLife' ? half(life) : atom?.lose };
};

export const soleAnyTargetDamage = (ability) => {
  const effects = ability?.effects || [];
  // EDHREC — Orcish Bowmasters: the damage, THEN amass. The trailing amass
  // rides every option the rung offers (it is not a decision), so the shape
  // still has one question — where the damage goes.
  const riders = effects.slice(1);
  if (effects.length < 1 || riders.some(e => e.kind !== 'amass')) return null;
  const atom = effects[0];
  if (atom.kind !== 'damage') return null;
  if (!/^any target$/i.test(String(atom.target || '').trim())) return null;
  const withRiders = (shape) => riders.length ? { ...shape, riders } : shape;
  const amount = Number(atom.amount);
  if (Number.isFinite(amount) && amount > 0) return withRiders({ amount });
  // 0.6.4 J3b — an X the closed count vocabulary CAN evaluate is served too;
  // the rung computes it from the board at resolution.
  if (atom.xCount) return withRiders({ xCount: atom.xCount });
  // …and an amount carried forward from the COST (Bosh). The rung reads it off
  // the stack item and refuses if the payment did not record one, so this
  // never becomes a number nobody measured.
  if (atom.amountFromCost) return withRiders({ fromCost: atom.amountFromCost });
  // EDHREC cluster 141 — the firing event's number (Wrathful Red Dragon),
  // with the type the target may not be and the subject dealing it.
  if (atom.amount === 'thatMuch') return withRiders({ eventAmount: true,
    ...(atom.excludeType ? { excludeType: atom.excludeType } : {}), ...(atom.sourceIsSubject ? { sourceIsSubject: true } : {}) });
  return null;
};

/**
 * EDHREC — the fight family (engine/fight.js serves all three; coverage-report
 * asks these same answers):
 *   soleFight            an activated/loyalty ability whose ONE effect is
 *                        "fights another target creature" (Brash Taunter);
 *   fightSpellShape      a spell whose ONE effect is the pump-then-fight
 *                        (Bridgeworks Battle) or the bare fight (Prey Upon);
 *   targetPowerSweepShape a spell whose ONE effect is "target creature you
 *                        control deals damage equal to its power to each other
 *                        creature and each opponent" (Chandra's Ignition).
 * sequencedSpellTargetSpecs is the fight spell's two cast-time specs, in
 * printed order, the second `min: 0` when it says "up to one" — the spell-side
 * twin of sequencedTargetSpecs (Oko's −5), read by the cast flows, the
 * validators and the rung alike.
 */
export const soleFight = (ability) =>
  // EDHREC cluster 125 — a trigger too ("When Kogla enters, it fights up to one target creature you don't control").
  ['activated', 'loyalty', 'triggered'].includes(ability?.kind) && ability.effects?.length === 1 && ability.effects[0].kind === 'fight'
    ? ability.effects[0] : null;
/** EDHREC cluster 125 — an activated or loyalty ability whose one effect is the two-target fight or bite (Domri, Anarch of Bolas's −2; Ulvenwald Tracker). */
export const soleFightPumpAbility = (ability) =>
  ['activated', 'loyalty'].includes(ability?.kind) && ability.effects?.length === 1 && ability.effects[0].kind === 'fightPump'
    ? ability.effects[0] : null;
export const fightSpellShape = (abilities) =>
  abilities?.length === 1 && abilities[0].kind === 'spell' && abilities[0].effects?.length === 1 &&
  abilities[0].effects[0].kind === 'fightPump' ? abilities[0].effects[0] : null;
/** EDHREC cluster 125 — Ezuri's Predation's tokens that fight the opponents' creatures, one each. */
export const predationShape = (abilities) =>
  abilities?.length === 1 && abilities[0].kind === 'spell' && abilities[0].effects?.length === 1 &&
  abilities[0].effects[0].kind === 'tokensFightOpponents' ? abilities[0].effects[0] : null;
export const targetPowerSweepShape = (abilities) =>
  abilities?.length === 1 && abilities[0].kind === 'spell' && abilities[0].effects?.length === 1 &&
  abilities[0].effects[0].kind === 'targetPowerSweep' ? abilities[0].effects[0] : null;
export const sequencedSpellTargetSpecs = (card) => {
  const shape = fightSpellShape(compiledSpellEffects(card));
  if (!shape) return null;
  return shape.targets.map((target, i) => ({ ...specFor({ target }), label: target,
    ...(i > 0 && shape.secondOptional ? { min: 0 } : {}) }));
};

/**
 * EDHREC — imprint from hand (engine/imprintHand.js): the entry trigger whose
 * ONE effect is the optional hand exile (Chrome Mox, Isochron Scepter), and
 * the activated ability whose ONE effect copies the imprinted card and offers
 * the copy for free (Isochron Scepter). coverage-report asks both.
 */
export const soleImprintFromHand = (ability) =>
  ability?.kind === 'triggered' && ability.effects?.length === 1 && ability.effects[0].kind === 'imprintFromHand'
    ? ability.effects[0] : null;
export const soleImprintCopyCast = (ability) =>
  ['activated', 'loyalty'].includes(ability?.kind) && ability.effects?.length === 1 && ability.effects[0].kind === 'imprintCopyCast'
    ? ability.effects[0] : null;

/**
 * EDHREC — the reanimation Auras (engine/reanimationAura.js): the entry
 * trigger whose ONE effect returns the enchanted graveyard card (Animate
 * Dead) and the leave trigger whose ONE effect sacrifices the creature
 * (Animate Dead, Necromancy). coverage-report asks both.
 */
export const soleGraveyardAuraReturn = (ability) =>
  ability?.kind === 'triggered' && ability.effects?.length === 1 && ability.effects[0].kind === 'graveyardAuraReturn'
    ? ability.effects[0] : null;
export const soleSacrificeAttachedCreature = (ability) =>
  ability?.kind === 'triggered' && ability.effects?.length === 1 && ability.effects[0].kind === 'sacrificeAttachedCreature'
    ? ability.effects[0] : null;

/**
 * 0.8.4 S16 — an ability whose ONE effect copies a spell on the stack, in
 * either form: the targeted "copy target instant or sorcery spell" (Dualcaster
 * Mage's trigger, Twincast, Narset's Reversal) or the subject "copy that
 * spell" (Reflections of Littjara). The copy rung in resolution.js reads this
 * shape; `soleCopyThatSpell` narrows it to the subject form, which is the
 * member no emitter can serve from its text alone (the spell to copy is a
 * fact about the cast event), so it is the one decisionServedTrigger claims.
 */
export const soleCopySpell = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 1 || effects[0].kind !== 'copySpell') return null;
  return effects[0];
};
export const soleCopyThatSpell = (ability) => {
  const atom = soleCopySpell(ability);
  return atom && !atom.target && atom.subject ? atom : null;
};

export const optionalLootShape = ability => {
  const effects = ability?.effects || [];
  const [draw, gate] = effects;
  // EDHREC — "you may draw two cards. If you do, discard a card." (Mask of
  // Memory) is the same shape with a larger draw; the rung reads `draw`.
  if (effects.length !== 2 || draw.kind !== 'draw' || !draw.optional || !(Number.isInteger(draw.amount) && draw.amount >= 1) ||
      gate.kind !== 'ifYouDo' || gate.then?.length !== 1 || gate.then[0].kind !== 'discard' || gate.then[0].amount !== 1) return null;
  return { audience:'own', draw:draw.amount, loot:true };
};

/** EDHREC — the connive trigger (Ledger Shredder), served by engine/connive.js. */
export const soleConnive = ability => ability?.kind === 'triggered' && ability.effects?.length === 1 && ability.effects[0].kind === 'connive'
  ? ability.effects[0] : null;

export const soleRollTokensPass = ability => ability?.effects?.length===1 && ability.effects[0].kind==='rollTokensPass' ? ability.effects[0] : null;

export const stackedEffectRequired = ability => !!counterStorageShape(ability) || !!millSelectionShape(ability) || !!targetedCopyShape(ability) || !!soleDamagedPlayerImpulse(ability) || !!solePutFromHandShape(ability) || !!handPutWalkShape(ability) || !!drawThenPutOneShape(ability) || !!graveyardExileRiderShape(ability) || !!soleImprintFromHand(ability) || !!soleGraveyardAuraReturn(ability) || !!soleSacrificeAttachedCreature(ability) || !!librarySelectionShape(ability) || ability?.kind==='triggered'&&/\bcast.*of the chosen type\b/i.test(ability.trigger||'')&&ability.effects?.length===1&&ability.effects[0].kind==='draw' || !!randomDiscardShape(ability) || ability?.effects?.some(e=>['scry','surveil','grantSelfActivated','transformSelf','exileReturnSelf','landThresholdTokenCopy','sacrificeSelf','attackRequirement','ringTempts'].includes(e.kind)) || !!landReturnShape(ability) || !!departureReturnShape(ability) || ability?.effects?.some(e=>e.kind==='tokenCopyOfHost'&&e.nonLegendary) || ability?.effects?.some(e=>e.kind==='sacrificeUnlessPermanent') || !!graveyardArrivalEffect(ability) || !!entryAttachmentShape(ability) || !!triggeredLibraryOrder(ability) || !!goadTargetSpec(ability) || !!powerTriggerShape(ability) || ability?.effects?.some(e=>e.kind==='doubleCreatureStats') || !!counterChoiceShape(ability) || (ability?.interveningIf?.kind==='boardTrigger'&&!ability.effects?.some(e=>e.kind==='unparsed')) || !!soleDiscover(ability) || !!ability?.nthResolution?.length || ability?.nthOrdinal != null || !!punisherShape(ability) ||
  !!ability?.conditionBranches?.length || typeof ability?.conditionHolds === 'boolean' || !!counterGrowthAbility(ability) || ability?.effects?.some(e=>['damageTokens','investigateDamage','doubleCounters','adapt'].includes(e.kind)) || !!ability?.sharedExileTop || !!soleHostDeathImpulse(ability) ||
  // EDHREC — Boromir's counter resolves from the stack, above the spell it
  // points at; connive is a discard decision the connive rung asks.
  ability?.interveningIf?.kind === 'noManaSpent' || !!soleConnive(ability) ||
  // EDHREC — any-target damage with amass riders (Orcish Bowmasters): the
  // riders alone would apply inline and skip the damage question; the rung
  // asks it and takes the riders along.
  !!soleAnyTargetDamage(ability)?.riders?.length || ability?.keyword==='exploit' || (/^whenever equipped creature dies$/i.test(ability?.trigger||'') && ability.effects?.length===1 && ability.effects[0].kind==='draw') || ability?.effects?.some(e=>e.kind==='token'&&e.attacking) || ability?.optionalOtherCounter || ability?.chosenPlayerCast || ability?.effects?.some(e=>e.kind==='linkedExilePump'||e.xFrom?.kind==='entryX') || ability?.interveningIf?.kind==='creatureDiedThisTurn' || ability?.effects?.some(e=>['lookChooseGraveyard','drainEqualLifeLost'].includes(e.kind)) || ability?.imprintCharacteristics || ability?.effects?.length===1 && ability.effects[0].kind==='linkedControlLock' || ability?.effects?.length===1 && ability.effects[0].kind==='targetPlayerTokens' || ability?.interveningIf?.kind === 'boardCondition' || !!optionalLootShape(ability) || ability?.announcedModes || ability?.artifactCreatureEntry || ability?.attackOrOpponentSpellTargeted || ability?.exertGate ||
  (/^whenever one or more creatures you control deal combat damage to a player$/i.test(ability?.trigger || '') &&
    ability?.effects?.length === 1 && ability.effects[0].kind === 'draw') || (ability?.effects?.length === 1 &&
  (['opponentSequence','dividedDamage','dividedCounters','exileGraveyardCopySelf','destroySameName','gainDamagedPlayerArtifacts','destroyOrExileType','fixedTargets', 'lookTopChosenCreature', 'massGrant', 'massPump', 'revealSharedCreatureType', 'damageUnlessSacrifice', 'purification', 'revealUntilLandToGraveyard', 'handRenewal', 'attackersMana', 'tokenGroup', 'subjectControllerLifeLoss', 'returnAuraAfterHostDies', 'subjectOwnerManaLoss', 'otherAttackersLifeLoss', 'drawPerSmallerOpponent'].includes(ability.effects[0].kind) ||
    (ability.effects[0].kind === 'mana' && (!!ability.effects[0].counterType || ability.effects[0].retainThroughTurn)) ||
    (ability.effects[0].kind === 'counter' && ability.effects[0].counterType === 'charge') ||
    (ability.effects[0].kind === 'tokenCopyOfHost' && !!ability.effects[0].exceptPT))) ||
  // Deck D — the upkeep ransom is a decision the rung owns, and mass damage
  // (Piru's death trigger) is a triggered ability like any other: it uses
  // the stack, where a response can save a creature, rather than landing
  // inline at the moment of death.
  !!soleSacrificeUnlessPay(ability) || massDamageEffect(ability) ||
  // Deck D — the mandatory mill-then-choose lands its mill and then asks.
  !!soleMillThenPick(ability) ||
  // EDHREC — an event-sized life change ("that much") resolves at the rung
  // with the event's payload in hand; inline it would have nothing to read.
  // EDHREC cluster 141 — only when every sentence reads: an unparsed sibling
  // resolved here would do nothing where the enactor could do all of it.
  (!!ability?.effects?.some(e => e.kind === 'life' && e.amount === 'thatMuch') && !ability.effects.some(e => e.kind === 'unparsed')) ||
  // EDHREC cluster 141 — and event-sized damage, counters and tokens on an
  // event that carries a number: an inline combat-damage trigger (Balefire
  // Dragon) would land inside the damage step; on the stack it reads the
  // payload it carries.
  (eventSized(ability) && !ability.effects.some(e => e.kind === 'unparsed') &&
    !!ability.effects?.some(e => (e.kind === 'damage' && e.amount === 'thatMuch') || e.xFrom?.kind === 'eventAmount')) ||
  // EDHREC cluster 63 — mentor aims at an attacking creature with lesser
  // power: a target the announcement chooses, never the source itself.
  !!ability?.mentor ||
  // EDHREC cluster 134 — a library dig is a choice made on the stack; only
  // with nothing unread beside it (the whole ability then resolves there), and
  // on a trigger only with an X some payment does not have to supply.
  (!!ability?.effects?.some(e => e.kind === 'libraryDig') && !ability.effects.some(e => e.kind === 'unparsed' ||
    (e.kind === 'libraryDig' && ability.kind === 'triggered' && /^(?:costX|activationX|spellX|costPaid\.)/.test(e.xFrom?.kind || ''))));

/**
 * EDHREC cluster 58 — Ragavan: "Whenever ~ deals combat damage to a player,
 * [create a Treasure token and] exile the top card of that player's library.
 * Until end of turn, you may cast that card." Token riders first, then the
 * damaged player's top card with a cast window. Rung-only: the rung reads the
 * damaged player off the trigger payload, which no inline emitter can see.
 */
export const soleDamagedPlayerImpulse = (ability) => {
  if (ability?.kind !== 'triggered' || !/deals combat damage to a player\b/i.test(ability.trigger || '')) return null;
  const effects = ability.effects || [];
  const at = effects.findIndex(e => e.kind === 'exileTopThatPlayer');
  if (at < 0 || effects.length !== at + 2 || effects[at + 1].kind !== 'playExiledWindow') return null;
  const tokens = effects.slice(0, at);
  if (tokens.some(e => e.kind !== 'token')) return null;
  const window = effects[at + 1];
  return { tokens, amount: effects[at].amount || 1, verb: window.verb || 'cast', duration: window.duration || 'endOfTurn', free: !!window.free };
};

export const decisionServedTrigger = (ability) => {
  // EDHREC cluster 141 — "that much" of an event that carries no number
  // (Ingenious Artillerist) is served by no rung, whatever its shape.
  if (eventSizedWithoutEvent(ability)) return false;
  // EDHREC cluster 145 — discover: the discover rung (engine/discover.js).
  if (ability?.kind === 'triggered' && soleDiscover(ability)) return true;
  // EDHREC cluster 147 — the punisher walk (engine/punisher.js).
  if (ability?.kind === 'triggered' && punisherShape(ability)) return true;
  // EDHREC cluster 144 — an intervening "if" makes the trigger use the stack
  // (stackedEffectRequired), which serves the check, not an effect nobody
  // reads (Ocelot Pride's city's blessing, Witch of the Moors, Alesha).
  if (ability?.interveningIf?.kind === 'boardTrigger' && (ability.effects || []).some(e => e.kind === 'unparsed')) return false;
  if(counterStorageShape(ability))return true;
  // EDHREC cluster 140 — the sacrifice gate: the rung asks or picks, then the effect reads the record.
  if (ability?.kind === 'triggered' && ability.effects?.length === 1 && ability.effects[0].kind === 'sacrificeGate' &&
    toMutations({ effects: ability.effects[0].then }, { controller: 'player', costPaid: { sacrificed: [{ power: 2, toughness: 2, manaValue: 2, cmc: 2, legendary: false }] } }).length > 0) return true;
  // EDHREC cluster 125 — the fight trigger (Kogla, Apex Altisaur): engine/fight.js.
  if (ability?.kind === 'triggered' && soleFight(ability)) return true;
  // EDHREC cluster 110 — Forgotten Ancient's counter division: the announcement collects targets and shares, the rung moves them.
  if (ability?.kind === 'triggered' && ability.effects?.length === 1 && ability.effects[0].kind === 'dividedCounters') return true;
  if(ability?.kind==='triggered'&&millSelectionShape(ability))return true;
  if(ability?.keyword==='echo'&&ability.effects?.length===1&&ability.effects[0].kind==='echoPayment')return true;
  if(ability?.keyword==='cumulativeUpkeep'&&ability.effects?.length===1&&ability.effects[0].kind==='cumulativeUpkeep')return true;
  if(departureReturnShape(ability))return true;
  // EDHREC cluster 58 — the damaged-player impulse (Ragavan).
  if (soleDamagedPlayerImpulse(ability)) return true;
  // EDHREC clusters 59/60 — the triggered forms of the put and the typed
  // graveyard exile resolve at the same rungs as the activated ones.
  if (ability?.kind === 'triggered' && (solePutFromHandShape(ability) || handPutWalkShape(ability) || graveyardExileRiderShape(ability))) return true;
  // EDHREC cluster 119 — the draw-then-put (Anticausal Vestige's leave trigger).
  if (ability?.kind === 'triggered' && drawThenPutOneShape(ability)) return true;
  if(ability?.effects?.length===1&&['attackAlonePump','meleePump'].includes(ability.effects[0].kind))return true;
  if(selfTapDamage(ability)||selfManaTapToken(ability))return true;
  if(ability?.sacrificeReturn)return true;
  if(annihilatorCount(ability)!==null)return true;
  if(revealedHandShape(ability))return true;
  if(ability?.kind==='triggered'&&graveyardTargetSpec(ability)?.graveyardIdentity)return true;
  if(ability?.frenzy)return true;
  if(ability?.sharedExileTop||ability?.sharedExilePlay)return true;
  if(ability?.graveyardPile)return true;
  if(ability?.firstDrawReveal)return true;
  if(ability?.suspendGraveyard)return true;
  if(ability?.graveyardCollector)return true;
  if(ability?.sacrificeArchive||ability?.effects?.length===1&&ability.effects[0].kind==='rollArchiveReturn')return true;
  if (borrowedArtifactSpec(ability)) return true;
  if(ability?.kind==='triggered'&&ability.effects?.length===1&&ability.effects[0].kind==='opposingEntryCopy')return true;
  if (ability?.keyword==='exploit') return true;
  if(ability?.effects?.length===1&&ability.effects[0].kind==='sacrificeRollReanimate')return true;
  if(soleMillReanimate([ability]))return true;
  if(ability?.keyword==='demonstrate')return true;
  if(ability?.effects?.length===1&&ability.effects[0].kind==='equippedAbilityCopy')return true;
  if (graveyardSpellShape(ability)) return true;
  if (ability?.kind !== 'triggered') return false;
  if (ability.dragonTargeted) return true;
  // EDHREC cluster 61 — Combat Celebrant's exert is the rung's question.
  if (ability.exertGate) return true;
  // EDHREC — the imprint-from-hand entry trigger (engine/imprintHand.js).
  if (soleImprintFromHand(ability)) return true;
  // EDHREC — the reanimation Aura's return and its leave-sacrifice.
  if (soleGraveyardAuraReturn(ability) || soleSacrificeAttachedCreature(ability)) return true;
  if (/^whenever a player mills one or more creature cards$/i.test(ability.trigger || '') &&
      ability.effects?.length === 1 && ability.effects[0].kind === 'token') return true;
  if (counterTargetSpec(ability)) return true;
  if (stackedEffectRequired(ability)) return true;
  if (ability.effects?.length === 1 && ability.effects[0].kind === 'combatRollRestrictions') return true;
  // 0.8.4 S16 — Reflections of Littjara: the copy rung reads the spell off
  // the cast event and asks (or answers) the new-targets question. Claimed
  // here, in the same commit as the rung, because this is the shared answer
  // coverage-report consumes.
  if (soleCopyThatSpell(ability)) return true;
  // A ZONE-qualified enter trigger ("enters from your graveyard" — Flayer of
  // the Hatebound) is unreadable to the trigger classifier: probed, it both
  // over-fires (its own hand-cast ETB) and under-fires (another reanimated
  // creature). Serving its effect would execute a mis-firing trigger with
  // confidence — refuse whole, enactor owns it, declared in the plan.
  if (/enters from/i.test(ability.trigger || '') && !ability.entersFromGraveyard) return false;
  if (soleGraveyardReturn(ability)) return true;
  if (soleSearchSpec([ability])) return true;
  if (solePayGateShape(ability)) return true;
  // Deck D — the upkeep ransom rung asks the player or pays for the AI.
  if (soleSacrificeUnlessPay(ability)) return true;
  // Deck D — the mandatory mill-then-choose rung opens the picker.
  if (soleMillThenPick(ability)) return true;
  // 0.7.3 S7 — the may-gate rung asks the player or answers for the AI.
  // Taught in the SAME commit as the funnel refusal, or 22 rows flip to
  // "dead" and the baseline falsely drops (the Q2/Q4 trap).
  if (soleMayGateShape(ability)) return true;
  if (soleKeepSacrifice(ability)) return true;
  if (soleHandPeekPick(ability)) return true;
  if (solePunisher(ability)) return true;
  if (soleChooseDestroy(ability)) return true;
  if (soleDestroyPerPlayer(ability)) return true;
  if (soleSearchSplit(ability)) return true;
  if (soleLandRepeat(ability)) return true;
  if (solePutLandShape(ability)) return true;
  if (soleVillainous(ability)) return true;
  if (soleGraveyardGate(ability)) return true;
  if (soleGyToHandLesser(ability)) return true;
  // 0.7.19 — the tap-X pump (Myr Battlesphere): the rung opens a picker for
  // the player, taps everything for the AI. Taught here in the same commit
  // as the rung — this is the shared answer coverage-report consumes.
  if (soleTapXPump(ability)) return true;
  // 0.7.19 — Maddening Hex's roll-and-burn, on the TRIGGER side of the same
  // inline dice rung. Same commit as the rung, same shared-answer contract.
  if (soleInlineDiceShape(ability)) return true;
  // E12b review — narrowed to the member a TRIGGER rung actually serves.
  // soleImpulseExile grew a second member (the spell's own X), and a bare
  // truthy check here claimed it as decision-served while nothing served
  // it: coverage-report consumes this as THE shared answer, so the bare
  // check would have over-counted exactly the gate the milestone reports.
  // A multi-member shape must be narrowed at every consumer.
  if (soleImpulseExile(ability)?.xFrom === 'damage') return true;
  // 0.6.2 G1 — Prosper's Mystic Arcanum: the trigger rung stamps the window,
  // emitting nothing inline. NARROWED to the fixed-count member — a trigger
  // has no spell X to read, so an X-count trigger is served by nothing and
  // must not be claimed here. A multi-member shape is narrowed at every
  // consumer (E12b's lesson, and this shape grew its second member the same
  // way soleImpulseExile did).
  // 0.7.19 — narrowed a second time. The shape grew a `fromDamage` member and a
  // bare `fromX === false` would claim it for the FIXED-count arm, which reads
  // `shape.amount` — null for this shape — and exiles nothing while reporting
  // success. Each member names the rung that serves it.
  if(soleExileTop(ability))return true;
  const selfImpulse = soleSelfImpulse(ability);
  if (selfImpulse && selfImpulse.fromX === false && !selfImpulse.fromDamage) return true;
  // 0.7.19 — Dream Pillager: the damage-sized self impulse, served by its own
  // arm off the trigger payload.
  if (selfImpulse?.fromDamage === true) return true;
  // 0.7.19 — the impulse-exile cluster. Each of these resolves by stamping a
  // permission (or by opening a picker) and emits nothing inline, which is
  // exactly the shape this answer exists to record — and coverage-report reads
  // it, so a rung taught without a line here measures as zero movement.
  if (soleLinkedImpulse(ability)) return true;
  if (soleEachImpulse(ability)) return true;
  if (combatPoisonShape(ability)) return true;
  if (handResolutionCastShape([ability])) return true;
  if (soleOpponentImpulse(ability)) return true;
  if (soleThief(ability)) return true;
  if (soleOpponentLookSteal(ability)) return true;
  if (soleStealMilled(ability)) return true;
  // 0.6.2 G2 — Harald and Elvish Rejuvenator: the look-pick rung asks the
  // player (or answers for the AI) and emits nothing inline. 0.7.19 —
  // NARROWED to the finite-amount member: the shape grew an amountFromCost
  // member for activated abilities, and a trigger has no cost payment to read
  // an X from, so claiming it here would count a card no trigger rung serves.
  if (Number.isFinite(soleLookPick(ability)?.amount)) return true;
  // 0.7.19 — Alibou's damage-and-scry: the rung asks who takes the damage and
  // scries on every option. This claim IS the coverage answer (the task rule:
  // a rung that asks the UI is taught to the report in the same commit).
  if (soleDamageScryX(ability)) return true;
  // 0.6.4 J3 — flat "any target" damage, NARROWED to the served member. `damage`
  // is a multi-member kind: "to each creature", "to itself", "to target
  // opponent" and X-amount forms all parse to it, and none of those is served
  // by this rung. Claiming the kind outright would over-count exactly the way
  // E12b and G1 did — and this answer is what `coverage-report` consumes, so an
  // over-claim here becomes a lie in the measurement the roadmap is steered by.
  if (soleAnyTargetDamage(ability)) return true;
  // 0.6.8 N2 — any-colour mana on a trigger: the rung asks which colour and
  // emits nothing inline, which is exactly the shape this answer records.
  if (soleAnyColorMana(ability)) return true;
  const effects = ability?.effects || [];
  return effects.length === 1 &&
    ['damageSubjectPower', 'targetPlayerDrawLose'].includes(effects[0].kind);
};

/**
 * 0.6.0 E7 — does this compiled ability contain an atom that TARGETS a
 * permanent? Inline emission (compiledTriggerMutations) cannot ask anybody
 * anything, so such an ability must go to the STACK, where the targeting
 * flow and the resolution rung exist.
 */
// EDHREC cluster 141 (review) — "Whenever a Human deals damage to you,
// destroy it" (Mikaeus, the Unhallowed; No Mercy): with no earlier target to
// refer back to, "it" is the trigger's subject, not a target to choose.
// EDHREC cluster 142 — "Whenever this creature deals combat damage to a
// creature, exile that creature" (Kaldra Compleat): the back-reference is
// the creature that was DEALT the damage, not the one dealing it.
export const damagedBackReference = (ability) => subjectBackReference(ability) &&
  /\bdeals? (?:combat |noncombat )?damage to a creature\b/i.test(String(ability.trigger || ''));

export const subjectBackReference = (ability) => ability?.kind === 'triggered' &&
  (ability.effects || []).filter(e => (e.kind === 'destroy' || e.kind === 'exileTarget') && e.target === 'that').length === 1 &&
  !(ability.effects || []).some(e => /\btarget\b/i.test(String(e.target || '')));

export const hasTargetedEffect = (ability) => !subjectBackReference(ability) && (!!targetedCopyShape(ability) || !!playerCreatureCounterSpec(ability) || !!entryDamageTargetSpec(ability) || !!graveyardTargetSpec(ability) || !!counterTargetSpec(ability) ||
  (ability?.effects || []).some(e => {
    const build = TARGETING_KINDS[e.kind];
    // 0.6.3 H7 — ask the BUILDER, not just the table. `damage` is in the table
    // now, and its `target` field holds the subject phrase, so a
    // self-reference fills it: Vrondiss's "this creature deals 1 damage to
    // itself" read as a targeted effect the moment damage joined, which routed
    // its dice trigger to the stack and stopped it firing at all.
    return !!build && !!e.target && !!build(e);
  }));

/**
 * 0.6.0 E7 — the target spec for a TRIGGERED ability with exactly ONE
 * targeted atom (Noxious Gearhulk's destroy). More than one is a shape the
 * single-targetId stack item cannot express — null, enactor. `optional`
 * carries "up to one" / "you may": declining is a real answer.
 */
/**
 * EDHREC cluster 108 — The Earth Crystal's distribution, the ability's only
 * effect: `{ counterType, amount, min, max }`. The activation collects one
 * to `max` of the controller's creatures; the rung splits the counters by
 * the count chosen.
 */
export const distributeCountersShape = (ability) =>
  ability?.effects?.length === 1 && ability.effects[0].kind === 'distributeCounters' ? ability.effects[0] : null;
const distributeCountersSpec = (ability) => {
  const shape = distributeCountersShape(ability);
  if (!shape) return null;
  return { zone: 'battlefield', min: shape.min, max: shape.max, ownSideOnly: true,
    hint: `${shape.max === 2 ? 'one or two' : `up to ${shape.max}`} creatures you control`,
    legal: (card, statics) => /\bcreature\b/i.test(effectiveTypeLine(card, statics)) };
};

export const triggerTargetSpec = (ability, source = null) => {
  if (subjectBackReference(ability)) return null;
  if(counterStorageShape(ability)?.kind==='moveSelfCounters')return {hint:'creature',legal:(card,statics)=>/\bcreature\b/i.test(effectiveTypeLine(card,statics))};
  const distribute = distributeCountersSpec(ability); if (distribute) return distribute;
  const copy = targetedCopySpec(ability); if (copy) return copy;
  const drawAfter=drawAfterTargetSpec(ability);if(drawAfter)return drawAfter;
  const reveal=revealedHandTargetSpec(ability);if(reveal)return reveal;
  const sequence=opponentSequenceTargetSpec(ability);if(sequence)return sequence;
  const sharedDraw=sharedDrawTargetSpec(ability);if(sharedDraw)return sharedDraw;
  const redirect=targetRedirectionSpec(ability);if(redirect)return redirect;
  const activatedDamage=activatedDamageTargetSpec(ability,source);if(activatedDamage)return activatedDamage;
  const playerPump=playerBoardPumpSpec(ability)||playerCreatureCounterSpec(ability);if(playerPump)return playerPump;
  const entryDamage=entryDamageTargetSpec(ability,source);if(entryDamage)return entryDamage;
  const sacrificeDamage=sacrificeOrDamageTargetSpec(ability);if(sacrificeDamage)return sacrificeDamage;
  const player=playerMillTargetSpec(ability)||graveyardBottomTargetSpec(ability);if(player)return player;
  const graveyard=graveyardTargetSpec(ability);if(graveyard)return graveyard;
  const targeted = (ability?.effects || []).filter(e => TARGETING_KINDS[e.kind] && e.target);
  if (targeted.length !== 1) return null;
  // 0.6.3 H7 — a builder may DECLINE (return null) for a phrase its rung
  // cannot aim, which is how `damage` refuses "any target" and player targets.
  const spec = TARGETING_KINDS[targeted[0].kind](targeted[0]);
  if (!spec) return null;
  const another = /\banother\b/i.test(targeted[0].target || '');
  return { ...spec, optional: !!targeted[0].optional,
    ...(targeted[0].targetMin===0?{min:0,max:1}:{}),
    ...(ability.targetSeat ? { targetSeat: ability.targetSeat } : {}),
    ...(another && source ? { legal: (card, statics) => card?.instanceId !== source.instanceId && spec.legal(card, statics) } : {}) };
};

/** 0.8.5 S19 — does this atom name several targets with DIFFERENT filters? */
export const needsSequencedTargets = (e) => Array.isArray(e?.targets) && e.targets.length > 1;

/**
 * 0.8.5 S19 — the target specs of an ability that names two (or more)
 * targets with DIFFERENT filters, in printed order (Oko, Thief of Crowns'
 * −5: "target artifact or creature you control" then "target creature an
 * opponent controls with power 3 or less"), or null. Exactly one such atom
 * and no single-target atom beside it: the stack item carries the ids as
 * `targetCardIds` in this order, the activation flows ask for them one at a
 * time (the player click by click with a toast naming each, the AI by the
 * policy in engine/sequencedTargets.js), and the compiled rung re-checks
 * every one against ITS spec at resolution — CR 701.10b: if either is an
 * illegal target then, no exchange happens at all.
 */
export const sequencedTargetSpecs = (ability) => {
  const effects = ability?.effects || [];
  if(effects.length===1 && effects[0].kind==='playerSequence') return effects[0].steps.map(step=>({
    zone:'players',hint:step.kind==='draw'?'player to draw':'another player to create the token',
    label:step.kind==='draw'?'player to draw':'another player to create the token'
  }));
  const seq = effects.filter(needsSequencedTargets);
  if (seq.length !== 1) return null;
  if (effects.some(e => TARGETING_KINDS[e.kind] && e.target)) return null;
  const specs = seq[0].targets.map(t => specFor({ target: t }));
  return specs.every(Boolean) ? specs : null;
};

/**
 * Cast-time targeting spec for a compiled spell, mirroring the registry's
 * { legal, hint } shape. Returns null when the spell targets nothing.
 */
export const soleGraveyardReturnSpell = abilities => abilities?.length===1 && abilities[0].kind==='spell' &&
  graveyardTargetSpec(abilities[0])?.graveyardReturn ? abilities[0] : null;

export const compiledSpellTargetSpec = (card) => {
  for (const ability of compiledSpellEffects(card)) {
    if(ability.effects?.[0]?.kind==='counterUnlessPay'){
      const counter=counterTargetSpec(ability);if(counter)return counter;
    }
    const damage=soleAnyTargetDamage(ability);
    // EDHREC cluster 140 — and damage sized by what the additional cost took
    // (Fling's sacrificed power): the target is chosen as the spell is cast
    // (CR 601.2c); the amount is read off the paid record as it resolves.
    if(damage&&(Number.isFinite(damage.amount)||/^sacrificed/.test(damage.fromCost||''))&&!damage.riders?.length)return {zone:'damageTargets',hint:'any target',sourceCard:card,spellDamageTarget:true};
    // EDHREC — a change-the-target spell aims at the STACK (engine/changeTargetSpec.js).
    const change = changeTargetSpec(ability); if (change) return change;
    const sequence=opponentSequenceTargetSpec(ability);if(sequence)return sequence;
    const sharedDraw=sharedDrawTargetSpec(ability);if(sharedDraw)return sharedDraw;
    const playerPump=playerBoardPumpSpec(ability)||playerCreatureCounterSpec(ability);if(playerPump)return playerPump;
    // EDHREC cluster 139 — Settle the Wreckage aims at the PLAYER whose
    // attackers it exiles.
    if ((ability.effects || []).some(e => e.kind === 'wipe' && e.targetPlayer)) return { zone: 'players', hint: 'player', legal: () => false, targetPlayerWipe: true };
    // Round-3 game (2026-09-18) — "Target player draws two cards and loses 2
    // life" (Sign in Blood) aims at a PLAYER: without this arm the seat id a
    // model seat named was checked as a permanent, found nowhere, and the
    // spell fizzled; the rung then always drew for the caster anyway.
    if (soleTargetPlayerDrawLose(ability)) return { zone: 'players', hint: 'player', legal: () => false, playerDrawLose: true };
    // EDHREC cluster 151 — "Target opponent chooses" (Intuition, Gifts Ungiven).
    if (soleSplitSearch(ability)?.chooser === 'targetOpponent') return { zone: 'players', opponentOnly: true, hint: 'opponent', legal: () => false };
    // EDHREC cluster 66 — "Look at target player's hand" (Gitaxian Probe)
    // aims at a player the same way.
    if (lookHandSpellShape(compiledSpellEffects(card))) return { zone: 'players', hint: 'player', legal: () => false, lookHand: true };
    const graveyard=graveyardTargetSpec(ability);if(graveyard)return graveyard;
    for (const atom of ability.effects || []) {
      // EDHREC cluster 105 — a kicked cast aims at the wider target its
      // "If this spell was kicked, … instead" sentence names (Tear Asunder).
      // `isKicked` rides the cast card, so the hand card (and every seat
      // that never kicks) reads the printed target.
      const e = (card?.isKicked && atom.kickedTarget) ? { ...atom, target: atom.kickedTarget } : atom;
      const build = TARGETING_KINDS[e.kind];
      if (!build || !e.target) continue;
      // 0.6.3 H7 — a declining builder means "this clause targets something
      // this rung cannot aim", so keep looking rather than returning null and
      // ending the search on the first such clause.
      const spec = build(e);
      // The kicked spec says so, so a caller that prefers another spec
      // source for the printed target (Tabletop's getTargetSpec) can take it.
      if (spec) return e !== atom ? { ...spec, kickedTarget: true } : spec;
    }
  }
  return null;
};

/** A single mandatory battlefield target on an alternative-cost spell. */
export const additionalCostSpellTargetSpec = card => {
  if (!additionalCastCosts(card).some(atom => atom.kind === 'choice')) return null;
  const abilities = compiledSpellEffects(card);
  if (abilities.length !== 1 || abilities[0].effects?.length !== 1 || abilities[0].effects[0].optional) return null;
  const spec = compiledSpellTargetSpec(card);
  return spec && (!spec.zone || spec.zone === 'battlefield') ? { ...spec, zone: 'battlefield', sourceCard: card } : null;
};

/**
 * Abilities a controller can actually activate. Mana abilities are excluded
 * (they resolve immediately and never use the stack). Abilities with an
 * unreadable effect ARE included — the cost is known, so we charge it
 * correctly and let the enactor resolve ability.raw.
 */
export const activatableAbilities = (card, statics) =>
  // 0.6.5 K1 — and it must not offer an ability the permanent has not reached.
  // A Class's level-3 activated ability is not activatable at level 1, and the
  // trigger rung's gate would not have covered this list.
  // 0.8.1 — a permanent whose activated abilities are locked this turn
  // (Koma's first mode) offers none.
  (card?.activationLocked ? [] : compileAbilities(card, statics))
    .filter(a => abilityIsLive(card, a))
    // 0.6.5 K3 — CR 716.2c, one band at a time.
    .filter(a => canLevelUp(card, a))
    // 0.7.9 — this list is the BATTLEFIELD surface (CardWidget gates its
    // ability button on it), so an ability activated from another zone does
    // not belong on it. Reported class: "Unearth {8}" was offered on Cityscape
    // Leveler in play — unearth returns a card FROM THE GRAVEYARD, so on the
    // battlefield it is wrong twice over — and it emits no mutations, so up to
    // {8} was charged for nothing. Same for "Cycling {3}" on a Zagoth Triome,
    // which is a HAND ability. Five cards across the corpus.
    //
    // Deliberately NOT gated on "does this emit mutations": most activated
    // abilities are served by the registry or a decision rung and legitimately
    // emit nothing here. The zone is the honest question.
    .filter(a => (a.activationZone || 'battlefield') === 'battlefield')
    .filter(a => a.kind === 'activated' || a.kind === 'loyalty');

/**
 * 0.7.19 — the HAND surface: abilities activated from hand (cycling,
 * typecycling). CardWidget's hand button row reads this list.
 *
 * Deliberately NOT merged into `activatableAbilities`, and not a widening of
 * it: `canRespond` reads that list to decide whether the player has a play
 * worth stopping for, and the battlefield filter directly above is what keeps
 * a hand ability off a permanent in play. Two zones, two questions, two lists.
 *
 * Unlike the battlefield list this one IS gated on readable effects, and the
 * reason is the opposite of that list's: everything here is offered as a NEW
 * button on a card in hand, so an ability whose effect no rung can execute
 * would charge real mana, discard the card and do nothing. That is exactly
 * what "Cycling {X}{1}{U}" compiles to (the X is never asked for), and it is
 * the only shape this filter drops today.
 */
export const handActivatableAbilities = (card) =>
  compileAbilities(card)
    // EDHREC — a MANA ability paid from the hand (the Spirit Guides) is a hand
    // button too; the table's finalize takes its mana branch.
    .filter(a => (a.kind === 'activated' || a.kind === 'mana') && a.activationZone === 'hand')
    .filter(a => (a.effects || []).length > 0 &&
      !(a.effects || []).some(e => e.kind === 'unparsed'));

/** Mana abilities, which resolve immediately and never use the stack. */
export const manaAbilities = (card) =>
  compileAbilities(card).filter(a => abilityIsLive(card, a) && a.kind === 'mana');

// 0.4.2 Y1c — the mana abilities NO rung was running.
//
// `rules.js getManaProduction` owns the auto-tappable sources, and it
// deliberately skips any activation containing sacrifice/pay/discard/exile —
// that exclusion is load-bearing and must never be loosened, because
// `solveManaPayment` would otherwise sacrifice a creature to Ashnod's Altar on
// its own initiative just to pay for a spell the player was casting.
//
// `activatableAbilities` excludes mana abilities for a different and equally
// correct reason: they use no stack (CR 605.3), and `canRespond` reads that
// list, so counting one as a "response" would be wrong.
//
// Both are right, and between them Lotus Petal and Ashnod's Altar were owned
// by nobody and did nothing at all. These are the orphans: mana abilities
// with an additional cost or condition. Paid taps are also offered manually:
// the solver can use generic-cost taps, but does not pay colored activation
// costs, and a player may want to bank a particular bundle before casting.
const TAP_FLOW_COSTS = new Set(['tap', 'mana']);

export const orphanedManaAbilities = (card, statics) =>
  (card?.activationLocked ? [] : compileAbilities(card, statics)).filter(a =>
    abilityIsLive(card, a) &&
    a.kind === 'mana' && (a.borrowedGrant || a.activationCondition || (a.costs || []).some(c =>
      !TAP_FLOW_COSTS.has(c.kind) || (c.kind==='mana' && (c.cost?.generic>0 || c.cost?.x>0 ||
        Object.values(c.cost?.pips||{}).some(n=>n>0) || c.cost?.hybrid?.length || c.cost?.phyrexian?.length)))));

// Mana with additional costs is a manual action, but never a stack response.
export const graveyardActivatableAbilities = card => compileAbilities(card)
  .filter(a => a.kind === 'activated' && a.activationZone === 'graveyard' &&
    (graveyardTokenCopyShape(a) || a.effects?.length === 1 && ['returnSelfFromGraveyard','unearth'].includes(a.effects[0].kind)));

export const manuallyActivatedAbilities = (card, zone = 'battlefield', statics) => zone === 'graveyard'
  ? graveyardActivatableAbilities(card) : [...activatableAbilities(card, statics), ...orphanedManaAbilities(card, statics)];

export const activationSource = (state, side, cardId) => {
  for (const [zone, suffix] of [['battlefield', 'Battlefield'], ['graveyard', 'Graveyard']]) {
    const card = (state?.[zoneKey(side, suffix)] || []).find(c => c.instanceId === cardId);
    if (card) return { card, zone, side };
  }
  return null;
};

/**
 * The single mana-producing effect of a mana ability, when it has exactly one.
 * `anyColor` needs the player to pick, so the caller has to prompt rather than
 * guess a colour — guessing is the confident-wrong-answer failure.
 */
/**
 * 0.6.8 N2 — a TRIGGERED ability whose whole effect is "add one mana of any
 * color" (Lotus Cobra's landfall).
 *
 * The colour is a CHOICE, and `toMutations`' mana arm refuses every choice-shaped
 * production outright — `if (!e.produces || e.variable || e.choice || e.anyColor)
 * break;` — because guessing a colour is the confident-wrong-answer failure this
 * codebase names in `manaAbilityProduction` right below. That refusal is correct
 * and stays; what was missing is anybody to ASK.
 *
 * The ACTIVATED half has always had an asker: the click flow prompts before it
 * charges the cost (`setManaColorChoice`). A trigger has no click, so it needs
 * the resolution rung and the decision has to ride GAME state — a decision the
 * step funnel cannot see is a decision the game walks over, which this project
 * has now learned three times.
 *
 * Measured before building: fourteen cards in the corpus produce any-colour
 * mana and eleven are activated and already work. Of the three triggered ones,
 * two (Shiny Impetus, Tireless Provisioner) make Treasure or Food tokens and
 * only mention a colour inside the TOKEN's reminder text. Lotus Cobra is the
 * only card with this shape — scoped from a player's real game rather than from
 * reach, which is how 0.6.3 was scoped too.
 */
/**
 * EDHREC cluster 59 — a hand-to-battlefield put as an ability's WHOLE effect
 * (Sneak Attack's "{R}: You may put a creature card from your hand onto the
 * battlefield. That creature gains haste. Sacrifice the creature at the
 * beginning of the next end step.", Elvish Piper, Quicksilver Amulet, Through
 * the Breach as a spell). Which card is the decision, so the atom emits
 * nothing; the put rung (resolution.js resolvePutFromHand) asks the human
 * through the hand pick and answers for the practice seat by policy, and the
 * entry path stamps the riders. Returns the atom — `types`, `tapped`,
 * `optional`, `haste`, `departure` — or null.
 */
export const solePutFromHandShape = (ability) => {
  const effects = ability?.effects || [];
  return ['activated', 'spell', 'triggered'].includes(ability?.kind) && effects.length === 1 && effects[0].kind === 'putFromHand'
    ? effects[0] : null;
};

/**
 * EDHREC cluster 106 — Last March of the Ents: a draw sized by the greatest
 * toughness (or power) among the caster's creatures, then ANY NUMBER of
 * creature cards from hand onto the battlefield. Two atoms in that order and
 * nothing else; the put rung (resolution.js) applies the draw first, then
 * asks the human through the hand pick and puts every creature for a seat
 * the engine answers for. Returns `{ draw, put }` or null.
 */
export const drawThenPutShape = (ability) => {
  const effects = ability?.effects || [];
  if (ability?.kind !== 'spell' || effects.length !== 2) return null;
  const [draw, put] = effects;
  if (draw.kind !== 'draw' || !['greatestPower', 'greatestToughness'].includes(draw.variable)) return null;
  if (put.kind !== 'putFromHand' || put.count !== 'any') return null;
  return { draw, put };
};

/**
 * EDHREC cluster 119 — Anticausal Vestige: "draw a card, then you may put a
 * permanent card with mana value less than or equal to the number of lands
 * you control from your hand onto the battlefield tapped". A fixed draw for
 * the controller, then ONE optional put, in that order and nothing else: the
 * put rung (resolution.js) draws first, then asks the human over the drawn
 * hand and picks for a seat the engine answers for. `{ draw, put }` or null.
 */
export const drawThenPutOneShape = (ability) => {
  const effects = ability?.effects || [];
  if (!['triggered', 'activated', 'spell'].includes(ability?.kind) || effects.length !== 2) return null;
  const [draw, put] = effects;
  if (draw.kind !== 'draw' || !Number.isInteger(draw.amount) || draw.amount < 1 || draw.variable || (draw.who && draw.who !== 'you')) return null;
  if (put.kind !== 'putFromHand' || put.count !== undefined || !put.optional) return null;
  return { draw, put };
};

/**
 * EDHREC cluster 146 — "add one mana of any color. Then …" (Nissa,
 * Resurgent Animist's second landfall): the any-colour atom first, then atoms
 * that emit on their own. The colour is asked (or chosen) by the resolution
 * rung, the rest applied with it.
 */
export const leadingAnyColorMana = (ability) => {
  const [first, ...rest] = ability?.effects || [];
  const mana = first ? soleAnyColorMana({ effects: [first] }) : null;
  if (!mana || !rest.length) return null;
  if (rest.some(e => e.kind === 'unparsed' || e.optional || e.kind === 'mana' || RUNG_ONLY_EFFECT_KINDS.includes(e.kind) ||
    (TARGETING_KINDS[e.kind] && e.target))) return null;
  return { amount: mana.amount, rest };
};

/**
 * EDHREC cluster 147 — the punisher shape: one punisher atom, last, after
 * effects that emit on their own (Rottenmouth Viper's blight counter).
 */
export const punisherShape = (ability) => {
  const effects = ability?.effects || [];
  const at = effects.findIndex(e => e.kind === 'punisher');
  if (at < 0 || at !== effects.length - 1) return null;
  // "that player" is an event's player: only a trigger has one.
  if (effects[at].who === 'subjectController' && ability?.kind !== 'triggered') return null;
  const pre = effects.slice(0, at);
  // (a self-reference — "put a blight counter on it" — is no target: the word decides)
  if (pre.some(e => e.kind === 'unparsed' || e.optional || RUNG_ONLY_EFFECT_KINDS.includes(e.kind) ||
    (TARGETING_KINDS[e.kind] && /\btarget\b/i.test(String(e.target || ''))))) return null;
  return { pre, atom: effects[at] };
};

export const soleAnyColorMana = (ability) => {
  const effects = ability?.effects || [];
  if (effects.length !== 1) return null;
  const e = effects[0];
  if (e.kind !== 'mana') return null;
  // NARROWED to the any-colour member. `mana` covers fixed symbols, variable
  // amounts and restricted productions too, and claiming the kind outright
  // would have this rung swallow abilities it cannot serve — the multi-member
  // lesson E12b and G1 each paid for.
  if (!e.anyColor || e.variable || e.produces) return null;
  // EDHREC cluster 137 — "X mana of any one color, where X is …" is sized by
  // the board (services/rules.js reads it); never the one mana a guess makes.
  if (e.anyColor === 'X') return null;
  return { amount: Number(e.anyColor) || 1 };
};

/**
 * 0.6.8 N2 — which colour the AI takes, and the DEFAULT the player's prompt
 * opens on. Reproducible rather than clever, exactly like
 * `defaultAsEntersAnswer`: the colour that side's own cards want most.
 */
export const preferredManaColor = (state, side) => {
  const zones = ['Hand', 'Battlefield', 'Library'].map(z => zoneKey(asSeat(side, 'ai'), z));
  const pips = { W: 0, U: 0, B: 0, R: 0, G: 0 };
  zones.forEach(z => (state?.[z] || []).forEach(c => {
    String(c?.manaCost || '').replace(/\{([WUBRG])\}/g, (_, sym) => { pips[sym] += 1; return ''; });
  }));
  const best = Object.entries(pips).sort((a, b) => b[1] - a[1])[0];
  return best && best[1] > 0 ? best[0] : 'G';
};

const computeManaAbilityProduction = (ability, context = {}) => {
  if(allocatedManaShape(ability))return {allocation:true};
  if (ability?.kind==='mana' && context.source && context.state) {
    const {source,state,side} = context, staticsMap = new Map(computeStatics(state));
    const rec = staticsMap.get(source.instanceId) || {};
    const taps = ability.costs?.some(cost => cost.kind === 'tap');
    staticsMap.set(source.instanceId, {...rec,losesAbilities:false,
      ...(!taps ? {manaMultiplier:1,manaBonus:null,manaEcho:0,manaEchoColors:null} : {})});
    // Costs are charged by the ordinary activation path. Ask the common
    // production reader only what this selected ability actually produces.
    const virtual = {...source,tempActivatedAbilities:undefined,permanentActivatedAbilities:undefined,
      typeLine:/\bcreature\b/i.test(source.typeLine) ? 'Creature' : 'Artifact',
      rulesText:`{T}: ${ability.effectText || ability.raw.split(':').slice(1).join(':')}`};
    const identity=commanderIdentity(state[zoneKey(side,'CommandZone')]);
    if (Array.isArray(identity) && identity.length===0 && /commander's color identity/i.test(virtual.rulesText)) return {mana:{}};
    const production = getManaProduction(virtual,{staticsMap,battlefield:state[zoneKey(side,'Battlefield')] || [],
      opponentBattlefields:opponentsOf(state,side).map(s=>state[zoneKey(s,'Battlefield')] || []),
      commanderIdentity:identity,includeZeroMana:true});
    if (production?.options.length) {
      const options = production.options.map(option => ({key:MANA_COLORS.filter(c=>option.bundle[c]>0).join(''),
        mana:option.bundle,...(option.restriction ? {restriction:option.restriction} : {})}));
      return options.length === 1 ? {...options[0]} : {anyColor:true,options};
    }
  }
  const effects = (ability?.effects || []).filter(e => e.kind === 'mana');
  if (effects.length !== 1) return null;
  const e = effects[0];
  if (e.variable) return null;                       // "equal to your devotion"
  const colors = MANA_COLORS.filter(c => c !== 'C');
  if(e.anyCombination){
    const options=[];
    const walk=(index,left,mana,key)=>{
      if(index===colors.length-1){const next={...mana,...(left?{[colors[index]]:left}:{})};options.push({key:key+colors[index].repeat(left),mana:next});return;}
      for(let n=0;n<=left;n++)walk(index+1,left-n,{...mana,...(n?{[colors[index]]:n}:{})},key+colors[index].repeat(n));
    };
    walk(0,e.anyCombination,{},'');return {anyColor:true,options};
  }
  if (e.differentColors === 2) return { anyColor: true, options: colors.flatMap((first, i) =>
    colors.slice(i + 1).map(second => ({ key: first + second, mana: { [first]: 1, [second]: 1 } }))) };
  if (e.anyColor === 'X') return null;               // sized by the board, read above with a state
  if (e.anyColor) return Number(e.anyColor) === 1 ? { anyColor: true } : {
    anyColor: true, options: colors.map(c => ({ key: c, mana: { [c]: Number(e.anyColor) } })) };
  if (e.choice) return { anyColor: true, options: e.choice.map(symbol => {
    const key = symbol.replace(/[{}]/g, '').toUpperCase();
    return { key, mana: { [key]: 1 } };
  }) };
  const symbols = String(e.produces || '').match(/\{([^}]+)\}/g) || [];
  if (symbols.length === 0) return null;
  const mana = {};
  for (const sym of symbols) {
    const inner = sym.slice(1, -1).toUpperCase();
    if (!MANA_COLORS.includes(inner)) return null;   // hybrid, snow, phyrexian
    mana[inner] = (mana[inner] || 0) + 1;
  }
  return { mana };
};

export const manaAbilityProduction = (ability, context) => {
  const production = computeManaAbilityProduction(ability, context);
  const restriction = production?.restriction || ability?.effects?.find(e => e.kind === 'mana')?.restriction;
  return production && restriction ? {...production,restriction,
    ...(production.options ? {options:production.options.map(o => ({...o,restriction}))} : {})} : production;
};

export const manaAbilityChoices = (ability, context) => {
  const production = manaAbilityProduction(ability, context);
  if (!production) return [];
  if (production.allocation) return [];
  if (production.options) return production.options;
  return production.anyColor ? MANA_COLORS.filter(c => c !== 'C').map(c => ({ key: c, mana: { [c]: 1 }, ...(production.restriction?{restriction:production.restriction}:{}) }))
    : [{ key: Object.keys(production.mana).filter(c=>production.mana[c]>0).join(''), mana: production.mana, ...(production.restriction?{restriction:production.restriction}:{}) }];
};

/** The non-mana effects of an immediate mana activation, after its costs. */
export const manaAbilityRiderMutations = (ability, sourceCard, controller, state) =>
  ability?.kind === 'mana' ? toMutations({...ability,effects:ability.effects.filter(e => e.kind !== 'mana')},
    {sourceCard,controller,state}) : [];

/** The total mana component of a cost list, or null when it has none. */
/**
 * EDHREC — how many of the printed count the controller has, for Channel's
 * "costs {1} less to activate for each legendary creature you control".
 * Closed to that one count; a legendary creature is one by its type line.
 */
export const NINJUTSU_DISCOUNT_LINE = /^ninjutsu abilities you activate cost \{1\} less to activate\.?$/i;
export const activationReductionCount = (reduction, state, side) => {
  // EDHREC cluster 124 — each permanent of yours that makes ninjutsu cheaper.
  if (reduction?.per === 'ninjutsuDiscount' && state && side) return (state[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || [])
    .filter(c => !c.phasedOut && String(c.rulesText || '').split('\n').some(line => NINJUTSU_DISCOUNT_LINE.test(line.trim()))).length;
  if (reduction?.per !== 'legendaryCreature' || !state || !side) return 0;
  return (state[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || []).filter(c => !c.phasedOut &&
    /\blegendary\b/i.test(String(c.typeLine || '')) && /\bcreature\b/i.test(String(c.typeLine || ''))).length;
};

/**
 * The ability's mana cost. With a board and a side, an `activationReduction`
 * (Channel) takes its generic off — never below zero, never a coloured pip.
 */
export const manaCostOf = (ability, state = null, side = null) => {
  const atom = (ability?.costs || []).find(c => c.kind === 'mana');
  if (!atom) return null;
  const reduction = ability?.activationReduction;
  if (!reduction || !state || !side) return atom.cost;
  const off = Math.min(atom.cost.generic || 0, (reduction.amount || 0) * activationReductionCount(reduction, state, side));
  return off > 0 ? { ...atom.cost, generic: atom.cost.generic - off } : atom.cost;
};

/** Human-readable cost, for buttons and logs: "{2}{G}, {T}, Sacrifice a creature". */
export const describeCost = (ability) =>
  (ability?.costs || []).map(c => {
    switch (c.kind) {
      case 'mana': return formatManaCost(c.cost);
      case 'tap': return '{T}';
      case 'untap': return '{Q}';
      case 'life': return `Pay ${c.amount} life`;
      // EDHREC cluster 136 — the count, when there is more than one
      // (Westvale Abbey's "Sacrifice five creatures" read "Sacrifice creatures").
      case 'sacrifice': return c.self ? 'Sacrifice this' : Number(c.count) > 1 ? `Sacrifice ${c.count} ${c.filter}` : `Sacrifice ${c.filter}`;
      case 'discard': return c.self ? 'Discard this card' : c.amount === 'hand' ? 'Discard your hand' : `Discard ${c.amount} card(s)`;
      case 'removeCounter': return `Remove ${c.amount} ${c.counterType} counter(s)`;
      case 'tapOther': return `Tap ${c.amount} untapped ${c.filter}`;
      case 'returnToHand': return `Return ${c.filter} to hand`;
      case 'exile': return `Exile ${c.filter} from your graveyard`;
      case 'exileSelf': return 'Exile this';
      case 'loyalty': return c.amount >= 0 ? `+${c.amount}` : String(c.amount);
      case 'crew': return `Crew ${c.power}`;
      case 'energy': return '{E}';
      default: return c.kind;
    }
  }).filter(Boolean).join(', ');

/**
 * Compile effect atoms to enactor mutations (aiValidation.js vocabulary), so
 * abilities flow through the one existing state applier.
 *
 * ctx: { controller: 'player'|'ai', sourceCard, targetId }
 * Atoms with no clean mutation mapping are omitted; the caller falls back to
 * the enactor with ability.raw.
 */
// The slim source a damage mutation carries for the CR 614.6 layer: enough to
// answer "is the source a creature, and whose" (Gratuitous Violence's scope)
// without embedding a whole card object in a mutation.
const damageSourceSnapshot = (sourceCard) => sourceCard
  ? { ...sourceCard }
  : null;

// EDHREC cluster 117 — the copy exceptions `copyExceptionsOf` read, applied to
// a token copy's recipe (CR 707.9b: they are copiable values of the token).
// "except it has haste" is written as text, the grant 0.8.4 S16 made; a
// replaced P/T drops a CDA that would define it (CR 707.9d), as
// tokenCopyOfHost's exceptPT does.
const COPY_LETTER_WORDS = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
const applyCopyExceptions = (spec, e, source) => {
  if (e.exceptKeywords?.length) {
    const add = e.exceptKeywords.map(k => k.charAt(0).toUpperCase() + k.slice(1)).join(', ');
    spec.rulesText = [String(spec.rulesText || '').trim(), add].filter(Boolean).join('\n');
    if (Array.isArray(spec.keywords)) spec.keywords = [...new Set([...spec.keywords, ...e.exceptKeywords])];
  }
  if (e.nonLegendary) spec.typeLine = String(spec.typeLine || '').replace(/\bLegendary\s+/i, '');
  if (e.legendary && !/\bLegendary\b/i.test(String(spec.typeLine || ''))) spec.typeLine = String(spec.typeLine || '').replace(/^(Token\s+)?/i, m => `${m}Legendary `);
  if (e.addTypes?.length) spec.typeLine = addTypesToLine(spec.typeLine, e.addTypes);
  if (e.addSubtypes?.length) {
    const line = String(spec.typeLine || '');
    const missing = e.addSubtypes.filter(t => !new RegExp(`\\b${t}\\b`).test(line.split('—')[1] || ''));
    if (missing.length) spec.typeLine = line.includes('—') ? `${line} ${missing.join(' ')}` : `${line} — ${missing.join(' ')}`;
  }
  if (e.exceptPT) {
    spec.rulesText = String(spec.rulesText || '').split('\n').filter(line => !parseCdaStats(source, line)).join('\n');
    spec.power = e.exceptPT.power;
    spec.toughness = e.exceptPT.toughness;
  }
  if (e.addColors?.length) {
    spec.colors = [...new Set([...(Array.isArray(spec.colors) ? spec.colors : []), ...e.addColors])];
    if (!spec.color) spec.color = COPY_LETTER_WORDS[e.addColors[0]] || '';
  }
  if (e.addedAbilities?.length) {
    spec.rulesText = [String(spec.rulesText || '').trim(), ...e.addedAbilities].filter(Boolean).join('\n');
    spec.copyAddedAbilities = [...(spec.copyAddedAbilities || []), ...e.addedAbilities];
  }
  return withTransformCopyExceptions(spec, e);
};

export const toMutations = (ability, ctx = {}) => {
  // EDHREC cluster 60 — the typed graveyard exile with riders is RUNG-ONLY
  // (resolution.js resolveGraveyardExile): emitted inline, the exile would
  // aim at nothing and the riders would land alone — the H6b half-emission
  // this table refuses. The rung emits each rider itself, without the exile
  // in front of it, so this guard never sees those calls.
  if (graveyardExileRiderShape(ability)) return [];
  const { controller = 'player', sourceCard = null, targetId = null, state = null } = ctx;
  // 0.8.1 — every target of a multi-target spell (Curse of the Swine's X
  // creatures); single-target atoms keep reading `targetId`.
  const targetIds = Array.isArray(ctx.targetIds) && ctx.targetIds.length > 0 ? ctx.targetIds : (targetId ? [targetId] : []);
  const out = [];
  let rummageMark = null;

  // -------------------------------------------------------------------------
  // Step 3D — the audiences (plan §9.2). "The opponent" is never a value
  // here any more: it is the LIST of live seats `audiencesFor` returns for
  // the atom's `who`/`scope` and the context (a chosen seat, the stamped
  // defender, the attacked seats), an AI controller's open choice is
  // answered by `chooseOpponent`, a human controller's is PARKED as the
  // CHOOSE_PLAYER pseudo-mutation the applier fills and asks (§9.3, §0.4
  // M18), and a refusal is a LOG_MESSAGE, so "deliberately nothing" never
  // reads as "unread" (the conditional arm's rule). At two seats every list
  // is the one other seat and nothing is ever asked.
  // -------------------------------------------------------------------------
  const seat = asSeat(controller, 'player');
  const othersOf = () => opponentsOf(state || {}, seat);
  const humanController = !seatIsAi(state || {}, seat);
  const chooserFor = (purpose) => (among, meta = {}) => (humanController
    ? null
    : chooseOpponent(state || {}, seat, {
      purpose: /defending/i.test(String(meta.purpose || '')) ? 'defender' : purpose,
      candidates: among
    }));
  // Round-3 game (2026-09-18) — the seat a model seat named when it cast the
  // permanent (the executor's entry hint, riding the etb payload) answers the
  // entry trigger's "target player" when it is a live, unprotected seat.
  const hintedSeat = ctx.entryTargetHint && liveSeats(state || {}).includes(ctx.entryTargetHint) && !(state && isPlayerProtected(state, ctx.entryTargetHint))
    ? ctx.entryTargetHint : null;
  const audienceOf = (spec, purpose) => audiencesFor(spec, {
    controller, state,
    chosenSeat: ctx.chosenSeat ?? hintedSeat ?? null,
    // A parked "defending player" choice comes back as `chosenSeat` too; the
    // stamped defender, when the event carried one, is what it names.
    defender: ctx.defender ?? ctx.chosenSeat ?? null,
    damaged: ctx.damaged ?? ctx.chosenSeat ?? null,
    attackedSeats: Array.isArray(ctx.attackedSeats) ? ctx.attackedSeats : null,
    choose: chooserFor(purpose)
  });
  // The emit context the carrier re-runs this emitter with: every plain
  // value of `ctx` (`state` travels with the resume; `chosenSeat` IS the
  // answer; a function cannot live in game state).
  const emitCtxSnapshot = () => {
    const snap = { controller, sourceCard, targetId };
    Object.entries(ctx).forEach(([k, v]) => {
      if (k === 'state' || k === 'choose' || k === 'chosenSeat' || typeof v === 'function' || v === undefined) return;
      snap[k] = v;
    });
    return snap;
  };
  // The CHOOSE_PLAYER this list parked on, if any: `emit` stops at it and
  // hands every later atom to the carrier, so ONE choice serves the whole
  // sentence ("target opponent discards a card and loses 2 life").
  let parked = null;
  const refuse = (reason) => {
    out.push({ type: 'LOG_MESSAGE', message: `${sourceCard?.name || 'This ability'}: ${reason} — no effect.` });
    return null;
  };
  /**
   * The seats an atom addresses, or null once the atom has been REFUSED (a
   * LOG_MESSAGE is on `out`) or PARKED (the CHOOSE_PLAYER is on `out`).
   * `spec` is the `{ who, scope }` to resolve — usually the atom itself;
   * `purpose` the threat.js purpose an AI controller chooses by.
   */
  const seatsFor = (e, spec, purpose) => {
    let res;
    if (spec.scope === 'selfAndTarget') {
      // "You and target opponent each draw": the caster plus ONE chosen seat.
      const target = audienceOf({ who: 'opponent', scope: 'target' }, purpose);
      res = (target.needsChoice || target.seats.length === 0) ? target : { seats: [controller, ...target.seats] };
    } else {
      res = audienceOf(spec, purpose);
    }
    // "That player" with nothing to read it from — no stamp, no attacker on
    // the board — at a TWO-seat table is the one other seat, as it always was
    // (the refusal is for "defending player" outside combat, §0.4 R10).
    if (res.seats.length === 0 && !res.needsChoice && spec.scope === 'damaged' && othersOf().length === 1) {
      res = { seats: othersOf() };
    }
    if (res.needsChoice) {
      const label = String(res.reason || '').replace(/^a\s+/, '').replace(/\s+must be chosen$/, '') || 'player';
      // A targeted choice never offers a protected seat (CR 702.16h).
      const targeted = spec.scope === 'target' || spec.who === 'target';
      const among = (targeted && state) ? res.among.filter(s => !isPlayerProtected(state, s)) : res.among;
      if (among.length === 0) return refuse(`no ${label} can be targeted`);
      const pick = among.length === 1 ? among : null;
      if (pick) return spec.scope === 'selfAndTarget' ? [controller, ...pick] : pick;
      parked = {
        mutation: {
          type: 'CHOOSE_PLAYER', controller,
          purpose: /defending/i.test(label) ? 'defender' : purpose,
          among,
          resumeKey: 'compiledAudience',
          sourceCardName: sourceCard?.name || null,
          prompt: `"${sourceCard?.name || 'This ability'}" — choose a ${label}`,
          payload: { atom: e, atoms: [e], rest: [], ctx: emitCtxSnapshot() }
        },
        claimed: new Set()
      };
      out.push(parked.mutation);
      return null;
    }
    if (res.seats.length === 0) return refuse(res.reason || 'there is nobody to address');
    return res.seats;
  };
  /**
   * §0.4 R13 — how much of a loss in THIS list will actually be recorded
   * when it applies: nothing for a seat that is not at the table, has left,
   * or whose life total can't change (Teferi's Protection), and a
   * damage-typed loss through the CR 614.6 replacement layer — the same
   * state and the same layer the applier reads, so the prediction and the
   * ledger agree. Without a board, the printed amount.
   */
  const recordedLossOf = (m) => {
    const who = asSeat(m.target, 'player');
    if (!state) return Math.max(0, -(m.amount || 0));
    if (!seatsOf(state).includes(who) || isEliminated(state, who) || isLifeLocked(state, who)) return 0;
    const replaced = replaceMutation(state, m, controller)?.mutation || m;
    return Math.max(0, -(replaced.amount || 0));
  };
  // 0.7.19 — everything resolveXAmount may need, in one place, so every
  // X-carrying emitter and the pre-scan below read the same answer.
  const xctx = {
    state, controller, sourceCard, targetId,
    subject: ctx.subject || null, costPaid: ctx.costPaid || null, xValue:ctx.xValue,
    eventAmount: Number.isFinite(ctx.eventAmount) ? ctx.eventAmount : null
  };
  // The where-tail an atom's X came from, or the implicit spell-{X} for a
  // draw whose amount is the bare 'X' (Blue Sun's Zenith — the stack card is
  // the only thing that knows the chosen X).
  // 0.7.20 ZF — and a LIFE amount of 'X' is the spell's X the same way.
  const xFromOf = (e) => e.xFrom || ((e.kind === 'draw' || e.kind === 'life') && e.amount === 'X' ? { kind: 'spellX' } : null);
  const logX0 = () => out.push({
    type: 'LOG_MESSAGE',
    message: `${sourceCard?.name || 'This ability'}: X=0 — no effect.`
  });

  /**
   * 0.3.4 V3 — the side an atom's effect applies to.
   *
   * `targetController` is the controller of the spell this one is countering,
   * which only the live stack knows. Without state, or with no identifiable
   * target, it returns null and the atom emits nothing: creating Swan Song's
   * Bird for the wrong player is a confident wrong answer that hands an
   * opponent a blocker.
   *
   * 0.4.3 Z1 moved the body to `engine/decisions.js`, because the decision
   * channel has to answer the identical question ("who does this address?")
   * and two functions that mean the same thing drift.
   *
   * 0.7.19 — hoisted above the X pre-scan, which now needs it: a count scoped
   * to "their graveyard" is sized by the player the ATOM addresses, so the
   * pre-scan and the emitter must ask that question the same way or the
   * pre-scan refuses an ability the emitter could have served.
   */
  const sideFor = (e) => e.who==='subjectController'
    ? (liveSeats(state).includes(ctx.subjectController)?ctx.subjectController:null)
    : audienceFor(e.who, { controller, state, targetId, sourceCard });

  // The X context for ONE atom: the shared fields plus the audience that atom
  // addresses. Used by both the pre-scan and the emitters, so "can this X be
  // resolved?" and "what is it?" can never be answered against different
  // subjects.
  // Step 3D — at three or more seats `sideFor` has no SINGLE opponent to
  // name; the pre-scan asks "can this X be resolved at all?", which any live
  // opponent answers, and the life emitter sizes each seat by its own board.
  const xctxFor = (e) => ({
    ...xctx,
    subjectSide: sideFor(e || {}) ?? (e?.who === 'opponent' ? (othersOf()[0] || null) : null)
  });
  // EDHREC — the amount the firing EVENT carried: the life gained, the life
  // lost, or the damage dealt, in that order of specificity. NaN when the
  // context carries none, which every reader treats as "not knowable".
  // EDHREC cluster 141 — `eventAmount` (engine/eventAmount.js) first: the
  // number the rung read off the event for this ability.
  const eventAmount = () => Number(ctx.eventAmount ?? ctx.lifeGained ?? ctx.lifeLost ?? ctx.damage);

  // 0.6.0 E11a review — a RUNG-ONLY decision atom emits nothing here, so a
  // MIXED list containing one must refuse WHOLE: emitting the readable
  // half and logging full success is the E5 half-resolution. Spells and
  // triggers are guarded upstream; this closes the compiled-ABILITY rung
  // (which had no guard) and every future caller at the one place that
  // cannot drift. The full-trio route atoms never reach here partial
  // (parse-time normalization); the sole-shape rungs never call
  // toMutations with these kinds (their pre-lists filter them).
  if ((ability?.effects || []).some(e => RUNG_ONLY_EFFECT_KINDS.includes(e.kind))) {
    return [];
  }

  // 0.6.3 H6b — the same rule one step further out: an UNPARSED sibling means
  // nobody can read the whole ability, so emitting the readable half and
  // logging the FULL oracle text at resolution.js's `[Ability] "X" resolves:
  // <raw>` is the E5 half-resolution again. Spells already refuse whole
  // (compiledSpellEffects is all-or-nothing) and triggers already refuse whole
  // (the rule-9 guard); the compiled-ABILITY rung was the one that did not.
  //
  // Measured in the shipped decks, all four half-resolving today:
  //   Hoard-Smelter Dragon  "Destroy target artifact. This creature gets +X/+0
  //                          …"          -> destroyed it, Dragon's power UNCHANGED
  //   Deathrite Shaman {B}  "Exile target instant or sorcery card from a
  //                          graveyard. Each opponent loses 2 life."
  //                                      -> drained, exiled nothing
  //   Deathrite Shaman {G}  same shape   -> gained life, exiled nothing
  //   Tasha, the Witch Queen +1          -> drew, exiled nothing
  //
  // Hoard-Smelter is 0.6.3 H6's own regression: before H6 the item carried no
  // target, so this emitted [] and the whole clause reached the enactor. H6
  // supplied the target and turned a clean hand-off into a half-effect.
  if ((ability?.effects || []).some(e => e.kind === 'unparsed')) {
    return [];
  }
  if ((ability?.effects || []).some(e => e.kind === 'tokenCopyOfExiledCost') && ctx.costPaid?.exiled?.length !== 1) return [];

  // 0.7.19 — an UNRESOLVABLE X refuses the WHOLE list, before anything emits.
  // The same rule the unparsed-sibling guard above states, one field deeper:
  // Hoard-Smelter's destroy must not land while its +X/+0 is dropped, and a
  // draw amount of 'X' must never reach DRAW_CARDS as NaN. A resolvable X of
  // ZERO passes — the emitters log the deliberate nothing themselves, so
  // "did nothing on purpose" never reads as "unread". The nested `then`
  // lists are scanned too, so a conditional cannot smuggle one past.
  {
    const unresolvableX = (list) => (list || []).some(e =>
      // EDHREC cluster 139 — a casualty count is read from the ledger as it
      // applies (COUNT_SIZED); there is no ledger to read yet.
      (xFromOf(e) && !CASUALTY_X_KINDS.has(xFromOf(e).kind) && resolveXAmount(xFromOf(e), xctxFor(e)) === null) ||
      (e.kind==='mana' && e.variable && !e.xFrom && !e.counterType) ||
      // A self-shuffle claimed for a card the clause does not name is a claim
      // the emitter cannot keep — refuse whole rather than dropping it.
      (e.kind === 'shuffleSelfIntoLibrary' &&
        !(/^this card$/i.test(e.nameRef || '') ||
          (sourceCard?.name && String(e.nameRef || '').toLowerCase() === String(sourceCard.name).toLowerCase()))) ||
      unresolvableX(e.then));
    if (unresolvableX(ability?.effects)) return [];
  }
  // EDHREC — an EVENT-sized amount ("that much life") with no event to read
  // it from refuses the WHOLE list, the X rule one step up: a probe or a
  // rung that was not handed the gain or the loss must not emit the other
  // half of the sentence.
  if ((ability?.effects || []).some(e => e.amount === 'thatMuch') && !(eventAmount() > 0)) return [];

  // 0.6.0 E9b — the reveal-top-and-route trio is ONE deterministic action
  // (Coiling Oracle): reveal, land → battlefield, else → hand. Recognised
  // whole here so it can emit INLINE — no decision, no rung needed.
  const route = revealRouteShape(ability?.effects);
  if (route) {
    return [{ type: 'REVEAL_TOP_ROUTE', controller, ...route }];
  }

  /**
   * 0.4.3 Z7 — the mana value of the atom's referenced permanent, or null.
   *
   * Null is a real answer meaning "not knowable here", and every caller must
   * treat it as "emit nothing" rather than falling back to 0. A zero here is
   * not a smaller version of the right answer: Feed the Swarm charging 0 life
   * is free removal, which is the exact deal 0.4.2 Y9 spent a milestone
   * removing from five cards.
   */
  const mvOfTarget = (e) => {
    if (e.amountRef !== 'targetMv') return null;
    if (!state || !targetId) return null;
    // EDHREC — the target may be a SPELL on the stack (Imp's Mischief).
    const found = allOf(state, 'Battlefield').find(c => c.instanceId === targetId) ||
      (state.stack || []).find(s => s.instanceId === targetId)?.card;
    if (!found) return null;
    const mv = found.cmc ?? found.manaValue ?? found.convertedManaCost;
    return typeof mv === 'number' && Number.isFinite(mv) ? mv : null;
  };

  // 0.8.4 S18 — a player with protection from everything can't be targeted
  // (CR 702.16h). Two players: "target opponent" is the one opponent, and
  // an atom printed with that phrase aims at nobody while they are
  // protected — refused out loud, so a drain that did nothing is not
  // mistaken for a drain nobody understood. "Target player" atoms this
  // engine aims at the opponent by default are treated the same; the
  // caster re-aiming at themself is a session this engine does not hold.
  const refusedByProtection = (e) => {
    if (!state || !e || e.kind === 'conditional') return false;
    const raw = String(e.raw || '');
    const aimsOpponent = /\btarget opponent\b/i.test(raw) ||
      (/\btarget player\b/i.test(raw) && e.who === 'opponent');
    if (!aimsOpponent) return false;
    // Step 3D — the aimed seat is the chosen one, else the sole live
    // opponent; a choice still to be made is checked as it is made (the
    // CHOOSE_PLAYER's `among` never offers a protected seat).
    const aimed = ctx.chosenSeat ? [ctx.chosenSeat] : othersOf();
    if (aimed.length !== 1 || !isPlayerProtected(state, aimed[0])) return false;
    out.push({
      type: 'LOG_MESSAGE',
      message: `${sourceCard?.name || 'This ability'}: ${labelFor(aimed[0])} has protection from everything and can't be targeted — no effect.`
    });
    return true;
  };

  const emitOne = (e, idx, effects) => {
    if (refusedByProtection(e)) return;
    switch (e.kind) {
      // 0.3.3 U4 — board conditionals. Evaluated HERE because this is the
      // moment of resolution and `state` is the board as it stands; a
      // condition checked any earlier would read a stale board.
      //
      // Without state (the coverage probe, unit tests of the pure parse) the
      // condition cannot be evaluated, so it emits nothing. Silence is the
      // safe answer: guessing "true" would fire Dwynen's Elite's token with no
      // other Elf in play.
      case 'conditional':
        if (!state) break; // condition unknowable — say nothing
        // 0.8.4 S18 — "create a token that's a copy of enchanted artifact.
        // THEN if you control eight or more artifacts with the same name as
        // one another, you win the game" (Mechanized Production): a
        // conditional printed AFTER a mint in the same ability counts the
        // token the mint just made. `state` here is the board before any
        // of this ability's mutations apply, so the check is handed to the
        // applier as a CONDITIONAL it evaluates live, with the consequence
        // computed now (the consequence itself reads nothing the mint
        // changes). Every other conditional stays as it was — read here.
        if (idx > 0 && effects.slice(0, idx).some(a => MINT_ATOM_KINDS.includes(a.kind))) {
          const thenMuts = toMutations({ effects: e.then || [] }, ctx);
          if (thenMuts.length > 0) {
            out.push({
              type: 'CONDITIONAL', condition: e.condition, controller,
              sourceCardId: sourceCard?.instanceId ?? null, sourceName: sourceCard?.name ?? null,
              then: thenMuts
            });
          }
          break;
        }
        if (evaluateCondition(state, e.condition, controller, sourceCard)) {
          emit(e.then || []);
        } else if (e.otherwise?.length) {
          // EDHREC cluster 144 — "Otherwise, …" (Cosmos Elixir).
          emit(e.otherwise);
        } else {
          // A condition that is KNOWN FALSE must not look the same as text we
          // could not read. Emitting nothing at all would leave the ability
          // with zero mutations, which every rung reads as "fall through to
          // the enactor" — and the enactor, not knowing the condition failed,
          // would happily create the token anyway. This log line is what makes
          // "deliberately did nothing" distinguishable from "did not
          // understand".
          out.push({
            type: 'LOG_MESSAGE',
            message: `${sourceCard?.name || 'This ability'}: condition not met (${conditionDescription(e.condition)}) — no effect.`
          });
        }
        break;
      case 'opponentsDrawThenSelf': {
        if(!state)break;
        const subjects=apnapOrder(state).filter(side=>side!==controller).map(side=>({controller:side,draws:state.drawsThisTurn?.[side]||0}));
        out.push(...subjects.map(({controller:side})=>({type:'DRAW_CARDS',controller:side,amount:1})),
          {type:'DRAW_FOR_OPPONENTS_WHO_DREW',controller,subjects});
        break;
      }
      // EDHREC cluster 66 — Sea Gate Restoration's flag (engine/handSize.js).
      case 'noMaxHandSize': {
        out.push({ type: 'SET_NO_MAX_HAND_SIZE', controller });
        break;
      }
      case 'draw': {
        if(e.optional&&Number.isFinite(e.amount)&&!canChooseDraw(state,controller,e.amount))break;
        // EDHREC cluster 140 — Nasty End: "If the sacrificed creature was
        // legendary, draw three cards instead", read off the paid record.
        if (Number.isFinite(e.legendaryInstead) && (ctx.costPaid?.sacrificed || []).some(r => r.legendary)) {
          out.push({ type: 'DRAW_CARDS', controller, amount: e.legendaryInstead });
          break;
        }
        // EDHREC cluster 108 — "draw that many cards" (Terrasymbiosis): the
        // counters the trigger's event placed, carried in the context; no
        // number means nothing is drawn rather than a guess.
        // EDHREC cluster 141 — any event's amount (Vilis's life, Body of
        // Knowledge's damage, Cold-Eyed Selkie's combat damage), read by
        // engine/eventAmount.js; the counters' `amount` for older callers.
        if (e.amount === 'thatMany') {
          const n = Number.isFinite(ctx.eventAmount) ? ctx.eventAmount : Number.isFinite(ctx.amount) ? ctx.amount : Number.isFinite(ctx.payload?.amount) ? ctx.payload.amount : null;
          if (n === null || n <= 0) break;
          out.push({ type: 'DRAW_CARDS', controller, amount: n });
          break;
        }
        // EDHREC cluster 66 — "the number of cards in your hand plus one"
        // (Sea Gate Restoration): the controller's hand as it stands when the
        // spell resolves, which no longer holds the spell.
        if (e.variable === 'handPlusOne') {
          if (!state) break;
          out.push({ type: 'DRAW_CARDS', controller, amount: (state[zoneKey(asSeat(controller, 'ai'), 'Hand')] || []).length + 1 });
          break;
        }
        // 0.6.0 E3 — "the greatest mana value among artifacts you control"
        // (One with the Machine), the mana-value sibling of greatestPower.
        if (e.variable === 'greatestArtifactMv') {
          if (!state) break;
          const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
          const best = (state[fieldKey] || [])
            .filter(c => String(c.typeLine || '').toLowerCase().includes('artifact'))
            .reduce((n, c) => Math.max(n, c.cmc || 0), 0);
          // EDHREC cluster 137 — no artifact is a deliberate nothing, logged.
          if (best > 0) out.push({ type: 'DRAW_CARDS', controller, amount: best });
          else logX0();
          break;
        }
        // 0.7.19 — "draw cards equal to ITS power" (Prime Speaker Zegana):
        // the SOURCE's live power, read off the battlefield copy so counters
        // just seeded on entry are counted. Power 0 is a deliberate nothing,
        // logged so it cannot read as unread text.
        if (e.variable === 'selfPower') {
          const n = resolveXAmount({ kind: 'selfPower' }, xctx);
          if (n === null) break;
          if (n === 0) { logX0(); break; }
          out.push({ type: 'DRAW_CARDS', controller, amount: n });
          break;
        }
        // 0.3.4 V5: "cards equal to the greatest power among X you control" is
        // a board read, so it needs state and emits nothing without it.
        if (e.variable === 'greatestPower' || e.variable === 'greatestToughness') {
          if (!state) break;
          const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
          const matching = (state[fieldKey] || []).filter(c => {
            if (c.phasedOut) return false;
            const tl = String(c.typeLine || '').toLowerCase();
            if (!tl.includes('creature')) return false;
            if (!e.filter) return true;
            const neg = e.filter.match(/^non-?(.+)$/);
            return neg ? !tl.includes(neg[1].toLowerCase()) : tl.includes(e.filter);
          });
          // EDHREC cluster 106 — the toughness sibling (Last March of the Ents).
          const stat = e.variable === 'greatestToughness' ? 'toughness' : 'power';
          const best = matching.reduce((n, c) => Math.max(n, effectiveStats(state, c)[stat] || 0), 0);
          if (best > 0) out.push({ type: 'DRAW_CARDS', controller, amount: best });
          break;
        }
        // 0.7.19 — a bare amount of 'X' is the SPELL's own X, read off the
        // stack card (Blue Sun's Zenith). Resolved to a NUMBER before any
        // mutation exists — the pre-scan already refused an unknowable X, and
        // the finite guard below is the same one the damage case has had
        // since 0.6.2: 'X' must never reach DRAW_CARDS.
        let amount = e.amount;
        if (amount === 'X') {
          // EDHREC cluster 137 — a unit when COUNT_SIZED sizes it as it applies.
          amount = e.xUnit ? 1 : resolveXAmount(xFromOf(e), xctx);
          if (amount === null) break;
          if (amount === 0) { logX0(); break; }
        }
        if (!Number.isFinite(Number(amount))) break;
        // The applier reads `controller` here, not `target` (mutations.js:398)
        if (e.who === 'each') {
          // Step 3D — every live seat, the caster included (CR 102.1–102.3),
          // in APNAP order; "you and target opponent" is the caster plus the
          // chosen seat.
          const seats = seatsFor(e, { who: 'each', scope: e.scope || 'all' }, 'draw');
          if (!seats) break;
          seats.forEach(s => out.push({ type: 'DRAW_CARDS', controller: s, amount }));
        } else if (e.who === 'subjectController') {
          const side=sideFor(e);if(side)out.push({type:'DRAW_CARDS',controller:side,amount});
        } else if (e.who === 'target') {
          // No targeting UI for players yet — the seat the rung chose when it
          // supplied one, else the controller, which is what a "target player
          // draws" ability is nearly always aimed at when its controller chose
          // to activate it for value.
          out.push({ type: 'DRAW_CARDS', controller: ctx.chosenSeat || controller, amount });
        } else if (e.who === 'opponent') {
          const seats = seatsFor(e, e, e.gift ? 'gift' : 'draw');
          if (!seats) break;
          seats.forEach(s => out.push({ type: 'DRAW_CARDS', controller: s, amount }));
        } else {
          out.push({ type: 'DRAW_CARDS', controller, amount });
        }
        break;
      }
      case 'tokenGroup':
        out.push(...toMutations({ effects: e.tokens }, ctx));
        break;
      case 'returnAllArtifacts':
        out.push({ type: 'RETURN_ALL_GRAVEYARD', controller, cardType: 'artifact', haste: !!e.haste });
        break;
      case 'returnAllGraveyard': {
        // EDHREC cluster 64 — the X cap is the spell's X as it was cast.
        const cap = e.maxManaValue === 'X' ? Math.max(0, Number(ctx.xValue ?? sourceCard?.xValue) || 0) : e.maxManaValue;
        out.push({type:'RETURN_ALL_GRAVEYARD',controller,cardType:e.cardType,from:e.from,tapped:!!e.tapped,
          ...(e.each ? { each: true } : {}), ...(e.colors ? { colors: e.colors } : {}),
          ...(Number.isFinite(cap) ? { maxManaValue: cap } : {}), ...(e.diedThisTurn ? { diedThisTurn: true } : {}),
          ...(e.departure ? { departure: e.departure } : {}), sourceName: sourceCard?.name || null});
        break;
      }
      case 'livingDeath':
        out.push({ type: 'LIVING_DEATH', controller, sourceName: sourceCard?.name || null });
        break;
      case 'opponentKeywordLoss':
      case 'opponentIndestructibleLoss': {
        const statics = computeStatics(state);
        const ids = opponentsOf(state, controller).flatMap(side => (state[zoneKey(side, 'Battlefield')] || [])
          .filter(c => !c.phasedOut && (e.kind==='opponentKeywordLoss' || !/\bland\b/i.test(effectiveTypeLine(c, statics)))).map(c => c.instanceId));
        out.push({ type: 'REMOVE_KEYWORDS_TEMP', cardIds: ids, keywords: e.keywords || ['indestructible'] });
        break;
      }
      case 'subjectOwnerManaLoss': {
        const subject = ctx.subjectLastKnown || allOf(state, 'Battlefield').find(c => c.instanceId === ctx.subject?.instanceId) || ctx.subject;
        const owner = ctx.subject?.owner;
        if (owner && !isEliminated(state, owner)) out.push({ type: 'CHANGE_LIFE', target: owner,
          amount: -spellManaValue({ ...subject, xValue: 0 }) });
        break;
      }
      case 'otherAttackersLifeLoss': {
        const map = computeStatics(state);
        const amount = allOf(state, 'Battlefield').filter(c => !c.phasedOut && c.attacking &&
          c.instanceId !== sourceCard?.instanceId && /\bcreature\b/i.test(effectiveTypeLine(c, map))).length;
        for (const side of opponentsOf(state, controller)) out.push({ type: 'CHANGE_LIFE', target: side, amount: -amount });
        break;
      }
      case 'drawPerSmallerOpponent': {
        const map = computeStatics(state);
        const count = side => (state[zoneKey(side, 'Battlefield')] || [])
          .filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, map))).length;
        const own = count(controller);
        out.push({ type: 'DRAW_CARDS', controller, amount: e.amount * opponentsOf(state, controller).filter(side => count(side) < own).length });
        break;
      }
      case 'returnAuraAfterHostDies': {
        const aura = allOf(state, 'Graveyard').find(c => c.instanceId === sourceCard?.instanceId);
        if (aura) out.push({ type: 'MOVE_CARD', cardId: aura.instanceId, to: 'hand' });
        break;
      }
      case 'subjectControllerLifeLoss':
        if (ctx.subjectController && !isEliminated(state, ctx.subjectController)) {
          out.push({ type: 'CHANGE_LIFE', target: ctx.subjectController, amount: -e.amount });
        }
        break;
      case 'life': {
        // 0.4.3 Z7 — an amount read off the TARGET (Feed the Swarm's "life
        // equal to that permanent's mana value") rather than printed.
        //
        // The 0.4.2 Y10 rule, which cost a shipped NaN life total, applies at
        // full force: resolve to a NUMBER first, and if it cannot be resolved
        // emit NOTHING. `playerLife - "X"` is NaN and Math.max(0, NaN) is NaN
        // too, so a bad amount does not fail loudly — it silently destroys the
        // life total. Silence is the safe answer; the card falls to the
        // enactor whole.
        // 0.7.19 — the AUDIENCE is resolved first, because a count scoped to
        // "their graveyard" is sized by whoever the atom addresses, and there
        // is no amount to compute until that player is known.
        // Step 3D — the LIST of seats the atom addresses (every live opponent,
        // the chosen one, the defending one — or the caster), each sized by
        // its OWN board when the amount is scoped to "their" side.
        // EDHREC cluster 141 — "you and that player each gain": the event's
        // defender beside the controller.
        const sides = e.who === 'selfAndDamaged'
          ? [controller, ctx.defender ?? ctx.damaged].filter((seat, i, all) => seat && all.indexOf(seat) === i && (!state || !isEliminated(state, seat)))
          : e.who === 'opponent' ? seatsFor(e, e, 'drain') : [sideFor(e)];
        if (!sides || !sides[0]) break;
        const amountFor = (side) => {
          let amount = e.amount;
          if (amount === 'X') {
            // 0.7.20 ZF — the spell's own X, off the stack item (the draw
            // case's 0.7.19 rule, one atom over). The pre-scan refused the
            // list if it is not there; re-checked because a NaN life total
            // costs a game.
            const n = resolveXAmount({ kind: 'spellX' }, { ...xctxFor(e), subjectSide: side });
            if (n === null) return null;
            amount = (e.sign ?? 1) * n + 0;
          } else if (amount === 'thatMuch') {
            // EDHREC — the event's amount (the gain or the loss that fired
            // this trigger). The pre-scan has refused the list when there is
            // none; re-checked because a NaN life total costs a game.
            const n = eventAmount();
            if (!(n > 0)) return null;
            amount = (e.sign ?? 1) * n + 0;
          } else if (e.xFrom) {
            // 0.7.19 — sized by a board count or by the source's power. The
            // pre-scan above has already refused the whole ability if this is
            // unresolvable, so a null here would be a contradiction; it is
            // re-checked anyway because a refusal costs nothing and a NaN
            // life total costs a game (0.4.2 Y10).
            const n = e.xUnit ? 1 : resolveXAmount(e.xFrom, { ...xctxFor(e), subjectSide: side });
            if (n === null) return null;
            // A resolved ZERO is emitted rather than skipped: it is a real
            // answer, not a refusal, and the applier ignores a zero amount,
            // so the mutation is a true no-op. Anyone tempted to "fix" that
            // guard in mutations.js should know this line leans on it.
            amount = (e.sign ?? 1) * (e.per ?? 1) * n + 0;
          } else if (e.amountRef) {
            const mv = mvOfTarget(e);
            if (mv === null) return null;
            // `+ 0` normalises -0, which JS produces for -1 * 0 and which
            // reads as "loses -0 life" in a game log.
            amount = (e.sign ?? 1) * mv + 0;
          }
          return (typeof amount === 'number' && Number.isFinite(amount)) ? amount : null;
        };
        for (const side of sides) {
          const amount = amountFor(side);
          if (amount === null) break;
          out.push({ type: 'CHANGE_LIFE', target: side, amount });
        }
        break;
      }
      // EDHREC cluster 152 — "It becomes a Vampire in addition to its other
      // types" after a control change (Captivating Vampire): the permanent
      // the change just took, on its new controller's side.
      case 'addTypeIt': {
        const take = [...out].reverse().find(m => m.type === 'GAIN_CONTROL');
        if (take) out.push({ type: 'ADD_PERMANENT_TYPES', controller: take.controller, types: e.types, cardIds: [take.cardId] });
        break;
      }
      // Alexios and Coveted Jewel: the event's player takes this permanent
      // (untapped, with a counter, when printed).
      case 'passSelf': {
        const home = sourceCard?.originalCard || sourceCard;
        if (e.selfName && !namesCard(e.selfName, home)) break;
        const side = sideFor({ who: 'subjectController' });
        const live = state && home?.instanceId ? findPermanent(state, home.instanceId) : null;
        if (!side || !live) break;
        out.push({ type: 'GAIN_CONTROL', cardId: live.card.instanceId, controller: side, ...(e.untap ? { untap: true } : {}) });
        if (e.counterType) out.push({ type: 'ADD_COUNTER', cardId: live.card.instanceId, counterType: e.counterType, amount: 1 });
        break;
      }
      // Humble Defector: the target opponent takes this permanent.
      case 'donateSelf': {
        const self = sourceCard?.originalCard?.instanceId || sourceCard?.instanceId;
        if (!state || !self || !targetId || !opponentsOf(state, controller).includes(targetId) ||
            !legalPlayerTargets(state, controller).includes(targetId)) break;
        out.push({ type: 'GAIN_CONTROL', cardId: self, controller: targetId });
        break;
      }
      // Homeward Path: every creature back to its owner.
      case 'homeward': {
        if (!state) break;
        const statics = computeStatics(state);
        for (const seat of seatsOf(state)) for (const c of state[zoneKey(seat, 'Battlefield')] || []) {
          const owner = ownerOf(c, seat);
          if (c.phasedOut || owner === seat || !/\bcreature\b/i.test(effectiveTypeLine(c, statics)) || isEliminated(state, owner)) continue;
          out.push({ type: 'GAIN_CONTROL', cardId: c.instanceId, controller: owner });
        }
        break;
      }
      // Insurrection: every creature untapped, taken until end of turn,
      // hasty — the caster's own untapped and hasty in place.
      case 'threatenAll': {
        if (!state) break;
        const statics = computeStatics(state);
        const mine = asSeat(controller, 'ai');
        for (const seat of seatsOf(state)) for (const c of state[zoneKey(seat, 'Battlefield')] || []) {
          if (c.phasedOut || !/\bcreature\b/i.test(effectiveTypeLine(c, statics))) continue;
          if (seat === mine) {
            out.push({ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: false });
            out.push({ type: 'GRANT_TEMP', cardIds: [c.instanceId], flags: ['haste'] });
          } else out.push({ type: 'GAIN_CONTROL', cardId: c.instanceId, controller: mine, duration: 'endOfTurn', untap: true, haste: true });
        }
        break;
      }
      // Bronze Bombshell: its controller (a player other than its owner)
      // sacrifices it; if they do, it deals the damage to them.
      case 'sacrificeSelfThenDamage': {
        const snapshot = sourceCard?.originalCard || sourceCard;
        const live = state && snapshot ? findPermanent(state, snapshot.instanceId) : null;
        if (!live || live.seat !== asSeat(controller, 'ai') || (live.card.enteredAt ?? null) !== (snapshot.enteredAt ?? null)) {
          out.push({ type: 'LOG_MESSAGE', message: `"${snapshot?.name || 'It'}": ${labelFor(asSeat(controller, 'ai'))} no longer controls it — nothing is sacrificed.` });
          break;
        }
        out.push({ type: 'MOVE_CARD', cardId: live.card.instanceId, to: 'graveyard', sacrifice: true });
        out.push({ type: 'CHANGE_LIFE', target: live.seat, amount: -e.amount, isDamage: true, sourceCard: live.card, sourceSide: live.seat });
        break;
      }
      // Gilded Drake: the exchange with the chosen creature, or no exchange
      // and the Drake is sacrificed.
      case 'exchangeSelfWithTarget': {
        const self = sourceCard?.originalCard?.instanceId || sourceCard?.instanceId;
        const mineNow = state && self ? findPermanent(state, self) : null;
        const other = state && targetId ? findPermanent(state, targetId) : null;
        if (mineNow && other && other.seat !== mineNow.seat && /\bcreature\b/i.test(effectiveTypeLine(other.card, computeStatics(state)))) {
          out.push({ type: 'EXCHANGE_CONTROL', cardIds: [self, targetId] });
        } else if (mineNow) {
          out.push({ type: 'LOG_MESSAGE', message: `"${mineNow.card.name}": no exchange is made — it is sacrificed.` });
          out.push({ type: 'MOVE_CARD', cardId: self, to: 'graveyard', sacrifice: true });
        }
        break;
      }
      // EDHREC cluster 151 — Old Stickfingers' reveal, sized by the spell's X.
      case 'revealUntilCount': {
        const n = e.amount === 'X' ? resolveXAmount(e.xFrom, xctx) : e.amount;
        if (!Number.isFinite(n)) break;
        if (n === 0) { logX0(); break; }
        out.push({ type: 'REVEAL_UNTIL_COUNT', controller, matchType: e.matchType, amount: n });
        break;
      }
      // EDHREC cluster 149 — "that player's life total becomes N" (Master of
      // Cruelties): the difference, gained or lost (CR 119.5), read as it
      // resolves; a total already at N changes nothing.
      case 'setLife': {
        if (!state) break;
        const sides = seatsFor(e, e, 'drain');
        if (!sides) break;
        for (const side of sides) {
          const life = Number(state[zoneKey(asSeat(side, 'ai'), 'Life')]);
          if (!Number.isFinite(life) || life === e.value) continue;
          out.push({ type: 'CHANGE_LIFE', target: side, amount: e.value - life + 0 });
        }
        break;
      }
      // Soulgorger Orgg — all but one life, and the amount lost remembered on
      // THIS object for its leaves-the-battlefield half (CR 607.2a: the two
      // abilities are linked). Nothing lost is remembered as nothing.
      case 'loseAllButOne': {
        if (!state) break;
        const life = Number(state[zoneKey(asSeat(controller, 'ai'), 'Life')]);
        const lost = Number.isFinite(life) ? Math.max(0, life - 1) : 0;
        if (lost > 0) out.push({ type: 'CHANGE_LIFE', target: controller, amount: -lost });
        if (sourceCard?.instanceId) out.push({ type: 'REMEMBER_ENTRY_LIFE_LOSS', cardId: sourceCard.instanceId, enteredAt: sourceCard.enteredAt ?? null, amount: lost });
        break;
      }
      case 'gainEntryLifeLoss': {
        const n = Math.max(0, Number(sourceCard?.entryLifeLost) || 0);
        if (n > 0) out.push({ type: 'CHANGE_LIFE', target: controller, amount: n });
        else out.push({ type: 'LOG_MESSAGE', message: `"${sourceCard?.name || 'This creature'}": no life was lost when it entered — nothing is gained.` });
        break;
      }
      case 'noCombatDamage':
        if (sourceCard?.instanceId) out.push({ type: 'NO_COMBAT_DAMAGE', cardId: sourceCard.instanceId, enteredAt: sourceCard.enteredAt ?? null });
        break;

      // 0.3.3 U2. Who discards is resolved here, exactly as `draw` does.
      case 'discard': {
        // Step 3D — "each player" is every live seat, the caster included;
        // "each opponent" / "target opponent" / "that player" the seats the
        // scope names.
        const seats = e.who === 'each' ? seatsFor(e, { who: 'each', scope: e.scope || 'all' }, 'discard')
          : e.who === 'opponent' ? seatsFor(e, e, 'discard')
            : [controller];
        if (!seats) break;
        seats.forEach(s => out.push({ type: 'DISCARD', controller: s, amount: e.amount }));
        // EDHREC cluster 146 — the rest of a rummage's ability follows the discard.
        if (e.rummage && seats.length === 1 && rummageMark === null) rummageMark = { from: out.length, side: seats[0] };
        break;
      }

      // 0.7.1 Q10 — "You draw a card for each card discarded this way."
      // Counted from the board BEFORE the discard resolves, which is sound
      // here and only here: "each other player" discards ONE card, so the
      // count is the number of live opponents holding a card (Syphon Mind —
      // step 3D; one opponent, one card, at two seats). Without `state` there
      // is no count to read, and an amount nobody can compute must not
      // become a mutation.
      case 'drawPerDiscarded': {
        if (!state) break;
        const discarding = othersOf().filter(s => (state[zoneKey(s, 'Hand')] || []).length > 0);
        if (discarding.length === 0) break;
        out.push({ type: 'DRAW_CARDS', controller, amount: discarding.length });
        break;
      }

      // 0.7.20 ZB — the count is decided by the applier, AFTER the discards
      // in the same list have happened (or, for the player's picker, after
      // the request completes). Emitting a DRAW_CARDS with a number here
      // would be the LLM's mistake all over again.
      case 'drawPerDiscardedType':
        out.push({ type: 'DRAW_PER_DISCARDED_TYPES', controller, sourceName: sourceCard?.name || null });
        break;

      // 0.7.20 ZD — this turn's land allowance goes up; the gates read it.
      case 'extraLandDrop':
        out.push({ type: 'EXTRA_LAND_DROP', controller, amount: e.amount || 1 });
        break;

      // 0.7.20 ZF — sized by the life THIS list has already taken from the
      // other seats: the CHANGE_LIFE mutations emitted before this atom, for
      // an opponent, with a negative amount. Nothing lost means nothing
      // gained, and that is emitted as a zero (a real answer, like `life`).
      // Step 3D (§0.4 R13) — ONE gain, the SUM over every opponent's loss as
      // it will be RECORDED (`recordedLossOf`): Exsanguinate at four seats is
      // three losses and one gain of their total, and an opponent whose loss
      // does not happen contributes nothing.
      case 'gainLifeLostThisWay': {
        const lost = out
          .filter(m => m.type === 'CHANGE_LIFE' && asSeat(m.target, 'player') !== seat && m.amount < 0)
          .reduce((n, m) => n + recordedLossOf(m), 0);
        out.push({ type: 'CHANGE_LIFE', target: controller, amount: lost });
        break;
      }

      case 'shuffle':
        out.push({ type: 'SHUFFLE_LIBRARY', controller });
        break;

      case 'exileZone': {
        // 0.7.13 — the symbolic 'opponent' is resolved HERE, so every emitted
        // mutation carries a concrete seat and neither the applier nor the
        // enactor validator ever sees a side it has to interpret. Step 3D —
        // "target player's graveyard" is the CHOSEN seat's (the sole
        // opponent's at two seats; the AI policy's, or a parked choice, wider).
        let side = e.side || 'both';
        if (e.side === 'opponent') {
          const seats = seatsFor(e, { who: 'opponent', scope: e.scope || 'target' }, 'exileGraveyard');
          if (!seats) break;
          side = seats.length === 1 ? seats[0] : seats;
        }
        out.push({ type: 'EXILE_ZONE', zone: e.zone, side });
        break;
      }

      // 0.3.4 V4 — mass grants and pumps. The set of affected permanents is a
      // board read, so like conditionals these need state; without it they
      // emit nothing rather than guessing at an empty board.
      case 'grantAttacking':
        out.push({type:'GRANT_ATTACKING',flags:e.keywords});
        break;
      // EDHREC cluster 63 — battle cry: each OTHER attacking creature of the
      // controller's gets +1/+0 until end of turn.
      case 'battleCryPump': {
        if (!state) break;
        const ids = (state[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || [])
          .filter(c => c.attacking && !c.phasedOut && c.instanceId !== sourceCard?.instanceId).map(c => c.instanceId);
        if (ids.length) out.push({ type: 'GRANT_TEMP', cardIds: ids, tempPower: 1, tempToughness: 0 });
        break;
      }
      // EDHREC cluster 63 — "it gets +N/+M until end of turn for each other
      // attacking <Type>" / "… that shares a creature type with it": the
      // subject is the attacking creature the event named (the source's own
      // attack, or the creature Shared Animosity watched).
      case 'attackingCountPump': {
        if (!state) break;
        const subject = ctx.subject || sourceCard;
        if (!subject) break;
        const staticsMap = computeStatics(state);
        const own = (state[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || []).filter(c => c.attacking && !c.phasedOut && c.instanceId !== subject.instanceId);
        const subjectTypes = creatureTypeNames(subject, staticsMap);
        const count = own.filter(c => e.shared ? creatureTypeNames(c, staticsMap).some(t => subjectTypes.includes(t)) : creatureTypeNames(c, staticsMap).includes(e.subtype)).length;
        if (count > 0) out.push({ type: 'GRANT_TEMP', cardIds: [subject.instanceId], tempPower: e.power * count, tempToughness: e.toughness * count });
        else out.push({ type: 'LOG_MESSAGE', message: `"${sourceCard?.name || 'The trigger'}": no other attacking ${e.shared ? 'creature shares a type with' : e.subtype + ' beside'} "${subject.name}".` });
        break;
      }
      // EDHREC cluster 63 — Reconnaissance.
      case 'removeFromCombat':
        if (!targetId) break;
        out.push({ type: 'REMOVE_FROM_COMBAT', cardId: targetId });
        if (e.untap) out.push({ type: 'TAP_UNTAP_CARD', cardId: targetId, tapped: false });
        break;
      // EDHREC cluster 61 — the additional combat phase, granted where it is
      // resolved (the applier reads the phase); and Combat Celebrant's exert.
      case 'extraCombat':
        out.push({ type: 'ADD_COMBAT_PHASE', after: e.after, main: !!e.main, untapAtCombat: e.untapAtCombat || null,
          sourceName: sourceCard?.name || null, controller: asSeat(controller, 'ai') });
        break;
      // EDHREC cluster 124 — ninjutsu's entry: the card, if it is still in
      // its owner's hand (or, for commander ninjutsu, the command zone),
      // enters tapped and attacking whom the returned creature attacked.
      case 'ninjutsu': {
        const returned = (ctx.costPaid?.returned || [])[0] || null;
        if (!sourceCard?.instanceId) break;
        out.push({ type: 'NINJUTSU_ENTER', cardId: sourceCard.instanceId, controller: asSeat(controller, 'ai'),
          defender: returned?.defender || null, walkerId: returned?.walkerId || null, sourceName: sourceCard.name,
          ...(e.commanderNinjutsu ? { commanderNinjutsu: true } : {}) });
        break;
      }
      // EDHREC cluster 123 — poison counters to the addressed seats.
      case 'poison': {
        const seats = seatsFor(e, e, 'poison');
        if (!seats) break;
        seats.forEach(s => out.push({ type: 'ADD_PLAYER_COUNTER', target: s, counterType: 'poison', amount: e.amount || 1 }));
        break;
      }
      // Vraska's −9: up to nine, for the targeted player (a probe with no
      // seat reads the sole opponent).
      case 'poisonToNine': {
        const seat = state && seatsOf(state).includes(targetId) ? targetId : (othersOf()[0] || null);
        if (!seat) break;
        const has = Number(state?.playerCounters?.[seat]?.poison) || 0;
        if (has < 9) out.push({ type: 'ADD_PLAYER_COUNTER', target: seat, counterType: 'poison', amount: 9 - has });
        else out.push({ type: 'LOG_MESSAGE', message: `"${sourceCard?.name || 'The ability'}": ${labelFor(seat)} already has nine or more poison counters.` });
        break;
      }
      // EDHREC cluster 122 — the extra turn, queued by the applier; "target
      // player" is the seat the cast or activation named (a probe with no
      // seat reads the controller, as "target player draws" does).
      case 'extraTurn': {
        const self = asSeat(controller, 'ai');
        const seat = e.who === 'target' ? (state && seatsOf(state).includes(targetId) ? targetId : (ctx.chosenSeat || self)) : self;
        out.push({ type: 'ADD_EXTRA_TURN', seat, count: e.count || 1, controller: self, sourceName: sourceCard?.name || null,
          ...(e.loseAtEndStep ? { loseAtEndStep: true } : {}), ...(e.skipUntap ? { skipUntap: true } : {}) });
        break;
      }
      case 'exertSelf':
        if (sourceCard?.instanceId) out.push({ type: 'EXERT_CARD', cardId: sourceCard.instanceId });
        break;
      case 'massGrant':
      case 'massPump': {
        if (!state) break;
        if (e.targetPlayer && !seatsOf(state).includes(targetId)) break;
        const fieldKey = zoneKey(e.targetPlayer ? targetId : asSeat(controller, 'ai'), 'Battlefield');
        const wantCreature = e.kind === 'massPump' || e.scope !== 'permanent';
        const statics = computeStatics(state);
        // EDHREC — the opponents' form reaches every other live seat's field.
        // EDHREC — "each creature" (The Meathook Massacre) is every seat's field.
        const pool = e.audience === 'opponents'
          ? othersOf().flatMap(s => state[zoneKey(s, 'Battlefield')] || [])
          : e.audience === 'all'
            ? seatsOf(state).flatMap(s => state[zoneKey(s, 'Battlefield')] || [])
            : (state[fieldKey] || []);
        const ids = pool.filter(c => {
          if (c.phasedOut) return false;
          const tl = effectiveTypeLine(c,statics).toLowerCase();
          if (wantCreature && !tl.includes('creature')) return false;
          // EDHREC cluster 105 — "creatures WITHOUT flying".
          if (e.without && hasKeywordWithStatics(c, e.without, statics)) return false;
          if (e.minPower != null && effectiveStats(state,c).power < e.minPower) return false;
          // EDHREC — a subtype list (Valley Floodcaller): any one of them,
          // each plural read as its singular type word.
          if (e.subtypes) return e.subtypes.some(t => new RegExp(`\\b${singularTypeWord(t)}\\b`, 'i').test(tl));
          if (!e.filter) return true;
          if (e.filter === 'attacking') return !!c.attacking;
          // "Non-Human creatures you control" and friends. EDHREC cluster 137 —
          // a creature type through the catalog, so a Changeling is a
          // Vampire and "each non-Vampire creature" spares it (CR 702.73a).
          const neg = e.filter.match(/^non-?(.+)$/);
          const isType = word => CREATURE_TYPES.some(t => t.toLowerCase() === word)
            ? creatureTypeNames(c, statics).some(t => t.toLowerCase() === word) : tl.includes(word);
          if (neg) return !isType(neg[1].toLowerCase());
          return tl.includes(e.filter);
        }).map(c => c.instanceId);
        if (ids.length === 0) {
          if(e.counters)out.push({type:'LOG_MESSAGE',message:`${sourceCard?.name||'The ability'}: no creatures to receive counters or abilities.`});
          break;
        }
        // Both sentences refer to this exact set, even if a replacement
        // prevents counters from being placed on one of the creatures.
        if(e.counters)for(const id of ids)out.push({type:'ADD_COUNTER',cardId:id,counterType:e.counters.type,amount:e.counters.amount});
        // EDHREC — an X half (Meathook's -X/-X) resolves at emission; a
        // source whose X is unknowable emits nothing, and X=0 is a nothing.
        let power = e.power, toughness = e.toughness;
        if (e.power === 'X' || e.toughness === 'X') {
          const x = e.xUnit ? 1 : resolveXAmount(e.xFrom, xctx);
          if (x === null) break;
          // EDHREC cluster 107 — Finale of Devastation's "If X is 10 or more".
          if (e.xMin != null && x < e.xMin) {
            out.push({ type: 'LOG_MESSAGE', message: `"${sourceCard?.name || 'The spell'}": X is ${x}, below ${e.xMin} — the creatures get nothing.` });
            break;
          }
          if (x === 0 && !e.keywords?.length && !e.protection?.length) { logX0(); break; }
          power = e.power === 'X' ? (e.powerSign || 1) * x : e.power;
          toughness = e.toughness === 'X' ? (e.toughnessSign || 1) * x : e.toughness;
        }
        out.push(e.kind === 'massPump'
          ? { type: 'GRANT_TEMP', cardIds: ids, tempPower: power, tempToughness: toughness,
            ...(e.keywords ? { flags: e.keywords, protection: e.protection } : {}) }
          : { type: 'GRANT_TEMP', cardIds: ids, flags: e.keywords, protection: e.protection });
        // EDHREC cluster 57 — "You and …": the caster's own hexproof.
        if (e.alsoYou && (e.keywords || []).some(k => String(k).toLowerCase() === 'hexproof'))
          out.push({ type: 'GRANT_PLAYER_HEXPROOF', side: controller, sourceName: sourceCard?.name });
        // EDHREC cluster 65 — Unbreakable Formation's addendum: cast during
        // its controller's main phase, the same creatures also get a +1/+1
        // counter each and vigilance for the turn.
        if (e.addendum) {
          if (ctx.castDuringOwnMain) {
            out.push({ type: 'LOG_MESSAGE', message: `[Addendum] "${sourceCard?.name || 'The spell'}" was cast during its controller's main phase.` });
            for (const id of ids) out.push({ type: 'ADD_COUNTER', cardId: id, counterType: '+1/+1', amount: e.addendum.counters });
            out.push({ type: 'GRANT_TEMP', cardIds: ids, flags: e.addendum.keywords });
          } else out.push({ type: 'LOG_MESSAGE', message: `[Addendum] "${sourceCard?.name || 'The spell'}" was not cast during its controller's main phase — no counters.` });
        }
        break;
      }

      // EDHREC — Inspiring Call's second sentence: the controller's creatures
      // carrying the counter the draw counted, granted until end of turn.
      case 'grantCountedCreatures': {
        if (!state || !e.counterType) break;
        const statics = computeStatics(state);
        const ids = (state[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || [])
          .filter(c => !c.phasedOut && /creature/i.test(effectiveTypeLine(c, statics)) && (normalizeCounters(c)[e.counterType] || 0) > 0)
          .map(c => c.instanceId);
        if (ids.length === 0) break;
        out.push({ type: 'GRANT_TEMP', cardIds: ids, flags: e.keywords, protection: e.protection });
        break;
      }

      // 0.7.0 P7 — crew. The COST did the work (it tapped the creatures); the
      // effect is the type change, and it is the source itself, never a target.
      // `ctx.sourceCard` absent means nobody can say WHICH Vehicle became a
      // creature, so this emits nothing rather than guessing — silence is the
      // safe answer.
      case 'equip':
        out.push({type:'ATTACH_EQUIPMENT',sourceCard, targetId, targetEnteredAt:ctx.equipTargetEnteredAt});
        break;

      // EDHREC — Talon Gates of Madara: the source moves from the hand it was
      // activated in onto the battlefield. Without a source nobody can say
      // which card moves, so this emits nothing rather than guessing.
      case 'selfToBattlefield':
        if (sourceCard?.instanceId) out.push({ type: 'MOVE_CARD', cardId: sourceCard.instanceId, to: 'battlefield', controller });
        break;

      // EDHREC — Mistrise Village: a per-seat one-shot the cast funnel consumes.
      case 'nextSpellUncounterable':
        out.push({ type: 'GRANT_NEXT_SPELL_UNCOUNTERABLE', controller, sourceName: sourceCard?.name || null });
        break;
      case 'nextSpellImprovise':
        out.push({type:'GRANT_NEXT_SPELL_IMPROVISE',controller,sourceName:sourceCard?.name||null});
        break;

      // EDHREC — the turn's flash permission (Borne Upon a Wind) and the
      // turn's cast lock on the controller's opponents (Silence); both are
      // per-turn state the cast-timing check reads.
      case 'flashThisTurn':
        out.push({ type: 'GRANT_FLASH_THIS_TURN', controller, sourceName: sourceCard?.name || null });
        break;
      case 'grantFlashbackAll':
        out.push({ type: 'GRANT_FLASHBACK', all: true, controller, sourceName: sourceCard?.name || null });
        break;
      case 'flashUntilNextTurn':
        out.push({ type: 'GRANT_FLASH_UNTIL_NEXT_TURN', controller, scope: e.scope, sourceName: sourceCard?.name || null });
        break;
      case 'opponentsCantCastThisTurn':
        out.push({ type: 'FORBID_OPPONENT_CASTS_THIS_TURN', controller, scope: e.scope, sourceName: sourceCard?.name || null });
        break;

      case 'crew':
        if (ctx.sourceCard?.instanceId) {
          out.push({
            type: 'BECOME_CREATURE',
            cardIds: [ctx.sourceCard.instanceId],
            sourceName: ctx.sourceCard.name
          });
        }
        break;

      case 'returnSelfFromGraveyard': {
        const source = (state?.[zoneKey(controller, 'Graveyard')] || [])
          .find(c => c.instanceId === ctx.sourceCard?.instanceId);
        if (source) out.push({ type: 'MOVE_CARD', cardId: source.instanceId, to: e.destination,
          controller, ...(e.tapped ? { tapped: true } : {}) });
        break;
      }

      case 'targetDeathReturn':
        if(targetId){
          if(e.lifeLoss)out.push({type:'CHANGE_LIFE',target:controller,amount:-e.lifeLoss});
          // EDHREC cluster 142 — the pump beside the grant (Supernatural
          // Stamina's +2/+0), and what the return brings (a +1/+1 counter, a
          // Treasure) riding the grant itself.
          if(e.pump)out.push({type:'GRANT_TEMP',cardIds:[targetId],tempPower:e.pump.power,tempToughness:e.pump.toughness});
          out.push({type:'GRANT_TEMP',cardIds:[targetId],triggeredAbilities:[{kind:'deathReturn',sourceName:sourceCard?.name||'this spell',
            ...(e.counters?{counters:e.counters}:{}),...(e.treasure?{treasure:true}:{})}]});
        }
        break;
      case 'fixedTargets':
        if(e.action==='grantKeywords'&&targetIds.length)out.push({type:'GRANT_TEMP',cardIds:targetIds,flags:e.keywords});
        break;
      case 'targetGrant':
        if (targetId) {
          out.push({ type: 'GRANT_TEMP', cardIds: [targetId], flags: e.keywords, protection: e.protection });
        }
        break;

      // 0.6.0 E3 — Overprotect's combined pump+grant, one GRANT_TEMP (the
      // applier reads tempPower/tempToughness, flags and protection from a
      // single mutation, and the end-of-turn cleanup already clears all of
      // them together).
      case 'targetPumpGrant':
        if (targetId) {
          const x=e.xFrom ? (e.xUnit ? 1 : resolveXAmount(e.xFrom,xctx)) : null;
          const power=e.power==='X' ? x*(e.powerSign ?? 1) : e.power;
          const toughness=e.toughness==='X' ? x*(e.toughnessSign ?? 1) : e.toughness;
          if((e.xFrom && x===null)||!Number.isFinite(power)||!Number.isFinite(toughness))break;
          out.push({
            type: 'GRANT_TEMP', cardIds: [targetId],
            tempPower: power, tempToughness: toughness,
            flags: e.keywords, protection: e.protection
          });
        }
        break;

      // 0.6.0 E3 — "It gains <keywords> until end of turn" aimed at the
      // spell's own target (Snakeskin Veil's second sentence).
      case 'grantKeywordsIt': {
        const id = targetId || ctx.subject?.instanceId;
        if (id) out.push({ type: 'GRANT_TEMP', cardIds: [id], flags: e.keywords, protection: e.protection });
        break;
      }

      // EDHREC cluster 137 — double a power (CR 701.9): +X/+0 where X is the
      // power as it stands now, signed. A creature with no power, or no
      // creature, is logged, never silent.
      case 'doublePower': {
        if (!state) break;
        const statics = computeStatics(state), field = allOf(state, 'Battlefield');
        const live = id => field.find(c => c.instanceId === id && !c.phasedOut);
        let found = [];
        if (e.who === 'target') found = targetId ? [live(targetId)] : [];
        else if (e.who === 'subject') found = [live(ctx.subject?.instanceId || sourceCard?.attachedTo)];
        else if (e.who === 'self') {
          const own = live(sourceCard?.instanceId);
          found = e.on && !namesCard(e.on, sourceCard) ? [] : own && (own.enteredAt ?? null) === (sourceCard.enteredAt ?? null) ? [own] : [];
        } else if (e.who === 'each') {
          const word = singularTypeWord(e.filter).toLowerCase();
          found = (state[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || []).filter(c => !c.phasedOut &&
            /\bcreature\b/i.test(effectiveTypeLine(c, statics)) &&
            (creatureTypeNames(c, statics).some(t => t.toLowerCase() === word) || new RegExp(`\\b${word}\\b`, 'i').test(effectiveTypeLine(c, statics))));
        }
        found = found.filter(Boolean);
        if (!found.length) { out.push({ type: 'LOG_MESSAGE', message: `${sourceCard?.name || 'The effect'}: no creature to double.` }); break; }
        for (const c of found) {
          const power = effectiveStats(state, c).power;
          if (!Number.isFinite(power) || power === 0) { out.push({ type: 'LOG_MESSAGE', message: `"${c.name}" has no power to double.` }); continue; }
          out.push({ type: 'GRANT_TEMP', cardIds: [c.instanceId], tempPower: power, tempToughness: 0 });
        }
        break;
      }
      case 'doubleCreatureStats': {
        if(!state)break;
        const map=computeStatics(state);
        for(const c of state[zoneKey(controller,'Battlefield')]||[]){
          if(c.phasedOut||!/\bcreature\b/i.test(effectiveTypeLine(c,map)))continue;
          const stats=effectiveStats(state,c);
          if(Number.isFinite(stats.power)&&Number.isFinite(stats.toughness))out.push({type:'GRANT_TEMP',cardIds:[c.instanceId],tempPower:stats.power,tempToughness:stats.toughness});
        }
        break;
      }
      case 'pump': {
        if (!targetId) break;
        // EDHREC cluster 65 — Tragic Slip's morbid: the larger numbers
        // INSTEAD when a creature died this turn.
        const morbid = e.morbid && !!state?.creatureDiedThisTurn;
        if (morbid) out.push({ type: 'LOG_MESSAGE', message: `[Morbid] "${sourceCard?.name || 'The spell'}": a creature died this turn.` });
        out.push({ type: 'GRANT_TEMP', cardIds: [targetId], tempPower: morbid ? e.morbid.power : e.power, tempToughness: morbid ? e.morbid.toughness : e.toughness });
        break;
      }

      // 0.7.4 T7 — the self grant: lands on the resolving source, silence
      // without one.
      case 'grantKeywordsSelf':
        if (ctx.sourceCard?.instanceId && (!e.on || namesCard(e.on, ctx.sourceCard))) {
          out.push({ type: 'GRANT_TEMP', cardIds: [ctx.sourceCard.instanceId], flags: e.keywords, protection: e.protection });
        }
        break;

      // 0.7.19 — the self pump ("This creature gets +X/+0 until end of turn").
      // An X half resolves at emission, against the PRE-mutation state — for
      // Hoard-Smelter the target artifact is still on the battlefield here,
      // which is what makes `targetMv` answerable at all. The pre-scan already
      // refused any list whose X cannot resolve, so the null checks below are
      // belt-and-braces, never a silent half.
      case 'selfPump': {
        if (!ctx.sourceCard?.instanceId) break;
        const live=allOf(state,'Battlefield').find(c=>c.instanceId===ctx.sourceCard.instanceId);
        if(live&&ctx.sourceCard.enteredAt!=null&&live.enteredAt!==ctx.sourceCard.enteredAt){
          out.push({type:'LOG_MESSAGE',message:`[Ability] "${ctx.sourceCard.name}": its original battlefield object is gone.`});break;
        }
        const p = e.power === 'X' ? resolveXAmount(e.xFrom, xctx) : e.power;
        const t = e.toughness === 'X' ? resolveXAmount(e.xFrom, xctx) : e.toughness;
        if (!Number.isFinite(p) || !Number.isFinite(t)) break;
        if (p === 0 && t === 0) { logX0(); break; }
        out.push({ type: 'GRANT_TEMP', cardIds: [ctx.sourceCard.instanceId], tempPower: p, tempToughness: t });
        break;
      }

      // 0.7.19 — the cost-sized shrink ("Target creature gets -X/-X", Grim
      // Hireling). X is what the payment consumed, carried on the stack item;
      // no record means the pre-scan refused the whole list already. An
      // unaimed atom emits nothing and the ability drops to the enactor, the
      // same seam every targeted emitter here uses.
      case 'pumpX': {
        if (!targetId) break;
        const x = e.xUnit ? 1 : resolveXAmount(e.xFrom, xctx);
        if (x === null) break;
        if (x === 0) { logX0(); break; }
        const sign = e.sign ?? 1;
        out.push({ type: 'GRANT_TEMP', cardIds: [targetId], tempPower: (e.powerSign ?? sign) * x, tempToughness: (e.toughnessSign ?? sign) * x });
        break;
      }

      // 0.7.19 — "Shuffle <its own name> into its owner's library" (Blue
      // Sun's Zenith). MOVE_CARD finds the resolving spell by id, marks it
      // moved so the graveyard fallback skips it, and the shuffle lands on the
      // OWNER's library. The pre-scan already refused a clause naming any
      // other card.
      case 'shuffleSelfIntoLibrary': {
        if (!sourceCard?.instanceId) break;
        const ownerSide = asSeat(sourceCard.owner, controller);
        out.push({ type: 'MOVE_CARD', cardId: sourceCard.instanceId, to: 'library' });
        out.push({ type: 'SHUFFLE_LIBRARY', controller: ownerSide });
        break;
      }
      case 'amass':
        if (!(Number(e.amount) > 0)) break;
        out.push({ type: 'AMASS', controller, subtype: e.subtype, amount: Number(e.amount), sourceName: sourceCard?.name });
        break;
      // EDHREC — Sensei's Divining Top: the draw first, then the source to the
      // TOP of its owner's library (MOVE_CARD's library default is the top;
      // the owner is read by the applier, CR 400.3).
      case 'drawThenSelfToTop': {
        if (!sourceCard?.instanceId) break;
        out.push({ type: 'DRAW_CARDS', controller, amount: 1 });
        out.push({ type: 'MOVE_CARD', cardId: sourceCard.instanceId, to: 'library' });
        break;
      }

      // 0.7.12 Z8 — "It can't be blocked this turn.", on the target if the
      // sentence before it named one, otherwise on the source.
      case 'grantUnblockable': {
        const id = targetId || ctx.sourceCard?.instanceId;
        if (id) out.push({ type: 'GRANT_TEMP', cardIds: [id], flags: ['unblockable'] });
        break;
      }

      // 0.7.12 Z8 — a manland animating ITSELF. Same self-anchored shape as
      // grantKeywordsSelf above, and the same silence without a source: an
      // animation that names no permanent is the false-claim the verb's own
      // applier refuses to log.
      case 'targetAnimation': {
        const power=e.power==='X'?resolveXAmount(e.xFrom,xctx):e.power;
        const toughness=e.toughness==='X'?resolveXAmount(e.xFrom,xctx):e.toughness;
        if(!targetId||!state||power===null||toughness===null)break;
        out.push({type:'SET_TEMP_CHARACTERISTICS',cardIds:[targetId],addTypes:['Creature'],addCreatureSubtypes:e.subtypes,power,toughness},
          {type:'GRANT_TEMP',cardIds:[targetId],flags:e.keywords});
        break;
      }
      case 'targetTypeGrant':
        if(targetId)out.push({type:'SET_TEMP_CHARACTERISTICS',cardIds:[targetId],addTypes:e.addTypes});
        break;
      case 'massCharacteristics': {
        const power=e.power==='X'?resolveXAmount(e.xFrom,xctx):e.power;
        if(power===null||!state)break;
        const statics=computeStatics(state);
        const cardIds=(state[zoneKey(controller,'Battlefield')]||[]).filter(c=>!c.phasedOut&&/\bcreature\b/i.test(effectiveTypeLine(c,statics))).map(c=>c.instanceId);
        out.push({type:'SET_TEMP_CHARACTERISTICS',cardIds,power,toughness:power,allCreatureTypes:e.allCreatureTypes});
        break;
      }
      case 'animateArtifacts': {
        const statics = computeStatics(state);
        const cards = (state?.[zoneKey(controller, 'Battlefield')] || []).filter(c =>
          !c.phasedOut && /\bartifact\b/i.test(effectiveTypeLine(c, statics)) && !/\bcreature\b/i.test(effectiveTypeLine(c, statics)));
        out.push({ type: 'ANIMATE_PERMANENT', cardIds: cards.map(c => c.instanceId), power: e.power, toughness: e.toughness });
        break;
      }
      case 'animateSelf':
        if (ctx.sourceCard?.instanceId) {
          out.push({
            type: 'ANIMATE_PERMANENT',
            cardIds: [ctx.sourceCard.instanceId],
            power: e.power, toughness: e.toughness,
            subtypes: e.subtypes || [],
            ...(e.cardTypes ? {cardTypes:e.cardTypes} : {}),
            ...(e.colors ? {colors:e.colors} : {}),
            flags: e.keywords || []
          });
        }
        break;

      // 0.3.4 V2 — ritual mana ("Add {B}{B}{B}." on an instant).
      //
      // Only the fixed-symbol form. `anyColor`, `choice` and `variable` all
      // require a decision or a board count at resolution, and a ritual that
      // guesses the colour is worse than one that asks. A land's mana ability
      // never reaches here — those resolve through getManaProduction and the
      // tap flow, and mana-kind abilities are excluded from activatable ones.
      case 'temporaryManaBonus': {
        const bonus={};for(const symbol of e.produces.match(/\{[WUBRGC]\}/gi)||[])bonus[symbol[1].toUpperCase()]=(bonus[symbol[1].toUpperCase()]||0)+1;
        out.push({type:'ADD_TEMPORARY_MANA_BONUS',subject:e.subject,bonus,sourceName:sourceCard?.name});
        break;
      }
      case 'mana': {
        if (e.counterType) {
          const source = ctx.sourceLastKnown || allOf(state, 'Battlefield').find(c => c.instanceId === sourceCard?.instanceId) || sourceCard;
          const amount = normalizeCounters(source)[e.counterType] || 0;
          out.push({ type: 'ADD_MANA', controller, mana: { [e.produces.slice(1, -1).toUpperCase()]: amount } });
          break;
        }
        if (!e.produces || (e.variable && !e.xFrom) || e.choice || e.anyColor) break;
        // EDHREC cluster 135 — a target seat's count reads that seat, live.
        const targetSeat = e.targetPlayer ? (state && liveSeats(state).includes(targetId) ? targetId : null) : undefined;
        if (targetSeat === null) break;
        const count=e.variable ? resolveXAmount(e.xFrom,targetSeat ? {...xctx,subjectSide:targetSeat} : xctx) : 1;
        if(!Number.isFinite(count))break;
        const produces=e.threshold && (state?.[zoneKey(controller,'Graveyard')]||[]).length>=e.threshold.min ? e.threshold.produces : e.produces;
        const symbols = String(produces).match(/\{([^}]+)\}/g) || [];
        const mana = {};
        let readable = symbols.length > 0;
        symbols.forEach(sym => {
          const inner = sym.slice(1, -1).toUpperCase();
          if (!MANA_COLORS.includes(inner)) { readable = false; return; }
          mana[inner] = (mana[inner] || 0) + count;
        });
        if (readable) out.push({ type: 'ADD_MANA', controller, mana,
          ...(e.retainThroughTurn?{retainThroughTurn:windowExpiry(state,controller,'endOfTurn')}:{}) });
        break;
      }

      // 0.3.3 U3. `stackItemId` may be null — the applier then takes the top
      // of the stack, which by resolution time is the spell beneath this one.
      // The restriction travels with the mutation because only the applier can
      // see what is actually up there.
      case 'counterSpell':
        out.push({
          type: 'COUNTER_STACK_ITEM',
          stackItemId: targetId || null,
          filter: e.filter || { any: true },
          filterText: e.filterText || 'spell',
          ...(e.ifTargetColor ? {ifTargetColor:e.ifTargetColor} : {}),
          ...(e.manaAtNextMain ? { manaAtNextMain: true, sourceName: sourceCard?.name || 'Counterspell' } : {}),
          ...(e.drawAtNextUpkeep ? { drawAtNextUpkeep: e.drawAtNextUpkeep, sourceName: sourceCard?.name || 'Counterspell' } : {}),
          ...(e.lifeLossCreatures ? { lifeLossCreatures: true } : {}),
          // EDHREC — Force of Negation: exile the countered spell instead.
          ...(e.exileInstead ? { exileInstead: true } : {})
        });
        break;
      case 'delayedUpkeepDraw':
        out.push({ type: 'SCHEDULE_UPKEEP_DRAW', controller, who: controller, amount: e.amount, sourceName: sourceCard?.name });
        break;
      case 'scheduleUpkeepPayment':
        out.push({type:'SCHEDULE_UPKEEP_PAYMENT',controller,manaCost:e.manaCost,sourceName:sourceCard?.name});
        break;
      case 'xRemovalTargets':
        if (ctx.targetIds?.length) out.push({type:'DESTROY_ALL',filter:{cardIds:ctx.targetIds},exile:e.action === 'exile'});
        break;
      case 'massDamage': {
        if (!state) break;
        const amount = e.amount === 'X' ? resolveXAmount(e.xFrom, xctx) : e.amount;
        if (!Number.isFinite(amount)) break;
        if (amount <= 0) { logX0(); break; }
        const statics = computeStatics(state);
        // Deck D — the scope tail picks the fields (every LIVE seat's by
        // default: a departed seat's objects left with it, CR 800.4a), "other"
        // excludes the source, and the `non-<word>` exclusions are read with
        // the board's statics by `massDamageMatches` (a changeling is every
        // type; an animated artifact is a creature).
        const me = asSeat(controller, 'ai');
        const fields = e.scope === 'own' ? [me] : e.scope === 'opponents' ? opponentsOf(state, me) : liveSeats(state);
        const sweep = { exclusions: e.exclusions || [] };
        const affected = fields.flatMap(s => state[zoneKey(s, 'Battlefield')] || []).filter(c => c && !c.phasedOut &&
          !(e.excludeSelf && c.instanceId === sourceCard?.instanceId) && (
          (massDamageMatches(sweep, c, statics) && (!e.nonFlying || !hasKeywordWithStatics(c, 'flying', statics))) ||
          (e.planeswalkers && /planeswalker/i.test(effectiveTypeLine(c, statics)))));
        if (!affected.length) out.push({ type: 'LOG_MESSAGE', message: `${sourceCard?.name}: no permanents to damage.` });
        for (const c of affected) out.push({ type: 'DAMAGE_CREATURE', cardId: c.instanceId, amount,
          sourceName: sourceCard?.name, sourceCard: damageSourceSnapshot(sourceCard), sourceSide: controller });
        break;
      }
      case 'damage': {
        // 0.6.2 audit — an amount the compiler could not compute is not a
        // number, and must not become a mutation. "X damage, where X is the
        // number of Dragons you control" parses `amount: 'X'`; the emitted
        // CHANGE_LIFE then carried NaN, which the applier's own `!amount`
        // guard swallowed — so Scourge of Valkas, Chain Reaction and
        // Magmaquake each reported executable and did NOTHING, two of them
        // board wipes. Refusing here makes the ability emit nothing, which is
        // what the report reads as not executable. Found by sweeping every
        // preset for non-finite mutation amounts.
        // EDHREC — "that much damage" (Brash Taunter) is the firing event's
        // amount; the pre-scan refused the list when no event carried one.
        // EDHREC cluster 125 — 'sourcePower': the source permanent's power as
        // it stands now (its last known power once it has left).
        const livePower = () => {
          const live = state && sourceCard?.instanceId ? findPermanent(state, sourceCard.instanceId)?.card : null;
          return Math.max(0, live ? effectiveStats(state, live).power : Number(sourceCard?.power) || 0);
        };
        // EDHREC cluster 137 — an X read from its where-tail or "equal to" (a
        // unit when a COUNT_SIZED wrapper sizes it as it applies).
        const countedX = e.amount === 'X' && e.xFrom ? (e.xUnit ? 1 : resolveXAmount(e.xFrom, xctxFor(e))) : null;
        if (e.amount === 'X' && e.xFrom && countedX === 0) { logX0(); break; }
        const dmgAmount = e.amount === 'thatMuch' ? eventAmount() : e.amount === 'sourcePower' ? livePower() : e.amount === 'X' && e.xFrom ? countedX : Number(e.amount);
        if (!Number.isFinite(dmgAmount) || (e.amount === 'thatMuch' && !(dmgAmount > 0))) break;
        if (e.amount === 'sourcePower' && dmgAmount <= 0) { out.push({ type: 'LOG_MESSAGE', message: `"${sourceCard?.name || 'The source'}" has no power — no damage is dealt.` }); break; }
        // EDHREC cluster 141 — "IT deals that much damage": the trigger's
        // subject (Kediss's commander, Super State's and Pain for All's
        // enchanted creature) is the source — live, or as it last existed —
        // and its controller the damage's; lifelink and deathtouch are its.
        const subjectFound = e.sourceIsSubject && state && ctx.subject?.instanceId && ctx.subject.instanceId !== sourceCard?.instanceId
          ? findPermanent(state, ctx.subject.instanceId) : null;
        // The same object only: a subject that left and came back is new.
        const subjectLive = subjectFound && (ctx.subject.enteredAt === undefined || (subjectFound.card.enteredAt ?? null) === (ctx.subject.enteredAt ?? null)) ? subjectFound : null;
        const dmgSource = e.sourceIsSubject && ctx.subject?.instanceId && ctx.subject.instanceId !== sourceCard?.instanceId
          ? (subjectLive?.card || ctx.subjectLastKnown || ctx.subject) : sourceCard;
        const dmgSide = dmgSource === sourceCard ? controller : (subjectLive?.seat || ctx.subjectController || controller);
        // 0.6.2 G3 — "deal N damage to ITSELF" (Vrondiss) is damage to the
        // SOURCE PERMANENT, not to its controller. The old line read every
        // target that was not an opponent or a player as "the controller", so
        // Vrondiss's dice ability drained its own controller's life — a
        // wrong-but-executable outcome, and one nothing could see until G3
        // made the trigger fire at all.
        if (/^(itself|himself|herself|themselves)$/i.test(String(e.target || '').trim())) {
          if (sourceCard?.instanceId) {
            out.push({ type: 'DAMAGE_CREATURE', cardId: sourceCard.instanceId, amount: dmgAmount,
              sourceCard: damageSourceSnapshot(dmgSource), sourceSide: dmgSide });
          }
          break;
        }
        // 0.6.3 H7 — AIM IT. The line this replaces was
        //   target: /opponent|player/i.test(e.target) ? opponent : controller
        // which sent every phrase it could not read to a FACE, and to the
        // ability controller's own face at that. Measured across the shipped
        // decks, all of these were live:
        //   Bituminous Blast  "deals 4 damage to target creature"  -> 4 to the CASTER
        //   Spit Flame        "deals 4 damage to target creature"  -> 4 to the CASTER
        //   Shivan Hellkite   "deals 1 damage to any target"       -> 1 to its controller
        //   Outpost Siege / Sanguinary Priest, same shape          -> same
        //   Blasphemous Act   "deals 13 damage to each creature"   -> 13 to the CASTER
        // A permanent is damaged with DAMAGE_CREATURE, which this same switch
        // has used for the "itself" arm since 0.6.2 G3.
        {
          const phrase = String(e.target || '').trim();
          // THE PHRASE decides the KIND of destination; the target id only
          // decides WHICH permanent. A face is a legal destination when the
          // phrase names a player and carries nothing this rung would have to
          // drop — a closed list, built from the corpus, and anchored so that
          // Demanding Dragon's "target opponent unless that player sacrifices
          // a creature of their choice" does NOT match: the unless-clause is
          // the half that would be swallowed (0.6.2 G8).
          // "or planeswalker" is allowed as a tail because hitting the face is
          // a legal choice of that card (Theater of Horrors); the planeswalker
          // half stays unreachable and is recorded in docs/milestones/granted-keywords-063.md.
          const FACE_PHRASE =
            /^(you|each opponent|each player|that player|its controller|target opponent|target player)( or planeswalker)?$/i;
          // `isDamage` is what lets the CR 614.6 damage-replacement layer
          // tell this apart from plain life loss (abilities.js's "loses N
          // life" emission stays untagged and untouchable).
          const faceHit = (s) => out.push({ type: 'CHANGE_LIFE', target: s, amount: -dmgAmount,
            isDamage: true, sourceCard: damageSourceSnapshot(dmgSource), sourceSide: dmgSide });
          // Step 3D — the Pestilence shape (Plague Spitter): "each creature
          // and each player" is a target LIST the parser keeps as one effect,
          // and it is served WHOLE — one hit per creature on every live
          // field, then every live face — or not at all (rule 9). Bare "each
          // creature" stays refused below: mass damage is not this step's.
          // EDHREC — "them" / "that player" on a TRIGGER is the event's actor
          // (Razorkin Needlehead's drawer), the seat Sheoldred's "they lose"
          // already reads. A spell has no actor here and keeps its own arms.
          if (/^(them|that player)$/i.test(phrase) && ctx.subjectController) {
            if (!state || !isEliminated(state, ctx.subjectController)) faceHit(ctx.subjectController);
            break;
          }
          // EDHREC cluster 141 — the faces a damage event names: every other
          // opponent than the one hit, the as-enters choice, the damaged
          // creature's controller, and the hit player's creatures.
          if (/^each other opponent$/i.test(phrase)) {
            const hit = ctx.defender ?? ctx.damaged;
            if (!state || !hit) break;
            opponentsOf(state, controller).filter(seat => seat !== hit && !isEliminated(state, seat)).forEach(faceHit);
            break;
          }
          if (/^the chosen player$/i.test(phrase)) {
            const live = state && sourceCard?.instanceId ? findPermanent(state, sourceCard.instanceId)?.card : null;
            const chosen = live?.chosenPlayer ?? sourceCard?.chosenPlayer;
            if (chosen && (!state || !isEliminated(state, chosen))) faceHit(chosen);
            break;
          }
          if (/^that creature's controller$/i.test(phrase)) {
            if (ctx.subjectController && (!state || !isEliminated(state, ctx.subjectController))) faceHit(ctx.subjectController);
            break;
          }
          if (/^each creature that player controls$/i.test(phrase)) {
            const seat = ctx.defender ?? ctx.damaged;
            if (!state || !seat) break;
            const statics = computeStatics(state);
            (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)))
              .forEach(c => out.push({ type: 'DAMAGE_CREATURE', cardId: c.instanceId, amount: dmgAmount, sourceName: dmgSource?.name,
                sourceCard: damageSourceSnapshot(dmgSource), sourceSide: dmgSide }));
            break;
          }
          if (/^each creature and each player$/i.test(phrase)) {
            if (!state) break;
            const faces = seatsFor(e, { who: 'each', scope: 'all' }, 'damage');
            if (!faces) break;
            liveSeats(state).forEach(s => (state[zoneKey(s, 'Battlefield')] || []).forEach(c => {
              if (!/creature/i.test(String(c.typeLine || ''))) return;
              out.push({ type: 'DAMAGE_CREATURE', cardId: c.instanceId, amount: dmgAmount, sourceName: dmgSource?.name,
                sourceCard: damageSourceSnapshot(dmgSource), sourceSide: dmgSide });
            }));
            faces.forEach(faceHit);
            break;
          }
          // EDHREC cluster 146 — "each opponent and each creature they control"
          // (Ashling), "… each creature and planeswalker they control"
          // (Sarkhan's Unsealing): every opponent's face and permanents of
          // those kinds, served whole (a walker loses loyalty through the
          // creature hit's own planeswalker arm).
          const oppAndTheirs = phrase.match(/^each opponent and each (creature(?: and planeswalker)?) they control$/i);
          if (oppAndTheirs) {
            if (!state) break;
            const faces = seatsFor(e, { who: 'opponent', scope: subjectScopeOf('each opponent') }, 'damage');
            if (!faces) break;
            const statics = computeStatics(state), walkers = /planeswalker/i.test(oppAndTheirs[1]);
            faces.forEach(seat => (state[zoneKey(seat, 'Battlefield')] || []).filter(c => !c.phasedOut &&
              (/\bcreature\b/i.test(effectiveTypeLine(c, statics)) || (walkers && /\bplaneswalker\b/i.test(effectiveTypeLine(c, statics)))))
              .forEach(c => out.push({ type: 'DAMAGE_CREATURE', cardId: c.instanceId, amount: dmgAmount, sourceName: dmgSource?.name,
                sourceCard: damageSourceSnapshot(dmgSource), sourceSide: dmgSide })));
            faces.forEach(faceHit);
            break;
          }
          if (FACE_PHRASE.test(phrase)) {
            const ownFace = /^you$/i.test(phrase) || /its controller/i.test(phrase);
            if (ownFace) { faceHit(controller); break; }
            // Step 3D — the phrase names an AUDIENCE: every live opponent,
            // every live player — the caster INCLUDED, the named two-player
            // rules fix: this arm had sent "each player" to the one opponent
            // and never hit the caster (CR 102.1–102.3) — the chosen seat,
            // or the seat the damage clause named.
            const scope = subjectScopeOf(phrase.replace(/ or planeswalker$/i, ''));
            const spec = scope === 'all' ? { who: 'each', scope: 'all' } : { who: 'opponent', scope };
            const faces = seatsFor(e, spec, 'damage');
            if (!faces) break;
            faces.forEach(faceHit);
            break;
          }
          // Everything else needs a permanent to point at — and only a phrase
          // that actually SAYS "target" may consume one. "Each creature" is
          // mass damage, not a single hit: without this it would take whatever
          // id happened to ride the stack item (the AI stamps
          // `action.targetCardId` on any ability) and deal Blasphemous Act's
          // thirteen to exactly one creature. The same word-test the `counter`
          // atom uses, and for the same reason.
          // EDHREC cluster 135 — "any target" aimed at a player (a modal spell's
          // damageTargets mode, Prismari Command): the face, as damage.
          if (/^any target$/i.test(phrase) && state && liveSeats(state).includes(targetId)) { faceHit(targetId); break; }
          if (!/\btarget\b/i.test(phrase)) break;
          // Without one it emits nothing and the ability drops to the enactor —
          // which is how Shivan Hellkite stops burning its own controller, and
          // how Blasphemous Act stops dealing 13 to the player who cast it.
          if (!targetId) break;
          out.push({ type: 'DAMAGE_CREATURE', cardId: targetId, amount: dmgAmount, sourceName: dmgSource?.name,
            sourceCard: damageSourceSnapshot(dmgSource), sourceSide: dmgSide });
        }
        break;
      }
      case 'playerCreatureCounters':
        if(state&&liveSeats(state).includes(targetId))out.push({type:'ADD_COUNTER_TO_PLAYER_CREATURES',
          controller:targetId,counterType:e.counterType,amount:e.amount});
        break;
      case 'adapt':
      case 'doubleCounters': {
        if (!state) break;
        // "that creature" read as nothing's target is no instruction at all.
        if (e.scope === 'thatTarget' && !e.target) break;
        const recipients = e.scope === 'ownCreatures'
          ? (state[zoneKey(controller,'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c,computeStatics(state))))
          : e.scope === 'thatTarget' ? allOf(state,'Battlefield').filter(c => !c.phasedOut && !!targetId && c.instanceId === targetId)
          : allOf(state,'Battlefield').filter(c => !c.phasedOut && c.instanceId === sourceCard?.instanceId &&
            (c.enteredAt ?? null) === (sourceCard?.enteredAt ?? null));
        let placed = false;
        for (const c of recipients) {
          const current = normalizeCounters(c)['+1/+1'] || 0;
          const amount = e.kind === 'adapt' ? (current === 0 ? e.amount : 0) : current;
          if (amount > 0) {
            out.push({type:'ADD_COUNTER',cardId:c.instanceId,counterType:'+1/+1',amount});
            placed = true;
          }
        }
        // A paid Adapt may resolve with counters already present. Likewise,
        // doubling zero counters or an absent source is a completed no-op.
        if (!placed) out.push({type:'LOG_MESSAGE',message:`${sourceCard?.name || 'Counter ability'} resolves without adding counters.`});
        break;
      }
      case 'counter':
        // 0.6.3 H6 — an atom whose subject phrase says TARGET, with no target
        // supplied, emits NOTHING. The `|| sourceCard` fallback is right for
        // "put a +1/+1 counter on THIS CREATURE" and catastrophically wrong for
        // "…on TARGET creature": Immaculate Magistrate (Golgari Elves) put its
        // counter on ITSELF and logged `[Ability] "Immaculate Magistrate"
        // resolves: Put a +1/+1 counter on target creature for each Elf you
        // control.` — a wrong effect on the wrong permanent, reported as a
        // success. Emitting nothing drops the ability to the enactor instead.
        //
        // The test is the WORD, not the presence of `e.target`: that field
        // holds the subject PHRASE, and a self-reference fills it too —
        // "Chasm Skulker", "this creature". Reading it as a flag stopped Chasm
        // Skulker's draw trigger from ever putting a counter on itself, which
        // is how this guard was caught.
        if (/\btarget\b/i.test(e.target || '') && !targetId) break;
        // 0.7.5 U4 — "…on EACH <filter> [you control]" is a board sweep, not
        // a single placement. The self-fallback below ate the word: Steel
        // Overseer buffed only ITSELF every activation (seen in a live log —
        // the same card ID three turns running), and Avenger of Zendikar's
        // landfall has the identical shape. One ADD_COUNTER per matching
        // permanent, own side unless the phrase says otherwise; no board in
        // ctx emits nothing rather than guessing.
        {
          const sweep = counterSweepOf(e.target);
          // EDHREC cluster 137 — a sweep's X (Black Sun's Zenith's spell X,
          // Ouroboroid's own power), per recipient.
          const sweepAmount = e.amount === 'X' ? (e.per ?? 1) * (e.xUnit ? 1 : resolveXAmount(e.xFrom, xctx)) : e.amount;
          if (sweep && e.amount === 'X' && !Number.isFinite(sweepAmount)) break;
          if (sweep && sweepAmount === 0) { logX0(); break; }
          if (sweep) {
            if (!state) break;
            const fields = sweep.own
              ? [state[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || []]
              : sweep.others ? opponentsOf(state, asSeat(controller, 'ai')).map(seat => state[zoneKey(seat, 'Battlefield')] || [])
              : [allOf(state, 'Battlefield')];
            // 0.7.5 review — "each OTHER creature" EXCLUDES the source
            // (Thunderwolf Cavalry was buffing itself every combat). The
            // word is stripped from the type vocabulary AND enforced.
            const statics=computeStatics(state),before=out.length;
            fields.flat().forEach(c => {
              if (c.phasedOut || sweep.excludeSelf && c.instanceId === ctx.sourceCard?.instanceId) return;
              if(sweep.enteredThisTurn && c.enteredTurn!==turnOrdinal(state))return;
              if(sweep.color && !cardColors(c,statics).has(sweep.color))return;
              const tl = effectiveTypeLine(c,statics).toLowerCase().split(/[\s—–]+/),subtypes=creatureTypeNames(c,statics).map(t=>t.toLowerCase());
              if (sweep.words.every(w => w==='permanent' || tl.includes(w) || subtypes.includes(w))) {
                out.push({ type: 'ADD_COUNTER', cardId: c.instanceId, counterType: e.counterType, amount: sweepAmount });
              }
            });
            if(out.length===before)out.push({type:'LOG_MESSAGE',message:`${sourceCard?.name||'This effect'}: no matching permanents receive counters.`});
            break;
          }
          if(/^each\b/i.test(e.target||''))break;
        }
        {
          const subjectRef = /^(?:it|that (?:creature|artifact|permanent|token)|(?:equipped|enchanted) creature)$/i.test(e.target || '');
          const recipient = targetId || (subjectRef ? ctx.subject?.instanceId || sourceCard?.attachedTo : sourceCard?.instanceId);
          // EDHREC cluster 130 — an X read from its where-tail; cluster 137 —
          // per unit of a "for each" count, and the entering creature's power
          // for "it" (the subject).
          const x = e.amount === 'X' && e.xFrom ? (e.xUnit ? 1 : resolveXAmount(e.xFrom, { ...xctx, subject: ctx.subject || null })) : null;
          const amount = e.amount === 'X' ? (Number.isFinite(x) ? (e.per ?? 1) * x : null) : e.amount;
          if (amount === null) break;
          if (amount === 0) { logX0(); break; }
          if (recipient) out.push({ type: 'ADD_COUNTER', cardId: recipient, counterType: e.counterType, amount });
        }
        break;
      // EDHREC cluster 119 — Station: charge counters equal to the tapped
      // creature's power, read live while it is on the battlefield and as it
      // last existed (the payment's snapshot) once it has left. The station
      // itself must still be the permanent that was activated.
      case 'stationCharge': {
        const tappedId = ctx.costPaid?.tapped?.[0];
        const home = allOf(state || {}, 'Battlefield').find(c => !c.phasedOut && c.instanceId === sourceCard?.instanceId &&
          (c.enteredAt ?? null) === (sourceCard.enteredAt ?? null));
        if (!tappedId || !home) break;
        const tapped = allOf(state || {}, 'Battlefield').find(c => c.instanceId === tappedId);
        const power = tapped ? effectiveStats(state, tapped).power : ctx.costPaid?.tappedPowers?.[tappedId];
        const n = Math.max(0, Number(power) || 0);
        out.push(n > 0 ? { type: 'ADD_COUNTER', cardId: home.instanceId, counterType: 'charge', amount: n }
          : { type: 'LOG_MESSAGE', message: `"${home.name}": the tapped creature has no power, so no charge counters are put on it.` });
        break;
      }
      case 'linkedExilePump': {
        const live=allOf(state||{},'Battlefield').find(c=>!c.phasedOut && c.instanceId===sourceCard?.instanceId && (c.enteredAt??null)===(sourceCard.enteredAt??null));
        const exiled=linkedCastCard(state,sourceCard);
        if(!live||!exiled)break;
        const x=effectiveStats(state,exiled).power;
        if(Number.isFinite(x))out.push({type:'GRANT_TEMP',cardIds:[live.instanceId],tempPower:x,tempToughness:x});
        break;
      }
      case 'grantDamageSacrifice':
        out.push({type:'GRANT_TEMP',cardIds:othersOf().flatMap(side=>(state?.[zoneKey(side,'Battlefield')]||[])
          .filter(c=>!c.phasedOut).map(c=>c.instanceId)),
          triggeredAbilities:[{kind:'damageSacrifice',castBy:Object.hasOwn(ctx,'castBy')?ctx.castBy:controller,
            lifeLoss:e.lifeLoss,sourceName:sourceCard?.name||'this spell'}]});
        break;
      case 'chosenPlayerMill':
        out.push({type:'MILL',controller:ctx.subjectController||sourceCard?.chosenPlayer,amount:1});
        break;
      case 'sacrificeSameObject': {
        const live=state?.[zoneKey(controller,'Battlefield')]?.find(c=>!c.phasedOut&&c.instanceId===sourceCard?.instanceId&&
          (c.enteredAt??null)===(sourceCard.enteredAt??null));
        if(live)out.push({type:'MOVE_CARD',cardId:live.instanceId,to:'graveyard',sacrifice:true});
        break;
      }
      case 'damageTokens': {
        const amount=Number(ctx.damage);
        if(Number.isFinite(amount)&&amount>0&&PREDEFINED_TOKENS[e.token])out.push({type:'CREATE_TOKEN',controller,amount,name:`${PREDEFINED_TOKENS[e.token].subtype} Token`,custom:true,...PREDEFINED_TOKENS[e.token]});
        break;
      }
      case 'investigateDamage': {
        const amount = Number(ctx.damage);
        if (amount > 0) out.push({type:'CREATE_TOKEN', controller, amount, ...PREDEFINED_TOKENS.clue});
        break;
      }
      case 'token': {
        // 0.3.4 V3: "Its controller creates …" aims the token at the countered
        // spell's controller, not at whoever cast this one.
        // EDHREC cluster 137 — "each player creates X Treasure tokens"
        // (Descent into Avernus): one mint per live seat, below.
        const tokenSide = e.who === 'eachPlayer' ? controller : sideFor(e);
        if (!tokenSide) break;
        // 0.7.19 — an X amount or an X/X body resolves against the live board
        // (the pre-scan already guaranteed resolvability). X=0 is a deliberate
        // nothing and says so: a 0/0 or a zero-count mint would read as
        // executable while changing nothing.
        let amount = e.amount;
        let power = e.power;
        let toughness = e.toughness;
        if (amount === 'X' || power === 'X' || toughness === 'X') {
          const x = e.xUnit ? 1 : resolveXAmount(e.xFrom, xctx);
          if (x === null) break;
          if (x === 0) { logX0(); break; }
          // EDHREC cluster 137 — N per unit of a "for each" count.
          if (amount === 'X') amount = (e.per ?? 1) * x;
          if (power === 'X') power = x;
          if (toughness === 'X') toughness = x;
        }
        out.push({
          type: 'CREATE_TOKEN', controller: tokenSide,
          // EDHREC cluster 63 — an attacking token's defender. The trigger's
          // own is only the DEFAULT (Hero of Bladehold's Soldiers may attack
          // anyone; a human controller is still asked); a per-opponent recipe
          // names each token's defender outright (Adeline).
          ...(e.attacking ? { attacking: true, ...(typeof ctx.defender === 'string' && liveSeats(state || {}).includes(ctx.defender) ? { defaultDefender: ctx.defender } : {}) } : {}),
          ...(e.mustAttackThisCombat ? { mustAttackThisCombat: true } : {}),
          ...(e.tapped ? { tapped: true } : {}),
          ...(e.delayedDeparture ? {delayedDeparture:{...e.delayedDeparture,sourceName:sourceCard?.name||'Mobilize'}} : {}),
          // A printed token name ("… token named Koma's Coil") wins over the
          // generic "<Subtype> Token" label.
          name: e.name || `${e.subtype} Token`,
          // A predefined artifact token (Treasure/Clue/Food) brings its own
          // type line and real rules text — that text is what makes a Treasure
          // actually tap for mana, since getManaProduction reads it.
          typeLine: e.typeLine || `Token Creature — ${e.subtype}`,
          power, toughness, color: e.color,
          ...(e.colors ? { colors: e.colors } : {}),
          // EDHREC — "They gain haste until end of turn" (Sokenzan): the token
          // factory stamps the flag and lists it for the end-of-turn teardown.
          ...(e.grantedKeywords ? { grantedKeywords: e.grantedKeywords } : {}),
          ...(e.temporaryKeywords ? { temporaryKeywords: e.temporaryKeywords } : {}),
          amount,
          // Keywords ride in the rules text: hasKeyword reads it by regex, so
          // a Drake "with flying" actually flies in combat.
          rulesText: e.rulesText ||
            `${power}/${toughness} ${e.color || ''} ${e.subtype} creature token${e.keywords ? ` with ${e.keywords}` : ''}.`.replace(/\s+/g, ' '),
          custom: true
        });
        // EDHREC cluster 63 — Adeline: one token per live opponent, each
        // attacking that opponent.
        if (e.perOpponent && state) {
          const minted = out.pop();
          opponentsOf(state, asSeat(controller, 'ai')).forEach(seat => out.push({ ...minted, amount: 1, defender: seat }));
        }
        if (e.who === 'eachPlayer') {
          const minted = out.pop();
          if (state) liveSeats(state).forEach(seat => out.push({ ...minted, controller: seat }));
        }
        break;
      }
      case 'tokenCopyOfExiledCost': {
        const exiled = ctx.costPaid?.exiled;
        if (exiled?.length === 1) out.push(tokenCopySpec(exiled[0], { controller, amount: e.amount }));
        break;
      }
      case 'sacrificeSelf': {
        const id = sourceCard?.instanceId,live=state&&allOf(state,'Battlefield').find(c=>c.instanceId===id);
        if (live&&!live.phasedOut&&seatOfPermanent(state,id)===controller&&(live.enteredAt??null)===(sourceCard?.enteredAt??null)) out.push({ type: 'MOVE_CARD', cardId: id, to: 'graveyard', sacrifice:true });
        else out.push({ type: 'LOG_MESSAGE', message: `${sourceCard?.name}: ${labelFor(controller)} cannot sacrifice the original permanent.` });
        break;
      }
      // EDHREC cluster 108 — "Exile this artifact" (Midnight Clock): the same
      // object-identity rule as the self-sacrifice, to exile.
      case 'exileSelfPermanent': {
        const id = sourceCard?.instanceId,live=state&&allOf(state,'Battlefield').find(c=>c.instanceId===id);
        if (live&&!live.phasedOut&&(live.enteredAt??null)===(sourceCard?.enteredAt??null)) out.push({ type: 'MOVE_CARD', cardId: id, to: 'exile' });
        else out.push({ type: 'LOG_MESSAGE', message: `${sourceCard?.name}: the original permanent is no longer on the battlefield to exile.` });
        break;
      }
      // EDHREC cluster 108 — Midnight Clock's "shuffle your hand and graveyard
      // into your library": every card of the named zones, then a shuffle.
      case 'shuffleZonesIntoLibrary':
        out.push({ type: 'SHUFFLE_ZONES_INTO_LIBRARY', controller, zones: e.zones, sourceName: sourceCard?.name || null });
        break;
      case 'regenerateSelf':
        if (sourceCard?.instanceId) out.push({type:'ADD_REGENERATION_SHIELD',cardId:sourceCard.instanceId});
        break;
      // EDHREC cluster 130 — a shield on each creature its controller controls,
      // or on the target.
      case 'regenerateAll': {
        if (!state) break;
        const regenStatics = computeStatics(state);
        (state[zoneKey(asSeat(controller, 'player'), 'Battlefield')] || [])
          .filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, regenStatics)))
          .forEach(c => out.push({ type: 'ADD_REGENERATION_SHIELD', cardId: c.instanceId }));
        break;
      }
      case 'regenerateTarget':
        if (targetId) out.push({ type: 'ADD_REGENERATION_SHIELD', cardId: targetId });
        break;
      case 'preventRegeneration':
        out.forEach(m => {if(m.type==='DESTROY_ALL'||m.destroy)m.noRegeneration=true;});
        break;
      case 'destroy':
      case 'exileTarget':
        // EDHREC cluster 141 (review) — "destroy it" on a trigger with nothing
        // earlier to refer back to: the subject, if it is still the same object.
        if (!targetId && e.target === 'that' && subjectBackReference(ability) && state) {
          const damaged = damagedBackReference(ability);
          const refId = damaged ? ctx.damagedId : ctx.subject?.instanceId;
          const refEnteredAt = damaged ? ctx.damagedEnteredAt : ctx.subject?.enteredAt;
          const live = refId ? findPermanent(state, refId) : null;
          if (live && !live.card.phasedOut && (refEnteredAt === undefined || refEnteredAt === null || (live.card.enteredAt ?? null) === refEnteredAt))
            out.push({ type: 'MOVE_CARD', cardId: live.card.instanceId, to: e.kind === 'destroy' ? 'graveyard' : 'exile', ...(e.kind === 'destroy' ? { destroy: true } : {}) });
          break;
        }
        if(e.ifTargetColor && !cardColors(state && allOf(state,'Battlefield').find(c=>c.instanceId===targetId),state && computeStatics(state)).has(e.ifTargetColor))break;
        if (targetId) out.push({ type: 'MOVE_CARD', cardId: targetId, to: e.kind === 'destroy' ? 'graveyard' : 'exile', ...(e.kind==='destroy'?{destroy:true}:{}) });
        if (targetId && e.castWindow) out.push({ type: 'GRANT_EXILED_CAST', cardId: targetId, controller,
          sourceName: sourceCard?.name, ...e.castWindow });
        break;
      case 'destroyOrExileType': {
        const victim=state && allOf(state,'Battlefield').find(c=>c.instanceId===targetId);
        if (!victim) break;
        const exile=creatureTypeNames(victim,computeStatics(state)).some(t=>t.toLowerCase()===e.exileType.toLowerCase());
        out.push({type:'MOVE_CARD',cardId:targetId,to:exile?'exile':'graveyard',...(!exile?{destroy:true}:{})});
        break;
      }
      case 'destroyAndLoseStats':
        if(targetId)out.push({type:'DESTROY_AND_LOSE_STATS',cardId:targetId});
        break;
      case 'bounce':
        if (targetId) out.push({ type: 'MOVE_CARD', cardId: targetId, to: 'hand' });
        break;
      case 'returnSubjectHand': {
        const id=ctx.subject?.instanceId;
        if (id && allOf(state,'Battlefield').some(c=>c.instanceId===id&&!c.phasedOut))
          out.push({type:'MOVE_CARD',cardId:id,to:'hand'});
        break;
      }

      // 0.4.2 Y7 — the overloaded form of `bounce`. The filter is the same
      // phrase the targeted version reads ("nonland permanent you don't
      // control"), so the two modes cannot describe different sets of cards.
      case 'massBounce': {
        const f = String(e.filter || '').toLowerCase();
        // Step 3D — "you don't control" is every live opponent: a seat list,
        // or the sole opponent as the scalar it always was at two seats.
        const others = othersOf();
        const side = /you don'?t control/.test(f) ? (others.length === 1 ? others[0] : others)
          : /you control/.test(f) ? controller
            : 'both';
        const TYPE_WORDS = ['creature', 'artifact', 'enchantment', 'planeswalker', 'land'];
        const type = TYPE_WORDS.find(t => new RegExp(`\\b${t}\\b`).test(f.replace(/nonland/g, '')));
        out.push({
          type: 'BOUNCE_ALL',
          filter: {
            side,
            nonland: /\bnonland\b/.test(f),
            types: type ? [type] : undefined,
            // EDHREC — Aetherize: only the creatures that are attacking.
            ...(e.attacking ? { attacking: true } : {}),
            // EDHREC cluster 130 — tokens only, or nontoken only.
            ...(e.tokensOnly ? { tokensOnly: true } : {}),
            ...(e.nontoken ? { nontoken: true } : {})
          }
        });
        break;
      }

      // 0.8.5 S19 — Oko's +1. The applier stamps the permanent
      // (engine/vanilla.js has the mechanism and the reasons); an unaimed
      // atom is silence, like every targeted kind here.
      case 'becomeVanillaCreature':
        if (targetId) {
          out.push({
            type: 'BECOME_VANILLA_CREATURE', cardId: targetId,
            color: e.color, subtype: e.subtype, power: e.power, toughness: e.toughness,
            sourceName: sourceCard?.name || null
          });
        }
        break;

      // 0.8.5 S19 — Oko's −5. Two DISTINCT ids in printed order (the
      // sequenced session's `targetCardIds`), or nothing: a one-target
      // exchange is not an exchange, and the applier refuses a pair under
      // one seat (CR 701.10b). Legality per target is the rung's question,
      // asked of the board at resolution.
      case 'exchangeControl':
        if (targetIds.length === 2 && targetIds[0] !== targetIds[1]) {
          out.push({ type: 'EXCHANGE_CONTROL', cardIds: [targetIds[0], targetIds[1]], sourceName: sourceCard?.name || null });
        }
        break;

      // 0.3.2 T3. An untargeted control effect has nowhere to put the
      // permanent, so it emits nothing and the enactor sees the raw text.
      case 'gainControl':
        if (targetId) {
          // EDHREC cluster 152 — "for as long as you control Kellogg": the
          // bound name must be this source's own.
          if (e.boundName && !namesCard(e.boundName, sourceCard)) break;
          out.push({
            type: 'GAIN_CONTROL',
            cardId: targetId,
            controller,
            duration: e.duration,
            // EDHREC cluster 152 — control is tied to the source ONLY when the
            // text says so ("for as long as you control …"): an ability's
            // plain "gain control of target creature" (Treachery, Captivating
            // Vampire) lasts after its source is gone (CR 611.2).
            sourceId: e.boundToSource ? sourceCard?.instanceId : undefined
          });
        }
        break;
      // EDHREC cluster 107 — Wishclaw Talisman's "An opponent gains control of
      // this artifact", applied after its search: the seat the search rung
      // chose (stamped as `to` — the controller's choice, a human's through
      // the parked player choice), else the sole live opponent. The permanent
      // is the ability's source. No opponent left: a line, nothing moves.
      case 'passControlToOpponent': {
        if (!state) break;
        const permanentId = sourceCard?.originalCard?.instanceId || sourceCard?.instanceId;
        const name = sourceCard?.originalCard?.name || sourceCard?.name || 'The permanent';
        const opponents = opponentsOf(state, controller);
        const to = isSeatId(e.to) && opponents.includes(e.to) ? e.to : (opponents.length === 1 ? opponents[0] : null);
        if (!permanentId || !to) {
          out.push({ type: 'LOG_MESSAGE', message: `"${name}": no opponent takes control of it.` });
          break;
        }
        out.push({ type: 'LOG_MESSAGE', message: `"${name}": ${labelFor(to)} gains control of it.` });
        out.push({ type: 'GAIN_CONTROL', cardId: permanentId, controller: to });
        break;
      }
      // EDHREC cluster 110 — "Those creatures gain flying until your next
      // turn" (Elspeth, Storm Slayer's 0): the controller's creatures as they
      // stand — the set the counter sentence before it swept — carry the
      // keyword past the end of this turn, until the controller's next begins.
      case 'massGrantUntilNextTurn': {
        if (!state) break;
        const statics = computeStatics(state);
        const ids = (state[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || [])
          .filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics))).map(c => c.instanceId);
        if (!ids.length) { out.push({ type: 'LOG_MESSAGE', message: `"${sourceCard?.name || 'The ability'}": no creatures to gain ${e.keywords.join(', ')}.` }); break; }
        out.push({ type: 'GRANT_UNTIL_NEXT_TURN', cardIds: ids, flags: e.keywords, controller, sourceName: sourceCard?.name || null });
        break;
      }
      case 'gainDamagedPlayerArtifacts': {
        if (!state || !liveSeats(state).includes(ctx.defender)) break;
        const statics=computeStatics(state);
        for(const c of state[zoneKey(ctx.defender,'Battlefield')]||[]) {
          if(!c.phasedOut && /\bartifact\b/i.test(effectiveTypeLine(c,statics)))
            out.push({type:'GAIN_CONTROL',cardId:c.instanceId,controller});
        }
        break;
      }

      // "Untap it." / "It gains haste until end of turn." — Act of Treason's
      // follow-up sentences. They fold into the GAIN_CONTROL this ability
      // already emitted rather than becoming mutations of their own, so a
      // stray "Untap it" with no control clause does nothing at all.
      // Structurally satisfied riders emit no additional mutation.
      case 'noop':
        break;

      // 0.4.2 — "Its controller gains life equal to its power" (Swords to
      // Plowshares). Read from the board at resolution, because the amount
      // depends on the creature being exiled, not on the spell's own text.
      // Emits nothing without a board or a target: silence beats a guess at
      // how much life somebody gains.
      case 'lifeTargetPower': {
        if (!state || !targetId) break;
        const victim = allOf(state, 'Battlefield')
          .find(c => c.instanceId === targetId);
        if (!victim) break;
        // The victim's controller is the seat whose battlefield holds it,
        // written as the LOWERCASE seat id (the four-seat series, step 1B):
        // the applier reads any seat id, and the capitalised tokens were the
        // two-seat spelling that charged the human for a third seat's creature.
        const side = seatOfPermanent(state, targetId);
        const power = effectiveStats(state, victim).power;
        if (!Number.isFinite(power) || power <= 0) break;
        out.push({ type: 'CHANGE_LIFE', target: side, amount: power });
        break;
      }

      // 0.6.0 E8 — the copy-lite token. Needs the triggering subject's
      // snapshot (the E8 pay-gate rung passes it); silence without one.
      case 'tokenCopyOfSubject': {
        // 0.7.1 Q1 — through the shared minter. Same six fields, one definition.
        // EDHREC cluster 117 — with its copy exceptions (Miirym's nonlegendary copy).
        const spec = tokenCopySpec(ctx.subject, { controller, amount: 1 });
        if (spec) out.push(applyCopyExceptions(spec, e, ctx.subject));
        break;
      }

      // 0.7.1 Q4 — a copy of a CHOSEN creature, on either battlefield. The
      // kicked count rides on the same atom and is read off the stack item,
      // which is what `sourceCard` is at the spell rung.
      case 'tokenCopyOfTarget': {
        if (!targetId) break;
        const target = allOf(state, 'Battlefield')
          .find(c => c.instanceId === targetId);
        if (!target) break;
        const amount = (ctx.sourceCard?.isKicked && e.kickedAmount) ? e.kickedAmount : (e.amount || 1);
        const spec = tokenCopySpec(target, { controller, amount });
        if (!spec) break;
        out.push(applyCopyExceptions(spec, e, target));
        break;
      }
      // 0.8.4 S16 — "This land becomes a copy of target land, except it has
      // this ability" (Thespian's Stage), "… target nontoken artifact you
      // control with mana value X" (The Mycosynth Gardens). The SOURCE is the
      // permanent that becomes the copy; the target is read live so a target
      // that left is an honest nothing. The Gardens' X is BOUND to the target:
      // the activation charged X equal to the chosen artifact's mana value
      // (xBoundToTargetMv) and stamped it on the item, and a target whose
      // mana value no longer matches the X paid is not a legal one. An
      // unstamped X (the coverage probe, a unit test of the pure emit) skips
      // the check: the binding is a fact about the activation, and the
      // question here is "would this emit once aimed".
      case 'becomeCopyOfTarget': {
        if (!targetId || !sourceCard?.instanceId) break;
        const target = allOf(state, 'Battlefield')
          .find(c => c.instanceId === targetId);
        if (!target) break;
        if (e.xBinding === 'targetMv' && ctx.xValue !== undefined && ctx.xValue !== null &&
            Number(target.cmc || 0) !== Number(ctx.xValue)) break;
        out.push({
          type: 'BECOME_COPY', cardId: sourceCard.instanceId, sourceId: targetId,
          untilEndOfTurn: !!e.untilEndOfTurn,
          keepOwnAbilityText: e.keepOwnAbility ? (ability?.raw || null) : null
        });
        break;
      }
      // 0.8.4 S16 — "copy target instant or sorcery spell" / "copy that
      // spell". The stack item to copy is the target for the targeted form
      // and `ctx.copyStackItemId` (the cast event's own stack id, read off
      // the trigger item by the rung) for the subject form; without one the
      // atom emits nothing, which is the honest answer for a probe and for a
      // spell that has already left the stack. `ctx.copyNewTargetId` is the
      // copier's answer to "you may choose new targets" — the rung asks the
      // player or applies the AI's policy, and the emitter only carries it.
      case 'copySpell': {
        const itemId = e.target ? targetId : (ctx.copyStackItemId || null);
        if (!itemId) break;
        out.push({
          type: 'COPY_SPELL', stackItemId: itemId, controller,
          ...(ctx.copyNewTargetId ? { newTargetId: ctx.copyNewTargetId } : {}),
          ...(e.returnToHand ? { returnToHand: true } : {}),
          sourceName: sourceCard?.name || null
        });
        break;
      }
      // 0.8.4 S16 — "Sacrifice it at the beginning of the next end step": a
      // stamp on the mint the sentence before it emitted. The applier turns
      // it into a per-token stamp naming the end step it was written in, and
      // the end-step event's sweep consumes it (mutations.js). The partner is
      // guaranteed by parseEffectAtoms; a partner that emitted nothing (no
      // target) leaves nothing to stamp, which is the right nothing.
      case 'lastTokenAtNextEndStep': {
        let i = out.length - 1;
        while (i >= 0 && out[i].type === 'CREATE_TOKEN') {
          out[i].atNextEndStep = e.action;
          i -= 1;
          if (!e.plural) break;
        }
        break;
      }

      // EDHREC — "that creature's controller sacrifices it" on a reanimation
      // Aura's leave trigger (Animate Dead, Necromancy): the host as it was
      // when the Aura left (CR 608.2h), sacrificed by whoever controls it now.
      case 'sacrificeAttachedCreature': {
        const host = attachmentHost(state, ctx.sourceLastKnown || ctx.sourceCard, ctx.attachmentMemory);
        if (!host || !state) break;
        const live = allOf(state, 'Battlefield').find(c => c.instanceId === host.instanceId && !c.phasedOut);
        if (!live) break;
        out.push({ type: 'MOVE_CARD', cardId: live.instanceId, to: 'graveyard', sacrifice: true });
        break;
      }
      // 0.7.3 S3 — a copy of the permanent the SOURCE is attached to.
      // Missing host or missing state emits nothing, matching tokenCopySpec's
      // null contract — an orphaned aura's upkeep makes no token.
      case 'tokenCopyOfHost': {
        const host = attachmentHost(state, ctx.sourceCard, ctx.attachmentMemory);
        if (!host) break;
        const spec = tokenCopySpec(host, { controller, amount: 1 });
        if (!spec) break;
        if (e.exceptPT) {
          // Copy exceptions do not copy a CDA defining the replaced P/T
          // (CR 707.9d). Ordinary bonuses, such as Nighthowler's, still apply.
          spec.rulesText = String(spec.rulesText || '').split('\n')
            .filter(line => !parseCdaStats(host, line)).join('\n');
          spec.power = e.exceptPT.power;
          spec.toughness = e.exceptPT.toughness;
        }
        // 0.8.3 S15 — Helm of the Host: the copy is not legendary.
        if (e.nonLegendary) spec.typeLine = String(spec.typeLine || '').replace(/\bLegendary\s+/i, '');
        out.push(withTransformCopyExceptions(spec,e));
        break;
      }
      case 'lastTokenKeywords': {
        // A separate grant isn't part of the token's copiable text.
        const last = out[out.length - 1];
        if (!last || last.type !== 'CREATE_TOKEN') break;
        // EDHREC cluster 117 — a granted quoted ability ("It gains haste and
        // "When this token dies, draw a card."", Jaxis) is written into the
        // token's text, where the trigger rungs read it. An approximation in
        // one direction only: a later copy of that token would copy the line.
        if (e.addedAbility) last.rulesText = [String(last.rulesText || '').trim(), e.addedAbility].filter(Boolean).join('\n');
        last.grantedKeywords = [...new Set([...(last.grantedKeywords || []), ...e.keywords])];
        if (e.untilEndOfTurn) last.temporaryKeywords = [...new Set([...(last.temporaryKeywords || []), ...e.keywords])];
        else last.permanentKeywords = [...new Set([...(last.permanentKeywords || []), ...e.keywords])];
        break;
      }
      case 'noteEnchantment':
        break; // the return atom before it carries the type change
      case 'returnSelfAsEnchantment': {
        // "If it was a creature": read off the trigger's subject snapshot —
        // once it has returned as an enchantment, its next trip to the
        // graveyard is not a creature dying and nothing comes back.
        const was = ctx.subject || sourceCard;
        if (!sourceCard?.instanceId || !/\bcreature\b/i.test(String(was?.typeLine || ''))) break;
        out.push({ type: 'RETURN_AS_ENCHANTMENT', cardId: sourceCard.instanceId, controller: sourceCard.owner || controller, sourceName: sourceCard.name });
        break;
      }

      // 0.7.1 Q3 — a copy of the permanent this trigger belongs to.
      case 'tokenCopyOfSelf': {
        const subj = ctx.subject || ctx.sourceCard;
        if (!subj) break;
        // The intervening-if, checked where the subject is known. A token that
        // copies itself is how one Gruff Triplets fills a battlefield.
        if (e.notToken && subj.isToken) break;
        const spec = tokenCopySpec(subj, { controller, amount: e.amount || 1 });
        if (!spec) break;
        if (e.addTypes?.length) spec.typeLine = addTypesToLine(spec.typeLine, e.addTypes);
        out.push(spec);
        break;
      }

      case 'landThresholdTokenCopy': {
        if(!state)break;
        const field=state?.[zoneKey(controller,'Battlefield')]||[],statics=state?computeStatics(state):null;
        const lands=field.filter(c=>!c.phasedOut&&/\bland\b/i.test(effectiveTypeLine(c,statics))).length;
        if(lands<e.min){out.push(...toMutations({effects:[e.token]},ctx));break;}
        const live=allOf(state,'Battlefield').find(c=>c.instanceId===sourceCard?.instanceId&&(c.enteredAt??null)===(sourceCard?.enteredAt??null));
        const copy=tokenCopySpec(ctx.sourceLastKnown||live||sourceCard,{controller,amount:1});
        if(copy)out.push(copy);
        break;
      }

      // 0.7.1 Q2 — Second Harvest. One copy per token already on the
      // controller's battlefield, read at emit time. A board with no tokens
      // emits nothing, which is what the card does.
      case 'tokenCopyEachToken': {
        const field = ctx.state?.[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || [];
        const tokens=field.filter(c=>c.isToken&&!c.phasedOut).map(token=>tokenCopySpec(token,{controller,amount:1})).filter(Boolean);
        if(tokens.length)out.push({type:'CREATE_TOKEN_BATCH',tokens});
        break;
      }

      // 0.6.0 E7 — Noxious Gearhulk: the CONTROLLER gains the destroyed
      // creature's toughness. Read off the board at emit time, while the
      // victim is still on it; no target chosen (the optional destroy was
      // declined) means no gain, correctly.
      // EDHREC cluster 139 — Starfall Invocation: the reader bound to the
      // wipe before it; the applier offers what that wipe put into the
      // caster's graveyard and is still there.
      case 'returnCasualty': {
        const key = casualtyKeyFor(idx);
        if (!key) break;
        out.push({ type: 'RETURN_CASUALTY', controller, casualtyKeyRead: key, types: e.types || ['creature'], sourceName: sourceCard?.name || null });
        break;
      }
      case 'lifeTargetToughness': {
        // EDHREC cluster 139 — "If a creature is destroyed this way, you gain
        // life equal to its toughness" (Noxious Gearhulk) reads the ledger its
        // own destroy wrote: an indestructible or regenerated target was not
        // destroyed and gives nothing; a destroyed one gives its toughness as
        // it last existed. It was read off the target before the destroy was
        // even tried, so a Darksteel Colossus paid out eleven life.
        const key = casualtyKeyFor(idx);
        if (!key) break;
        out.push({ type: 'COUNT_SIZED', xFrom: { kind: 'casualtyStat', stat: 'toughness', key, verb: 'destroy', types: ['creature'] }, controller,
          sourceCard: sourceCard ? { instanceId: sourceCard.instanceId, name: sourceCard.name } : null,
          parts: [{ mutation: { type: 'CHANGE_LIFE', target: controller, amount: 1 }, scale: { amount: 1 } }] });
        break;
      }

      case 'untapThem': {
        // "Untap them." — whatever the pump just before it addressed, read
        // off that atom's own GRANT_TEMP (the untapIt precedent below). A pump
        // that found nothing to pump emitted nothing, and so does this.
        const pumped = [...out].reverse().find(m => m.type === 'GRANT_TEMP' && Array.isArray(m.cardIds));
        (pumped?.cardIds || []).forEach(id => out.push({ type: 'TAP_UNTAP_CARD', cardId: id, tapped: false }));
        break;
      }
      case 'counterSubjectSpell': {
        // EDHREC — Boromir: the spell whose cast fired this trigger, by the
        // stack id the cast event carried (compiledTriggerMutations passes it
        // through). Without one there is nothing to point at, and the stack
        // top would be the wrong spell — this trigger itself sits above it.
        if (!ctx.stackInstanceId) break;
        out.push({ type: 'COUNTER_STACK_ITEM', stackItemId: ctx.stackInstanceId, filter: { any: true }, filterText: 'spell' });
        break;
      }
      case 'untapIt':
      case 'grantHasteIt': {
        const take = [...out].reverse().find(m => m.type === 'GAIN_CONTROL');
        if (take) {
          if (e.kind === 'untapIt') take.untap = true;
          else take.haste = true;
          break;
        }
        // EDHREC — Dragon Tempest: "Whenever a creature you control with flying
        // enters, it gains haste until end of turn" — "it" is the trigger's
        // subject (or the spell's target); with no control change to ride,
        // the haste is its own temporary grant.
        if (e.kind === 'grantHasteIt') {
          const id = targetId || ctx.subject?.instanceId;
          if (id) out.push({ type: 'GRANT_TEMP', cardIds: [id], flags: ['haste'], protection: [] });
        }
        break;
      }
      case 'combatShield':
        if(e.target&&!targetId)break;
        if(e.untap)out.push({type:'TAP_UNTAP_CARD',cardId:targetId,tapped:false});
        out.push({type:'PREVENT_COMBAT_DAMAGE',controller,cardId:e.target?targetId:null,source:sourceCard?.name||'Combat prevention',
          ...(e.audience?{audience:e.audience}:{}),...(e.rewardToken?{rewardToken:e.rewardToken}:{}),
          ...(e.allDamage?{allDamage:true}:{}),...(e.sourceScope?{sourceScope:e.sourceScope}:{}),...(e.nonSubtype?{nonSubtype:e.nonSubtype}:{})});
        break;
      case 'tapTarget':
        if (targetId) out.push({ type: 'TAP_UNTAP_CARD', cardId: targetId, tapped: !e.untap });
        if (targetId && e.goad) out.push({ type: 'GOAD', cardIds: [targetId], controller });
        break;
      case 'attackerAndYouDrawLose': {
        const sides = [...new Set([ctx.subjectController, controller].filter(Boolean))];
        out.push(...sides.map(side => ({ type: 'DRAW_CARDS', controller: side, amount: 1 })),
          ...sides.map(side => ({ type: 'CHANGE_LIFE', target: side, amount: -1 })));
        break;
      }
      case 'blockTax': {
        const amount=e.amount==='X'?resolveXAmount(e.xFrom,xctxFor(e)):e.amount;
        if(Number.isSafeInteger(amount)&&amount>=0)out.push({type:'BLOCK_TAX',amount,controller,sourceName:sourceCard?.name});
        break;
      }
      case 'blockLimit':
        out.push({type:'BLOCK_LIMIT',max:e.max,controller,sourceName:sourceCard?.name});
        break;
      case 'goad': {
        const ids = e.allOpponents ? allOf(state, 'Battlefield').filter(c =>
          /\bcreature\b/i.test(c.typeLine || '') && !c.phasedOut && seatOfPermanent(state, c.instanceId) !== controller)
          .map(c => c.instanceId) : targetId ? [targetId] : [];
        if (ids.length) out.push({ type: 'GOAD', cardIds: ids, controller });
        break;
      }
      case 'attackRequirement':
        out.push({type:'REQUIRE_ATTACKS',controller,duration:e.duration,otherPlayer:e.otherPlayer,sourceName:sourceCard?.name});
        break;
      case 'becomeMonarch':
        out.push({ type: 'BECOME_MONARCH', controller });
        break;
      // EDHREC cluster 143 — an emblem with a quoted ability (quotedEmblem.js).
      case 'quotedEmblem':
        out.push({ type: 'ADD_QUOTED_EMBLEM', controller, text: e.text, name: `${sourceCard?.name || 'Planeswalker'} Emblem` });
        break;
      // EDHREC cluster 131 — the Ring tempts the ability's controller.
      case 'ringTempts':
        out.push({ type: 'RING_TEMPTS', controller, sourceName: sourceCard?.name || null });
        break;
      case 'attackerDamagesController':
        if (ctx.subject && ctx.subjectController) out.push({ type: 'CHANGE_LIFE', target: ctx.subjectController,
          amount: -e.amount, isDamage: true, sourceCard: ctx.subject, sourceSide: ctx.subjectController });
        break;
      case 'transformSelf':
        if(sourceCard?.instanceId)out.push({type:'TRANSFORM',cardId:sourceCard.instanceId,enteredAt:sourceCard.enteredAt??null,count:sourceCard.transformCount||0});
        // EDHREC cluster 136 — Westvale's untap, for the same object only.
        if(e.untap&&sourceCard?.instanceId)out.push({type:'TAP_UNTAP_CARD',cardId:sourceCard.instanceId,tapped:false,enteredAt:sourceCard.enteredAt??null});
        break;
      // EDHREC cluster 136 — exile it, then return it transformed (a new
      // object, CR 400.7): the applier checks it is still this object first.
      case 'exileReturnSelf':
        if(sourceCard?.instanceId)out.push({type:'EXILE_RETURN_SELF',cardId:sourceCard.instanceId,enteredAt:sourceCard.enteredAt??null,
          transformed:!!e.transformed,...(e.control==='you'?{controller}:{})});
        break;
      case 'untapSelf':
        if (sourceCard?.instanceId) out.push({ type: 'TAP_UNTAP_CARD', cardId: sourceCard.instanceId, tapped: false });
        break;
      case 'lockActivations':
        if (targetId) out.push({ type: 'LOCK_ACTIVATIONS', cardId: targetId });
        break;
      case 'graveyardToHandAll':
        // EDHREC cluster 113 — Dawn's mass return to hand, read live by the applier.
        out.push({ type: 'RETURN_GRAVEYARD_TO_HAND', controller, cardType: e.cardType, ...(e.powerMax != null ? { powerMax: e.powerMax } : {}), sourceName: sourceCard?.name || null });
        break;
      // EDHREC cluster 135 — mutations engine code computed already (a modal
      // spell's modes after its search, riding the human's search request).
      // No template produces this kind; the parser never builds it.
      case 'presetMutations':
        out.push(...(e.mutations || []));
        break;
      case 'searchPolicy':
        // EDHREC cluster 112 — a seat the engine answers for searches by policy
        // as a rider of a human's search request (Tempt with Discovery's extra
        // land for the caster once the human opponent has taken theirs). The
        // same shape searchPolicy.js's policySearchMutation builds — spelled
        // out here because that module imports this one.
        if (e.spec) out.push({ type: 'SEARCH_LIBRARY_POLICY', controller: e.seat || controller, filter: e.spec.filter, destination: e.spec.destination,
          tapped: !!e.spec.tapped, amount: e.spec.amount || 1, reveal: !!e.spec.reveal, sourceName: e.sourceName || sourceCard?.name || null });
        break;
      case 'proliferate':
        // EDHREC cluster 111 — Ripples of Potential's flag: the chooser's own
        // permanents the proliferate grew may then phase out.
        out.push({ type: 'PROLIFERATE', controller, sourceName: sourceCard?.name || null, ...(e.phaseOutProliferated ? { phaseOutProliferated: true } : {}) });
        break;
      case 'exileTargets':
        targetIds.forEach(id => out.push({ type: 'MOVE_CARD', cardId: id, to: 'exile' }));
        break;
      case 'tokenPerExiledToController': {
        if (!state) break;
        const spec = e.spec;
        targetIds.forEach(id => {
          const side = seatOfPermanent(state, id);
          if (!side) return;
          out.push({
            type: 'CREATE_TOKEN', controller: side,
            name: spec.name || `${spec.subtype} Token`,
            typeLine: spec.typeLine || `Token Creature — ${spec.subtype}`,
            power: spec.power, toughness: spec.toughness, color: spec.color, amount: 1,
            rulesText: spec.rulesText || `${spec.power}/${spec.toughness} ${spec.color || ''} ${spec.subtype} creature token.`.replace(/\s+/g, ' '),
            custom: true
          });
        });
        break;
      }
      case 'drawPerSelfCounter':
        if (!sourceCard?.instanceId || !namesCard(e.on, sourceCard)) break;
        out.push({ type: 'DRAW_PER_COUNTER', controller, cardId: sourceCard.instanceId, counterType: e.counterType, per: e.per ?? 1, sourceName: sourceCard.name });
        break;

      // 0.4.2 Y6 — untap up to N of your own tapped lands.
      //
      // No state means no board to read, so emit nothing rather than guess —
      // silence is the safe answer and the caller falls through.
      //
      // WHICH lands is a real choice when more than N are tapped, and this
      // picks rather than prompts: distinct names first, so the player keeps
      // the widest range of colours available. That is a heuristic, not the
      // rule — but unlike a wrong target or a dropped clause it cannot
      // reverse what the card does, only leave a slightly worse mana mix. If
      // it ever matters in play it becomes a picker.
      // 0.4.2 Y6 — Windfall. Both hands are pitched and both players redraw
      // to the LARGEST hand pitched, so the count comes off the board at
      // resolution rather than out of the text. Read BEFORE the discards are
      // applied, which is correct: the discards are simultaneous, and the
      // number is locked in as they happen.
      //
      // The resolving spell is already on the stack, so it is not in hand and
      // cannot count toward its own total.
      case 'windfall': {
        if (!state) break;
        // Every seat still in the game pitches, then every one redraws (the
        // four-seat series, step 1B): the DISCARDs in seat order, then the
        // DRAWs in seat order — at two seats the same four mutations as before.
        // A departed seat has no hand and is dealt nothing (CR 800.4a).
        const hands = liveSeats(state).map(seat => ({ seat, size: (state[zoneKey(seat, 'Hand')] || []).length }));
        const redraw = Math.max(0, ...hands.map(h => h.size));
        hands.forEach(({ seat, size }) => {
          if (size > 0) out.push({ type: 'DISCARD', controller: seat, amount: size });
        });
        if (redraw > 0) {
          hands.forEach(({ seat }) => out.push({ type: 'DRAW_CARDS', controller: seat, amount: redraw }));
        }
        break;
      }

      // EDHREC — the class form (Dramatic Reversal's nonland permanents,
      // "creatures", "artifacts", "permanents"): every tapped one the
      // controller controls, by effective type.
      case 'untapAll': {
        if (!state) break;
        const staticsMap = computeStatics(state);
        const field = state[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || [];
        // EDHREC cluster 61 — the attacking set, the turn's attackers (the
        // declaration's refs, this object's entry), a subtype with the
        // source itself, and "other" without it.
        const attackedRefs = state.attackedCreatureRefsThisTurn || [];
        const admits = (c) => {
          if (e.excludeSelf && sourceCard && c.instanceId === sourceCard.instanceId) return false;
          if (e.includeSelf && sourceCard && c.instanceId === sourceCard.instanceId) return true;
          const tl = effectiveTypeLine(c, staticsMap);
          if (e.filter === 'permanents') return true;
          if (e.filter === 'nonland permanents') return !/\bland\b/i.test(tl);
          if (e.filter === 'attacking') return !!c.attacking;
          if (e.filter === 'attacked') return attackedRefs.some(r => r.cardId === c.instanceId && r.enteredAt === (c.enteredAt ?? null));
          if (e.filter === 'subtype') return creatureTypeNames(c, staticsMap).includes(e.subtype);
          return new RegExp(`\\b${e.filter.slice(0, -1)}\\b`, 'i').test(tl);
        };
        const chosen = field.filter(c => c.tapped && !c.phasedOut && admits(c));
        chosen.forEach(c => out.push({ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: false }));
        if (chosen.length > 0) {
          out.push({ type: 'LOG_MESSAGE', message: `${labelFor(controller)} untaps ${chosen.map(c => `"${c.name}"`).join(', ')}.` });
        }
        break;
      }
      case 'untapLands': {
        if (!state) break;
        const field = state[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || [];
        const tappedLands = field.filter(c =>
          c.tapped && /\bland\b/i.test(c.typeLine || ''));
        const seen = new Set();
        const distinct = [];
        const duplicates = [];
        tappedLands.forEach(c => {
          if (seen.has(c.name)) duplicates.push(c);
          else { seen.add(c.name); distinct.push(c); }
        });
        const chosen = [...distinct, ...duplicates].slice(0, e.amount === 'all' ? tappedLands.length : (e.amount || 0));
        chosen.forEach(c => out.push({ type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: false }));
        if (chosen.length > 0) {
          out.push({ type: 'LOG_MESSAGE', message: `${labelFor(controller)} untaps ${chosen.map(c => `"${c.name}"`).join(', ')}.` });
        }
        break;
      }
      case 'wipe': {
        // 'self'/'opponent' are relative to whoever is resolving this. Step
        // 3D — 'opponent' is every live opponent: a seat list, or the sole
        // opponent as the scalar it always was at two seats.
        const others = othersOf();
        // EDHREC cluster 139 — "… target player controls" (Settle the
        // Wreckage): that seat only, and nothing without a live one.
        if (e.targetPlayer && !(state && liveSeats(state).includes(targetId))) break;
        const side = e.targetPlayer ? targetId : e.side === 'self' ? controller
          : e.side === 'opponent' ? (others.length === 1 ? others[0] : others)
            : 'both';
        // 0.7.5 U3 — a threshold read off the CHOSEN target (Fell the
        // Mighty: "power greater than target creature's power"). The stat is
        // the printed power, mirroring toughnessMax's applier read — a
        // deliberate pair; change both or neither. No computable target →
        // emit nothing (the 0.6.2 rule): a wipe sized by a stat nobody can
        // read must refuse, not guess at zero.
        let thresholdFields = {};
        if (e.threshold?.from === 'target') {
          if (!targetId || !state) break;
          const chosen = allOf(state, 'Battlefield')
            .find(c => c.instanceId === targetId);
          // 0.7.5 review — LIVE power, counters and anthems folded in: the
          // card's canonical play is targeting your counter-laden small
          // commander, and a printed read destroyed the caster's own
          // now-bigger creatures. The applier's powerGt comparison reads
          // live power too — a deliberate pair; change both or neither.
          // (toughnessMax keeps its printed read: its shipped cards were
          // measured against it, and changing it needs its own pass.)
          const p0 = chosen ? effectiveStats(state, chosen).power : NaN;
          if (!Number.isFinite(p0)) break;
          thresholdFields = { powerGt: p0 };
        }
        // 0.3.4 V4: `exile` rides on the same mutation — Farewell's four
        // modes are all "Exile all <type>".
        out.push({
          // EDHREC cluster 65 — "each player sacrifices all …" (All Is Dust)
          // is the same sweep as a sacrifice: nothing regenerates or survives
          // by indestructible.
          type: e.sacrifice ? 'SACRIFICE_ALL' : 'DESTROY_ALL',
          filter: {
            // 0.7.13 — a compound filter arrives as an array already; the
            // applier has always read this disjunctively.
            types: Array.isArray(e.filter) ? e.filter : [e.filter], side,
            ...(e.notTypes ? { notTypes: e.notTypes } : {}),
            ...(e.notSubtypes ? { notSubtypes: e.notSubtypes } : {}),
            // EDHREC cluster 130 — a subtype head and a tapped state.
            ...(e.subtypes ? { subtypes: e.subtypes } : {}),
            ...(e.tapped !== undefined ? { tapped: e.tapped } : {}),
            ...(e.nontoken ? {nontoken:true} : {}),
            // EDHREC — the printed power floor (Dusk, Elspeth's −3), live power.
            ...(e.powerGt !== undefined ? { powerGt: e.powerGt } : {}),
            // EDHREC cluster 65 — the mana-value cap and the colour gate.
            ...(e.mvMax !== undefined ? { mvMax: e.mvMax } : {}),
            ...(e.colored ? { colored: true } : {}),
            // EDHREC cluster 139 — "all attacking creatures" (Settle).
            ...(e.attacking ? { attacking: true } : {}),
            ...thresholdFields
          },
          exile: !!e.exile
        });
        break;
      }
      // EDHREC cluster 65 — Culling Ritual's "Add {B} or {G} for each
      // permanent destroyed this way": the count exists only inside the
      // applier, so the rider is a flag on the sweep, as the life loss is.
      case 'wipeManaRider': {
        const wipeMut = [...out].reverse().find(m => m.type === 'DESTROY_ALL' || m.type === 'SACRIFICE_ALL');
        if (wipeMut) { wipeMut.manaPerDestroyed = e.colors; wipeMut.sourceName = sourceCard?.name || null; }
        break;
      }
      // EDHREC cluster 65 — Approach of the Second Sun. "Cast from your hand"
      // is a cast with no other origin stamped; the count is the seat's casts
      // of that name this game, this one included.
      case 'secondSunApproach': {
        if (!state || !sourceCard?.instanceId) break;
        const fromHand = !ctx.castFrom || ctx.castFrom === 'hand';
        const casts = Number(state.spellsCastThisGame?.[seat]?.[e.name]) || 0;
        if (fromHand && casts >= 2) {
          out.push({ type: 'LOG_MESSAGE', message: `[Spell] "${e.name}" was cast from hand for the second time this game.` });
          out.push({ type: 'WIN_GAME', winner: controller, sourceName: sourceCard.name });
          break;
        }
        out.push({ type: 'LOG_MESSAGE', message: `[Spell] "${e.name}": ${fromHand ? `the ${casts <= 1 ? 'first' : 'only'} cast from hand this game` : 'not cast from hand'} — it goes back into the library.` });
        out.push({ type: 'MOVE_CARD', cardId: sourceCard.instanceId, to: 'library', position: e.depth - 1 });
        out.push({ type: 'CHANGE_LIFE', target: controller, amount: e.life });
        break;
      }

      // 0.6.0 E4 — Deadly Tempest's second sentence. Folds onto the wipe the
      // way untapIt folds onto GAIN_CONTROL: the count exists only inside the
      // applier, so the rider is a flag on the mutation, not a guess here.
      case 'wipeLifeLoss': {
        const wipeMut = [...out].reverse().find(m => m.type === 'DESTROY_ALL');
        if (wipeMut) wipeMut.lifePerDestroyed = true;
        break;
      }
      // 0.6.0 E5 — mill and scry/surveil finally have a verb. The atoms have
      // compiled since 0.2.x while this switch said "handled elsewhere", and
      // nowhere was elsewhere: Emry's ETB milled nothing, Doom Whisperer's
      // surveil did nothing. MILL is pure state; LOOK_TOP carries the
      // decision to the player as a pending request (the DISCARD precedent).
      case 'mill': {
        const millController=sideFor(e);
        if (!millController) break;
        // Deck D — a count sized by the source's own counters (Out of the
        // Tombs) is read by the applier, live; `lastKnown` is the fallback
        // for a source that left before the mill applied.
        if (e.amountFromCounters) {
          if (!sourceCard?.instanceId) break;
          out.push({ type: 'MILL', controller:millController, amountFromCounters: { cardId: sourceCard.instanceId,
            counterType: e.amountFromCounters.counterType,
            lastKnown: normalizeCounters(sourceCard)[e.amountFromCounters.counterType] || 0 } });
          break;
        }
        out.push({ type: 'MILL', controller:millController, amount: e.amount ?? 1 });
        break;
      }
      // 0.7.7 H2 — hideaway's payoff. The card it may play is the one this
      // permanent hid away, found by the `hideawayOf` tag W5 stamps at exile
      // time rather than by guessing which exiled card was meant.
      //
      // The EXPIRY is the part that would go wrong silently: `permissionLapsed`
      // treats a non-finite `expiresAfterTurn` as NEVER lapsing (correctly —
      // that is Villainous Wealth's shape), so omitting it here would park a
      // free-castable card in the ghost hand for the rest of the game. The
      // printed permission is for this resolution only; the narrowest window
      // this engine has is the turn, so that is what it gets, and it is
      // deliberately more generous than printed rather than unbounded.
      case 'playHideaway':
        if (!sourceCard?.instanceId) break;
        // 0.7.19 — the TRAILING condition (Spinerock Knoll, Mosswort Bridge).
        // Gated HERE, at the moment of resolution, because that is when the
        // board is what it is: a payoff that grants the free cast regardless is
        // strictly better than printed. A KNOWN-FALSE condition logs rather
        // than falling silent, so "deliberately did nothing" stays
        // distinguishable from "did not understand" (the `conditional` arm's
        // rule, applied to the one other atom that carries a condition).
        if (e.condition) {
          if (!state) break;
          if (!evaluateCondition(state, e.condition, controller, sourceCard)) {
            out.push({
              type: 'LOG_MESSAGE',
              message: `"${sourceCard.name}": ${e.condition.kind === 'damageDealt'
                ? `no opponent has been dealt ${e.condition.min} or more damage this turn`
                : `creatures you control have less than ${e.condition.min} total power`} — the hidden card stays exiled.`
            });
            break;
          }
        }
        out.push({
          type: 'GRANT_HIDEAWAY_CAST',
          controller,
          sourceId: sourceCard.instanceId,
          sourceName: sourceCard.name,
          free: e.free !== false,
          expiresAfterTurn: windowExpiry(state, controller, 'endOfTurn')
        });
        break;
      // 0.7.1 Q7b — "that player mills that many cards". "That player" is the
      // one who was dealt the combat damage, which in a two-player game is the
      // ability controller's opponent; "that many" is the damage itself.
      //
      // An amount nobody can compute must NOT become a mutation (0.6.2's rule),
      // so a context with no damage in it emits nothing rather than milling one
      // card or zero. That is also what keeps this honest on every OTHER event:
      // the atom only ever appears on a combat-damage trigger, and only that
      // event supplies the number.
      // 0.7.1 Q8 — one MILL mutation per player the sentence names. `each
      // player` includes the caster, which is the whole difference between
      // Fractured Sanity and Breach the Multiverse and is why the subject is
      // carried rather than assumed.
      // Step 3D — "each player" is every live seat (the caster included);
      // "each opponent" / "defending player" the seats the scope names — a
      // defending player OUTSIDE combat is refused, never defaulted (§0.4 R10).
      case 'revealUntilLandToGraveyard':
        for (const side of opponentsOf(state,controller)) {
          const library=state[zoneKey(side,'Library')]||[];
          const land=library.findIndex(c=>/\bland\b/i.test(c.typeLine||''));
          const revealed=library.slice(0,land<0?library.length:land+1);
          out.push({type:'LOG_MESSAGE',message:`${labelFor(side)} reveals ${revealed.length?revealed.map(c=>`"${c.name}"`).join(', '):'no cards'} and puts those cards into their graveyard.`});
          // Revealing and putting cards into a graveyard is not the mill
          // action: Zellix must not trigger from this ability.
          out.push(...revealed.map(c=>({type:'MOVE_CARD',cardId:c.instanceId,to:'graveyard'})));
        }
        break;
      case 'millPlayer': {
        if (!legalPlayerTargets(state, controller).includes(targetId)) break;
        // EDHREC cluster 149 — "target opponent mills …" (Overture).
        if (e.target === 'opponent' && !opponentsOf(state, controller).includes(targetId)) break;
        // EDHREC — Altar of Dementia's sacrificed-power mill; cluster 149 —
        // a size read off the TARGET ("half their library").
        const base = e.amount === 'X' ? resolveXAmount(e.xFrom, { ...xctx, subjectSide: targetId }) : e.amount;
        if (base === null) break;
        const amount = base * (e.per ?? 1);
        if (amount === 0) { logX0(); break; }
        out.push({type:'MILL',controller:targetId,amount});
        break;
      }
      // EDHREC cluster 120 — Endurance: the announced player's graveyard, all
      // of it, onto the bottom of their library in a random order.
      case 'graveyardToBottom': {
        if (!targetId || !legalPlayerTargets(state, controller).includes(targetId)) break;
        out.push({ type: 'GRAVEYARD_TO_LIBRARY_BOTTOM', controller: targetId, sourceName: sourceCard?.name || null });
        break;
      }
      // EDHREC cluster 128 — the Eldrazi's library exiles, control and sacrifice.
      case 'exileTopPlayers': {
        const sides = seatsFor(e, e, 'exile');
        if (!sides) break;
        sides.forEach(side => out.push({ type: 'EXILE_TOP', from: side, amount: e.amount }));
        break;
      }
      case 'exileTopHalfTarget': {
        if (!targetId || !legalPlayerTargets(state, controller).includes(targetId) || !opponentsOf(state, controller).includes(targetId)) break;
        const size = (state?.[zoneKey(targetId, 'Library')] || []).length;
        // Half of an empty library is nothing, and EXILE_TOP says so.
        const amount = e.round === 'up' ? Math.ceil(size / 2) : Math.floor(size / 2);
        out.push({ type: 'EXILE_TOP', from: targetId, amount });
        break;
      }
      case 'gainControlAllOfPlayer': {
        if (!targetId || !legalPlayerTargets(state, controller).includes(targetId) || !state) break;
        const statics = computeStatics(state);
        (state[zoneKey(targetId, 'Battlefield')] || []).filter(c => !c.phasedOut && /\bcreature\b/i.test(effectiveTypeLine(c, statics)))
          .forEach(c => out.push({ type: 'GAIN_CONTROL', cardId: c.instanceId, controller }));
        break;
      }
      case 'sacrificeAllOwnCreatures':
        out.push({ type: 'SACRIFICE_ALL', filter: { types: ['creature'], side: controller } });
        break;
      case 'drawToHandSize': {
        if (!state) break;
        const n = Math.max(0, (Number(e.size) || 0) - (state[zoneKey(controller, 'Hand')] || []).length);
        if (n > 0) out.push({ type: 'DRAW_CARDS', controller, amount: n });
        break;
      }
      case 'halfXGainDraw': {
        const x = Number(sourceCard?.xValue);
        if (!Number.isFinite(x)) break;
        const half = e.round === 'up' ? Math.ceil(Math.max(0, x) / 2) : Math.floor(Math.max(0, x) / 2);
        if (half > 0) out.push({ type: 'CHANGE_LIFE', target: controller, amount: half }, { type: 'DRAW_CARDS', controller, amount: half });
        break;
      }
      case 'millPlayers': {
        const sides = e.who === 'opponent'
          ? seatsFor(e, e, 'mill')
          : seatsFor(e, { who: 'each', scope: 'all' }, 'mill');
        if (!sides) break;
        // EDHREC cluster 149 — the kicked cast's instead (Maddening Cacophony).
        const mill = e.kickedInstead && sourceCard?.isKicked ? { ...e, ...e.kickedInstead } : e;
        // EDHREC cluster 137 — an amount read off the board (The Water
        // Crystal's hand), each seat's own when the count says "their".
        if (mill.amount === 'X') {
          sides.forEach(side => {
            const n = mill.xUnit ? 1 : resolveXAmount(mill.xFrom, { ...xctx, subjectSide: side });
            if (Number.isFinite(n) && n > 0) out.push({ type: 'MILL', controller: side, amount: n });
            else if (n === 0) logX0();
          });
          break;
        }
        sides.forEach(side => out.push({ type: 'MILL', controller: side, amount: mill.amount }));
        break;
      }

      case 'millDamagedPlayer': {
        // "That many" binds to the event, whether it was damage or life
        // loss. Life payments are loss too, without being damage.
        const dealt = toNumber(ctx.lifeLost ?? ctx.damage);
        if (!Number.isFinite(dealt) || dealt <= 0) break;
        const affected = asSeat(ctx.affectedPlayer, null);
        const sides = ctx.lifeLost != null
          ? (affected && liveSeats(state).includes(affected) ? [affected] : [])
          : seatsFor(e, { who: 'opponent', scope: 'damaged' }, 'mill');
        if (!sides) break;
        sides.forEach(side => out.push({ type: 'MILL', controller: side, amount: dealt }));
        break;
      }
      // 0.6.7 M4 — tap them all, and if the NEXT atom is the skip-untap rider,
      // stamp it on the same permanents in the same mutation. Emitting the tap
      // without the rider would be a half-resolution that logs success, which
      // is what 0.6.0 E1's whole-sentence rule exists to prevent.
      case 'tapAllTargetOpponent': {
        // Step 3D — the CHOSEN seat's field (the sole opponent's at two
        // seats; the AI's largest-board pick, or a parked choice, wider).
        const seats = seatsFor(e, { who: 'opponent', scope: e.scope || 'target' }, 'tapAll');
        if (!seats) break;
        const wantsNonland = /nonland/.test(e.filter || '');
        const noun = (e.filter || '').replace('nonland ', '').replace(/s$/, '');
        // EDHREC cluster 130 — "your opponents control" is EVERY opponent's
        // field (Cryptic Command); a target opponent is still one seat.
        const victims = seats.flatMap(seat => state?.[zoneKey(seat, 'Battlefield')] || []).filter(c => {
          if (c.phasedOut) return false;
          const type = String(c.typeLine || '').toLowerCase();
          if (wantsNonland && type.includes('land')) return false;
          return noun === 'permanent' ? true : type.includes(noun);
        });
        const rider = effects[idx + 1]?.kind === 'skipNextUntap';
        victims.forEach(c => out.push({
          type: 'TAP_UNTAP_CARD', cardId: c.instanceId, tapped: true,
          ...(rider ? { skipNextUntap: true } : {})
        }));
        break;
      }
      // Consumed by the atom above; on its own it names no permanents.
      case 'skipNextUntap':
        break;

      // 0.8.4 S18 — winning and losing (Mechanized Production, Hellkite
      // Tyrant, Biovisionary). Emitted even with no state: the applier is
      // where the game ends, and the probe only asks whether this emits.
      case 'winGame':
        out.push({ type: 'WIN_GAME', winner: controller, sourceName: sourceCard?.name });
        break;
      case 'loseGame': {
        // EDHREC cluster 144 — the players the source attacked this turn,
        // still in the game (Angel of Destiny).
        if (e.who === 'attackedBySource') {
          if (!state) break;
          const live = findPermanent(state, sourceCard?.instanceId)?.card || sourceCard;
          (live?.attackedPlayersThisTurn || []).filter(seat => liveSeats(state).includes(seat) && seat !== controller)
            .forEach(loser => out.push({ type: 'LOSE_GAME', loser, sourceName: sourceCard?.name }));
          break;
        }
        // Step 3D — "each opponent loses the game" is one LOSE_GAME per live opponent.
        const losers = e.who === 'opponent' ? seatsFor(e, e, 'damage') : [controller];
        if (!losers) break;
        losers.forEach(loser => out.push({ type: 'LOSE_GAME', loser, sourceName: sourceCard?.name }));
        break;
      }
      // 0.8.4 S18 — a player's protection from everything until their next
      // turn (The One Ring), with Teferi's Protection's life lock riding it.
      case 'playerProtection':
        out.push({
          // EDHREC cluster 65 — a life lock alone (Flare of Fortitude) grants no protection from everything.
          type: 'GRANT_PLAYER_PROTECTION', side: controller, everything: e.everything !== false,
          ...(e.lifeLock ? { lifeLock: true } : {}), ...(e.until ? { until: e.until } : {}), sourceName: sourceCard?.name
        });
        break;
      // 0.8.4 S18 — phasing. "All permanents you control" names the side;
      // a targeted form needs its target (an unaimed one emits nothing, the
      // ADD_COUNTER rule); "It phases out" is the sentence before it's target.
      case 'phaseOut':
        if (e.all) out.push({ type: 'PHASE_OUT', all: controller, sourceName: sourceCard?.name });
        else if (targetId) out.push({ type: 'PHASE_OUT', cardIds: targetIds.length > 0 ? targetIds : [targetId], sourceName: sourceCard?.name });
        break;
      case 'phaseOutIt':
        if (targetId) out.push({ type: 'PHASE_OUT', cardIds: [targetId], sourceName: sourceCard?.name });
        break;
      // 0.8.4 S18 — "Exile Teferi's Protection": the spell exiles itself as
      // it finishes resolving; the applier's disposal fallback reads it.
      case 'exileSelfSpell':
        out.push({ type: 'EXILE_RESOLVING_SPELL' });
        break;

      // 0.6.7 M3 — the amount comes from the turn tracker, not from the card.
      // No tracker in ctx means no number, so it emits NOTHING rather than
      // guessing zero: a silent 0 reads as executable, which is exactly what
      // 0.6.2 paid for learning.
      case 'drainEqualLifeLost': {
        // Step 3D — every live opponent, each by its OWN row of the tracker;
        // a seat that lost nothing is skipped, and nothing at all is emitted
        // when nobody did (the 0.6.7 M3 rule, per seat).
        const seats = seatsFor(e, { who: 'opponent', scope: e.scope || 'each' }, 'drain');
        if (!seats) break;
        seats.forEach(s => {
          const lost = state?.lifeLostThisTurn?.[s];
          if (!Number.isFinite(lost) || lost <= 0) return;
          out.push({ type: 'CHANGE_LIFE', target: s, amount: -lost });
        });
        break;
      }

      // A Class level is a designation, separate from counters and copying.
      case 'levelUp':
        out.push({ type: 'LEVEL_UP', cardId: sourceCard?.instanceId, to: e.to, sourceEnteredAt:sourceCard?.enteredAt??null });
        break;
      case 'scry':
      case 'surveil':
        out.push({
          type: 'LOOK_TOP', mode: e.kind, controller,
          amount: e.amount ?? 1, sourceName: sourceCard?.name
        });
        break;
      // EDHREC cluster 134 — a library dig, made concrete as it resolves: its
      // X, the event's "that many" and the source's chosen creature type are
      // numbers and names in the mutation, so a saved request and a replayed
      // finish read the same cards.
      case 'libraryDig': {
        const amount = e.until ? null : e.amount === 'thatMuch' ? eventAmount() : e.amount === 'X' ? resolveXAmount(e.xFrom, xctxFor(e)) : e.amount;
        if (!e.until && !(Number.isSafeInteger(amount) && amount >= 0)) break;
        if (!e.until && amount === 0) { logX0(); break; }
        if (e.slots.some(slot => slot.mvMax === 'X') && e.amount !== 'X') break;
        const live = state && sourceCard ? allOf(state, 'Battlefield').find(c => c.instanceId === sourceCard.instanceId) : null;
        const chosen = (live || sourceCard)?.chosenType;
        const slots = e.slots.map(({ chosenType, mvMax, ...slot }) => ({ ...slot,
          ...(chosenType ? { creatureTypes: chosen ? [chosen] : [] } : {}),
          ...(mvMax === undefined ? {} : { mvMax: mvMax === 'X' ? amount : mvMax }) }));
        out.push({ type: 'LIBRARY_DIG', controller, sourceName: sourceCard?.name,
          spec: { ...(e.until ? { until: true } : { amount }), reveal: e.reveal, slots, rest: e.rest } });
        break;
      }
      case 'grantSelfActivated':
        if(namesCard(e.target,sourceCard))out.push({type:'GRANT_PERMANENT_ABILITIES',cardId:sourceCard.instanceId,
          sourceEnteredAt:sourceCard.enteredAt??null,abilities:[e.ability]});
        break;

      default:
        break; // unparsed / mana / search — handled elsewhere
    }
  };

  // EDHREC cluster 137 — a count read as the effect applies (CR 608.2h).
  // An atom sized by a live count, printed after a sibling that changes what
  // is counted (Assemble the Legion's counter, then its Soldiers; The Battle
  // of Bywater's wipe, then its Foods; Fists of Flame's draw, then its pump),
  // is emitted once at a unit X and wrapped in COUNT_SIZED, whose applier
  // reads the count on the board as it stands and scales the X fields.
  // Atoms sharing one printed X (`sharedX`) ride one wrapper, so the count is
  // read once (Descent into Avernus's Treasures and damage).
  const lateCount = (e, idx, atoms) => idx > 0 && COUNT_SIZED_KINDS.has(e.kind) && e.xFrom &&
    LIVE_COUNT_KINDS.has(e.xFrom.kind) && (CASUALTY_X_KINDS.has(e.xFrom.kind) ||
      atoms.slice(0, idx).some(a => COUNT_CHANGER_KINDS.includes(a.kind)));
  // EDHREC cluster 139 — a casualty reader binds to the removal emitted just
  // before it: the writer is tagged with a key (unique in this batch) and the
  // reader counts only that key's records. No removal emitted (a declined
  // target, nothing to destroy) is nothing to count, so the reader emits
  // nothing either.
  // Each writer ATOM's own removals are tagged with a key unique to this
  // call (a module counter: two abilities or two triggers of one source
  // applied in one batch never share one), and a reader counts only the key
  // of the last writer atom before it — never an unrelated removal another
  // atom emitted. A writer that emitted nothing (a declined target) leaves no
  // key, and so its reader emits nothing.
  const hasCasualtyReader = (ability?.effects || []).some(e => CASUALTY_X_KINDS.has(e.xFrom?.kind) ||
    e.kind === 'returnCasualty' || e.kind === 'lifeTargetToughness');
  let lastWriterKey = null;
  const tagCasualtyWriter = (e, before) => {
    if (!hasCasualtyReader || !CASUALTY_WRITER_KINDS.includes(e.kind)) return;
    const mine = out.slice(before).filter(m => CASUALTY_WRITER_TYPES.includes(m.type) &&
      (m.type !== 'MOVE_CARD' || m.destroy || m.sacrifice || m.to === 'exile'));
    lastWriterKey = mine.length ? `${sourceCard?.instanceId || 'effect'}#${++casualtyKeySeq}` : null;
    mine.forEach(m => { m.casualtyKey = lastWriterKey; });
  };
  const casualtyKeyFor = () => lastWriterKey;
  const emitLate = (atoms, idx) => {
    let first = atoms[idx];
    if (CASUALTY_X_KINDS.has(first.xFrom?.kind)) {
      const key = casualtyKeyFor(idx);
      if (!key) return idx;
      first = { ...first, xFrom: { ...first.xFrom, key } };
    }
    let end = idx + 1;
    if (first.sharedX) while (end < atoms.length && atoms[end].sharedX === first.sharedX) end += 1;
    const parts = [];
    for (let k = idx; k < end; k += 1) {
      const before = out.length;
      emitOne({ ...atoms[k], xUnit: true }, k, atoms);
      parts.push(...out.splice(before).map(mutation => ({ mutation, scale: countScaleOf(atoms[k], mutation) })));
    }
    if (parts.length) out.push({ type: 'COUNT_SIZED', xFrom: first.xFrom, controller,
      sourceCard: sourceCard ? { instanceId: sourceCard.instanceId, name: sourceCard.name, power: sourceCard.power,
        counters: sourceCard.counters, typeLine: sourceCard.typeLine, enteredAt: sourceCard.enteredAt ?? null } : null,
      ...(targetId ? { targetId } : {}), ...(xctxFor(first).subjectSide ? { subjectSide: xctxFor(first).subjectSide } : {}), parts });
    return end - 1;
  };

  // Step 3D — a list stops at the atom that PARKED a player choice: every
  // atom after it, in this list and (as the calls unwind) in each enclosing
  // list, rides the carrier and is re-run once the seat is chosen.
  const emit = (atoms) => {
    for (let idx = 0; idx < atoms.length; idx += 1) {
      if (parked) break;
      if (lateCount(atoms[idx], idx, atoms)) { idx = emitLate(atoms, idx); continue; }
      const before = out.length;
      emitOne(atoms[idx], idx, atoms);
      tagCasualtyWriter(atoms[idx], before);
      if (parked && !parked.claimed.has(atoms)) {
        parked.mutation.payload.atoms.push(...atoms.slice(idx + 1));
        parked.claimed.add(atoms);
        break;
      }
    }
  };

  emit(ability?.effects || []);
  // EDHREC cluster 146 — everything after a rummage's discard waits for a
  // discard the player is still choosing (mutations.js parks `afterDiscardOf`).
  if (rummageMark) for (let i = rummageMark.from; i < out.length; i++) out[i] = { ...out[i], afterDiscardOf: rummageMark.side };
  return out;
};
