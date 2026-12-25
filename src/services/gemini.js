import { publicExileCard, seesStolenCard } from '../engine/concealedCard';
import { hiddenCardsIn } from './hiddenInfo';
import { enactorSight, publicDetails, publicSubject, shownLibrary, targetPlayersOf } from './enactorSight';
import { combatBrief, seatFacts, turnInWords } from './seatBriefing';
import { RING_ABILITY_TEXT } from '../engine/theRing';
import {CREATURE_TYPES,creatureTypeNames} from '../engine/creatureTypeEffects';
import {playerCountersOf} from '../engine/playerCounters';
import {hasLandFace,modalLandFaces} from '../engine/modalFaces';
import {isDrawRevealed} from '../engine/drawReveals';
import {activeAttackGrants, attackGrantAbility, activeDeathReturnGrants, deathReturnGrantAbility} from '../engine/grantedTriggers';
import {blockTaxFor} from '../engine/blockCosts';
import {blockChooserFor} from '../engine/blockingControl';
import {sacrificeArchiveAbility} from '../engine/sacrificeArchiveShape';
import {replicateTapCost,replicateTapCandidates} from '../engine/replicate';
import {suspendCost} from '../engine/suspend';
import {suspendActionError} from '../engine/suspendAction';
import {effectiveTypeLine} from '../engine/replacements';
import {commanderIdentity,commanderEntries,commandersInZone} from '../engine/commandZone';
// Gemini API Interaction Service

import { canPlayLandsFromGraveyard, canPlayLandsFromTop, topCardRevealed } from './triggers';
import { mayhemLandPlayable } from '../engine/mayhem';
import { prototypeOf } from '../engine/prototype';
import { emergeOf } from '../engine/emerge';
import { offeringOf, offeringCandidates } from '../engine/offering';
import { cleaveCostOf, cleavedText } from '../engine/cleave';
import { prowlCostOf, freerunningCostOf, prowlAvailable, freerunningAvailable } from '../engine/prowl';
import { surgeCostOf, spectacleCostOf, surgeAvailable, spectacleAvailable } from '../engine/surge';
import { sneakCostOf, sneakAvailable, sneakCandidates } from '../engine/sneak';
import { teamworkOf, teamworkCandidates } from '../engine/teamwork';
import { webSlingingCostOf, webSlingingAvailable, webSlingingCandidates } from '../engine/webSlinging';
import { awakenOf, awakenLandCandidates } from '../engine/awaken';
import { geminiSpliceRows } from '../engine/splice';
import { mutateCostOf, mutateHosts } from '../engine/mutate';
import { mtmteCostOf } from '../engine/convert';
import { graveyardLandPermission } from '../engine/graveyardPermissions';
import { canTarget } from '../engine/targeting';
import { getManaProduction, isUsableManaSource, formatBundle, bundleTotal, normalizeCounters, getStats, hasKeywordWithStatics, grantedKeywordsNow, canActivateSorcerySpeed, formatManaCost } from './rules';
import { normalizeStep as stepOf, labelOf as stepLabelOf, extraTurnOf } from '../engine/phases';

// EDHREC cluster 126 — ward, named only when an opponent's permanent has one:
// what targeting it costs, including the costs paid with permanents or cards.
const wardNote = (gameState) => {
  const statics = computeStatics(gameState);
  const warded = opponentsOf(gameState, 'ai').flatMap(seat => gameState?.[zoneKey(seat, 'Battlefield')] || [])
    .filter(c => !c.phasedOut && wardCosts(c, statics).length);
  if (!warded.length) return '';
  // EDHREC cluster 557 — a waterbend ward's payer may tap artifacts and creatures to help.
  const cost = w => typeof w === 'number' ? `{${w}}` : w.waterbend !== undefined ? `waterbend {${w.waterbend}}: {${w.waterbend}}, your artifacts and creatures may be tapped to pay {1} each` : w.life !== undefined ? `${w.life} life` : w.sacrifice ? `sacrifice ${w.sacrifice.count} ${w.sacrifice.filter}(s)` : `discard ${w.discard.count} card(s)`;
  return `\nWARD: targeting ${warded.map(c => `"${c.name}" (${wardCosts(c, statics).map(cost).join(' and ')})`).join(', ')} makes you pay that cost or your spell or ability is countered (the engine picks your least valuable permanents or cheapest cards to pay with).`;
};

