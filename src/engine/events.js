import { stampDiscarded } from './mayhem';
import { isPhyrexianSpell } from './castLimitShape';
import {counterStorageShape} from './counterStorageShape';
import {departureReturnShape,HOST_DEPARTURE_RETURN,observesDeathReturn} from './departureReturnShape';
import {splitSecondSpell} from './splitSecond';
import {restoreModalZoneFaces} from './modalFaces';
import {entryAttachmentShape} from './entryAttachmentShape';
import {deliveredElsewhere} from './ownTriggers';
import { rippleTriggersFor } from './ripple';
import { notePermanentToGraveyard, gravestormTriggersFor } from './gravestorm';
import {chapterReached} from './sagaShape';
import {stackGraveyardPile} from './graveyardPile';
import {activeAttackGrants, attackGrantAbility, activeDeathReturnGrants, deathReturnGrantAbility} from './grantedTriggers';
import {consumeSharedExilePlay,stackSharedExilePlay} from './sharedExile';
import {rememberGraveyardTarget,announceZoneTargets,announcedItemSpec} from './zoneTargets';
import {replicateTapCost,replicateManaCost} from './replicate';
import { payManaPool } from './manaPool';
import {damageGrantAbility} from './grantedTriggers';
import {unprepareOnCast} from './prepare';
import {orderLifeLossTriggers,orderCopyEntryTriggers,orderNewControllerTriggers} from './triggerOrder';
import {opposingEntryCopyListeners,opposingEntryCopyTriggers} from './opposingEntryCopies';
import {undyingTriggersFor} from './undying';
import {rememberTappedSource} from './tappedTriggers';
import {observeSacrificeReturns} from './sacrificeReturns';
// Unified trigger event bus (0.2.1 P1). Every game event runs the same
// three-tier ladder that the five original bespoke pipelines converged on:
//
//   1. Registry-known card  → scripted mutations (services/triggers.js),
//                             applied through the one mutation applier.
//                             Names returned in `fired` (callers toast them).
//   2. Oracle-pattern match → generic trigger stack item for the LLM enactor.
//                             Names returned in `stacked`.
//   3. Neither              → nothing happens.
//
// Adding a future event kind = one EVENT_CATALOG row + one emission point at
// an engine choke point. No new pipelines.
//
// Listener modes:
//   'subject'  — only the event's subject card listens (etb, combat damage).
//   'scan'     — the event controller's battlefield listens (landfall, upkeep,
//                end step).
//   'observed' — the subject AND observers on EVERY live seat's battlefield
//                listen (dies, cast, attack). Stack triggers push in APNAP
//                order (CR 101.4, 603.3b): the active seat's first, then each
//                other live seat in turn order — so the active seat's resolve
//                LAST, per real trigger stacking. `apnapOrder` (seats.js) is
//                the one definition of that walk; a seat that has left the
//                game is never visited (the four-seat series, step 2B).

import { generateInstanceId } from '../services/gameEngine';
import { monarchTriggerFor, insertMonarchTrigger, combatMonarchTriggerFor } from './monarch';
import { initiativeTriggerFor } from './initiative';
import { reboundTriggersFor } from './rebound';
import { paradigmTriggersFor } from './paradigm';
import { hauntCreatureDeathTriggers, hauntLinkedTriggersForDeparture, hasHaunt, isHauntDiesTriggerCondition } from './haunt';
import { recoverTriggersForDeath } from './recover';
import { epicTriggersFor } from './epic';
import {suspendTriggersFor} from './suspend';
import {madnessTriggersFor} from './madness';
import {earthbendTriggersFor} from './earthbendReturn';
import {cipherTriggersFor} from './cipher';
import {blitzDeathTriggersFor} from './blitz';
import {findPermanent} from './seats';
import { isBattle } from './battles';
import {deathDestination,deathExileCard} from './deathDestination';
import {observeGraveyardArrivals} from './graveyardArrivals';
import { setGraveyardCardAnnouncer } from './graveyardCardTriggers';
import {grantedDamageTokenAbility, damageTokenGrant} from './damageTokenShape';
import {observeSacrifice} from './sacrificeArchive';
import {orderSimultaneousTriggers} from './simultaneousTriggers';
export {orderSimultaneousTriggers} from './simultaneousTriggers';
import { upkeepDrawTriggersFor } from './delayedDraw';
import {upkeepPaymentTriggersFor} from './upkeepPayments';
import { departureTriggersFor, upkeepDepartureTriggersFor, endCombatDepartureTriggersFor, deathLossTriggersFor, combatHitPrepareTriggersFor, deathReturnTransformedTriggersFor } from './delayedDepartures';
import { extraTurnLossTriggersFor } from './extraTurns';
import {artifactEmblemTriggersFor} from './artifactEmblem';
import {ringTriggersFor} from './theRing';
import { quotedEmblemTriggersFor, emblemStormCount, withoutEmblemQuotes } from './quotedEmblem';
import { infinityGatedText } from './harness';
import { consumeNextCast } from './nextCast';
import { applyCastRiders } from './castRiders';
import { recordTopCast } from './libraryCasting';
import { restoreGainedText } from './gainedText';
import {equippedAbilityCopyOf,activationCopyOf,hasDemonstrate,triggerStage,stormInstances,isMagecraftTrigger,hasSpellTriggerDoubler,isInstantSorcerySpell} from './stackCopies';
import { turnOrdinal } from './phases';
import { rememberAttachmentDeparture } from './attachmentMemory';
import { endBestow } from './bestow';
import { settleMergedPiles, mergedCardIds } from './mutate';
import { isSaga } from './sagas';
import { fireTriggers, hasRegisteredTrigger, registeredEvents, hasRegisteredObserverTrigger, getInterventionEntry, compileIntervention } from '../services/triggers';
import { compiledTriggerMutations, onlyFromGraveyard, heardByReader, inlineRefused, subjectTypeOf, triggerEventsOf, triggerScopeOf, triggerMatches, leadingIfHolds, triggerPhraseRefuses, matchTriggeredAbilities as matchAbilities, tokenSilencesTriggers, stampOncePerTurn, attackingSubtypeOf, oncePerTurnSpent, castStatQualifierOf, discardQualifierOk, interveningConditionHolds , combatBatchQualifierHolds, LEGENDARY_CAST_RE, diedOfExcludedType } from './abilityTriggers';
import { isQuietTrigger } from './quietTriggers';
import { namesItself } from './triggerReading';
import { CREATURE_TYPES } from './creatureTypeEffects';
import { cardColors } from './colors';
import { extortTriggersFor } from './extort';
import { myriadTriggersFor } from './myriad';
import { COMMAND_ZONE_CONDITIONS } from './boardTriggerConditions';
import { commandersInZone } from './commandZone';
import { hasMaxSpeed } from './speed';
import { stripReminder, compileAbilities, compiledSpellTargetSpec, modalTargetSpecs, isGraveyardReturnAbility, stackedEffectRequired, abilityIsLive, impendingOf, soleSacrificeAttachedCreature, drawThenPutOneShape, QUOTE_AFTER_KEYWORDS, hostQuoteDeliverable, solePayGateShape } from './abilities';
import { extraTriggerTimes, effectiveTypeLine,hasTypeTriggerDoubler,triggerIsSuppressed } from './replacements';
import {hasScopedTriggerDoubler} from './triggerDoublerShape';
import {spendOnceFreeCast} from './onceFreeCast';
import {selfNamesOf} from './cardNames';
import {grantedAnnihilatorTriggersFor} from './annihilatorGrants';
import {grantedProwessTriggersFor, grantedExaltedTriggersFor,grantedMobilizeTriggersFor,grantedAfflictTriggersFor,grantedRenownTriggersFor} from './grantedKeywordTriggers';
import {grantedProvokeTriggersFor} from './provoke';
import {grantedRampageTriggersFor} from './rampage';
import {grantedPoisonousTriggersFor} from './poisonous';
import {powerTriggerDoublerOf} from './powerStaticShape';
import { computeStatics, hasLostAllAbilities, grantsArtifactTypeWithCounters,effectiveStats,staticsFor } from './statics';
import { normalizeCounters, getStats, hasKeyword, hasKeywordWithStatics, solveManaPayment, parseManaCost } from '../services/rules';
// 0.6.6 L1 — from the LEAF, not from priority.js: priority.js now imports
// sba.js, and sba.js imports this file. See priorityCore.js's header.
import { afterStackPush } from './priorityCore';
import { applyMutations, sweepAtNextEndStep } from './mutations';
// 0.8.4 S16 fix — the leaf that owns until-end-of-turn residue; imports nothing.
import { restoreDepartedCopy, stripUntilEndOfTurn } from './temporary';
// 0.8.5 S19 — the vanilla-creature stamp (Oko's +1) ends the same way.
import { restoreDepartedVanilla } from './vanilla';
import { zoneKey, asSeat, seatsOf, labelFor, apnapOrder, isEliminated, seatIsHuman, allOf } from './seats';
import { departureItem, entryBatchShapeOf, leaveBatchShapeOf, leaveBatchListened } from './battlefieldBatch';
import { cascadeTriggersFor, finishResolutionCast, cascadeGrantsFor, stormGrantsFor } from './resolutionCast';
// Step 2B — whose objects leave when a seat leaves the game (CR 800.4a).
import { ownerOf } from './ownership';
import { ownCommanderCreatures } from './commanderGrants';
import { spellManaValue } from './delayedMana';
import { UNATTACH_TRIGGER, unattachRecord } from './equipment';
import { rememberReads, rememberRules, rememberText } from './rememberedReads';
import { saying } from './fieldTexts';

// The four-seat series, step 2B — every walk over "the other side" in this
// file is a walk over `apnapOrder(state)`: the LIVE seats from the active seat
// (or from the next live seat when the active seat has left — CR 800.4). At
// two seats that is `[active, other]`, exactly the pair the bus walked before;
// a third seat joins the walk in turn order; a seat that has left the game is
// skipped by construction, so no trigger it would control goes on the stack
// (the CR 800.4 sub-rule on triggers).

const escapeRe = (s) => (s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Step 2B — the two stamps a payload may carry (§0.4 R5, R10). `leftGame` marks
// the departure of a seat's objects when that SEAT leaves the game; `defender`
// is the seat an attack or combat damage was aimed at (written by step 2C).
const leftGameEvent = (event) => !!(event?.leftGame || event?.payload?.leftGame);
const attackDefenderOf = (event) => event?.defender ?? event?.payload?.defender ?? null;
// EDHREC cluster 549 — the attack is on a battle (the declaration's walker
// stamp names the battle attacked, CR 506.4d).
const attacksBattle = (event, state) => {
  const walkerId = event?.walkerId ?? event?.subject?.attackingWalkerId ?? null;
  return !!walkerId && !!state && isBattle(findPermanent(state, walkerId)?.card);
};

// A genuine self-trigger reads "When[ever] <this card's name | this creature>
// <verb>". Statics ("enters the battlefield tapped", "enters with three
// counters") and observer triggers ("Whenever a land enters…", "Whenever
// another creature dies…") must NOT match. Handles both oracle phrasings
// (with/without "the battlefield") since `verb` only anchors the verb word.
const hasSelfTrigger = (card, verb) => {
  // 0.7.6 V4 — a keyword's REMINDER text is not a printed trigger when the
  // keyword already has a server elsewhere. Squad's reminder says "When this
  // creature enters, create that many tokens that are copies of it" and the
  // mint is done by enterBattlefield's squad branch — so reading it here gave
  // Arco-Flagellant a phantom ETB even before this release, and with V4's
  // per-token emission it would have become 1+N phantoms per cast, each
  // handed to the enactor with "create that many copies" in view. Narrow by
  // design: Fabricate, Hideaway and Exploit reminders stay readable, because
  // for those cards the reminder is the ONLY printed home of the ETB.
  const text = String(card.rulesText || '').replace(/\(as an additional cost to cast this spell[^)]*\)/gi, '')
    // Offspring's "(You may pay an additional {2} as you cast this spell. If you
    // do, when this creature enters, …)" is minted by the same branch.
    .replace(/\boffspring\s+((?:\{[^}]+\})+)\s*\([^)]*\)/gi,'Offspring $1')
    .replace(/\b(undying|persist)\s*\([^)]*\)/gi,'$1')
    .replace(/\bannihilator\s+(\d+)\s*\([^)]*\)/gi,'Annihilator $1')
    // EDHREC cluster 471 — myriad's "(Whenever this creature attacks, …)" is myriadTriggersFor's.
    .replace(/\bmyriad\s*\([^)]*\)/gi,'Myriad')
    // EDHREC cluster 561 — haunt's "(When this creature dies, …)" is hauntCreatureDeathTriggers's.
    .replace(/\bhaunt\s*\([^)]*\)/gi,'Haunt')
    .replace(/"[^"]*"|“[^”]*”/g,'');
  const fullName = escapeRe(String(card.name||'').split(' // ')[0]);
  const shortName = escapeRe((card.name || '').split(' // ')[0].split(',')[0]); // "Aesi, Tyrant…" self-refs as "Aesi"
  // EDHREC cluster 286 — and a legendary's first name ("Smaug" of "Smaug the
  // Magnificent", "Kaalia" of "Kaalia of the Vast"): cardNames.js's rule.
  const names = [...new Set([fullName, shortName, ...selfNamesOf(card).map(escapeRe)])].filter(Boolean).join('|');
  const self = new RegExp(
    // EDHREC cluster 240 — and "this Equipment" (Starforged Sword).
    // EDHREC cluster 278 — and "this Class" (Fighter Class, Bandit's Talent),
    // "this Siege" (Invasion of Ikoria) and "this Spacecraft": their entry
    // triggers never fired.
    // EDHREC cluster 547 — "When this creature dies THIS TURN, …" (Golden
    // Guardian) is the delayed trigger its own ability creates, not a printed one.
    `\\bwhen(?:ever)?\\s+(?:${names}|this\\s+(?:creature|card|artifact|enchantment|aura|equipment|permanent|land|spell|vehicle|token|class|siege|spacecraft))\\s+${verb}\\b(?!\\s+this\\s+turn\\b)`, 'i');
  return self.test(text);
};
const hasSelfEtbTrigger = (card) => hasSelfTrigger(card, 'enters');
const hearsOf = (a, eventType) => triggerEventsOf(a.trigger).includes(eventType);
// An unread phrase may not even say which event it waits for ("Whenever another
// Frog, Rabbit, Raccoon, or Squirrel you control enters" ends at its first comma).
const mayHear = (a, eventType) => hearsOf(a, eventType) || !!a.unreadTrigger && !triggerEventsOf(a.trigger).length;
// An ability the permanent does not have now: "Max speed —" below speed 4,
// or one an Equipment or Aura gives while it is attached to nothing.
const notHeld = (a, card, ctx) => !!a.maxSpeed && !(ctx.state && hasMaxSpeed(ctx.state, ctx.controller)) ||
  a.scope === 'host' && !card.attachedTo && /\b(?:Equipment|Aura)\b/.test(card.typeLine || '');
// Is every compiled trigger of this card for the event a definite no? Nothing
// triggers then, and the loose text patterns below are not asked.
const saysNo = (card, eventType, ctx, hears = hearsOf) => {
  const relevant = compileAbilities(card).filter(a => a.kind === 'triggered' && hears(a, eventType));
  return relevant.length > 0 && relevant.every(a => a.stage != null || !!a.keyword || notHeld(a, card, ctx) || a.interveningIf || !leadingIfHolds(a, card, ctx.state, ctx.controller) || isQuietTrigger(ctx.state, ctx.controller, card, a) || oncePerTurnSpent(card, a, ctx.state) || triggerPhraseRefuses(a, card, eventType, { ...ctx, happening: true, before: lookedBack }));
};
const selfConditionsAllow = (state,card,event) => {
  const ctx={state,controller:event.controller,subjectController:event.controller,subject:event.subject,...event.payload};
  return !saysNo(card,event.type,ctx)||matchTriggeredAbilities(card,event.type,ctx).length>0||
    // A class grant ("Knights you control have …") that includes its own source:
    // the quoted words are asked of this object itself.
    !card.attachedTo&&compileAbilities(card).some(a=>a.scope==='host'&&triggerMatches({...a,scope:undefined},card,event.type,{...ctx,happening:true,before:lookedBack}));
};

// Every question this bus asks is asked AS THE EVENT HAPPENS, so a trigger's
// whole condition is checked here (abilityTriggers.js `happening`), against the
// table as it was for a departure (CR 603.10a). A resolution matching its item
// again asks the plain function instead: a trigger condition is not re-asked.
let lookedBack = null;
const matchTriggeredAbilities = (card, eventType, ctx = {}) => matchAbilities(card, eventType, { ...ctx, happening: true, before: lookedBack })
  .filter(a => !isQuietTrigger(ctx.state, ctx.controller, card, a) && (!heardByReader(a.trigger) || !deliveredElsewhere(card, a)))
  // An event the read half of an "X or Y" trigger answers is not the other half's.
  .filter((a, _, all) => !a.otherHalfOf || !all.some(b => b.id === a.otherHalfOf));

// A trigger whose wording only the reader knows (abilityTriggers.js) answers for
// itself: no text pattern of the catalog below would find it. So does every
// printed trigger on a coming or going that is read in full: the matcher has
// asked each word of it, and a pattern that misses it knows less.
const ASKED_IN_FULL = ['etb', 'dies', 'cast', 'attack', 'combatDamageToPlayer', 'sacrificed', 'discard', 'attackUnblocked', 'exploited', 'landfall', 'lookedTop', 'proliferated'];
const heardBy = (card, side, event, state) => matchTriggeredAbilities(card, event.type, {
  ...event.payload, ...(event.defender ? { defender: event.defender } : {}), state, controller: side, subjectController: event.controller, subject: event.subject
}).some(a => !a.unreadTrigger && (heardByReader(a.trigger) || ASKED_IN_FULL.includes(event.type) && !a.keyword && !a.scope && a.stage == null && !deliveredElsewhere(card, a)));

// The card's own event, in a phrase whose subject is the card: alone under a
// name the text patterns miss ("When Aang and Katara enter"), or beside others
// ("Whenever Spot or another nontoken legendary permanent you control enters").
// What it does with the cards it exiled as it leaves is only asked when that is
// read: the modules of linked exile settle the rest.
const speaksOfItself = (card, side, event, state) => !(event.type === 'attack' && gatedAttackTriggerOff(card, event, state)) &&
  matchTriggeredAbilities(card, event.type, { ...event.payload, ...(event.defender ? { defender: event.defender } : {}), state, controller: side, subjectController: event.controller, subject: card })
    .some(a => !a.unreadTrigger && !a.keyword && !a.scope && namesItself(a.trigger, card, event.type) && !deliveredElsewhere(card, a) &&
      (event.type !== 'leavesBattlefield' || !/\bexiled\b/i.test(a.raw || '') || (a.effects || []).every(e => e.kind !== 'unparsed')));

// ---- Observer detection for 'observed' events (dies / cast / attack) ----
// Loose by design: tier 2 hands the oracle text to the LLM enactor, which
// sanity-checks the details. The filters here only enforce the side words
// ("you control" / "an opponent controls" / "you" / "an opponent") so we
// don't spam triggers that plainly can't apply.