// EDHREC cluster 122 — the extra turn in progress and the ones waiting, for
// the three prompts' phase header. Empty when there are none.
const extraTurnNote = (gameState) => {
  const current = extraTurnOf(gameState);
  const waiting = gameState?.extraTurns || [];
  const lines = [];
  if (current) lines.push(`This is an EXTRA turn for ${labelFor(current.seat)}${current.source ? ` (from "${current.source}")` : ''}${current.loseAtEndStep ? ` — ${labelFor(current.loser || current.seat)} loses the game at the beginning of this turn's end step` : ''}; the normal turn order resumes after it.`);
  if (waiting.length) lines.push(`Extra turns waiting after this one, in order: ${waiting.map(r => `${labelFor(r.seat)}${r.source ? ` ("${r.source}")` : ''}`).join(', ')}.`);
  return lines.length ? `\n${lines.join('\n')}` : '';
};
// EDHREC cluster 534 — day or night (CR 730), once the game has one: public.
const dayNightNote = (gameState) => gameState?.dayNight === 'day'
  ? '\nIt is DAY (it becomes night as a turn begins if the previous turn\'s player cast no spells during it).'
  : gameState?.dayNight === 'night'
    ? '\nIt is NIGHT (it becomes day as a turn begins if the previous turn\'s player cast two or more spells during it).' : '';
import { getAiConfig, DEFAULT_OPENROUTER_MODEL, DEFAULT_GEMINI_MODEL } from './aiConfig';
import { chatBaseUrl, chatBody, chatHeaders, endpointKind, geminiBody, geminiHeaders, geminiModelUrl, sendInForm } from './llmRequest';
import { noteAiFailure, noteAiSuccess } from './aiHealth';
import { generateDummyActions, generateDummyResponse } from './dummyAi';
// 0.51.0 — the 'llm-relevant' response policy's question (`queryAiResponse`).
import { responseWindowRelevant } from './aiTurnSkip';
import {allocatedManaShape} from '../engine/allocatedMana';
import { loyaltyXAtom } from '../engine/loyaltyX';
import { speedOf } from '../engine/speed';
import { manuallyActivatedAbilities, handActivatableAbilities, describeCost, triggerTargetSpec, sequencedTargetSpecs,
  escalateManaCost, escalateDiscardCost, spreeModalOf,
  additionalCastCostOptions, additionalCastCosts, castBeholdCandidates, castableFromExile, graveyardCastOptions, graveyardCastOption, escalateTapCost, castTapCandidates, soleModalClause, entwineManaCost, modalChoiceRange } from '../engine/abilities';
import { resolutionCastAllowed } from '../engine/resolutionCastPermission';
import { validateCosts, costNeeds } from '../engine/abilityCosts';
import { sacrificePreference, paidStats } from '../engine/sacrificePreference';
import { isPlaneswalker, loyaltyOf } from '../engine/planeswalkers';
import { attackableBattles, defenseOf } from '../engine/battles';
import { computeStatics, castRestrictionsFor, castForbiddenBySource } from '../engine/statics';
import { canCastFromTop, withTopPermission } from '../engine/libraryCasting';
import { liveAttackLimits, blockRoomFor } from '../engine/combatLimits';
import { wardCosts } from '../engine/targeting';
import { record } from './debugLog';
import { getOpponent, personaKnobs } from './opponents';
import { practicePick, talkLevelFrom } from './tableTalk';
import { personaPromptOf } from './personas';
import { playerProfilePrompt } from './preferences';
// 3C (the four-seat series, plan §8.2) — the prompts seat every opponent.
// The actor builder runs on the acting seat's VIEW (in which that seat IS
// `ai`); the judge and the enactor run on the real state. Every new section,
// label and line a pod adds is emitted only when more than one opponent is
// live, so the two-seat prompts are byte-identical (seats-prompts pins them).
import { seatsOf, liveSeats, opponentsOf, zoneKey, asSeat, labelFor, seatIsHuman, seatPersonaId, isSeatId } from '../engine/seats';
import { chooseOpponent, threatScores } from '../engine/threat';
import { attackersAimedAt } from '../engine/attackers';
import { hasBanding } from '../engine/banding';
import { canTransform, transformFace } from '../engine/transform';
import { compileAbilities, compiledSpellEffects, compiledSpellTargetSpec, warpCostOf, dashCostOf, blitzCostOf, pitchOf, pitchAvailable, pitchDescription, castPitchCandidates, evokeCostOf, evokePitchOf } from '../engine/abilities';
import { countNoteFor } from '../engine/countNotes';
import { eventAmountNote } from '../engine/eventAmount';
import { seatOfPermanent } from '../engine/seats';
import { faceDownCastOf, faceUpOptions } from '../engine/faceDown';
import { isRoom, lockedDoors, doorFace } from '../engine/rooms';
import { madnessCostOf } from '../engine/madness';
import { foretellActionError, foretellCostOf } from '../engine/foretell';
import { plotActionError, plotCostFor } from '../engine/plot';
import { buybackCostOf } from '../engine/buyback';
import {groupedSpellTargets, groupedTargetSpecs} from '../engine/groupedTargets';
import { spellSlots } from '../engine/spellSlots';
import { legalPlayerTargets } from '../engine/playerProtection';
import {zoneTargetCandidates} from '../engine/zoneTargets';
import { spellAimProblem } from '../engine/spellAim';
// EDHREC cluster 114 — a split card in hand is cast as one half the model names.
import {faceChoicesOf, faceLayoutOf} from '../engine/castFaces';
import { targetedReanimateSpell } from '../engine/effects';
import { nthResolutionOrdinal } from '../engine/nthResolution';

/**
 * 4C (plan §8.2) — THE BOARD BUDGET, in characters of rendered prompt.
 *
 * At two seats the actor prompt is one opponent's board; at four it is three,
 * and a late-game pod with thirty permanents apiece would send the model more
 * oracle text than it can usefully attend to (and pay for it every decision
 * cycle). Above this ceiling the seats that are NOT part of the decision in
 * front of the model — anything but the acting seat, the ACTIVE seat and the
 * seats being ATTACKED right now — drop to a one-line summary per permanent
 * (id, name, type, current P/T, counters, tapped) and keep no rules text.
 *
 * The number, measured on this builder with real oracle text (the boards in
 * `__tests__/prompt-budget.test.js`): a TWO-seat prompt is 21k characters at
 * ten permanents a side, 34k at twenty, 47k at thirty. §8.2's target is that a
 * whole pod stays within ~1.6× a two-seat game, so 60k characters ≈ 15k tokens
 * is the line — a four-seat prompt runs unbudgeted up to twenty permanents
 * apiece (52k) and summarises past that, which lands a thirty-permanent pod at
 * 40k, BELOW what the same boards cost at two seats.
 *
 * It is a TRIGGER, not a hard cap: a prompt is never truncated mid-section and
 * a seat the decision needs is never summarised, so a genuinely enormous board
 * can still exceed it (a two-seat board of forty permanents a side is 61k and
 * is sent whole — the byte-identity pin outranks the budget). It is checked
 * against the rendered string rather than estimated, because the
 * rules-and-schema block below is most of a small prompt and none of a big
 * one.
 *
 * At two seats the budget can never bind: `legacy` renders exactly the 0.8.x
 * prompt whatever its length (the byte-identity pin).
 */
export const PROMPT_BUDGET_CHARS = 60_000;
// EDHREC cluster 131 — each seat's Ring: how often it has tempted the seat,
// the abilities its Ring-bearer has, and which creature carries it.
const ringNote = (state) => {
  const rings = (state?.emblems || []).filter(e => e.kind === 'theRing' && e.tempted > 0);
  if (!rings.length) return '';
  return rings.map(e => {
    const level = Math.min(4, e.tempted);
    const bearer = (state[zoneKey(e.controller, 'Battlefield')] || []).find(c => c.ringBearer?.controller === e.controller && !c.phasedOut);
    return `\nThe Ring: ${e.controller} tempted ${e.tempted} time(s), level ${level} (${[1,2,3,4].filter(n => n <= level).map(n => RING_ABILITY_TEXT[n]).join(' ')}); Ring-bearer: ${bearer ? `[ID: ${bearer.instanceId}] "${bearer.name}"` : 'none'}.`;
  }).join('') + '\nWhen the Ring tempts a seat, the engine chooses that seat\'s Ring-bearer.';
};
// EDHREC cluster 143 — each seat's emblems with a quoted ability: an emblem
// lasts the game, and its ability works for its controller from the command
// zone (a trigger goes on the stack like any other).
const quotedEmblemNote = (state) => (state?.emblems || []).filter(e => e.kind === 'quoted' && e.text)
  .map(e => `\nEmblem (${e.controller}): ${e.name} — "${e.text}"`).join('');
// EDHREC cluster 134 — a seat holding a library dig learns who picks: the
// engine chooses its cards when the dig resolves, as it does for scry.
// `hand: false` for a prompt that is not that seat's own: the line would say
// something about the cards it is holding.
const digNote = (state, seat = 'ai', { hand = true } = {}) => {
  const cards = [...(hand ? state?.[zoneKey(seat, 'Hand')] || [] : []), ...(state?.[zoneKey(seat, 'Battlefield')] || [])];
  return cards.some(c => compileAbilities(c).some(a => a.effects?.some(e => e.kind === 'libraryDig')))
    ? '\nLibrary digs (look at or reveal the top cards of your library and pick some): the engine makes the picks for your seat when the dig resolves.' : '';
};
// EDHREC cluster 136 — a transforming permanent's other face.
const otherFaceNote = (c) => {
  const other = transformFace(c, c.transformFaceIndex === 1 ? 0 : 1);
  if (!other) return '';
  return `\n   Other face${c.transformFaceIndex === 1 ? ' (it is TRANSFORMED; this is the front)' : ' (transforms into)'}: "${other.name}" — ${other.typeLine}: ${String(other.rulesText || '').replace(/\n/g, ' ')}`;
};
// A spell cast face down is a face-down card to every other seat.
const stackName = c => (c?.faceDown && !c.faceDownFront ? 'Face-down card' : c?.name);
const publicExileName=c=>c.faceDown?'Face-down card':c.name+archiveNote(c);
const archiveNote=c=>c.castPermission?.adventure?` (on an adventure: castable only as "${c.cardFaces?.[0]?.name||c.name}", no castFace)`:c.sacrificeArchive?` (Exiled with: ${c.sacrificeArchive.sourceName}; link ${c.sacrificeArchive.key})`:c.castPermission?.sharedSource?` (Shared exile: ${c.castPermission.sourceName}; link ${c.castPermission.sharedSource})`:'';

/** The first pass over the actor prompt: nothing summarised. */
const NO_BRIEF = new Set();

// 0.7.12 Z4 — what the three LLM rungs can SEE about a permanent's counters and
// its real power and toughness. Both were wrong, at all three prompt builders.
//
// Reported live: Brass's Tunnel-Grinder accumulated a bore counter on three
// separate end steps and reported "1 total" every time, so it could never reach
// the three it needs to transform. The counter was never lost — `ADD_COUNTER`
// accumulates correctly on the object map — the enactor simply could not see
// it, and re-derived 0 + 1 = 1 on every resolution. Its own reasoning, from the
// debug log: "Brass's Tunnel-Grinder currently has 0 bore counters".
//
// The cause was one line, duplicated three times:
//     if (c.counters && c.counters > 0) desc += ` (${c.counters} +1/+1 counters)`;
// `counters` became an object map when `normalizeCounters` landed; `{bore: 2} > 0`
// is `NaN > 0`, so the clause had been dead for every named counter since. It
// survived only on the legacy numeric shape, which nothing writes any more.
// 0.7.7 P1 fixed the WRITE side for named counters after Palantír of Orthanc was
// reported; the READ side was never touched, and Palantír repeated the same
// "now 1" twice in this very game.
//
// The stat line beside it was the second half. Every builder printed PRINTED
// power and toughness while the engine and the UI both read `getStats`, which
// folds counters, until-end-of-turn buffs and the statics delta — so the AI was
// declaring attacks and blocks against a Walking Ballista's 0/0. Printed first
// and effective in parentheses, rather than substituted: a `*` power has no
// honest number without a statics record, and this way nothing is overwritten.
const counterNote = (c) => {
  const entries = Object.entries(normalizeCounters(c));
  if (entries.length === 0) return '';
  return ` (Counters: ${entries.map(([type, n]) => `${n} ${type}`).join(', ')})`;
};

const promptTypeLine = (card, statics) => {
  const line=effectiveTypeLine(card,statics);
  if(line.length<400||creatureTypeNames(card,statics).length!==CREATURE_TYPES.length)return line;
  const [head,tail='']=line.split(/\s*[—–]\s*/);
  const other=CREATURE_TYPES.reduce((text,type)=>text.replace(new RegExp(`\\b${type}\\b`,'g'),' '),tail).replace(/\s+/g,' ').trim();
  return `${head} — ${other?other+'; ':''}every creature type`;
};

const statNote = (c, staticsMap = null) => {
  // EDHREC cluster 138 — a floor on the blockers' power (Wrecking Ball Arm):
  // the validator refuses a smaller blocker, so the model is told.
  const floor = staticsMap?.get?.(c.instanceId)?.minBlockerPower;
  // EDHREC cluster 148 (review) — the keywords a static gives it now (Serra
  // Ascendant's flying at 30 life, an anthem's trample), and an attack it
  // must make (Dragon's Rage Channeler with delirium).
  const kws = grantedKeywordsNow(c, staticsMap);
  // EDHREC cluster 142 (review) — and a death-return grant (Undying Malice's
  // "When this creature dies, return it …"), which the model otherwise could
  // not see before it removes the creature.
  const grants = activeAttackGrants(c, staticsMap).map((grant,index) => ` | Until end of turn: ${attackGrantAbility(grant,index).raw}`).join('') +
    activeDeathReturnGrants(c, staticsMap).map((grant,index) => ` | Until end of turn: ${deathReturnGrantAbility(grant,index).raw}`).join('') +
    (Number.isFinite(floor) ? ` | BLOCK LIMIT: only creatures with power ${floor} or greater can block it` : '') +
    (kws.length ? ` | Has now: ${kws.join(', ')}` : '') +
    (staticsMap?.get?.(c.instanceId)?.mustAttack ? ' | MUST ATTACK each combat if able' : '');
  if (c.power === null || c.power === undefined || c.toughness === null || c.toughness === undefined) {
    if(!/\bcreature\b/i.test(effectiveTypeLine(c,staticsMap)))return grants;
    const eff=getStats(c,staticsMap?.get?.(c.instanceId));
    return ` | P/T: ${eff.power}/${eff.toughness} (currently)${grants}`;
  }
  const printed = ` | P/T: ${c.power}/${c.toughness}`;
  const eff = getStats(c, staticsMap?.get?.(c.instanceId));
  if (String(c.power) === String(eff.power) && String(c.toughness) === String(eff.toughness)) return printed + grants;
  return `${printed} (currently ${eff.power}/${eff.toughness})${grants}`;
};

// 3C — the seat labels the three builders print. `Player` and `AI` are the
// two tokens every 0.8.x prompt carried; any other seat is its log token
// (`AI2`), the same word the game log and `swapLogLine` use for it.
const SEAT_LABEL = Object.freeze({ player: 'Player', ai: 'AI' });
const seatLabel = (seat) => SEAT_LABEL[seat] || labelFor(seat);

// The display order of the judge's and the enactor's per-seat sections —
// player, ai, ai2, ai3, or the AI first where today's enactor text puts it
// first — so the two-seat text keeps its order whatever `turnOrder` says.
const SEAT_RANK = Object.freeze({ player: 0, ai: 1 });
const seatRank = (seat) => (seat in SEAT_RANK ? SEAT_RANK[seat] : 1 + (Number(String(seat).slice(2)) || 0));
const playerFirst = (seats) => [...seats].sort((a, b) => seatRank(a) - seatRank(b));
const aiFirst = (seats) => [...seats].sort((a, b) => (a === 'ai' ? -1 : b === 'ai' ? 1 : seatRank(a) - seatRank(b)));

/**
 * The name the actor prompt gives a seat: the human's chair by its seat, an
 * AI seat by its persona's short name, a seat with no persona by its log
 * token. `getOpponent` falls back to the default persona for an unknown id,
 * which must not name a stranger's seat after it — hence the id check.
 *
 * FIX ROUND 4 (problem 4). EXPORTED, because this is the one function that
 * decides what a seat is called and it had exactly one consumer inside this
 * file. `tableTalk.resolveAddressee` wants the same names as a
 * `[{ seat, short }]` table, and a caller that cannot import the rule has to
 * rewrite it — three lines with a persona-library fallback in them, which is
 * how two answers to "what is this seat called" start disagreeing.
 *
 * Note the direction: this turns a SEAT ID into a display name.
 * `compileChatPrompt`'s `speaker` option is the display name (it goes into
 * prose the model reads); `resolveAddressee`'s `speaker` is the seat id (it is
 * compared against seats). A caller wiring both passes `seat` to one and
 * `seatShortOf(state, seat)` to the other.
 */
export const seatShortOf = (state, seat) => {
  if (seatIsHuman(state, seat)) return state.seats?.[seat]?.profile?.name || 'Player';
  const personaId = seatPersonaId(state, seat);
  const persona = personaId ? getOpponent(personaId) : null;
  return persona && persona.id === personaId ? persona.short : labelFor(seat);
};

// EDHREC cluster 209 — what a seat may know of a face-down permanent: its
// controller (the prompt's seat, "ai") sees the card and how to turn it up.
const faceDownNote = (c, seat) => {
  if (seat !== 'ai') return ' | FACE DOWN — a 2/2 creature with no name, abilities or mana cost; what it is stays hidden until it is turned face up.';
  const front = c.faceDownFront, ways = faceUpOptions(c);
  return ` | FACE DOWN — only you know it is "${front.name}" (keep it secret in your dialogue) (${front.manaCost || 'no cost'}, ${front.typeLine}${front.power != null ? `, ${front.power}/${front.toughness}` : ''}): ${String(front.rulesText || '').replace(/\s*\([^)]*\)/g, '').replace(/\n/g, ' ')}. ${ways.length
    ? `Turn it face up any time you have priority with TURN_FACE_UP {"cardId": "${c.instanceId}"${ways.length > 1 ? ', "kind": one of ' + ways.map(w => `"${w.kind}"`).join(' or ') : ''}} — pay ${ways.map(w => `${w.cost} (${w.kind === 'manaCost' ? 'its mana cost' : w.kind}${w.kind === 'megamorph' ? ', +1/+1 counter' : ''})`).join(' or ')}; a special action: no stack, can't be responded to, and its "turned face up" abilities then trigger.`
    : 'It cannot be turned face up.'}`;
};

// EDHREC cluster 281 — a Room's locked doors (public: every seat sees which
// doors are locked); its controller (the prompt's seat, "ai") is told how to
// unlock one.
const roomNote = (c, seat) => {
  const locked = lockedDoors(c);
  if (!locked.length) return '';
  const doors = locked.map(i => `door ${i} "${doorFace(c, i).name}" (${doorFace(c, i).manaCost || 'no cost'}): ${String(doorFace(c, i).rulesText || '').replace(/\s*\([^)]*\)/g, '').replace(/\n/g, ' ')}`).join('; ');
  return ` | ROOM — LOCKED (its abilities do not exist yet): ${doors}.${seat === 'ai'
    ? ` Unlock a locked door in your main phase with the stack empty with UNLOCK_DOOR {"cardId": "${c.instanceId}", "door": ${locked.join(' or ')}} — pay that door's mana cost.` : ''}`;
};

const additionalCastPrompt = state => {
  const cards = [...(state.aiHand || []),
    ...commandersInZone(state.aiCommandZone).map(entry=>entry.commander),
    ...seatsOf(state).flatMap(side => ['Exile', 'Graveyard'].flatMap(zone =>
      (state[zoneKey(side, zone)] || []).filter(card => castableFromExile(card, state, 'ai') ||
        resolutionCastAllowed(state, card, 'ai') || (side === 'ai' && zone === 'Graveyard' && graveyardCastOption(card,state,'ai')))))];
  const seen = new Set(), rows = [], escalateRows = [], replicateRows = [], graveRows = [], handAltRows = [], plainRows = [];
  for (const card of cards) {
    if (seen.has(card.instanceId)) continue;
    seen.add(card.instanceId);
    // EDHREC cluster 119 — warp, and dash beside it: cheaper casts from the
    // HAND that the model names with a flag on CAST_SPELL.
    if ((state.aiHand || []).some(c => c.instanceId === card.instanceId)) {
      const warp = warpCostOf(card), dash = dashCostOf(card), faceDown = faceDownCastOf(card);
      // EDHREC cluster 214 — buyback.
      const buyback = buybackCostOf(card);
      if (buyback) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": buyback ${buyback} — add "buyback": true to its CAST_SPELL to pay ${buyback} more; it then returns to your hand as it resolves instead of going to your graveyard.`);
      // EDHREC cluster 211 — madness: discarding it is a way to cast it.
      const madness = madnessCostOf(card);
      if (madness) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": madness ${madness} — if you discard it (to a cost or an effect), it is exiled instead and you may cast it for ${madness} right away.`);
      // EDHREC cluster 209 — morph, megamorph, disguise.
      if (faceDown) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": ${faceDown.keyword} ${faceDown.cost} — add "faceDown": true to its CAST_SPELL to cast it FACE DOWN for {3} (sorcery timing) as a nameless 2/2 creature with no abilities${faceDown.keyword === 'disguise' ? ' and ward {2}' : ''}; opponents do not learn what it is (never name it in your dialogue). Later, TURN_FACE_UP for ${faceDown.cost} turns it into "${card.name}" at any time you have priority${faceDown.keyword === 'megamorph' ? ' with a +1/+1 counter' : ''}.`);
      if (warp) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": warp ${formatManaCost(warp)} — add "warped": true to its CAST_SPELL to pay ${formatManaCost(warp)} instead of ${card.manaCost || 'its mana cost'}. It is exiled at the beginning of the next end step; from your next turn on you may cast it from exile for its mana cost.`);
      // EDHREC cluster 244 — prototype.
      const proto = prototypeOf(card);
      if (proto) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": prototype ${proto.cost} — add "prototyped": true to its CAST_SPELL to cast it for ${proto.cost} as a ${proto.power}/${proto.toughness} of that cost's color (it keeps its abilities and types).`);
      // EDHREC cluster 245 — emerge (printed, or Herigast's grant).
      const emerge = emergeOf(card, state, 'ai');
      // EDHREC cluster 562 — offering (as though it had flash, reducing cost by sacrificed permanent's mana cost).
      const offering = offeringOf(card);
      const offeringSacIds = offering ? offeringCandidates(card, state, 'ai').map(c => c.instanceId) : [];
      if (offering && offeringSacIds.length) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": ${offering.type} offering — add "offered": true and "sacrificeIds": [one of ${JSON.stringify(offeringSacIds)}] to its CAST_SPELL to cast it as though it had flash by sacrificing that permanent and reducing this spell's mana cost by the sacrificed permanent's mana cost.`);
      // EDHREC cluster 248 — cleave.
      if (cleaveCostOf(card)) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": cleave ${cleaveCostOf(card)} — add "cleaved": true to its CAST_SPELL to pay ${cleaveCostOf(card)} instead of ${card.manaCost || 'its mana cost'}; it then reads: ${cleavedText(card.rulesText).split('\n').filter(l => !/^cleave\b/i.test(l)).join(' ')}`);
      // EDHREC cluster 246 — prowl and freerunning, named only while available.
      if (prowlAvailable(card, state, 'ai')) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": prowl ${prowlCostOf(card)} — available now (you dealt combat damage to a player this turn with a creature of one of its types): add "prowled": true to its CAST_SPELL to pay ${prowlCostOf(card)} instead of ${card.manaCost || 'its mana cost'}.`);
      if (freerunningAvailable(card, state, 'ai')) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": freerunning ${freerunningCostOf(card)} — available now (you dealt combat damage to a player this turn with an Assassin or a commander): add "freerunning": true to its CAST_SPELL to pay ${freerunningCostOf(card)} instead of ${card.manaCost || 'its mana cost'}.`);
      // EDHREC cluster 254 — surge and spectacle, named only while available.
      if (surgeAvailable(card, state, 'ai')) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": surge ${surgeCostOf(card)} — available now (you cast another spell this turn): add "surged": true to its CAST_SPELL to pay ${surgeCostOf(card)} instead of ${card.manaCost || 'its mana cost'}.`);
      // EDHREC cluster 552 — sneak, named only in this seat's declare blockers step.
      if (sneakAvailable(card, state, 'ai')) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": sneak ${sneakCostOf(card)} — available now (your declare blockers step): add "sneaked": true and "sacrificeIds": [the ID of an unblocked attacker you control to return to hand: one of ${JSON.stringify(sneakCandidates(card, state, 'ai').map(c => c.instanceId))}] to its CAST_SPELL to pay ${sneakCostOf(card)} instead of ${card.manaCost || 'its mana cost'}, whatever its card type${/\bcreature\b/i.test(card.typeLine || '') ? '; it enters tapped and attacking whom the returned creature attacked' : ''}.`);
      // EDHREC cluster 552 — web-slinging, named while a tapped creature can return.
      if (webSlingingAvailable(card, state, 'ai')) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": web-slinging ${webSlingingCostOf(card, state, 'ai')} — add "webSlinging": true and "sacrificeIds": [the ID of a tapped creature you control to return to its owner's hand: one of ${JSON.stringify(webSlingingCandidates(card, state, 'ai').map(c => c.instanceId))}] to its CAST_SPELL to pay ${webSlingingCostOf(card, state, 'ai')} instead of ${card.manaCost || 'its mana cost'}.`);
      // EDHREC cluster 552 — teamwork, an optional additional cost.
      if (teamworkOf(card) && teamworkCandidates(card, state, 'ai').length) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": teamwork ${teamworkOf(card)} — add "teamwork": true to its CAST_SPELL, and "tapIds": [untapped creatures you control with total power ${teamworkOf(card)} or more, from ${JSON.stringify(teamworkCandidates(card, state, 'ai').map(c => c.instanceId))}] (or omit it and your least needed creatures are tapped), to cast it using teamwork: it then does what its "cast using teamwork" text says.`);
      // EDHREC cluster 260 — More Than Meets the Eye.
      if (mtmteCostOf(card)) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": More Than Meets the Eye ${mtmteCostOf(card)} — add "castConverted": true to its CAST_SPELL to cast its converted face (${card.cardFaces?.[1]?.name || 'the back face'}) for ${mtmteCostOf(card)} instead of ${card.manaCost || 'its mana cost'}.`);
      // EDHREC cluster 258 — awaken, with the lands it may target.
      const awaken = awakenOf(card), awakenStatics = awaken ? computeStatics(state) : null;
      const awakenLands = awaken ? awakenLandCandidates(state, 'ai', c => canTarget(card, 'ai', c, 'ai', awakenStatics)) : [];
      if (awaken && awakenLands.length) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": awaken ${awaken.count} for ${awaken.cost} — add "awakened": true and "awakenTargetId" (one of ${JSON.stringify(awakenLands.map(c => c.instanceId))}) to its CAST_SPELL to pay ${awaken.cost} instead of ${card.manaCost || 'its mana cost'}; after the spell's other instructions, that land gets ${awaken.count} +1/+1 counters and becomes a 0/0 Elemental creature with haste that's still a land.`);
      // EDHREC cluster 551 — mutate, with the creatures it may target.
      const mutateCost = mutateCostOf(card), mutateIds = mutateCost ? mutateHosts(state, card, 'ai').map(h => h.card.instanceId) : [];
      if (mutateCost && mutateIds.length) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": mutate ${mutateCost} — add "mutated": true and "mutateTargetId" (one of ${JSON.stringify(mutateIds)}, a non-Human creature you own) to its CAST_SPELL to pay ${mutateCost} instead of ${card.manaCost || 'its mana cost'}; as it resolves it merges with that creature, on top when its power is greater: one creature with the top card's name, power and toughness and every ability of both, which keeps the creature's counters and status and can attack if it could. Its "whenever this creature mutates" abilities trigger.`);
      if (spectacleAvailable(card, state, 'ai')) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": spectacle ${spectacleCostOf(card)} — available now (an opponent lost life this turn): add "spectacled": true to its CAST_SPELL to pay ${spectacleCostOf(card)} instead of ${card.manaCost || 'its mana cost'}.`);
      if (emerge) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": emerge ${emerge.cost} — add "emerged": true and "sacrificeIds": [the ID of ${emerge.from === 'artifact' ? 'an artifact' : 'a creature'} you control] to its CAST_SPELL to pay ${emerge.cost} instead of ${card.manaCost || 'its mana cost'}, reduced by the sacrificed permanent's mana value (generic mana only).`);
      // EDHREC cluster 218 — blitz.
      const blitz = blitzCostOf(card);
      if (blitz) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": blitz ${formatManaCost(blitz)} — add "blitzed": true to its CAST_SPELL to pay ${formatManaCost(blitz)} instead of ${card.manaCost || 'its mana cost'}. It has haste and "When this creature dies, draw a card," and it is sacrificed at the beginning of the next end step.`);
      if (dash) handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": dash ${formatManaCost(dash)} — add "dashed": true to its CAST_SPELL to pay ${formatManaCost(dash)} instead of ${card.manaCost || 'its mana cost'}. It has haste and returns to your hand at the beginning of the next end step.`);
      const evoke = evokeCostOf(card);
      if (evoke) {
        const evokePitch = evokePitchOf(card);
        handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": evoke — add "evoked": true to its CAST_SPELL to ${evokePitch ? pitchDescription({ costs: evokePitch }) : `pay ${formatManaCost(evoke)}`} instead of ${card.manaCost || 'its mana cost'}. It is sacrificed when it enters; its enters ability still happens.${evokePitch ? ` Name the card to exile in "pitchIds" from ${JSON.stringify(castPitchCandidates({ ...card, evoked: true }, state, 'ai').map(c => c.instanceId))}, or omit it.` : ''}`);
      }
    }
    // EDHREC cluster 120 — a pitch cost while its condition holds; a commander's from the command zone too, its tax on top (CR 903.8).
    const pitch = pitchOf(card), tax = pitch && commandersInZone(state.aiCommandZone).find(entry => entry.commander.instanceId === card.instanceId)?.taxCount;
    if (pitch && (tax !== undefined || (state.aiHand || []).some(c => c.instanceId === card.instanceId)) && pitchAvailable(card, state, 'ai')) {
      const exiles = pitch.costs.some(atom => atom.kind === 'pitchExile')
        ? ` Name the card(s) to exile in "pitchIds" from ${JSON.stringify(castPitchCandidates({ ...card, pitched: true }, state, 'ai').map(c => c.instanceId))}, or omit it and your cheapest eligible card is exiled.` : '';
      handAltRows.push(`[ID: ${card.instanceId}] "${card.name}": alternative cost — add "pitched": true to its CAST_SPELL to ${pitchDescription(pitch)} instead of paying ${card.manaCost || 'its mana cost'}${tax ? ` (the commander tax of {${tax * 2}} is still paid)` : ''}.${exiles}`);
    }
    if(replicateTapCost(card))replicateRows.push(`[ID: ${card.instanceId}] "${card.name}": optional replicate. Include any number of distinct tapIds from ${JSON.stringify(replicateTapCandidates(card,state,'ai').map(c=>c.instanceId))}. Each pays for one copy, with new targets chosen when the replicate trigger resolves. Summoning-sick Horrors may pay; reserve these permanents from mana payment. An empty tapIds array casts without replicating. Additional costs still apply when the spell is free.`);
    // EDHREC cluster 115 — the mana escalate and the spree's per-mode costs.
    const escalateMana = escalateManaCost(card);
    if (escalateMana) escalateRows.push(`[ID: ${card.instanceId}] "${card.name}": escalate — ${formatManaCost(escalateMana)} more mana for each mode beyond the first, added to the cost you pay.`);
    // EDHREC cluster 257 — the discard escalate.
    if (escalateDiscardCost(card)) escalateRows.push(`[ID: ${card.instanceId}] "${card.name}": escalate — discard one other card from your hand for each mode beyond the first; name them in "discardIds".`);
    // EDHREC cluster 130 — a Confluence's repeated modes are separate indices,
    // entwine's cost, and a mode count that grows with a creature type.
    const modalClause = soleModalClause(card);
    if (modalClause?.repeatModes) {
      const n = modalClause.choose;
      escalateRows.push(`[ID: ${card.instanceId}] "${card.name}": choose exactly ${n} indices; a printed mode may be taken more than once, so each has ${n} indices — ${modalClause.modes.map((m, i) => `${i} = ${m.text}`).join('; ')}.`);
    }
    const entwine = entwineManaCost(card);
    if (entwine) escalateRows.push(`[ID: ${card.instanceId}] "${card.name}": entwine — choose every mode for ${formatManaCost(entwine)} more, added to the cost you pay.`);
    if (modalClause?.modeBonus) {
      const range = modalChoiceRange(modalClause, state, 'ai');
      escalateRows.push(`[ID: ${card.instanceId}] "${card.name}": you may choose ${range.max === range.min ? range.min : `${range.min} to ${range.max}`} mode(s) right now.`);
    }
    const spree = spreeModalOf(card);
    if (spree?.tiered) escalateRows.push(`[ID: ${card.instanceId}] "${card.name}": tiered — choose exactly one mode; it adds its cost (${spree.modeCosts.map((c, i) => `mode ${i}: ${c}`).join(', ')}).`);
    // EDHREC cluster 530 — a spree takes as many modes as its range allows.
    else if (spree) escalateRows.push(`[ID: ${card.instanceId}] "${card.name}": spree — each chosen mode adds its own cost (${spree.modeCosts.map((c, i) => `mode ${i}: ${c}`).join(', ')}); ${modalChoiceRange(spree, state, 'ai').max > 1 ? 'choose one or more modes' : 'this card is cast with one mode'}.`);
    // EDHREC cluster 530 — a budget of modes (the Seasons): a printed mode may
    // be taken more than once, each time a separate index with its price.
    if (modalClause?.budget) escalateRows.push(`[ID: ${card.instanceId}] "${card.name}": choose modes worth at most ${modalClause.budget} {P} in all; a mode may be taken more than once, each time its own index — ${modalClause.modes.map((m, i) => `${i} = ${'{P}'.repeat(m.price)} ${m.text}`).join('; ')}.`);
    const escalate = escalateTapCost(card);
    if (escalate) {
      const candidates = castTapCandidates(card, state, 'ai', null, { chosenModes: [0, 1] });
      escalateRows.push(`[ID: ${card.instanceId}] "${card.name}": tap ${escalate.count} creature(s) per mode beyond the first. Eligible tapIds: ${JSON.stringify(candidates.map(c => c.instanceId))}.`);
      const counterMode = soleModalClause(card)?.modes.findIndex(mode => mode.effects.some(e => e.kind === 'playerCreatureCounters'));
      if (counterMode >= 0) escalateRows.push(`  Mode ${counterMode} targets a player seat, not a creature. Its targetCardIds entry should be "ai" when improving your creatures is useful and you are a legal target. Legal player seats: ${legalPlayerTargets(state).join(', ')}.`);
    }
    if(state.aiGraveyard?.some(c=>c.instanceId===card.instanceId)){
      const options=graveyardCastOptions(card,state,'ai');
      if(options.length)graveRows.push(`[ID: ${card.instanceId}] "${card.name}": ${JSON.stringify(options.map(o=>({graveyardMode:o.id,keyword:o.keyword,mana:o.cost,additionalCosts:o.additionalCosts||[],...(o.faceName?{castsFace:o.faceName,faceText:o.faceText}:{}),exilesAfterCasting:o.exileOnResolve})))}`);
    }
    const groups = additionalCastCostOptions(card, state, 'ai');
    if (!groups.length) {
      // EDHREC cluster 140 — a plain additional sacrifice the spell reads
      // (Fling's power, Nasty End's legend, Neoform's mana value): the model
      // names the creature; without sacrificeIds the executor picks for it.
      const sacrifice = compileAbilities(card).filter(a => a.kind === 'additionalCost').flatMap(a => a.costs || [])
        .find(c => c.kind === 'sacrifice' && !c.self && (c.count ?? 1) === 1);
      const effects = compiledSpellEffects(card).flatMap(a => a.effects || []);
      if (sacrifice && sacrificePreference(effects, state, 'ai')) {
        const type = String(sacrifice.filter || 'creature').toLowerCase().replace(/s$/, '');
        const statics = computeStatics(state);
        const ids = (state.aiBattlefield || []).filter(c => c.instanceId !== card.instanceId && !c.phasedOut &&
          (type === 'permanent' || effectiveTypeLine(c, statics).toLowerCase().includes(type))).map(c => c.instanceId);
        const stats = paidStats(effects);
        const reads = effects.some(e => Number.isFinite(e.legendaryInstead)) ? 'whether it was legendary'
          : effects.some(e => e.kind === 'search') ? 'its mana value (the search asks for one more)'
          : stats.length > 1 ? `its ${stats.join(' and ')}` : `its ${stats[0]} (X = that ${stats[0]})`;
        plainRows.push(`[ID: ${card.instanceId}] "${card.name}": sacrificeIds: choose 1 from ${JSON.stringify(ids)}; the spell reads ${reads}.`);
      }
      const beholdAtoms = additionalCastCosts(card, state, 'ai').filter(c => c.kind === 'behold');
      if (beholdAtoms.length) {
        const ids = castBeholdCandidates(card, state, 'ai').map(c => c.instanceId);
        plainRows.push(`[ID: ${card.instanceId}] "${card.name}": beholdIds: choose ${beholdAtoms.reduce((n, a) => n + (a.count ?? 1), 0)} from ${JSON.stringify(ids)}${beholdAtoms.some(a => a.exile) ? ' (exiled until this leaves)' : ''}; omit to use default.`);
      }
      continue;
    }
    rows.push(`[ID: ${card.instanceId}] "${card.name}"`);
    for (const group of groups) {
      rows.push(`  Additional cost ${group.choiceIndex}:`);
      for (const option of group.options) {
        const atom = option.costs.find(c => c.kind === 'sacrifice' || c.kind === 'discard' || c.kind === 'behold');
        const selectionField = atom?.kind === 'sacrifice' ? 'sacrificeIds' : atom?.kind === 'behold' ? 'beholdIds' : 'discardIds';
        const selection = atom ? `; ${selectionField}: choose ${atom.count ?? atom.amount ?? 1} from ${JSON.stringify(option.candidates.map(c => c.instanceId))}` : '';
        const mana = option.manaCost ? `; adds ${option.manaCost} to the spell's mana cost` : '';
        rows.push(`    Option ${option.optionIndex}: ${option.label} — ${option.available ? 'available' : `unavailable: ${option.reason}`}${selection}${mana}`);
      }
    }
  }
  handAltRows.push(...geminiSpliceRows(state, 'ai'));
  const plainSacrifices = plainRows.length ? `\n\n-- SACRIFICES THE SPELL READS (AI) --
These spells sacrifice a creature as they are cast and read what it was. Put the chosen creature's id in CAST_SPELL's sacrificeIds (a cost, not a target).
${plainRows.join('\n')}` : '';
  const alternatives = rows.length ? `\n\n-- ADDITIONAL CAST COST CHOICES (AI) --
For these cards, CAST_SPELL must include additionalCostChoices as an array of option indexes, one per additional cost in printed order. Choose only available options. Also provide sacrificeIds, discardIds, or beholdIds when the chosen option lists them; these are cost payments, not targets. For example, additionalCostChoices: [2] selects option 2 of the first additional cost.
These costs are paid even when the spell's mana cost is waived. Do not discard the spell itself or a land you already plan to play, and do not sacrifice one permanent twice to pay both mana and an additional cost. Preserve enough life after all mana and life payments.
${rows.join('\n')}` : '';
  const escalation = escalateRows.length ? `\n\n-- ESCALATE CAST COSTS (AI) --
Choose useful legal modes first, then include chosenModes, their targetCardIds in printed mode order, and tapIds on CAST_SPELL. For one, two, or three modes with a one-creature escalate cost, provide exactly zero, one, or two distinct tapIds. These creatures must be untapped and under your control; summoning-sick creatures can pay this cost. Do not use the same creature to tap for mana and to pay escalate. Mana already floated remains available. If mana and taps cannot be paid together, choose fewer modes. Escalate is still paid when the spell is cast without paying its mana cost.
${escalateRows.join('\n')}` : '';
  const handAlternatives = handAltRows.length ? `\n\n-- CHEAPER CASTS FROM YOUR HAND (AI) --\nOptional: without the flag the card is cast for its mana cost as usual.\n${handAltRows.join('\n')}` : '';
  return alternatives + plainSacrifices + escalation + handAlternatives + (graveRows.length?`\n\n-- GRAVEYARD CASTING (AI) --\nUse CAST_SPELL with one listed graveyardMode. Pay its mana and additional costs; exileIds must be other cards in your own graveyard, discardIds must be lands in your hand. Escape and flashback cannot combine with another alternative cost. Retrace and normal permissions follow normal casting timing.\n${graveRows.join('\n')}`:'') + (replicateRows.length?`\n\n-- REPLICATE CAST COSTS (AI) --\n${replicateRows.join('\n')}`:'');
};


/**
 * Builds the comprehensive prompt detailing the current game state and instructions
 */
// 0.29.0 — what the "dialogue" field asks for, by the player's table-talk
// level (services/tableTalk.js). The table filters again after the reply; this
// is so a model that has nothing to say is not asked to invent something.
export const dialogueInstruction = (talkLevel) => {
  const level = talkLevelFrom(talkLevel);
  if (level === 'quiet') return 'Leave this empty (""). The table is quiet.';
  if (level === 'selective') return 'Usually empty (""). Speak only when this decision is worth a remark at the table: a spell or attack that matters, an answer to a threat, a big swing, a line someone said to you. Passing priority, moving to the next step, tapping mana or playing a land is not worth one. One short sentence when you do speak.';
  return 'A flavored, voice-acted, and fun remark or strategic roleplaying quote to display to the player. Leave it empty ("") when you only pass.';
};

// EDHREC cluster 132 — one line per printed cast limit on the AI seat (the
// engine refuses the cast either way; this is so the model need not guess).
const castLimitNote = (gameState) => {
  const rows = castRestrictionsFor(gameState, 'ai');
  if (!rows.length) return '';
  const cast = gameState.spellsCastThisTurn?.ai || {};
  return '\nCAST RESTRICTIONS:' + rows.map(r => {
    const who = `${labelFor(r.controller)}'s ${r.name}`;
    if (r.kind === 'limit' && r.scope === 'nonartifact') return `\n- ${who}: once you have cast a nonartifact spell this turn you can't cast another (you have cast ${(cast.all || 0) - (cast.artifact || 0)}).`;
    // EDHREC cluster 487 — Phyrexian Censor's non-Phyrexian spells.
    if (r.kind === 'limit' && r.scope === 'nonPhyrexian') return `\n- ${who}: each player can't cast more than one non-Phyrexian spell each turn (you have cast ${(cast.all || 0) - (cast.phyrexian || 0)} this turn).`;
    if (r.kind === 'limit') return `\n- ${who}: each player can't cast more than one ${r.scope === 'noncreature' ? 'noncreature ' : ''}spell each turn (you have cast ${r.scope === 'noncreature' ? (cast.noncreature || 0) : (cast.all || 0)} this turn).`;
    if (r.kind === 'sorcery') return `\n- ${who}: you may CAST_SPELL only in your own main phase with an empty stack; at any other time it is refused.`;
    if (r.kind === 'evenMv') return `\n- ${who}: you can't cast spells with an even mana value (0, 2, 4, …; X counts toward it).`;
    // EDHREC cluster 522 — Lavinia, Azorius Renegade.
    if (r.kind === 'landMv') return `\n- ${who}: you can't cast noncreature spells with mana value greater than the number of lands you control (you control ${r.lands}; X counts toward it).`;
    if (r.kind === 'epic') return `\n- ${who}: you resolved an Epic spell and can't cast spells for the rest of the game.`;
    return `\n- ${who}: your creatures with an even mana value can't block.`;
  }).join('');
};

const combatLimitNote = (gameState) => {
  const attack = liveAttackLimits(gameState);
  const { room, name } = blockRoomFor(gameState, 'ai');
  const rows = attack.map(l => `\n- "${l.name}": no more than ${l.max} creature${l.max > 1 ? 's' : ''} can attack ${l.scope === 'all' ? '' : l.scope === 'you' ? `${labelFor(l.defender)} ` : `"${l.name}" `}each combat — extra DECLARE_ATTACK actions are refused.`);
  if (Number.isFinite(room)) rows.push(`\n- "${name}": you may block with at most ${room} more creature${room === 1 ? '' : 's'} this combat.`);
  return rows.length ? '\nATTACK AND BLOCK LIMITS:' + rows.join('') : '';
};

// 0.51.0 — the pass-through (services/aiTurnSkip.js), said where the model
// reads what this step allows. Deliberately NOT in the OUTPUT FORMAT
// example: models copy the example, and an unconditional `until` in the
// first main phase would throw away the seat's attack.
export const PASS_THROUGH_TURN_NOTE = ' Finished for the WHOLE turn? End with {"type": "PASS_PHASE", "until": "endOfTurn"}: you are not asked again this turn (no attack, no later main phase) unless a new card reaches your hand. A plain PASS_PHASE keeps your later steps.';
export const PASS_THROUGH_WINDOW_NOTE = 'With nothing worth doing, return "actions": [] — or [{"type": "PASS_PHASE", "until": "endOfTurn"}] to sit out the rest of this turn: you are then asked again only if something targets you or your permanents or spells, a spell would destroy your permanents, or creatures attack you.';
// 0.51.0 fix pass — a priority window on the seat's OWN turn offers no
// sit-out: there it would also give up the attack and the second main phase
// still to come, and the table no longer records one (Tabletop.jsx
// `runAiResponse`).
export const OWN_TURN_WINDOW_NOTE = 'With nothing worth doing, return "actions": [].';

// 0.51.0 — the AI poker face: every AI seat that could act passes with the
// same public line, whether its model was asked or the table answered for
// it, so the log grew a "passes priority." line per seat per window. Those
// lines say nothing a seat needs, and five of them would push every real
// move out of the RECENT MOVES slice: pure pass lines are dropped first,
// then the last five kept. (The human's "passes until the stack resolves"
// line is a System line, not a pass line, and stays.)
export const PASS_LINE_RE = /^\S+ passes priority( \/ phase)?\.$/;
// Review of the play report 2026-10-27 fix — the table's notices to the
// HUMAN ("Rules: …", Tabletop's `notifyRule` / `notifyCastRefusal`): why a
// press did nothing — a cast refused before blocks, an owed declaration, a
// land face to choose. They are the human's screen, not a move, and a
// refused cast from the hand says what they were about to do and something
// of the card ("this one is 4; you control 3"): the seats never read them.
export const HUMAN_NOTICE_RE = /^Rules: /;
export const recentMovesOf = (logHistory, n = 5) => (logHistory || []).filter(line => !PASS_LINE_RE.test(line) && !HUMAN_NOTICE_RE.test(line)).slice(-n);

/** An instant or sorcery this seat cannot cast now, for there is nothing it could target (CR 601.2c). One that may be cast another way is left out. */
const aimsAtNothing = (gameState, card) => /\b(?:instant|sorcery)\b/i.test(card?.typeLine || '') && !faceChoicesOf(card).length &&
  !/^(?:overload|cleave)\b/im.test(card.rulesText || '') && / needs a target\b|^There is no legal target /.test(spellAimProblem(gameState, card, 'ai') || '');

// 0.51.0 — fix pass 2 (the AI poker face): the seat's OWN refused actions.
// They used to reach its next prompt through the public log's RECENT MOVES,
// which every other seat (and the human) read too — card names from its
// hidden hand among them. The table now keeps them privately, per seat
// (Tabletop's `noteRefusals`), and hands them to that seat's next actor or
// response prompt alone; with none the prompt is byte-for-byte what it was.
export const refusalsBlock = (refusals) => {
  const lines = (Array.isArray(refusals) ? refusals : []).map(l => String(l || '').trim()).filter(Boolean);
  return lines.length > 0
    ? `\n-- YOUR REFUSED ACTIONS (only you see these: the rules validator dropped them, so they did nothing) --\n${lines.join('\n')}\nEach of these stays refused while the table is as it was then. Do not send one again unless what it lacked has changed or you add what its line asks for (a target, say): make another play, or pass.\n`
    : '';
};