// 0.6.0 E7b — "Whenever another creature (you control) enters" observers
// (Terror of the Peaks). Excluded on purpose: the listener's own entry
// (self-etb is the subject half), LAND-entry clauses (the landfall event
// owns those — matching them here would double-fire Tireless Provisioner),
// and side-mismatched "you control" clauses.
const observesEtb = (listener, listenerController, event, state) => {
  if (!event.subject || listener.instanceId === event.subject.instanceId) return false;
  if(compileAbilities(listener).some(entryAttachmentShape))return matchTriggeredAbilities(listener,'etb',{
    controller:listenerController,subjectController:event.controller,subject:event.subject,state,...event.payload
  }).some(entryAttachmentShape);
  if (compileAbilities(listener).some(a => a.entrySelfOrType || a.entrySelfOrTypeAny || a.entrySelfOrCardType || a.artifactCreatureEntry || a.opponentOwnedEntry || a.entersFromGraveyard)) return matchTriggeredAbilities(listener, 'etb', {
    controller: listenerController, subjectController: event.controller, subject: event.subject, state, ...event.payload
  }).some(a => a.entrySelfOrType || a.entrySelfOrTypeAny || a.entrySelfOrCardType || a.artifactCreatureEntry || a.opponentOwnedEntry || a.entersFromGraveyard);
  // EDHREC cluster 547 — Grist, Voracious Larva's "if it entered from your
  // graveyard or you cast it from your graveyard" reads the entry's `from`.
  if (compileAbilities(listener).some(a => a.interveningIf?.kind === 'subjectFromYourGraveyard')) return matchTriggeredAbilities(listener, 'etb', {
    controller: listenerController, subjectController: event.controller, subject: event.subject, state, ...event.payload
  }).length > 0;
  if (compileAbilities(listener).some(a => a.interveningIf)) return matchTriggeredAbilities(listener, 'etb', {
    controller: listenerController, subjectController: event.controller, subject: event.subject, state
  }).length > 0;
  // EDHREC cluster 141 (review) — a listener whose every entry trigger fires
  // once a turn and has fired: nothing to deliver (the text path would stack
  // an unstamped wrapper for the enactor, a phantom second draw).
  {
    const once = compileAbilities(listener).filter(a => a.kind === 'triggered' && triggerEventsOf(a.trigger).includes('etb'));
    if (state && once.length && once.every(a => a.oncePerTurn && oncePerTurnSpent(listener, a, state))) return false;
  }
  // EDHREC cluster 141 (review) — and the plural batch wording, "whenever one
  // or more … enter", only where "This ability triggers only once each turn"
  // makes a per-permanent delivery exact (triggerReachable says the same).
  const clauses = withoutEmblemQuotes(listener.rulesText).split('\n').flatMap(line =>
    (line.match(/whenever [^.\n]*?\benters?\b[^.\n]*/gi) || []).filter(clause =>
      /\benters\b/i.test(clause) || (/\bone or more\b/i.test(clause) && /\btriggers only once each turn\b/i.test(line))))
    // EDHREC cluster 318 — a token batch is tokenEnters' (Kambal), never an entry of each.
    .filter(clause => !/\bone or more tokens\b/i.test(clause));
  return clauses.some(clause => {
    const c = clause.toLowerCase();
    // EDHREC cluster 210 — the land word is read in the trigger's head, not in
    // its effect ("…, search your library for a basic land card", Threats
    // Around Every Corner).
    if (/\bland\b|landfall/.test(c.split(',')[0])) {
      // Own-land triggers are emitted through landfall. Opponent-land
      // triggers use this ETB event and still obey its type/side checks.
      // EDHREC cluster 322 — "Whenever a land enters" is every player's land
      // (Zo-Zu the Punisher, Ankh of Mishra), its controller's own included.
      if (/^whenever a land enters,/.test(c)) return /\bland\b/i.test(event.subject.typeLine || '');
      if (!/^whenever a land an opponent controls enters\b/.test(c)) return false;
      return event.controller !== listenerController && /\bland\b/i.test(event.subject.typeLine || '');
    }
    if (/^whenever this /.test(c)) return false;
    // 0.7.6 V4 — "another NONTOKEN artifact" (Mirrorworks) means what it
    // says. Latent until this release, because no token ever emitted an etb;
    // the moment one does, a Mirrorworks copy re-triggers Mirrorworks and
    // mints another, synchronously, forever. This word is the whole guard.
    if (/\bnontoken\b/.test(c) && event.subject?.isToken) return false;
    // EDHREC cluster 167 — "enters tapped" (Amulet of Vigor) is a fact of the entry.
    if (/\benters tapped\b/.test(c) && !event.subject?.tapped) return false;
    const sameSide = event.controller === listenerController;
    if ((c.includes('you control') || c.includes('under your control')) && !sameSide) return false;
    if (c.includes('an opponent controls') && sameSide) return false;
    // 0.7.6 review — the SUBJECT-TYPE gate every other observer already has.
    // observesEtb was alone without one: harmless while only real permanents
    // emitted etb, wrong the moment tokens did (V4). Measured, a Treasure
    // token entering put +1/+1 counters on Marwyn, the Nurturer ("whenever
    // another ELF you control enters") and a gold counter on Dragon's Hoard,
    // deterministically. subjectTypeOf alone is not enough here because it
    // knows card TYPES and half these clauses name a creature SUBTYPE, so
    // the noun phrase itself is matched against the type line — the same
    // word-wise check combatDamageWatches already uses for "a Horror you
    // control".
    const wantType = subjectTypeOf(c.split(',')[0]);
    const subjectTypes = effectiveTypeLine(event.subject,state&&computeStatics(state)).toLowerCase();
    // EDHREC cluster 462 — "a creature or enchantment you control enters" (Rite of Harmony): either type.
    const eitherTypes = c.split(',')[0].match(/\b(creature|artifact|enchantment|land|planeswalker) or (creature|artifact|enchantment|land|planeswalker) you control enters\b/);
    if (eitherTypes ? !eitherTypes.slice(1).some(type => subjectTypes.includes(type)) : (wantType && !subjectTypes.includes(wantType))) return false;
    // `an?\b` — without the boundary, "an artifact" matched only the "a" and
    // the captured noun became "n artifact", whose word-check ("n") no type
    // line passes. Golbez, Crystal Collector never surveiled off an entering
    // artifact because of that one character (reported live).
    // 0.7.23 ZP — the QUALIFIER after the noun. "Whenever a creature you
    // control with power 3 or greater enters" (Elemental Bond) has a
    // 43-character noun phrase; the capture below was capped at 28, so the
    // phrase never matched, `noun` was empty, the type gate was skipped and the
    // listener fired for EVERY entering permanent — reported live as a draw per
    // Squirrel token. The qualifier is read first, from the whole clause, with
    // a closed vocabulary: power/toughness/mana-value comparisons and a keyword.
    // Anything else after "with" is a qualifier nobody can check, and a
    // qualifier that cannot be checked must refuse (the 0.5.0 rule).
    const withM = c.match(ENTRY_QUALIFIER);
    if (withM) {
      const q = withM[1].trim();
      const subject = event.subject;
      const stats = state?effectiveStats(state,subject):getStats(subject);
      const cmp = q.match(/^(power|toughness|mana value)\s+(\d+)\s+or\s+(greater|less)$/i);
      if (cmp) {
        const have = cmp[1].toLowerCase() === 'power' ? stats.power
          : cmp[1].toLowerCase() === 'toughness' ? stats.toughness
            : (subject?.cmc ?? subject?.manaValue ?? 0);
        const n = parseInt(cmp[2], 10);
        if (!(cmp[3].toLowerCase() === 'greater' ? have >= n : have <= n)) return false;
      } else if (/^[a-z]+$/i.test(q)) {
        if (!hasKeyword(subject, q.toLowerCase())) return false;
      } else {
        return false;
      }
    }
    // EDHREC cluster 462 — the two types were read above; no noun is left to check.
    if (eitherTypes) return true;
    // "you control" sits on either side of the qualifier ("a creature you
    // control with power 3 or greater", "a creature with flying you control").
    const nounM = c.match(/^whenever\s+(?:another\s+)?(?:an?\b|one or more)?\s*([\w' -]{0,28}?)\s*(?:you control\s+)?(?:with\s+[^,]+?\s+)?(?:you control\s+)?enters?\b/i);
    const noun = (nounM?.[1] || '').trim();
    // The plural's irregular nouns ("one or more other Elves") read singular.
    const singular = w => ({ elves: 'elf', dwarves: 'dwarf', wolves: 'wolf', werewolves: 'werewolf', thieves: 'thief' })[w.toLowerCase()] || w.replace(/s$/, '');
    // EDHREC cluster 210 — "a face-down creature (permanent) you control" (Kadena).
    if (/\bface-down\b/i.test(noun) && !(event.subject?.faceDown && event.subject?.faceDownFront)) return false;
    if (noun && !/^(?:(?:other )?creature|permanent|card|token|nontoken|other)s?$/i.test(noun)) {
      const words = noun.split(/\s+/).filter(w => !/^(?:another|other|nontoken|token|face-down|permanents?)$/i.test(w));
      if (words.length > 0 && !words.every(w =>
        new RegExp(`\\b${singular(w)}s?\\b`, 'i').test(subjectTypes))) return false;
    }
    return true;
  });
};

/**
 * 0.6.6 L2 — "Whenever a creature you control LEAVES THE BATTLEFIELD".
 *
 * Deliberately narrower than `observesDies` it sits beside: leaving is a
 * superset of dying, so a listener that names a TYPE and a SIDE must have both
 * checked or it wakes for permanents it does not watch. Outpost Siege's Dragons
 * chapter is the only card in the corpus with this wording, and it names both.
 */
/**
 * 0.6.6 L2 — THE one place a permanent's departure is announced.
 *
 * Every permanent that leaves the battlefield leaves for one of two kinds of
 * reason, and both listeners have to hear about it: `dies` (only when it went to
 * a graveyard, CR 700.4 — Blood Artist must not see an exile) and
 * `leavesBattlefield` (always).
 *
 * This exists because the alternative was measured and rejected. `dies` alone is
 * emitted from SIX places — MOVE_CARD, DESTROY_ALL, the casualty applier, the
 * SBA sweep, combat, and the vanishing counter — and a departure event needs all
 * of them PLUS the exits that are not deaths. Adding a second emission beside
 * each of the six is six chances to miss one, and a trigger that fires in some
 * of those places and not others is the under-fire shape 0.4.4 warns hardest
 * about: invisible, and indistinguishable from the card not working.
 *
 * One funnel, one invariant: if a permanent left, both questions were asked.
 *
 * The four-seat series, step 2B (§0.4 R5) — `ctx.leftGame` is the departure
 * of a seat's objects when that SEAT leaves the game (CR 800.4a;
 * elimination.js, step 2D, is the caller). Leaving the game is not dying —
 * CR 700.4: "dies" means put into a graveyard from the battlefield — so no
 * `dies` event is emitted at all (no Blood Artist, no Zulaport), and the
 * `leavesBattlefield` event carries `leftGame: true`, on the event and in its
 * payload, so an observer that cares can tell. `emitEvent` and `observesDies`
 * both refuse a `dies` flagged that way, so a caller that emits one by hand
 * cannot make a departed seat's cardboard die.
 *
 * WHICH seat left is read off the object: `leftGame: true` names the card's
 * OWNER (CR 800.4a — the objects that leave with a player are the ones that
 * player owns; a creature it owned but another seat controlled leaves too, and
 * that other seat's "whenever a creature you control leaves" observers hear
 * it); `leftGame: '<seatId>'` names the seat explicitly. Either way the bus
 * treats that seat as DEPARTED for this event — its own leaves-the-battlefield
 * triggers and every observer still standing on its field are skipped —
 * whether or not `seats[seat].eliminated` has been written yet, so 2D may
 * emit these events at any point of the CR 800.4a sequence. The seat rides
 * the transient event as `departed`; the stored payload stays `{ leftGame:
 * true }` — nothing seat-valued is added to state (no mirror registration).
 */
export const emitPermanentLeft = (state, card, controller, ctx = {}, { toGraveyard = true, sacrificed = false, destination = toGraveyard ? 'graveyard' : 'exile' } = {}) => {
  const previous = ctx?.beforeBattlefieldState;
  if (previous) {
    const map = computeStatics(previous);
    card = { ...card, lastKnownTypeLine: effectiveTypeLine(card, map),
      lastKnownPower: getStats(card, staticsFor(map, card)).power,
      lastKnownToughness: getStats(card, staticsFor(map, card)).toughness,
      lastKnownDamageKeywords: {lifelink:hasKeywordWithStatics(card,'lifelink',map),deathtouch:hasKeywordWithStatics(card,'deathtouch',map),
        infect:hasKeywordWithStatics(card,'infect',map),wither:hasKeywordWithStatics(card,'wither',map)},
      lastKnownChangeling: hasKeywordWithStatics(card, 'changeling', map) };
  }
  // EDHREC cluster 551 — a merged permanent is its cards in the zone it went
  // to, each on its own, before anything below reads the card it began as
  // (CR 725.3, engine/mutate.js) — whichever path filed it.
  if (card?.mergedCards) state = settleMergedPiles(state, card.instanceId);
  // EDHREC cluster 450 — revolt (Fatal Push): a permanent left the
  // battlefield under this seat's control this turn.
  if (controller && !state.permanentLeftThisTurn?.[controller])
    state = { ...state, permanentLeftThisTurn: { ...(state.permanentLeftThisTurn || {}), [controller]: true } };
  state = rememberTappedSource(rememberAttachmentDeparture(state, card, controller),card);
  // EDHREC cluster 529 — and The Deck of Many Things' watch on the creature it put there.
  if(card.permanentActivatedAbilities?.length||card.tempActivatedAbilities?.length||card.tempTriggeredAbilities?.length||card.damageGrantedAbilities||card.chosenPlayer||card.chosenCardName||card.tempKeywordGrants?.length||card.diesOwnerLoses||card.diesReturnsTransformed){
    state={...state};
    for(const side of seatsOf(state))for(const zone of ['Hand','Graveyard','Exile','Library','CommandZone']){
      const key=zoneKey(side,zone);
      const cleanCard=c=>{
        if(c.instanceId!==card.instanceId)return c;
        const clean={...c};delete clean.tempTriggeredAbilities;delete clean.tempActivatedAbilities;delete clean.permanentActivatedAbilities;delete clean.damageGrantedAbilities;delete clean.chosenPlayer;delete clean.chosenCardName;delete clean.tempKeywordGrants;delete clean.diesOwnerLoses;delete clean.diesReturnsTransformed;return clean;
      };
      if(Array.isArray(state[key]))state[key]=state[key].map(cleanCard);
      else if(state[key]?.instanceId===card.instanceId)state[key]=cleanCard(state[key]);
    }
  }
  if (card.bestowed) {
    state = { ...state };
    for (const side of seatsOf(state)) for (const zone of ['Hand', 'Graveyard', 'Exile', 'Library']) {
      const key = zoneKey(side, zone);
      if (state[key]?.some(c => c.instanceId === card.instanceId)) state[key] = state[key].map(c => c.instanceId === card.instanceId ? endBestow(c) : c);
    }
  }
  const { leftGame = false, ...eventCtx } = ctx || {};
  const departedSeat = !leftGame ? null
    : (asSeat(leftGame, null) || ownerOf(card, asSeat(controller, 'ai')));
  // 0.8.4 S16 fix — an until-end-of-turn copy (Cursed Mirror) is the printed
  // card again in the zone it just landed in (CR 400.7; temporary.js
  // restoreDepartedCopy has the reasoning). Here because this IS the one
  // departure funnel, the six sites that place a card and call it included;
  // the events below still name the copy that left (CR 603.10a).
  const departed = restoreDepartedCopy(state, card);
  let updated = departed.restored
    ? { ...departed.state, logHistory: [...(departed.state.logHistory || []),
      `[Copy] "${card.name}" leaves the battlefield and is "${departed.restored.name}" again.`] }
    : state;
  // 0.8.5 S19 — an Elk (Oko's +1) is its printed card again in the zone it
  // landed in, for the same CR 400.7 reason: a dead Elk in the graveyard is
  // not a "creature card" for a reanimation spell to find.
  const unstamped = restoreDepartedVanilla(updated, card);
  if (unstamped.restored) {
    updated = { ...unstamped.state, logHistory: [...(unstamped.state.logHistory || []),
      `[Vanilla] "${card.name}" leaves the battlefield and has its printed characteristics again.`] };
  }
  updated=restoreModalZoneFaces(updated);
  // CR 400.7: the destination contains a new object. Keep the departing
  // object intact below for death/leave triggers and their last known values.
  // In particular, an animated artifact is no longer a creature card in exile.
  updated = { ...updated };
  for (const side of seatsOf(updated)) for (const zone of ['Hand', 'Graveyard', 'Exile', 'Library']) {
    const key = zoneKey(side, zone);
    if (!updated[key]?.some(c => c.instanceId === card.instanceId)) continue;
    updated[key] = updated[key].map(c => {
      if (c.instanceId !== card.instanceId) return c;
      const clean = stripUntilEndOfTurn(c);
      delete clean.counters;
      // EDHREC cluster 127 — a counter the replacement that moved it put
      // there (Dauthi Voidwalker's void counter) belongs to the new object.
      if (clean.replacementCounters) clean.counters = { ...clean.replacementCounters };
      delete clean.counterTimestamps;
      delete clean.riotHaste;
      // EDHREC cluster 218 — the blitz grants were this object's (its death draw already read them).
      delete clean.blitzHaste; delete clean.blitzDraw; delete clean.blitzId;
      delete clean.controlEffects;
      delete clean.permanentAddedTypes;
      delete clean.permanentAddedColors;
      // EDHREC cluster 523 — the unattachings this object owed (raised below).
      delete clean.unattachedFrom;
      // EDHREC cluster 552 — and the cast that put it there (sneak,
      // web-slinging): its next cast asks again.
      delete clean.sneaked; delete clean.sneakDefender; delete clean.webSlung; delete clean.webSlingReturned;
      // EDHREC cluster 273 — a gained quoted ability was this object's.
      return restoreGainedText(clean);
    });
  }
  const fired = [];
  const stacked = [];
  // A departure trigger follows the new object in its first public zone,
  // never a later visit by the same physical card (CR 400.7d).
  let departurePayload={departureZone:leftGame?null:destination};
  const returnListener=activeDeathReturnGrants(card,computeStatics(previous||state)).length>0||compileAbilities(card).some(departureReturnShape)||
    allOf(previous||state,'Battlefield').some(listener=>listener.attachedTo===card.instanceId&&compileAbilities(listener).some(departureReturnShape))||
    // EDHREC cluster 167 — an observer that returns the card (Luminous Broodmoth, Necroskitter).
    (toGraveyard&&allOf(previous||state,'Battlefield').some(listener=>!listener.phasedOut&&compileAbilities(listener).some(observesDeathReturn)));
  // EDHREC cluster 216 — an earthbent land's own return links it too.
  // EDHREC cluster 258 — not an awakened land's (it has no return).
  if((returnListener||(Number(card.earthbentOf?.returns??1)||0)>0&&!!card.earthbentOf)&&!leftGame&&['graveyard','exile'].includes(destination)){
    const owner=ownerOf(card,controller),key=zoneKey(owner,destination==='graveyard'?'Graveyard':'Exile');
    // EDHREC cluster 551 — "return it" finds every card a merged permanent was (engine/mutate.js).
    const returnIds=new Set(mergedCardIds(card));
    const targets=card.isToken?[]:(updated[key]||[]).filter(c=>returnIds.has(c.instanceId));
    const marker=targets.length?{id:generateInstanceId('departure_return'),zoneKey:key}:null;
    if(marker)updated={...updated,[key]:updated[key].map(c=>targets.includes(c)?{...c,departureReturn:marker}:c)};
    departurePayload={...departurePayload,departureReturn:{owner,zoneKey:key,cardId:card.instanceId,objectId:marker?.id||null}};
  }
  const previousStack=updated.stack||[];
  if(sacrificed&&!leftGame)updated=observeSacrifice(updated,card,controller,ctx,generateInstanceId);
  if(sacrificed&&!leftGame)updated=observeSacrificeReturns(updated,card,controller,ctx,generateInstanceId);
  if(sacrificed&&!leftGame){
    const res=emitEvent(updated,{type:'sacrificed',controller,subject:card},{...eventCtx,forceStackTriggers:true});
    updated=res.state;fired.push(...res.fired);stacked.push(...res.stacked);
  }
  let hauntOrRecoverItems = false;
  if (!leftGame) {
    const linked = hauntLinkedTriggersForDeparture(updated, card, controller, toGraveyard, generateInstanceId);
    updated = linked.state;
    if (linked.items.length) {
      hauntOrRecoverItems = true;
      updated = afterStackPush({
        ...updated,
        stack: [...(updated.stack || []), ...linked.items],
        logHistory: [...(updated.logHistory || []), ...linked.items.map(i => `[Haunt] "${i.card.originalCard.name}" triggers as "${card.name}" dies.`)]
      });
      stacked.push(...linked.items.map(i => i.card.name));
    }
  }
  if (toGraveyard && !leftGame) {
    updated = notePermanentToGraveyard(updated);
    const owner=ownerOf(card,controller),key=zoneKey(owner,'Graveyard');
    const before={...updated};
    for(const side of seatsOf(updated))before[zoneKey(side,'Battlefield')]=ctx.beforeBattlefieldState?.[zoneKey(side,'Battlefield')]||state[zoneKey(side,'Battlefield')];
    before[key]=(updated[key]||[]).filter(c=>c.instanceId!==card.instanceId);
    updated=observeGraveyardArrivals(before,updated);
    updated=stackGraveyardPile(updated,card,controller,ctx,generateInstanceId);
    const hauntItems = hauntCreatureDeathTriggers(updated, card, controller, ctx.beforeBattlefieldState || state, generateInstanceId);
    const recoverRes = recoverTriggersForDeath(updated, card, controller, ctx.beforeBattlefieldState || state, generateInstanceId);
    updated = recoverRes.state;
    const extraDeath = [...hauntItems, ...recoverRes.items];
    if (extraDeath.length) {
      hauntOrRecoverItems = true;
      updated = afterStackPush({
        ...updated,
        stack: [...(updated.stack || []), ...extraDeath],
        logHistory: [
          ...(updated.logHistory || []),
          ...hauntItems.map(() => `[Trigger] "${card.name}" Haunt goes on the Stack.`),
          ...recoverRes.items.map(i => `[Recover] "${i.card.originalCard.name}" triggers from ${labelFor(i.controller)}'s graveyard.`)
        ]
      });
      stacked.push(...extraDeath.map(i => i.card.name));
    }
    const res = emitEvent(updated, { type: 'dies', controller, subject: card, payload:departurePayload }, eventCtx);
    updated = res.state;
    fired.push(...(res.fired || []));
    stacked.push(...(res.stacked || []));
  }
  // EDHREC cluster 409 — the outermost mutation batch's departure ledger,
  // open while a "leave the battlefield without dying" listener watches
  // (applyMutations announces it once, as one leftBatch per controller).
  if (Array.isArray(updated.departureLedger) && !leftGame) updated = { ...updated, departureLedger: [...updated.departureLedger,
    departureItem(card, card.lastKnownTypeLine || card.typeLine || '', asSeat(controller, 'ai'), toGraveyard, sacrificed)] };
  // EDHREC cluster 523 — an Equipment that leaves the battlefield attached
  // becomes unattached, and its own trigger looks back (CR 603.10a).
  if (!leftGame && UNATTACH_TRIGGER.test(card.rulesText || '') && (card.attachedTo || card.unattachedFrom?.length)) {
    const host = card.attachedTo && ((previous && allOf(previous, 'Battlefield').find(c => c.instanceId === card.attachedTo)) ||
      allOf(state, 'Battlefield').find(c => c.instanceId === card.attachedTo));
    updated = emitUnattached(updated, card, controller, [...(card.unattachedFrom || []), ...(card.attachedTo ? [unattachRecord(card, host)] : [])], eventCtx);
  }
  const res = emitEvent(updated, {
    type: 'leavesBattlefield', controller, subject: card, payload:departurePayload,
    ...(leftGame ? { leftGame: true, departed: departedSeat, payload: { leftGame: true } } : {})
  }, eventCtx);
  // Returns emitEvent's own shape so a caller that toasts what fired keeps
  // working — dropping `fired` here silently loses every death-trigger toast.
  let ordered = (sacrificed || hauntOrRecoverItems) ? orderSimultaneousTriggers(res.state, previousStack) : res.state;
  if (hauntOrRecoverItems && !eventCtx.deferTriggerAnnouncement) ordered = announceZoneTargets(ordered);
  return { state: ordered, fired: [...fired, ...(res.fired || [])], stacked: [...stacked, ...(res.stacked || [])] };
};

// EDHREC cluster 523 — "Whenever this Equipment becomes unattached from a
// permanent": one event for each permanent it left (equipment.js
// unattachRecord), the Equipment its own listener.
export const emitUnattached = (state, equipment, controller, records, ctx = {}) => records.reduce((next, from) =>
  emitEvent(next, { type: 'unattached', controller, subject: equipment, payload: { unattachedFrom: from } }, { ...ctx, forceStackTriggers: true }).state, state);

const EXILED_FROM_BATTLEFIELD = /^whenever a creature is exiled from the battlefield$/i;
// EDHREC cluster 350 — the God-Eternals' "dies or is put into exile from the
// battlefield": the exile half is the card itself leaving to exile.
const DIES_OR_EXILED_SELF = /\bdies or is put into exile from the battlefield\b/i;
const HOST_LEAVES = /^when (?:enchanted|equipped) creature leaves the battlefield\b/im;
const observesLeavesBattlefield = (listener, listenerController, event, state) => {
  if(event.subject?.phasedOut)return false;
  // EDHREC cluster 179 — Soulherder watches exile, not every departure.
  if(compileAbilities(listener).some(a=>a.kind==='triggered'&&EXILED_FROM_BATTLEFIELD.test(a.trigger||'')))
    return matchTriggeredAbilities(listener,'leavesBattlefield',{state,controller:listenerController,subjectController:event.controller,subject:event.subject,...event.payload}).length>0;
  if(matchTriggeredAbilities(listener,'leavesBattlefield',{state,controller:listenerController,subjectController:event.controller,subject:event.subject,...event.payload}).some(departureReturnShape))return true;
  if(compileAbilities(listener).some(a=>counterStorageShape(a)?.kind==='storeDepartedCounters'))return matchTriggeredAbilities(listener,'leavesBattlefield',{state,controller:listenerController,subjectController:event.controller,subject:event.subject,...event.payload}).some(a=>counterStorageShape(a)?.kind==='storeDepartedCounters');
  const text = withoutEmblemQuotes(listener.rulesText);
  // "When enchanted creature leaves the battlefield" (Valor of the Worthy): the one it was on.
  if (HOST_LEAVES.test(text)) return matchTriggeredAbilities(listener,'leavesBattlefield',{state,controller:listenerController,subjectController:event.controller,subject:event.subject,...event.payload}).length>0;
  // EDHREC cluster 548 — and "When another creature you control leaves the
  // battlefield" (Aang, at the Crossroads): another permanent's departure,
  // said with "When".
  const line = (text.split('\n')
    .find(l => /\b(?:whenever|when another)\b[^\n.]{0,80}?\bleaves the battlefield\b/i.test(l)) || '');
  if (!line) return false;
  const condition = (line.split(',')[0] || '').toLowerCase();
  const sameSide = event.controller === listenerController;
  if (condition.includes('an opponent controls') && sameSide) return false;
  if (condition.includes('you control') && !sameSide) return false;
  // The same type answer the compiled matcher uses, for the same reason the
  // dies observer needs it: the bus reports EVERY permanent's departure.
  const wanted = subjectTypeOf(condition);
  if (wanted && !String(event.subject?.typeLine || '').toLowerCase().includes(wanted)) return false;
  return true;
};

const hasMultipleDeathAbilities = card => compileAbilities(card)
  .filter(a=>a.kind==='triggered'&&triggerEventsOf(a.trigger).includes('dies')).length>1;

const observesDies = (listener, listenerController, event, state) => {
  // The four-seat series, step 2B (CR 700.4) — an object that left the GAME
  // with its seat did not die. `emitPermanentLeft` never emits `dies` for it
  // and `emitEvent` refuses one; this gate is the third lock on the door.
  if (leftGameEvent(event)) return false;
  // EDHREC cluster 422 — a death batch without "This ability triggers only
  // once each turn" hears the batch (leftBatch), never each death (The
  // Skullspore Nexus); with the rider it stays here (Homicide Investigator).
  { const deaths = compileAbilities(listener).filter(a => a.kind === 'triggered' && /\bdie\b|\bdies\b|put into a graveyard from the battlefield/i.test(a.trigger || ''));
    if (deaths.length && deaths.every(a => leaveBatchShapeOf(a.trigger)?.died && !a.oncePerTurn)) return false; }
  // A permanent can watch different deaths with separate clauses. Reading
  // only its first clause loses Meathook's opponent-creature life gain.
  if (hasMultipleDeathAbilities(listener)) return matchTriggeredAbilities(listener,'dies',{
    controller:listenerController,subjectController:event.controller,subject:event.subject,state
  }).length>0;
  if (compileAbilities(listener).some(a => a.effects?.some(e => e.kind === 'returnAuraAfterHostDies'))) {
    return matchTriggeredAbilities(listener, 'dies', {
      controller: listenerController, subjectController: event.controller, subject: event.subject, state
    }).length > 0;
  }
  if (compileAbilities(listener).some(a => a.combatDeathRoles)) return matchTriggeredAbilities(listener, 'dies', {
    controller: listenerController, subjectController: event.controller, subject: event.subject, state
  }).some(a => a.combatDeathRoles);
  // 0.7.15 ZG review — a keyword's REMINDER text is not a printed trigger, the
  // rule hasSelfTrigger states in its own 0.7.6 V4 comment and implements for
  // one parenthetical only. Reading "(When this creature dies …)" here made Flayer of
  // the Hatebound, Scrapyard Recombiner and Haunted One — the last two through
  // "When IT dies" and a QUOTED grant — observers of every death on the table,
  // each pushing an unstamped phantom at the enactor. Measured: stripping
  // reminders here silences three cards and wakes none. Undying's and persist's own death
  // trigger is now delivered separately by undyingTriggersFor.
  // EDHREC cluster 142 — nor is a created TOKEN's quote the listener's:
  // "create a … Pest token with "When this token dies, you gain 1 life.""
  // (Sedgemoor Witch, Beledros Witherbloom) is the token's trigger, and
  // reading it here made the Witch an observer of every Pest's death, a
  // phantom for the enactor. EDHREC cluster 143 — nor an emblem's quote
  // (withoutEmblemQuotes, every text gate of this bus). Other quotes — a grant
  // to a commander — still reach the enactor this way until they are served.
  const text = withoutEmblemQuotes(listener.rulesText).replace(/(\btokens?\b[^."“\n]*?\bwith\b[^"“\n]*?)["“][^"”]*["”]/gi, '$1""')
    // EDHREC cluster 529 — nor a d20 table's outcome row: "20 | … When that
    // creature dies, its owner loses the game." (The Deck of Many Things) is
    // what its roll makes, a delayed trigger of that resolution, and reading
    // it here made the Deck an observer of every creature's death.
    // Nor "the creature it haunts dies": that card listens from exile, and only
    // to its one creature (CR 702.55c; engine/haunt.js).
    .split('\n').map(stripReminder).filter(line=>line&&!HOST_DEPARTURE_RETURN.test(line.split(',')[0])&&!isHauntDiesTriggerCondition(line.split(',')[0])&&!/^\d+(?:\s*[—–-]\s*\d+|\+)?\s*\|/.test(line)).join('\n')
    // EDHREC cluster 310 — "a permanent you control is put into a graveyard"
    // (Aetherworks Marvel): a permanent gets there only from the battlefield.
    .replace(/\b(permanents? you control (?:is|are) put into a graveyard)(?! from)/gi, '$1 from the battlefield')
    // EDHREC cluster 403 — "is put into your graveyard from the battlefield"
    // (Nim Deathmantle, Nether Traitor) is the death of a card its listener owns.
    .replace(/\b(is|are) put into your graveyard from the battlefield\b/gi, 'you own $1 put into a graveyard from the battlefield')
    // EDHREC cluster 442 — "… into an opponent's graveyard from the
    // battlefield" (Viridian Revel): a card an opponent of the listener owns.
    // EDHREC cluster 562 — also Patron of the Nezumi's "permanent is put into an opponent's graveyard".
    .replace(/\b(is|are) put into an opponent['’]s graveyard from the battlefield\b/gi, 'an opponent owns $1 put into a graveyard from the battlefield')
    .replace(/\b(permanents?\s+)(is|are) put into an opponent['’]s graveyard(?! from)\b/gi, '$1an opponent owns $2 put into a graveyard from the battlefield');
  // 0.7.4 T4 — "is put into a graveyard from the battlefield" IS the dies
  // event in its long templating (the trigger classifier has said so at
  // abilityTriggers.js since 0.6.x; this gate never did). Marionette
  // Master's drain — the corpus's one card printing the long form with no
  // "dies" — had a fully classified trigger the bus never woke.
  // 0.7.6 V2 — "When enchanted creature dies" (Endless Evil, Dead Man's
  // Chest) is a one-shot: the anchor demanded "whenever" and refused them
  // outright, so they never reached the gates at all. Same widening 0.7.4 T4
  // made one clause over.
  // 0.7.20 ZE — "die" is the plural verb of the batch wording ("whenever one
  // or more other creatures die"); see abilityTriggers.js for why per-event
  // firing is exact for the one card in the corpus that prints it.
  const m = text.match(/\bwhen(?:ever)?\s+([^\n.]{0,60}?)\s+(?:dies|die|is put into a graveyard from the battlefield)\b/i);
  if (!m) return false;
  const clause = m[1].toLowerCase();
  // 0.6.0 E11b review — the side words can live in a LATER clause of a
  // COMPOUND condition ("… dies or another artifact YOU CONTROL is put
  // into a graveyard from the battlefield", Scrap Trawler), so the side
  // gate reads the whole trigger CONDITION — up to the comma that ends
  // it — while the type gate below still reads only the dies clause.
  // Reading past the comma would catch side words in the EFFECT, which
  // say nothing about whose death this listens for.
  // 0.7.15 ZG — the same widening 0.7.4 T4 made to the anchor above, one
  // line down. This finder still asked for the word "dies", so for a card
  // printing ONLY the long form the line came back empty and `condition`
  // fell back to the bare `clause` — a fragment with no "when" and no verb,
  // which every gate below then failed to read. Four corpus cards: Rancor and
  // Audacity ("When this Aura is put into a graveyard from the battlefield,
  // return it to its owner's hand") bounced themselves whenever ANY permanent
  // died — the type gate could not save them either, since "this aura" names
  // no gated type — plus the two Wellsprings.
  const line = (text.split('\n').find(l => /\bwhen(?:ever)?\b[^\n.]{0,60}?(?:\bdies?\b|is put into a graveyard from the battlefield)/i.test(l)) || '');
  // …and the CONDITION starts at the TRIGGER WORD, not at the start of the
  // line. An ABILITY WORD sits in front of it — "Battle Cannon — When this
  // creature enters or dies" (Chaos Defiler), "Martyrdom — When this creature
  // dies" (Sister Repentia, which SHIPS in a preset deck) — and every
  // self-exclusion below is ^-anchored, so a prefix silently disabled the whole
  // guard for the plain wording too. observesAttack has read CLAUSES rather
  // than LINES since 0.7.3 S2 for exactly this reason. Slicing only ever
  // NARROWS the condition, so the E11b side gates (which use `includes`) and
  // the type gate read the same or less, never more.
  const whenAt = line.search(/\bwhen(?:ever)?\b/i);
  const condition = ((whenAt >= 0 ? line.slice(whenAt) : line).split(',')[0] || clause).toLowerCase();
  // EDHREC cluster 548 — "a non-Angel creature you control dies" (Archangel
  // Avacyn): never a creature of the excluded type, as it last existed.
  if (diedOfExcludedType(condition, event.subject)) return false;
  // 0.7.6 V2 — a HOST-bound observer ("whenever EQUIPPED creature dies" —
  // Skullclamp) watches the permanent this listener is attached to and
  // nothing else. Reported live: it drew two cards for every creature that
  // died, on either side, including the opponent's own. The side gate below
  // cannot catch it (the clause names no side) and neither can the type gate
  // (every dead creature is a creature). This is the 0.7.3 S2 arm from
  // observesAttack, on the sibling event; it is checked FIRST because a host
  // binding is the most specific claim a condition can make — the same
  // ordering triggerScopeOf uses.
  if (/^when(?:ever)?\s+(?:enchanted|equipped)\s+(?:creature|permanent)\b/i.test(condition)) {
    if (/\screature\b/.test(condition) && (event.subject?.phasedOut ||
      !/\bcreature\b/i.test(event.subject?.lastKnownTypeLine ?? effectiveTypeLine(event.subject, computeStatics(state))))) return false;
    return !!listener.attachedTo && event.subject?.instanceId === listener.attachedTo;
  }
  // 0.7.6 V2 review — a PURE self-reference belongs to the subject half, not
  // here. Widening the anchor to accept one-shot "When ~ dies" (for the two
  // host-bound Auras above) also let every ordinary "When this creature
  // dies" and "When <NAME> dies" match as an OBSERVER of somebody else's
  // death: measured, 19 corpus cards, and two of them resolve
  // DETERMINISTICALLY — Solemn Simulacrum ramped a free basic land and Myr
  // Retriever returned an artifact, every time any creature died on either
  // side. Anchored so the self noun must be immediately followed by the
  // verb: a COMPOUND ("whenever this creature OR ANOTHER creature dies",
  // Blood Artist) has "or" in between and is correctly left alone.
  const selfNouns = [String(listener.name || ''), String(listener.name || '').split(',')[0]]
    .filter(Boolean).map(n => n.toLowerCase());
  const DIES_VERB = '(?:dies|is put into a graveyard from the battlefield)';
  // …and ONLY when the self-reference is the whole condition. Scrap Trawler
  // reads "whenever this creature dies OR another artifact you control is put
  // into a graveyard" — the second half is a real observer clause, so a
  // trailing "or" keeps the card watching.
  // 0.7.15 ZG — …and the self noun is not always ADJACENT to the verb. A
  // COMPOUND self-trigger puts another verb in between ("When this creature
  // ENTERS OR dies", Ashen Rider), which the anchors below missed entirely,
  // so every such card became an observer of every death on either side —
  // the exact defect this guard exists to prevent, one wording over.
  // Reported live: Ashen Rider exiled the PLAYER's land when the PLAYER's
  // Elephant token died. Measured over the 760-card corpus the family is
  // five: Ashen Rider, Chaos Defiler, Stitcher's Supplier — which resolves
  // DETERMINISTICALLY, a free mill three per death — and the two
  // Wellsprings. Only the PRINTED compound is admitted, for the same reason
  // triggerEventsOf special-cases it rather than generalising "or" over
  // arbitrary conditions.
  const SELF_COMPOUND = '(?:enters(?:\\s+the\\s+battlefield)?\\s+or\\s+)?';
  // EDHREC cluster 341 — "When God-Eternal Bontu dies or is put into exile
  // from the battlefield": that "or" is a second fate of the same object,
  // not a second subject, so the God-Eternals watch only their own deaths.
  const selfOnly = (re) => {
    // "When this creature is put into your graveyard from the battlefield" reads "you own" by now (see above), and is its own death still.
    const mm = new RegExp(`^when(?:ever)?\\s+${re}(?:\\s+you own)?\\s+${SELF_COMPOUND}${DIES_VERB}\\s*(.*)$`, 'i').exec(condition);
    const rest = String(mm?.[1] || '').trim();
    return !!mm && (!/^or\b/i.test(rest) || /^or is put into exile from the battlefield$/i.test(rest));
  };
  if (selfOnly(`this\\s+[\\w'’-]+`)) return false;
  if (selfNouns.some(n => selfOnly(n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))) return false;
  // A token death cannot satisfy a printed nontoken restriction.
  if (/\bnontoken\b/.test(condition) && event.subject?.isToken) return false;
  const sameSide = event.controller === listenerController;
  if (condition.includes('an opponent controls') && sameSide) return false;
  if (condition.includes('you control') && !sameSide) return false;
  // EDHREC cluster 403 — "another creature you own dies" (Athreos, God of
  // Passage), and a card put into its owner's graveyard: the listener's own.
  if (/\byou own\b/.test(condition) && event.subject && ownerOf(event.subject, event.controller) !== listenerController) return false;
  if (/\ban opponent owns\b/.test(condition) && event.subject && ownerOf(event.subject, event.controller) === listenerController) return false;
  // 0.6.0 E11b review — the bus now reports every permanent's
  // battlefield→graveyard move, so a listener that names a TYPE must not
  // wake for another ("whenever another CREATURE dies" vs a Sol Ring).
  // subjectTypeOf is the SAME answer the compiled matcher uses — including
  // its preference for the type after "another", without which a compound
  // reads its own self-noun's type and refuses the half it exists for.
  const wantType = subjectTypeOf(condition);
  const subjectType = (event.subject?.typeLine || '').toLowerCase();
  if (wantType && !subjectType.includes(wantType)) return false;
  if (!deathQualifiersHold(condition, event.subject)) return false;
  // EDHREC cluster 167 — an intervening "if" on the death (Wilhelt's "if it
  // didn't have decayed", Massacre Girl's toughness) is checked as it
  // triggers, not only when it resolves.
  const gated = compileAbilities(listener).filter(a => a.kind === 'triggered' && a.interveningIf && triggerEventsOf(a.trigger).includes('dies'));
  if (gated.length && gated.every(a => !interveningConditionHolds(a, { state, controller: listenerController, subject: event.subject, subjectLastKnown: event.subject }))) return false;
  return true;
};

// EDHREC cluster 167 — the dying creature's qualifiers: a creature subtype
// ("another Zombie you control", Wilhelt), "without flying" (Luminous
// Broodmoth), "with a -1/-1 counter on it" (Necroskitter). The subtype is
// checked only when the noun IS a creature type, so "an enchanted creature"
// or "a legendary creature" is left to the gates above.
let creatureTypeWords = null;
const deathQualifiersHold = (condition, subject) => {
  if (!subject) return true;
  const counters = normalizeCounters(subject);
  if (/\bwithout flying\b/.test(condition) && (hasKeyword(subject, 'flying') || counters.flying > 0)) return false;
  if (/\bwith an? -1\/-1 counter on it\b/.test(condition) && !(counters['-1/-1'] > 0)) return false;
  // EDHREC cluster 547 — and the batch wording's subtype: "one or more other
  // Cats you control die" (Ajani, Nacatl Pariah) is a Cat's death, no other's.
  const noun = condition.match(/^when(?:ever)?\s+(?:another|a|an|one or more(?: other)?)\s+(?:nontoken\s+)?([a-z]+?)(?:e?s)?\s+(?:creature\s+)?(?:you control|an opponent controls|you own|dies?)\b/);
  creatureTypeWords ||= new Set(CREATURE_TYPES.map(t => String(t).toLowerCase()));
  if (noun && creatureTypeWords.has(noun[1]) && !subject.lastKnownChangeling && !hasKeyword(subject, 'changeling') &&
      !new RegExp(`\\b${noun[1]}s?\\b`, 'i').test(subject.lastKnownTypeLine || subject.typeLine || '')) return false;
  return true;
};

/**
 * 0.6.2 audit — who is watching a discard, and for what.
 *
 * Modelled on observesCast directly above it: the two questions are the same
 * shape ("you" vs "an opponent", plus a type qualifier on the card), and
 * writing a second, differently-shaped answer is how the two would drift.
 */
// EDHREC cluster 165 — EVERY discard clause on the card, as observesDraw
// reads every draw clause: Bone Miser prints "a creature card", "a land card"
// and "a noncreature, nonland card", and reading only the first made its
// land discards invisible. "Whenever you cycle or discard another card"
// (Archfiend of Ifnir) is a discard too — cycling's cost discards the card.
const DISCARD_CLAUSE_RE = /\bwhenever\s+(you|an opponent|each opponent|a player|any player)\s+(?:cycles?\s+or\s+)?discards?\s+(?:one or more\s+)?(?:a|an|another)?\s*([^.\n]{0,40}?)\s*cards?\b/gi;
const observesDiscard = (listener, listenerController, event) => {
  const text = withoutEmblemQuotes(listener.rulesText);
  const discarderIsListener = event.controller === listenerController;
  for (const m of text.matchAll(DISCARD_CLAUSE_RE)) {
    // EDHREC cluster 295 — "one or more cards" is the whole discard's
    // (cardsDiscarded), not each card's.
    if (/\bone or more\b/i.test(m[0])) continue;
    const who = m[1].toLowerCase();
    if (who === 'you' && !discarderIsListener) continue;
    if ((who === 'an opponent' || who === 'each opponent') && discarderIsListener) continue;
    // "a CREATURE card" is a real restriction; the discarded card is the subject.
    if (discardQualifierOk(m[2], event.subject)) return true;
  }
  return false;
};

/**
 * 0.7.12 Z2 — "whenever an opponent draws a card" (Scrawling Crawler, Mind's
 * Eye) and "whenever YOU draw a card" (Psychosis Crawler, Chasm Skulker) are
 * the same event seen from opposite sides, so the row is 'observed': both
 * battlefields listen and each ability's own scope decides.
 *
 * Modelled on observesDiscard directly above, for the reason stated there.
 */
const observesDraw = (listener, listenerController, event, state) => {
  const text = withoutEmblemQuotes(listener.rulesText);
  // EDHREC — a listener whose draw clause carries a qualifier the matcher
  // reads off the payload (Faerie Mastermind's second card, Orcish
  // Bowmasters' draw-step exception) is asked the matcher's question here:
  // an observer that says yes when no ability matches stacks a phantom
  // trigger for the enactor, which is the over-fire this bus exists to stop.
  // EDHREC cluster 434 — and Wedding Ring's married opponent, on their turn.
  if (compileAbilities(listener).some(a => a.drawOrdinal || a.entersOrOpponentDraw || a.opponentSecondEvent ||
    /^whenever you draw your first card during each of your draw steps$/i.test(a.trigger || '') ||
    /^whenever an opponent who controls an artifact named .+? draws a card during their turn$/i.test(a.trigger || ''))) return matchTriggeredAbilities(listener, 'draw', {
    controller: listenerController, subjectController: event.controller, subject: event.subject, state, ...event.payload
  }).length > 0;
  // EDHREC — EVERY draw clause on the card, not the first: Sheoldred, the
  // Apocalypse prints "Whenever you draw a card" and then "Whenever an
  // opponent draws a card", and reading only the first made her opponents'
  // draws invisible to the bus. The card observes the event when ANY of its
  // clauses admits the drawer; the matcher then picks the clause that fires.
  const drawerIsListener = event.controller === listenerController;
  for (const m of text.matchAll(/\bwhenever\s+(you|an opponent|each opponent|a player|another player)\s+draws?\s+(?:a\s+card|their second card each turn|their second card during their turn|your (?:second|third|fourth|fifth) card each turn)/gi)) {
    const who = m[1].toLowerCase();
    if (who === 'you' && !drawerIsListener) continue;
    if ((who === 'an opponent' || who === 'each opponent' || who === 'another player') && drawerIsListener) continue;
    return true;
  }
  return false;
};

// Quick spell-type qualifier check ("creature spell", "noncreature spell",
// "instant or sorcery spell") against the cast card's type line. Split out in
// 0.7.19 so the enchanted-player branch below and the person branch cannot
// answer the same question two ways.
const castQualifierOk = (qualifier, event) => {
  const qual = String(qualifier || '').toLowerCase();
  const tl = (event.subject?.typeLine || '').toLowerCase();
  // EDHREC — a CAPITALISED word in the qualifier is a subtype (Sram's "Aura,
  // Equipment, or Vehicle", "a Dragon spell"): the spell's type line must
  // carry one of them. Oracle joins such lists with "or", so any one will
  // do; a listener that named a subtype and sees none of them observes
  // nothing — before this it observed every spell.
  const subtypes = [...String(qualifier || '').matchAll(/\b([A-Z][\w-]+)\b/g)].map(m => m[1]);
  if (subtypes.length && !subtypes.some(t => new RegExp(`\\b${t}\\b`, 'i').test(tl))) return false;
  // EDHREC cluster 145 (review) — "a permanent spell" is a spell of any permanent type.
  if (/\bpermanent\b/.test(qual) && !/\b(?:artifact|creature|enchantment|planeswalker|battle|land)\b/.test(tl)) return false;
  const types=[...qual.matchAll(/\b(non)?(artifact|creature|enchantment|instant|sorcery|planeswalker|battle|kindred)\b/g)];
  const matches=types.map(([,negative,type])=>negative?!new RegExp(`\\b${type}\\b`).test(tl):new RegExp(`\\b${type}\\b`).test(tl));
  return !matches.length||(/\bor\b/.test(qual)?matches.some(Boolean):matches.every(Boolean));
};

const observesCast = (listener, listenerController, event, state = null) => {
  if(listener.chosenPlayer===event.controller&&compileAbilities(listener).some(a=>a.chosenPlayerCast))return true;
  // EDHREC — a listener whose cast trigger carries a qualifier only the
  // matcher can read (Boromir's "if no mana was spent", Ledger Shredder's
  // "their second spell each turn") is asked through it, payload and all: an
  // observer that said yes on the text alone stacked a phantom trigger for
  // the enactor on every unqualified cast (the opponent-draw lesson).
  if (compileAbilities(listener).some(a => a.interveningIf?.kind === 'noManaSpent' || a.interveningIf?.kind === 'manaSpentAbovePower' || a.interveningIf?.kind === 'manaSpentAtLeast' || a.manaProducedBySelf || a.interveningIf?.kind === 'treasureManaSpent' || a.castOrdinal || a.castNotOwned || a.opponentSecondEvent || a.keyword==='prowess' || a.keyword==='increment' || /\bof the chosen type\b/i.test(a.trigger||'') || isMagecraftTrigger(a.trigger) ||
      // EDHREC cluster 145 — "a creature spell with power 5 or greater".
      !!castStatQualifierOf(a.trigger) ||
      // EDHREC cluster 272 — and where it was cast from ("from exile", Nalfeshnee).
      // EDHREC cluster 531 — or "from your hand" (Sunbird's Invocation), and
      // "a legendary spell" (Jodah, the Unifier).
      /\bspells? from (?:exile|your graveyard|a graveyard|anywhere other than|your hand|their hand)\b/i.test(a.trigger || '') ||
      // EDHREC cluster 547 — and whose turn it is ("… during your turn", Ral,
      // Monsoon Mage): a cast in another player's turn stacks nothing.
      (a.kind === 'triggered' && /\bspell during (?:your turn|an opponent['’]s turn|each opponent['’]s turn)$/i.test(a.trigger || '')) ||
      LEGENDARY_CAST_RE.test(a.trigger || ''))) {
    return matchTriggeredAbilities(listener, 'cast', { controller: listenerController, subjectController: event.controller,
      subject: event.subject, state, ...(event.payload || {}) }).length > 0;
  }
  const text = withoutEmblemQuotes(listener.rulesText).replace(/\bextort\s*\([^)]*\)/gi,'Extort')
    // EDHREC cluster 392 — reminder text is never a trigger (CR 207.2):
    // Prismari's "(Whenever you cast an instant or sorcery spell, copy it …)"
    // explains the storm it grants, and read as a cast clause it stacked a
    // phantom trigger above every spell its controller cast.
    .replace(/\s*\([^)]*\)/g, '')
    // A subtype list's commas ("an Aura, Equipment, or Vehicle spell") would
    // stop the qualifier match below short of "spell"; the list is read as
    // one qualifier and castQualifierOk takes any of its members.
    .replace(/\b(an?) ((?:[A-Z][\w-]+, )+(?:or|and) [A-Z][\w-]+) spell\b/g, (m) => m.replace(/,/g, ''))
    // EDHREC cluster 163 — and a list of card types (Jin-Gitaxias).
    .replace(/\b(an?) ((?:(?:artifact|creature|enchantment|instant|sorcery|planeswalker|battle|land), )+(?:or|and) (?:artifact|creature|enchantment|instant|sorcery|planeswalker|battle|land)) spell\b/gi, (m) => m.replace(/,/g, ''));
  // 0.7.19 — "Whenever ENCHANTED PLAYER casts a noncreature spell" (Maddening
  // Hex). The person match below reads only "you / an opponent / a player /
  // any player", so a Curse enchanting a player matched nothing and never woke
  // on this bus at all — the whole card was unreachable, not merely unread.
  //
  // Narrower than the generic branch by construction, and deliberately so: the
  // listener must actually BE attached, and attached to the caster. An
  // unattached Aura (one whose host answer is missing for any reason) observes
  // nothing rather than everything.
  const enchantedPlayer = text.match(
    /\bwhenever\s+enchanted\s+player\s+casts?\s+(?:a|an)?\s*([^.,\n]{0,40}?)\s*spell/i);
  if (enchantedPlayer) {
    if (!listener.attachedToPlayer || listener.attachedToPlayer !== event.controller) return false;
    return castQualifierOk(enchantedPlayer[1], event);
  }
  // EDHREC cluster 163 — EVERY cast clause on the card, as observesDraw reads
  // every draw clause: Jin-Gitaxias prints "Whenever you cast …" and then
  // "Whenever an opponent casts …", and reading only the first made an
  // opponent's spells invisible to its counter.
  const casterIsListener = event.controller === listenerController;
  const clauses = [...text.matchAll(/\bwhenever\s+(you|an opponent|a player|any player)\s+casts?\s+(?:a|an|their first|your first|their second)?\s*([^.,\n]{0,40}?)\s*spell/gi)]
    .filter(c => !(c[1].toLowerCase() === 'you' && !casterIsListener) && !(c[1].toLowerCase() === 'an opponent' && casterIsListener));
  if (!clauses.length) return false;
  const m = clauses.find(c => castQualifierOk(c[2], event)) || clauses[0];
  // 0.8.4 S16 — "a spell OF THE CHOSEN TYPE" (Reflections of Littjara): the
  // qualifier sits AFTER "spell", where the lazy group above cannot see it,
  // so the listener's as-enters choice is asked here. A listener with no
  // choice observes nothing — the same narrowing triggerMatches applies.
  if (/\bcasts?\s+a\s+spell\s+of\s+the\s+chosen\s+type\b/i.test(text)) {
    const chosen = String(listener.chosenType || '').toLowerCase();
    if (!chosen || !(event.subject?.typeLine || '').toLowerCase().includes(chosen)) return false;
  }
  return castQualifierOk(m[2], event);
};

/**
 * 0.7.1 Q7 — "Whenever a Horror YOU CONTROL deals combat damage to a player".
 *
 * Reported live: Captain N'ghathrod out, Phyrexian Revoker (an Artifact
 * Creature — Phyrexian Horror) connected, and the Captain's trigger did not
 * fire. It could not: `combatDamageToPlayer` was `mode: 'subject'`, so the ONLY
 * card consulted was the one that dealt the damage. A listener watching another
 * creature connect was never asked.
 *
 * This is the same bug 0.6.0 E7b fixed for `etb`, word for word — its comment
 * at the top of EVENT_CATALOG says "'observed', not 'subject': whenever ANOTHER
 * creature enters listeners never fired at all under subject mode, because only
 * the entering card itself was consulted". Every other observable event moved
 * over in E7b, 0.6.4 J3d or 0.6.6 L2; this one was left.
 *
 * ONE predicate answers for BOTH halves of the mode, which is the point. The
 * subject half asks "does this card's own clause match ITSELF?" and the
 * observer half asks "does it match that other creature?" — and they must be
 * the same question, because "a Horror you control" INCLUDES the Captain. A
 * separate self-test got that wrong: the Captain connecting on its own swing
 * woke nobody, which is a second bug wearing the first one's clothes.
 */
const combatDamageWatches = (listener, subject, sameSide) => {
  // EDHREC cluster 252 — renown's trigger is the keyword's ("When this
  // creature deals combat damage to a player, if it isn't renowned, …" lives
  // only in the reminder): the creature itself connecting.
  if (!!subject && subject.instanceId === listener?.instanceId && compileAbilities(listener).some(a => a.keyword === 'renown')) return true;
  // EDHREC cluster 141 (review) — "… to a player or planeswalker" is the
  // damageDealt event's (Psychic Frog, Grateful Apparition); read here too it
  // stacked a second, unmatched item beside the real trigger.
  const fullText = withoutEmblemQuotes(listener?.rulesText);
  // EDHREC cluster 324 — and "When RMS Titanic deals combat damage to a player".
  // EDHREC cluster 544 — and so is "… to a player or battle" (Rooftop Saboteurs).
  const clauseMatches = [...fullText.matchAll(/when(?:ever)? [^.\n"“]*?deals combat damage to a player(?! or planeswalker| or battle)[^.\n]*/gi)];
  // EDHREC cluster 142 — a self clause INSIDE a quotation an Aura or
  // Equipment grants its creature ("Enchanted creature has "Whenever this
  // creature deals combat damage to a player, draw a card."", Combat
  // Research; Sticky Fingers) is the host's trigger: it watches the host.
  // Only an attachment's grant ("Enchanted creature … has "…""), whose
  // effect does not name the creature (it resolves as the Aura — Security
  // Bypass's "it connives" stays undelivered), and not a damage-token
  // grant's quote (The Reaver Cleaver, Power Fist: that one rides the damage
  // event itself). A permanent printing the quote for its own kind (Mari, the
  // Killing Quill) keeps its self clause.
  const lineOf = index => fullText.slice(fullText.lastIndexOf('\n', index) + 1).split('\n')[0];
  const grantedToHost = new Set(clauseMatches.filter(m => /^whenever this creature\b/i.test(m[0]) &&
    (fullText.slice(0, m.index).match(/["“”]/g) || []).length % 2 === 1 &&
    /^(?:enchanted|equipped) (?:creature|permanent)\b[^"“]*\bhas\b/i.test(lineOf(m.index)) &&
    !damageTokenGrant(lineOf(m.index)) && hostQuoteDeliverable(m[0])).map(m => m[0]));
  // Any other quotation is an ability something else will have, or the card
  // itself later on ("{B}{B}{B}: … it becomes a Halfling Rogue with "Whenever
  // this creature …"", Frodo, Sauron's Bane): only what the permanent has now.
  const quoted = m => (fullText.slice(0, m.index).match(/["“”]/g) || []).length % 2 === 1;
  // Reminder text about others is no trigger of this card: "(Whenever a Sliver deals combat damage to a player, …)" (Virulent Sliver).
  const reminded = m => /^whenever an? (?!.*\bthis\b)/i.test(m[0]) && fullText.lastIndexOf('(', m.index) > fullText.lastIndexOf(')', m.index);
  const clauses = clauseMatches.filter(m => reminded(m) ? false : !quoted(m) || grantedToHost.has(m[0]) || /^[^"“:]*\b(?:control|creatures|slivers) have\b[^"“:]*["“]/i.test(lineOf(m.index))).map(m => m[0]);
  const selfNames = [escapeRe(listener?.name || ''), escapeRe(String(listener?.name || '').split(' // ')[0].split(',')[0])]
    .filter(Boolean);
  const subjectTypes = String(subject?.typeLine || '').toLowerCase();
  const isSelf = !!subject && !!listener && subject.instanceId === listener.instanceId;

  return clauses.some(clause => {
    const c = clause.toLowerCase();

    if (grantedToHost.has(clause)) return sameSide && !!listener?.attachedTo && !!subject && subject.instanceId === listener.attachedTo;
    // EDHREC cluster 288 — "Whenever this creature or equipped creature …"
    // (Komainu Battle Armor, a reconfigure Equipment): itself, or its host.
    if (/^whenever this creature or equipped creature /.test(c))
      return isSelf || (!!listener?.attachedTo && !!subject && subject.instanceId === listener.attachedTo);
    // A SELF clause ("Whenever this creature…", "Whenever Lathril…") matches
    // only the card itself.
    const selfShaped = /^when(?:ever)? (?:this |[^,]*\bthis )/.test(c) ||
      selfNames.some(n => new RegExp(`^when(?:ever)? ${n}\\b`, 'i').test(clause));
    if (selfShaped) return isSelf;
    // EDHREC — equipped/enchanted is the permanent the Equipment or Aura is
    // on: `attachedTo` names it (equipment.js, auras.js), and an unattached
    // listener has no host and watches nothing (the 'host' scope rule). Mask
    // of Memory's draw was unreachable before this — the bus refused the
    // clause outright.
    // EDHREC cluster 548 — and "When equipped creature deals combat damage to
    // a player" (Elbrus, the Binding Blade), the one-shot wording.
    if (/^when(?:ever)? (?:equipped|enchanted) (?:creature|permanent) /.test(c)) {
      return !!listener?.attachedTo && !!subject && subject.instanceId === listener.attachedTo;
    }
    if (/^when(?:ever)? equipped |^when(?:ever)? enchanted /.test(c)) return false;

    // "another" excludes the listener; anything else includes it.
    if (/\banother\b/.test(c) && isSelf) return false;
    if ((c.includes('you control') || c.includes('under your control')) && !sameSide) return false;
    if (c.includes('an opponent controls') && sameSide) return false;

    // The noun between "whenever" and "deals" is what it watches. A bare
    // creature/permanent noun is any of them; anything else is a subtype the
    // subject must carry — without this the Captain mills for every creature
    // rather than every Horror.
    // EDHREC cluster 324 — and a subtype list with commas (Spawning Kraken).
    const m = c.match(/whenever\s+(?:one or more\s+)?(?:another\s+|a\s+|an\s+)?([\w' ,-]{0,64}?)\s*deals combat damage to a player/);
    if (!m) return false;
    let noun = m[1].replace(/\byou control\b|\ban opponent controls\b/g, '').trim();
    // EDHREC cluster 123 — a keyword qualifier ("a creature you control with
    // deathtouch", Fynn, the Fangbearer): the dealer must have it.
    const withKeyword = noun.match(/\bwith (deathtouch|flying|trample|lifelink|infect|toxic|menace|haste|first strike|double strike)$/);
    if (withKeyword) {
      if (!hasKeyword(subject, withKeyword[1])) return false;
      noun = noun.slice(0, withKeyword.index).trim();
    }
    // EDHREC cluster 246 — "a Goblin or Rogue you control" (Auntie's Snitch):
    // either noun will do.
    return noun.split(/,\s*(?:or\s+)?|\s+or\s+/).filter(Boolean).some(alternative => {
      const words = alternative.split(/\s+/).filter(w =>
        w && !['creature', 'creatures', 'permanent', 'permanents', 'source', 'sources'].includes(w));
      return words.every(w => new RegExp(`\\b${escapeRe(w.replace(/s$/, ''))}s?\\b`, 'i').test(subjectTypes));
    });
  });
};

/** The subject half: does this card's own clause match its own damage? */
const hasSelfCombatDamageTrigger = (card) => combatDamageWatches(card, card, true);

/** The observer half: another creature connected, and this card was watching. */
const observesCombatDamage = (listener, listenerController, event) => {
  if (!event.subject || listener.instanceId === event.subject.instanceId) return false;
  return combatDamageWatches(listener, event.subject, event.controller === listenerController);
};

// 0.7.3 S2 — clause-by-clause, because the old single whole-text regex let
// its lazy noun filler swallow the binding qualifier: "Whenever THIS creature
// attacks" read as an any-creature observer, so Chaos Channeler's trigger
// fired for Lorcan's attack (reported live) — once per declared attacker, on
// either side, for every battlefield card carrying the modern self-form
// (measured: 15 cached cards, reminder text included). observesEtb has had
// the self-form refusal since it was written; this observer never got it.
const tribalAttackWatches = (listener, listenerController, event) =>
  matchTriggeredAbilities(listener, 'attack', {
    controller: listenerController, subjectController: event.controller, subject: event.subject
  }).some(a => attackingSubtypeOf(a.trigger));

const artifactAttackWatches=(listener,side,event,state)=>{
  if(side!==event.controller)return false;
  const statics=computeStatics(state),qualifies=card=>!card.phasedOut&&
    /\bartifact\b/i.test(effectiveTypeLine(card,statics))&&/\bcreature\b/i.test(effectiveTypeLine(card,statics));
  const first=(event.batchSubjects||[event.subject]).find(card=>card&&qualifies(card));
  return !!first&&first.instanceId===event.subject?.instanceId;
};
const hasArtifactAttack=card=>compileAbilities(card).some(a=>/^whenever one or more artifact creatures you control attack$/i.test(a.trigger||''));

const observesAttack = (listener, listenerController, event, state) => {
  if(compileAbilities(listener).some(a=>a.keyword==='exalted'))return matchTriggeredAbilities(listener,'attack',{state,controller:listenerController,subjectController:event.controller,subject:event.subject,...event.payload}).length>0;
  if(hasArtifactAttack(listener))return artifactAttackWatches(listener,listenerController,event,state);
  if (compileAbilities(listener).some(a => a.goadedAttack)) return matchTriggeredAbilities(listener, 'attack', {
    controller: listenerController, subjectController: event.controller, subject: event.subject, state,
    ...event.payload
  }).some(a => a.goadedAttack);
  if (tribalAttackWatches(listener, listenerController, event)) return true;
  // EDHREC cluster 466 — reminder text is no trigger: Rammas Echor's
  // "(Whenever a creature you control attacks alone, …)" explains the exalted
  // it grants, and was read as an attack trigger of its own.
  const text = withoutEmblemQuotes(listener.rulesText).split('\n').map(stripReminder).join('\n');
  // A granted-quote self trigger (Bear Umbra: has "Whenever this creature
  // attacks, …") belongs to the HOST — the statics rung deliberately drops
  // quoted grants, so this observer arm is the only thing that fires it, and
  // it must fire for exactly the attached permanent's attack.
  // EDHREC cluster 142 — after a keyword list too (QUOTE_AFTER_KEYWORDS), and
  // only while the host is on the listener's side: the trigger resolves as
  // the Aura or Equipment, whose controller is the one it would pay.
  if (new RegExp(String.raw`(?:has|have|gains?)\s+${QUOTE_AFTER_KEYWORDS}"[^"]*whenever\s+this\s+(?:creature|permanent)\s+attacks`, 'i').test(text)) {
    if (listener.attachedTo && event.subject?.instanceId === listener.attachedTo && event.controller === listenerController) return true;
  }
  const clauses = text.match(/whenever\s+[^.\n]*?attacks?\b[^.\n]*/gi) || [];
  return clauses.some(c => {
    // The card's OWN attack belongs to the subject half (selfMatches).
    if (/^whenever\s+this\s+/i.test(c)) return false;
    // EDHREC cluster 333 — Frontier Warmonger's is the declaration's event
    // (abilityTriggers.js), once for the attackers it names.
    if (/^whenever one or more creatures attack one of your opponents or a planeswalker they control\b/i.test(c)) return false;
    // EDHREC cluster 549 — an emblem's "whenever a creature an opponent
    // controls attacks" (Jace, Architect of Thought's +1): any attacker of
    // the emblem controller's opponents, whomever it attacks.
    if (listener.isEmblem && /^whenever a creature an opponent controls attacks\b/i.test(c))
      return !!event.controller && event.controller !== listenerController;
    // A host-bound observer (Aqueous Form's scry, an equipped trigger) fires
    // only for the permanent it is attached to — never arbitrary attackers.
    if (/^whenever\s+(?:enchanted|equipped)\s+(?:creature|permanent)\b/i.test(c)) {
      return !!listener.attachedTo && event.subject?.instanceId === listener.attachedTo;
    }
    // EDHREC cluster 318 — "with power 2 or less" after "you control" (Raid
    // Bombardment): the attacker's power as it attacks.
    const m = c.match(/^whenever\s+(?:one or more\s+)?(?:another\s+|a\s+)?[\w' -]{0,25}?creatures?\s+(you control\s+)?(?:with power (\d+) or (less|greater)\s+)?attacks?\b(\s+you\b|\s+(?:one of\s+)?(?:your opponents?|an opponent)\b)?/i);
    if (!m) return false;
    if (m[1] && event.controller !== listenerController) return false;
    // A batch with a power filter ("one or more creatures you control with
    // power 4 or greater attack", The Earth King) is the declaration's event.
    if (m[2] && /^whenever\s+one or more\b/i.test(c)) return false;
    if (m[2] && event.subject) {
      const power = Number((state ? effectiveStats(state, event.subject) : event.subject).power) || 0;
      if (m[3].toLowerCase() === 'less' ? power > Number(m[2]) : power < Number(m[2])) return false;
    }
    const defenderTail = m[4];
    // The four-seat series, step 2B (§0.4 R10) — the DEFENDER arms. "attacks
    // you" is the listener's own seat being attacked; "attacks one of your
    // opponents" is any other seat (Hissing Miasma, Calculating Lich). Both
    // read the `defender` the declaration stamps on the event (step 2C) and
    // ONLY that: without a stamp — every attack of a two-seat game until 2C
    // lands, every 0.8.x save and scenario — the tail is not read and the
    // clause fires for every attacker it always fired for, byte-identical to
    // the bus before this step. (The one other seat is NOT inferred here: at
    // a pod without a stamp the inference would be wrong, and at two seats
    // it would be an un-named rules change — §0.3.) The head keeps its
    // "you control" qualifier and nothing else; "a creature an opponent
    // controls attacks" is not observed, as before.
    const defender = attackDefenderOf(event);
    if (defender) {
      const tail = (defenderTail || '').trim().toLowerCase();
      if (tail === 'you' && defender !== listenerController) return false;
      // EDHREC cluster 549 — a battle is neither a player nor a planeswalker
      // (CR 310): an attack on one its protector guards is no attack on "you"
      // nor on "a planeswalker you control" (Revenge of Ravens, Tasha's
      // watch), though that protector is its defending player (CR 508.5).
      if (tail === 'you' && attacksBattle(event, state)) return false;
      if (tail && tail !== 'you' && defender === listenerController) return false;
    }
    // 0.7.20 ZC — "one or more creatures attack" is ONE trigger per
    // declaration (CR 508.2, and the reminder text on every such card). The
    // declaration now arrives as a batch of attack events stamped with their
    // position; the batch wording listens to the first only. Before this,
    // attackers were declared one click at a time and the question could not
    // even be asked.
    if (/^whenever\s+one or more/i.test(c) && (event.batchIndex || 0) > 0) return false;
    return true;
  });
};

// Entry replacements ("enters tapped unless …", "as this land enters, …")
// belong to landEntry, and none of them reads "When this land enters". So what
// does is an ordinary trigger on every land: scry, surveil and bounce, Riveteers
// Overlook's "sacrifice it", and Mystic Sanctuary's "When this land enters
// untapped, …", which triggers only if the land did enter untapped.
const missedUntappedEntry = card => !!card.tapped && hasSelfTrigger(card, 'enters(?:\\s+the\\s+battlefield)?\\s+untapped');

// Vanishing/fading (0.2.2 Q1): the mechanic keyword gates upkeep counter
// removal. Vanishing → time counters, fading → fade counters. The sacrifice
// half ("when the last is removed, sacrifice") runs as a stack trigger so the
// player sees it resolve; physical removal happens here so `dies` fires.
// EDHREC cluster 394 — and the bare keyword line whose counters another
// ability puts (Out of Time: "Vanishing (At the beginning of your upkeep, …)").
const VANISH_RE = /\bvanishing\s+(\w+)|(?:^|\n)\s*vanishing\s*(?:\(|\n|$)/i;
const FADE_RE = /\bfading\s+(\w+)/i;

const vanishingSpec = (card) => {
  const text = card.rulesText || '';
  const v = text.match(VANISH_RE);
  if (v) return { counterType: 'time' };
  const f = text.match(FADE_RE);
  if (f) return { counterType: 'fade' };
  return null;
};

/**
 * 0.7.0 P1 — the rung's own answer to "do I own this card's vanishing?", so
 * the coverage report can ask rather than re-derive. `Vanishing 3` is a bare
 * keyword line whose meaning lives entirely in reminder text the compiler
 * strips, so nothing downstream of the compiler can tell that this machine
 * runs it — and it does, both halves, since 0.2.2 Q1.
 */
export const vanishingCounterType = (card) => (card ? vanishingSpec(card)?.counterType : null) || null;

// Deck D — impending's end-step countdown, a tier-1 step like vanishing's
// upkeep one (CR 702.177c: "At the beginning of your end step, remove a time
// counter from it"): one counter off every impending permanent of the step's
// owner that still has any. The last removal is when it becomes a creature
// again, which the statics scan reads off the counters; nothing here changes
// the card beyond the counter.
const removeImpendingCounters = (state, controller) => {
  const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
  let updated = state;
  (updated[fieldKey] || []).forEach(card => {
    if (!card || card.phasedOut || !impendingOf(card)) return;
    const counters = normalizeCounters(card);
    const have = counters.time || 0;
    if (have <= 0) return;
    const next = { ...counters };
    if (have === 1) delete next.time; else next.time = have - 1;
    updated = {
      ...updated,
      [fieldKey]: (updated[fieldKey] || []).map(c => c.instanceId === card.instanceId ? { ...c, counters: next } : c),
      logHistory: [...updated.logHistory, have === 1
        ? `[Impending] Removed the last time counter from "${card.name}" — it is a creature now.`
        : `[Impending] Removed a time counter from "${card.name}" (${have - 1} left).`]
    };
  });
  return updated;
};

// Tier-1 step that runs before the upkeep ladder: pull one counter off every
// vanishing/fading permanent of the active player; the last removal detaches
// the card from the battlefield right away (sacrifice; `dies` event fires).
const removeVanishCounters = (state, controller) => {
  const fieldKey = zoneKey(asSeat(controller, 'ai'), 'Battlefield');
  let updated = state;
  const sacrifices = [];
  const kept = [];
  (updated[fieldKey] || []).forEach(card => {
    const spec = vanishingSpec(card);
    if (!spec) { kept.push(card); return; }
    const counters = normalizeCounters(card);
    const have = counters[spec.counterType] || 0;
    if (have <= 0) { kept.push(card); return; }
    if (have === 1) {
      // Last counter removed → sacrifice (state-based; fires `dies` below)
      const next = { ...counters }; delete next[spec.counterType];
      sacrifices.push({ card: { ...card, counters: next }, counterType: spec.counterType });
      return;
    }
    const next = { ...counters, [spec.counterType]: have - 1 };
    kept.push({ ...card, counters: next });
    updated = {
      ...updated,
      [fieldKey]: (updated[fieldKey] || []).map(c =>
        c.instanceId === card.instanceId ? { ...c, counters: next } : c),
      logHistory: [...updated.logHistory, `[Vanishing] Removed a ${spec.counterType} counter from "${card.name}" (${have - 1} left).`]
    };
  });
  if (sacrifices.length === 0 && kept.length === (updated[fieldKey] || []).length) return updated;
  // Only rebuild the field array from `kept` when a sacrifice occurred —
  // counter decrements already landed via the per-card map above.
  const departing = new Map(sacrifices.map(({card}) => [card.instanceId,card]));
  // Last known values are read after the counter is removed, while every
  // departing permanent and its continuous effects are still on the field.
  const beforeSacrifices = { ...updated, [fieldKey]: (updated[fieldKey] || []).map(c => departing.get(c.instanceId) || c) };
  if (sacrifices.length > 0) {
    updated = { ...updated, [fieldKey]: kept };
  }
  sacrifices.forEach(({ card, counterType }) => {
    const destination=deathDestination(beforeSacrifices,card,controller);
    updated = {
      ...updated,
      logHistory: [...updated.logHistory, `[Vanishing] "${card.name}" has no ${counterType} counters left and is sacrificed.`]
    };
    if (card.isToken) {
      updated.logHistory = [...updated.logHistory, `Token "${card.name}" ceases to exist.`];
    } else {
      const graveKey = zoneKey(ownerOf(card, controller), destination);
      updated[graveKey] = [...(updated[graveKey] || []), destination==='Exile'?deathExileCard(beforeSacrifices,card,controller):card];
    }
    // 0.6.6 L2 — a vanishing permanent left the battlefield whatever its type;
    // only the `dies` half was ever creature-gated, and emitPermanentLeft keeps
    // that gate where it belongs rather than at the call site.
    updated = emitPermanentLeft(updated, card, controller, { beforeBattlefieldState: beforeSacrifices },{toGraveyard:destination==='Graveyard',sacrificed:true}).state;
  });
  return updated;
};

// 0.8.4 S16 fix — "at the beginning of the NEXT end step" is never a
// triggered ability of the permanent that prints it: it is the wording of a
// DELAYED trigger (CR 603.7), created when the spell or ability carrying it
// resolves, about the object that ability named ("Sacrifice it at the
// beginning of the next end step", The Fire Crystal; "Return that card …",
// Flickerwisp; Nezahal's own return). Reading it as the permanent's trigger
// pushed a "The Fire Crystal End Step Trigger" carrying the WHOLE card text
// at every one of its controller's end steps, token or no token — and once
// the engine served the sentence itself (mutations.js sweepAtNextEndStep)
// that phantom asked the enactor to serve it a second time. "The end step"
// with no "next" stays: Ball Lightning's "At the beginning of the end step,
// sacrifice ~" is a printed trigger.
const END_STEP_RE = /at the beginning of (?!(?:the|your) next\b)(your|each|the|enchanted player's)[^.]*?end step/i;

/**
 * 0.7.7 I2 — the end-step scan, with reminder text held at arm's length.
 *
 * Scan-mode events match RAW oracle text, reminders included, and that is
 * usually right: a keyword's reminder is the only place its ability is
 * spelled out. But a reminder describes an ability the permanent has only
 * under that keyword's own condition. Impending's reads "If you cast this
 * spell for its impending cost, it enters with five time counters … At the
 * beginning of your end step, remove a time counter from it" — and this
 * engine cannot yet offer an impending cost, so a normally-cast Overlord of
 * the Balemurk has no time counters and no end-step trigger. It fired anyway,
 * and the enactor ran a real REMOVE_COUNTER three times in one logged game.
 *
 * So: ask the PRINTED ability first. Fall back to the reminder only when the
 * permanent actually carries the counter that reminder counts down — which is
 * both the condition being met and the trigger having something to do.
 */
// EDHREC cluster 391 — a quoted line is another object's ability (Rite of
// the Raging Storm's Lightning Rager: "At the beginning of the end step,
// sacrifice this token."), never a trigger of the permanent printing it.
const unquotedText = text => String(text || '').replace(/["“][^"”]*["”]/g, '""');
const hasEndStepTrigger = (card) => {
  // (An ∞ ability only while its permanent is harnessed: The Mind Stone.)
  const text = unquotedText(infinityGatedText(card.rulesText, card));
  if (!END_STEP_RE.test(text)) return false;
  if (END_STEP_RE.test(stripReminder(text))) return true;
  // Deck D — impending's countdown is the end step's preScan (tier-1, like
  // vanishing's); its reminder must not also stack a trigger for an enactor.
  if (impendingOf(card)) return false;
  const counted = text.match(/remove a(?:n)? ([\w+/\-']+) counter/i);
  if (!counted) return false;
  return (normalizeCounters(card)[counted[1]] || 0) > 0;
};

// EDHREC cluster 61 — a SELF attack trigger whose gate does not hold for this
// declaration (Aurelia's, Godo's and Scourge's "for the first time each
// turn" on a second attack; dethrone at a player without the most life; an
// exerted Combat Celebrant) fires nothing — and must not reach the stack
// UNSTAMPED for the enactor, which is what the self-verb anchor below did
// in the round-3 pods (Aurelia's second attack of the turn). When every
// compiled self attack trigger of the card is a gated one, the compiled
// match with the declaration's payload is the answer; a card that also
// prints an ungated attack trigger keeps the anchors.
const gatedAttackTriggerOff = (card, event, state) => {
  if (!event) return false;
  const attackTriggers = compileAbilities(card).filter(a => a.kind === 'triggered' && a.confidence !== 'unparsed' &&
    /\battacks\b/i.test(a.trigger || '') && triggerEventsOf(a.trigger || '').includes('attack') && triggerScopeOf(a.trigger, card) === 'self');
  if (!attackTriggers.length) return false;
  // EDHREC cluster 236 — and "attacks while saddled" (triggerMatches `whileSaddled`).
  const gated = attackTriggers.filter(a => /\battacks for the first time each turn\b/i.test(a.trigger || '') ||
    a.interveningIf?.kind === 'attackingMostLife' || a.interveningIf?.kind === 'selfNotSuspected' || a.interveningIf?.kind === 'sourceRenowned' || !!a.exertGate || !!a.whileSaddled);
  if (gated.length !== attackTriggers.length) return false;
  return matchTriggeredAbilities(card, 'attack', { controller: event.controller, subjectController: event.controller,
    subject: card, state, ...(event.payload || {}) }).length === 0;
};

// Abilities that move their own card out of a graveyard function there
// (CR 113.6m). Only those clauses observe events from that zone.
const graveyardListeners = (state, side) => (state[zoneKey(side, 'Graveyard')] || []).flatMap(card => {
  const abilities = compileAbilities(card).filter(a => a.kind === 'triggered' && isGraveyardReturnAbility(a));
  return abilities.length ? [{ ...card, rulesText: abilities.map(a => a.raw).join('\n') }] : [];
});

// …and never from the battlefield (Bloodghast, Nether Traitor, Squee): there the
// card is heard without them. What the thing it is attached to does is the
// exception — that is what puts it into the graveyard. Remembered by text.
const HEARD_ON_BOARD = new Map();
const fromYourGraveyard = rememberText(text => /\bfrom your graveyard\b/i.test(text));
const onBoard = card => {
  const text = card.rulesText || '';
  if (!fromYourGraveyard(text)) return card;
  const key = `${card.name}\n${card.typeLine}\n${text}`;
  if (!HEARD_ON_BOARD.has(key)) {
    const away = compileAbilities(card).filter(a => a.kind === 'triggered' && a.raw && isGraveyardReturnAbility(a) && !/\b(?:enchanted|equipped)\b/i.test(a.trigger || '')).map(a => a.raw);
    HEARD_ON_BOARD.set(key, away.length ? text.split('\n').filter(line => !away.some(raw => line.includes(raw))).join('\n') : null);
  }
  const heard = HEARD_ON_BOARD.get(key);
  return heard === null ? card : { ...card, rulesText: heard };
};

// EDHREC cluster 131 — a Ring listener's matching abilities, less the ones
// that return the card from a graveyard when it is on the battlefield
// (Ringwraiths' return functions only in the graveyard, CR 113.6m).
const ringListenerMatches = (listener, side, event, state, eventType) => {
  const onField = (state?.[zoneKey(side, 'Battlefield')] || []).some(c => c.instanceId === listener.instanceId);
  return matchTriggeredAbilities(listener, eventType, {
    controller: side, subjectController: event.controller, subject: null, state, ...(event.payload || {})
  }).some(a => !onField || !isGraveyardReturnAbility(a));
};

// EDHREC cluster 546 — the flip cards' state triggers (CR 603.8): "When you
// have 30 or more life, flip Rune-Tail." and "When this creature has flying,
// flip it." engine/sba.js raises one while its condition holds, the permanent
// can still flip and its trigger is not already on the stack.
export const FLIP_STATE_SUFFIX = '_flip_state';
export const flipStateTrigger = text => {
  const t = String(text || '').trim(), life = /^[Ww]hen you have (\d+|[a-z]+) or more life$/.exec(t);
  const n = life && (/^\d+$/.test(life[1]) ? Number(life[1]) : THRESHOLD_WORDS[life[1].toLowerCase()]);
  if (n) return { kind: 'life', min: n, label: `has ${n} or more life` };
  return /^[Ww]hen this creature has flying$/.test(t) ? { kind: 'keyword', keyword: 'flying', label: 'controls it with flying' } : null;
};
/** What a flip card's "When …, flip …" line watches, or null. */
export const flipStateOf = rememberRules(text => {
  for (const line of text.split('\n')) {
    const head = /^(When [^,]+), flip [^.]+\.$/.exec(line.trim());
    const read = head && flipStateTrigger(head[1]);
    if (read) return read;
  }
  return null;
});

export const NON_OWNER_CONTROL_SUFFIX = '_non_owner_control';
// EDHREC cluster 179 — Dark Depths' state trigger (engine/sba.js).
export const NO_COUNTERS_SUFFIX = '_no_counters';
/** The counter kind a permanent's "When … has no <kind> counters on it" names, or null. */
export const noCountersTriggerType = rememberRules(text => {
  for (const line of text.split('\n')) {
    const m = /^when (?:this (?:creature|permanent|artifact|land|enchantment)|.+?) has no ([\w+/-]+) counters on it,/i.exec(line.trim());
    if (m) return m[1].toLowerCase();
  }
  return null;
});

// EDHREC cluster 445 — Darksteel Reactor's state trigger: "When this
// artifact has twenty or more charge counters on it" (engine/sba.js).
export const COUNTER_THRESHOLD_SUFFIX = '_counter_threshold';
const THRESHOLD_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, hundred: 100 };
/** The printed threshold: how many counters of which kind. */
export const counterThresholdOf = rememberRules(text => {
  for (const line of text.split('\n')) {
    // EDHREC cluster 542 — and "When there are 1,000 or more time counters
    // on The Millennium Calendar" (the number read through its separator).
    const m = /^when (?:this (?:creature|permanent|artifact|land|enchantment)|.+?) has (\d+|[a-z]+) or more ([\w+/-]+) counters on it,/i.exec(line.trim()) ||
      /^when there are (\d[\d,]*|[a-z]+) or more ([\w+/-]+) counters on (?:this (?:creature|permanent|artifact|land|enchantment)|[A-Z][^,]*?),/i.exec(line.trim());
    const n = m && (/^\d[\d,]*$/.test(m[1]) ? Number(m[1].replace(/,/g, '')) : THRESHOLD_WORDS[m[1].toLowerCase()]);
    if (n) return { n, type: m[2].toLowerCase() };
  }
  return null;
});

// EDHREC cluster 501 — Endrek Sahr, Master Breeder's state trigger: "When
// you control seven or more Thrulls" (engine/sba.js raises it).
export const TYPE_THRESHOLD_SUFFIX = '_type_threshold';
/** The printed threshold: how many permanents of which subtype its controller controls. */
export const typeThresholdOf = rememberRules(text => {
  for (const line of text.split('\n')) {
    const m = /^[Ww]hen you control (\d+|[a-z]+) or more ([A-Z][a-z]+?)s,/.exec(line.trim());
    const n = m && (/^\d+$/.test(m[1]) ? Number(m[1]) : THRESHOLD_WORDS[m[1].toLowerCase()]);
    if (n) return { n, subtype: m[2] };
  }
  return null;
});

// EDHREC cluster 535 — "When you control no Islands, sacrifice this
// creature." (Dandân, Pirate Ship, Seasinger): a state trigger (CR 603.8)
// engine/sba.js raises while its controller controls none and it is not
// already on the stack. What is counted: a basic land type, "snow lands",
// "lands", "artifacts", "enchantments".
export const CONTROL_NONE_SUFFIX = '_control_none';
const CONTROL_NONE_RE = /^[Ww]hen you control no (Plains|Islands|Swamps|Mountains|Forests|snow lands|lands|artifacts|enchantments)$/;
export const controlNoneTrigger = text => { const m = CONTROL_NONE_RE.exec(String(text || '').trim());
  if (!m) return null;
  const what = m[1].toLowerCase();
  return what === 'snow lands' ? { words: ['snow', 'land'], label: 'snow lands' } : ['lands', 'artifacts', 'enchantments'].includes(what) ? { words: [what.slice(0, -1)], label: what }
    : { words: ['land', what === 'plains' ? 'plains' : what.slice(0, -1)], label: m[1] };
};
/** What a permanent's "When you control no …," line counts, or null. */
export const controlNoneOf = rememberRules(text => {
  for (const line of text.split('\n')) {
    const head = /^(When you control no [^,]+),/.exec(line.trim());
    const read = head && controlNoneTrigger(head[1]);
    if (read) return read;
  }
  return null;
});
/** Is one of these state triggers printed in this text? Asked first, of every permanent. */
export const printsStateTrigger = text => STATE_TRIGGERS.some(of => of({ rulesText: text }));
const STATE_TRIGGERS = [noCountersTriggerType, counterThresholdOf, typeThresholdOf, controlNoneOf, flipStateOf];

export const EVENT_CATALOG = {
  // EDHREC cluster 131 — "Whenever the Ring tempts you" (Nazgûl, Ringwraiths)
  // and "Whenever you choose a creature as your Ring-bearer" (Call of the Ring).
  ringTempts: {
    mode:'observed', forceStack:true,
    patterns:[/^when(?:ever)? the ring tempts you/i],
    observes:(listener,side,event,state)=>ringListenerMatches(listener,side,event,state,'ringTempts'),
    idSuffix:'_ring_tempts',
    stackName:card=>`${card.name} Ring Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')} Ring trigger(s) pushed onto the Stack.`
  },
  ringBearerChosen: {
    mode:'observed', forceStack:true,
    patterns:[/^whenever you choose a creature as your ring-bearer/i],
    observes:(listener,side,event,state)=>ringListenerMatches(listener,side,event,state,'ringBearerChosen'),
    idSuffix:'_ring_bearer',
    stackName:card=>`${card.name} Ring-bearer Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')} Ring-bearer trigger(s) pushed onto the Stack.`
  },
  librarySearched: {
    mode:'observed', forceStack:true,
    patterns:[/^whenever (?:an opponent|a player|you) searches? (?:their|your) library/i],
    observes:(listener,side,event,state)=>matchTriggeredAbilities(listener,'librarySearched',{
      controller:side,subjectController:event.controller,subject:null,state}).length>0,
    idSuffix:'_library_searched',
    stackName:card=>`${card.name} Library Search Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')} library-search trigger(s) pushed onto the Stack.`
  },
  // EDHREC cluster 249 — explore (engine/explore.js): "Whenever a creature
  // you control explores" (Wildgrowth Walker, Lurking Chupacabra), "…
  // explores a land card" (Nicanzil). Payload `{ land }`.
  explored: {
    mode:'observed',checkSubject:true,
    selfMatches:(card,event,state)=>matchTriggeredAbilities(card,'explored',{
      controller:event?.controller,subjectController:event?.controller,subject:card,...event?.payload,state}).length>0,
    observes:(listener,side,event,state)=>matchTriggeredAbilities(listener,'explored',{
      controller:side,subjectController:event.controller,subject:event.subject,...event.payload,state}).length>0,
    patterns:[/whenever (?:a|another) creature you control explores/i,/whenever this creature explores/i],
    idSuffix:'_explore_trigger',stackName:card=>`${card.name} Explore Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Explore] ${names.join(', ')} trigger(s) pushed onto the Stack.`
  },
  exploited: {
    mode:'observed',checkSubject:true,forceStack:true,
    selfMatches:(card,event,state)=>matchTriggeredAbilities(card,'exploited',{
      controller:event?.controller,subjectController:event?.controller,subject:card,state
    }).length>0,
    observes:()=>false,
    idSuffix:'_exploit_payoff',stackName:card=>`${card.name} Exploit Payoff`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')} triggers after exploiting a creature.`
  },
  becameTarget: {
    mode:'observed',checkSubject:true,forceStack:true,
    selfMatches:(card,event,state)=>matchTriggeredAbilities(card,'becameTarget',{
      controller:event?.controller,subjectController:event?.controller,subject:event?.subject || card,...event?.payload,state
    }).length>0,
    observes:(card,side,event,state)=>matchTriggeredAbilities(card,'becameTarget',{
      controller:side,subjectController:event.controller,subject:event.subject,...event.payload,state
    }).length>0,
    idSuffix:'_target_trigger',stackName:card=>`${card.name} Target Trigger`,fallbackRules:card=>card.rulesText,
    stackLog:(names,event)=>`[Trigger] "${event.subject?.name}" becomes a target — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 125 — "Whenever this creature blocks" (Giggling
  // Skitterspike's compound): one event per blocker when blocks are finished
  // (combatDeclarations.js), matched on the blocker's own abilities.
  block: {
    mode:'observed',checkSubject:true,forceStack:true,
    selfMatches:(card,event,state)=>matchTriggeredAbilities(card,'block',{
      controller:event?.controller,subjectController:event?.controller,subject:event?.subject || card,state,...(event?.payload||{})
    }).length>0,
    // EDHREC cluster 252 — the attacker it blocks observes it: flanking, and
    // "whenever this creature becomes blocked by a creature".
    observes:(card,side,event,state)=>!!event?.payload?.attackerId&&
      (card.instanceId===event.payload.attackerId||compileAbilities(card).some(a=>/\bblocks\b|\bbecomes blocked by\b/i.test(a.trigger||'')&&triggerScopeOf(a.trigger,card)!=='self'))&&
      matchTriggeredAbilities(card,'block',{controller:side,subjectController:event.controller,subject:event.subject,state,...(event.payload||{})}).length>0,
    idSuffix:'_block_trigger',stackName:card=>`${card.name} Block Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:(names,event)=>`[Trigger] "${event.subject?.name}" blocks — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // The same block from the blocker's side, for "blocks or becomes blocked by
  // a creature …, that creature …": the subject is the attacker it met.
  blocksThat: {
    mode:'observed',checkSubject:false,forceStack:true,
    observes:(card,side,event,state)=>!!event?.payload?.blockerId&&
      matchTriggeredAbilities(card,'blocksThat',{controller:side,subjectController:event.controller,subject:event.subject,state,...(event.payload||{})}).length>0,
    idSuffix:'_block_trigger',stackName:card=>`${card.name} Block Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:(names,event)=>`[Trigger] "${event.subject?.name}" is blocked — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  becomesBlocked: {
    mode:'observed',checkSubject:true,forceStack:true,
    selfMatches:(card,event,state)=>matchTriggeredAbilities(card,'becomesBlocked',{
      controller:event?.controller,subjectController:event?.controller,subject:event?.subject || card,state
    }).length>0,
    observes:(card,side,event,state)=>matchTriggeredAbilities(card,'becomesBlocked',{
      controller:side,subjectController:event.controller,subject:event.subject,state
    }).length>0,
    idSuffix:'_blocked_trigger',stackName:card=>`${card.name} Blocked Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:(names,event)=>`[Trigger] "${event.subject?.name}" becomes blocked — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  milled: {
    mode:'observed',forceStack:true,
    observes:(card,side,event)=>matchTriggeredAbilities(card,'milled',{
      controller:side,subjectController:event.controller,...event.payload
    }).length>0,
    idSuffix:'_mill_trigger',stackName:card=>`${card.name} Mill Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')} trigger(s) go on the Stack after milling creature cards.`
  },
  playerAttack: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'playerAttack', {
      state, controller: side, subjectController: event.controller, ...event.payload
    }).length > 0,
    idSuffix: '_player_attack_trigger',
    stackName: card => `${card.name} Attack Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: names => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack for a player being attacked.`
  },
  // EDHREC cluster 61 — "Whenever you attack" (Karlach): once per declaration,
  // by the attacking seat; declareAttackers emits it after the per-creature
  // attack events and before the per-defender playerAttack ones.
  attackDeclared: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'attackDeclared', {
      state, controller: side, subjectController: event.controller, ...event.payload
    }).length > 0,
    idSuffix: '_attack_declared_trigger',
    stackName: card => `${card.name} Attack Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${labelFor(event.controller)} attacks — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 168 — one or more cards left a graveyard (applyMutations'
  // outermost batch, or a spell cast from it): the graveyard's owner's
  // permanents listen (Teval, Insidious Roots).
  // EDHREC cluster 409 — the batch forms of entering and leaving
  // (battlefieldBatch.js): "Whenever one or more artifacts you control enter"
  // (Ingenious Artillerist), "… leave the battlefield without dying" (Dour
  // Port-Mage). One event per controller per batch; the payload lists the
  // permanents, and the matcher counts the ones its qualifier names.
  enteredBatch: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'enteredBatch', {
      state, controller: side, subjectController: event.controller, ...event.payload
    }).length > 0,
    idSuffix: '_entered_batch_trigger',
    stackName: card => `${card.name} Entry Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${(event.payload?.entered || []).length} permanent(s) enter under ${labelFor(event.controller)}'s control — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  leftBatch: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'leftBatch', {
      state, controller: side, subjectController: event.controller, ...event.payload
    }).length > 0,
    idSuffix: '_left_batch_trigger',
    stackName: card => `${card.name} ${compileAbilities(card).some(a => triggerEventsOf(a.trigger || '').includes('leftBatch') && /\bdies?\b/i.test(a.trigger)) ? 'Death' : 'Departure'} Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${(event.payload?.left || []).length} permanent(s) leave ${labelFor(event.controller)}'s battlefield — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  graveyardLeft: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'graveyardLeft', {
      state, controller: side, subjectController: event.controller, ...event.payload
    }).length > 0,
    idSuffix: '_graveyard_left_trigger',
    stackName: card => `${card.name} Graveyard Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] cards leave ${labelFor(event.controller)}'s graveyard — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  graveyardCardArrived: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'graveyardCardArrived', {
      state, controller: side, subjectController: event.controller, subject: event.subject, ...event.payload
    }).length > 0,
    idSuffix: '_graveyard_card_trigger',
    stackName: card => `${card.name} Graveyard Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" is put into ${labelFor(event.controller)}'s graveyard — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  graveyardCardLeft: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'graveyardCardLeft', {
      state, controller: side, subjectController: event.controller, subject: event.subject, ...event.payload
    }).length > 0,
    idSuffix: '_graveyard_card_trigger',
    stackName: card => `${card.name} Graveyard Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" leaves ${labelFor(event.controller)}'s graveyard — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  lifeLost: {
    mode: 'observed', forceStack: true,
    // EDHREC cluster 141 — with the state: a once-per-turn spent and a turn
    // qualifier ("during your turn") are read off it.
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'lifeLost', {
      controller: side, subjectController: event.controller, state, ...event.payload
    }).length > 0,
    idSuffix: '_life_lost', stackName: card => `${card.name} Life Loss Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${labelFor(event.controller)} loses ${event.payload.lifeLost} life — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC — "whenever you gain life" (Sanguine Bond, Vito, Enduring Tenacity,
  // Ajani's Pridemate) and "whenever an opponent gains life": lifeLost's
  // mirror. Emitted by the same three life writers — the CHANGE_LIFE
  // applier, the lifelink hit writer and the combat ledger — AFTER the
  // prohibition and the doubling have had their say, so the payload's
  // `lifeGained` is the amount that actually landed (a forbidden gain
  // emits nothing). Uses the stack for the reason lifeLost does: Sanguine
  // Bond + Exquisite Blood is a loop the table has to be able to watch.
  // EDHREC cluster 279 — damage to the listener's controller was prevented
  // (Selfless Squire's "put that many +1/+1 counters on this creature").
  damagePrevented: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => side === event.controller && matchTriggeredAbilities(card, 'damagePrevented', {
      controller: side, subjectController: event.controller, state, ...event.payload
    }).length > 0,
    idSuffix: '_damage_prevented', stackName: card => `${card.name} Prevention Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${event.payload.amount} damage to ${labelFor(event.controller)} is prevented — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  lifeGained: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'lifeGained', {
      controller: side, subjectController: event.controller, state, ...event.payload
    }).length > 0,
    idSuffix: '_life_gained', stackName: card => `${card.name} Life Gain Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${labelFor(event.controller)} gains ${event.payload.lifeGained} life — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  damageReceived: {
    mode: 'observed', checkSubject: true, forceStack: true,
    // EDHREC cluster 141 (review) — with the seat and the state, so the turn
    // qualifier and the "to you" recipient read as the bus reads them.
    selfMatches: (card, event, state) => matchTriggeredAbilities(card, 'damageReceived', {
      controller: event?.controller, subjectController: event?.controller, subject: card, state, ...event?.payload }).length > 0,
    // EDHREC cluster 141 — any listener whose trigger the hit satisfies, not
    // only an attachment on the subject: "whenever a creature is dealt
    // damage" (Repercussion), "a Dragon you control" (Wrathful Red Dragon).
    // The subject's own "this creature" is the self half above; scope keeps
    // a host trigger on its host.
    observes: (card, side, event, state) =>
      matchTriggeredAbilities(card, 'damageReceived', { controller: side, subjectController: event.controller, subject: event.subject, state, ...event.payload }).length > 0,
    idSuffix: '_damage_received', stackName: card => `${card.name} Damage Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: names => `[Trigger] ${names.join(', ')} damage trigger(s) go on the Stack.`
  },
  damageDealt: {
    mode: 'observed', checkSubject: true, forceStack: true,
    selfMatches: (card, event, state) => matchTriggeredAbilities(card, 'damageDealt', {
      controller: event?.controller, subjectController: event?.controller, subject: card, state, ...event?.payload }).length > 0,
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'damageDealt', {
      controller: side, subjectController: event.controller, subject: event.subject, state, ...event.payload
    }).length > 0,
    idSuffix: '_damage_dealt', stackName: card => `${card.name} Damage Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: names => `[Trigger] ${names.join(', ')} damage trigger(s) go on the Stack.`
  },
  etb: {
    // 0.6.0 E7b — 'observed', not 'subject': "whenever ANOTHER creature
    // enters" listeners (Terror of the Peaks) never fired at all under
    // subject mode, because only the entering card itself was consulted.
    // The self half is unchanged (checkSubject + selfMatches is the same
    // ladder subject mode ran).
    mode: 'observed',
    checkSubject: true,
    selfMatches: (card, event, state) => (hasSelfEtbTrigger(card) && !missedUntappedEntry(card)) ||
      matchTriggeredAbilities(card, 'etb', { controller: event?.controller, subjectController: event?.controller, subject: card, state, ...event?.payload })
        // EDHREC cluster 171 — living weapon / For Mirrodin!: a keyword's own entry trigger.
        // EDHREC cluster 233 — ravenous's reminder says "when it enters".
        // EDHREC cluster 240 — a permanent's gift ("If you do, when it enters, …").
        .some(a => entryAttachmentShape(a) || a.keyword==='exploit' || a.keyword==='living weapon' || a.keyword==='for mirrodin' || a.keyword==='job select' || a.keyword==='ravenous' || a.keyword==='gift' ||
          // EDHREC cluster 538 — champion's entry half (engine/champion.js).
          a.effects?.[0]?.kind==='champion' ||
          // EDHREC cluster 550 — "Partner with"'s entry search, whose reminder a planeswalker's text words as "this permanent".
          a.keyword==='partnerWith' ||
          // EDHREC cluster 223 — soulbond's reminder says "when either of them enters".
          (a.keyword==='soulbond' && a.effects?.[0]?.mode==='self') || a.entrySelfOrType || a.entrySelfOrTypeAny || a.entrySelfOrCardType || a.artifactCreatureEntry || a.opponentOwnedEntry || a.entersFromGraveyard ||
          // EDHREC cluster 547 — "Whenever Grist or another creature you control enters, if it entered from your graveyard …": its own entry too.
          a.interveningIf?.kind==='subjectFromYourGraveyard'),
    observes: observesEtb,
    idSuffix: '_trigger',
    stackName: (card) => `${card.name} ETB Trigger`,
    fallbackRules: (card, event) =>
      event?.subject && event.subject.instanceId !== card.instanceId
        ? `"${event.subject.name}" entered the battlefield. Triggered ability of ${card.name}: ${card.rulesText}`
        : `Enters the battlefield ability of ${card.name}.`,
    stackLog: (names, event) => names[0] === event?.subject?.name
      ? `[Trigger] "${names[0]}" Enters the Battlefield! Pushing its ETB ability onto the Stack.`
      : `[Trigger] "${event?.subject?.name}" enters — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // Only the Saga receiving lore counters listens. The payload's previous
  // total and the subject's current total identify the crossed chapters;
  // Read Ahead restricts them on the Saga's entry turn.
  sagaChapter: {
    forceStack: true,
    mode: 'subject',
    // `matches`, not `patterns`: the dispatch tests the CARD's printed text, and
    // the trigger phrase the compiler writes for a chapter ("a lore counter is
    // put on this Saga") is synthetic — it appears on no card, so a pattern
    // could never match and nothing fired. Being a Saga IS the condition: the
    // set of cards with chapter abilities is exactly the set of Sagas.
    matches: (card) => isSaga(card),
    patterns: [/a lore counter is put on this saga/i],
    idSuffix: '_chapter',
    stackName: (card) => `${card.name} Chapter`,
    fallbackRules: (card) => card.rulesText || `Chapter ability of ${card.name}.`,
    stackLog: (names) => `[Saga] ${names.map(n => `"${n}"`).join(', ')} chapter ability goes on the Stack.`
  },
  // EDHREC cluster 178 — a spell countered (Baral): the COUNTER's controller
  // is the event's; the countered spell is its subject.
  spellCountered: {
    mode:'observed',forceStack:true,checkSubject:false,
    observes:(card,controller,event,state)=>matchTriggeredAbilities(card,'spellCountered',{controller,subjectController:event.controller,subject:event.subject,state}).length>0,
    patterns:[/whenever a spell or ability you control counters a spell/i],
    idSuffix:'_countered_trigger',
    stackName:card=>`${card.name} Counter Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.map(n=>`"${n}"`).join(', ')} trigger(s) after a spell is countered.`
  },
  landPlayed: {
    mode:'observed',forceStack:true,checkSubject:false,
    observes:(card,controller,event,state)=>matchTriggeredAbilities(card,'landPlayed',{controller,subjectController:event.controller,subject:event.subject,state,...event.payload}).length>0,
    patterns:[/whenever (?:an opponent|a player|you) plays? a land/i,/when(?:ever)? you play another land/i],
    idSuffix:'_land_played_trigger',
    stackName:card=>`${card.name} Land Played Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.map(n=>`"${n}"`).join(', ')} land-play trigger(s) pushed onto the Stack.`
  },
  landfall: {
    mode: 'scan',
    patterns: [/landfall/i,/whenever (?:a land|this land or another land) you control enters/i,/\bor a land you control enters\b/i],
    idSuffix: '_landfall_trigger',
    stackName: (card) => `${card.name} Landfall Trigger`,
    fallbackRules: (card) => `Landfall ability of ${card.name}.`,
    stackLog: (names) => `[Landfall] ${names.map(n => `"${n}"`).join(', ')} landfall trigger(s) pushed onto the Stack.`
  },
  // 0.6.2 audit — four events the orphaned-trigger sweep found missing. Each
  // is one CATALOG row plus one emission point, the contract this file states
  // at the top, and each unlocks abilities that were already compiled and
  // already emitting and simply had nothing to fire them.

  // "Whenever you draw a card" (Chasm Skulker, Psychosis Crawler) AND
  // "whenever an opponent draws a card" (Scrawling Crawler, Mind's Eye).
  //
  // 0.7.12 Z2 — this was 'scan' with a "whenever YOU draw a card" pattern, on
  // the stated reasoning that "no printed card watches an opponent draw in this
  // corpus". That was a population claim, and the population moved: the user's
  // own deck put Scrawling Crawler on the table and the project's own test
  // corpus has held Mind's Eye since 0.6.x. Both gates were fatal on their own —
  // the pattern never matched the wording, and a 'scan' row consults only the
  // DRAWER's battlefield, where an opponent's permanent by definition is not.
  //
  // Measured in the reported game: the player drew NINE times while Scrawling
  // Crawler was on the AI's battlefield and lost no life for any of them. The
  // clause did not fall through to the enactor either — it fell off the ladder
  // entirely, with no log line. Silence is only the safe answer when the next
  // rung gets the clause.
  // 0.7.6 V1 — cards put into EXILE from a library or graveyard (Laelia's
  // payoff half). 'scan': the clause says "from YOUR library and/or YOUR
  // graveyard", so the side whose cards were exiled is the side whose
  // permanents listen — exactly the draw row's reasoning below. Emitted
  // once per batch at the appliers that move cards there (EXILE_TOP,
  // EXILE_ZONE, and a MOVE_CARD into exile), never per card: "one or more"
  // is one trigger. 32 corpus cards can emit it; Laelia is the only card
  // that listens, which is precisely why it belongs at the choke points and
  // not on her own rung — her counter must answer Osgir's activation too.
  cardsExiled: {
    mode: 'scan',forceStack:true,
    patterns: [/whenever one or more cards? (?:are|is) put into exile/i],
    idSuffix: '_cards_exiled_trigger',
    stackName: (card) => `${card.name} Exile Trigger`,
    fallbackRules: (card) => `Exile-watching ability of ${card.name}.`,
    stackLog: (names) => `[Exile] ${names.map(n => `"${n}"`).join(', ')} trigger(s) pushed onto the Stack.`
  },
  draw: {
    mode: 'observed',
    // EDHREC cluster 239 — and Wiretapping's first draw of its controller's draw step.
    // EDHREC cluster 547 — and "When you draw your third card in a turn" (Tamiyo, Inquisitive Student).
    patterns: [/whenever (?:you|an opponent|each opponent|a player|another player) draws? (?:a card|their second card each turn|their second card during their turn|your (?:second|third|fourth|fifth) card each turn|your first card during each of your draw steps)/i,
      /\bwhen you draw your (?:second|third|fourth|fifth) card in a turn\b/i],
    observes: observesDraw,
    idSuffix: '_draw',
    stackName: (card) => `${card.name} Draw Trigger`,
    fallbackRules: (card) => card.rulesText || `draw trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} draw trigger(s) pushed onto the Stack.`
  },

  // "Whenever an opponent discards a card" (Nath) and "whenever YOU discard a
  // creature card" (Wharf Infiltrator) are the same event seen from opposite
  // sides, so this is 'observed': both battlefields listen and each ability's
  // own scope decides. The discarded CARD is the subject, which is what makes
  // "a creature card" a real restriction rather than a decoration.
  discard: {
    mode: 'observed',
    // "When you discard this card" (Titanbones, Bartered Cow) is heard by the card itself, from wherever it went (CR 113.6k).
    checkSubject: true,
    selfMatches: card => compileAbilities(card).some(a => a.kind === 'triggered' && !a.unreadTrigger && /\bwhen you discard this card$/i.test(a.trigger || '')),
    patterns: [/whenever (?:you|an opponent|each opponent) (?:cycles? or )?discards?/i],
    observes: observesDiscard,
    idSuffix: '_discard',
    stackName: (card) => `${card.name} Discard Trigger`,
    fallbackRules: (card) => card.rulesText || `discard trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} discard trigger(s) pushed onto the Stack.`
  },

  // "Whenever you play a card from exile" — Prosper's Pact Boon, and the
  // whole Treasure plan of the Planar Portal deck. 0.6.0 E12a and 0.6.2 G1
  // built the playing-from-exile; nothing was watching it happen.
  playFromExile: {
    mode: 'scan',
    patterns: [/whenever you (?:play|cast) a card from exile/i],
    idSuffix: '_exilePlay',
    stackName: (card) => `${card.name} Exile-Play Trigger`,
    fallbackRules: (card) => card.rulesText || `exile-play trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} exile-play trigger(s) pushed onto the Stack.`
  },

  // "Whenever one or more tokens you control enter" (Marneus Calgar). Tokens
  // do not go through enterBattlefield — CREATE_TOKEN inserts them directly —
  // so no etb event has ever fired for one. This is the first.
  // 0.7.19 — the card was CYCLED (its cycling/typecycling ability was
  // activated and its discard-self cost paid). One catalog row plus one
  // emission point, the contract this file states at the top.
  //
  // 'subject': only the cycled card listens. No printed cycle trigger watches
  // anyone ELSE cycle, and by the time this fires the card is already in the
  // graveyard — so a battlefield scan would find nothing and an 'observed' row
  // would walk two battlefields to reach a card on neither. The subject path
  // works off the event's card rather than a field, exactly as `dies` does.
  // EDHREC cluster 238 — "Whenever you collect evidence" (engine/evidence.js).
  collectEvidence: {
    mode: 'observed', forceStack: true, patterns: [/whenever you collect evidence/i],
    observes: (card, side, event) => side === event.controller && /whenever you collect evidence/i.test(card.rulesText || ''),
    idSuffix: '_evidence_trigger', stackName: card => `${card.name} Evidence Trigger`,
    fallbackRules: card => card.rulesText, stackLog: names => `[Evidence] ${names.join(', ')} trigger(s) pushed onto the Stack.`
  },
  boasted: {
    mode: 'observed', forceStack: true, patterns: [/whenever you activate a boast ability/i],
    observes: (card, side, event) => side === event.controller && /whenever you activate a boast ability/i.test(card.rulesText || ''),
    idSuffix: '_boast_trigger', stackName: card => `${card.name} Boast Trigger`,
    fallbackRules: card => card.rulesText, stackLog: names => `[Boast] ${names.join(', ')} trigger(s) pushed onto the Stack.`
  },
  // EDHREC cluster 355 — an activated ability that isn't a mana ability
  // (emitActivatedAbility): whose, of what, and which keyword, read by the
  // matcher (abilityTriggers.js activationTriggerOf).
  abilityActivated: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => !!event && matchTriggeredAbilities(card, 'abilityActivated', { controller: side, subjectController: event.controller, subject: event.subject, state, ...event.payload }).length > 0,
    patterns: [/whenever (?:you|an opponent|a player) activates? (?:an ability of|a [a-z]+ ability)/i],
    idSuffix: '_activation_trigger', stackName: card => `${card.name} Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" has an ability activated — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  cycle: {
    mode: 'subject',
    patterns: [/when(?:ever)? you cycle this card/i],
    idSuffix: '_cycle_trigger',
    stackName: (card) => `${card.name} Cycle Trigger`,
    fallbackRules: (card) => card.rulesText || `Cycle trigger of ${card.name}.`,
    stackLog: (names) => `[Cycle] ${names.map(n => `"${n}"`).join(', ')} trigger(s) pushed onto the Stack.`
  },
  // EDHREC cluster 108 — OBSERVED now (it was subject-only): the permanent the
  // counters landed on still fires its own "whenever one or more +1/+1
  // counters are put on this creature" (and Midnight Clock's "when the
  // twelfth hour counter is put on this artifact"), and an observer on the
  // same side fires for counters its controller put on a creature it
  // controls (Terrasymbiosis). The payload carries the kind, the amount, the
  // total after placement and the seat whose batch placed them.
  countersPlaced: {
    mode:'observed',forceStack:true,checkSubject:true,
    patterns:[/whenever one or more \+1\/\+1 counters are put on this creature/i,/whenever you put one or more \+1\/\+1 counters on this creature/i,/whenever you put one or more \+1\/\+1 counters on a creature you control/i,/whenever one or more \+1\/\+1 counters are put on a (?:creature|permanent) you control/i,/when the \w+ [\w+/-]+ counter is put on this \w+/i,/whenever you put one or more counters on a creature you don'?t control/i,/whenever (?:a counter is|one or more counters are) put on a creature you control/i,/whenever you put one or more (?:-1\/-1 )?counters on a creature(?![\w ])/i,/whenever a -1\/-1 counter is put on a creature/i,/whenever one or more \+1\/\+1 counters are put on another (?:non-[a-z]+ )?creature you control/i],
    selfMatches:(card,event,state)=>!event ? /counters? (?:are|is) put on this/i.test(card.rulesText||'')
      : matchTriggeredAbilities(card,'countersPlaced',{controller:event.controller,subjectController:event.controller,subject:card,state,...(event.payload||{})}).length>0,
    observes:(card,controller,event,state)=>matchTriggeredAbilities(card,'countersPlaced',{controller,subjectController:event?.controller,subject:event?.subject,state,...(event?.payload||{})}).length>0,
    idSuffix:'_counters_placed',stackName:card=>`${card.name} Counter Trigger`,fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')} trigger(s) after counters are placed.`
  },
  // EDHREC cluster 429 — counters put on a player (All Will Be One): every
  // seat's permanents hear it; the matcher reads who put them.
  playerCountersPlaced: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'playerCountersPlaced', {
      state, controller: side, subjectController: event.controller, ...(event.payload || {})
    }).length > 0,
    idSuffix: '_player_counters', stackName: card => `${card.name} Counter Trigger`, fallbackRules: card => card.rulesText,
    stackLog: names => `[Trigger] ${names.join(', ')} trigger(s) after counters are put on a player.`
  },
  // EDHREC cluster 378 — a scry or a surveil (not an explore's look) and a
  // proliferate, by the seat that did it: its own permanents listen.
  lookedTop: {
    mode: 'scan', forceStack: true,
    patterns: [/whenever you (?:scry or surveil|scry|surveil)\b/i],
    idSuffix: '_looked_top', stackName: card => `${card.name} Scry Trigger`, fallbackRules: card => card.rulesText,
    stackLog: names => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} trigger(s) after a scry or surveil.`
  },
  // EDHREC cluster 542 — "Whenever you untap one or more permanents during
  // your untap step" (The Millennium Calendar): raised once as the upkeep
  // begins, with the number the step untapped (untap.js `untapStepUntaps`).
  untapStepUntaps: {
    mode: 'scan', forceStack: true,
    patterns: [/whenever you untap one or more permanents during your untap step\b/i],
    idSuffix: '_untap_step', stackName: card => `${card.name} Untap Trigger`, fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} trigger(s) — ${event.payload?.count ?? 'some'} permanent(s) untapped during the untap step.`
  },
  proliferated: {
    mode: 'scan', forceStack: true,
    patterns: [/whenever you proliferate\b/i],
    idSuffix: '_proliferated', stackName: card => `${card.name} Proliferate Trigger`, fallbackRules: card => card.rulesText,
    stackLog: names => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} trigger(s) after a proliferate.`
  },
  sacrificed: {
    mode:'observed',forceStack:true,checkSubject:true,
    // EDHREC cluster 548 — and "When you sacrifice a Clue" (Daring Sleuth).
    patterns:[/whenever (?:you|a player|an opponent) sacrifices? (?:a|an) (?:permanent|token|Clue)/i,/whenever you create or sacrifice a token/i,/whenever an opponent sacrifices a nontoken permanent or discards a permanent card/i,/when you sacrifice (?:a|an) (?:Clue|Food|Treasure|Blood)\b/i],
    // EDHREC cluster 547 — and "When you sacrifice this creature" (Biolume Egg), which the same "when you sacrifice" matches.
    selfMatches:(card,event)=>!event ? /when(?:ever)? (?:you|a player|an opponent) sacrifices?|whenever you create or sacrifice/i.test(card.rulesText||'')
      : matchTriggeredAbilities(card,'sacrificed',{controller:event.controller,subjectController:event.controller,subject:card}).length>0,
    observes:(card,controller,event)=>matchTriggeredAbilities(card,'sacrificed',{controller,subjectController:event?.controller,subject:event?.subject}).length>0,
    idSuffix:'_sacrificed',stackName:card=>`${card.name} Sacrifice Trigger`,fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')} trigger(s) after a sacrifice.`
  },
  tokenCreated: {
    mode:'observed',forceStack:true,checkSubject:true,
    // EDHREC cluster 548 — and a token of one subtype ("Whenever you create a Blood token", Voldaren Bloodcaster).
    patterns:[/whenever you create(?: or sacrifice)? a token/i,/whenever you create one or more creature tokens/i,/whenever you create (?:a|an) (?:Clue|Food|Treasure|Blood) token/i],
    selfMatches:(card,event)=>!event ? /whenever you create(?: or sacrifice)? (?:a|an) (?:(?:Clue|Food|Treasure|Blood) )?token/i.test(card.rulesText||'')
      : matchTriggeredAbilities(card,'tokenCreated',{controller:event.controller,subjectController:event.controller,subject:card,...(event.payload||{})}).length>0,
    // EDHREC cluster 378 — with the payload (the batch's first creature token).
    // EDHREC cluster 548 — and the board, for an intervening "if" that counts it (Voldaren Bloodcaster's five Blood tokens).
    observes:(card,controller,event,state)=>matchTriggeredAbilities(card,'tokenCreated',{state,controller,subjectController:event?.controller,subject:event?.subject,...(event?.payload||{})}).length>0,
    idSuffix:'_token_created',stackName:card=>`${card.name} Creation Trigger`,fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')} trigger(s) after a token is created.`
  },
  // EDHREC cluster 422 — observed on every seat: "tokens your opponents
  // control" listens on the other side of the table (Kambal, Profiteering
  // Mayor); the matcher reads whose tokens the trigger names.
  tokenEnters: {
    mode: 'observed',
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'tokenEnters', {
      state, controller: side, subjectController: event.controller, subject: event.subject, ...(event.payload || {})
    }).length > 0,
    idSuffix: '_tokens',
    stackName: (card) => `${card.name} Token Trigger`,
    fallbackRules: (card) => card.rulesText || `token trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} token trigger(s) pushed onto the Stack.`
  },

  // 0.6.2 audit — "whenever one or more creatures you control deal combat
  // damage to a player" (Grim Hireling, Grazilaxx). The bus already had
  // `combatDamageToPlayer`, but it is SUBJECT-scoped: it fires once per
  // attacking creature and the listener is asked about that creature. These
  // two ask about the BATCH — one trigger however many attackers connected —
  // and no amount of per-creature firing produces that.
  //
  // 'scan': the attacking player's own permanents listen. No printed card in
  // this corpus watches an opponent's batch, and inventing that scope would
  // guess.
  // EDHREC cluster 386 — "… to one or more players" (Contaminant Grafter):
  // one trigger for the attacking seat's whole combat damage step.
  combatDamageBatchAll: {
    mode: 'scan',
    patterns: [/whenever one or more[^,]*\bdeal combat damage to one or more players/i],
    idSuffix: '_combatBatchAll',
    stackName: (card) => `${card.name} Combat Trigger`,
    fallbackRules: (card) => card.rulesText || `combat-damage trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} combat-damage trigger(s) pushed onto the Stack.`
  },
  // EDHREC cluster 558 — the defender's side of the same batch: "Whenever one
  // or more creatures an opponent controls deal combat damage to you"
  // (Norn's Decree). Observed on every seat; the matcher takes the defender's
  // own permanents, and the attacking seat is the event's controller.
  combatDamagedYou: {
    mode: 'observed',
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'combatDamagedYou', {
      state, controller: side, subjectController: event.controller, ...(event.payload || {})
    }).length > 0,
    idSuffix: '_combatDamagedYou',
    stackName: (card) => `${card.name} Combat Trigger`,
    fallbackRules: (card) => card.rulesText || `combat-damage trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} combat-damage trigger(s) pushed onto the Stack.`
  },
  combatDamageBatch: {
    mode: 'scan',
    patterns: [/whenever one or more[^,]*\bdeal combat damage to a player/i],
    idSuffix: '_combatBatch',
    stackName: (card) => `${card.name} Combat Trigger`,
    fallbackRules: (card) => card.rulesText || `combat-damage trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} combat-damage trigger(s) pushed onto the Stack.`
  },

  // 0.6.2 G3 — a die was rolled. 'scan': the ROLLER's battlefield listens,
  // because every printed wording is "whenever YOU roll" — there is no subject
  // card (the roll is an event, not a permanent) and no opponent form to
  // observe. Vrondiss and Barbarian Class are the two in the corpus.
  // EDHREC cluster 555 — a player completed a dungeon (CR 309.7; engine/venture.js):
  // that player's listeners, a card in their graveyard that returns itself too
  // (Dungeon Crawler).
  completedDungeon: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => side === event.controller && matchTriggeredAbilities(card, 'completedDungeon', {
      controller: side, subjectController: event.controller, state, ...event.payload }).length > 0,
    idSuffix: '_dungeon',
    stackName: (card) => `${card.name} Dungeon Trigger`,
    fallbackRules: (card) => card.rulesText || `dungeon trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} dungeon trigger(s) pushed onto the Stack.`
  },

  diceRolled: {
    mode: 'scan',
    patterns: [/whenever you roll one or more dice/i],
    idSuffix: '_dice',
    stackName: (card) => `${card.name} Dice Trigger`,
    fallbackRules: (card) => card.rulesText || `dice trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} dice trigger(s) pushed onto the Stack.`
  },

  upkeep: {
    mode: 'scan',
    // Vanishing/fading counter removal runs BEFORE the normal upkeep ladder
    // (tier-1 mechanic — never reaches the enactor).
    preScan: removeVanishCounters,
    // "your upkeep", "each upkeep", "the upkeep", and Curse-style
    // "enchanted player's upkeep" (scoped by the attachedToPlayer scan below)
    // EDHREC cluster 104 — cumulative upkeep, like echo: the keyword line
    // names no step once its reminder text is stripped.
    patterns: [/at the beginning of (your|each|the|enchanted player's)[^.]*?upkeep/i, /(?:^|\n)echo \{/i, /(?:^|\n)cumulative upkeep\b/i],
    idSuffix: '_trigger',
    stackName: (card) => `${card.name} Upkeep Trigger`,
    fallbackRules: (card) => card.rulesText || `upkeep trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} upkeep trigger(s) pushed onto the Stack.`
  },
  // 0.8.0 S7 — the draw-step sibling of the upkeep ladder. Same scan, same
  // whose-step scoping in abilityTriggers (Mana Vault's is "your").
  // 0.8.3 S15 — beginning of combat, the same scan as upkeep; "on your turn"
  // is scoped by abilityTriggers like "your upkeep".
  beginCombat: {
    mode: 'scan',
    patterns: [/at the beginning of (?:each )?combat( on (?:your|each|each player's) turn)?/i],
    idSuffix: '_trigger',
    stackName: (card) => `${card.name} Beginning of Combat Trigger`,
    fallbackRules: (card) => card.rulesText || `beginning of combat trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} beginning-of-combat trigger(s) pushed onto the Stack.`
  },
  // EDHREC cluster 547 — "At end of combat, …" (Kytheon, Hero of Akros): the
  // active player's permanents, and only a trigger the compiler reads whole —
  // an unread one stays as silent as it was, never a phantom for the enactor.
  endCombat: {
    mode: 'scan', forceStack: true,
    matches: card => compileAbilities(card).some(a => a.kind === 'triggered' && /^at end of combat$/i.test(a.trigger || '') &&
      (a.effects || []).length > 0 && a.effects.every(e => e.kind !== 'unparsed')),
    idSuffix: '_trigger',
    stackName: card => `${card.name} End of Combat Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: names => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} end-of-combat trigger(s) pushed onto the Stack.`
  },
  firstMain: {
    mode: 'scan',
    patterns: [/at the beginning of (your|each|the|each player's)[^.]*?first main phase/i, /at the beginning of each of your main phases/i],
    idSuffix: '_trigger',
    stackName: card => `${card.name} First Main Phase Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: names => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} first-main-phase trigger(s) pushed onto the Stack.`
  },
  // EDHREC cluster 290 — the postcombat main phase, and "each of your main
  // phases" (Frontier Siege's Khans).
  secondMain: {
    mode: 'scan',
    patterns: [/at the beginning of (your|each|the|each player's)[^.]*?(?:postcombat|second) main phase/i, /at the beginning of each of your main phases/i],
    idSuffix: '_trigger',
    stackName: card => `${card.name} Main Phase Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: names => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} main-phase trigger(s) pushed onto the Stack.`
  },
  drawStep: {
    mode: 'scan',
    patterns: [/at the beginning of (your|each|the|each player's)[^.]*?draw step/i],
    idSuffix: '_trigger',
    stackName: (card) => `${card.name} Draw Step Trigger`,
    fallbackRules: (card) => card.rulesText || `draw step trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} draw-step trigger(s) pushed onto the Stack.`
  },
  endStep: {
    mode: 'scan',
    // Deck D — impending's countdown runs BEFORE the end-step ladder, the way
    // vanishing's runs before the upkeep's (tier-1 — never reaches the enactor).
    preScan: removeImpendingCounters,
    patterns: [END_STEP_RE],
    matches: hasEndStepTrigger,
    idSuffix: '_trigger',
    stackName: (card) => `${card.name} End Step Trigger`,
    fallbackRules: (card) => card.rulesText || `end step trigger of ${card.name}.`,
    stackLog: (names) => `[Trigger] ${names.map(n => `"${n}"`).join(', ')} end-step trigger(s) pushed onto the Stack.`
  },
  // EDHREC cluster 215 — "When this creature becomes monstrous": its own trigger.
  // EDHREC cluster 256 — "Whenever you win a clash" (Marvo, Teller of Tales).
  clashWon: {
    mode: 'observed', forceStack: true, checkSubject: false,
    selfMatches: () => false,
    observes: (card, side, event, state) => !!event && matchTriggeredAbilities(card, 'clashWon', { controller: side, subjectController: event.controller, subject: null, state, ...event.payload }).length > 0,
    patterns: [/\bwhenever you win a clash\b/i],
    idSuffix: '_clash_trigger', stackName: card => `${card.name} Clash Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names) => `[Trigger] A clash is won — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 443 — "Whenever you expend N": a cast that spent mana,
  // the caster's mana spent on spells this turn before and after it.
  expend: {
    mode: 'observed', forceStack: true, checkSubject: false,
    selfMatches: () => false,
    observes: (card, side, event, state) => !!event && matchTriggeredAbilities(card, 'expend', { controller: side, subjectController: event.controller, subject: null, state, ...event.payload }).length > 0,
    patterns: [/\bwhenever you expend \d+\b/i],
    idSuffix: '_expend_trigger', stackName: card => `${card.name} Expend Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${labelFor(event.controller)} expends ${event.payload?.expendTo} — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 295 — "Whenever you discard one or more cards" (Inti,
  // Magmakin Artillerist, Cryptcaller Chariot): once per discard, with how
  // many cards it discarded (emitDiscardBatch).
  cardsDiscarded: {
    mode: 'observed', forceStack: true, checkSubject: false,
    selfMatches: () => false,
    observes: (card, side, event, state) => !!event && matchTriggeredAbilities(card, 'cardsDiscarded', { controller: side, subjectController: event.controller, subject: null, state, ...event.payload }).length > 0,
    patterns: [/\bwhenever (?:you discard|an opponent discards) one or more cards\b/i],
    idSuffix: '_discards_trigger', stackName: card => `${card.name} Discard Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${labelFor(event.controller)} discards — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 293 — "Whenever you commit a crime" (Magda, Gisa) and
  // "Whenever an opponent commits a crime" (Patrolling Peacemaker), raised
  // by targetEvents.js as a stack object's targets are announced.
  crimeCommitted: {
    mode: 'observed', forceStack: true, checkSubject: false,
    selfMatches: () => false,
    observes: (card, side, event, state) => !!event && matchTriggeredAbilities(card, 'crimeCommitted', { controller: side, subjectController: event.controller, subject: null, state, ...event.payload }).length > 0,
    patterns: [/\bwhenever (?:you commit|an opponent commits) a crime\b/i],
    idSuffix: '_crime_trigger', stackName: card => `${card.name} Crime Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${labelFor(event.controller)} commits a crime — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 287 — "Whenever you win a coin flip" (Tavern Scoundrel,
  // Chance Encounter) and "Whenever a player wins a coin flip" (Okaun,
  // Zndrsplt): one event per won flip (engine/coins.js).
  coinFlipWon: {
    mode: 'observed', forceStack: true, checkSubject: false,
    selfMatches: () => false,
    observes: (card, side, event, state) => !!event && matchTriggeredAbilities(card, 'coinFlipWon', { controller: side, subjectController: event.controller, subject: null, state, ...event.payload }).length > 0,
    patterns: [/\bwhenever (?:you win|a player wins) a coin flip\b/i],
    idSuffix: '_coin_trigger', stackName: card => `${card.name} Coin Flip Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${labelFor(event.controller)} wins a coin flip — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 253 — "Whenever you exert a creature" (Trueheart Twins).
  exerted: {
    mode: 'observed', forceStack: true, checkSubject: true,
    selfMatches: (card, event, state) => !!event && matchTriggeredAbilities(card, 'exerted', { controller: event.controller, subjectController: event.controller, subject: event.subject || card, state, ...event.payload }).length > 0,
    observes: (card, side, event, state) => !!event && matchTriggeredAbilities(card, 'exerted', { controller: side, subjectController: event.controller, subject: event.subject, state, ...event.payload }).length > 0,
    patterns: [/\bwhenever you exert a creature\b/i],
    idSuffix: '_exerted_trigger', stackName: card => `${card.name} Exert Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" is exerted — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 538 — "Whenever this creature enlists a creature" (Guardian of New Benalia).
  enlisted: {
    mode: 'observed', forceStack: true, checkSubject: true,
    selfMatches: (card, event, state) => !!event && matchTriggeredAbilities(card, 'enlisted', { controller: event.controller, subjectController: event.controller, subject: event.subject || card, state, ...event.payload }).length > 0,
    observes: () => false,
    patterns: [/\bwhenever this creature enlists a creature\b/i],
    idSuffix: '_enlisted_trigger', stackName: card => `${card.name} Enlist Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" enlists a creature — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 252 — "When this creature becomes renowned" and
  // "Whenever a creature you control becomes renowned" (Valeron Wardens).
  becameRenowned: {
    mode: 'observed', forceStack: true, checkSubject: true,
    selfMatches: (card, event, state) => !!event && matchTriggeredAbilities(card, 'becameRenowned', { controller: event.controller, subjectController: event.controller, subject: event.subject || card, state, ...event.payload }).length > 0,
    observes: (card, side, event, state) => !!event && matchTriggeredAbilities(card, 'becameRenowned', { controller: side, subjectController: event.controller, subject: event.subject, state, ...event.payload }).length > 0,
    patterns: [/\bbecomes renowned\b/i],
    idSuffix: '_renowned_trigger', stackName: card => `${card.name} Renowned Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" becomes renowned — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 551 — "Whenever this creature mutates": the merged
  // permanent (every component's trigger, CR 702.140d), and "Whenever a
  // creature you control mutates" (Essence Symbiote) on its controller's side.
  mutated: {
    mode: 'observed', forceStack: true, checkSubject: true,
    selfMatches: (card, event, state) => !!event && matchTriggeredAbilities(card, 'mutated', { controller: event.controller, subjectController: event.controller, subject: event.subject || card, state, ...event.payload }).length > 0,
    observes: (card, side, event, state) => !!event &&
      matchTriggeredAbilities(card, 'mutated', { controller: side, subjectController: event.controller, subject: event.subject, state, ...event.payload }).length > 0,
    patterns: [/\bwhenever (?:this creature|a creature you control) mutates\b/i],
    idSuffix: '_mutate_trigger', stackName: card => `${card.name} Mutate Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" mutates — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  becameMonstrous: {
    mode: 'observed', forceStack: true, checkSubject: true,
    selfMatches: (card, event, state) => !!event && matchTriggeredAbilities(card, 'becameMonstrous', { controller: event.controller, subjectController: event.controller, subject: event.subject || card, state, ...event.payload }).length > 0,
    observes: () => false,
    patterns: [/\bbecomes monstrous\b/i],
    idSuffix: '_monstrous_trigger', stackName: card => `${card.name} Monstrous Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" becomes monstrous — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 534 — "Whenever this creature transforms into Ravager of
  // the Fells": only the permanent that transformed, as the face it now shows.
  transformed: {
    mode: 'observed', forceStack: true, checkSubject: true,
    selfMatches: (card, event, state) => !!event && matchTriggeredAbilities(card, 'transformed', { controller: event.controller, subjectController: event.controller, subject: event.subject || card, state, ...event.payload }).length > 0,
    // EDHREC cluster 548 — and the Equipment on it ("When equipped creature
    // transforms", Neglected Heirloom).
    observes: (card, side, event, state) => !!event?.subject && card.attachedTo === event.subject.instanceId &&
      matchTriggeredAbilities(card, 'transformed', { controller: side, subjectController: event.controller, subject: event.subject, state, ...event.payload }).length > 0,
    // The permanent's own transform only: "Whenever a permanent you control
    // transforms into a Phyrexian" (Norn's Inquisitor) is not delivered.
    patterns: [/\bwhen(?:ever)? this (?:creature|land|artifact|enchantment|permanent) (?:enters or )?transforms into\b/i, /\bwhen(?:ever)? equipped creature transforms\b/i],
    idSuffix: '_transform_trigger', stackName: card => `${card.name} Transform Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" transforms — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 534 — "Whenever day becomes night or night becomes day"
  // (The Celestus, Vadrik): every permanent that prints it (engine/dayNight.js),
  // and Sunstreak Phoenix from its graveyard only (its return functions
  // there and nowhere else, CR 113.6m — the Ring listeners' rule).
  dayNightChanged: {
    mode: 'observed', forceStack: true, checkSubject: false,
    selfMatches: () => false,
    observes: (card, side, event, state) => !!event && ringListenerMatches(card, side, event, state, 'dayNightChanged'),
    patterns: [/\bwhenever day becomes night or night becomes day\b/i],
    idSuffix: '_daynight_trigger', stackName: card => `${card.name} Day/Night Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] It becomes ${event.payload?.dayNight || 'day or night'} — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 213 — "When this card becomes plotted" (Pyretic Charge):
  // only the plotted card listens, from exile.
  plotted: {
    mode: 'subject', forceStack: true, patterns: [/when this card becomes plotted/i],
    idSuffix: '_plot_trigger', stackName: card => `${card.name} Plot Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: names => `[Plot] ${names.map(n => `"${n}"`).join(', ')} trigger(s) pushed onto the Stack.`
  },
  // EDHREC cluster 209 — "When this creature is turned face up" (morph,
  // megamorph, disguise; engine/faceDownAction.js) and "Whenever a permanent
  // you control is turned face up" (Secret Plans, Trail of Mystery). Turning
  // face up is a special action; its triggers use the stack.
  turnedFaceUp: {
    mode:'observed',forceStack:true,checkSubject:true,
    selfMatches:(card,event,state)=>!!event&&matchTriggeredAbilities(card,'turnedFaceUp',{controller:event.controller,subjectController:event.controller,subject:event.subject||card,state}).length>0,
    observes:(card,controller,event,state)=>matchTriggeredAbilities(card,'turnedFaceUp',{controller,subjectController:event.controller,subject:event.subject,state}).length>0,
    patterns:[/\bis turned face up\b/i],
    idSuffix:'_face_up_trigger',stackName:card=>`${card.name} Face-Up Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:(names,event)=>`[Trigger] "${event.subject?.name}" is turned face up — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  untapped: {
    mode:'observed',forceStack:true,checkSubject:true,
    selfMatches:(card,event,state)=>!!event&&matchTriggeredAbilities(card,'untapped',{controller:event.controller,subjectController:event.controller,subject:event.subject,state}).length>0,
    observes:(card,controller,event,state)=>matchTriggeredAbilities(card,'untapped',{controller,subjectController:event.controller,subject:event.subject,state}).length>0,
    patterns:[/\bbecomes? untapped\b/i],
    idSuffix:'_untap_trigger',stackName:card=>`${card.name} Untap Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')} became untapped.`
  },
  // "Whenever this creature becomes tapped" (Emmara, Soul of the Accord): the
  // tap is recorded as it happens (tappedTriggers.js), for a cost too.
  becameTapped: {
    mode:'observed',forceStack:true,checkSubject:true,
    selfMatches:(card,event,state)=>!!event&&matchTriggeredAbilities(card,'becameTapped',{controller:event.controller,subjectController:event.controller,subject:event.subject,state}).length>0,
    observes:(card,controller,event,state)=>matchTriggeredAbilities(card,'becameTapped',{controller,subjectController:event.controller,subject:event.subject,state}).length>0,
    patterns:[/\bbecomes? tapped\b/i],
    idSuffix:'_tap_trigger',stackName:card=>`${card.name} Tap Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')} became tapped.`
  },
  // EDHREC cluster 281 — a Room's door unlocked (engine/roomAction.js): its
  // "When you unlock this door", for that door only (abilityTriggers.js).
  doorUnlocked: {
    // Multiline: with both doors unlocked the trigger may be a later line.
    mode:'subject',forceStack:true,patterns:[/^when you unlock this door/im],
    idSuffix:'_unlock_trigger',stackName:card=>`${card.name} Unlock Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')}: a door is unlocked.`
  },
  // "Whenever you fully unlock a Room" (CR 709.5i): the last of its doors.
  roomUnlocked: {
    mode:'observed',checkSubject:true,forceStack:true,
    selfMatches:(card,event,state)=>!!event&&matchTriggeredAbilities(card,'roomUnlocked',{controller:event.controller,subjectController:event.controller,subject:event.subject,state}).length>0,
    observes:(card,side,event,state)=>!!event&&matchTriggeredAbilities(card,'roomUnlocked',{controller:side,subjectController:event.controller,subject:event.subject,state}).length>0,
    idSuffix:'_room_trigger',stackName:card=>`${card.name} Room Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:(names,event)=>`[Trigger] "${event.subject?.name}" is fully unlocked — ${names.join(', ')}.`
  },
  classLevel: {
    mode:'subject',forceStack:true,patterns:[/\bbecomes level \d+\b/i],
    idSuffix:'_level_trigger',stackName:card=>`${card.name} Level Trigger`,
    fallbackRules:card=>card.rulesText,
    stackLog:names=>`[Trigger] ${names.join(', ')} reached its new Class level.`
  },
  combatDamageToPlayer: {
    // 0.7.1 Q7 — 'observed', not 'subject'. See observesCombatDamage.
    // PAYLOAD: `{ damage, defender? }`. `defender` (the four-seat series, step
    // 2B; written by step 2C's combat resolver once per attacking-seat /
    // attacked-seat pair, absent in every earlier save and scenario) is the
    // seat the damage was dealt to — what "that player", "the defending
    // player" and "the damaged player" mean in this trigger's text. The
    // registry sees it as `payload.defender`, the compiled rung as
    // `ctx.defender` (readers land in wave 3); absent, a reader falls back to
    // the sole opponent of `event.controller`, exact at two seats.
    mode: 'observed',
    checkSubject: true,
    selfMatches: hasSelfCombatDamageTrigger,
    observes: observesCombatDamage,
    patterns: [/deals combat damage to a player/i],
    idSuffix: '_combat_trigger',
    stackName: (card) => `${card.name} Combat Trigger`,
    // 0.7.1 Q7 — both of these have to say WHO dealt the damage, now that the
    // listener and the dealer can be different cards. The enactor reads
    // `fallbackRules` verbatim, so "Captain N'ghathrod dealt 2 damage" is not a
    // cosmetic slip — it is a false premise handed to the model.
    fallbackRules: (card, event) => {
      const dealer = event?.subject?.name || card.name;
      return dealer === card.name
        ? `${card.name} dealt ${event.payload?.damage} combat damage to a player. Ability: ${card.rulesText}`
        : `"${dealer}" dealt ${event.payload?.damage} combat damage to a player. Triggered ability of ${card.name}: ${card.rulesText}`;
    },
    stackLog: (names, event) => names[0] === event?.subject?.name
      ? `[Trigger] "${names[0]}" dealt combat damage to a player! Its ability goes on the Stack.`
      : `[Trigger] "${event?.subject?.name}" dealt combat damage — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // 0.6.6 L2 — a permanent LEFT the battlefield, for any reason: died, was
  // exiled, bounced, or shuffled away. A superset of `dies`, and emitted
  // alongside it from the same funnel (`emitPermanentLeft`) so the two can
  // never disagree about whether something left.
  leavesBattlefield: {
    mode: 'observed',
    // The departing permanent is gone; observers listen. EDHREC — with ONE
    // exception, narrowed to the printed shape: a reanimation Aura's own
    // "When this Aura leaves the battlefield, that creature's controller
    // sacrifices it" (Animate Dead, Necromancy) is the departed card's trigger,
    // read off its last known information (CR 603.10a).
    checkSubject: true,
    // EDHREC cluster 119 — and a second: Anticausal Vestige's own "When this
    // creature leaves the battlefield, draw a card, then you may put …", the
    // draw-then-put rung's shape.
    selfMatches: (card, event) => matchTriggeredAbilities(card, 'leavesBattlefield', { controller: event?.controller,
      subjectController: event?.controller, subject: card, ...(event?.payload || {}) }).some(a => !!soleSacrificeAttachedCreature(a) ||
        (!!drawThenPutOneShape(a) && /^when this creature leaves the battlefield$/i.test(String(a.trigger || ''))) ||
        // EDHREC cluster 239 — Watcher for Tomorrow's "put the exiled card into its owner's hand".
        ((a.effects || []).length === 1 && a.effects[0].kind === 'hideawayToHand' && /^when this (?:creature|permanent) leaves the battlefield$/i.test(String(a.trigger || ''))) ||
        // EDHREC cluster 267 — "the exiled card": Skyclave Apparition's Illusion, Oblivion Ring's return.
        ((a.effects || []).length === 1 && ['linkedExileIllusions', 'returnLinkedExiles'].includes(a.effects[0].kind) &&
          /^when (?:this (?:creature|permanent|enchantment|artifact)|~) leaves the battlefield$/i.test(String(a.trigger || ''))) ||
        // EDHREC cluster 296 — a payment and its reflexive payoff ("When Electro
        // leaves the battlefield, you may pay {X}. When you do, …").
        (!!solePayGateShape(a)?.reflexive && /^when [^,]+ leaves the battlefield$/i.test(String(a.trigger || ''))) ||
        // EDHREC cluster 350 — the God-Eternals' exile half, its own departure to exile.
        (DIES_OR_EXILED_SELF.test(String(a.trigger || '')) && event?.payload?.departureZone === 'exile') ||
        // EDHREC cluster 375 — any other self "leaves the battlefield" trigger
        // read whole (Rapacious Guest: "target opponent loses life equal to
        // its power"), its numbers off the last known information (CR 603.10a).
        // EDHREC cluster 425 — and a token's own ("When this token leaves the
        // battlefield", Ugin, the Ineffable's Spirit).
        (/^when this (?:creature|permanent|enchantment|artifact|token) leaves the battlefield$/i.test(String(a.trigger || '')) &&
          (a.effects || []).length > 0 && a.effects.every(e => e.kind !== 'unparsed'))),
    observes: observesLeavesBattlefield,
    patterns: [/whenever [^\n.]{0,80}?leaves the battlefield/i, /when another [^\n.]{0,80}?leaves the battlefield/i, HOST_LEAVES],
    idSuffix: '_leaves_trigger',
    stackName: (card) => `${card.name} Leaves Trigger`,
    fallbackRules: (card, event) =>
      `"${event.subject?.name}" left the battlefield. Triggered ability of ${card.name}: ${card.rulesText}`,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" leaves the battlefield — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  dies: {
    mode: 'observed',
    checkSubject: true,
    // 0.6.0 E8c — "When this creature enters or dies" (Chaos Defiler): the
    // self-noun is adjacent to "enters", not "dies", so the plain verb
    // anchor misses the compound.
    selfMatches: (card, event) => hasSelfTrigger(card,
      '(?:enters(?: the battlefield)? or )?(?:dies|is put into a graveyard from the battlefield)') ||
      (hasMultipleDeathAbilities(card) &&
        matchTriggeredAbilities(card,'dies',{controller:event?.controller,subjectController:event?.controller,subject:card}).length>0) ||
      matchTriggeredAbilities(card, 'dies', { controller: event?.controller, subjectController: event?.controller,
        subject: card }).some(a => a.combatDeathRoles) ||
      // EDHREC cluster 220 — modular's reminder says "When it dies".
      // EDHREC cluster 538 — and soulshift's.
      compileAbilities(card).some(a => a.keyword === 'modular' || a.keyword === 'soulshift'),
    observes: observesDies,
    idSuffix: '_dies_trigger',
    stackName: (card) => `${card.name} Death Trigger`,
    fallbackRules: (card, event) =>
      `"${event.subject?.name}" died. Triggered ability of ${card.name}: ${card.rulesText}`,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" dies — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  spellCopied: {
    mode:'observed',checkSubject:false,forceStack:true,
    observes:(listener,side,event,state)=>matchTriggeredAbilities(listener,'spellCopied',{
      state,controller:side,subjectController:event.controller,subject:event.subject,...event.payload}).length>0,
    idSuffix:'_spell_copy_trigger',stackName:card=>`${card.name} Copy Trigger`,
    fallbackRules:(card,event)=>`"${event.subject?.name}" was copied. ${card.rulesText}`,
    stackLog:(names,event)=>`[Trigger] "${event.subject?.name}" is copied — ${names.join(', ')} trigger(s) go on the Stack.`
  },
  cast: {
    mode: 'observed',
    // 0.7.15 ZH — the spell's OWN cast trigger. This read `false` with the
    // note "the spell itself is on the stack; only observers listen", which is
    // true of where the card SITS and false of whose trigger it is: "When you
    // cast this spell" is the subject's, and nothing on this bus ever asked
    // the subject about it. Reported live: a hard-cast Cityscape Leveler
    // destroyed nothing.
    checkSubject: true,
    // …but NOT through the registry. Every registry entry for `cast` is an
    // observer tax (Rhystic Study and its kin), and the subject branch would
    // hand each of them its own trigger whenever the card itself was cast —
    // the 0.7.6 V5 defect, on the one event whose registry is observers all
    // the way down. The compiled rung below is the only self-cast server.
    subjectSkipsRegistry: true,
    // A keyword's REMINDER text is not a printed trigger (0.7.6 V4). Cascade,
    // Demonstrate, Replicate and Storm spell their reminder "(When you cast
    // this spell, …)". pushSpellToStack owns their keyword triggers; waking
    // the reminders here would duplicate those triggers.
    // Measured over the 760-card corpus: 7 cards match the raw phrase, and
    // exactly ONE still matches once parentheses are stripped.
    selfMatches: (card) =>
      /\bwhen(?:ever)?\s+you\s+cast\s+this\s+spell\b/i
        .test(String(card?.rulesText || '').replace(/\([^)]*\)/g, '')),
    observes: observesCast,
    idSuffix: '_cast_trigger',
    stackName: (card) => `${card.name} Cast Trigger`,
    fallbackRules: (card, event) =>
      // The seat's log LABEL, not prose: `AI2 cast "…"` in a pod, and the
      // transposition relabels it like every other `PLAYER`/`AI` token.
      `${labelFor(event.controller)} cast "${event.subject?.name}". Triggered ability of ${card.name}: ${card.rulesText}`,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" is cast — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  attack: {
    mode: 'observed',
    checkSubject: true,
    // 0.6.0 E11a — "Whenever Kroxa and Kunoros enters or attacks": the
    // self-noun sits next to "enters", so the plain verb anchor missed
    // the attack half entirely (no stack, no enactor, no log).
    selfMatches: (card,event,state) => !gatedAttackTriggerOff(card,event,state) && (hasArtifactAttack(card)&&(!event||artifactAttackWatches(card,event.controller,event,state))||
      (compileAbilities(card).some(a=>a.keyword==='exalted')&&event?.payload?.attackingAlone) ||
      // EDHREC cluster 233 — training (its greater-power partner is checked by triggerMatches).
      compileAbilities(card).some(a=>['annihilator','melee','dethrone','battle cry','mentor','mobilize','firebending','training','enlist','provoke'].includes(a.keyword)||(a.exertGate&&!card.exertedThisTurn)) ||
      hasSelfTrigger(card, "attacks(?! and isn'?t blocked)") || hasSelfTrigger(card, 'enters or attacks') ||
      tribalAttackWatches(card, 'player', { controller: 'player', subject: card })),
    observes: observesAttack,
    idSuffix: '_attack_trigger',
    stackName: (card) => `${card.name} Attack Trigger`,
    fallbackRules: (card, event) =>
      `"${event.subject?.name}" attacks. Triggered ability of ${card.name}: ${card.rulesText}`,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" attacks — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // 0.7.19 — "Whenever this creature attacks and isn't blocked" (Guiltfeeder).
  //
  // A SEPARATE event, not a filter on `attack`, because the two fire at
  // different moments: `attack` is emitted as attackers are declared, and
  // whether a creature is blocked is not known until blocks are. Routing this
  // wording to `attack` fired it unconditionally, one step early.
  //
  // `observes: () => false` on purpose: a permissive observer here would wake
  // every card whose text merely mentions blocking. The few that watch another
  // creature (Stinkdrinker Bandit) are read in full (`heardBy`).
  attackUnblocked: {
    mode: 'observed',
    forceStack: true,
    checkSubject: true,
    // EDHREC cluster 149 — "attacks A PLAYER and isn't blocked" (Master of
    // Cruelties) is the same moment, and not when it attacked a planeswalker.
    selfMatches: (card, event) => hasSelfTrigger(card, "attacks and isn'?t blocked") ||
      (hasSelfTrigger(card, "attacks a player and isn'?t blocked") && !(event?.subject || card)?.attackingWalkerId),
    observes: () => false,
    idSuffix: '_attack_unblocked_trigger',
    stackName: (card) => `${card.name} Unblocked Attack Trigger`,
    fallbackRules: (card, event) =>
      `"${event.subject?.name}" attacks and is unblocked. Triggered ability of ${card.name}: ${card.rulesText}`,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" attacks unblocked — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 152 — Bronze Bombshell's state trigger, "When a player
  // other than this creature's owner controls it" (CR 603.8): raised by the
  // state-based check (engine/sba.js) while the condition holds and its
  // trigger is not already on the stack, whatever put it under that control.
  nonOwnerControl: {
    mode: 'observed', checkSubject: true, forceStack: true,
    selfMatches: card => /\bwhen a player other than (?:this creature|this permanent|this artifact)['’]s owner controls it\b/i.test(withoutReminder(card)),
    observes: () => false,
    idSuffix: NON_OWNER_CONTROL_SUFFIX,
    stackName: card => `${card.name} Control Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${labelFor(event.controller)} controls "${event.subject?.name}", which they don't own — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 179 — Dark Depths: "When Dark Depths has no ice counters
  // on it" (CR 603.8), raised by the state-based check while it has none and
  // its trigger is not already on the stack — the {3} removal, a Hexmage, a
  // Thespian's Stage copy.
  noCounters: {
    mode: 'observed', checkSubject: true, forceStack: true,
    selfMatches: card => !!noCountersTriggerType(card),
    observes: () => false,
    idSuffix: NO_COUNTERS_SUFFIX,
    stackName: card => `${card.name} State Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" has no ${noCountersTriggerType(event.subject) || ''} counters — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 445 — Darksteel Reactor: "When this artifact has twenty
  // or more charge counters on it" (CR 603.8), raised by the state-based
  // check while it has that many and its trigger is not already on the stack.
  counterThreshold: {
    mode: 'observed', checkSubject: true, forceStack: true,
    selfMatches: card => !!counterThresholdOf(card),
    observes: () => false,
    idSuffix: COUNTER_THRESHOLD_SUFFIX,
    stackName: card => `${card.name} State Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" has ${counterThresholdOf(event.subject)?.n || ''} or more ${counterThresholdOf(event.subject)?.type || ''} counters — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 501 — Endrek Sahr: "When you control seven or more
  // Thrulls", raised by the state-based check while its controller does and
  // its trigger is not already on the stack.
  typeThreshold: {
    mode: 'observed', checkSubject: true, forceStack: true,
    selfMatches: card => !!typeThresholdOf(card),
    observes: () => false,
    idSuffix: TYPE_THRESHOLD_SUFFIX,
    stackName: card => `${card.name} State Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${typeThresholdOf(event.subject)?.n || ''} or more ${typeThresholdOf(event.subject)?.subtype || ''}s — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 535 — "When you control no Islands" (Dandân, Pirate
  // Ship): raised by the state-based check while its controller controls
  // none and its trigger is not already on the stack (CR 603.8).
  controlNone: {
    mode: 'observed', checkSubject: true, forceStack: true,
    selfMatches: card => !!controlNoneOf(card),
    observes: () => false,
    idSuffix: CONTROL_NONE_SUFFIX,
    stackName: card => `${card.name} State Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${labelFor(event.controller)} controls no ${controlNoneOf(event.subject)?.label || ''} — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 546 — a flip card's state trigger (Rune-Tail's life,
  // Student of Elements' flying): raised by the state-based check while it
  // holds and its trigger is not already on the stack (CR 603.8).
  flipState: {
    mode: 'observed', checkSubject: true, forceStack: true,
    selfMatches: card => !!flipStateOf(card),
    observes: () => false,
    idSuffix: FLIP_STATE_SUFFIX,
    stackName: card => `${card.name} State Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${labelFor(event.controller)} ${flipStateOf(event.subject)?.label || ''} — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // EDHREC cluster 523 — Grafted Exoskeleton: "Whenever this Equipment
  // becomes unattached from a permanent", raised by the state-based check
  // (engine/sba.js) and by its own departure (emitPermanentLeft); the
  // permanent it left rides the payload.
  unattached: {
    mode: 'observed', checkSubject: true, forceStack: true,
    selfMatches: (card, event, state) => !!event && matchTriggeredAbilities(card, 'unattached', { controller: event.controller,
      subjectController: event.controller, subject: card, state, ...event.payload }).length > 0,
    observes: () => false,
    patterns: [UNATTACH_TRIGGER],
    idSuffix: '_unattached_trigger',
    stackName: card => `${card.name} Unattach Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] "${event.subject?.name}" becomes unattached from "${event.payload?.unattachedFrom?.name || 'a permanent'}" — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  },
  // …and Coveted Jewel's "Whenever one or more creatures an opponent controls
  // attack you and aren't blocked": once per defending player once blocks are
  // declared (engine/combatDeclarations.js), the event's controller the
  // attacking player — the "that player" who draws and takes the Jewel.
  unblockedOnYou: {
    mode: 'observed', forceStack: true,
    observes: (card, side, event, state) => matchTriggeredAbilities(card, 'unblockedOnYou', {
      state, controller: side, subjectController: event.controller, ...event.payload
    }).length > 0,
    idSuffix: '_unblocked_on_you',
    stackName: card => `${card.name} Trigger`,
    fallbackRules: card => card.rulesText,
    stackLog: (names, event) => `[Trigger] ${labelFor(event.controller)}'s creatures attack ${labelFor(event.payload?.defender)} unblocked — ${names.map(n => `"${n}"`).join(', ')} trigger(s) go on the Stack.`
  }
};


// 0.7.23 ZQ — patterns are matched against the text with REMINDER TEXT
// removed (CR 207.2: reminder text has no rules meaning). Vanishing's own
// reminder — "At the beginning of your upkeep, remove a time counter from it"
// — matched the upkeep scan, so Deep Forest Hermit's counter was removed once
// by the registry's preScan and once more by a stacked trigger the enactor
// resolved: "1 remaining" after one upkeep. The dies observer has stripped
// reminders since 0.7.6; this is the same rule at the catalog's front door.
// EDHREC cluster 269 — and an ∞ line is read only while the card is harnessed.
const withoutReminder = (card) =>
  infinityGatedText(withoutEmblemQuotes(card?.rulesText), card).split('\n').map(stripReminder).join('\n');
const matchesPatterns = (entry, card) =>
  entry.matches ? entry.matches(card) : (entry.patterns || []).some(re => re.test(withoutReminder(card)));

/**
 * 0.6.2 audit — can ANY event on this bus reach this card at all?
 *
 * A compiled trigger with no event behind it is the Vrondiss bug generalised:
 * the ability parses, emits, and can never fire. Seventeen of them were sitting
 * in the shipped decks, counted as working by both coverage measures, and one
 * was a commander's second half (Prosper's Pact Boon).
 *
 * Exported so coverage-report asks the BUS rather than re-deriving the answer
 * from trigger text — the catalog's own patterns are what decide this, and a
 * second copy of them in the report is exactly how the two would drift.
 */
// The "with …" qualifier on an entry trigger, and the closed vocabulary the
// matcher below can check (0.7.23 ZP). EDHREC cluster 134 — shared with
// triggerReachable, which called Fecund Greenshell's "with toughness greater
// than its power" reachable while the matcher refused it every time.
const ENTRY_QUALIFIER = /\bwith\s+([^,]+?)\s+(?:you control\s+)?enters?\b/i;
const entryQualifierReadable = text => {
  const m = String(text || '').match(ENTRY_QUALIFIER);
  if (!m) return true;
  const q = m[1].trim();
  // EDHREC cluster 414 — "with toughness greater than its power" (Fecund Greenshell).
  return /^(power|toughness|mana value)\s+(\d+)\s+or\s+(greater|less)$/i.test(q) || /^[a-z]+$/i.test(q) || /^toughness greater than its power$/i.test(q);
};
export const triggerReachable = (card, ability) => {
  if (ability?.keyword === 'myriad') return true;
  if (/\benters?\b/i.test(ability?.trigger || '') && !entryQualifierReadable(ability.trigger)) return false;
  // EDHREC cluster 141 (review) — "whenever one or more … enter" is one
  // trigger per batch. The bus delivers an entry per permanent, which "This
  // ability triggers only once each turn" makes exact (Welcoming Vampire,
  // Tocasia's Welcome, Elvish Warmaster); without the rider it is unread.
  // (A token batch has its own event, tokenEnters — Kambal, Profiteering Mayor.)
  // EDHREC cluster 409 — unless the entry batch reads its qualifier (enteredBatch).
  if (/\bone or more\b[^,]*\benter\b/i.test(ability?.trigger || '') && triggerEventsOf(ability.trigger).includes('etb') && !ability.oncePerTurn &&
    !entryBatchShapeOf(ability.trigger)) return false;
  // EDHREC cluster 137 — a header that folds in an optional instruction and a
  // reflexive trigger ("Whenever you attack, you may sacrifice another
  // creature. When you do", Caesar) fires the payoff on the event alone: the
  // instruction is never asked. Unreachable until something reads it.
  if (/\.\s*when you do$/i.test(String(ability?.trigger || '').trim())) return false;
  if(deliveredElsewhere(card,ability))return true;
  // The observer path resolves through compiledTriggerMutations, which matches
  // on triggerEventsOf — so an event this bus HAS is the first and best answer.
  //
  // 0.7.12 Z2 — but "the catalog has a row" is not the same question as "that
  // row would select this card", and the gap between them scored Mind's Eye as
  // served for two releases while it could never fire: `triggerEventsOf` named
  // `draw`, the row existed, and the row's own 'scan' pattern ("whenever YOU
  // draw a card") never matched "whenever an opponent draws a card". The
  // measure said yes and the bus said nothing — the report-truth failure
  // scripts/coverage-report.mjs warns about in its own header.
  //
  // So a row that selects its listeners BY PATTERN must be asked its pattern.
  // 'observed' rows are exempt: their `observes` predicate needs a live event
  // to answer, which a static reachability question does not have, so they stay
  // permissive — under-claiming reachability would be the same lie inverted.
  const events = triggerEventsOf(ability?.trigger || '');
  if (events.includes('hauntedDies') && hasHaunt(card)) return true;
  const selects = (ev) => {
    const entry = EVENT_CATALOG[ev];
    if (!entry) return false;
    if (entry.mode !== 'scan' && entry.mode !== 'subject') return true;
    return matchesPatterns(entry, { ...card, rulesText: ability?.raw || ability?.trigger || '' });
  };
  if (events.some(selects)) return true;

  // Otherwise ask the catalog's own matchers, against THIS ability's text
  // rather than the whole card. Asking with the card would have called
  // Prosper's Pact Boon reachable because his OTHER ability is an end-step
  // trigger — which is precisely the mistake this check exists to catch.
  const probe = { ...card, rulesText: ability?.raw || '' };
  return Object.values(EVENT_CATALOG).some(entry =>
    matchesPatterns(entry, probe) ||
    (typeof entry.selfMatches === 'function' && entry.selfMatches(probe)));
};

// 0.7.6 V3 — `ability` is the ability that actually fired, stamped when the
// funnel identifies the matching clause. registryTextOf has ALWAYS preferred
// `card.ability` and only fell back to the whole card's text because a
// wrapper never carried one — which is how Solemn Simulacrum's DEATH trigger
// resolved its ENTERS half and ramped the AI (reported live), and how
// Sheoldred's upkeep and Cruelty of Gix's chapters resolve as reanimations.
// Each matched ability gets its own wrapper; only an unreadable trigger uses
// the whole-card fallback.
// EDHREC cluster 240 — a listener with more than one compiled trigger on this
// event stacks each (applyCompiledTriggers); each resolves through the
// compiled stacked rung, which falls through to the targeted rungs.
const hasMultipleEventAbilities = (card, type) => compileAbilities(card)
  .filter(a => a.kind === 'triggered' && triggerEventsOf(a.trigger).includes(type)).length > 1;
// Whose permanent a target may be, when the phrase names a player by the event
// (CR 603.3d, 115.1): "defending player controls" is the player the creature
// attacked (CR 506.2), "that player controls" the one dealt damage, the one
// whose spell or ability aimed at the permanent, or the one whose step began.
const EVENT_PLAYER = /\b(?:defending|that) player controls\b/i;
const namesEventPlayer = effects => (effects || []).some(e => e.targetSeatFromEvent || EVENT_PLAYER.test(String(e.target || '')) ||
  namesEventPlayer(e.then) || namesEventPlayer(e.otherwise));
const STEP_EVENTS = ['upkeep', 'drawStep', 'firstMain', 'beginCombat', 'endCombat', 'secondMain', 'endStep'];
const namedSeatOf = event => event.type === 'becameTarget' ? event.payload?.sourceSide
  : attackDefenderOf(event) ?? (STEP_EVENTS.includes(event.type) ? event.controller : undefined);
// CR 704.3, 603.3 — a creature that enters with no toughness is gone before
// any of its triggers resolves (Lumra with no land in play).
const entersWithoutToughness = (state, subject) => {
  const live = subject?.instanceId && findPermanent(state, subject.instanceId)?.card;
  return !!live && !live.phasedOut && live.toughness != null && /\bcreature\b/i.test(effectiveTypeLine(live, computeStatics(state))) && !(effectiveStats(state, live).toughness > 0);
};
const buildStackItem = (entry, card, controller, event, ability = null) => ({
  instanceId: generateInstanceId('trigger'),
  card: {
    ...((event.type==='dies'&&hasMultipleDeathAbilities(card))||(ability&&event.type!=='dies'&&hasMultipleEventAbilities(card,event.type))?{deferredByResolution:true}:{}),
    name: entry.stackName(card),
    typeLine: 'Triggered Ability',
    manaCost: '',
    cmc: 0,
    // A stamped wrapper narrows its own text too: this string is read
    // VERBATIM by the enactor, and handing it both abilities is the false
    // premise the events.js header warns about.
    rulesText: (ability && (ability.raw || ability.effectText))
      || entry.fallbackRules(card, event) || card.rulesText,
    instanceId: `${card.instanceId}${entry.idSuffix}`,
    isTrigger: true,
    originalCard: card,
    ...(ability?.keyword==='echo'?{upkeepPayment:{kind:'echo',manaCost:ability.effects[0].manaCost,sourceName:card.name,
      cardId:card.instanceId,enteredAt:card.enteredAt??null}}:{}),
    // EDHREC cluster 104 — cumulative upkeep: the cost is priced at
    // resolution, once the age counter is on (upkeepPayments.js).
    ...(ability?.keyword==='cumulativeUpkeep'?{upkeepPayment:{kind:'cumulativeUpkeep',cost:ability.effects[0].cost,manaCost:null,sourceName:card.name,
      cardId:card.instanceId,enteredAt:card.enteredAt??null}}:{}),
    // EDHREC cluster 141 — and "… that player controls" on a damage event
    // (Questing Beast): the seat the damage hit.
    // EDHREC cluster 532 — and a modal trigger's mode that says it (Grenzo,
    // Havoc Raiser's goad): the collapsed mode keeps the stamp.
    ...(ability ? { ability: ability.playerAttack === 'own' || namesEventPlayer(ability.effects) ||
      ability.modes?.some(m => namesEventPlayer(m.effects))
      ? { ...ability, targetSeat: ability.targetSeat ?? namedSeatOf(event) }
      // "… with mana value less than or equal to that spell's mana value" (Hammerhead Tyrant).
      : event.type === 'cast' && event.subject && /\bthat spell['’]s mana value\b/i.test(ability.effects?.map(e => e.target).join(' ') || '')
        ? { ...ability, eventManaValue: spellManaValue(event.subject) }
      // "… target creature you control other than that creature" (Pawpatch Recruit).
      : event.subject && /\bother than that (?:creature|permanent)\b/i.test(ability.effects?.map(e => e.target).join(' ') || '')
        ? { ...ability, notTargetId: event.subject.instanceId }
      // "… target creature you control with lesser mana value": than the one that entered (Clement, the Worrywort).
      : event.subject && ability.effects?.some(e => /^(?!attacking).+ with lesser mana value$/i.test(e.target || ''))
        ? { ...ability, belowManaValue: spellManaValue(event.subject) } : ability } : {})
  },
  controller,
  targetCardId: null,
  countered: false,
  isTrigger: true,
  // Structured context for better enactor prompts (P2 consumes this).
  // 0.6.0 E8 — `subject` is a serializable SNAPSHOT of the triggering card,
  // taken while it is still knowable: Mirrorworks' copy token reads its
  // name/stats/text at resolution, when the artifact may already be gone.
  triggerContext: {
    eventType: event.type,
    subjectName: event.subject?.name || card.name,
    // 0.6.0 E11b review — WHOSE permanent this happened to. Without it a
    // resolution rung re-matching the ability had to assume the
    // controller's own side, which let "another artifact YOU CONTROL"
    // fire off an opponent's artifact dying (Scrap Trawler, confirmed).
    subjectController: event.controller || null,
    payload: event.payload || null,
    subject: event.subject ? {
      ...event.subject,
      instanceId: event.subject.instanceId,
      name: event.subject.name,
      typeLine: event.subject.typeLine || '',
      power: event.subject.power ?? null,
      toughness: event.subject.toughness ?? null,
      rulesText: event.subject.rulesText || '',
      manaCost: event.subject.manaCost || '',
      cmc: event.subject.cmc || 0,
      color: event.subject.color || ''
    } : null
  }
});

// Reflexive abilities are created by a resolving ability. They use its source
// and controller, but are not abilities the permanent has: trigger doublers
// such as Roaming Throne and Panharmonicon do not apply (CR 603.2d, 603.12).
// The caller finishes the resolution/SBAs before ordering and announcing them.
// EDHREC cluster 294 — `extra` is what the gate recorded for its payoff: the
// creature it sacrificed (costPaid), read as a paid cost's record is.
// EDHREC cluster 296 — and what it paid (`payload.paid`: Electro's {X}, read
// as the event's number, "that much").
// EDHREC cluster 365 — a Background observes what its controller's commander
// creatures' granted triggers watch (Guild Artisan's attack): the matcher's
// `ownCommander` scope decides.
const observesCommanderGrant = (listener, side, event, state) => /\bcommander creatures you own have\b/i.test(String(listener?.rulesText || '')) &&
  matchTriggeredAbilities(listener, event.type, { state, controller: side, subjectController: event.controller, subject: event.subject, ...event.payload })
    .some(a => a.scope === 'ownCommander');
export const reflexiveStackItem = (source, controller, ability, extra = {}, payload = null, subject = source) => ({
  ...buildStackItem({stackName:card=>`${card.name} Reflexive Trigger`,idSuffix:'_reflexive'},
    source,controller,{type:'reflexive',controller,subject,...(payload?{payload}:{})},ability),
  ...extra
});
export const stackReflexiveAbility = (state, source, controller, ability, extra = {}) => {
  const item=reflexiveStackItem(source,controller,ability,extra);
  return afterStackPush({...state,stack:[...state.stack,item],logHistory:[...state.logHistory,
    `[Trigger] "${source.name}": its reflexive ability goes on the stack.`]});
};

export const stackPendingUntapTriggers = state => {
  if (!state.pendingUntapTriggers?.length) return state;
  const records=state.pendingUntapTriggers;
  // EDHREC cluster 368 — the once-each-turn stamps of what triggered (Well Rested).
  const stamps=[];
  const items=records.flatMap(r=>{
    const event={type:'untapped',controller:r.controller,subject:r.subject};
    const eventState={...state,...r.eventState};
    const statics=computeStatics(eventState);
    return apnapOrder(eventState).filter(side=>!isEliminated(state,side)).flatMap(side=>
      (eventState[zoneKey(side,'Battlefield')]||[]).flatMap(source=>{
        if(source.phasedOut||hasLostAllAbilities(statics,source))return [];
        const abilities=matchTriggeredAbilities(source,'untapped',{state:eventState,controller:side,subjectController:r.controller,subject:r.subject});
        if(abilities.length)stamps.push({source,side,abilities});
        const copies=1+extraTriggerTimes(eventState,source,side,event);
        return abilities.flatMap(ability=>Array.from({length:copies},()=>buildStackItem(EVENT_CATALOG.untapped,source,side,event,ability)));
      }));
  });
  const stamped=stamps.reduce((st,{source,side,abilities})=>stampOncePerTurn(st,source,side,abilities),state);
  const next={...stamped,pendingUntapTriggers:[],stack:[...(state.stack||[]),...items],
    logHistory:[...(state.logHistory||[]),...items.map(i=>`[Trigger] "${i.triggerContext.subjectName}" became untapped — "${i.card.originalCard.name}" ability goes on the stack.`)]};
  return items.length?afterStackPush(orderSimultaneousTriggers(next,state.stack)):next;
};

export const stackPendingTappedTriggers = (state,ctx={},previousStack=state.stack) => {
  if(!state.pendingTappedTriggers?.length||ctx.deferTappedTriggers)return state;
  // "This ability triggers only once each turn": the second tap of the turn is none.
  let spent=state;
  const records=state.pendingTappedTriggers.filter(r=>{
    if(isEliminated(state,r.controller))return false;
    if(!r.tap||!r.ability.oncePerTurn)return true;
    if(oncePerTurnSpent(r.source,r.ability,spent))return false;
    spent=stampOncePerTurn(spent,r.source,r.controller,[r.ability]);
    return true;
  });
  state=spent;
  const items=records.map(r=>r.tap?{...buildStackItem(EVENT_CATALOG.becameTapped,r.source,r.controller,r.tap,r.ability),tappedName:r.subject.name}:({
    instanceId:generateInstanceId('trigger'),controller:r.controller,isTrigger:true,...(r.source?{tappedName:r.subject.name,tappedSubjectId:r.subject.instanceId,tappedSubjectEnteredAt:r.subject.enteredAt??null}:{}),...(r.subjectController?{tappedSubjectController:r.subjectController}:{}),
    ...(r.manaColors?.length?{manaProducedColors:r.manaColors}:{}),
    card:r.ability?{instanceId:generateInstanceId('trigger_card'),name:`${(r.source||r.subject).name} — tapped`,
      typeLine:'Triggered Ability',isTrigger:true,originalCard:r.source||r.subject,ability:r.ability,rulesText:r.ability.effectText}:
    {instanceId:generateInstanceId('trigger_card'),name:`${r.subject.name} — ${r.grantedTap.sourceName}`,
      typeLine:'Triggered Ability',isTrigger:true,originalCard:r.subject,grantedTap:r.grantedTap,
      rulesText:'This creature and other creatures you control that share a creature type with it each get +2/+0 and gain undying until end of turn.'}
  }));
  const next={...state,stack:[...(state.stack||[]),...items],logHistory:[...(state.logHistory||[]),
    ...items.map(i=>`[Trigger] "${i.tappedName||i.card.originalCard.name}" became tapped — ${i.card.ability?(i.tappedName?`"${i.card.originalCard.name}" ability goes on the stack`:'its ability goes on the stack'):`"${i.card.grantedTap.sourceName}" grants its ability`}.`)]};
  delete next.pendingTappedTriggers;
  if(!items.length)return next;
  const ordered=orderSimultaneousTriggers(afterStackPush(next,state.priorityPlayer),previousStack);
  return ctx.deferTriggerAnnouncement?ordered:orderNewControllerTriggers(ordered,previousStack);
};

/**
 * Emit a game event. Returns { state, fired, stacked }:
 *   fired   — names of registry-known cards whose scripted mutations applied
 *             (callers surface these as trigger toasts)
 *   stacked — names of oracle-matched unknowns pushed as stack triggers
 */
/**
 * The 0.3.0 R4 rung: a card's own oracle text, compiled. Sits between the
 * named registry (exact overrides) and the stack-trigger/enactor fallback, so
 * a triggered ability we can read resolves deterministically with no LLM.
 * Returns the updated state, or null when nothing matched — null means "fall
 * through to the next rung", which keeps the previous behaviour intact.
 */
// 0.5.0 B5, made a FUNNEL in 0.5.1 after review: "it triggers an additional
// time" (Roaming Throne, CR 614) was hand-inserted at four of the ~ten
// emission sites in this file and had already drifted — the observed- and
// scan-mode REGISTRY paths (Blood Artist, Scute Swarm: exactly the
// most-played cards) never doubled while the compiled rung did. Every path
// that applies a trigger's mutations goes through applyTriggerTimes; every
// path that stacks a trigger item goes through stackTriggerCopies; the scan
// registry batch passes `extraCopies` into fireTriggers. The interventions
// rung is the one deliberate exception — a pay/decline choice is not a
// re-applicable mutation list — and says so at its site.
const applyTriggerTimes = (state, listener, side, mutations, ctx, event = null) => {
  // Counted on the table the event was heard on: Teysa Karlov dying with the
  // others still doubles what their deaths trigger (CR 603.2d, 603.10a).
  const times = 1 + extraTriggerTimes(event ? lookbackStateOf(state, event, ctx) : state, listener, side, event);
  let out = state;
  for (let i = 0; i < times; i++) {
    // resolvingCard must be absent: the listener already sits where it belongs
    out = applyMutations(out, mutations, side, { ...ctx, resolvingCard: null });
    if (i > 0) {
      out = { ...out, logHistory: [...out.logHistory, `[Replacement] "${listener.name}" triggers an additional time.`] };
    }
  }
  return out;
};

// Each copy is its own object with its own instanceId, or React keys collide
// and the second one is invisible.
// EDHREC cluster 144 — the phase scan's rule for the observed events too: a
// listener whose every trigger for this event carries an intervening "if"
// that is false does not trigger (CR 603.4) — no inline effect and no
// wrapper for the enactor (Runaway Steam-Kin at three counters, Kederekt
// Parasite without a red permanent) or by the words of their trigger phrases.
const conditionedOut = (listener, side, event, state) => {
  const ctx = { controller: side, subjectController: event.controller, subject: event.subject, ...(event.payload || {}), state };
  return saysNo(listener, event.type, ctx, mayHear) && !matchTriggeredAbilities(listener, event.type, ctx).length;
};

// EDHREC cluster 369 — "whenever a -1/-1 counter is put on a creature"
// (Flourishing Defenses) triggers once for each counter placed together; a
// once-each-turn ability still fires once.
// EDHREC cluster 370 — and "whenever a player mills a nonland card" (Glowing
// One) once for each nonland card in the mill.
const perCounterTimes = (ability, event) => {
  if (ability?.oncePerTurn) return 1;
  if (event.type === 'countersPlaced' && /^whenever an? (?:[\w+/-]+ )?counter is put on\b/i.test(ability?.trigger || ''))
    return Math.max(1, Math.floor(event.payload?.amount || 1));
  if (event.type === 'milled' && /^whenever a player mills a nonland card$/i.test(ability?.trigger || ''))
    return Math.max(1, (event.payload?.milledCards || []).filter(c => !/\bland\b/i.test(c.typeLine || '')).length);
  return 1;
};

const stackTriggerCopies = (state, entry, listener, side, event, triggerState=state) => {
  const copies = 1 + extraTriggerTimes(triggerState, listener, side, event);
  // 0.7.6 V3 — name the ability that fired, when the answer is unambiguous.
  // This funnel already holds everything matchTriggeredAbilities needs,
  // including the live counters that make abilityIsLive pick exactly one
  // Saga chapter. Every match gets a separate stamped item. With no readable
  // match, an unstamped wrapper keeps the whole-card fallback available.
  const matched = matchTriggeredAbilities(listener, event.type, {
    controller: side,
    subjectController: event.controller,
    subject: event.subject,
    ...event.payload,
    state
  });
  // One whose words nobody reads is stamped all the same: resolving it must
  // not fall back to the whole card's text, which would carry it out.
  const unread = matched.length ? null : compileAbilities(listener).find(a => a.unreadTrigger && mayHear(a, event.type));
  const abilities = matched.length ? matched : [unread || null];
  return {
    items: abilities.flatMap(ability => Array.from({ length: copies * perCounterTimes(ability, event) }, () => buildStackItem(entry, listener, side, event, ability)))
      .map(item => event.type === 'etb' && entersWithoutToughness(state, event.subject) ? { ...item, card: { ...item.card, deferredByResolution: true } } : item),
    extraLog: copies > 1 ? [`[Replacement] "${listener.name}" triggers an additional time.`] : [],
    // 0.7.20 ZE — for the once-per-turn stamp at the call sites.
    matched
  };
};

const applyCompiledTriggers = (state, listener, side, event, ctx) => {
  if (ctx.forceStackTriggers) return null;
  if (EVENT_CATALOG[event.type]?.forceStack) return null;
  // Keep separately scoped death abilities individually counterable, rather
  // than applying one clause inline while another waits on the stack.
  if (event.type==='dies'&&hasMultipleDeathAbilities(listener)) return null;
  if (event.type === 'etb' && grantsArtifactTypeWithCounters(listener)) return null;
  if (event.type === 'etb' && entersWithoutToughness(state, event.subject)) return null;
  if (matchTriggeredAbilities(listener, event.type, { controller: side, subjectController: event.controller,
    subject: event.subject, state }).some(a => a.interveningIf?.kind === 'isMonarch' || a.effects?.some(e => e.kind === 'becomeMonarch'))) return null;
  if (matchTriggeredAbilities(listener, event.type, { controller: side, subjectController: event.controller,
    subject: event.subject, state, ...event.payload }).some(a => a.combatDeathRoles || a.goadedAttack || stackedEffectRequired(a))) return null;
  const matchCtx = {
    controller: side,
    subjectController: event.controller,
    subject: event.subject,
    // 0.3.3 U4: the board a conditional is evaluated against.
    state,
    // EDHREC — the whole payload, as every other match site spreads it: a
    // draw's ordinal and draw-step flag are what Faerie Mastermind's and
    // Orcish Bowmasters' matcher arms read, and a compiled match that could
    // not see them stacked a phantom trigger for the enactor instead.
    ...(event.payload || {}),
    // 0.7.1 Q7b — the event's payload, for a clause sized by what just
    // happened. "That player mills that many cards" reads the damage from
    // here; it is nowhere in the card's text.
    damage: event.payload?.damage,
    // Step 2B — the seat the event was aimed at, when its emitter stamped one
    // (`combatDamageToPlayer`'s and `attack`'s `defender`); null otherwise.
    defender: attackDefenderOf(event)
  };
  // EDHREC cluster 240 — two abilities of one listener on this event, one of
  // which cannot resolve inline (Scrapshooter's gift and its targeted
  // destroy): every one stacks. Resolving the inline one here would drop the
  // other — this funnel answers for the whole listener.
  const matchedHere = matchTriggeredAbilities(listener, event.type, matchCtx);
  // So does every one when one has nothing this funnel could apply (exalted
  // beside "it gains double strike", Rafiq of the Many): it would be lost.
  if (matchedHere.length > 1 && matchedHere.some(a => inlineRefused(a) ||
    !compiledTriggerMutations(listener, event.type, { ...matchCtx, stackedAbility: a, happening: true, before: lookedBack }).length)) return null;
  const mutations = compiledTriggerMutations(listener, event.type, { ...matchCtx, happening: true, before: lookedBack });
  if (mutations.length === 0) return null;
  // 0.7.20 ZE — stamp BEFORE applying, so an event the mutations themselves
  // raise (a token entering, a creature dying) cannot re-fire a once-per-turn
  // ability in the same resolution.
  const stamped = stampOncePerTurn(state, listener, side, matchTriggeredAbilities(listener, event.type, matchCtx));
  return applyTriggerTimes(stamped, listener, side, mutations, ctx, event);
};

// EDHREC cluster 295 — one discard instruction, seen whole: after its cards'
// own events, one cardsDiscarded event for the player with how many cards
// they discarded ("that much", "that many"). Called by every discard path.
// Everything `run` takes off the battlefield, told as one departure for each
// controller (mutations.js opens it for a batch; combat damage and the
// state-based actions do so for theirs, CR 510.2, 704.3). "Whenever one or more
// creatures die", whoever controls them, is one trigger for all of them: the
// first event of the batch carries `all`.
export const asOneDeparture = (state, ctx, run) => {
  if (!state || state.departureLedger || !leaveBatchListened(state)) return run(state);
  const open = { ...state, departureLedger: [] }, out = run(open);
  if (out === open) return state;
  if (!out || !Array.isArray(out.departureLedger)) return out;
  const { departureLedger: left, ...rest } = out;
  // Heard by what was on the battlefield before they left, one of them included (CR 603.10a).
  return [...new Set(left.map(item => item.controller))].reduce((next, seat, i) => emitEvent(next, { type: 'leftBatch', controller: seat,
    payload: { left: left.filter(item => item.controller === seat), all: i ? [] : left } }, { ...ctx, beforeBattlefieldState: state, forceStackTriggers: true }).state, rest);
};
export const emitDiscardBatch = (state, seat, cards, ctx = {}) => cards?.length
  ? emitEvent(state, { type: 'cardsDiscarded', controller: seat, subject: null,
    payload: { count: cards.length, cards: cards.map(c => ({ instanceId: c?.instanceId, name: c?.name, typeLine: c?.typeLine || '', cmc: c?.cmc ?? null, manaCost: c?.manaCost || '' })), nonland: cards.filter(c => !/\bland\b/i.test(c?.typeLine || '')).length } }, ctx).state
  : state;

// EDHREC cluster 353 — a commander's clauses that function from the command
// zone (eminence's "if Edgar is in the command zone or on the battlefield",
// Oloro's "if Oloro is in the command zone"): the commander in `side`'s
// command zone as a listener carrying only those clauses, the way a
// graveyard card listens with its graveyard-return clauses alone.
const commandZoneListeners = (state, side) => commandersInZone(state[zoneKey(side, 'CommandZone')]).flatMap(({ commander }) => {
  const abilities = compileAbilities(commander).filter(a => a.kind === 'triggered' && a.interveningIf?.kind === 'boardTrigger' &&
    COMMAND_ZONE_CONDITIONS.has(a.interveningIf.condition));
  return abilities.length ? [{ ...commander, rulesText: abilities.map(a => a.raw).join('\n') }] : [];
});

// EDHREC cluster 534 — what a change of day and night raises (engine/
// dayNight.js reports it, and the TRANSFORM applier its own transform): one
// `transformed` event per permanent that turned over and listens for it,
// then one `dayNightChanged` event when day became night or night became day.
// EDHREC cluster 548 — any permanent's own "transforms into" (Havengul
// Mystery, a land), and an Equipment that watches the creature it is on
// ("When equipped creature transforms", Neglected Heirloom).
const TRANSFORMS_INTO = /\bwhen(?:ever)? this (?:creature|land|artifact|enchantment|permanent) (?:enters or )?transforms into\b/i;
const HOST_TRANSFORMS = /\bwhen(?:ever)? equipped creature transforms\b/i;
export const listensToTransform = card => TRANSFORMS_INTO.test(String(card?.rulesText || ''));
/** Does the permanent's own text, or an Equipment attached to it, listen for its transform? */
export const transformHeard = (state, card) => listensToTransform(card) ||
  allOf(state, 'Battlefield').some(c => !c.phasedOut && c.attachedTo === card?.instanceId && HOST_TRANSFORMS.test(String(c.rulesText || '')));
export const emitDayNight = (state, { transformed = [], changed = false } = {}, ctx = {}) => {
  let next = state;
  for (const id of transformed) {
    const found = findPermanent(next, id);
    if (found && transformHeard(next, found.card)) next = emitEvent(next, { type: 'transformed', controller: found.seat, subject: found.card }, ctx).state;
  }
  if (changed) next = emitEvent(next, { type: 'dayNightChanged', controller: next.activePlayer, subject: null, payload: { dayNight: next.dayNight } }, ctx).state;
  return next;
};

export const emitEvent = (state, event, ctx = {}) => {
  // EDHREC cluster 534 — what the untap step's day/night check turned (the
  // turn wrap cannot emit; it stamps `dayNightTurned`) triggers as the
  // upkeep begins, ahead of the upkeep's own triggers.
  if (event.type === 'upkeep' && state.dayNightTurned) {
    const { dayNightTurned, ...rest } = state;
    state = emitDayNight(rest, dayNightTurned, { ...ctx, forceStackTriggers: true, deferTriggerAnnouncement: true });
  }
  // EDHREC cluster 242 — mayhem's "if you discarded it this turn": the card,
  // wherever it was discarded to its graveyard, remembers the turn.
  if (event.type === 'discard' && event.subject?.instanceId) state = stampDiscarded(state, event.subject.instanceId);
  // Count beginning-of-upkeep events, not turns: extra upkeeps count too.
  // Increment before resolving any observers so entries during this upkeep
  // qualify at the next one, even when both occur in the same turn.
  if(event.type==='upkeep')state={...state,upkeepsBegun:{...state.upkeepsBegun,
    [event.controller]:(state.upkeepsBegun?.[event.controller]||0)+1}};
  if(event.type==='attack')event={...event,payload:{...event.payload,attackingAlone:event.batchSize!=null?event.batchSize===1:
    (state[zoneKey(event.controller,'Battlefield')]||[]).filter(c=>c.attacking&&!c.phasedOut).length===1}};
  const next=event.type==='playFromExile'?consumeSharedExilePlay(state,event,generateInstanceId):state;
  const shared=next!==state,land=/\bland\b/i.test(event.subject?.typeLine||'');
  const result=emitEventCore(next,event,shared?{...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true}:ctx);
  if(shared&&!land){
    // Other play-from-exile observers (Prosper) wait for casting to finish
    // alongside the refill, so neither their effects nor priority occur early.
    const old=new Set((state.stack||[]).map(i=>i.instanceId));
    const waiting=result.state.stack.filter(i=>!old.has(i.instanceId));
    return {...result,state:{...result.state,stack:result.state.stack.filter(i=>old.has(i.instanceId)),
      pendingSharedExilePlays:[...result.state.pendingSharedExilePlays,...waiting.map(item=>({cardId:event.subject.instanceId,item}))]}};
  }
  if(shared&&land){
    const ordered=orderSimultaneousTriggers(result.state,state.stack);
    return {...result,state:ctx.deferTriggerAnnouncement?ordered:orderNewControllerTriggers(ordered,state.stack)};
  }
  return result;
};
// The table an event is heard on: departures are heard by what was there right
// before them (CR 603.10a), everything else by what is there now.
const DEPARTURES = new Set(['dies', 'leavesBattlefield', 'sacrificed', 'leftBatch']);
const lookbackStateOf = (state, event, ctx) => ctx.eventBattlefieldState || (DEPARTURES.has(event.type) && ctx.beforeBattlefieldState) || state;
// What a card already did this turn for the first of them is marked on the permanent as it is now, not on the one that was
// there before: "this ability triggers only once each turn" (Spiteful Banditry, when several creatures die together).
const withOnceMarks = (before, now, fieldKey) => {
  const field = before[fieldKey] || [], marked = (now[fieldKey] || []).filter(c => c.oncePerTurnFired);
  return !marked.length ? field : field.map(c => {
    const live = marked.find(m => m.instanceId === c.instanceId && (m.enteredAt ?? null) === (c.enteredAt ?? null));
    return live && live.oncePerTurnFired !== c.oncePerTurnFired ? { ...c, oncePerTurnFired: live.oncePerTurnFired } : c;
  });
};
const doublesTriggers=rememberText(text=>{const c={rulesText:text};
  return hasTypeTriggerDoubler(c)||hasSpellTriggerDoubler(c)||hasScopedTriggerDoubler(c)||text.split('\n').some(line=>powerTriggerDoublerOf(line.trim()));});
const emitEventCore = (state, event, ctx = {}) => {
  const observerState=ctx.eventBattlefieldState||state;
  // Separate trigger instances need their own response windows and choices.
  // Use the look-back battlefield for simultaneous deaths, just as the
  // doubling evaluator does when it counts those instances.
  const powerState=lookbackStateOf(state,event,ctx);
  const powerDoublers=seatsOf(powerState).flatMap(seat=>saying(powerState[zoneKey(seat,'Battlefield')],doublesTriggers)).filter(c=>!c.phasedOut);
  if(powerDoublers.length&&powerDoublers.some(c=>!hasLostAllAbilities(computeStatics(powerState),c)))ctx={...ctx,forceStackTriggers:true};
  if(splitSecondSpell(state))ctx={...ctx,forceStackTriggers:true};
  if(event.type==='cast'&&allOf(observerState,'Battlefield').some(c=>compileAbilities(c).some(a=>isMagecraftTrigger(a.trigger))))ctx={...ctx,forceStackTriggers:true};
  const copyListeners=opposingEntryCopyListeners(observerState,event);
  if(copyListeners.length)ctx={...ctx,forceStackTriggers:true};
  // EDHREC cluster 154 — and how many ("a Treasure token for each creature
  // that died this turn", Mahadi), counted per death event.
  if(event.type==='dies'&&!leftGameEvent(event)&&/\bcreature\b/i.test(event.subject?.lastKnownTypeLine||event.subject?.typeLine||''))
    state={...state,creatureDiedThisTurn:true,creaturesDiedThisTurn:(Number(state.creaturesDiedThisTurn)||0)+1,
      // EDHREC cluster 284 — and the nontoken ones (Gadrak, the Crown-Scourge).
      ...(event.subject?.isToken?{}:{nontokenCreaturesDiedThisTurn:(Number(state.nontokenCreaturesDiedThisTurn)||0)+1}),
      // EDHREC cluster 290 — and under whose control (Barrensteppe Siege's Mardu).
      ...(event.controller?{creatureDeathsBySeatThisTurn:{...(state.creatureDeathsBySeatThisTurn||{}),[event.controller]:(Number(state.creatureDeathsBySeatThisTurn?.[event.controller])||0)+1}}:{})};
  // EDHREC cluster 284 — the turn's discards (The Raven Man) and entries
  // (Éowyn's "another Human entered", Gyome's nontoken creatures), per seat.
  if(event.type==='discard'&&event.controller)
    state={...state,discardsThisTurn:{...(state.discardsThisTurn||{}),[event.controller]:(Number(state.discardsThisTurn?.[event.controller])||0)+1}};
  if(event.type==='librarySearched'&&event.controller&&!state.librariesSearchedThisTurn?.[event.controller])
    state={...state,librariesSearchedThisTurn:{...(state.librariesSearchedThisTurn||{}),[event.controller]:true}};
  if(event.type==='etb'&&event.subject&&event.controller){
    const s=event.subject,colors=[...cardColors(s)],entry={instanceId:s.instanceId,name:s.name,typeLine:s.typeLine||'',...(colors.length?{colors}:{}),...(s.isToken?{isToken:true}:{})};
    state={...state,entriesThisTurn:{...(state.entriesThisTurn||{}),[event.controller]:[...(state.entriesThisTurn?.[event.controller]||[]),entry]}};
  }
  const inherent = monarchTriggerFor(state, event);
  // EDHREC cluster 555 — the initiative's upkeep venture and combat-damage steal.
  const initiative = initiativeTriggerFor(state, event);
  const rebound = reboundTriggersFor(state, event, generateInstanceId);
  // EDHREC cluster 553 — paradigm's copy at the precombat main phase (engine/paradigm.js).
  const paradigm = paradigmTriggersFor(rebound.state, event, generateInstanceId);
  // EDHREC cluster 561 — epic's upkeep copy (engine/epic.js).
  const epic = epicTriggersFor(paradigm.state, event, generateInstanceId);
  const suspend=suspendTriggersFor(epic.state,event,generateInstanceId);
  const payments=upkeepPaymentTriggersFor(suspend.state,event,generateInstanceId);
  const draws = upkeepDrawTriggersFor(payments.state, event, generateInstanceId);
  const departures = departureTriggersFor(draws.state, event, generateInstanceId);
  const upkeepDepartures0 = upkeepDepartureTriggersFor(departures.state, event, generateInstanceId);
  // EDHREC cluster 131 — the end-of-combat sacrifices (the Ring's third ability).
  const endCombatDepartures = endCombatDepartureTriggersFor(upkeepDepartures0.state, event, generateInstanceId);
  const upkeepDepartures = { state: endCombatDepartures.state, items: [...upkeepDepartures0.items, ...endCombatDepartures.items] };
  // EDHREC cluster 122 — "At the beginning of that turn's end step, you lose the game."
  const extraTurnLoss = extraTurnLossTriggersFor(upkeepDepartures.state, event, generateInstanceId);
  const emblems = artifactEmblemTriggersFor(extraTurnLoss.state,event,generateInstanceId);
  // EDHREC cluster 131 — the Ring emblem's own triggers (levels 2-4).
  const ring = ringTriggersFor(emblems.state,event,generateInstanceId);
  // EDHREC cluster 143 — a quoted emblem's trigger (Chandra's "Whenever you
  // cast a spell, this emblem deals 5 damage to any target").
  const quotedEmblems = quotedEmblemTriggersFor(ring.state,event,buildStackItem,EVENT_CATALOG[event.type]);
  const undying=undyingTriggersFor(ring.state,event,ctx,generateInstanceId);
  // EDHREC cluster 211 — a discarded madness card goes on to exile and its madness trigger stacks.
  const madness=madnessTriggersFor(undying.state,event,generateInstanceId);
  // EDHREC cluster 216 — an earthbent land that died or was exiled returns tapped.
  const earthbend=earthbendTriggersFor(madness.state,event,generateInstanceId);
  // EDHREC cluster 218 — a blitzed creature's "When this creature dies, draw a card."
  const blitz=blitzDeathTriggersFor(earthbend.state,event,generateInstanceId);
  // EDHREC cluster 259 — a creature with a card encoded on it dealt combat damage to a player.
  const cipher=cipherTriggersFor(blitz.state,event,generateInstanceId);
  let result = insertMonarchTrigger(state, emitCardEvent(cipher.state, event, ctx), inherent);
  // EDHREC cluster 298 — Forth Eorlingas!'s crown for this turn's combat damage.
  result = insertMonarchTrigger(state, result, combatMonarchTriggerFor(result.state, event));
  result = insertMonarchTrigger(state, result, initiative, 'The Initiative');
  if(ctx.forceStackTriggers){
    const old=new Set((state.stack||[]).map(i=>i.instanceId));
    result={...result,state:{...result.state,stack:(result.state.stack||[]).map(i=>old.has(i.instanceId)?i:
      {...i,card:{...i.card,deferredByResolution:true}})}};
  }
  const granted=event.type==='damageDealt'&&event.payload?.targetKind==='player'&&event.payload.damage>0&&!isEliminated(state,event.controller)
    ?(event.payload.grantedAbilities||[]).filter(g=>g.castBy&&g.castBy===event.payload.defender).flatMap((g,i)=>
      Array.from({length:1+extraTriggerTimes(ctx.beforeBattlefieldState||state,event.subject,event.controller,event)},()=>
        buildStackItem({...EVENT_CATALOG.damageDealt,stackName:c=>`${c.name} — ${g.sourceName}`},event.subject,event.controller,event,damageGrantAbility(g,i)))):[];
  const combatTokenGrants=event.type==='damageDealt'&&event.payload?.isCombat&&event.payload.damage>0&&!isEliminated(state,event.controller)
    ?(event.payload.combatTokenGrants||[]).filter(g=>g.targets.includes(event.payload.targetKind==='player'?'player':/\bplaneswalker\b/i.test(event.payload.targetTypeLine||'')?'planeswalker':'other')).flatMap((g,i)=>
      Array.from({length:1+extraTriggerTimes(observerState,event.subject,event.controller,event)},()=>
        buildStackItem({...EVENT_CATALOG.damageDealt,stackName:c=>`${c.name} — ${g.sourceName}`},event.subject,event.controller,event,grantedDamageTokenAbility(g,i)))):[];
  const attackingGrants = event.type === 'attack' && event.subject && !isEliminated(state, event.controller)
    ? activeAttackGrants(event.subject, computeStatics(observerState)).flatMap((grant, index) =>
      Array.from({length:1 + extraTriggerTimes(observerState,event.subject,event.controller,event,computeStatics(observerState))}, () => {
        const item = buildStackItem(EVENT_CATALOG.attack,event.subject,event.controller,event,attackGrantAbility(grant,index));
        // EDHREC cluster 344 — a manland's counter (Raging Ravine) resolves
        // through the stacked trigger's own emitter; the tokens keep theirs.
        return grant.kind === 'attackCounter' ? { ...item, card: { ...item.card, deferredByResolution: true } } : item;
      })) : [];
  const deathReturnGrants=event.type==='dies'&&!leftGameEvent(event)&&event.subject&&!isEliminated(state,event.controller)
    ?activeDeathReturnGrants(event.subject,computeStatics(powerState)).flatMap((grant,index)=>
      Array.from({length:1+extraTriggerTimes(powerState,event.subject,event.controller,event)},()=>
        buildStackItem({...EVENT_CATALOG.dies,stackName:c=>`${c.name} — ${grant.sourceName}`},event.subject,event.controller,event,deathReturnGrantAbility(grant,index)))):[];
  // EDHREC cluster 529 — "When that creature dies, its owner loses the game" (The Deck of Many Things).
  // EDHREC cluster 547 — "When this creature dies this turn, return it … transformed" (Golden Guardian).
  const deathLosses=leftGameEvent(event)?[]:[...deathLossTriggersFor(state,event,generateInstanceId),...deathReturnTransformedTriggersFor(state,event,generateInstanceId)];
  // EDHREC cluster 546 — "Whenever that creature deals combat damage to a player this combat, …" (Stensian Sanguinist).
  const combatHitPrepares=combatHitPrepareTriggersFor(state,event,generateInstanceId);
  const entryCopies=opposingEntryCopyTriggers(state,result.state,event,copyListeners,observerState);
  const myriad = myriadTriggersFor(observerState, event, (card, side, ev, ability) =>
    buildStackItem({ ...EVENT_CATALOG.attack, stackName: c => `${c.name} Myriad` }, card, side, ev, ability));
  const annihilator = grantedAnnihilatorTriggersFor(observerState, event, (card, side, ev, ability) =>
    buildStackItem({ ...EVENT_CATALOG.attack, stackName: c => `${c.name} ${ability.raw}` }, card, side, ev, ability));
  // EDHREC cluster 354 — granted prowess and mobilize (Wizard's Staff, Infantry Shield).
  const grantedProwess = grantedProwessTriggersFor(observerState, event, (card, side, ev, ability) =>
    buildStackItem({ ...EVENT_CATALOG.cast, stackName: c => `${c.name} Prowess` }, card, side, ev, ability));
  const grantedMobilize = grantedMobilizeTriggersFor(observerState, event, (card, side, ev, ability) =>
    buildStackItem({ ...EVENT_CATALOG.attack, stackName: c => `${c.name} ${ability.raw}` }, card, side, ev, ability));
  // EDHREC cluster 466 — granted exalted (Sublime Archangel, Rammas Echor).
  const grantedExalted = grantedExaltedTriggersFor(observerState, event, (card, side, ev, ability) =>
    buildStackItem({ ...EVENT_CATALOG.attack, stackName: c => `${c.name} Exalted` }, card, side, ev, ability));
  const grantedAfflict = grantedAfflictTriggersFor(observerState, event, (card, side, ev, ability) =>
    buildStackItem({ ...EVENT_CATALOG.becomesBlocked, stackName: c => `${c.name} ${ability.raw}` }, card, side, ev, ability));
  // EDHREC cluster 560 — granted provoke, rampage, and poisonous.
  const grantedProvoke = grantedProvokeTriggersFor(observerState, event, (card, side, ev, ability) =>
    buildStackItem({ ...EVENT_CATALOG.attack, stackName: c => `${c.name} Provoke` }, card, side, ev, ability));
  const grantedRampage = grantedRampageTriggersFor(observerState, event, (card, side, ev, ability) =>
    buildStackItem({ ...EVENT_CATALOG.becomesBlocked, stackName: c => `${c.name} ${ability.raw}` }, card, side, ev, ability));
  const grantedPoisonous = grantedPoisonousTriggersFor(observerState, event, (card, side, ev, ability) =>
    buildStackItem({ ...EVENT_CATALOG.combatDamageToPlayer, stackName: c => `${c.name} ${ability.raw}` }, card, side, ev, ability));
  const grantedRenown = grantedRenownTriggersFor(observerState, event, (card, side, ev, ability) =>
    buildStackItem({ ...EVENT_CATALOG.combatDamageToPlayer, stackName: c => `${c.name} ${ability.raw}` }, card, side, ev, ability));
  const extra = [...annihilator,...grantedProwess,...grantedMobilize,...grantedExalted,...grantedAfflict,...grantedRenown,...grantedProvoke,...grantedRampage,...grantedPoisonous,...myriad,...deathReturnGrants,...deathLosses,...combatHitPrepares,...combatTokenGrants,...entryCopies,...attackingGrants,...granted,...rebound.items,...paradigm.items,...epic.items,...suspend.items,...madness.items,...earthbend.items,...blitz.items,...cipher.items,...payments.items, ...draws.items, ...departures.items,...upkeepDepartures.items,...extraTurnLoss.items,...emblems.items,...ring.items,...quotedEmblems,...undying.items, ...extortTriggersFor(state, event, (card,side,ev,ability) =>
    buildStackItem({...EVENT_CATALOG.cast, stackName: c=>`${c.name} Extort`},card,side,ev,ability))];
  if (!extra.length) return ctx.deferTriggerAnnouncement ? result : {...result,state:orderCopyEntryTriggers(orderLifeLossTriggers(result.state,event,state.stack),event,state.stack)};
  const existing = new Set((state.stack || []).map(i => i.instanceId));
  const prior = (result.state.stack || []).filter(i => existing.has(i.instanceId));
  const order = apnapOrder(result.state);
  const fresh = [...(result.state.stack || []).filter(i => !existing.has(i.instanceId)), ...extra]
    .sort((a, b) => triggerStage(a)-triggerStage(b)||order.indexOf(a.controller) - order.indexOf(b.controller));
  const next=afterStackPush({ ...result.state, stack: [...prior, ...fresh],
    logHistory:[...(result.state.logHistory||[]),...granted.map(i=>`[Trigger] ${labelFor(i.controller)} puts "${i.card.name}" on the Stack after damage.`),
      ...deathReturnGrants.map(i=>`[Trigger] ${labelFor(i.controller)} puts "${i.card.name}" on the Stack after its creature dies.`)] });
  return { ...result, stacked: [...result.stacked, ...extra.map(i => i.card.name)],
    state: ctx.deferTriggerAnnouncement ? next : entryCopies.length?orderNewControllerTriggers(next,state.stack):orderLifeLossTriggers(next,event,state.stack) };
};

// Triggers from one simultaneous event form one APNAP group, even when the
// event reports several casualties separately. Existing stack items stay put.
const emitCardEvent = (state, event, ctx = {}) => {
  const entry = EVENT_CATALOG[event.type];
  if (!entry) return { state, fired: [], stacked: [] };
  // Step 2B (CR 700.4) — a `dies` for an object that left the GAME with its
  // seat is refused whole: registry observers (Blood Artist) fire before the
  // catalog's `observes` gate is consulted, so that gate alone cannot say no.
  if (event.type === 'dies' && leftGameEvent(event)) return { state, fired: [], stacked: [] };

  // 0.7.21 ZH — a permanent that has lost all its abilities (a transform
  // Aura is on it) neither triggers nor observes. Read once per event, off
  // the state the event arrived with; every listener walk below asks it.
  // Reported live: Dr. Eggman under Imprisoned in the Moon fired its end-step
  // trigger every turn while the card said it was a land with no abilities.
  const lookback = lookbackStateOf(state, event, ctx);
  const held = lookedBack;
  lookedBack = lookback;
  try { return deliverCardEvent(state, event, ctx, entry, lookback); } finally { lookedBack = held; }
};
const TRIGGERS = /\b(?:when(?:ever)?|at the beginning)\b/i;
/**
 * The card's text without its reminders and without what a token it makes will
 * say (Chocobo Camp's Bird). The reminder of a keyword the card simply has and
 * nobody reads ("soulshift X (When this creature dies, …)") is its trigger.
 */
const ownWords = c => String(c.rulesText || '').replace(/([^\n()]*)\(([^()]*)\)/g, (all, before, reminder) =>
  /^(?:when(?:ever)?|at the beginning)\b/i.test(reminder) && !/\b(?:as long as|until|gains?|tokens?)\b/i.test(before) &&
    !compileAbilities(c).some(a => a.keyword && (a.kind === 'triggered' || a.keyword === 'haunt') && before.toLowerCase().includes(a.keyword)) ? all : before)
  .replace(/\b(?:tokens?|except (?:it|he|she))\b[^".]*"[^"]*"(?:,? and "[^"]*")*/gi, '');
/** Is every trigger the card prints one that is read, and none of them about this event? "Attacks a player and isn't blocked" (Master of Cruelties) is not told by the attack. */
const nothingLeftToHear = rememberReads(c => TRIGGERS.test(c.rulesText || '') && !TRIGGERS.test(compileAbilities(c)
  .filter(a => a.kind === 'triggered' && a.trigger && !a.unreadTrigger && triggerEventsOf(a.trigger).length)
  .reduce((text, a) => text.replace(a.trigger, ''), ownWords(c))));
// The triggers a card has, each with the events it hears.
const triggersHeard = rememberReads(c => compileAbilities(c).filter(a => a.kind === 'triggered').map(ability => ({ ability, events: triggerEventsOf(ability.trigger) })));
/**
 * The only events this card can have anything to say about, whatever the table
 * looks like, or null where its words leave it open. Each permanent is asked
 * about each event: on a large board nearly all of them have no part in it.
 */
const partIn = rememberReads(c => {
  const heard = triggersHeard(c);
  if (nothingLeftToHear(c)) return new Set(heard.flatMap(t => t.events));
  return heard.length || TRIGGERS.test(c.rulesText || '') || compileIntervention(c) ? null : new Set(registeredEvents(c));
});
const partOf = new WeakMap();
const hasNoPart = (c, type) => {
  let known = partOf.get(c);
  if (!known || known.text !== c.rulesText || known.name !== c.name || known.line !== c.typeLine || known.merged !== c.mergedCards || known.added !== c.copyAddedAbilities)
    partOf.set(c, known = { text: c.rulesText, name: c.name, line: c.typeLine, merged: c.mergedCards, added: c.copyAddedAbilities, events: c.copyAddedAbilities?.length ? null : partIn(c) });
  return !!known.events && !known.events.has(type);
};
const deliverCardEvent = (state, event, ctx, entry, lookback) => {
  let silencedMap = null; // worked out for the first card that could hear it
  const silenced = (c, side = event.controller) => {
    silencedMap ||= computeStatics(lookback);
    if(c.phasedOut||hasLostAllAbilities(silencedMap,c)||triggerIsSuppressed(lookback,c,side,event,silencedMap))return true;
    const relevant=triggersHeard(c).filter(t=>t.events.includes(event.type)).map(t=>t.ability);
    // A readable inactive mode/chapter is a definite no. Letting the broad
    // text fallback see it creates phantom triggers from unchosen modes.
    // Nor is the reminder of a keyword the card may yet have ("has persist as
    // long as …") a trigger of its own, or one read to be about something else.
    if(!relevant.length&&!c.copyAddedAbilities?.length&&nothingLeftToHear(c))return true;
    return relevant.length>0&&relevant.every(a=>a.stage&&!(a.stage.kind==='chapter'&&event.type==='sagaChapter'?chapterReached(c,a,state,event.payload):abilityIsLive(c,a))||
      onlyFromGraveyard(c,a,lookback)||
      // "Commander creatures you own have "…"" (Agent of the Iron Throne) with no such commander there: nobody has it.
      a.scope==='ownCommander'&&!ownCommanderCreatures(lookback,side).length);
  };

  const controller = event.controller;
  const field = state[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || [];
  let updated = entry.preScan ? entry.preScan(state, controller) : state;
  const fired = [];
  const stacked = [];

  // Step 2B — a seat that has LEFT THE GAME controls no trigger: nothing it
  // would control goes on the stack (the CR 800.4 sub-rule on triggers, §7
  // clause 5). A seat is departed when its record says so, OR when this very
  // event is its departure (`leftGame` — `emitPermanentLeft` stamps the seat
  // whose objects are leaving, which 2D may emit before the record is
  // written). Every mode below asks this: the subject's own trigger, the
  // step-owner scan, and each seat of the observed walk. An unknown token is
  // nobody's seat and is never "departed".
  const departedSeat = leftGameEvent(event) ? asSeat(event.departed, null) : null;
  const departed = (seat) => {
    const id = asSeat(seat, null);
    return !!id && (id === departedSeat || isEliminated(state, id));
  };

  if (entry.mode === 'subject') {
    const card = event.subject;
    if (!card) return { state, fired, stacked };
    if (silenced(card)) return { state: updated, fired, stacked };
    if (departed(controller)) return { state: updated, fired, stacked };
    // A printed level-2 trigger is not a fallback trigger for reaching 3.
    if(event.type==='classLevel'&&!matchTriggeredAbilities(card,event.type,{controller,
      subjectController:controller,subject:card,state:updated,...event.payload}).length)return {state:updated,fired,stacked};

    if (!ctx.forceStackTriggers && !card.copyAddedAbilities?.length && hasRegisteredTrigger(event.type, card)) {
      const mutations = fireTriggers(event.type, {
        state: updated,
        battlefield: field, controller, card, damage: event.payload?.damage
      });
      updated = applyTriggerTimes(updated, card, controller, mutations, ctx, event);
      fired.push(card.name);
    } else if (matchesPatterns(entry, card) && selfConditionsAllow(updated, card, event)) {
      const compiled = applyCompiledTriggers(updated, card, controller, event, ctx);
      if (compiled) {
        updated = compiled;
        fired.push(card.name);
      } else {
        // An ability that triggers an additional time goes on the stack an
        // additional time.
        const { items, extraLog, matched } = stackTriggerCopies(updated, entry, card, controller, event);
        updated = {
          ...stampOncePerTurn(updated, card, controller, matched),
          stack: [...(updated.stack || []), ...items],
          logHistory: [...updated.logHistory, entry.stackLog([card.name], event), ...extraLog]
        };
        stacked.push(card.name);
      }
    }
    return { state: updated, fired, stacked };
  }

  if (entry.mode === 'observed') {
    const subject = event.subject;

    // 1. The subject's own trigger ("When ~ dies/attacks"). For dies the card
    //    has already left the battlefield, so it must be checked explicitly.
    //    Step 2B — never for a seat that has left the game: no trigger it
    //    would control goes on the stack (the CR 800.4 sub-rule on triggers).
    if (entry.checkSubject && subject && !hasNoPart(subject, event.type) && !silenced(subject) && !departed(controller)) {
      if (!ctx.forceStackTriggers && !subject.copyAddedAbilities?.length && !entry.subjectSkipsRegistry && hasRegisteredTrigger(event.type, subject)) {
        const mutations = fireTriggers(event.type, {
          // 0.7.1 Q7 — `damage` alongside `payload`. Subject mode passed
          // `damage: event.payload?.damage` and this branch passed only
          // `payload`, so moving combatDamageToPlayer over here silently
          // starved every registry entry that counts it — Lathril made zero
          // Elf Warriors, and its own test was the only thing that said so.
          state: updated,
          battlefield: field, controller, card: subject, subject,
          subjectController: controller, payload: event.payload,
          damage: event.payload?.damage
        });
        // A registry entry's `when` filter may decline this event; only a
        // non-empty mutation list counts as the trigger actually firing
        if (mutations.length > 0) {
          updated = applyTriggerTimes(updated, subject, controller, mutations, ctx, event);
          fired.push(subject.name);
        }
      // A spell being cast hears only "when you cast this spell": what it
      // would hear as a permanent waits for it to be one (CR 113.6).
      } else if ((entry.selfMatches?.(subject, event, updated) || !['cast', 'discard'].includes(event.type) && heardBy(subject, controller, event, updated) || speaksOfItself(subject, controller, event, updated)) && selfConditionsAllow(updated,subject,event) &&
        // 0.7.6 V4 — …unless being a TOKEN silences every ability it would
        // have had for this event. An empty mutation list means "stack it for
        // the enactor", and a Gruff Triplets token must not hand an LLM its
        // own "if it isn't a token, create two copies of it".
        !tokenSilencesTriggers(subject, event.type, {
          controller, subjectController: event.controller, subject, state: updated
        })) {
        const compiled = applyCompiledTriggers(updated, subject, controller, event, ctx);
        if (compiled) {
          updated = compiled;
          fired.push(subject.name);
        } else {
          const { items, extraLog, matched } = stackTriggerCopies(updated, entry, subject, controller, event,
            lookback);
          updated = {
            ...stampOncePerTurn(updated, subject, controller, matched),
            stack: [...(updated.stack || []), ...items],
            logHistory: extraLog.length > 0 ? [...updated.logHistory, ...extraLog] : updated.logHistory
          };
          stacked.push(subject.name);
        }
      }
    }

    // 2. Observers on every LIVE seat's battlefield in APNAP order (CR 101.4,
    //    603.3b): the active seat's first — their triggers stack first and
    //    resolve last — then each other live seat in turn order. A seat that
    //    has left the game is not in the walk — nor is the seat this very
    //    event departs (`leftGame`), whose record 2D may not have written yet
    //    — so a listener it still controls (the sweep runs after this event)
    //    never fires (step 2B).
    const sides = apnapOrder(state).filter(side => !departed(side));
    const newItems = [];
    // Play report 2026-10-27 — a human's tax is a request, not a stack
    // object: the log said '"Swords to Plowshares" is cast — "Rhystic Study"
    // trigger(s) go on the Stack' while the stack held Swords alone and the
    // tax modal stood over the table. The name stays in `stacked` (callers
    // aggregate it as "something triggered"); only the log line tells the
    // two apart.
    const taxAsks = [];
    sides.forEach(side => {
      const sideField = lookback === state ? updated[zoneKey(side, 'Battlefield')] || [] : withOnceMarks(lookback, updated, zoneKey(side, 'Battlefield'));
      // "Whenever a source deals damage to this creature" (Nested Ghoul) has
      // triggered as the damage was dealt, though the creature died of it.
      const gone = event.damaged?.side === side && !findPermanent(updated, event.damaged.card.instanceId) && !sideField.some(c => c.instanceId === event.damaged.card.instanceId) ? [event.damaged.card] : [];
      [...sideField.map(onBoard), ...gone, ...graveyardListeners(updated, side), ...commandZoneListeners(updated, side)].forEach(listener => {
        if (subject && listener.instanceId === subject.instanceId) return;
        if (hasNoPart(listener, event.type) || silenced(listener, side)) return;

        // Intervention ("unless … pays"): the event's ACTOR chooses. The player
        // gets a modal via state.pendingTaxRequests; the AI pays only when its
        // floating pool already covers the tax (it rarely holds mana open).
        // DELIBERATELY outside the trigger-count funnel: a pay/decline choice
        // is not a re-applicable mutation list, so a Roaming Throne naming an
        // intervention card's type does not double its tax. Known limit.
        // The ladder, unchanged: a named registry entry is an exact override,
        // and only if there is none does the card's own text get compiled
        // (0.4.2 Y5). Same order as every other rung in this engine.
        let intervention = getInterventionEntry(event.type, listener, {
          controller: side, subjectController: controller, subject, card: listener
        });
        if (!intervention) {
          const compiled = compileIntervention(listener);
          // EDHREC cluster 412 — an attack's defending player (Kazuul's "if you're the defending player").
          if (compiled && compiled.event === event.type &&
              compiled.when({ controller: side, subjectController: controller, subject, state: updated, defender: event.defender ?? event.payload?.defender ?? null })) {
            intervention = compiled;
          }
        }
        if (intervention) {
          const iv = intervention.intervention;
          const promptText = iv.prompt({ controller: side, subject });
          // Step 2B — the actor's KIND, never its id (PROJECT_STATE §2aj rule
          // 1): a human actor gets the modal; any AI seat — the opponent, a
          // third seat, or an AI playing the human's chair — pays from ITS
          // own floating pool by the rule below. (An AI in the human's chair
          // used to get the request and the table's auto-answer; it now
          // takes the same policy as every other AI seat.)
          const actor = asSeat(controller, 'ai');
          if (seatIsHuman(state, actor)) {
            updated = {
              ...updated,
              pendingTaxRequests: [...(updated.pendingTaxRequests || []), {
                type: 'taxChoice',
                cardName: listener.name,
                // Play report 2026-09-22 — the listener itself, so a tax the
                // registry does not name (a COMPILED intervention: Esper
                // Sentinel's family) can be compiled back at the answer.
                listenerId: listener.instanceId,
                listenerController: side,
                cost: iv.cost,
                prompt: promptText,
                // A drawn card is not named to anyone (`hidden`).
                subjectName: iv.hidden ? null : subject?.name || null,
                // EDHREC cluster 272 — the spell itself, for an answer that
                // acts on it (Wandering Archaic's copy).
                subjectId: iv.hidden ? null : subject?.instanceId || null
              }]
            };
            stacked.push(listener.name);
            taxAsks.push({ name: listener.name, line: `[Trigger] "${listener.name}" asks ${labelFor(actor)} to pay its tax.` });
          } else {
            const poolKey = zoneKey(actor, 'ManaPool');
            const pool = updated[poolKey] || {};
            const generic = iv.cost?.generic || 0;
            const payment=solveManaPayment({...parseManaCost(''),...iv.cost},pool,[]);
            const pays = payment.ok && generic > 0;
            let mutations;
            if (pays) {
              const newPool=Object.fromEntries(Object.entries(payManaPool(pool,payment)).filter(([key,value])=>key in pool||typeof value==='number'&&value>0));
              updated = {
                ...updated,
                [poolKey]: newPool,
                logHistory: [...updated.logHistory, `[Intervention] ${labelFor(actor)} pays {${generic}} for "${listener.name}".`]
              };
              mutations = iv.onPay({ controller: side, subject });
            } else {
              updated = {
                ...updated,
                logHistory: [...updated.logHistory, `[Intervention] ${labelFor(actor)} declines to pay for "${listener.name}".`]
              };
              mutations = iv.onDecline({ controller: side, subject });
            }
            if (mutations.length > 0) {
              updated = applyMutations(updated, mutations, side, { ...ctx, resolvingCard: null });
            }
            fired.push(listener.name);
          }
          return;
        }

        // 0.4.2 Y5 — a card whose intervention we COMPILED owns its own cast
        // trigger, including when the answer is "this one is not taxed".
        // Falling through to the generic observer here stacked an Esper
        // Sentinel trigger for the SECOND noncreature spell of the turn, which
        // the enactor would then resolve as a draw — taxing a spell the card
        // explicitly does not tax. A rung that claims a clause owns the "no"
        // as well as the "yes"; emitting nothing is what reads as fall-through.
        if (compileIntervention(listener)?.event === event.type) return;

        // 0.7.6 V5 — the OBSERVER half asks only for observer entries. A
        // listener's own "when this creature enters" is the SUBJECT half's
        // business, and firing it here meant any permanent entering re-fired
        // every registry-ETB card on the board.
        if (!ctx.forceStackTriggers && hasRegisteredObserverTrigger(event.type, listener)) {
          const mutations = fireTriggers(event.type, {
            // 0.7.1 Q7 — the observer half needs it for the same reason: a
            // listener that mills "that many cards" is counting the subject's
            // damage, not its own.
            state: updated,
            battlefield: sideField, controller: side, card: listener, subject,
            subjectController: controller, payload: event.payload,
            damage: event.payload?.damage
          });
          if (mutations.length > 0) {
            updated = applyTriggerTimes(updated, listener, side, mutations, ctx, event);
            fired.push(listener.name);
          }
        } else if ((entry.observes(listener, side, event, updated) || heardBy(listener, side, event, updated) || observesCommanderGrant(listener, side, event, updated)) && !conditionedOut(listener, side, event, updated)) {
          const compiled = applyCompiledTriggers(updated, listener, side, event, ctx);
          if (compiled) {
            updated = compiled;
            fired.push(listener.name);
          } else {
            const { items, extraLog, matched } = stackTriggerCopies(updated, entry, listener, side, event, lookback);
            newItems.push(...items);
            updated = stampOncePerTurn(updated, listener, side, matched);
            if (extraLog.length > 0) {
              updated = { ...updated, logHistory: [...updated.logHistory, ...extraLog] };
            }
            stacked.push(listener.name);
          }
        }
      });
    });
    if (newItems.length > 0) {
      updated = { ...updated, stack: [...(updated.stack || []), ...newItems] };
    }
    const onStack = [...stacked];
    taxAsks.forEach(ask => onStack.splice(onStack.indexOf(ask.name), 1));
    if (onStack.length > 0) {
      updated = { ...updated, logHistory: [...updated.logHistory, entry.stackLog([...new Set(onStack)], event)] };
    }
    if (taxAsks.length > 0) {
      updated = { ...updated, logHistory: [...updated.logHistory, ...taxAsks.map(ask => ask.line)] };
    }
    return { state: updated, fired, stacked };
  }

  // 'scan': registry entries fire once with copies=n; each oracle-matched
  // unknown permanent gets its own stack trigger. `field` here reads from
  // `updated` so a preScan (vanishing) that already removed a permanent
  // doesn't try to trigger it. Step 2B — the scan is the step owner's OWN
  // field, so a departed step owner scans nothing (Phyrexian Arena on a seat
  // that has left neither draws nor drains); the Curse pass and the cross
  // pass below still walk the OTHER live seats.
  // EDHREC cluster 353 — and the step owner's commander clauses that work
  // from the command zone (Arahbo's combat, Oloro's upkeep).
  const scanField = departed(controller) ? []
    : [...((ctx.eventBattlefieldState || updated)[zoneKey(asSeat(controller, 'ai'), 'Battlefield')] || []).filter(c => !silenced(c)).map(onBoard),
      ...graveyardListeners(updated, asSeat(controller, 'ai')), ...commandZoneListeners(updated, asSeat(controller, 'ai'))];
  // The scan registry batches identical permanents into one effect call with
  // `copies` = n, so the trigger-count replacement multiplies THERE: a
  // replaced listener contributes 1 + extra to its entry's copies.
  // A conditional self-copy needs its own source identity and a resolution-time
  // land count, so it cannot use the legacy registry's batched inline trigger.
  const individualCopy = c => compileAbilities(c).some(a=>a.kind==='triggered'&&triggerEventsOf(a.trigger).includes(event.type)&&a.effects?.some(e=>e.kind==='landThresholdTokenCopy'));
  const registryField=scanField.filter(c=>!individualCopy(c));
  const mutations = fireTriggers(event.type, {
    state: updated,
    battlefield: ctx.forceStackTriggers ? [] : registryField, controller,
    extraCopies: (c) => extraTriggerTimes(updated, c, controller, event)
  });
  const scanRegistered = ctx.forceStackTriggers ? [] : registryField.filter(c => hasRegisteredTrigger(event.type, c));
  fired.push(...new Set(scanRegistered.map(c => c.name)));
  if (mutations.length > 0) {
    updated = applyMutations(updated, mutations, controller, { ...ctx, resolvingCard: null });
    scanRegistered
      .filter(c => extraTriggerTimes(updated, c, controller, event) > 0)
      .forEach(c => {
        updated = { ...updated, logHistory: [...updated.logHistory, `[Replacement] "${c.name}" triggers an additional time.`] };
      });
  }

  // Unknowns get the compiled rung first; only what stays unreadable is pushed
  // as a stack trigger for the enactor. Each copy fires separately here, which
  // is more correct than the registry's copies=n batching.
  //
  // 0.6.0 E10a review — the excision targets the TRIGGER CONDITION ("at
  // the beginning of each opponent's upkeep", Sheoldred), NEVER effect
  // text that merely mentions each opponent: the old /each…opponent/
  // swallowed Dr. Eggman's whole own-step ability ("…each opponent faces
  // a villainous choice"), draw included, with no enactor fallback and no
  // log — silence on the deck's commander every end step.
  const eachOpponentRe = /at the beginning of each\b[^,.]*?\b(?:opponent|other player)/i;
  const unknown = [];
  scanField
    .filter(c => individualCopy(c) || ctx.forceStackTriggers && hasRegisteredTrigger(event.type,c) || !hasRegisteredTrigger(event.type,c) && matchesPatterns(entry,c))
    .forEach(c => {
      const relevant = compileAbilities(c).filter(a => a.kind === 'triggered' && triggerEventsOf(a.trigger).includes(event.type));
      if (!relevant.length && !individualCopy(c) && !hasRegisteredTrigger(event.type, c) && !matchesPatterns(entry, { ...c, rulesText: ownWords(c) })) return;
      // EDHREC cluster 210 — a qualified batch whose connected attackers do
      // not qualify is nothing, not an enactor trigger (Yarus).
      if ((event.type === 'combatDamageBatch' || event.type === 'combatDamageBatchAll') && relevant.length && relevant.every(a => !combatBatchQualifierHolds(a.trigger, event.payload?.attackers))) return;
      const asked = { ...event.payload, state: updated, controller, subjectController: controller, subject: event.subject || c, subjectUntold: !event.subject };
      if (saysNo(c, event.type, asked) && !matchTriggeredAbilities(c, event.type, asked).length) return;
      // EDHREC cluster 542 — an Aura on another player whose step triggers
      // all name "enchanted player's" step (Shadow of the Second Sun cast on
      // an opponent) has nothing to say on its controller's own.
      if (c.attachedToPlayer && c.attachedToPlayer !== controller && relevant.length &&
        relevant.every(a => /\benchanted player['’]s\b/i.test(a.trigger || ''))) return;
      const compiled = applyCompiledTriggers(updated, c, controller, event, ctx);
      if (compiled) {
        updated = compiled;
        fired.push(c.name);
      } else if ((event.type === 'upkeep' || event.type === 'endStep') &&
                 eachOpponentRe.test(c.rulesText || '')) {
        // Per-clause scoping for the enactor fallback, mirroring
        // triggerMatches: this scan runs on the card controller's OWN step,
        // so an "each opponent's" clause must not stack here (Sheoldred's
        // sacrifice clause on her controller's own upkeep), and a card whose
        // ONLY step trigger is each-opponent's must not stack at all.
        const lines = (c.rulesText || '').split('\n').filter(l =>
          !(entry.patterns.some(p => p.test(l)) && eachOpponentRe.test(l)));
        if (lines.some(l => entry.patterns.some(p => p.test(l)))) {
          unknown.push({ ...c, rulesText: lines.join('\n') });
        }
      } else {
        unknown.push(c);
      }
    });
  if (unknown.length > 0) {
    const names = [...new Set(unknown.map(c => c.name))];
    const items = [];
    const extraLogs = [];
    unknown.forEach(c => {
      const copy = stackTriggerCopies(updated, entry, c, controller, event);
      items.push(...copy.items);
      extraLogs.push(...copy.extraLog);
      // EDHREC cluster 395 — a once-only step trigger (Acrobatic Cheerleader) is spent as it stacks.
      updated = stampOncePerTurn(updated, c, controller, copy.matched);
    });
    updated = {
      ...updated,
      stack: [...(updated.stack || []), ...items],
      logHistory: [...updated.logHistory, entry.stackLog(names, event), ...extraLogs]
    };
    stacked.push(...names);
  }

  // Curses: an aura on ANOTHER seat's battlefield attached to this event's
  // player ("the enchanted player's upkeep") triggers for ITS controller.
  // Step 2B — every other live seat in APNAP order, its items pushed in that
  // order; `subjectController` on each item is the step owner (the event's
  // controller), which is what the keep-sacrifice rung reads as the single
  // audience of a step-owner trigger (§9.4, §0.4 R1).
  // EDHREC cluster 542 — and the enchanted player's postcombat main phase
  // (Shadow of the Second Sun). A curse whose trigger is read whole (Curse of
  // the Bloody Tome, Paradox Haze) is stamped with its compiled ability and
  // resolves by the compiled rung, as the scan above resolves its own; when
  // its condition is not met ("first upkeep each turn", Paradox Haze) it does
  // not trigger at all. Any other curse keeps the unstamped item.
  if (event.type === 'upkeep' || event.type === 'endStep' || event.type === 'secondMain') {
    const curses = [];
    const readTriggers = (c, other) => {
      const relevant = compileAbilities(c).filter(a => a.kind === 'triggered' && triggerEventsOf(a.trigger).includes(event.type));
      if (!relevant.length || !relevant.every(a => (a.effects || []).length > 0 && a.effects.every(e => e.kind !== 'unparsed'))) return null;
      return matchTriggeredAbilities(c, event.type, { state: updated, controller: other, subjectController: controller, subject: c });
    };
    apnapOrder(state).filter(s => s !== controller).forEach(other => {
      (updated[zoneKey(other, 'Battlefield')] || [])
        .filter(c => c.attachedToPlayer === controller && matchesPatterns(entry, c))
        .forEach(c => {
          const granted = readTriggers(c, other);
          if (granted && (c.phasedOut || !granted.length)) return;
          if (!granted && event.type === 'secondMain') return;
          curses.push({ card: c, side: other, abilities: granted });
        });
    });
    if (curses.length > 0) {
      const names = [...new Set(curses.map(({ card }) => card.name))];
      const items = curses.flatMap(({ card, side, abilities }) => !abilities ? [buildStackItem(entry, card, side, event)]
        : abilities.map(ability => { const item = buildStackItem(entry, card, side, event, ability); return { ...item, card: { ...item.card, deferredByResolution: true } }; }));
      updated = {
        ...updated,
        stack: [...(updated.stack || []), ...items],
        logHistory: [...updated.logHistory, entry.stackLog(names, event)]
      };
      stacked.push(...names);
    }
  }

  // "Each upkeep" / "each end step" on the NON-active side. The scan above
  // reads only the event player's battlefield — which is exactly what scopes
  // "your upkeep" correctly — so a permanent that says EACH must get its own
  // cross-side pass or it triggers on half the upkeeps it names (Koma, Cosmos
  // Serpent made no Coil on its opponent's upkeep, ever). The regex is
  // stricter than the catalog pattern: "each" only, with "each of your"
  // excluded (that templating is controller-only), so one-sided cards stay
  // one-sided. This pass selects CARDS; per-ABILITY whose-step scoping lives
  // in triggerMatches, so a card carrying both a "your upkeep" and an "each
  // opponent's upkeep" ability (Sheoldred, Whispering One) fires only the
  // right half here. Curses are owned by the branch above; registered cards
  // are excluded because the registry's upkeep entries are all "your upkeep"
  // cards — an "each"-wording card must NOT get a registry entry (Verdant
  // Force's was removed for exactly this).
  //
  // Step 2B — the pass runs over every OTHER live seat in APNAP order: each
  // seat's readable "each …" triggers apply as they are found (the order the
  // controller would pick, as the S16 note below says) and the unreadable
  // ones are stacked in that same seat order, each item's `subjectController`
  // the step owner. Archfiend of Depravity on one seat is therefore ONE item
  // per opponent's end step with ONE audience — never a walk (§0.4 R1). At
  // two seats the list is `[other]`, as before.
  if (event.type === 'upkeep' || event.type === 'endStep' || event.type === 'beginCombat' || event.type === 'drawStep') {
    const others = apnapOrder(state).filter(s => s !== controller);
    const stepWord = event.type === 'upkeep' ? 'upkeep' : event.type==='drawStep' ? 'draw step' : 'end step';
    // 0.8.4 S18 — and the bare "the upkeep" / "the end step" (Biovisionary:
    // "At the beginning of the end step, if you control four or more
    // creatures named Biovisionary"): every player's step, like "each" —
    // and not "the NEXT end step", which is a delayed trigger's wording.
    const eachRe = event.type==='beginCombat' ? /at the beginning of (?:each )?combat(?! on your turn)/i :
      new RegExp(`at the beginning of (?:each (?!of your\\b)|the (?!next\\b))[^.]*?${stepWord}`, 'i');
    const crossUnknown = [];
    others.forEach(other => {
      (updated[zoneKey(other, 'Battlefield')] || [])
        .filter(c => !c.attachedToPlayer && !silenced(c, other) &&
          !hasRegisteredTrigger(event.type, c) &&
          eachRe.test(unquotedText(c.rulesText)))
        .forEach(c => {
          const asked={...event.payload,state:updated,controller:other,subjectController:controller,subject:event.subject};
          if(saysNo(c,event.type,asked)&&!matchTriggeredAbilities(c,event.type,asked).length)return;
          const compiled = applyCompiledTriggers(updated, c, other, event, ctx);
          if (compiled) {
            updated = compiled;
            fired.push(c.name);
          } else {
            crossUnknown.push({ card: c, side: other });
          }
        });
    });
    if (crossUnknown.length > 0) {
      const names = [...new Set(crossUnknown.map(({ card }) => card.name))];
      const items = [];
      const extraLogs = [];
      crossUnknown.forEach(({ card: c, side: other }) => {
        // The enactor is handed only the "each …" clause(s), not the whole
        // card: on the opponent's step, a "your upkeep" sentence in the same
        // rules text is an instruction the LLM must not see (Sheoldred's
        // reanimation clause on her opponent's upkeep).
        const eachLines = (c.rulesText || '').split('\n').filter(l => eachRe.test(unquotedText(l))).join('\n');
        const scoped = eachLines ? { ...c, rulesText: eachLines } : c;
        const copy = stackTriggerCopies(updated, entry, scoped, other, event);
        items.push(...copy.items);
        extraLogs.push(...copy.extraLog);
        updated = stampOncePerTurn(updated, c, other, copy.matched);
      });
      updated = {
        ...updated,
        stack: [...(updated.stack || []), ...items],
        logHistory: [...updated.logHistory, entry.stackLog(names, event), ...extraLogs]
      };
      stacked.push(...names);
    }
  }

  // 0.8.4 S16 — the delayed triggers due at the beginning of this end step
  // ("Sacrifice it at the beginning of the next end step", The Fire Crystal's
  // token) are consumed on the SAME path that fires the printed end-step
  // triggers, so they run on every path that begins the step — the funnel, a
  // scenario, a test — and never twice. Both battlefields; the sweep decides
  // what is due.
  //
  // S16 fix — AFTER the printed triggers, not before. A token copy of a
  // creature with its own beginning-of-end-step trigger triggers at the same
  // moment its delayed sacrifice does (CR 603.3b: both go on the stack, and
  // the controller orders them). This engine resolves compiled triggers as
  // it finds them rather than through the stack, so the order it picks is
  // the one the controller would: the token's own trigger first, while the
  // token is still there to have it, the sacrifice last. Sweeping first
  // removed the token before the scan ever saw it, and its trigger never
  // fired at all. The one thing the choice cannot give: an unreadable
  // trigger of the token is handed to the enactor as a stack item, and the
  // token is gone by the time that item resolves.
  if (event.type === 'endStep') {
    const swept = sweepAtNextEndStep(updated, ctx);
    updated = swept.state;
    fired.push(...swept.names);
  }

  return { state: updated, fired, stacked };
};

/**
 * THE single stack-push path for casting spells (player casts, AI CAST_SPELL,
 * commander casts). Pushes the spell, then emits the 'cast' event so
 * Rhystic-class observers trigger — their items land ON TOP of the spell and
 * therefore resolve first, matching real trigger stacking.
 * Trigger/ability pseudo-items are pushed silently (they are not "cast").
 */
export const emitActivatedAbility = (state,stackItem) => {
  if(!stackItem||stackItem.card?.ability?.kind==='mana')return state;
  if (stackItem.card?.ability?.keyword === 'boast') state = emitEvent(state, { type: 'boasted', controller: stackItem.controller, subject: stackItem.card.originalCard }, { forceStackTriggers: true, deferTriggerAnnouncement: true }).state;
  // EDHREC cluster 355 — every activation that isn't a mana ability, for the
  // watchers (Runic Armasaur, Harsh Mentor, Satoru Umezawa): the source as it
  // was activated (a sacrificed source too) and the zone it was activated from.
  if (stackItem.card?.originalCard) state = emitEvent(state, { type: 'abilityActivated', controller: stackItem.controller, subject: stackItem.card.originalCard,
    payload: { keyword: stackItem.card.ability?.keyword || null, loyalty: stackItem.card.ability?.kind === 'loyalty', sourceZone: stackItem.card.ability?.activationZone || 'battlefield' } },
    { forceStackTriggers: true, deferTriggerAnnouncement: true }).state;
  const statics=computeStatics(state),sourceId=stackItem.card.originalCard?.instanceId;
  const source=allOf(state,'Battlefield').find(c=>c.instanceId===sourceId&&!c.phasedOut);
  const creatureSource=!!source&&/\bcreature\b/i.test(effectiveTypeLine(source,statics));
  const event={type:'activated',controller:stackItem.controller,subject:source||stackItem.card.originalCard||null};
  const copyTriggers=(perm,side,{cost,mandatory},kind)=>Array.from({length:1+extraTriggerTimes(state,perm,side,event)},()=>({instanceId:generateInstanceId('trigger'),controller:side,isTrigger:true,
    card:{instanceId:generateInstanceId('trigger_card'),name:`${perm.name} Trigger`,typeLine:'Triggered Ability',isTrigger:true,originalCard:perm,
      copyInstruction:{kind,cost,...(mandatory?{mandatory:true}:{}),original:stackItem},
      rulesText:cost?'You may pay '+cost+' to copy the activated ability. You may choose new targets.':'Copy the activated ability. You may choose new targets for the copy.'}}));
  const items=apnapOrder(state).flatMap(side=>(state[zoneKey(side,'Battlefield')]||[]).flatMap(perm=>{
    if(perm.phasedOut||hasLostAllAbilities(statics,perm))return [];
    // The Bracers: an ability of the creature it equips.
    const equipped=creatureSource&&perm.attachedTo===sourceId?equippedAbilityCopyOf(perm.rulesText):null;
    // EDHREC cluster 272 — Rings of Brighthearth: any ability its controller
    // activates, from any source and any zone (a sacrificed source too).
    const rings=side===stackItem.controller?activationCopyOf(perm.rulesText):null;
    return [...(equipped?copyTriggers(perm,side,equipped,'equippedAbility'):[]),...(rings?copyTriggers(perm,side,rings,'activationCopy'):[])];
  }));
  return items.length?afterStackPush({...state,stack:[...state.stack,...items],logHistory:[...state.logHistory,
    ...items.map(i=>`[Trigger] "${i.card.originalCard.name}" ${i.card.copyInstruction.mandatory?'copies':'can copy'} "${stackItem.card.name}".`)]},stackItem.controller):state;
};

// Called only when a new stack copy is created; casts of card copies use cast.
export const emitSpellCopy = (state,copy,ctx={}) => isInstantSorcerySpell(copy)
  ?emitEvent(state,{type:'spellCopied',controller:copy.controller,subject:copy.card,
    payload:{stackItemId:copy.instanceId}},{...ctx,forceStackTriggers:true,deferTriggerAnnouncement:true}).state:state;

// A cast spell as this turn's record keeps it: what was public as it was cast
// (a face-down one is a creature spell and nothing more).
const castRecordOf = card => card?.castFaceDown ? { typeLine: 'Creature', castFaceDown: true } : { name: card?.name || '', typeLine: card?.typeLine || '',
  manaCost: card?.manaCost || '', cmc: card?.cmc ?? 0, power: card?.power ?? null, toughness: card?.toughness ?? null,
  ...(card?.color ? { color: card.color } : {}), ...(card?.colors ? { colors: card.colors } : {}), ...(card?.isKicked ? { isKicked: true } : {}) };

export const pushSpellToStack = (state, stackItem, ctx = {}) => {
  const isCast=!(stackItem.isTrigger||stackItem.card?.isTrigger||stackItem.card?.isAbility||stackItem.card?.isCopy&&!stackItem.castFrom);
  if(isCast)stackItem={...stackItem,castBy:stackItem.controller};
  if(isCast&&(compiledSpellTargetSpec(stackItem.card)?.spellDamageTarget||compiledSpellTargetSpec(stackItem.card)?.handCastDamage))stackItem={...stackItem,
    targetEnteredAt:findPermanent(state,stackItem.targetCardId)?.card.enteredAt??null};
  if(isCast&&compiledSpellTargetSpec(stackItem.card)?.battlefieldIdentity)stackItem={...stackItem,
    spellTargetEnteredAt:findPermanent(state,stackItem.targetCardId)?.card.enteredAt??null};
  if(isCast&&(stackItem.card.graveyardArrivalId||stackItem.card.sacrificeReturn)){const card={...stackItem.card};delete card.graveyardArrivalId;delete card.sacrificeReturn;stackItem={...stackItem,card};}
  // EDHREC cluster 133 — a cast spell is a new object: a granted flashback and
  // a graveyard cast window are spent (the stack item carries exileOnResolve).
  if(isCast&&(stackItem.card.flashbackGrant||stackItem.card.castPermission?.zone==='graveyard')){const card={...stackItem.card};delete card.flashbackGrant;if(card.castPermission?.zone==='graveyard')delete card.castPermission;stackItem={...stackItem,card};}
  // EDHREC cluster 133 — Torrential Gearhulk's cast: exiled only instead of the graveyard.
  if(isCast&&state.pendingResolutionCast?.lockAfter&&state.pendingResolutionCast.cardIds.includes(stackItem.card.instanceId))
    stackItem={...stackItem,castLockAfter:state.pendingResolutionCast.lockAfter};
  if(isCast&&state.pendingResolutionCast?.exileCast&&state.pendingResolutionCast.cardIds.includes(stackItem.card.instanceId))
    stackItem={...stackItem,exileOnResolve:true,exileScope:'graveyard'};
  // EDHREC cluster 133 — the exile rides the CARD while it is on the stack
  // (castFaces.castExileFor), so every filing handed it honours it.
  if(isCast&&stackItem.exileOnResolve&&!stackItem.card?.isCopy)
    stackItem={...stackItem,card:{...stackItem.card,castExile:stackItem.exileScope==='graveyard'?'graveyard':'any'}};
  if(isCast&&state.pendingResolutionCast?.suspendHaste&&state.pendingResolutionCast.cardIds.includes(stackItem.card.instanceId)&&
    /\bcreature\b/i.test(stackItem.card.typeLine||''))stackItem={...stackItem,card:{...stackItem.card,suspendHaste:{controller:stackItem.controller}}};
  // EDHREC cluster 283 — a once-each-turn free cast is spent as the spell goes on the stack.
  if(isCast&&stackItem.card?.onceFree&&!stackItem.card.isCopy)state=spendOnceFreeCast(state,stackItem.card.onceFree);
  if(isCast&&stackItem.castFrom==='exile'){
    const card={...stackItem.card};delete card.suspendId;delete card.counters;delete card.sacrificeArchive;delete card.replacementCounters;delete card.exiledWith;delete card.exiledWithName;stackItem={...stackItem,card};
  }
  if(isCast&&compiledSpellTargetSpec(stackItem.card)?.graveyardIdentity){
    const remembered=rememberGraveyardTarget(state,stackItem.targetCardId,stackItem.instanceId);state=remembered.state;
    stackItem={...stackItem,targetGraveyardObjectId:remembered.objectId??null};
  }
  // EDHREC cluster 514 — a modal spell's graveyard card (Naya Charm's return)
  // is followed by this visit to the graveyard, record by record (CR 400.7).
  if(isCast&&stackItem.modeTargets?.length&&(modalTargetSpecs(stackItem.card)||[]).some(spec=>spec?.graveyardIdentity)){
    const specs=modalTargetSpecs(stackItem.card);
    stackItem={...stackItem,modeTargets:stackItem.modeTargets.map(record=>{
      if(!specs[record.mode]?.graveyardIdentity)return record;
      const remembered=rememberGraveyardTarget(state,record.targetId,stackItem.instanceId);state=remembered.state;
      return {...record,targetGraveyardObjectId:remembered.objectId??null};
    })};
  }
  // EDHREC cluster 380 — a prepared creature's copy: casting it unprepares the creature.
  if(stackItem.card?.preparedFrom&&!stackItem.isTrigger)state=unprepareOnCast(state,stackItem.card);
  let withSpell = { ...state, stack: [...(state.stack || []), stackItem] };
  if(isCast)withSpell=stackSharedExilePlay(withSpell,stackItem.card.instanceId);
  // EDHREC cluster 270 — "When you next cast …" records this cast consumes.
  if(isCast&&(withSpell.nextCastDelayed||[]).length)withSpell=consumeNextCast(withSpell,stackItem);
  // EDHREC cluster 274 — the spent-mana riders the cast picked up (engine/castRiders.js).
  if(isCast&&stackItem.card?.castManaRiders?.length)withSpell=applyCastRiders(withSpell,stackItem);
  // EDHREC cluster 304 — the permission a cast from the top of the library used (engine/libraryCasting.js).
  if(isCast&&stackItem.castFrom==='library')withSpell=recordTopCast(withSpell,stackItem);
  if (stackItem.isTrigger || stackItem.card?.isTrigger || stackItem.card?.isAbility || (stackItem.card?.isCopy && !stackItem.castFrom)) {
    // Triggers reach the stack DURING a resolution, and CR 117.3b already
    // hands priority to the active player once that resolution finishes.
    // Granting it to the trigger's controller here would be wrong.
    return { state: stackItem.card?.isCopy&&!stackItem.castFrom?emitSpellCopy(withSpell,stackItem,ctx):withSpell, fired: [], stacked: [] };
  }
  const duringResolution = state.pendingResolutionCast?.controller === stackItem.controller &&
    state.pendingResolutionCast.cardIds.includes(stackItem.card?.instanceId);
  if (duringResolution) withSpell = finishResolutionCast(withSpell, stackItem.card.instanceId, ctx);
  const fromExile = stackItem.castFrom === 'exile';
  const firstFromExile = fromExile && !(state.spellsCastThisTurn?.[stackItem.controller]?.fromExile > 0);
  const statics = firstFromExile ? computeStatics(state) : null;
  const granted = firstFromExile ? (state[zoneKey(stackItem.controller, 'Battlefield')] || []).filter(c =>
    !c.phasedOut && !hasLostAllAbilities(statics, c) &&
    /(?:^|\n)the first spell you cast from exile each turn has cascade\./i.test(c.rulesText || '')).length : 0;
  // EDHREC cluster 145 — and the mana-value grants (Imoti, Zhulodok).
  const cascades = cascadeTriggersFor(stackItem, granted + cascadeGrantsFor(state, stackItem));
  if (cascades.length) withSpell = { ...withSpell, stack: [...withSpell.stack, ...cascades] };
  const ripples = rippleTriggersFor(state, stackItem);
  if (ripples.length) withSpell = { ...withSpell, stack: [...withSpell.stack, ...ripples] };
  // EDHREC cluster 143 — and Ral's emblem: "Instant and sorcery spells you cast have storm."
  // EDHREC cluster 392 — and a permanent's (Prismari, the Inspiration).
  const storms=stormInstances(stackItem.card)+emblemStormCount(state,stackItem.controller,stackItem.card)+stormGrantsFor(state,stackItem);
  if(storms){
    const count=Object.values(state.spellsCastThisTurn||{}).reduce((n,seat)=>n+(Number(seat?.all)||0),0);
    withSpell={...withSpell,stack:[...withSpell.stack,...Array.from({length:storms},()=>({
      instanceId:generateInstanceId('trigger'),controller:stackItem.controller,isTrigger:true,
      card:{instanceId:generateInstanceId('trigger_card'),name:`${stackItem.card.name} Storm`,typeLine:'Triggered Ability',isTrigger:true,
        originalCard:stackItem.card,copyInstruction:{kind:'storm',count,original:stackItem},
        rulesText:`Copy this spell ${count} time(s). You may choose new targets for each copy.`}
    }))]};
  }
  const gravestorms = gravestormTriggersFor(state, stackItem);
  if (gravestorms.length) withSpell = { ...withSpell, stack: [...withSpell.stack, ...gravestorms] };
  // EDHREC cluster 396 — Bonus Round: this turn, the caster copies each
  // instant or sorcery spell they cast (one copy per Bonus Round resolved).
  { const rounds=(state.turnSpellCopies||[]).filter(g=>g.turn===turnOrdinal(state));
    if(rounds.length&&isInstantSorcerySpell(stackItem)&&!stackItem.card?.isCopy)withSpell={...withSpell,stack:[...withSpell.stack,...rounds.map(g=>({
      instanceId:generateInstanceId('trigger'),controller:stackItem.controller,isTrigger:true,
      card:{instanceId:generateInstanceId('trigger_card'),name:`${g.sourceName||'Bonus Round'} Copy`,typeLine:'Triggered Ability',isTrigger:true,
        originalCard:stackItem.card,copyInstruction:{kind:'nextCast',count:1,original:stackItem},
        rulesText:'Copy this spell. You may choose new targets for the copy.'}}))]}; }
  // EDHREC cluster 538 — and a replicate cost paid in mana (Shattering Spree).
  if((replicateTapCost(stackItem.card)||replicateManaCost(stackItem.card))&&Number.isSafeInteger(stackItem.replicateCount)&&stackItem.replicateCount>0)withSpell={...withSpell,stack:[...withSpell.stack,{
    instanceId:generateInstanceId('trigger'),controller:stackItem.controller,isTrigger:true,
    card:{instanceId:generateInstanceId('trigger_card'),name:`${stackItem.card.name} Replicate`,typeLine:'Triggered Ability',isTrigger:true,
      originalCard:stackItem.card,copyInstruction:{kind:'replicate',count:stackItem.replicateCount,original:stackItem},
      rulesText:`Copy this spell ${stackItem.replicateCount} time(s). You may choose new targets for each copy.`}
  }]};
  // EDHREC cluster 243 — casualty and conspire paid as it was cast: "When you
  // do, copy this spell" (engine/castCopies.js), a reflexive trigger above it.
  for(const [flag,kind,label] of [['casualtyPaid','casualty','Casualty'],['conspired','conspire','Conspire']])
    if(stackItem.card?.[flag])withSpell={...withSpell,stack:[...withSpell.stack,{
      instanceId:generateInstanceId('trigger'),controller:stackItem.controller,isTrigger:true,
      card:{instanceId:generateInstanceId('trigger_card'),name:`${stackItem.card.name} ${label}`,typeLine:'Triggered Ability',isTrigger:true,
        originalCard:stackItem.card,copyInstruction:{kind,count:1,original:stackItem},rulesText:'Copy this spell. You may choose a new target for the copy.'}
    }]};
  if(hasDemonstrate(stackItem.card))withSpell={...withSpell,stack:[...withSpell.stack,{
    instanceId:generateInstanceId('trigger'),controller:stackItem.controller,isTrigger:true,
    card:{instanceId:generateInstanceId('trigger_card'),name:`${stackItem.card.name} Demonstrate`,typeLine:'Triggered Ability',isTrigger:true,
      originalCard:stackItem.card,copyInstruction:{kind:'demonstrate',original:stackItem},rulesText:'You may copy this spell. If you do, an opponent also copies it.'}
  }]};
  // 0.4.2 Y5 — count the cast BEFORE the `cast` event fires, so an
  // intervention asking "is this their FIRST noncreature spell this turn?"
  // sees a count that already includes the spell being cast. Esper Sentinel
  // taxes the first one, which means the count must read 1, not 0, while the
  // trigger is deciding.
  const side = stackItem.controller;
  if(withSpell.nextSpellImprovise?.[side])withSpell={...withSpell,
    nextSpellImprovise:Object.fromEntries(Object.entries(withSpell.nextSpellImprovise).filter(([seat])=>seat!==side))};
  // EDHREC — Mistrise Village's one-shot: the seat's next spell this turn is
  // stamped as it is cast, and the grant is spent.
  // EDHREC cluster 397 — Overmaster's shield waits for an instant or sorcery spell.
  if (withSpell.nextSpellUncounterable?.[side] && (!withSpell.nextSpellUncounterable[side]?.instantSorcery || isInstantSorcerySpell(stackItem))) {
    const shield = withSpell.nextSpellUncounterable[side], by = typeof shield === 'object' ? shield.sourceName : shield;
    withSpell = {
      ...withSpell,
      stack: withSpell.stack.map(i => i.instanceId === stackItem.instanceId ? { ...i, cantBeCountered: true, cantBeCounteredBy: typeof by === 'string' ? by : null } : i),
      nextSpellUncounterable: Object.fromEntries(Object.entries(withSpell.nextSpellUncounterable).filter(([seat]) => seat !== side)),
      logHistory: [...withSpell.logHistory, `"${stackItem.card?.name}" can't be countered this turn${typeof by === 'string' ? ` ("${by}")` : ''}.`]
    };
  }
  const isCreature = /\bcreature\b/i.test(stackItem.card?.typeLine || '');
  const isArtifact = /\bartifact\b/i.test(stackItem.card?.typeLine || '');
  // EDHREC cluster 443 — what this cast spent (aiExecutor and Tabletop stamp it).
  const spentMana = stackItem.card?.isCopy ? 0 : Math.max(0, Number(stackItem.card?.castManaSpent) || 0);
  // EDHREC cluster 136 — Urabrask counts instants and sorceries (the stack
  // card is the cast face, so a split half or an Adventure counts as cast).
  const isInstantSorcery = /\b(?:instant|sorcery)\b/i.test(stackItem.card?.typeLine || '');
  // EDHREC cluster 168 — Zenith Chronicler's "first multicolored spell each turn".
  const castColors = [...cardColors(stackItem.card, computeStatics(withSpell))];
  const isMulticolored = castColors.length > 1;
  // Seeded for every seat at the table (the four-seat series, step 1B) —
  // `{ player, ai }` in that order at two seats, as before.
  const counts = withSpell.spellsCastThisTurn
    || Object.fromEntries(seatsOf(withSpell).map(seat => [seat, { all: 0, noncreature: 0 }]));
  // EDHREC cluster 65 — the seat's casts of each NAME this game (Approach of
  // the Second Sun's "you've cast another spell named … this game").
  const spellName = stackItem.card?.name || '';
  const gameCounts = withSpell.spellsCastThisGame || {};
  const counted = {
    ...withSpell,
    // EDHREC cluster 109 — a cast through Conduit of Worlds' window locks its
    // seat out of further casts this turn (a self lock beside Silence's).
    ...(stackItem.castLockAfter ? { castLockThisTurn: [...(withSpell.castLockThisTurn || []),
      { seat: side, scope: 'spells', source: typeof stackItem.castLockAfter === 'string' ? stackItem.castLockAfter : (stackItem.card?.name || null), self: true }],
      logHistory: [...withSpell.logHistory, `${labelFor(side)} can't cast additional spells this turn${typeof stackItem.castLockAfter === 'string' ? ` ("${stackItem.castLockAfter}")` : ''}.`] } : {}),
    ...(spellName ? { spellsCastThisGame: { ...gameCounts, [side]: { ...(gameCounts[side] || {}), [spellName]: (Number(gameCounts[side]?.[spellName]) || 0) + 1 } } } : {}),
    spellsCastThisTurn: {
      ...counts,
      [side]: {
        ...(castColors.length || counts[side]?.colors?.length ? { colors: [...new Set([...(counts[side]?.colors || []), ...castColors])] } : {}),
        all: (counts[side]?.all || 0) + 1,
        noncreature: (counts[side]?.noncreature || 0) + (isCreature ? 0 : 1),
        // EDHREC cluster 443 — the mana spent on spells this turn (expend).
        ...(spentMana || counts[side]?.mana ? { mana: (counts[side]?.mana || 0) + spentMana } : {}),
        ...((fromExile || counts[side]?.fromExile) ? { fromExile: (counts[side]?.fromExile || 0) + (fromExile ? 1 : 0) } : {}),
        // EDHREC cluster 132 — Ethersworn Canonist counts the nonartifact spells.
        // What each of them was, for "the first instant spell each turn" and its like.
        cards: [...(counts[side]?.cards || []), castRecordOf(stackItem.card)],
        ...((isArtifact || counts[side]?.artifact) ? { artifact: (counts[side]?.artifact || 0) + (isArtifact ? 1 : 0) } : {}),
        // EDHREC cluster 487 — Phyrexian Censor counts the non-Phyrexian spells.
        ...((isPhyrexianSpell(stackItem.card) || counts[side]?.phyrexian) ? { phyrexian: (counts[side]?.phyrexian || 0) + (isPhyrexianSpell(stackItem.card) ? 1 : 0) } : {}),
        ...((isInstantSorcery || counts[side]?.instantSorcery) ? { instantSorcery: (counts[side]?.instantSorcery || 0) + (isInstantSorcery ? 1 : 0) } : {}),
        ...((isMulticolored || counts[side]?.multicolored) ? { multicolored: (counts[side]?.multicolored || 0) + (isMulticolored ? 1 : 0) } : {}),
        // EDHREC cluster 392 — Rain of Riches counts the spells a Treasure's mana paid for.
        ...((stackItem.card?.castTreasureMana || counts[side]?.treasure) ? { treasure: (counts[side]?.treasure || 0) + (stackItem.card?.castTreasureMana ? 1 : 0) } : {}),
        // EDHREC cluster 210 — Kadena counts the face-down creature spells.
        ...((stackItem.card?.castFaceDown || counts[side]?.faceDown) ? { faceDown: (counts[side]?.faceDown || 0) + (stackItem.card?.castFaceDown ? 1 : 0) } : {})
      }
    }
  };

  // 0.4.0 W3 / CR 117.3c: the caster receives priority again, and the pass
  // count starts over. Without the reset a counter war cannot happen — the
  // opponent had already passed once, so a single further pass would resolve
  // the spell and they would never get priority to answer the answer.
  const castResult = emitEvent(afterStackPush(counted, duringResolution ? counted.activePlayer : stackItem.controller), {
    type: 'cast',
    controller: stackItem.controller,
    subject: stackItem.card,
    // EDHREC — the cast's own facts for the qualified listeners: whether any
    // mana was spent (Boromir; absent when the cast path never said, which
    // the matcher reads as unknown) and the caster's ordinal this turn,
    // already counting this spell (Ledger Shredder) — stamped here so a
    // stacked trigger re-matching at resolution sees the number the cast
    // had, not whatever the count grew to in response.
    payload: {
      stackInstanceId: stackItem.instanceId,
      // EDHREC cluster 272 — where it was cast from ("a spell from exile").
      castFrom: stackItem.castFrom || 'hand',
      ...(typeof stackItem.manaSpent === 'boolean' ? { manaSpent: stackItem.manaSpent } : {}),
      castOrdinal: counted.spellsCastThisTurn[side].all,
      // EDHREC cluster 392 — a Treasure's mana spent on it (Alchemist's Talent).
      ...(stackItem.card?.castTreasureMana ? { treasureManaSpent: true } : {}),
      // EDHREC cluster 163 — Thousand-Year Storm's count, as the cast had it.
      ...(counted.spellsCastThisTurn[side].instantSorcery ? { instantSorceryOrdinal: counted.spellsCastThisTurn[side].instantSorcery } : {}),
      ...(isMulticolored ? { multicoloredOrdinal: counted.spellsCastThisTurn[side].multicolored } : {})
    }
  }, ctx);
  // EDHREC cluster 443 — and the expend thresholds it crossed.
  if (spentMana > 0) {
    const to = castResult.state.spellsCastThisTurn?.[side]?.mana || 0;
    const expended = emitEvent(castResult.state, { type: 'expend', controller: side, subject: null,
      payload: { expendFrom: to - spentMana, expendTo: to } }, { ...ctx, forceStackTriggers: true });
    castResult.state = expended.state;
    castResult.fired = [...(castResult.fired || []), ...(expended.fired || [])];
    castResult.stacked = [...(castResult.stacked || []), ...(expended.stacked || [])];
  }
  // EDHREC cluster 413 — a divided-damage spell announces its targets and
  // their division now, before any player has priority.
  if (!stackItem.card?.isCopy && announcedItemSpec(castResult.state.stack?.find(i => i.instanceId === stackItem.instanceId)))
    castResult.state = announceZoneTargets(castResult.state);
  // EDHREC cluster 168 — a spell cast from a graveyard left it (Teval).
  if (stackItem.castFrom !== 'graveyard') return castResult;
  const owner = ownerOf(stackItem.card, side);
  const gone = emitEvent(castResult.state, { type: 'graveyardCardLeft', controller: owner, subject: stackItem.card, payload: {} }, { ...ctx, forceStackTriggers: true });
  const left = emitEvent(gone.state, { type: 'graveyardLeft', controller: owner,
    payload: { count: 1, creatureCount: /\bcreature\b/i.test(stackItem.card?.typeLine || '') ? 1 : 0,
      artifactCount: /\bartifact\b/i.test(stackItem.card?.typeLine || '') ? 1 : 0 } }, { ...ctx, forceStackTriggers: true });
  return { ...castResult, state: left.state, fired: [...(castResult.fired || []), ...(gone.fired || []), ...(left.fired || [])], stacked: [...(castResult.stacked || []), ...(gone.stacked || []), ...(left.stacked || [])] };
};

// Every actual draw, including turn-based draws, reaches the same observer bus.
export const consumeDrawEvents = (state, ctx = {}) => {
  const events = state.pendingDrawEvents || (state.pendingTurnDrawEvent ? [{type:'draw', controller:state.pendingTurnDrawEvent}] : []);
  let next = {...state};delete next.pendingDrawEvents;delete next.pendingTurnDrawEvent;
  for (const event of events) next = emitEvent(next, event, ctx).state;
  return next;
};

setGraveyardCardAnnouncer((state, event, ctx = {}) => emitEvent(state, event, { ...ctx, forceStackTriggers: true }).state);