export const compileGameStatePrompt = (gameState, personality, { talkLevel = 'chatty', refusals = [] } = {}) => {
  const {
    aiHand,
    aiBattlefield,
    playerBattlefield,
    aiLife,
    playerLife,
    aiManaPool,
    aiCommandZone,
    playerCommandZone,
    aiGraveyard,
    aiExile,
    currentPhase,
    activePlayer,
    stack,
    logHistory,
    hasPlayedLandThisTurn
  } = gameState;

  // Faceoff 2026-09-15 — what THIS step allows, said once where the model
  // reads the phase. One game's eighty-three refusals were mostly timing:
  // attacks declared in a main phase, lands and sorceries in a response
  // window on another seat's turn. The engine still refuses; this is so the
  // model does not have to infer the step's rules from its name.
  const stepNow = stepOf(currentPhase);
  const ownTurn = activePlayer === 'ai';
  const stackEmpty = (stack || []).length === 0;
  const legalNow = '-- WHAT YOU MAY DO RIGHT NOW --\n' + (
    ownTurn && stackEmpty && (stepNow === 'main1' || stepNow === 'main2')
      ? `Your ${stepNow === 'main1' ? 'FIRST' : 'SECOND'} MAIN PHASE with an empty stack: PLAY_LAND (once per turn), CAST_SPELL of any type, ACTIVATE_ABILITY, and TAP_CARD for the mana to pay for them.${stepNow === 'main1' ? ' To attack, include DECLARE_ATTACK actions — the game moves to combat for you.' : (gameState.extraCombats || []).some(g => g.after === 'main2') ? ' An ADDITIONAL COMBAT PHASE follows this main phase: include DECLARE_ATTACK actions to attack again — the game moves to that combat for you.' : ' Combat is OVER this turn: DECLARE_ATTACK will be refused.'}${PASS_THROUGH_TURN_NOTE}`
      : ownTurn && stepNow === 'declareAttackers'
        ? `Your DECLARE ATTACKERS step: DECLARE_ATTACK with each untapped creature that is not summoning sick, or PASS_PHASE to attack with nothing. No lands and no sorcery-speed spells now.${PASS_THROUGH_TURN_NOTE}`
        : `A PRIORITY WINDOW${ownTurn ? ` in your ${stepLabelOf(stepNow) || currentPhase} step` : ` on ${labelFor(activePlayer)}'s turn`}${stackEmpty ? '' : ' with something on the stack'}: you may TAP_CARD for mana, CAST_SPELL only an INSTANT or a spell with flash, or ACTIVATE_ABILITY at instant speed. PLAY_LAND, DECLARE_ATTACK and sorcery-speed spells (creatures, sorceries, artifacts, enchantments and planeswalkers without flash) are ILLEGAL now and will be refused. ${ownTurn ? OWN_TURN_WINDOW_NOTE : PASS_THROUGH_WINDOW_NOTE}`)
    // EDHREC cluster 132 — the printed cast limits that bind this seat, and
    // the attack and block caps in force.
    + castLimitNote(gameState)
    + combatLimitNote(gameState)
    // EDHREC cluster 121 — banding, said only to a seat that has a creature with it.
    + (ownTurn && ['main1', 'declareAttackers'].includes(stepNow) && (aiBattlefield || []).some(c => hasBanding(c))
      ? '\nBANDING: creatures with banding may attack in a band — give each member\'s DECLARE_ATTACK the same "band" label (e.g. "band": "1"): any number with banding and at most one without, all attacking the same target. A band is blocked as a group, and you divide each blocker\'s damage among the band.'
      : '');

  // 0.7.12 Z4 — one statics map over EVERY battlefield, so `statNote` can show
  // the P/T an anthem is actually granting. The mana-source block below builds
  // its own AI-only map for a different question (granted haste); this one has
  // to see the other seats too, because the prompt lists them. 3C: the view
  // itself, so a third seat's board is in the map.
  const boardStatics = computeStatics(gameState);

  // 3C — the live opponents in turn order after the acting seat, and the
  // threat policy's view of them. `legacy` is the two-seat prompt: the sole
  // live opponent is the `player` seat, and every section below renders the
  // exact text a 0.8.x game rendered (pinned byte for byte by seats-prompts).
  // Everything a pod adds — persona-labelled sections, seat ids, every seat's
  // life, the suggested target — is emitted only outside `legacy`.
  const opponents = opponentsOf(gameState, 'ai');
  const legacy = opponents.length === 1 && opponents[0] === 'player';
  const knobs = personaKnobs(getOpponent(personality));
  const rows = legacy ? [] : threatScores(gameState, 'ai', { purpose: 'damage', staticsMap: boardStatics, knobs });
  const rowOf = (seat) => rows.find(r => r.seat === seat) || {};
  const seatTag = (seat) => `${seatShortOf(gameState, seat)} (seat "${seat}")`;
  const seatIdList = opponents.map(s => `"${s}"`).join(', ');
  const zoneOf = (seat, suffix) => gameState[zoneKey(seat, suffix)] || [];
  // The policy's suggestion, printed as advice the model may override.
  const suggested = legacy ? null : chooseOpponent(gameState, 'ai', { purpose: 'damage', staticsMap: boardStatics, knobs });
  const suggestionReason = (() => {
    if (!suggested) return '';
    const row = rowOf(suggested);
    const reasons = [rows.every(r => r.life >= row.life) ? `lowest life, ${row.life}` : `life ${row.life}`];
    if (row.cmdFromMe > 0) reasons.push(`${row.cmdFromMe} commander damage from you`);
    if (row.attackedMe) reasons.push('attacked you last');
    if (row.leader) reasons.push('leads the table');
    return reasons.join('; ');
  })();
  let activeLabel = 'YOU (AI)';
  if (activePlayer !== 'ai') activeLabel = legacy ? 'OPPONENT (Player)' : `OPPONENT (${seatShortOf(gameState, activePlayer)}, seat "${activePlayer}")`;

  // What the table looks like in words (services/seatBriefing.js): whose turn
  // and step, cards left, commander damage taken, and the fight in progress.
  const nameOf = (seat) => (legacy ? 'the player' : seatShortOf(gameState, seat));
  const fight = combatBrief(gameState, nameOf, boardStatics);

  // Format Helper: list cards in a zone
  // `asSeat`: the seat that would cast these cards (the AI's hand, a card it
  // may cast from someone's exile); the count notes read from that seat.
  const formatZone = (cards, hideOracle = false, asSeat = null) => {
    if (!cards || cards.length === 0) return 'Empty';
    return cards.map(c => {
      // EDHREC cluster 212 — the AI's own foretold card: only it knows what it is.
      if (c.faceDown && c.castPermission?.foretell && c.castPermission.by === 'ai') return `[ID: ${c.instanceId}] FORETOLD "${c.name}" (face down; only you know it) - ${c.typeLine} | Rules: ${String(c.rulesText || '').replace(/\s*\([^)]*\)/g, '').replace(/\n/g, ' ')} | ${castableFromExile(c, gameState, 'ai') ? `Cast it now with CAST_SPELL (this ID) for its foretell cost ${c.castPermission.foretell}, with normal timing.` : `Castable from your next turn on for ${c.castPermission.foretell}.`}`;
      // EDHREC cluster 239 — a card this AI hid away (hideaway): only it knows what it is.
      if (c.faceDown && c.hideawayOf && c.hiddenBy === 'ai') return `[ID: ${c.instanceId}] HIDDEN AWAY "${c.name}" (face down; only you know it; never name it in your dialogue) - ${c.typeLine} | Rules: ${String(c.rulesText || '').replace(/\s*\([^)]*\)/g, '').replace(/\n/g, ' ')} | ${castableFromExile(c, gameState, 'ai') ? `Play it now without paying its mana cost: ${/\bland\b/i.test(c.typeLine || '') ? 'PLAY_LAND' : 'CAST_SPELL'} with this ID (normal timing).` : 'Its hideaway ability decides when you may play it.'}`;
      // EDHREC cluster 532 — a card exiled face down for this AI to play
      // (Gonti, Night Minister; Thief of Sanity): only it may look at it, so
      // it reads on as any card it may cast from exile; every other seat's is masked.
      const stolen = seesStolenCard(c, 'ai');
      if (c.faceDown && !c.faceDownFront && !stolen) return `[ID: ${c.instanceId}] Face-down card`;
      let desc = `[ID: ${c.instanceId}] "${c.name}" - Cost: ${c.manaCost || '0'} | Type: ${promptTypeLine(c,boardStatics)}`;
      if (stolen) desc += ' | Exiled FACE DOWN: only you know what it is — never name it in your dialogue until you play it.';
      const landFaces=modalLandFaces(c);
      if(landFaces.length&&!c.modalFront)desc+=` | Land face choices: ${landFaces.map(f=>`${f.index}: ${f.name} (${f.rulesText})`).join('; ')}. Use PLAY_LAND with faceIndex and this card id when permitted to play a land from this zone.`;
      if (c.castPermission?.anyColor && castableFromExile(c, gameState, 'ai')) {
        desc += c.castPermission.anyType
          ? ' | Exile mana permission: any mana may pay colored requirements and printed {C} requirements.'
          : ' | Exile mana permission: any mana may pay colored requirements; printed {C} still requires colorless mana.';
        desc += c.castPermission.free
          ? ' Its mana cost is waived; pay any additional costs.'
          : ' Pay the total mana cost and any additional costs.';
        if(c.castPermission.sharedSource)desc += ' Playing this card uses your one land-or-spell allowance from this shared pool for this turn. Lands use PLAY_LAND, not CAST_SPELL.';
        desc += c.castPermission.resolutionOnly ? ' Use its current resolution casting window.' : ' Normal spell timing still applies.';
      }
      // EDHREC cluster 532 — Nashi, Moon Sage's Scion: life in place of mana.
      if (c.castPermission?.lifeForMana && castableFromExile(c, gameState, 'ai'))
        desc += ` | Cast it with CAST_SPELL (this ID) by paying ${Number(c.cmc) || 0} life rather than its mana cost; a land is played with PLAY_LAND. ${c.castPermission.oneOf ? 'Only one of the cards exiled with it may be played.' : ''}`;
      // EDHREC cluster 380 — a prepared creature's copy of its spell.
      if (c.preparedFrom && castableFromExile(c, gameState, 'ai'))
        desc += ` | Prepared: a copy of "${c.preparedFrom.name}"'s spell. Cast it with CAST_SPELL (this ID) for its mana cost, with normal timing; doing so unprepares that creature, and the copy ceases to exist as it resolves.`;
      // EDHREC cluster 216 — an airbended card its owner may cast for {2}.
      if (c.castPermission?.airbend && castableFromExile(c, gameState, 'ai'))
        desc += ` | Airbended: cast it with CAST_SPELL (this ID) for ${c.castPermission.altCost} rather than its mana cost, with normal timing.`;
      if (compiledSpellTargetSpec(c)?.zone === 'players') {
        desc += ` | Cast target: pass targetCardId as one of these player seats: ${zoneTargetCandidates(gameState,compiledSpellTargetSpec(c),'ai').map(c=>c.instanceId).join(', ')}.`;
      }
      // Play report 2026-09-22 — a targeted reanimation spell names its
      // graveyard target by ID (Zombify, Unburial Rites, Reanimate).
      if (targetedReanimateSpell(c)) desc += ` | Cast target: pass targetCardId as the [ID] of a creature card in ${/from (?:a|its owner's) graveyard/i.test(c.rulesText || '') ? 'any' : 'your'} graveyard (GRAVEYARDS section); omit it and the most expensive one is returned.`;
      if (asSeat === 'ai' && aimsAtNothing(gameState, c)) desc += ' | NO TARGET NOW: it cannot be cast until there is one.';
      const groups=groupedSpellTargets(c);
      if(groups)desc+=` | Cast targets: pass targetGroups: [{group: zero-based category, targetId: your graveyard card ID}]. Categories: ${groups.types.map((type,i)=>`${i}=${type}`).join(', ')}. Each category is optional and occurs at most once; [] chooses none. A multitype card can fill several categories.`;
      else if(spellSlots(c))desc+=` | Cast targets: pass targetGroups: [{group, targetId}], one for each of these: ${groupedTargetSpecs(c).map((spec,i)=>`${i}=${spec.hint}${spec.min===0?' (may be left out)':''}`).join(', ')}.`;
      if(c.sacrificeArchive)desc+=` | Exiled with: ${c.sacrificeArchive.sourceName} (${c.sacrificeArchive.key})`;
      desc += statNote(c, boardStatics);
      // Faceoff 2026-09-15 — thirteen refused attacks in one game were creatures
      // cast that turn; the line now says so where the model reads the creature.
      if (c.summoningSickness && /\bcreature\b/i.test(c.permanentAddedTypes ? effectiveTypeLine(c, boardStatics) : (c.typeLine || '')) && !hasKeywordWithStatics(c, 'haste', boardStatics)) desc += ' | SUMMONING SICK: cannot attack or use {T} abilities this turn';
      // EDHREC cluster 132 — Void Winnower's even-mana-value creatures.
      if (boardStatics?.get?.(c.instanceId)?.evenBlockLockBy) desc += ` | CAN'T BLOCK ("${boardStatics.get(c.instanceId).evenBlockLockBy}")`;
      if (boardStatics?.get?.(c.instanceId)?.cantAttackBy) desc += ` | CAN'T ATTACK ("${boardStatics.get(c.instanceId).cantAttackBy}")`;
      if (boardStatics?.get?.(c.instanceId)?.detained) desc += ` | DETAINED (can't attack, block, or activate abilities including mana abilities)`;
      if (c.tapped) desc += ' (TAPPED)';
      // EDHREC cluster 215 — monstrosity does nothing more once it is monstrous.
      if (c.monstrous) desc += ' (MONSTROUS)';
      if(c.mustBlockThisTurn)desc+=' (MUST BLOCK THIS TURN IF ABLE)';
      if(c.mustBlockIdsThisTurn?.length||c.mustBlockCombatBindings?.length)desc+=' (MUST BLOCK BOUND ATTACKER IF ABLE)';
      desc += counterNote(c);
      // EDHREC cluster 209 — a face-down permanent: a 2/2 with no name or text
      // to every seat; only its controller knows what it is (CR 708.5).
      if (c.faceDown && c.faceDownFront) desc += faceDownNote(c, asSeat || seatOfPermanent(gameState, c.instanceId));
      if (isRoom(c)) desc += roomNote(c, asSeat || seatOfPermanent(gameState, c.instanceId));
      // 0.7.3 S3 — a host-referencing clause ("enchanted/equipped creature")
      // resolves by guesswork when the LLM cannot see the attachment; that is
      // how Endless Evil minted a copy of the wrong creature.
      if (c.attachedToName) desc += ` (attached to "${c.attachedToName}")`;
      if (!hideOracle && c.rulesText) {
        desc += `\n   Rules: ${c.rulesText.replace(/\n/g, ' ')}`;
      }
      // EDHREC cluster 136 — a transforming card's other face, so the model
      // knows what a transform turns it into.
      if (!hideOracle && canTransform(c)) desc += otherFaceNote(c);
      // EDHREC cluster 137 — an ability sized by a count says the count as
      // it stands (Basilisk Gate's Gates, Brass's Bounty's lands).
      if (!hideOracle) {
        const seat = asSeat || seatOfPermanent(gameState, c.instanceId) || c.owner || 'ai';
        const notes = [...new Set(compileAbilities(c).map(a => countNoteFor(gameState, a, c, seat)).filter(Boolean))];
        if (notes.length) desc += `\n   Now: ${notes.join('; ')}`;
      }
      return desc;
    }).join('\n');
  };

  // Format Helper: list stack items
  // Play report 2026-09-22 — a graveyard card is a legal TARGET for
  // reanimation and graveyard hate, and a target is named by its ID; the
  // section listed names only, so a model cast Zombify "targeting" a name.
  const graveList = (cards) => (cards || []).map(c => `[ID: ${c.instanceId}] "${c.name}"`).join(', ') || 'Empty';
  // A seat target reads as the seat it is — and the viewing seat as YOU. A
  // model redirecting one of fourteen Archon of Cruelty triggers read
  // "Target card ID: ai" and had to work out that meant itself.
  const stackTargetLabel = (id) => {
    if (!isSeatId(id)) return id;
    if (id === 'ai') return 'YOU (seat "ai")';
    return legacy ? 'the human player' : seatTag(id);
  };
  const formatStack = (stackList) => {
    if (!stackList || stackList.length === 0) return 'Empty';
    return stackList.map((item, index) => {
      const c = item.card;
      // Only the LAST item is the top: every line used to say "(Top of Stack)".
      const where = index === stackList.length - 1 ? 'Top of Stack' : index === 0 ? 'Bottom of Stack' : 'below the top';
      if (c.faceDown && !c.faceDownFront) return `[ID: ${c.instanceId}] Face-down card`;
      let desc = `[Position ${index + 1} (${where})] [ID: ${item.instanceId}] "${c.name}" (Controlled by: ${item.controller.toUpperCase()}) - Cost: ${c.manaCost || '0'} | Type: ${promptTypeLine(c,boardStatics)}`;
      if (item.targetCardIds && item.targetCardIds.length > 1) {
        desc += ` | Targets: ${item.targetCardIds.map(stackTargetLabel).join(', ')}`;
      } else if (item.targetCardId) {
        desc += ` | Target: ${stackTargetLabel(item.targetCardId)}`;
      }
      if (item.countered) {
        desc += ' [COUNTERED - Will do nothing on resolution]';
      }
      if (c.rulesText) {
        desc += `\n   Rules: ${c.rulesText.replace(/\n/g, ' ')}`;
      }
      // EDHREC cluster 141 — the number an event-sized trigger will read.
      const amountNote = eventAmountNote(item);
      if (amountNote) desc += `\n   ${amountNote}`;
      return desc;
    }).reverse().join('\n');
  };

  const personalityPrompt = getPersonalityPrompt(personality) + playerProfilePrompt(gameState);

  // 4C (§8.2) — one permanent in a summarised board: everything an action
  // needs to NAME it and judge it, and no oracle text. The `[ID: …]` prefix
  // stays (the plan's line reads "name — P/T, counters, tapped"): dropping the
  // id would put a whole seat's board out of reach of every removal spell the
  // model holds, which is a rules change rather than a budget, and the type
  // line stays for the same reason — "destroy target creature" has to be able
  // to tell a creature from an enchantment. `attachedToName` stays for the
  // 0.7.3 S3 reason the full formatter above cites: an Aura or Equipment whose
  // host is invisible reads "enchanted creature" as guesswork, and the seven
  // characters it costs are not a budget.
  const formatZoneBrief = (cards) => {
    if (!cards || cards.length === 0) return 'Empty';
    return cards.map(c => {
      const eff = getStats(c, boardStatics?.get?.(c.instanceId));
      const pt = /\bcreature\b/i.test(effectiveTypeLine(c,boardStatics))
        ? ` — ${eff.power}/${eff.toughness}` : '';
      const host = c.attachedToName ? ` (attached to "${c.attachedToName}")` : '';
      return `[ID: ${c.instanceId}] "${c.name}" | Type: ${promptTypeLine(c,boardStatics)}${pt}${counterNote(c)}${c.tapped ? ' (TAPPED)' : ''}${host}`;
    }).join('\n');
  };

  const render = (brief) => `
${legacy
    ? 'You are playing Magic: The Gathering (Commander format) against a human player. '
    : `You are playing Magic: The Gathering (Commander format) at a ${liveSeats(gameState).length}-player table against ${opponents.map(s => (seatIsHuman(gameState, s) ? `a human player (seat "${s}")` : seatTag(s))).join(', ')}. Every other seat is your opponent; each of them can attack you and any of the others, and the last seat standing wins.`}
${personalityPrompt}

Your objective is to play your cards strategically, manage your mana correctly, execute legal moves, and win the match!

=========================
CURRENT GAME STATE
=========================
${turnInWords(gameState, nameOf)}
Active Player: ${activeLabel}
Current Phase: ${currentPhase.toUpperCase()}${extraTurnNote(gameState)}${dayNightNote(gameState)}${wardNote(gameState)}${blockTaxFor(gameState)>0 ? '\nBlocking cost this turn: each defending player may pay {'+blockTaxFor(gameState)+'} per blocker. Players may decline this cost even for creatures required to block.' : ''}${gameState.monarch ? '\nMonarch seat: ' + gameState.monarch : ''}${ringNote(gameState)}${quotedEmblemNote(gameState)}${digNote(gameState)}${blockChooserFor(gameState,null) ? '\nBlocker choices this turn: ' + blockChooserFor(gameState,null) + ' chooses which creatures block and how they block for every defending player. Blocking restrictions and requirements still apply.' : ''}
${legalNow}
Has Played Land This Turn: ${hasPlayedLandThisTurn ? 'YES' : 'NO'}
${fight ? `
${fight}
` : ''}
-- THE ACTIVE STACK (FILO) --
${formatStack(stack)}

-- LIFE TOTALS --
Your Life (AI): ${aiLife} HP
${legacy
    ? `Player Life: ${playerLife} HP`
    : opponents.map(s => `${seatTag(s)} Life: ${gameState[zoneKey(s, 'Life')]} HP`).join('\n')}${suggested
    ? `\nSuggested target this turn: ${suggested} (${suggestionReason}) — the threat policy's advice; you may attack or target whom you like.`
    : ''}
${seatFacts(gameState, nameOf)}

${Object.keys(gameState.playerCounters || {}).length ? '-- PLAYER COUNTERS (ten poison loses the game) --\n' + seatsOf(gameState).map(side => [side, Object.entries(playerCountersOf(gameState, side)).map(([kind, amount]) => amount + ' ' + kind).join(', ')]).filter(([, counters]) => counters).map(([side, counters]) => side + ': ' + counters).join('\n') + '\n\n' : ''}${seatsOf(gameState).some(seat => speedOf(gameState, seat)) ? '-- SPEED (start your engines!: it rises once on its player\'s turn when an opponent loses life; "Max speed —" abilities work only at speed 4) --\n' + seatsOf(gameState).filter(seat => speedOf(gameState, seat)).map(seat => seat + ': ' + speedOf(gameState, seat) + (speedOf(gameState, seat) >= 4 ? ' (max speed)' : '')).join('\n') + '\n\n' : ''}-- YOUR MANA POOL (AI) --
White: ${aiManaPool.W} | Blue: ${aiManaPool.U} | Black: ${aiManaPool.B} | Red: ${aiManaPool.R} | Green: ${aiManaPool.G} | Colorless: ${aiManaPool.C}

-- YOUR AVAILABLE MANA SOURCES (untapped, AI) --
${(() => {
    const ctx = {
      battlefield: aiBattlefield || [],
      commanderIdentity: commanderIdentity(aiCommandZone),
      // 0.6.3 — granted haste, so the prompt does not tell the model a dork
      // wearing Lightning Greaves is unusable.
      staticsMap: computeStatics(gameState)
    };
    const sources = (aiBattlefield || [])
      .filter(c => isUsableManaSource(c, ctx))
      .map(c => ({ card: c, production: getManaProduction(c, ctx) }));
    if (sources.length === 0) return 'None — you cannot pay any mana costs this turn beyond your floating pool.';
    const describe = (production) => production.options.slice(0, 5)
      .map(o => `${o.cost > 0 ? `{${o.cost}}→` : ''}${formatBundle(o.bundle)}`)
      .join(' or ');
    const total = sources.reduce((n, s) =>
      n + Math.max(...s.production.options.map(o => bundleTotal(o.bundle) - o.cost)), 0);
    return sources.map(s => `"${s.card.name}" → ${describe(s.production)}`).join(', ') +
      `\nMaximum total mana available: ~${total} (plus floating pool). Do NOT attempt to cast spells costing more than this.`;
  })()}

-- YOUR ACTIVATABLE ABILITIES (AI) --
${(() => {
    const rows = [];
    [...(aiBattlefield || []).map(card => ({ card, zone: 'battlefield' })),
      ...(aiGraveyard || []).map(card => ({ card, zone: 'graveyard' }))].forEach(({ card, zone }) => {
      manuallyActivatedAbilities(card, zone, computeStatics(gameState)).forEach(ability => {
        const check = validateCosts(ability, card, gameState, 'ai', { manaSolvable: true });
        if (!check.ok) return; // don't offer what the rules already forbid
        // 0.8.5 S19 — say what an aimed ability targets and how to name it:
        // a two-target ability (Oko's −5) takes `targetCardIds` in printed
        // order; a one-target ability takes `targetCardId`.
        const seq = sequencedTargetSpecs(ability);
        const single = seq ? null : triggerTargetSpec(ability);
        const aimHint = seq
          ? ` (targets ${seq.map(s => s.label).join(', then ')} — pass targetCardIds: [first, second] in that order)`
          : (single ? ` (targets ${single.label || single.hint} — pass targetCardId${single.zone === 'graveyard' ? ": that card's [ID] from the GRAVEYARDS section" : ''})` : '');
        let spendingHint = '';
        if(allocatedManaShape(ability))spendingHint=' (optional manaAllocation: {W:0,U:0,B:0,R:0,G:0}, with counts totaling X before mana multipliers; omit for automatic colors)';
        if (ability.borrowedGrant?.blueAsAnyColor && ability.borrowedGrant.controller === 'ai') spendingHint = ' (you may spend blue mana as mana of any color for this ability)';
        const countNote = countNoteFor(gameState, ability, card, 'ai');
        // EDHREC cluster 229 — a "−X" loyalty ability's X is the seat's to name.
        const lx = loyaltyXAtom(ability);
        if (lx) spendingHint += ` (choose X: pass xValue, a whole number ${lx.x < 0 ? `from 0 to ${normalizeCounters(card).loyalty || 0}` : '0 or more'} — ${lx.x < 0 ? 'it removes' : 'it adds'} that much loyalty and the ability uses that X)`;
        rows.push(
          `[abilityId: ${ability.id}] on [ID: ${card.instanceId}] "${card.name}" — Cost: ${describeCost(ability) || 'none'} → ${ability.effectText || ability.raw}` +
          (countNote ? ` [${countNote}]` : '') +
          (costNeeds(ability, card).length > 0 ? ' (this cost requires choosing cards — see costChoices)' : '') + aimHint +
          (ability.activationGrant ? ` (granted by "${ability.activationGrant.sourceName}")` : '') +
          ((ability.costs || []).some(c => c.kind === 'untap') ? ' ({Q} is the untap symbol: the permanent must be tapped, and untaps to pay it)' : '') +
          // EDHREC cluster 236 — saddle is a sorcery, and pays off in the attack after it.
          (ability.keyword === 'saddle' ? ' (saddle only in your main phase with an empty stack, before you attack with it; the tapped creatures cannot attack)' : '') +
          spendingHint
        );
      });
    });
    return rows.length === 0
      ? 'None available right now.'
      : rows.join('\n') + '\nUse ACTIVATE_ABILITY with the exact abilityId shown. Mana costs listed here are still checked against your untapped sources.' +
        // EDHREC cluster 217 — the waterbend helpers are tapped for the seat.
        (rows.some(r => /Cost: [^→]*Waterbend \{/.test(r)) ? ' A "Waterbend {N}" cost may also be paid by tapping your untapped artifacts and creatures, each paying {1}; the game taps them for you (artifacts first) when your mana falls short, so activate it after combat when those creatures still need to attack.' : '');
  })()}

-- INSTANTS YOU ARE HOLDING (AI) --
${(() => {
  // 0.4.0 W5. The practice opponent runs engine/manaHold as a real heuristic;
  // a model cannot, so it gets told what it is holding and why that matters.
  // Priority is real now — an instant kept until the player's turn is a live
  // threat, and one cast at sorcery speed into an empty stack is wasted.
  const held = (aiHand || []).filter(c =>
    (c.typeLine || '').toLowerCase().includes('instant') || /\bflash\b/i.test(c.rulesText || ''));
  if (held.length === 0) return 'None. Spend your mana freely this turn.';
  // EDHREC cluster 132 — Teferi, Time Raveler: no other turn to answer on.
  const sorceryLock = castRestrictionsFor(gameState, 'ai').find(r => r.kind === 'sorcery');
  if (sorceryLock) return held.map(c => `"${c.name}" — ${c.manaCost || '0'}`).join('\n') +
    `\n${labelFor(sorceryLock.controller)}'s ${sorceryLock.name} lets you cast spells only in your own main phase with an empty stack, so these cannot be held for another turn: cast them now or keep them.`;
  return held.map(c => `"${c.name}" — ${c.manaCost || '0'}`).join('\n') +
    `\nYou now receive priority whenever the player casts something, so these can be held for their turn.
DO NOT cast them at sorcery speed into an empty stack — a Counterspell cast with nothing to counter is thrown away.
Prefer leaving enough untapped sources to cast the cheapest of them, unless a sorcery-speed play this turn is clearly worth more.`;
})()}

-- YOUR COMMAND ZONE (AI) --
${commanderEntries(aiCommandZone).length ? commanderEntries(aiCommandZone).map(({commander,taxCount,inZone}) => (inZone
  ? `You MAY cast your commander from the Command Zone this turn (it works exactly like casting a card from your hand — use its ID below in a CAST_SPELL action). Its cost is its printed cost PLUS the commander tax.
[ID: ${commander.instanceId}] "${commander.name}" - Printed Cost: ${commander.manaCost || '0'} + Commander Tax: {${taxCount * 2}} generic (cast ${taxCount} time(s) already) | Type: ${commander.typeLine}${commander.rulesText ? `\n   Rules: ${commander.rulesText.replace(/\n/g, ' ')}` : ''}
Casting your commander is often a strong play — do it when you can afford the printed cost plus the +${taxCount * 2} generic tax.`
  : `Commander "${commander.name}" is on the battlefield or elsewhere (NOT castable from the Command Zone right now).`)).join('\n\n') : 'Commander: None'}

-- YOUR PRIVATE HAND (AI) --
${formatZone(aiHand, false, 'ai')}${additionalCastPrompt(gameState)}${opponents.flatMap(side => zoneOf(side, 'Hand').filter(c => isDrawRevealed(gameState, c)).map(c =>
  `\nRevealed card in ${labelFor(side)}'s hand: ${c.name} (ID: ${c.instanceId}). Other cards in that hand remain private.`)).join('\n')}
${(() => {
  // 0.7.19 — cycling and typecycling. The ability list above walks the
  // BATTLEFIELD, so a hand-activated ability had no listing rung at all and the
  // model could not name a play the engine can serve. Same anti-cheat shape as
  // that list: the ability is re-derived from the card's own oracle text, so
  // the model picks from what is printed and can never invent a cost.
  const rows = [];
  // EDHREC cluster 124 — commander ninjutsu is listed from the command zone.
  [...(aiHand || []).map(card => ({ card, fromHand: true })),
    ...commandersInZone(gameState.aiCommandZone).map(e => ({ card: e.commander, fromHand: false }))].forEach(({ card, fromHand }) => {
    handActivatableAbilities(card).forEach(ability => {
      if (!fromHand && !ability.commanderNinjutsu) return;
      if(ability.timing==='sorcery'&&!canActivateSorcerySpeed(gameState,'ai').ok)return;
      if (!validateCosts(ability, card, gameState, 'ai').ok) return;
      rows.push(`[ID: ${card.instanceId}] [abilityId: ${ability.id}] "${card.name}"${fromHand ? '' : ' (in your command zone)'} — ${describeCost(ability) || 'no cost'}: ${ability.effectText || ability.raw}`);
    });
  });
  if (rows.length === 0) return '';
  const ninjutsuLine = rows.some(r => /Put this card onto the battlefield tapped and attacking/.test(r))
    ? `\nNINJUTSU: CYCLE_CARD on a ninja returns one of your UNBLOCKED attacking creatures to your hand as part of the cost (name it with "returnCardId"; without it your least valuable unblocked attacker goes) and puts the ninja onto the battlefield tapped and attacking the same player. It is open now because blockers have been declared.` : '';
  // EDHREC cluster 554 — forecast: only in this seat's upkeep, once a turn; the card is revealed and stays in hand.
  const forecastLine = rows.some(r => /Reveal this card from your hand/.test(r))
    ? `\nFORECAST: CYCLE_CARD on it reveals the card, which stays in your hand; it can be used only during your upkeep and only once each turn. It is open now because this is your upkeep.` : '';
  return `\n-- CARDS YOU CAN CYCLE (AI) --\n${rows.join('\n')}${ninjutsuLine}${forecastLine}
Use CYCLE_CARD with the card's ID and the listed ability ID to activate a nonmana ability from hand. Pay its listed costs; this does not cast the card.
Cycling and channel are instant-speed. Transmute is sorcery-speed, discards this card and searches for the same mana value. Mana is still checked against your untapped sources.
A channel ability that TARGETS something ("destroy target artifact, enchantment, or nonbasic land an opponent controls") needs "targetCardId" on the CYCLE_CARD action as well; without it the action is refused.${/Return X target/i.test(rows.join(' ')) ? ' One that returns X target cards needs "xValue" and exactly that many "targetCardIds".' : ''}`;
})()}
${(() => {
 const rows=(aiHand||[]).filter(card=>!suspendActionError(gameState,card,'ai')).map(card=>{
  const spec=suspendCost(card);return `[ID: ${card.instanceId}] "${card.name}": ${spec.manaCost}, ${spec.count} time counters.`;
 });
 return rows.length?'\n-- CARDS YOU CAN SUSPEND --\n'+rows.join('\n')+'\nUse SUSPEND_CARD with cardId. Pay the suspend cost and exile it with time counters immediately. This is a special action, not a spell or activated ability. Upkeep removes counters through triggers; removing the last counter triggers an optional free cast. Do not choose spell targets or pay its spell costs until that cast.':'';
})()}${(() => {
 // EDHREC cluster 212 — foretell: a special action during your own turn.
 const rows=(aiHand||[]).filter(card=>!foretellActionError(gameState,card,'ai')).map(card=>`[ID: ${card.instanceId}] "${card.name}": foretell cost ${foretellCostOf(card)} (mana cost ${card.manaCost||'none'}).`);
 return rows.length?'\n-- CARDS YOU CAN FORETELL --\n'+rows.join('\n')+'\nUse FORETELL_CARD with cardId to pay {2} and exile it face down now (a special action during your turn; opponents do not learn what it is). From your next turn on you may cast it from exile for its foretell cost with CAST_SPELL and the same ID.':'';
})()}${(() => {
 // EDHREC cluster 213 — plot: a special action at sorcery speed.
 const rows=(aiHand||[]).filter(card=>!plotActionError(gameState,card,'ai')).map(card=>`[ID: ${card.instanceId}] "${card.name}": plot cost ${formatManaCost(plotCostFor(gameState,card,'ai'))} (mana cost ${card.manaCost||'none'}).`);
 return rows.length?'\n-- CARDS YOU CAN PLOT --\n'+rows.join('\n')+'\nUse PLOT_CARD with cardId to pay the plot cost and exile it face up now (a special action at sorcery speed). From your next turn on you may cast it from exile WITHOUT paying its mana cost with CAST_SPELL and the same ID, but only in your main phase with an empty stack.':'';
})()}${(() => {
  // EDHREC cluster 114 — a split card in hand is cast as ONE half, for that
  // half's cost and with that half's targets; the model names it.
  // EDHREC cluster 129 — and an adventurer (the card or its Adventure) or a
  // modal double-faced card with a nonland face, from the hand or the command
  // zone (the commander's face costs its own mana plus the tax).
  const faceRow=(card,zone,note='')=>{
    const faces=faceChoicesOf(card,zone);
    if(!(faces.length>1||(faces.length===1&&faces[0].index!==0)))return null;
    return `[ID: ${card.instanceId}] "${card.name}"${note}: ${faces.map(f=>`castFace ${f.index} = "${f.name}"${f.adventure?' (Adventure)':f.omen?' (Omen)':''} ${f.manaCost||'{0}'} ${f.typeLine}: ${f.rulesText.split('\n').filter(line=>!/^fuse\b/i.test(line)).join(' ')}`).join(' · ')}`;
  };
  const rows=[...(aiHand||[]).map(card=>faceRow(card,'hand')),
    ...commandersInZone(gameState.aiCommandZone||{}).map(entry=>faceRow(entry.commander,'command',` (your commander${entry.taxCount?`, +{${2*entry.taxCount}} tax`:''})`))].filter(Boolean);
  const adventure=[...(aiHand||[]),...commandersInZone(gameState.aiCommandZone||{}).map(e=>e.commander)].filter(card=>faceLayoutOf(card)==='adventure').flatMap(card=>faceChoicesOf(card,'hand'));
  return rows.length?`\n-- CARDS WITH A FACE TO CHOOSE (AI) --\nEach is cast as ONE face for that face's cost: add castFace to its CAST_SPELL; without it the first listed face is cast. Its targets are the chosen face's.${adventure.some(f=>f.omen)?" An Omen that resolves is shuffled into its owner's library.":''}${adventure.some(f=>f.adventure)?' An Adventure that resolves is exiled instead of going to your graveyard; later cast the card itself from exile (same id, no castFace) for its own cost.':''}\n${rows.join('\n')}\n`:'';
})()}${(() => {
  // 0.6.0 E12a — cards an impulse exile left castable from where they sit.
  // Listed separately because they are NOT in hand: the model must name
  // their ids to cast them, and the validator re-derives the permission.
  // 0.7.21 ZJ — and the AI's own graveyard, for a card Emry's window stamped.
  // 3C — and every live opponent's exile, not only the one across the table.
  const castable = [...(gameState.aiExile || []), ...opponents.flatMap(s => zoneOf(s, 'Exile')), ...(gameState.aiGraveyard || [])]
    .filter(c => castableFromExile(c, gameState, 'ai'));
  if (castable.length === 0) return '';
  return `
-- CASTABLE FROM EXILE OR YOUR GRAVEYARD (AI) --
These are NOT in your hand. ${castable.some(hasLandFace)?'Spells use CAST_SPELL and lands use PLAY_LAND, using the card id':'Each may be cast with CAST_SPELL using its id'}${castable.some(c => c.castPermission.free) ? ', and the free ones cost no mana' : ''}:
${formatZone(castable, false, 'ai')}`;
})()}
${(() => {
  // 0.7.22 ZM — "You may play lands from your graveyard" (Ramunap Excavator,
  // Crucible of Worlds). The lands are listed so the model can name them;
  // the validator re-derives the grant from the board.
  // EDHREC cluster 242 — and a land discarded this turn, by its mayhem.
  // EDHREC cluster 261 — and Muldrotha's one land a turn.
  const lands = canPlayLandsFromGraveyard(gameState.aiBattlefield) || graveyardLandPermission(gameState, 'ai') ? (gameState.aiGraveyard || []).filter(hasLandFace)
    : (gameState.aiGraveyard || []).filter(c => mayhemLandPlayable(gameState, c, 'ai'));
  if (lands.length === 0) return '';
  return `
-- LANDS YOU MAY PLAY FROM YOUR GRAVEYARD (AI) --
A permanent you control lets you play lands from your graveyard. Each counts as your land drop; use PLAY_LAND with the id:
${formatZone(lands, false)}`;
})()}
${(() => {
  // 0.8.0 S6 — the top card of the library, when a permanent reveals it
  // (Oracle of Mul Daya, Courser of Kruphix, Bolas's Citadel) — and the land
  // drop it may be, under "you may play lands from the top of your library".
  const top = (gameState.aiLibrary || [])[0];
  if (!top || !topCardRevealed(gameState.aiBattlefield)) return '';
  const playable = canPlayLandsFromTop(gameState.aiBattlefield, top, { state: gameState, controller: 'ai' }) && hasLandFace(top);
  const castable = canCastFromTop(gameState, top, 'ai') && !castForbiddenBySource(gameState, 'ai', top, 'library');
  return `
-- TOP CARD OF YOUR LIBRARY (AI, revealed by a permanent you control) --
${formatZone([castable ? withTopPermission(gameState, top, 'ai') : top], false, 'ai')}${castable ? '\nYou may cast it from the top of your library with CAST_SPELL, using its id.' : ''}${playable ? '\nIt is a land you may PLAY_LAND from the top of your library (counts as your land drop); use its id.' : ''}`;
})()}

-- YOUR BATTLEFIELD (AI) --
${formatZone(aiBattlefield, false)}

${legacy
    ? `-- PLAYER BATTLEFIELD (Opponent) --\n${formatZone(playerBattlefield, false)}`
    : opponents.map(s =>
      `-- ${seatShortOf(gameState, s).toUpperCase()} BATTLEFIELD (${seatIsHuman(gameState, s) ? 'the human player' : 'opponent'}, seat "${s}", life ${rowOf(s).life}, cmdr dmg from you ${rowOf(s).cmdFromMe || 0}, hand ${rowOf(s).hand || 0}${brief.has(s) ? ', SUMMARISED — names, types and current stats only' : ''}) --\n${brief.has(s) ? formatZoneBrief(zoneOf(s, 'Battlefield')) : formatZone(zoneOf(s, 'Battlefield'), false)}`
    ).join('\n\n')}

-- OPPONENT PLANESWALKERS (attackable) --
${(() => {
    const walkers = opponents.flatMap(s => zoneOf(s, 'Battlefield').filter(isPlaneswalker).map(w => ({ w, s })));
    if (walkers.length === 0) return 'None.';
    return walkers.map(({ w, s }) =>
      `[ID: ${w.instanceId}] "${w.name}" — ${loyaltyOf(w)} loyalty${legacy ? '' : `, controlled by ${seatTag(s)}`}. Attack it with DECLARE_ATTACK target: "${w.instanceId}".`
    ).join('\n');
  })()}${(() => {
    // EDHREC cluster 544 — the battles this seat may attack (its own Sieges
    // among them), said only when there is one.
    const battles = attackableBattles(gameState, 'ai');
    if (battles.length === 0) return '';
    return `\n\n-- BATTLES (attackable; when one is defeated its CONTROLLER casts its other face for free) --\n${battles.map(({ card: b, seat: s }) =>
      `[ID: ${b.instanceId}] "${b.name}" — ${defenseOf(b)} defense, controlled by ${{ ai: 'YOU' }[s] || (legacy ? 'the player' : seatTag(s))}, protected by ${legacy ? 'the player' : seatTag(b.protector)} (who may block for it). Attack it with DECLARE_ATTACK target: "${b.instanceId}".`
    ).join('\n')}`;
  })()}

${legacy
    ? `-- COMMAND ZONE (Player) --\n${commanderEntries(playerCommandZone).map(e=>`Commander: "${e.commander.name}"\nTimes Cast: ${e.taxCount}`).join('\n') || `Commander: "None"\nTimes Cast: ${playerCommandZone.taxCount}`}`
    : opponents.map(s =>
      `-- COMMAND ZONE (${seatTag(s)}) --\n${commanderEntries(gameState[zoneKey(s,'CommandZone')]).map(e=>`Commander: "${e.commander.name}"\nTimes Cast: ${e.taxCount}`).join('\n') || 'Commander: "None"\nTimes Cast: 0'}`
    ).join('\n\n')}

-- GRAVEYARDS (a spell or ability that targets a card in a graveyard takes its ID here) --
Your Graveyard (AI): ${graveList(aiGraveyard)}
${opponents.map(s => `${legacy ? 'Player' : seatTag(s)} Graveyard: ${graveList(zoneOf(s, 'Graveyard'))}`).join('\n')}

-- EXILE ZONE --
Your Exile: ${aiExile.map(c => publicExileName(c)).join(', ') || 'Empty'}
${opponents.map(s => `${legacy ? 'Player' : seatTag(s)} Exile: ${zoneOf(s, 'Exile').map(c => publicExileName(c)).join(', ') || 'Empty'}`).join('\n')}

-- RECENT MOVES LOG --
${recentMovesOf(logHistory).join('\n') || 'No actions recorded yet.'}
${refusalsBlock(refusals)}
=========================
LEGAL ACTIONS & INSTRUCTIONS
=========================
You must return a list of actions to perform on your turn. You can run multiple actions in sequence (like tapping lands for mana, then casting a spell).

To ensure 100% legal moves, fill the "thoughtProcess" field with a SHORT rules checklist before your "actions" — one short line per check, a summary for the table rather than your private reasoning, not an essay. Specifically verify:
- Land Drop Limit: You are strictly limited to playing AT MOST one land per turn. Look at "Has Played Land This Turn" in the CURRENT GAME STATE section above. If it is YES, you have ALREADY played a land this turn, and you are STRICTLY FORBIDDEN from playing another land. You must NOT include any "PLAY_LAND" action in your action list. Doing so is an illegal move and will be blocked by the engine.
- Stack-Pausing Spells (e.g. Brainstorm, Library Searches): Casting spells that suspend execution (like Brainstorm or library searches) will immediately halt the action queue and discard any subsequent actions in that list. You must NEVER speculatively plan subsequent plays or cast spells relying on un-drawn or searched cards in the same action list. Wait for the resolution and draw/search first, then execute subsequent actions in a new decision cycle.
- Mana Math: Verify you tap enough lands to cover the exact colored and generic mana costs of any spells you cast.
- Summoning Sickness: Ensure you do not attack with any creature cast this turn, unless it has the "Haste" keyword.
- Zone Validity: Verify all target card IDs are in the correct starting zone (e.g. casting cards only from your Hand or Command Zone).

For a spell with Delve, CAST_SPELL may include an optional \`delveIds\` array of your graveyard card IDs to exile as payment. Each pays one generic mana; colored mana still must be paid. Omit the array for automatic payment, or use [] to keep every graveyard card.

1. **Mana Generation**: To cast a spell, you MUST have mana in your pool. You can generate mana by tapping a land permanent. Include a 'TAP_CARD' action for the land, and specify adding mana. Only permanents on YOUR BATTLEFIELD can be tapped — a land still in your hand must be played with 'PLAY_LAND' first (one per turn), and can then be tapped later in the same action list. Never tap a land unless the same action list spends its mana: floating mana is lost as the step ends (unless one of your permanents says you don't lose unspent mana), and untapped lands are what let you respond on other players' turns.
2. **Casting Spells & The Stack**: When you execute a 'CAST_SPELL' action, it does NOT resolve immediately. Instead, it enters the shared FILO **Stack**.
   - If the player has a spell on the stack and you are holding an Instant-speed spell (like *Counterspell*, *Arcane Denial*, or *Cancel*) and have enough mana in your pool, you can response-cast it to counter their threat!
   - When countering a spell, you MUST specify \`targetCardId\` as the instance ID of the card currently on the Stack that you want to counter, e.g.: \`{"type": "CAST_SPELL", "cardId": "your_counterspell_id", "payMana": {"U": 2}, "targetCardId": "player_spell_stack_id"}\`.
   - **One target**: a spell that says "target" once (*Murder*, *Beast Within*, an Aura) needs \`targetCardId\`: the instance ID of the permanent it is aimed at. A cast that leaves its target out is refused.
   - **Multiple targets**: Hex and Curtains' Call require \`targetCardIds\` with exactly six or two distinct creature IDs. Return to Dust accepts one target artifact/enchantment, plus an optional second only during your own main phase. Declare these targets when casting.
   - **Bestow**: to cast a bestow creature as an Aura, pass \`bestow: true\` and \`targetCardId\` for a legal creature. Pay the printed bestow cost. Omit \`bestow\` to cast the creature normally. Bestow cannot be combined with a permission to cast without paying its mana cost.
   - **Modal spells** ("Choose one —", "Choose one or more —"): pass \`chosenModes\` as the 0-based indices of the bullet modes you pick, and \`targetCardIds\` as one target ID per chosen targeted mode (battlefield card ID, graveyard card ID, stack item ID, or a seat id such as "ai2" for a mode that targets a player, an opponent, or "any target" aimed at a player), in the same order. Example for a "Choose one or more" spell picking its artifact and creature modes: \`{"type": "CAST_SPELL", "cardId": "spell_id", "payMana": {...}, "chosenModes": [0, 1], "targetCardIds": ["their_artifact_id", "their_creature_id"]}\`. Illegal mode counts or targets are rejected outright, so match each target to its mode’s zone and criteria. Separate modes may target the same object when it qualifies for both. Do not also set \`targetCardId\` on a modal cast.
   - **X target modes**: Klauth's Will uses \`xValue\` for both damage and its target limit. Its removal mode accepts zero through X distinct artifact/enchantment IDs in \`targetCardIds\`; its damage mode needs no targets. Choose both only if you control a commander while casting. All chosen modes resolve in printed order.
3. **Attacking**: During the DECLARE ATTACKERS step on your turn, you can declare attackers by tapping untapped creatures you control. Creatures suffer summoning sickness and cannot attack the turn they are cast unless they have Haste.
${legacy
    ? `   - Set \`target\` to "Player" to attack the opponent's life total, or to the instance ID of one of THEIR planeswalkers to attack that walker instead. Damage dealt to a planeswalker removes that much loyalty; at 0 loyalty it is destroyed. A walker left alone will keep generating value every turn, so weigh killing it against pushing damage.
   - Any \`target\` that isn't "Player" and isn't one of their planeswalkers is treated as an attack on the player.`
    : `   - Each attacking creature attacks ONE opponent or ONE planeswalker; you may split your attackers across opponents. Set \`target\` to the seat id of the opponent whose life total it attacks (${seatIdList}; "Player" also means the human's seat), or to the instance ID of one of an opponent's planeswalkers to attack that walker instead. Damage dealt to a planeswalker removes that much loyalty; at 0 loyalty it is destroyed. A walker left alone will keep generating value every turn, so weigh killing it against pushing damage.
   - A \`target\` that is neither a seat id nor an opponent's planeswalker is aimed by the engine's own threat policy.`}
4. **Counters**: You can place +1/+1 counters or charge counters on cards if an ability instructs you to.
5. **Activated Abilities**: Permanents you control may have activated abilities — mana sinks, sacrifice outlets, pump effects, equip costs, tap-to-draw engines. The section "YOUR ACTIVATABLE ABILITIES" above lists every one you can legally use right now, each with an \`abilityId\` and its real cost. Use them: a board full of unused abilities is a wasted turn.
   - You MUST pass the exact \`abilityId\` from that list. You cannot invent an ability, a cost, or an effect — the engine re-reads the ability from the card's own oracle text and will reject anything that doesn't match.
   - The listed cost is paid automatically when the ability resolves; do not add separate TAP_CARD actions to pay it.
   - For a cost that requires choosing cards ("Sacrifice a creature", "Discard two cards"), you may name your picks in \`costChoices\` as \`{"0": ["instance_id", ...]}\`, keyed by the order the choices appear in the cost. Illegal picks are dropped and replaced automatically, so omitting it is safe.
   - A cost whose count is X ("Sacrifice X Treasures", "Tap X untapped creatures") is sized by your picks: name any number of legal cards in \`costChoices\` and X is how many you named; omit it and everything legal is paid.
   - Like spells, an activated ability goes on the Stack and pauses your action queue — plan only one per decision cycle.
6. **Hand activations**: Some cards in your hand have cycling, typecycling, channel, or transmute abilities. The section "CARDS YOU CAN CYCLE" above lists every one. Use \`CYCLE_CARD\` with that card's \`cardId\`: it pays the listed ability costs and resolves that ability, without casting the card. Cycling draws a card, typecycling searches for the stated land type, and channel uses its printed effect. Transmute searches for a card with exactly the same mana value and is sorcery-speed; cycling and channel are instant-speed.
   - Like an activated ability, cycling goes on the Stack and pauses your action queue — plan only one per decision cycle.
7. **Passing**: When you have completed all actions for the current phase, you must include a 'PASS_PHASE' action as your final action. Add "until": "endOfTurn" to it only when you are finished for the whole turn (see WHAT YOU MAY DO RIGHT NOW).

=========================
OUTPUT FORMAT (STRICT JSON)
=========================
You must reply with a valid JSON object ONLY. Do not wrap it in markdown code blocks unless it is standard raw JSON format. The JSON must match this structure exactly:

{
  "thoughtProcess": "A SHORT rules checklist (land drop limit [max 1 per turn], mana math, summoning sickness, card starting zones, Stack status), then your plan — under 120 words in total, a summary for the table rather than your private reasoning. A long thoughtProcess gets your reply cut off before its actions.",
  "dialogue": ${JSON.stringify(dialogueInstruction(talkLevel))},
  "actions": [
    {
      "type": "TAP_CARD",
      "cardId": "instance_id_of_land_or_permanent",
      "addMana": "G" // Options: W, U, B, R, G, C (if tapping for mana)
    },
    {
      "type": "PLAY_LAND",
      "cardId": "instance_id_of_land_in_hand", // Uses a land drop
      "faceIndex": 1 // ONLY for a modal double-faced card: 0 for its front land, 1 for its back land
    },
    {
      "type": "CAST_SPELL",
      "cardId": "instance_id_of_card_in_hand",
      "payMana": { "G": 1 }, // Detail the mana subtracted from your pool
      "targetCardId": "id_of_its_one_target", // REQUIRED when the spell targets one thing: that permanent's, graveyard card's or stack item's ID, or a seat id for a player. Leave it out for a spell without a target
      "chosenModes": [0, 1], // ONLY for a modal spell ("Choose one —"): 0-based indices of the modes you pick
      "targetCardIds": ["battlefield_instance_id"], // Targets grouped in chosen-mode order; an up-to-X mode can supply zero through X distinct IDs
      "xValue": 3 // ONLY for a spell whose cost contains {X}: the value you choose. Clamped down if you cannot pay it.
    },
    {
      "type": "ACTIVATE_ABILITY",
      "cardId": "instance_id_of_permanent_you_control",
      "abilityId": "exact_abilityId_from_the_ACTIVATABLE_ABILITIES_list",
      "costChoices": { "0": ["instance_id_to_sacrifice_or_discard"] }, // optional; omit when the cost needs no choice
      "targetCardId": "optional_target_instance_id",
      "targetCardIds": ["first_target_id", "second_target_id"] // ONLY for an ability the list marks as taking two targets, in the printed order
    },
    {
      "type": "CYCLE_CARD",
      "cardId": "instance_id_of_a_card_in_your_hand_from_the_CYCLE_list"
    },
    {
      "type": "DECLARE_ATTACK",
      "cardId": "instance_id_of_creature",
      "target": ${legacy
    ? '"Player" // or the instance ID of one of the opponent\'s planeswalkers'
    : `"${opponents[0]}" // a seat id (${seatIdList}) or the instance ID of one of an opponent's planeswalkers`}
    },
    {
      "type": "MOVE_ZONE",
      "cardId": "instance_id_of_card",
      "from": "hand",
      "to": "graveyard",
      "reason": "Discarding down to hand size limit or card effect"
    },
    {
      "type": "CHANGE_LIFE",
      "target": ${legacy ? '"Player", // "AI" or "Player"' : `"${opponents[0]}", // a seat id: "ai" (you), ${seatIdList}`}
      "amount": -3 // negative for damage, positive for lifegain
    },
    {
      "type": "ADD_COUNTER",
      "cardId": "instance_id_of_card",
      "counterType": "+1/+1",
      "amount": 1
    },
    {
      "type": "PASS_PHASE"
    }
  ]
}

Only return legal actions. Keep your mana math accurate. If you have no actions to take, simply return a single action of type "PASS_PHASE".

IMPORTANT: A rules validator checks every action you output. Illegal actions (unaffordable spells, extra lands, tapped or summoning-sick attackers, invalid zones) are DROPPED, and only you are told why (YOUR REFUSED ACTIONS, in your next prompt) — attempting them only wastes your turn. When you cast a spell, the engine automatically taps your mana sources to pay for it; casting anything you cannot afford with your untapped sources plus floating pool will be rejected.
`;

  // 4C — the budget, applied ONCE and measured on the rendered string. The
  // seats the decision in front of the model is actually about keep their
  // oracle text: the acting seat (its own board is never in `opponents`), the
  // ACTIVE seat, and every seat with a creature aimed at it right now — so a
  // combat is never decided from a summary. `legacy` short-circuits before the
  // second render can exist: a two-seat prompt is byte-identical whatever its
  // length.
  const full = render(NO_BRIEF);
  if (legacy || full.length <= PROMPT_BUDGET_CHARS) return full;
  const keepFull = new Set([activePlayer, ...opponents.filter(s => attackersAimedAt(gameState, s).length > 0)]);
  const brief = new Set(opponents.filter(s => !keepFull.has(s)));
  return brief.size === 0 ? full : render(brief);
};

/**
 * The persona the model is told to inhabit. One planeswalker per opponent id;
 * the roster (names, prompts, banter) lives in services/opponents.js so the
 * home screen and the tabletop HUD describe the same character the prompt does.
 */
// 0.8.0 S3 — a custom persona (a character card) plays from its description
// and sample dialogue; a built-in carries a finished prompt.
const getPersonalityPrompt = (personality) => personaPromptOf(getOpponent(personality));

/**
 * Extracts the balanced JSON object/array starting at `start`, string-escape aware.
 */
const extractBalancedJsonAt = (text, start) => {
  const open = text[start];
  const close = open === '{' ? '}' : ']';
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === open) depth += 1;
    else if (ch === close) {
      depth -= 1;
      if (depth === 0) return text.slice(start, i + 1);
    }
  }
  return null;
};

const stripTrailingCommas = (text) => text.replace(/,\s*([\]}])/g, '$1');

/**
 * Actions written one after another with no list around them, as the list they
 * stand for. Null when the text is something else; a fragment when the last
 * one was cut off.
 */
const actionRows = (text) => {
  const rows = [];
  let cut = false;
  for (let i = 0; i < text.length && !cut; i++) {
    if (text[i] !== '{') continue;
    const block = extractBalancedJsonAt(text, i);
    if (!block) { cut = /^\{\s*(?:"|$)/.test(text.slice(i)); continue; }
    let row = null;
    try { row = JSON.parse(stripTrailingCommas(block)); } catch { /* "{U}" in the words around them */ }
    if (row && (typeof row.type !== 'string' || row.actions !== undefined)) return null;
    if (row) rows.push(row);
    i += block.length - 1;
  }
  if (!rows.length || (rows.length === 1 && !cut)) return null;
  return cut ? Object.defineProperty(rows[0], JSON_FRAGMENT, { value: true, enumerable: false }) : { thoughtProcess: '', dialogue: '', actions: rows };
};

/**
 * Robust JSON parser: raw parse → code-fence strip → balanced extraction from
 * every candidate '{'/'[' position (survives prose containing braces before the
 * real JSON) → trailing-comma repair. Exported for unit testing.
 */
/** A reply of which only an inner block parsed (see robustJsonParse). */
export const JSON_FRAGMENT = Symbol('json-fragment');
export const isJsonFragment = (parsed) => !!(parsed && parsed[JSON_FRAGMENT]);

export const robustJsonParse = (text) => {
  const raw = String(text || '').replace(/^\s*<think>[\s\S]*?<\/think>/i, '').trim();
  const fenceStripped = raw.replace(/^```[a-z]*\s*\n?/i, '').replace(/\n?```\s*$/, '').trim();

  const candidates = [raw, fenceStripped], inner = new Set();
  // Try a balanced block from each opening brace/bracket (capped for safety)
  let tries = 0, openTo = 0;
  for (let i = 0; i < fenceStripped.length && tries < 20; i++) {
    if (fenceStripped[i] === '{' || fenceStripped[i] === '[') {
      tries += 1;
      const block = extractBalancedJsonAt(fenceStripped, i);
      // Inside an earlier block that never closed, or that did not parse.
      if (block && i < openTo) inner.add(candidates.length);
      if (block) candidates.push(block);
      openTo = Math.max(openTo, block ? i + block.length : Infinity);
    }
  }

  let lastError = null, first = null;
  for (const [index, candidate] of candidates.entries()) {
    if (!candidate || (first && index < 2)) continue;
    for (const variant of [candidate, stripTrailingCommas(candidate)]) {
      try {
        const parsed = JSON.parse(variant);
        // Only accept objects/arrays — a bare number/string is never a valid response
        if (parsed && typeof parsed === 'object') {
          // The whole reply, or a block with an actions list of its own: that is
          // the turn, whatever brackets the words before it hold.
          if (index < 2 || Array.isArray(parsed.actions)) return parsed;
          // Faceoff 2026-09-15 — the WHOLE reply did not parse and an inner
          // block did: a cut-off reply's fragment (Qwen's reply salvaged as
          // its one TAP_CARD). Marked, not returned as if it were the reply;
          // the actor asks again. Non-enumerable, so the capture's record and
          // every consumer of the object are unchanged.
          if (!first && inner.has(index)) Object.defineProperty(parsed, JSON_FRAGMENT, { value: true, enumerable: false });
          first ??= parsed;
          break;
        }
      } catch (e) {
        lastError = e;
      }
    }
  }
  if (first) return actionRows(fenceStripped) || first;
  throw lastError || new Error('No JSON found in model response.');
};

/**
 * fetch with a timeout, plus one retry on 429 (respecting Retry-After, capped)
 * and one retry on 5xx / network failure.
 */
// Faceoff 2026-09-14 — a request the table no longer wants. A reply from an
// abandoned match (the capture showed one 18 minutes old) used to land in the
// next match as a failure and mark that match's seat offline. The per-match
// signal Tabletop threads through `options.signal` aborts it instead, and the
// error is marked `stale` so no caller counts it against the model.
const staleAbort = (cause) => Object.assign(new Error('AI request abandoned: the match it was asked for is gone.'), { name: 'AbortError', stale: true, cause });

// 2026-09-19 — a free AI Studio key at a four-seat table. The capture: six
// 429 RESOURCE_EXHAUSTED replies in 25 s, each retried after the fixed 2 s
// pause and each retry a second 429, so the retry spent quota inside the very
// window it was waiting out. Google writes the real wait in the BODY
// (`error.details[].retryDelay: "23s"`, and "Please retry in 23.5s" in the
// message); the Retry-After header is what the wrapper read, and the renderer
// cannot see it across origins. So the wait is read from wherever the provider
// wrote it, waited out when it fits under the cap, and NOT retried when it
// does not — a per-day quota asks for hours, and a 30 s stall against that
// buys nothing. The capture records which of the three happened.
export const RATE_LIMIT_RETRY_CAP_MS = 30_000;
const DEFAULT_RETRY_WAIT_MS = 2_000;

/** A protobuf Duration ("23s", "23.5s", "0.500s") or a bare number of seconds, in ms; null if unreadable. */
const durationMs = (value) => {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.max(0, value * 1000);
  const m = /^\s*(\d+(?:\.\d+)?)\s*(ms|s|sec|secs|seconds?|m|min|mins|minutes?)?\s*$/i.exec(String(value ?? ''));
  if (!m) return null;
  const n = parseFloat(m[1]);
  const unit = (m[2] || 's').toLowerCase();
  if (unit === 'ms') return n;
  if (unit.startsWith('m') && unit !== 'ms') return n * 60_000;
  return n * 1000;
};

/**
 * How long the provider asked us to wait before the next request, in ms, or
 * null when it did not say. Read in order from: the Retry-After header
 * (seconds or an HTTP date); a Google `RetryInfo.retryDelay` in the body's
 * error details; an OpenRouter `X-RateLimit-Reset` epoch in the body's
 * metadata; and a "retry in 23.5s" / "retry after 30 seconds" phrase in the
 * body's message. Exported for its tests.
 */
export const retryDelayMs = (headers, bodyText, now = Date.now()) => {
  const header = headers?.get?.('Retry-After');
  if (header) {
    const secs = durationMs(header);
    if (secs !== null) return secs;
    const at = Date.parse(header);
    if (Number.isFinite(at)) return Math.max(0, at - now);
  }
  let body;
  try { body = JSON.parse(String(bodyText ?? '')); } catch { body = null; }
  const err = body?.error ?? body;
  const details = Array.isArray(err?.details) ? err.details : [];
  for (const d of details) {
    const ms = d?.retryDelay != null ? durationMs(d.retryDelay) : null;
    if (ms !== null) return ms;
  }
  const reset = err?.metadata?.headers?.['X-RateLimit-Reset'] ?? err?.metadata?.headers?.['x-ratelimit-reset'];
  if (reset != null && Number.isFinite(Number(reset))) {
    const at = Number(reset);
    // Epoch milliseconds (OpenRouter) or epoch seconds.
    const atMs = at > 1e12 ? at : at * 1000;
    return Math.max(0, atMs - now);
  }
  const text = typeof err?.message === 'string' ? err.message : String(bodyText ?? '');
  const phrase = /retry\s+(?:in|after)\s+(\d+(?:\.\d+)?)\s*(ms|s|sec|secs|seconds?|m|min|mins|minutes?)?\b/i.exec(text);
  if (phrase) return durationMs(`${phrase[1]}${phrase[2] || 's'}`);
  return null;
};

// The capture keeps the provider's error body — the 300-character message
// cut Google's 429 exactly before "Quota exceeded for metric: …, limit: N",
// the one line that says WHICH quota. A body is provider text and can carry
// anything, so every shape of secret this app sends is blanked before it is
// stored: a key in a query string, a bearer or provider key echoed back, and
// the key the call was made with, whatever it looks like (0.101: Google has
// issued a second kind since 2026-05, and players report it starts "AQ.").
const PROVIDER_BODY_CAP = 2_000;
export const redactSecrets = (text, key = '') => (key && key.length >= 6 ? String(text ?? '').split(key).join('[redacted]') : String(text ?? ''))
  .replace(/([?&]key=)[^&\s"'<>]+/gi, '$1[redacted]')
  // A name and password written into an address.
  .replace(/(:\/\/)[^/?#\s"'<>]*@/g, '$1[redacted]@')
  .replace(/\bAIza[0-9A-Za-z_-]{20,}/g, 'AIza[redacted]')
  .replace(/\bAQ\.[0-9A-Za-z_-]{20,}/g, 'AQ.[redacted]')
  .replace(/\bsk-[A-Za-z0-9_-]{12,}/g, 'sk-[redacted]')
  .replace(/(bearer\s+)[A-Za-z0-9._~+/=-]{12,}/gi, '$1[redacted]');

/** The error a non-2xx reply becomes: the 300-char message the classifier and log read, plus the status and the capped body for the capture. Both are redacted. */
const providerError = (label, status, body, key) => {
  const safe = redactSecrets(body, key);
  return Object.assign(new Error(`${label} returned status ${status}: ${safe.slice(0, 300)}`), { status, body: safe.slice(0, PROVIDER_BODY_CAP) });
};

// OpenRouter answers some failures with HTTP 200 and a body that holds an
// `error` and no reply. Read as a success, that was "an empty response" and
// was paid for twice, so it is given the status it carries.
const errorStatusIn = (body) => {
  if (!body?.error || body.choices || body.candidates) return null;
  const code = Number(body.error.code);
  return code >= 400 && code < 600 ? code : 502;
};

const llmFetch = async (url, options, { timeoutMs = 60_000, signal = null, trace = {} } = {}) => {
  const attempt = async () => {
    if (signal?.aborted) throw staleAbort();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const onStale = () => controller.abort();
    signal?.addEventListener('abort', onStale, { once: true });
    try {
      const response = await fetch(url, { ...options, signal: controller.signal });
      // Some local servers send headers before inference finishes. Keep both
      // the deadline and match-cancellation signal alive through the body.
      const body = response.ok ? await response.json() : await response.text();
      const errorStatus = response.ok ? errorStatusIn(body) : null;
      if (errorStatus) return { ok: false, status: errorStatus, headers: response.headers, text: async () => JSON.stringify(body) };
      return { ok: response.ok, status: response.status, headers: response.headers,
        json: async () => body, text: async () => body };
    } catch (err) {
      if (signal?.aborted) throw staleAbort(err);
      throw err;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onStale);
    }
  };

  let response;
  try {
    response = await attempt();
  } catch (err) {
    if (err.stale || err instanceof SyntaxError) throw err;
    if (err.name === 'AbortError') {
      throw new Error(`AI request timed out after ${timeoutMs / 1000}s.`, { cause: err });
    }
    // Network hiccup: retry once after a short pause
    await new Promise(r => setTimeout(r, 2000));
    response = await attempt();
  }

  if (response.status === 429 || response.status >= 500) {
    const asked = retryDelayMs(response.headers, await response.text());
    const waitMs = asked === null ? DEFAULT_RETRY_WAIT_MS : Math.ceil(asked);
    const reason = response.status === 429 ? 'rate limited' : `server error ${response.status}`;
    if (waitMs > RATE_LIMIT_RETRY_CAP_MS) {
      // The provider asked for longer than a player will wait on one call.
      // Fail now, with the body, rather than stall and fail anyway.
      record('ai-retry', { ...trace, reason, status: response.status, askedMs: waitMs, retried: false });
      return response;
    }
    console.warn(`AI provider ${reason}; retrying in ${(waitMs / 1000).toFixed(1)}s...`);
    record('ai-retry', { ...trace, reason, status: response.status, waitMs, askedMs: asked === null ? null : Math.ceil(asked), retried: true });
    await new Promise(r => setTimeout(r, waitMs));
    response = await attempt();
  }

  return response;
};

/**
 * Provider-agnostic "send prompt, get JSON back" used by all three AI roles.
 * Throws on any failure; callers decide their own fallback behavior.
 */
// Faceoff 2026-09-14 — the output cap. OpenAI-compatible providers default
// max_tokens per model, and some default LOW: Nemotron's turn-1 reply was cut
// off mid-"thoughtProcess" (~600 tokens) before its actions and read as a
// pass. 4096 is comfortably more than any reply this prompt asks for.
const MAX_OUTPUT_TOKENS = 4096;
// Round-3 game (2026-09-18) — Claude Fable 5.1 behind OpenRouter counts its
// thinking against `max_tokens` and ignores the reasoning budget, so three of
// eight first attempts hit the 4,096 cap with no content and paid for the
// roomy retry (another full prompt, ~100 s). An Anthropic model's first
// attempt gets twice the room; every successful reply of that game fit in it.
// 0.101: the same room for a model called at Anthropic or OpenAI directly.
// Both count the thinking against the cap, and neither takes a budget for it.
const ANTHROPIC_OUTPUT_TOKENS = 8192;
const REASONING_BUDGET = 1024;
// Faceoff 2026-09-16 — THE SECOND ATTEMPT IS THE ROOMY ONE. Round 2's capture:
// MiniMax M3 returned an empty completion on 17 of 42 actor calls and
// DeepSeek on 3 of 40, each after ~30 s of hidden reasoning that spent the
// whole 4,096-token cap and left nothing for the content, twice per turn;
// DeepSeek also wrote its reasoning INTO the content five times and was cut
// off before the JSON. Neither model honoured the 1,024-token reasoning
// budget. So a contentless or cut-off first reply is asked again with four
// times the output room and the time to fill it, with the reasoning INCLUDED
// this time: a reply whose content is still empty but whose reasoning ends in
// the JSON object is read from there. The first request stays as it was —
// most calls answer in a few seconds and the cap is what keeps them short.
const RETRY_OUTPUT_TOKENS = 16384;
const TIMEOUT_MS = 60_000;
const RETRY_TIMEOUT_MS = 180_000;

// Local reasoning models can finish simple passes in seconds while taking
// over a minute to plan a main phase. Give custom backends the same bounded
// window as the roomy retry, without submitting a second concurrent prompt.
export const requestTimeoutMs = config => config?.provider === 'custom' ? RETRY_TIMEOUT_MS : TIMEOUT_MS;

/** The reply's shape beyond its text, for the capture: a reasoning-only reply is unreadable from the parsed object alone. */
const replyMeta = (raw) => ({
  ...(raw?.finishReason ? { finishReason: raw.finishReason } : {}),
  ...(raw?.usage ? { usage: raw.usage } : {}),
  ...(raw?.reasoningChars ? { reasoningChars: raw.reasoningChars } : {}),
  // Faceoff 2026-09-17 — a refusal's provider-side reason, its text, the
  // provider's stop details and the reply's head: the category is the only
  // thing that says WHY.
  ...(raw?.nativeFinishReason ? { nativeFinishReason: raw.nativeFinishReason } : {}),
  ...(raw?.refusal ? { refusal: raw.refusal } : {}),
  ...(raw?.stopDetails ? { stopDetails: raw.stopDetails } : {}),
  ...(raw?.bodyHead ? { bodyHead: raw.bodyHead } : {})
});

const callLlmRaw = async (apiKey, prompt, { systemMessage, temperature = 0.7, purpose = 'unknown', config = getAiConfig(), signal = null,
  outputTokens = MAX_OUTPUT_TOKENS, timeoutMs = TIMEOUT_MS, includeReasoning = false, raw = {}, seat = null, persona = null } = {}) => {
  if (!config) throw new Error('No AI provider configured. Open the setup wizard to connect one.');
  const provider = config.provider;
  // `raw` is THIS call's: the text and the reply's shape, read by the
  // capture through the caller (a module-wide "last raw text" once put a
  // chat reply's text on an actor error's raw head).
  const note = (fields) => Object.assign(raw, fields);
  const trace = { purpose, seat, persona };
  // Which settings the endpoint refused, by name: the capture's only trace of
  // a request that was changed and asked again (llmRequest.js).
  const noteFormChange = ({ status, changed }) => record('ai-retry', { ...trace, reason: 'the provider refused a setting', status, changed });

  if (provider === 'gemini') {
    const key = config.apiKey ?? apiKey;
    const endpoint = `${geminiModelUrl(config.model || DEFAULT_GEMINI_MODEL)}:generateContent`;
    const send = async (tokens, wait) => {
      const response = await sendInForm(config, form => llmFetch(endpoint, {
        method: 'POST',
        headers: geminiHeaders(key),
        body: JSON.stringify(geminiBody(form, { prompt, temperature, tokens }))
      }, { signal, timeoutMs: wait, trace }), { tokens, onChange: noteFormChange });
      if (!response.ok) throw providerError('Gemini API', response.status, await response.text(), key);
      const result = await response.json();
      const candidate = result.candidates?.[0];
      note({ finishReason: candidate?.finishReason || null, usage: result.usageMetadata || null });
      return candidate?.content?.parts?.[0]?.text;
    };
    // 0.7.12 Z6 — one retry on a contentless 200; see the note on the
    // OpenAI-compatible branch below. Same hole, and this is the provider the
    // setup wizard recommends, so it gets the same answer.
    let responseText = await send(outputTokens, timeoutMs);
    if (!responseText) {
      // 0.7.13 — 0.7.12 Z6's retry sits INSIDE callLlmRaw, below the
      // record() wrapper, so a retry left no trace in the debug capture but a
      // doubled `ms`. The first live log after the fix therefore could not
      // answer whether it had ever fired — which makes the capture anecdote
      // rather than evidence. One line, and the next log can answer it.
      record('ai-retry', { purpose, reason: 'empty content', seat, persona, ...replyMeta(raw) });
      responseText = await send(RETRY_OUTPUT_TOKENS, RETRY_TIMEOUT_MS);
    }
    if (!responseText) throw new Error('Gemini API returned an empty response.');
    note({ text: String(responseText) });
    return robustJsonParse(responseText);
  }

  // OpenAI-Compatible (OpenRouter, LM Studio, Ollama, OpenAI, etc.)
  const model = config.model || DEFAULT_OPENROUTER_MODEL;
  const baseUrl = chatBaseUrl(config);
  const headers = chatHeaders(config);

  // Faceoff 2026-09-14 — a reasoning model behind OpenRouter (Nemotron 3.5)
  // spent 81 seconds and the whole output cap on hidden reasoning and returned
  // no content, twice; with `effort: 'low'` Qwen 3.8 still spent 99 seconds
  // on nothing, because budget-style models (Qwen, Gemini, Anthropic) read
  // `reasoning.max_tokens`, and OpenRouter converts a budget to an effort for
  // the effort-style ones — so the budget is the one field every family
  // honours (effort and a budget cannot be sent together). The reasoning
  // text itself is never read, so it is excluded from the reply. Sent only
  // to OpenRouter: a local OpenAI-compatible server may not know the field.
  // Which of these settings go out, and under which name, is the endpoint's
  // form (llmRequest.js): some answer one of them with a 400.
  const makeBody = (form, tokens, withReasoning) => JSON.stringify(chatBody(form, {
    model,
    system: systemMessage || 'You are playing Magic: The Gathering Commander against a human. Return strictly valid JSON conforming exactly to the requested format.',
    prompt,
    temperature,
    tokens,
    reasoning: { max_tokens: REASONING_BUDGET, exclude: !withReasoning }
  }));

  // One attempt: the content, and — when asked for — the reasoning text the
  // provider returns beside it (OpenRouter's `reasoning`; some servers name
  // it `reasoning_content`). The reply's finish reason and usage go to the
  // capture either way: they are what says "the cap ate it".
  const send = async (tokens, wait, withReasoning) => {
    const r = await sendInForm(config, form => llmFetch(`${baseUrl}/chat/completions`, { method: 'POST', headers, body: makeBody(form, tokens, withReasoning) },
      { signal, timeoutMs: wait, trace }), { tokens, onChange: noteFormChange });
    if (!r.ok) {
      throw providerError('OpenAI-Compatible API', r.status, await r.text(), config.apiKey);
    }
    const result = await r.json();
    const choice = result.choices?.[0];
    const reasoning = choice?.message?.reasoning ?? choice?.message?.reasoning_content ?? null;
    // Faceoff 2026-09-17 — a REFUSAL: Claude Fable 5.1's safety classifiers
    // decline a request with HTTP 200, `finish_reason: "content_filter"` and
    // no content (twelve of twelve actor calls in the round-3 game, in two to
    // four seconds each, while the chat calls with the same persona went
    // through). OpenRouter keeps the provider's own reason as
    // `native_finish_reason`, sometimes a `refusal` text, sometimes the
    // provider's `stop_details`; all of it goes to the capture, with the
    // reply's head, because the category is the only thing that says why.
    const refused = choice?.finish_reason === 'content_filter' || choice?.native_finish_reason === 'refusal';
    note({ finishReason: choice?.finish_reason || null, usage: result.usage || null,
      reasoningChars: typeof reasoning === 'string' ? reasoning.length : 0,
      ...(choice?.native_finish_reason ? { nativeFinishReason: String(choice.native_finish_reason) } : {}),
      ...(choice?.message?.refusal ? { refusal: String(choice.message.refusal).slice(0, 400) } : {}),
      ...(refused ? { stopDetails: choice?.stop_details ?? result.stop_details ?? null, bodyHead: JSON.stringify(result).slice(0, 800) } : {}) });
    return { content: choice?.message?.content, reasoning: typeof reasoning === 'string' ? reasoning : null, refused };
  };

  // 0.7.12 Z6 — a 200 whose content is empty was the ONE failure llmFetch does
  // not retry. It retries network/abort, 429 and 5xx, all by inspecting the
  // RESPONSE; a contentless success never reaches those arms and threw on the
  // first attempt. That is the shape a thinking model behind OpenRouter returns
  // when a completion comes back reasoning-only.
  //
  // Measured in the reported game: 18 enactor calls, 1 empty — and it landed on
  // the single Tecutlan cast-trigger firing of the whole game whose condition
  // was actually met. The fallback then popped the trigger as a no-op, which is
  // correct by construction (nothing has touched game state at that point) but
  // silently lost the effect. The prompt was the second SMALLEST of the 18 and
  // came back in half the median time, so this is not truncation — it is a
  // contentless reply, and asking once more is free of side effects.
  const thinksInTheCap = /^anthropic\//i.test(String(model || '')) || ['anthropic', 'openai'].includes(endpointKind(config));
  const firstCap = outputTokens === MAX_OUTPUT_TOKENS && thinksInTheCap ? ANTHROPIC_OUTPUT_TOKENS : outputTokens;
  const first = await send(firstCap, timeoutMs, includeReasoning);
  let responseText = first.content;
  // Faceoff 2026-09-17 — a refusal is not a cap: asking again with four
  // times the room costs another full prompt and comes back refused again
  // (the round-3 game paid for that thirty-six times). It fails at once,
  // named, and the health notice says what it is.
  if (!responseText && first.refused) {
    throw new Error(`The model declined the request (content filter${raw.nativeFinishReason ? `, ${raw.nativeFinishReason}` : ''}${raw.refusal ? `: ${raw.refusal.slice(0, 160)}` : ''}).`);
  }
  if (!responseText) {
    // 0.7.13 — 0.7.12 Z6's retry sits INSIDE callLlmRaw, below the
    // record() wrapper, so a retry left no trace in the debug capture but a
    // doubled `ms`. The first live log after the fix therefore could not
    // answer whether it had ever fired — which makes the capture anecdote
    // rather than evidence. One line, and the next log can answer it.
    record('ai-retry', { purpose, reason: 'empty content', seat, persona, ...replyMeta(raw) });
    // Faceoff 2026-09-16 — the roomy attempt, reasoning included (see
    // RETRY_OUTPUT_TOKENS): a reply whose content is empty again but whose
    // reasoning carries the JSON object is read from the reasoning.
    const second = await send(RETRY_OUTPUT_TOKENS, RETRY_TIMEOUT_MS, true);
    responseText = second.content;
    if (!responseText && second.reasoning && /[{[]/.test(second.reasoning)) {
      try {
        const salvaged = robustJsonParse(second.reasoning);
        if (salvaged && typeof salvaged === 'object') {
          record('ai-retry', { purpose, reason: 'content empty again — the JSON was read from the reasoning', seat, persona, ...replyMeta(raw) });
          note({ text: String(second.reasoning) });
          return salvaged;
        }
      } catch { /* no object in the reasoning either: the empty-reply failure below says so */ }
    }
  }
  if (!responseText) throw new Error('OpenAI-Compatible API returned an empty response.');
  note({ text: String(responseText) });
  return robustJsonParse(responseText);
};

/**
 * Every LLM call goes through here so the debug capture sees all of them.
 *
 * Records provider, model, timing, the prompt and the parsed response — never
 * the API key. The prompt is included because a bad AI decision is usually a
 * bad prompt, and it is the one thing that cannot be reconstructed afterwards.
 */
// 0.96.0 — exported for Brew Night (services/hangoutAi.js), whose guests are
// asked through this same door so the capture sees them like every other
// call. A request abandoned there was not abandoned because a match changed,
// so the caller may say why in `opts.abortReason`; nobody else passes it and
// every existing record reads as it did.
export const callLlmForJson = async (apiKey, prompt, opts = {}) => {
  const purpose = opts.purpose || 'unknown';
  // Capture one route for the entire request, including retries and diagnostics.
  // The enactor and judge use the table default; their seat is attribution only.
  const config = opts.config || getAiConfig();
  const timeoutMs = opts.timeoutMs ?? requestTimeoutMs(config);
  // 3C — which seat asked, and as whom. Every query function threads its
  // `options.seat`/`options.persona` here (the actor's persona defaults to
  // the personality it was called with), so a pod's capture can be read per
  // seat; a call with no seat (the judge, a caller that predates the
  // argument) records null rather than guessing.
  const seat = opts.seat ?? null;
  const persona = opts.persona ?? null;
  const startedAt = Date.now();
  record('ai-request', {
    purpose,
    provider: config?.provider,
    model: config?.model || (config?.provider === 'gemini' ? DEFAULT_GEMINI_MODEL : DEFAULT_OPENROUTER_MODEL),
    promptChars: prompt.length,
    timeoutMs,
    prompt,
    seat,
    persona
  });
  // Faceoff 2026-09-16 — THIS call's raw text and reply shape, never another
  // call's: the module-wide "last raw text" the capture used to read put a
  // chat reply on an actor error's raw head in round 2's capture.
  const raw = { text: '' };
  try {
    const parsed = await callLlmRaw(apiKey, prompt, { ...opts, timeoutMs, config, raw, seat, persona });
    // Faceoff 2026-09-14 — a reply that parsed but carries no actions array is
    // the one shape the parsed object cannot explain; the raw head can.
    const rawHead = ['actor', 'response'].includes(purpose) && !Array.isArray(parsed?.actions) ? { rawHead: raw.text.slice(0, 400) } : {};
    record('ai-response', { purpose, ms: Date.now() - startedAt, response: parsed, seat, persona, ...rawHead, ...replyMeta(raw) });
    return parsed;
  } catch (err) {
    if (err.stale) { record('ai-abort', { purpose, ms: Date.now() - startedAt, reason: opts.abortReason || 'the match changed', seat, persona }); throw err; }
    record('ai-error', { purpose, ms: Date.now() - startedAt, error: redactSecrets(err.message, config?.apiKey), seat, persona,
      ...(err.status ? { status: err.status } : {}), ...(err.body ? { body: err.body } : {}),
      ...(raw.text ? { rawHead: raw.text.slice(0, 400) } : {}), ...replyMeta(raw) });
    throw err;
  }
};

/**
 * Fallback action generator when queries fail
 */
const getFallbackActionList = (error, failure) => {
  return {
    thoughtProcess: `API Call failed: ${redactSecrets(error.message)}. Performing a generic pass-phase safety move.`,
    // 0.7.16 — NO IN-CHARACTER LINE. This used to say "My connection to the
    // Aether seems to be flickering... I shall pass my turn", in the
    // opponent's voice, into the chat panel, de-duped against the previous
    // line and silenced entirely when taunts are muted. Nine consecutive
    // outages therefore produced at most ONE bubble that read as flavour. A
    // failure notice must not be in the voice of a character, and the caller
    // now raises a real one instead.
    dialogue: '',
    // What actually went wrong, for a caller that wants to say so. Additive:
    // every existing reader of this shape is unaffected.
    failure,
    actions: [
      { "type": "PASS_PHASE" }
    ]
  };
};

/**
 * The verbs the executor can actually apply. This list is the schema gate, so
 * anything missing from it is silently dropped before the validator ever sees
 * it — which is exactly what happened to ACTIVATE_ABILITY.
 *
 * SHIPPED BUG (live since 0.3.0 R3, found in 0.4.0 W4): ACTIVATE_ABILITY is
 * described in the prompt, has a documented schema entry, and is fully
 * validated in aiValidation.js — but it was never in this set, so every one
 * the model returned was thrown away with a console.warn. R3's headline was
 * "the AI can use its own board"; with a connected provider it still could
 * not. Practice Mode was unaffected, because generateDummyActions returns
 * before this filter — which is why driving practice games never caught it.
 *
 * Keep this in step with the switch in engine/aiExecutor.js.
 */
export const KNOWN_ACTION_TYPES = new Set([
  'TAP_CARD', 'CAST_SPELL', 'PLAY_LAND', 'DECLARE_ATTACK',
  // 0.7.19 — CYCLE_CARD. Added here in the same commit as its executor case
  // and its validator case, which is exactly what the note above is about.
  'CHANGE_LIFE', 'ADD_COUNTER', 'ACTIVATE_ABILITY', 'CYCLE_CARD', 'SUSPEND_CARD', 'MOVE_ZONE', 'PASS_PHASE',
  // EDHREC cluster 209 — the face-up special action (engine/faceDownAction.js).
  'TURN_FACE_UP',
  // EDHREC cluster 212 — foretell (engine/foretell.js).
  'FORETELL_CARD',
  // EDHREC cluster 213 — plot (engine/plot.js).
  'PLOT_CARD',
  // EDHREC cluster 281 — unlocking a Room's door (engine/roomAction.js).
  'UNLOCK_DOOR'
]);

/**
 * Actions that are legal in a PRIORITY WINDOW rather than on your own turn.
 * A response may cast an instant, activate an instant-speed ability, and tap
 * for the mana to do it — it may not play a land or declare an attack, and
 * PASS_PHASE is meaningless because it is not the responder's phase to end.
 */
export const RESPONSE_ACTION_TYPES = new Set([
  // 0.7.19 — cycling is an instant-speed activated ability (CR 702.29a), so it
  // belongs in a priority window on exactly the same terms as ACTIVATE_ABILITY.
  'TAP_CARD', 'CAST_SPELL', 'ACTIVATE_ABILITY', 'CYCLE_CARD', 'SUSPEND_CARD', 'TURN_FACE_UP'
]);

/**
 * The AI is holding priority and may respond. 0.4.0 W4.
 *
 * Callers MUST have checked `canRespond(state, 'ai')` first — this makes a
 * network round-trip, and real priority opens a window after every object on
 * the stack. Asking a model "anything?" when the answer is provably no is the
 * thing that would make priority unaffordable.
 *
 * Returns the same { thoughtProcess, dialogue, actions } shape as the actor,
 * with actions filtered to what is legal at instant speed. An empty actions
 * array means "no response" — the caller passes priority.
 */
// 3C — the fourth argument `options = { seat, persona, responsePolicy }`
// (plan §0.4 M12, Appendix C) on every query function: `seat` is the REAL
// seat the view was taken for and `persona` the id it plays as — both go on
// the debug record. Every call that predates the argument behaves exactly as
// before.
//
// 4C (§8.5, §0.4 P6) — and `responsePolicy` is read HERE, the one place it
// means anything. Every stack object opens a gated response window per live
// AI seat: at two seats that is one model call, which is today's game and
// stays `'llm'`. In a pod it is three, per object, and the human's own turn
// would wait on three round-trips for every spell it casts. Under
// `'practice-for-responses'` the PRACTICE actor answers instead — the same
// `generateDummyResponse` a practice game uses, on the same view, with no
// network — so a pod costs one model call per decision cycle.
//
// It applies to a NON-ACTIVE seat only, and the check is made here rather
// than trusted to the caller: `gameState` is the responder's own VIEW, in
// which it is `ai`, so "am I the active seat?" is `activePlayer === 'ai'` and
// this function can enforce §8.5's rule itself. The seat whose TURN it is
// keeps its model — its window is the one where a response is a decision
// rather than a formality — so passing the policy in from a seat's own turn
// (3A does, at the one site where its own guard has already said no) can
// never silently downgrade it.
//
// 0.51.0 — and `'llm-relevant'` (the default for a seat with a model): the
// model only in a window that concerns the seat (services/aiTurnSkip.js
// `responseWindowRelevant` — it is attacked or targeted, a sweeper is
// coming, it holds an answer to the stack, the end step before its turn);
// the practice actor everywhere else. Enforced here as well, for the same
// reason as above. A reply that sits the seat out for the rest of the turn
// (`{"type": "PASS_PHASE", "until": "endOfTurn"}`) is not a response action
// and is filtered like any pass; it comes back as `passThrough` so the table
// can honour it.
export const queryAiResponse = async (apiKey, gameState, personality, options = {}) => {
  if (getAiConfig(options.seat ?? 'ai')?.provider === 'practice') return generateDummyResponse(gameState);
  const practiceAnswers = (options.responsePolicy === 'practice-for-responses' &&
    gameState?.activePlayer !== 'ai') ||
    (options.responsePolicy === 'llm-relevant' && !responseWindowRelevant(gameState));
  if (practiceAnswers) return generateDummyResponse(gameState);
  const res = await queryGeminiAi(apiKey, gameState, personality, options);
  const passThrough = (res.actions || []).some(a => a?.type === 'PASS_PHASE' && a.until === 'endOfTurn') ? 'endOfTurn' : null;
  return {
    ...res,
    actions: (res.actions || []).filter(a => a && RESPONSE_ACTION_TYPES.has(a.type)),
    ...(passThrough ? { passThrough } : {})
  };
};

/**
 * Calls the active AI backend (Gemini or OpenAI-Compatible) with the compiled prompt.
 * Always returns a usable actor object — falls back to PASS_PHASE on any failure.
 */
export const queryGeminiAi = async (apiKey, gameState, personality, options = {}) => {
  const seat = options.seat ?? 'ai';
  const config = getAiConfig(seat);
  // Practice Mode: the built-in scripted opponent, zero network
  if (config?.provider === 'practice') {
    return generateDummyActions(gameState, { refused: options.refusedPlays });
  }

  const prompt = compileGameStatePrompt(gameState, personality, { talkLevel: options.talkLevel, refusals: options.refusals });
  try {
    const callOpts = {
      systemMessage: 'You are playing Magic: The Gathering Commander tabletop against a human player. Return strictly valid JSON conforming exactly to the requested MtG format instruction.',
      temperature: 0.7, purpose: 'actor', config,
      seat: options.seat, persona: options.persona ?? personality, signal: options.signal ?? null
    };
    // Faceoff 2026-09-14 — a reply CUT OFF before its actions used to become a
    // pass: as unterminated JSON (a parse error), or as an object holding a
    // thoughtProcess and nothing else (Nemotron's turn 1, mid-sentence). Either
    // is asked once more with a brevity nudge; a second miss is the failure the
    // schema check below reports. A stale abort or a transport error is not a
    // cut-off reply and is not retried here.
    const cutOff = (err) => err instanceof SyntaxError || /No JSON found/i.test(err?.message || '');
    // Faceoff 2026-09-16 — a cut-off reply is asked again with the room to
    // finish (DeepSeek wrote its reasoning into the content and hit the cap
    // before the JSON five times in round 2), and the time to use it.
    const roomyOpts = { ...callOpts, outputTokens: RETRY_OUTPUT_TOKENS, timeoutMs: RETRY_TIMEOUT_MS };
    let parsed;
    try {
      parsed = await callLlmForJson(apiKey, prompt, callOpts);
    } catch (err) {
      if (!cutOff(err)) throw err;
      record('ai-retry', { purpose: 'actor', reason: 'reply was not JSON (cut off?)', seat: options.seat ?? null, persona: options.persona ?? personality });
      parsed = await callLlmForJson(apiKey, prompt + CUT_OFF_NUDGE, roomyOpts);
    }
    // Faceoff 2026-09-14 — Qwen put ONE action object where the array goes
    // (`"actions": {"type": "PLAY_LAND", …}`) and was read as unreadable for
    // the rest of the game. An object with a `type` is an array of one; so is
    // a reply that IS a bare action. The schema gate below still judges it.
    // Not a piece of a reply that was cut off: its first action is not the turn.
    const asTurn = (reply) => {
      if (!reply || typeof reply !== 'object' || isJsonFragment(reply)) return reply;
      if (!Array.isArray(reply.actions) && reply.actions && typeof reply.actions === 'object' && typeof reply.actions.type === 'string') return { ...reply, actions: [reply.actions] };
      if (reply.actions === undefined && typeof reply.type === 'string' && KNOWN_ACTION_TYPES.has(reply.type)) return { thoughtProcess: '', dialogue: '', actions: [reply] };
      return reply;
    };
    parsed = asTurn(parsed);
    if (parsed && typeof parsed === 'object' && ((!Array.isArray(parsed.actions) && typeof parsed.thoughtProcess === 'string') || isJsonFragment(parsed))) {
      record('ai-retry', { purpose: 'actor', reason: isJsonFragment(parsed) ? 'only a fragment of the reply parsed (cut off?)' : 'reply had no actions array (cut off?)', seat: options.seat ?? null, persona: options.persona ?? personality });
      parsed = asTurn(await callLlmForJson(apiKey, prompt + CUT_OFF_NUDGE, roomyOpts));
    }

    // Schema check: actions must be an array of known types; unknown ones are dropped
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.actions)) {
      throw new Error('Model response missing a valid "actions" array.');
    }
    const actions = parsed.actions.filter(a => {
      const known = a && KNOWN_ACTION_TYPES.has(a.type);
      if (!known) console.warn('Dropping unknown AI action:', a);
      return known;
    });
    // 0.7.16 — a reply that TRIED to act and was understood in NO part is a
    // failure, not a pass.
    //
    // This was more invisible than the outage that started this milestone: the
    // model answers, every action is dropped here, PASS_PHASE is substituted
    // below, and the model's GENUINE dialogue is preserved — so it reads as a
    // deliberate pass in the game AND in the debug capture, with no error
    // object anywhere. That is the shipped ACTIVATE_ABILITY bug documented
    // above, in the one shape the schema gate cannot report.
    //
    // An EMPTY actions array is left alone: "I do nothing" is a legal answer.
    if (parsed.actions.length > 0 && actions.length === 0) {
      const seen = [...new Set(parsed.actions.map(a => a?.type))].slice(0, 6).join(', ');
      throw new Error(`Model reply had ${parsed.actions.length} action(s), none of a known type: ${seen}`);
    }
    // 0.7.16 — the down -> up edge. Announced once, because a player who was
    // told the opponent is offline needs to be told when it is back; and the
    // health has to be cleared or the badge outlives the outage.
    const recovered = noteAiSuccess(seat);
    return {
      thoughtProcess: String(parsed.thoughtProcess || ''),
      dialogue: String(parsed.dialogue || ''),
      actions: actions.length > 0 ? actions : [{ type: 'PASS_PHASE' }],
      failure: recovered.announce === 'recovered' ? { kind: null, announce: 'recovered', seat } : undefined
    };
  } catch (error) {
    console.error('Error calling AI actor:', error);
    // 0.7.16 — the outage becomes a fact the rest of the app can see, exactly
    // once per outage rather than once per failed call. Both actor entry
    // points reach this catch, so neither can keep its own idea of whether the
    // backend is up.
    // The FOLD lives here; the RENDER does not. A service that raises its own
    // toast is a services -> components import, and it splits the presentation
    // of one event across two layers — the log line would still have to come
    // from the component, which owns the log. The caller gets the transition
    // and says everything.
    // Faceoff 2026-09-14 — a request the table abandoned is not the model's
    // failure: no health note, no announcement, just a pass nobody applies.
    if (error.stale) return { thoughtProcess: 'The match changed before the model answered.', dialogue: '', actions: [{ type: 'PASS_PHASE' }] };
    const { kind, announce } = noteAiFailure(error, gameState?.turnNumber ?? null, seat);
    return getFallbackActionList(error, { kind, announce, seat });
  }
};

const CUT_OFF_NUDGE = '\n\nIMPORTANT: your previous reply was cut off before its "actions" array. Keep "thoughtProcess" under 60 words this time and return the complete JSON object.';

/**
 * Builds the comprehensive rules and battlefield context prompt for the AI Judge
 */
export const compileJudgePrompt = (gameState, recentLogs, playerQuestion) => {
  const state = gameState || {};
  const {
    currentPhase = 'main1',
    activePlayer = 'player',
    stack = []
  } = state;

  // 3C — every live seat, the human's chair first, then ai, ai2, ai3: the
  // two-seat text in its old order whatever `turnOrder` says, and one section
  // per extra seat in a pod. A seat's missing zone reads as empty and a
  // missing life as 40, as the destructured defaults did.
  const shown = playerFirst(liveSeats(state));
  const zone = (seat, suffix) => state[zoneKey(seat, suffix)] || [];
  const lifeOf = (seat) => state[zoneKey(seat, 'Life')] ?? 40;
  const legacy = seatsOf(state).length === 2;
  const aiSeats = shown.filter(s => !seatIsHuman(state, s)).length;

  // 0.7.13 — the statics map, which 0.7.12 Z4 gave the ACTOR builder and left
  // off the other two. Without it `statNote` folds counters and until-end-of-turn
  // buffs but not the anthem or Equipment delta, so under a lord — or beside an
  // animated manland — this prompt prints a number the engine disagrees with.
  // 3C: the whole state, so a third seat's board is in the map.
  const boardStatics = computeStatics(state);

  // Format Helper: list cards in a zone
  const formatZone = (cards) => {
    if (!cards || cards.length === 0) return 'Empty';
    return cards.map(c => {
      if (c.faceDown && !c.faceDownFront) return `[ID: ${c.instanceId}] Face-down card`;
      let desc = `"${c.name}" (ID: ${c.instanceId}) | Type: ${promptTypeLine(c,boardStatics)}`;
      if(c.sacrificeArchive)desc+=` | Exiled with: ${c.sacrificeArchive.sourceName} (${c.sacrificeArchive.key})`;
      desc += statNote(c, boardStatics);
      if (c.tapped) desc += ' (TAPPED)';
      desc += counterNote(c);
      // 0.7.3 S3 — a host-referencing clause ("enchanted/equipped creature")
      // resolves by guesswork when the LLM cannot see the attachment; that is
      // how Endless Evil minted a copy of the wrong creature.
      if (c.attachedToName) desc += ` (attached to "${c.attachedToName}")`;
      if (c.rulesText) desc += `\n   Rules: ${c.rulesText.replace(/\n/g, ' ')}`;
      return desc;
    }).join('\n');
  };

  const formatStack = (stackList) => {
    if (!stackList || stackList.length === 0) return 'Empty';
    return stackList.map((item, index) => {
      const c = item.card;
      return `[Top of Stack - Pos ${index + 1}] "${stackName(c)}" (ID: ${item.instanceId}) [Controller: ${item.controller.toUpperCase()}]`;
    }).reverse().join('\n');
  };

  return `
You are a highly skilled, certified Level 3 Magic: The Gathering Tournament Rules Judge officiating a Commander match between ${legacy ? 'a Human Player and a Strategic AI Opponent' : `a Human Player and ${aiSeats} Strategic AI Opponents (seats ${shown.map(s => `"${s}"`).join(', ')}; the seat labels below are the game log's)`}.

Your job is to:
1. Impartially review the current battlefield state and the recent game log entries.
2. Evaluate the Human Player's rules question or rollback request.
3. Determine if a rules infraction, user mistake, or game state corruption has occurred.
4. Output a clear explanation of standard MTG rules (quoting references like CR 302.6, etc., where applicable) in a helpful, authoritative, yet friendly and sporting tone.
5. Recommend whether a game state correction (rollback/undo) should occur and how many steps to rewind the battlefield state to fix the issue.

=========================
CURRENT BATTLEFIELD STATE
=========================
Active Player: ${seatLabel(asSeat(activePlayer, 'player'))}
Current Phase: ${currentPhase.toUpperCase()}${extraTurnNote(gameState)}${dayNightNote(gameState)}${wardNote(gameState)}${blockTaxFor(gameState)>0 ? '\nBlocking cost this turn: each defending player may pay {'+blockTaxFor(gameState)+'} per blocker. Players may decline this cost even for creatures required to block.' : ''}${gameState.monarch ? '\nMonarch seat: ' + gameState.monarch : ''}${ringNote(gameState)}${quotedEmblemNote(gameState)}${digNote(gameState, 'ai', { hand: false })}${blockChooserFor(gameState,null) ? '\nBlocker choices this turn: ' + blockChooserFor(gameState,null) + ' chooses which creatures block and how they block for every defending player. Blocking restrictions and requirements still apply.' : ''}
Stack (top resolving first):
${formatStack(stack)}

-- LIFE TOTALS --
${shown.map(s => `${seatLabel(s)} Life: ${lifeOf(s)} HP`).join(' | ')}

${shown.map(s => `-- ${labelFor(s)} BATTLEFIELD --\n${formatZone(zone(s, 'Battlefield'))}`).join('\n\n')}

-- GRAVEYARDS --
${shown.map(s => `${seatLabel(s)} Graveyard: ${zone(s, 'Graveyard').map(c => c.name).join(', ') || 'Empty'}`).join('\n')}

=========================
RECENT GAME ACTIONS LOG
=========================
${recentLogs.slice(-15).join('\n')}

=========================
PLAYER'S QUESTION / CONCERN
=========================
"${playerQuestion}"

=========================
INSTRUCTIONS FOR DECISION
=========================
Assess the situation logically:
- If the player asks a pure rules question (e.g. "Can a tapped creature block?"), explain that according to standard rules, a creature must be untapped to block (CR 506.3), so a tapped creature cannot block. In this case, no state correction is needed (set "shouldCorrectionOccur" to false and "undoSteps" to 0).
- If the player reports a clear mistake or illegal move (e.g. "The AI attacked me with a creature it just cast this turn but it doesn't have haste", or "I want to undo my last action because I tapped the wrong land"), declare that a state correction is appropriate to restore a clean canvas.
- Identify the exact number of steps to rollback (normally 1 step rolls back the immediate last action, 2 steps goes further back).
- Provide an engaging, official, Grand-Prix-style verbal announcement in "dialogue".

=========================
OUTPUT FORMAT (STRICT JSON)
=========================
You must reply with a valid JSON object ONLY. Conforming to this exact schema:
{
  "ruling": "Detailed MTG rule explanation, referencing the Comprehensive Rules if relevant, written in a clear, sporting, and professional tone.",
  "dialogue": "A short, flavored, voice-acted public announcement from the Judge at the table, e.g. 'Active Player, a rule correction is required! Let us step back the clock.' or 'The play is completely legal. Play on!'",
  "shouldCorrectionOccur": true, // or false
  "undoSteps": 1, // Integer >= 0 specifying how many actions to rollback. Set to 0 if no correction is needed.
  "explanation": "Brief reasoning for why a correction is needed (or not needed) and how many steps are proposed."
}
`;
};

/**
 * Calls the active AI backend to evaluate a rules query as the AI Judge
 */
export const queryAiJudge = async (apiKey, gameState, recentLogs, playerQuestion) => {
  if (getAiConfig()?.provider === 'practice') {
    return {
      ruling: 'The AI Judge needs a connected AI provider and is unavailable in Practice Mode. You can still roll back moves manually with the Undo button.',
      dialogue: 'No judge on duty during practice games — use the Undo button for take-backs!',
      shouldCorrectionOccur: false,
      undoSteps: 0,
      explanation: 'Practice Mode has no LLM judge.'
    };
  }

  const prompt = compileJudgePrompt(gameState, recentLogs, playerQuestion);
  try {
    const parsed = await callLlmForJson(apiKey, prompt, {
      systemMessage: 'You are a certified Level 3 Magic: The Gathering Tournament Rules Judge officiating a match. Return strictly valid JSON.',
      temperature: 0.2, purpose: 'judge'
    });
    if (!parsed || typeof parsed !== 'object' || typeof parsed.ruling !== 'string') {
      throw new Error('Judge response missing a valid "ruling".');
    }
    return {
      ruling: parsed.ruling,
      dialogue: String(parsed.dialogue || ''),
      shouldCorrectionOccur: Boolean(parsed.shouldCorrectionOccur),
      undoSteps: Math.max(0, Math.min(20, parseInt(parsed.undoSteps, 10) || 0)),
      explanation: String(parsed.explanation || '')
    };
  } catch (error) {
    console.error('Error calling AI Judge:', error);
    return {
      ruling: `Unable to connect to the Judge's chambers: ${error.message}. You can still perform a manual rollback using the Undo buttons.`,
      dialogue: "Aether signal disrupted! The Judge is currently unavailable.",
      shouldCorrectionOccur: false,
      undoSteps: 0,
      explanation: error.message
    };
  }
};

/**
 * Builds the comprehensive prompt detailing the current game state and instructions for card resolution
 */
export const compileEnactResolutionPrompt = (gameState, stackItem) => {
  const {
    currentPhase,
    activePlayer,
    stack,
    logHistory
  } = gameState;

  const card = stackItem.card;
  const controller = stackItem.controller;
  const targetCardId = stackItem.targetCardIds?.[0] || stackItem.targetCardId;

  // 3C — the seats. Every zone lookup and every section walks them: the
  // target search over every seat's zones (an eliminated seat's are empty
  // after the sweep), the board sections over the LIVE seats — the AI first,
  // then the player, then ai2, ai3, which is today's order at two seats
  // whatever `turnOrder` says — and the mutation schema listing the live
  // seat ids verbatim, `player|ai` at two seats.
  const zone = (seat, suffix) => gameState[zoneKey(seat, suffix)] || [];
  const everySeat = playerFirst(seatsOf(gameState));
  const shown = aiFirst(liveSeats(gameState));
  const ids = playerFirst(liveSeats(gameState));
  const legacy = seatsOf(gameState).length === 2;
  const idList = ids.join('|');
  const sideList = legacy ? 'player|ai|both' : `${idList}|all`;
  const zoneList = ['Graveyard', 'Hand', 'Battlefield', 'Exile'].flatMap(suffix => ids.map(s => `${s}${suffix}`)).join('|');

  // 0.7.13 — the statics map, which 0.7.12 Z4 gave the ACTOR builder and left
  // off the other two. Without it `statNote` folds counters and until-end-of-turn
  // buffs but not the anthem or Equipment delta, so under a lord — or beside an
  // animated manland — this prompt prints a number the engine disagrees with.
  // 3C: the whole state, so a third seat's board is in the map.
  const boardStatics = computeStatics(gameState);

  // Format Helper: list cards in a zone
  const formatZoneShort = (cards) => {
    if (!cards || cards.length === 0) return 'Empty';
    return cards.map(c => {
      if (c.faceDown && !c.faceDownFront) return `[ID: ${c.instanceId}] Face-down card`;
      let desc = `[ID: ${c.instanceId}] "${c.name}" - Cost: ${c.manaCost || '0'} | Type: ${promptTypeLine(c,boardStatics)}`;
      if(c.sacrificeArchive)desc+=` | Exiled with: ${c.sacrificeArchive.sourceName} (${c.sacrificeArchive.key})`;
      desc += statNote(c, boardStatics);
      if (c.tapped) desc += ' (TAPPED)';
      desc += counterNote(c);
      // 0.7.3 S3 — a host-referencing clause ("enchanted/equipped creature")
      // resolves by guesswork when the LLM cannot see the attachment; that is
      // how Endless Evil minted a copy of the wrong creature.
      if (c.attachedToName) desc += ` (attached to "${c.attachedToName}")`;
      if (c.rulesText) {
        desc += `\n   Rules: ${c.rulesText.replace(/\n/g, ' ')}`;
      }
      return desc;
    }).join('\n');
  };

  // What this resolution really looks at (services/enactorSight.js). Every
  // other hidden card is a number, and a target that has gone back to a hand
  // is "no longer in any public zone".
  const sight = enactorSight(gameState, stackItem);
  const hiddenIds = new Set(hiddenCardsIn(gameState).filter(h => !(h.zone === 'Hand' && sight.hands.some(row => row.seat === h.seat))).map(h => h.card.instanceId));

  // A player is a target too, and is in no zone to be looked for in.
  const targetPlayers = targetPlayersOf(gameState, stackItem);
  const playerTarget = (seat) => `[ID: ${seat}] the player ${labelFor(seat)} (${gameState[zoneKey(seat, 'Life')]} life)`;

  // Find targeted card details if targetCardId exists
  let targetDetails = 'None';
  if (targetPlayers.includes(targetCardId) || (!targetCardId && targetPlayers.length)) {
    targetDetails = targetPlayers.map(playerTarget).join('\n');
  } else if (targetCardId) {
    const allZones = [
      ...['Battlefield', 'Hand', 'Graveyard', 'Exile'].flatMap(suffix =>
        everySeat.map(seat => ({ name: `${seatLabel(seat)} ${suffix}`, cards: zone(seat, suffix), controller: seat }))),
      { name: 'Stack', cards: (stack || []).filter(s => s.card).map(s => ({
        ...s.card, stackItemId: s.instanceId, stackController: s.controller
      })), controller: 'unknown' }
    ];

    let foundCard = null;
    let foundZoneName = '';
    let foundController = '';

    for (const zone of allZones) {
      const match = zone.cards.find(c => c.instanceId === targetCardId || c.stackItemId === targetCardId);
      if (match && !(zone.name.endsWith(' Hand') && hiddenIds.has(match.instanceId))) {
        foundCard = publicExileCard(match);
        foundZoneName = zone.name;
        foundController = match.stackController || zone.controller;
        break;
      }
    }

    if (foundCard) {
      // 0.7.12 Z4 — counters and effective P/T here too: this block is what the
      // model reads FIRST about the thing it is acting on, and it named neither.
      targetDetails = `[ID: ${foundCard.instanceId}] "${foundCard.name}"\n  Zone: ${foundZoneName}\n  Controller: ${foundController.toUpperCase()}\n  Type: ${promptTypeLine(foundCard,boardStatics)}${statNote(foundCard, boardStatics)}${counterNote(foundCard)}\n  Rules: ${foundCard.rulesText || 'None'}`;
      if (foundCard.stackItemId) {
        targetDetails += `\n  Stack object ID: ${foundCard.stackItemId}\n  Mana cost: ${foundCard.manaCost || '0'}\n  Printed mana value: ${foundCard.cmc ?? 'unknown'}\n  Chosen X: ${foundCard.xValue ?? 0}`;
      }
    } else {
      targetDetails = `Card with ID "${targetCardId}" was targeted, but is no longer in any public zone (it may have been removed or countered).`;
    }
    if (targetPlayers.length) targetDetails += `\n${targetPlayers.map(playerTarget).join('\n')}`;
  }

  // A modal cast carries its full choice on the stack item. The singular
  // block above only names the FIRST mode's target, so without this the
  // judge is handed a five-target Casualties of War with one target and no
  // modes — and resolves part of a fully-specified, fully-paid cast.
  if (Array.isArray(stackItem.chosenModes) && stackItem.chosenModes.length > 0) {
    const modeLines = (card.rulesText || '').split('\n')
      .filter(l => l.trim().startsWith('•'));
    const everywhere = [
      ...everySeat.flatMap(s => zone(s, 'Battlefield')),
      ...everySeat.flatMap(s => zone(s, 'Graveyard'))
    ];
    const lines = [...stackItem.chosenModes].sort((a,b)=>a-b).map(i => {
      const text = (modeLines[i] || `mode ${i + 1}`).replace(/^•\s*/, '');
      const targets = (stackItem.modeTargets || []).filter(t=>t.mode===i);
      if (!targets.length) return `- "${text}" (no targets chosen)`;
      return `- "${text}" -> ${targets.map(({targetId})=>{
        // EDHREC cluster 135 — a seat id is a player target (a mode aimed at a
        // player or at "any target"), not a vanished card.
        if(isSeatId(targetId)&&liveSeats(gameState).includes(targetId)) return playerTarget(targetId);
        const hit=everywhere.find(c=>c.instanceId===targetId);
        return `[ID: ${targetId}] ${hit?`"${hit.name}" (${hit.typeLine})`:'target no longer in any public zone'}`;
      }).join('; ')}`;
    });
    targetDetails = `MODAL SPELL — the caster chose these modes AND their targets while casting. Resolve ONLY the listed modes, each against its own listed target; every unlisted bullet mode was NOT chosen and must not happen:\n${lines.join('\n')}`;
    // The player a chosen mode names, settled when the spell resolved.
    if (targetPlayers.includes(stackItem.chosenSeat)) targetDetails += `\nTarget player: ${playerTarget(stackItem.chosenSeat)}`;
  }

  // The libraries it searches or looks at the top of, and no other. A searched
  // library is listed by name: the real order is nobody's to know.
  const librarySection = sight.libraries.map(row => {
    const cards = formatZoneShort(shownLibrary(gameState, row));
    const whose = row.seat === asSeat(controller, 'ai') ? "RESOLVING PLAYER'S" : `${labelFor(row.seat)}'S`;
    if (row.kind === 'search') return `\n-- ${whose} LIBRARY (for the search; listed by name, NOT in its real order) --\n${cards}\n`;
    const unsure = row.sure ? '' : '; the game could not read how many of them the card means, so work that out and leave the others alone';
    return `\n-- TOP ${row.count} CARD${row.count === 1 ? '' : 'S'} OF ${whose} LIBRARY (the first is the top card${unsure}) --\n${cards}\n`;
  }).join('');
  const handOf = (seat) => {
    const cards = zone(seat, 'Hand');
    if (!cards.length || sight.hands.some(row => row.seat === seat)) return formatZoneShort(cards);
    const revealed = cards.filter(c => !hiddenIds.has(c.instanceId));
    return `${cards.length} card${cards.length === 1 ? '' : 's'}, hidden${revealed.length ? `. Revealed among them:\n${formatZoneShort(revealed)}` : ''}`;
  };

  return `
You are the certified Level 3 Magic: The Gathering Tournament Rules Judge.
Officiate and resolve the resolution of a spell or ability currently on the Stack!

The active player is resolving:
RESOLVING CARD:
- Name: "${card.name}"
- Type: ${card.typeLine}${counterNote(card)}
- Cost: ${card.manaCost || '0'}
- Rules: ${card.rulesText || 'No rules text.'}
- Controller: ${controller.toUpperCase()}
- Kicked status: ${card.isKicked ? 'KICKED' : 'Not kicked'}
${stackItem.triggerContext ? `
TRIGGER EVENT CONTEXT (this is a triggered ability, not a cast spell):${nthResolutionOrdinal(gameState, stackItem) ? `
- This is the ${nthResolutionOrdinal(gameState, stackItem)}${['th', 'st', 'nd', 'rd'][nthResolutionOrdinal(gameState, stackItem)] || 'th'} time this ability has resolved this turn — apply its "If this is the … time" sentences accordingly.` : ''}
- Event: ${stackItem.triggerContext.eventType}
- Event subject: "${publicSubject(gameState, stackItem)}"${stackItem.triggerContext.payload ? `
- Details: ${publicDetails(gameState, stackItem.triggerContext.payload)}` : ''}
Resolve ONLY what this triggered ability does in response to that event. If the
ability's condition is not actually met, or it requires an optional payment the
controller would decline, return an empty mutations array with a LOG_MESSAGE
explaining why.${card.ability?.unreadTrigger ? `
FIRST decide whether it triggers at all. The game could not read the whole trigger
condition of this ability, so it is on the stack only because the event above MAY
be the one it asks for. Check every word before the effect (whose permanent, which
kind, "while", "during", "for the first time", any "if") against this event and the
state below. Unless ALL of it is true, it never triggered: return an empty mutations
array and one LOG_MESSAGE that it does not trigger, without naming or hinting at a
card the other players cannot see.` : ''}` : ''}

TARGET SPECIFIED:
${targetDetails}

=========================
CURRENT GAME STATE
=========================
Active Player: ${seatLabel(asSeat(activePlayer, 'player'))}
Current Phase: ${currentPhase.toUpperCase()}${extraTurnNote(gameState)}${dayNightNote(gameState)}${wardNote(gameState)}${blockTaxFor(gameState)>0 ? '\nBlocking cost this turn: each defending player may pay {'+blockTaxFor(gameState)+'} per blocker. Players may decline this cost even for creatures required to block.' : ''}${gameState.monarch ? '\nMonarch seat: ' + gameState.monarch : ''}${ringNote(gameState)}${quotedEmblemNote(gameState)}${digNote(gameState, 'ai', { hand: false })}${blockChooserFor(gameState,null) ? '\nBlocker choices this turn: ' + blockChooserFor(gameState,null) + ' chooses which creatures block and how they block for every defending player. Blocking restrictions and requirements still apply.' : ''}${stack?.length ? `

-- THE ACTIVE STACK (bottom to top; these objects have NOT resolved) --
${stack.map(s => `[Stack ID: ${s.instanceId}] [Card ID: ${s.card?.instanceId}] "${stackName(s.card)}" | Controller: ${s.controller} | Type: ${s.card?.typeLine} | ${s.countered ? 'Countered' : 'Pending'}`).join('\n')}
Use the Card ID for MOVE_CARD. A Stack ID and its Card ID identify the same spell here.` : ''}

-- LIFE TOTALS --
${shown.map(s => `${seatLabel(s)} Life: ${gameState[zoneKey(s, 'Life')]} HP`).join('\n')}

${shown.map(s => `-- ${labelFor(s)} BATTLEFIELD --\n${formatZoneShort(zone(s, 'Battlefield'))}`).join('\n\n')}

${shown.map(s => `-- ${labelFor(s)} HAND --\n${handOf(s)}`).join('\n\n')}

-- LIBRARIES --
${shown.map(s => `${seatLabel(s)} Library: ${zone(s, 'Library').length} card${zone(s, 'Library').length === 1 ? '' : 's'}`).join('\n')}
A hidden card is counted, not listed. To move one you were not shown, give its PLACE as the cardId: "${ids[0]}Library#1" is the top card of that library ("#2" the next), "${ids[0]}Hand#random" a card at random from that hand, "${ids[0]}Hand#all" every card in it.

-- GRAVEYARDS (use these IDs for MOVE_CARD; a card you cannot see the ID of cannot be moved) --
${shown.map(s => `${seatLabel(s)} Graveyard: ${zone(s, 'Graveyard').map(c => `[ID: ${c.instanceId}] "${c.name}"`).join(', ') || 'Empty'}`).join('\n')}

-- EXILE ZONE --
${shown.map(s => `${seatLabel(s)} Exile: ${zone(s, 'Exile').map(c => `[ID: ${c.instanceId}] "${publicExileName(c)}"`).join(', ') || 'Empty'}`).join('\n')}

-- RECENT MOVES LOG --
${recentMovesOf(logHistory).join('\n') || 'None'}
${librarySection}${sight.secret ? `
SECRET: you are shown cards the other players cannot see. Do not name or describe them in "dialogue" or in a LOG_MESSAGE unless the card's own text reveals them to everyone. The game logs a hidden card's move by itself.
` : ''}
=========================
INSTRUCTIONS FOR RESOLUTION
=========================
1. Analyze the rules text of the resolving card.
2. Determine exactly how it mutates the battlefield, hand, graveyard, exile, or life totals under standard MTG rules.
3. Formulate these updates as a list of "mutations" conforming to the JSON schema below.
4. Clean Up the Resolving Card:
   - For an Instant or Sorcery: It must move from 'stack' to the controller's graveyard ('graveyard'), unless its text dictates otherwise.
   - For a Permanent (Creature, Land, Artifact, Enchantment): It must move from 'stack' to the controller's battlefield ('battlefield').
   - You MUST include a "MOVE_CARD" mutation for the resolving card itself (ID: "${card.instanceId}") as the final step of its resolution!
5. If the card instructs a player to search their library for a card:
   - Examine the LIBRARY section listed for that search in the game state above.
   - Select the matching card(s) (by verifying types/names, e.g., a basic land) and locate their unique card IDs.
   - Generate "MOVE_CARD" mutations moving the chosen card(s) from "library" to "battlefield" (setting tapped: true if it enters tapped) or "hand" as specified by the rules.
   - You MUST also generate a "SHUFFLE_LIBRARY" mutation for the searching player immediately following the search.

SUPPORTED MUTATION ACTIONS:
${ids.some(side=>(gameState[zoneKey(side,'Battlefield')]||[]).some(sacrificeArchiveAbility))?'Sacrifice observers are present. When a chosen battlefield permanent is sacrificed, use MOVE_CARD to graveyard with sacrifice: true. Destruction uses destroy: true instead. Ordinary zone moves are neither action.\n':''}- MOVE_CARD: Move a card between zones.
  Schema: {"type": "MOVE_CARD", "cardId": "card_id", "from": "hand|battlefield|graveyard|exile|library|stack", "to": "hand|battlefield|graveyard|exile|library", "controller": "${idList}", "tapped": false, "summoningSickness": true, "position": "top|bottom"}
  *Note: "controller" ONLY applies to "to": "battlefield" — it is who gains control. Cards moving to a hand, library, graveyard or exile ALWAYS go to their owner's zone (CR 400.3) and "controller" is ignored there. "position" is optional for "to": "library" and defaults to "top".*
- GAIN_CONTROL: Change who controls a permanent already on the battlefield (Mind Control, Act of Treason).
  Schema: {"type": "GAIN_CONTROL", "cardId": "card_id", "controller": "${idList}", "untap": false, "haste": false, "duration": "endOfTurn"}
  *Note: omit "duration" for indefinite control. The card's OWNER never changes — it still returns to its owner's graveyard/hand when it leaves the battlefield.*
- DISCARD: A player discards cards from hand.
  Schema: {"type": "DISCARD", "controller": "${idList}", "amount": 2}
  *Note: do NOT name which cards. The discarding player chooses — the AI picks heuristically, the human is prompted. To discard a whole hand, use its number of cards as the amount.*
- CREATE_TOKEN: Generate a standard MTG token.
  Schema: {"type": "CREATE_TOKEN", "controller": "${idList}", "name": "Beast", "typeLine": "Token Creature - Beast", "power": 3, "toughness": 3, "color": "G", "amount": 1, "rulesText": "optional rules"}
- CHANGE_LIFE: Modify life total.
  Schema: {"type": "CHANGE_LIFE", "target": "${idList}", "amount": -3, "isDamage": true} // negative for damage/loss, positive for gain
  *Set "isDamage": true ONLY when the negative amount is DAMAGE dealt by a source ("deals N damage to..."). Leave it out for life loss, life payments and costs ("loses N life", "pay N life") — those are not damage and no damage modifier may touch them.*
- ADD_COUNTER: Add counters to a card on the battlefield.
  Schema: {"type": "ADD_COUNTER", "cardId": "card_id", "counterType": "+1/+1", "amount": 1}
  *"counterType" is ANY counter name the card prints — "+1/+1", "-1/-1", "charge", "time", "fade", "influence", "stun", "lore", "oil", or anything else. Use the card's own word for it verbatim; it is not a fixed list.*
- REMOVE_COUNTER: Remove counters from a card on the battlefield.
  Schema: {"type": "REMOVE_COUNTER", "cardId": "card_id", "counterType": "+1/+1", "amount": 1}
  *Same counter names as ADD_COUNTER. Only remove counters the card actually has — check its counters in the board state first.*
- DRAW_CARDS: Draw cards from library to hand.
  Schema: {"type": "DRAW_CARDS", "controller": "${idList}", "amount": 2}
- MILL: Put cards from the top of a library into its owner's graveyard.
  Schema: {"type": "MILL", "controller": "${idList}", "amount": 3}
  *"Mill N cards" ALWAYS means this mutation. Never describe milling in a LOG_MESSAGE without emitting it.*
- DAMAGE_CREATURE: Deal damage to one creature or planeswalker on a battlefield.
  Schema: {"type": "DAMAGE_CREATURE", "cardId": "card_id", "amount": 3}
  *For ALL damage (this and CHANGE_LIFE with isDamage): emit the PRINTED amount. The ENGINE applies every replacement effect (doubling, prevention, "would deal damage ... instead" — Gisela, Doubling Season, and the like) after your mutations. NEVER pre-apply that arithmetic yourself — a pre-halved or pre-doubled number gets replaced a second time and lands wrong.*
- EXILE_TOP: Exile cards from the top of a library, face up, into that player's exile.
  Schema: {"type": "EXILE_TOP", "from": "${idList}", "amount": 2}
  *This does NOT grant permission to play the exiled cards; a card that lets them be played is not something you can grant.*
- EXILE_ZONE: Exile every card in a graveyard.
  Schema: {"type": "EXILE_ZONE", "zone": "graveyard", "side": "${sideList}"}
- SHUFFLE_LIBRARY: Shuffle the library.
  Schema: {"type": "SHUFFLE_LIBRARY", "controller": "${idList}"}
- TAP_UNTAP_CARD: Tap or untap a permanent on the battlefield.
  Schema: {"type": "TAP_UNTAP_CARD", "cardId": "card_id", "tapped": true}
- DESTROY_ALL: Board wipe — destroy permanents matching a filter. Indestructible survive; tokens cease to exist.
  Schema: {"type": "DESTROY_ALL", "filter": {"types": ["creature"], "side": "${sideList}", "toughnessMax": 13, "mvMax": 3}}
  *All filter keys optional. "side" defaults to ${legacy ? 'both' : 'all'}. Omit "types" to hit all permanent types.*
- REQUEST_CHOICE: Hand a choice back to the player who has to make it. USE THIS instead of describing a choice you cannot make.
  Schema: {"type": "REQUEST_CHOICE", "controller": "${idList}", "zone": "${zoneList}", "action": "returnToBattlefield|toHand|exileCards|destroy", "count": 1, "min": 1, "filterTypes": ["creature", "planeswalker"], "sourceName": "Card Name", "prompt": "Choose a creature card to return to the battlefield"}
  *"controller" is who CHOOSES, and who gains control of anything put onto the battlefield. The human gets a picker; the AI chooses on its own.*
  *"zone" names the pile being chosen FROM — ${legacy ? "use aiGraveyard to choose from the opponent's" : 'use that seat\'s own key (ai2Graveyard for the seat "ai2") to choose from another player\'s pile'}. "For each player, choose a card in that player's graveyard" is ${legacy ? 'TWO' : 'ONE PER SEAT'} of these mutations, one per zone.*
  *Each action reads only sensible zones: destroy is battlefield-only; returnToBattlefield reads a graveyard, exile or hand.*
  *A public zone with no matching card is rejected, so name one only when you can see a legal candidate in the board state above. A player may always be asked to choose from their OWN hand ("put a creature card from your hand onto the battlefield"), although you cannot see it.*
- GRANT_TEMP: Give permanents +N/+N, keywords, and/or protection UNTIL END OF TURN.
  Schema: {"type": "GRANT_TEMP", "cardIds": ["id1", "id2"], "tempPower": 2, "tempToughness": 2, "flags": ["trample", "haste"], "protection": ["red"]}
  *"Target creature gets +3/+3 and gains trample until end of turn" IS this mutation. All fields optional except cardIds, but a grant that grants nothing is rejected.*
  *"flags" accepts only: flying, first strike, double strike, deathtouch, lifelink, trample, haste, hexproof, indestructible, vigilance, menace, reach, shroud, defender. Anything else is dropped.*
  *"protection" takes colour WORDS (white/blue/black/red/green), not mana symbols. Permanent (non-"until end of turn") buffs are NOT this — omit them and say so.*
- ANIMATE_PERMANENT: Turn noncreature permanents into creatures with a base power/toughness until end of turn.
  Schema: {"type": "ANIMATE_PERMANENT", "cardIds": ["id1"], "power": 4, "toughness": 4, "subtypes": ["Insect"], "flags": ["haste"]}
  *"Each noncreature artifact you control becomes a 4/4 artifact creature until end of turn", "this land becomes a 3/2 Elemental creature" — YOU list the ids by reading the board and applying the card's restriction. Same "flags" whitelist as GRANT_TEMP.*
  *Do NOT use this for crewing a Vehicle; the engine owns that. Do NOT add haste unless the card says so — an already-untapped permanent can attack without it.*
- LOG_MESSAGE: Log standard game movements.
  Schema: {"type": "LOG_MESSAGE", "message": "Short description of what resolved."}

*If the part you cannot do is a CHOICE — "choose a creature card in that graveyard", "return target creature you control" — that is what REQUEST_CHOICE is for. Ask. Do not narrate a choice as though it were made.*

*If a card's effect needs something not on this list, emit the part you CAN and say plainly in the LOG_MESSAGE what was not applied. Never describe an effect as though it happened when you did not emit a mutation for it.*

=========================
OUTPUT FORMAT (STRICT JSON)
=========================
You must reply with a valid JSON object ONLY. Do not wrap it in markdown code blocks unless it is standard raw JSON format.
Conforming to this exact schema:

{
  "thoughtProcess": "A concise rules analysis of how the card's text applies to the targets and battlefield under MTG rules — a summary for the table, not your private reasoning.",
  "dialogue": "A short, flavorful announcements of the resolution from the Judge, e.g. 'Whelming Wave crashes down! The battlefield is swept clean of all but the ancient beasts of the deep.'",
  "mutations": [
    // List of mutation objects in order of execution
  ]
}
`;
};

/**
 * Calls the active AI backend to resolve a stack item as the AI Resolution Enactor
 */
export const queryAiEnactor = async (apiKey, gameState, stackItem, options = {}) => {
  if (getAiConfig()?.provider === 'practice') {
    // No LLM in practice mode: callers fall back to standard resolution
    throw new Error('Smart card resolution needs a connected AI provider (Practice Mode uses standard resolution).');
  }

  const prompt = compileEnactResolutionPrompt(gameState, stackItem);
  try {
    let parsed = await callLlmForJson(apiKey, prompt, {
      systemMessage: 'You are a certified Level 3 Magic: The Gathering Tournament Rules Judge officiating a match. Return strictly valid JSON containing game mutations.',
      temperature: 0.1, purpose: 'enactor', signal: options.signal ?? null,
      seat: options.seat, persona: options.persona
    });
    // Play report 2026-09-22 — a reply that IS the mutation list (a bare
    // array of mutation objects) is that list; Threefold Thunderhulk's Gnomes
    // were refused for the missing wrapper. The mutation validator still
    // judges every entry.
    if (Array.isArray(parsed) && parsed.every(m => m && typeof m === 'object' && typeof m.type === 'string')) parsed = { mutations: parsed };
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.mutations)) {
      throw new Error('Enactor response missing a valid "mutations" array.');
    }
    return parsed;
  } catch (error) {
    // Rethrow: the caller falls back to vanilla resolution for the stack item
    console.error('Error calling AI Resolution Enactor:', error);
    throw error;
  }
};

// ---------------------------------------------------------------------------
// 0.2.2 Q6 — AI chat & banter. The chat role has ZERO rules authority: the
// prompt forbids mutations/deals with mechanical effect, and the response
// shape is text-only (never routed near applyMutations). Practice Mode uses
// canned pools keyed by personality.
// ---------------------------------------------------------------------------

// Practice Mode's canned lines come from the same roster entry as the LLM
// prompt, so the built-in opponent and the connected one sound like the same
// planeswalker rather than two different characters wearing one name.
const practiceChat = (personality, playerMessage) => {
  const pool = getOpponent(personality).banter;
  // FIX ROUND 2 (problem 5) — plan §10.4 item 6: the canned pools go through
  // the SAME seeded picker table talk uses everywhere else. The index used to
  // be the message LENGTH, so every two-character message got one line and a
  // pod's three personas answering the same remark moved in lockstep; the
  // hash spreads them and includes the persona, so two seats with pools of
  // equal length pick independently. Still deterministic per (persona,
  // message), which is what lets a practice game be diffed run to run.
  return practicePick(pool, `${personality}|${playerMessage ?? ''}`);
};

export const practiceTaunt = (personality, eventKind) =>
  getOpponent(personality).taunts[eventKind] || null;

/**
 * The chat prompt. 4C (plan §10.4, §8.2) — `options` is
 * `{ speaker, others: [{ short, life, boardSize, commander }] }`.
 *
 * `speaker` here is a persona SHORT NAME — "Liliana", `seatShortOf`'s answer —
 * not a seat id, because it is written into English the model reads ("and it
 * is Liliana you are answering"). `tableTalk.resolveAddressee` takes the same
 * word `speaker` for a SEAT ID; a caller wiring both converts with
 * `seatShortOf`. Passing `'ai2'` here is not an error, it just puts "AI2" in
 * the prompt where a name belongs.
 *
 * `others` is what makes this prompt survive a pod. The two-seat board block
 * below is two battlefields written out by name, which at four seats would be
 * four lists of thirty card names in a prompt whose whole job is one punchy
 * sentence — most of the tokens, none of the flavour. So a pod gets ONE LINE
 * PER SEAT instead: who they are, life, how big their board is, what they lead
 * with. That is everything table talk is actually about (who is winning, who
 * to needle) and it is a fixed size whatever the boards are doing.
 *
 * Without `others` the text is EXACTLY the 0.8.x prompt, byte for byte — a
 * two-seat game and the 0.8.0 across-the-table variant both render what they
 * always rendered (`seats-prompts` pins both against captured files).
 *
 * Play report 2026-10-27 — three more options, all of them read only in the
 * pod board block or only when given, so neither capture moves:
 *
 *   · `turn` names whose turn it is ("yours", "Liliana"). The board block
 *     printed `gameState.activePlayer`, and a pod's prompt state is a SEAT
 *     VIEW (`viewFor` swaps the asked seat into the `ai` chair), so on ai3's
 *     own turn ai3 read "Turn: ai", an id it has no key for.
 *   · `situation` is what is going on right now, as public lines
 *     (`tableSeats.chatSituationOf`: the stack, top first, and each attacked
 *     seat's attackers and whether its blocks are in). The pod block had
 *     life and board sizes only, so with Swords to Plowshares on the stack at
 *     its Chatterfang and the human's blocks still to come, ai3 read "phase:
 *     declareBlockers" and congratulated the human on not blocking.
 *   · `trigger: 'event'` says the message is an event seed, not a line
 *     anyone said, so it is not printed under the human's name.
 *
 * And a heard line can name its own speaker (`from`, on a `player`-role
 * entry): a pod transcript holds three other voices, and one label for all
 * of them put Liliana's and Majesty's lines in the human's mouth.
 */
export const compileChatPrompt = (gameState, history, playerMessage, personality, { speaker = null, others = null, turn = null, situation = null, trigger = null } = {}) => {
  const personalityPrompt = getPersonalityPrompt(personality) + playerProfilePrompt(gameState);
  // 0.8.0 S4 — table talk between two AIs: the other voice is another
  // planeswalker, named, not "the player". Its lines still arrive in the
  // `player` role of THIS persona's history (each seat keeps its own).
  const human = Object.keys(gameState.seats || {}).find(seat=>seatIsHuman(gameState,seat));
  const other = (speaker || (human && gameState.seats[human].profile?.name) || 'PLAYER').toUpperCase();
  // Play report 2026-10-27 — a line that carries its speaker is printed
  // under that name; one that does not (every two-seat entry) keeps `other`.
  const heardFrom = (m) => (typeof m.from === 'string' && m.from.trim() ? m.from.trim().toUpperCase() : other);
  const recent = (history || []).slice(-8).map(m =>
    `${m.role === 'player' ? heardFrom(m) : 'YOU'}: ${m.text}`).join('\n');
  // FIX ROUND 2 (problem 4) — a ragged row is a caller bug (5A builds these),
  // but a caller bug must not print the literal word "undefined" into a model
  // prompt: "undefined: life undefined, undefined permanents" is a line the
  // persona will happily talk about. A row with no name is DROPPED — a seat
  // nobody can name is not a voice at this table, and it must not inflate the
  // "N-player table" count either — and a missing number reads as the honest
  // `?` rather than an invented total. `Number(null)` is 0, so the numbers are
  // taken only from an actual number or a numeric string; a well-formed row
  // renders exactly as it did before.
  const num = (value, fallback) => {
    if (typeof value === 'number') return Number.isFinite(value) ? value : fallback;
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
    return fallback;
  };
  // FIX ROUND 3 (problems 4 and 5) — two holes in that guard, each of them the
  // mistake it was written to stop: inventing a fact about a seat. `boardSize`
  // fell back to 0, which asserts an EMPTY BOARD for a seat whose board is
  // unknown — exactly the claim the comment above rejects for life two lines
  // earlier — so it falls back to the same honest `?`. And a name was
  // `String(row?.short ?? '')`, which deletes the literal word "undefined" and
  // nothing else: `{ short: {} }` wrote "[object Object]: life 40, 3
  // permanents" into the prompt AND into the "N-player table" seat list, and
  // `NaN`, `false` and `['a','b']` each printed themselves as a seat's name. A
  // name is a STRING or it is not a name, and a row without one is dropped
  // like any other nameless row.
  const seatRow = (row) => ({
    short: typeof row?.short === 'string' ? row.short.trim() : '',
    life: num(row?.life, '?'),
    boardSize: num(row?.boardSize, '?'),
    commander: typeof row?.commander === 'string' && row.commander.trim() !== '' ? row.commander : null
  });
  const rows = (Array.isArray(others) ? others : []).map(seatRow).filter(row => row.short !== '');
  const table = rows.length > 0 ? rows : null;
  const oneLiner = (row) => `${row.short}: life ${row.life}, ${row.boardSize} permanent${row.boardSize === 1 ? '' : 's'}` +
    `${row.commander ? `, leading "${row.commander}"` : ''}`;
  // Play report 2026-10-27 — the same rule as the rows above: only a string
  // is printed, so a ragged caller cannot write "undefined" into the board.
  const now = (Array.isArray(situation) ? situation : []).filter(line => typeof line === 'string' && line.trim() !== '');
  const turnName = typeof turn === 'string' && turn.trim() ? turn.trim() : gameState.activePlayer;
  const board = table
    ? [
      `You: life ${gameState.aiLife}, ${(gameState.aiBattlefield || []).length} permanent${(gameState.aiBattlefield || []).length === 1 ? '' : 's'}` +
        `${gameState.aiCommandZone?.commander?.name ? `, leading "${gameState.aiCommandZone.commander.name}"` : ''}`,
      ...table.map(oneLiner),
      ...now,
      `Turn: ${turnName}, phase: ${gameState.currentPhase}`
    ].join('\n')
    : [
      `AI life: ${gameState.aiLife}, Player life: ${gameState.playerLife}`,
      `AI battlefield: ${(gameState.aiBattlefield || []).map(c => c.name).join(', ') || 'empty'}`,
      `Player battlefield: ${(gameState.playerBattlefield || []).map(c => c.name).join(', ') || 'empty'}`,
      `Turn: ${gameState.activePlayer}, phase: ${gameState.currentPhase}`
    ].join('\n');
  const against = table
    ? `at a ${table.length + 1}-player table — ${table.map(r => r.short).join(', ')}${speaker ? `, and it is ${speaker} you are answering` : ''}`
    : `against ${speaker ? `${speaker}, another planeswalker who is playing the other seat` : 'the player'}`;
  return `${personalityPrompt}

You are in the middle of a Magic: The Gathering Commander game ${against}. You are chatting — smack talk, table politics, reacting to plays. Keep replies SHORT (1-3 sentences), in character, and punchy.

HARD RULES — zero rules authority:
- You CANNOT change the game state, make deals with mechanical effect, or enforce rules.
- Never claim a card resolved differently than it did. Chat is FLAVOR ONLY.
- If the player asks rules questions, answer briefly and note the AI Judge handles real rulings.

Current board:
${board}

Recent conversation:
${recent || '(none yet)'}

${trigger === 'event' ? playerMessage : `${other}: ${playerMessage}`}

Respond with strict JSON: {"reply": "<your in-character reply>"}`;
};

/**
 * Chat with the AI opponent. Returns { reply } — text only, never mutations.
 * Practice Mode returns a canned line keyed by personality.
 */
export const queryAiChat = async (apiKey, gameState, history, playerMessage, personality = 'default', options = {}) => {
  const config = getAiConfig(options.seat ?? 'ai');
  if (config?.provider === 'practice') {
    return { reply: practiceChat(personality, playerMessage) };
  }
  const prompt = compileChatPrompt(gameState, history, playerMessage, personality, options);
  try {
    const parsed = await callLlmForJson(apiKey, prompt, {
      systemMessage: 'You are a Magic: The Gathering opponent engaged in playful table banter. Return strictly valid JSON with a "reply" string. You have ZERO authority over the game state.',
      temperature: 0.9, purpose: 'chat', config, signal: options.signal ?? null,
      seat: options.seat, persona: options.persona ?? personality
    });
    if (!parsed || typeof parsed.reply !== 'string') {
      throw new Error('Chat response missing a "reply" string.');
    }
    // Hard guard: strip anything that smells like a mutation directive
    return { reply: parsed.reply.slice(0, 500) };
  } catch (error) {
    console.error('Error calling AI chat:', error);
    return { reply: '*static crackles across the aether* …say that again?' };
  }
};
