import {playerCountersOf} from '../engine/playerCounters';
import {landFaceForPlay, modalFaceCard} from '../engine/modalFaces';
import {transformFace,flipFace} from '../engine/transform';
import {sharedExileKey} from '../engine/sharedExileShape';
import {annihilatorCount,annihilatorDefender,grantedAnnihilatorAbility} from '../engine/annihilator';
// Scenarios (0.4.2 Y2a) — author a board state instead of playing to it.
//
// A named scenario is a small JSON document describing a game state by CARD NAME.
// `loadScenario` turns it into a real `gameState`, which the same code path
// 0.4.1 uses for resume then hands straight to `Tabletop`.
// Exact captures instead store the complete versioned engine state, including
// pending decisions and stack snapshots. Their separate loader preserves IDs
// and data without fetching names, rebuilding cards, or running game events.
//
// Why it exists: reaching the board state a bug lives in used to take 6–10
// steps of clicking and synthetic-state injection, and the injected state was
// hand-written — which meant hand-written oracle text (the exact thing §6 of
// PROJECT_STATE warns against, because a fixture written from memory
// reproduces the assumption rather than the card) and hand-written
// instanceIds (which collided, and spewed React key errors for a whole
// session). Both are designed out here:
//
//   - every card is resolved by NAME through `fetchCardDetails`, the same
//     cache → Scryfall → cardDatabase path the real deck importer uses. A
//     scenario file never contains oracle text, so it cannot contain WRONG
//     oracle text, and CR rule-12's two templatings stay somebody else's
//     problem.
//   - the loader mints every `instanceId` itself and stamps `owner`
//     (architecture rule 8: owner is stamped, never inferred). Ids in the
//     spec, if any, are ignored.
//
// The format, with everything optional except `name`:
//
//   {
//     "name": "combat-priority-deadlock",
//     "note": "why this scenario exists",
//     "turn": 5,
//     "phase": "declareAttackers",
//     "activePlayer": "ai",
//     "priority": "ai",
//     "passedInSuccession": 0,
//     "player": {
//       "life": 40,
//       "commander": "Lathril, Blade of the Elves",
//       "mana": { "G": 2 },
//       "hand": ["Swords to Plowshares"],
//       "battlefield": [
//         "Grizzly Bears",
//         { "name": "Llanowar Elves", "tapped": true },
//         { "name": "Serra Angel", "attacking": true, "counters": 2 },
//         { "name": "Zombie", "isToken": true }
//       ],
//       "graveyard": [], "exile": [], "library": ["Forest", "Island"]
//     },
//     "ai": { ... same shape ... },
//     "stack": [
//       { "card": "Lightning Greaves", "controller": "ai" },
//       { "card": "Counterspell", "controller": "player", "target": "Grizzly Bears" },
//       { "card": "Combustible Gearhulk", "controller": "ai", "etbTrigger": true }
//     ]
//   }
//
// `etbTrigger: true` builds the entry as that card's enters trigger (the
// events.js buildStackItem shape), so trigger-rung scenarios can start with
// an AI-controlled trigger already waiting.
//
// A POD (the four-seat series, step 1C) is the same document with a `seats`
// list naming the extra seats, and one optional section per extra seat:
//
//   {
//     "seats": [
//       { "id": "ai2", "personaId": "liliana" },
//       { "id": "ai3", "personaId": "chandra", "eliminated": { "reason": "life", "turn": 9 } }
//     ],
//     "firstSeat": "ai2",          // who took the first turn; default "player"
//     "ai2": { ... same shape as "player" / "ai" ... },
//     ...
//   }
//
// The two default seats are always present; `seats` adds to them (an entry for
// `player` or `ai` overrides that seat's record — `{ "id": "player", "kind":
// "ai" }` seats an AI in the human's chair). A seat with no section has empty
// zones and 40 life (or the `life` on its seat entry). `turnOrder` may be
// given outright (every seat exactly once) — it is what a capture writes —
// otherwise it is the seats in the order above, rotated so `firstSeat` leads.
// A spec with no `seats` list mints EXACTLY the two-seat state it always has:
// no `turnOrder`, no `seats` (the seatless defaults of engine/seats.js).
//
// The card mod `attacking` is `true` or a seat id. A seat id stamps
// `attackingPlayer` — the defender that creature attacks (CR 508.1b; in a pod
// every attacker names one). In a pod spec a bare `true` is read as attacking
// the first live opponent in turn order, with a warning; in a two-seat spec
// nothing is stamped, because the sole opponent IS the defender (§0.4 M10 —
// no two-seat scenario, save or capture ever needs the stamp).

import { fetchCardDetails } from './scryfall';
import { generateInstanceId, createEmptyManaPool } from './gameEngine';
import { STEPS, normalizeStep, turnOrdinal } from '../engine/phases';
import { asEntersChoice, defaultAsEntersAnswer, withAsEntersChoice, chosenValueOf } from '../engine/asEnters';
import { withStartingDefense, protectorOf } from '../engine/battles';
import { withStartingLoyalty } from '../engine/planeswalkers';
import { compileAbilities } from '../engine/abilities';
import { stripEpicFromCard } from '../engine/epic';
import { triggerEventsOf } from '../engine/abilityTriggers';
import {captureState,isStateCapture,loadStateCapture} from './stateCapture';
import {
  DEFAULT_ORDER, DEFAULT_SEATS, isSeatId, seatsOf, seatOf, isEliminated, opponentsOf,
  zoneKey, allOf, findPermanent, labelFor
} from '../engine/seats';

/** Is this a pod spec — one that names extra seats? */
const isPodSpec = (spec) => Array.isArray(spec?.seats);

/**
 * The seats a spec describes: the default two, then every extra seat its
 * `seats` list names, in that order. Ids that are not seat ids, and repeats,
 * are dropped (the loader warns about them once, in `seatRecordsOf`).
 */
const sidesOf = (spec) => [
  ...DEFAULT_ORDER,
  ...(isPodSpec(spec) ? spec.seats : [])
    .map(s => s?.id)
    .filter((id, i, ids) => isSeatId(id) && !DEFAULT_ORDER.includes(id) && ids.indexOf(id) === i)
];

/** A zone entry is either a bare name or `{ name, ...modifiers }`. */
const entryName = (entry) => (typeof entry === 'string' ? entry : entry?.name);
const entryMods = (entry) => (typeof entry === 'string' ? {} : { ...entry, name: undefined });

/**
 * Every distinct card name a scenario mentions, so they can be fetched once
 * and in parallel rather than per-zone. Scryfall is rate-limited and
 * `fetchCardDetails` caches in localStorage, so a repeat load is free.
 */
const namesIn = (spec, sides) => {
  const names = new Set();
  const add = (n) => { if (n) names.add(n); };
  sides.forEach(side => {
    const s = spec[side] || {};
    ['hand', 'battlefield', 'graveyard', 'exile', 'library'].forEach(zone =>
      (s[zone] || []).forEach(e => add(entryName(e))));
    add(s.commander);
    add(s.background);
  });
  (spec.stack || []).forEach(item => add(item?.card));
  (spec.epicSpells || []).forEach(record => add(record?.card));
  return [...names];
};

/**
 * Build one card instance. `owner` is stamped here and nowhere else, and the
 * instanceId is always minted — a scenario that supplies one is ignored,
 * because two entries sharing an id is a React key collision that looks like
 * a rendering bug three hours later.
 */
import { bestowCard } from '../engine/bestow';
import { withPile } from '../engine/mutate';
import { faceDownObject } from '../engine/faceDown';
import { applyEarthbend } from '../engine/earthbend';
import { imprintKey } from '../engine/imprint';
import { imprintHandKey } from '../engine/imprint';
import {archiveKey} from '../engine/sacrificeArchiveShape';
import {classLevelOf,isClass,migrateClassCard} from '../engine/classLevels';
import {abilityLossKey} from '../engine/grantedTriggers';
import {combatHitFacts} from '../engine/prowl';
import {syncPrepared} from '../engine/prepare';
import {craftStamp} from '../engine/craft';

const COPY_CHARACTERISTICS = ['name', 'typeLine', 'manaCost', 'cmc', 'power', 'toughness', 'loyalty', 'rulesText', 'keywords', 'color', 'colors', 'copyAddedAbilities', 'cardFaces', 'layout'];
const copyCharacteristics = card => Object.fromEntries(COPY_CHARACTERISTICS.filter(k => card[k] !== undefined).map(k => [k, card[k]]));
const mintCard = (data, owner, mods = {}) => {
  // EDHREC cluster 129 — a nonland back face (Harnfel on the battlefield) too.
  const faceData=mods.modalFaceIndex!==undefined?(landFaceForPlay(data,mods.modalFaceIndex)||modalFaceCard(data,mods.modalFaceIndex)):null;
  // EDHREC cluster 541 — `transformed: true`: a transforming double-faced
  // permanent with its back face up (Temple of Power), as one that has turned over.
  const turned=mods.transformed===true?transformFace(data,1):null;
  // EDHREC cluster 546 — `flipped: true`: a flip card with its other half up (CR 710).
  const flipped=mods.flipped===true?flipFace(data):null;
  const card = {
    ...(faceData||flipped||(turned?{...turned,transformCount:1}:data)),
    ...(mods.isToken && mods.tokenCopy ? copyCharacteristics(mods.tokenCopy) : {}),
    ...(mods.permanentCopy ? {...copyCharacteristics(mods.permanentCopy),copyOriginal:mods.permanentCopy.copyOriginal,
      cloneOf:mods.permanentCopy.cloneOf,printedName:mods.permanentCopy.printedName} : {}),
    instanceId: generateInstanceId(owner),
    owner: isSeatId(mods.owner) ? mods.owner : owner,
    tapped: !!mods.tapped,
    counters: mods.counters ?? 0,
    // A permanent placed by a scenario is assumed to have been there a while.
    // Anything testing summoning sickness says so explicitly.
    summoningSickness: mods.summoningSickness ?? false
  };
  // `attacking: true | '<seatId>'` — the seat-id half is stamped by the loader
  // once the table's seats are known (the defender pass in `loadScenario`);
  // here the creature is simply an attacker either way.
  if (mods.attacking) card.attacking = true;
  // EDHREC cluster 121 — the band an attacker is in, for the rest of combat.
  if (mods.attacking && typeof mods.bandId === 'string' && mods.bandId) card.bandId = mods.bandId;
  if(mods.wasBlocked)card.blockedBy=['departed_blocker'];
  if (mods.blocking) card.blocking = mods.blocking;
  if (Number(mods.damageMarked) > 0) card.damageMarked = Number(mods.damageMarked);
  if (mods.damageDeathtouch) card.damageDeathtouch = true;
  if(isClass(card))Object.assign(card,migrateClassCard({...card,
    ...(mods.classLevel!==undefined?{classLevel:mods.classLevel}:{})}));
  if(isClass(card))card.classLevel=classLevelOf(card);
  if (mods.activationLimits) card.activationLimits={...mods.activationLimits};
  if(Number.isSafeInteger(mods.mustBlockThisTurn)&&mods.mustBlockThisTurn>0)card.mustBlockThisTurn=mods.mustBlockThisTurn;
  if (mods.graveyardObjectId) card.graveyardObjectId=mods.graveyardObjectId;
  // EDHREC cluster 133 — a granted flashback, keyed to that graveyard object.
  if (mods.flashbackGrant && isSeatId(mods.flashbackGrant.by)) card.flashbackGrant={...mods.flashbackGrant};
  if (Number.isSafeInteger(mods.graveyardFromBattlefieldTurn)) card.graveyardFromBattlefieldTurn=mods.graveyardFromBattlefieldTurn;
  if (isSeatId(mods.suspendHaste?.controller)) card.suspendHaste={controller:mods.suspendHaste.controller};
  // EDHREC cluster 269 — a harnessed Infinity Stone keeps its ∞ abilities.
  if (mods.harnessed === true) card.harnessed = true;
  // EDHREC cluster 380 — a prepared creature; its copy is the state-based pass's (engine/prepare.js).
  if (mods.prepared === true) { card.prepared = true; card.preparedSerial = Number.isSafeInteger(mods.preparedSerial) && mods.preparedSerial > 0 ? mods.preparedSerial : 1; }
  // EDHREC cluster 131 — the Ring-bearer stamp.
  if (isSeatId(mods.ringBearer?.controller)) card.ringBearer={controller:mods.ringBearer.controller};
  if (mods.postControlLockGrants) card.postControlLockGrants=mods.postControlLockGrants;
  if (mods.tempTriggeredAbilities) card.tempTriggeredAbilities=mods.tempTriggeredAbilities;
  if (mods.tempActivatedAbilities) card.tempActivatedAbilities=mods.tempActivatedAbilities;
  if (mods.tempKeywordGrants) card.tempKeywordGrants=mods.tempKeywordGrants;
  if (mods.tempGrants) {card.tempGrants=mods.tempGrants;for(const flag of mods.tempGrants)card[flag]=true;}
  // EDHREC cluster 110 — a grant that lasts until its controller's next turn.
  if (Array.isArray(mods.nextTurnGrants)) card.nextTurnGrants=mods.nextTurnGrants.map(g=>({...g}));
  if (mods.tempProtection) card.tempProtection=mods.tempProtection;
  if (mods.enteredAt!==undefined) card.enteredAt=mods.enteredAt;
  if (mods.enteredTurn!==undefined) card.enteredTurn=mods.enteredTurn;
  if (mods.controlledSinceUpkeep!==undefined) card.controlledSinceUpkeep=mods.controlledSinceUpkeep;
  if (mods.attachedAt!==undefined) card.attachedAt=mods.attachedAt;
  if (mods.combatDamageToPlayers?.length) card.scenarioCombatDamage=mods.combatDamageToPlayers;
  // 0.5.0 B3 — an as-enters choice (CR 614.12) is part of the BOARD, not of
  // the card, so a scenario has to be able to state it. The loader mints
  // straight onto the battlefield and never goes through enterBattlefield, so
  // without this a Cavern of Souls loaded by a scenario has no chosen type and
  // its restricted mana can pay for nothing at all.
  if (mods.chosenType) card.chosenType = mods.chosenType;
  if (mods.chosenColor) card.chosenColor = mods.chosenColor;
  // EDHREC — the imprinted card's colours and name (Chrome Mox), stamped as it was exiled.
  if (Array.isArray(mods.imprintedColors)) card.imprintedColors = [...mods.imprintedColors];
  if (mods.imprintedName) card.imprintedName = mods.imprintedName;
  if (mods.chosenPlayer) card.chosenPlayer = mods.chosenPlayer;
  // EDHREC cluster 544 — a battle's protector and its defeat (engine/battles.js).
  if (isSeatId(mods.protector)) card.protector = mods.protector;
  if (mods.defeated) card.defeated = true;
  if (isSeatId(mods.attachedToPlayer)) card.attachedToPlayer = mods.attachedToPlayer;
  if (mods.unearthed?.id) card.unearthed={...mods.unearthed};
  // EDHREC cluster 555 — From the Catacombs' exile replacement.
  if (mods.leavesToExile && typeof mods.leavesToExile === 'object') card.leavesToExile={ sourceName: String(mods.leavesToExile.sourceName || '') };
  if (mods.putHaste) card.putHaste=true;
  if (typeof mods.putId==='string') card.putId=mods.putId;
  // EDHREC cluster 119 — the warped object's id, which its end-step exile names.
  if (typeof mods.warpId==='string') card.warpId=mods.warpId;
  // EDHREC cluster 218 — a blitzed creature: haste, the death draw and its record key.
  if (typeof mods.blitzId==='string') Object.assign(card,{blitzId:mods.blitzId,blitzHaste:true,blitzDraw:true});
  // EDHREC cluster 61 — the turn's attack tally and attacked seats (Moraug,
  // Port Razer) and the exert stamps (Combat Celebrant).
  if (mods.attacksThisTurn) card.attacksThisTurn = mods.attacksThisTurn;
  if (Array.isArray(mods.attackedSeatsThisTurn)) card.attackedSeatsThisTurn = [...mods.attackedSeatsThisTurn];
  if (Array.isArray(mods.attackedPlayersThisTurn)) card.attackedPlayersThisTurn = [...mods.attackedPlayersThisTurn];
  if (mods.exertedThisTurn) card.exertedThisTurn = true;
  if (mods.mustAttackThisTurn) card.mustAttackThisTurn = true;
  if (typeof mods.mustAttackSeat === 'string') card.mustAttackSeat = mods.mustAttackSeat;   // EDHREC cluster 218 — encore
  if (mods.skipNextUntap) card.skipNextUntap = true;
  if (mods.sagaEnteredTurn) card.sagaEnteredTurn={...mods.sagaEnteredTurn};
  if (mods.chosenCardName) card.chosenCardName = mods.chosenCardName;
  if (mods.chosenMode) card.chosenMode = mods.chosenMode;   // 0.6.5 K2
  if (mods.isCommander) card.isCommander = true;
  // 0.7.13 — token-ness is board state the same way the as-enters choice above
  // is, and for the same reason: a scenario about tokens cannot exist without
  // it. Tokens are minted by CREATE_TOKEN and never named in a decklist, so
  // before this the loader could not put one on a battlefield at all — which
  // made the token-stack view (services/stackPermanents.js) unreachable from a
  // scenario and therefore unverifiable in the running app.
  if (mods.isToken) card.isToken = true;
  if (mods.permanentKeywords?.length) card.permanentKeywords = [...mods.permanentKeywords];
  if (mods.permanentAddedTypes?.length) card.permanentAddedTypes = [...mods.permanentAddedTypes];
  if (mods.permanentAddedColors?.length) card.permanentAddedColors = [...mods.permanentAddedColors];
  // 0.7.2 — an impulse window (E12a/G1) is board state the same way an
  // as-enters choice is: the stamp lives on the card, and a scenario about
  // "castable from exile" cannot exist without it. Copied, not referenced,
  // so two scenario cards never share one stamp object. Taken verbatim, like
  // every other zone here: the loader trusts its author, so a hand-written
  // stamp can state a window the engine itself would never grant (EXILE_TOP
  // enforces maxMv/includeLands only at stamp TIME) — that is the authoring
  // freedom, not a leak.
  if (mods.castPermission) card.castPermission = { ...mods.castPermission };
  if (Array.isArray(mods.goads)) card.goads = mods.goads.map(g => ({ ...g }));
  if (Array.isArray(mods.detains)) card.detains = mods.detains.map(d => ({ ...d }));
  if (Array.isArray(mods.cantAttackSeats)) card.cantAttackSeats = [...mods.cantAttackSeats];
  // EDHREC cluster 111 — Promise of Loyalty's counter-tied attack lock.
  if (Array.isArray(mods.counterAttackLocks)) card.counterAttackLocks = mods.counterAttackLocks.map(l => ({ ...l }));
  // EDHREC cluster 209 — a face-down permanent, stated by how it got that way
  // ("morph", "megamorph", "disguise", "manifest", "cloak"); named by its front.
  if (FACE_DOWN_WAYS.includes(mods.faceDown)) return faceDownObject(card, mods.faceDown);
  // EDHREC cluster 212 — a face-down card in exile (foretold, Necropotence's).
  if (mods.faceDown === true) card.faceDown = true;
  // EDHREC cluster 215 — the monstrous designation.
  if (mods.monstrous) card.monstrous = true;
  if (mods.gainedSuspend) card.gainedSuspend = true;
  // EDHREC cluster 216 — an earthbent land, with how many returns it carries.
  if (mods.earthbent) { const bent = applyEarthbend(card, 0); return { ...bent, earthbentOf: { ...bent.earthbentOf, returns: Number(mods.earthbent) || 1 } }; }
  // EDHREC cluster 258 — an awakened land (no return; its Elemental subtype).
  if (mods.awakened) return applyEarthbend(card, 0, { returns: 0, subtypes: ['Elemental'], awaken: true });
  // EDHREC cluster 543 — an artifact that became a creature for good (its added subtypes and set stats).
  if (mods.animated) { const animated = { subtypes: Array.isArray(mods.animated.subtypes) ? mods.animated.subtypes : [], stats: Array.isArray(mods.animated.stats) ? mods.animated.stats.map(Number) : null };
    return applyEarthbend(card, 0, { returns: 0, subtypes: animated.subtypes, awaken: true, animated }); }
  // EDHREC cluster 551 — a merged permanent: its cards, the one it began as ('@self') this object.
  if (Array.isArray(mods.mergedCards) && mods.mergedCards.length > 1)
    return withPile(card, mods.mergedCards.map(c => ({ ...c, owner: card.owner, instanceId: c.instanceId === '@self' ? card.instanceId : generateInstanceId(owner) })), mods.mutateCount);
  return mods.bestowed ? bestowCard(card) : card;
};
const FACE_DOWN_WAYS = ['morph', 'megamorph', 'disguise', 'manifest', 'cloak'];

/** Turn a `{ W: 1, G: 2 }` shorthand into a full mana pool. */
const poolFrom = (mana) => ({ ...createEmptyManaPool(), ...(mana || {}) });

/**
 * The seat records of a pod spec: the default two, a fresh AI record for every
 * extra seat, and then whatever `spec.seats` says about each — `kind` (only
 * the `player` seat may be human, and only it may be flipped to an AI),
 * `personaId`, `eliminated`. Never a frozen record: the elimination sweep
 * spreads over these later.
 */
const seatRecordsOf = (spec, sides, warnings) => {
  const records = {};
  sides.forEach(id => {
    records[id] = DEFAULT_SEATS[id] ? { ...DEFAULT_SEATS[id] } : { kind: 'ai', personaId: null };
  });
  spec.seats.forEach(entry => {
    const id = entry?.id;
    if (!isSeatId(id)) {
      warnings.push(`Seat "${id}" is not a seat id (player, ai, ai2, …) — ignored.`);
      return;
    }
    if (id !== 'player' && entry.kind === 'human') {
      warnings.push(`Seat "${id}" cannot be human — the human, when there is one, is always "player". Seated as an AI.`);
    }
    const aiPlayed = entry.kind === 'ai';
    const record = {
      kind: id === 'player' && !aiPlayed ? 'human' : 'ai',
      personaId: entry.personaId || null
    };
    if (entry.eliminated && typeof entry.eliminated === 'object') record.eliminated = { ...entry.eliminated };
    records[id] = record;
  });
  return records;
};

/**
 * Turn order for a pod spec. An explicit `turnOrder` (every seat exactly once)
 * is honoured as written — it is what `toScenario` emits, so a capture
 * reloads to the same seating. Otherwise the seats in spec order. Either way
 * `firstSeat`, when given, rotates the list so that seat leads; with neither
 * `turnOrder` nor `firstSeat`, `player` leads.
 */
const turnOrderOf = (spec, sides, warnings) => {
  let order = null;
  if (Array.isArray(spec.turnOrder)) {
    const valid = spec.turnOrder.length === sides.length &&
      sides.every(s => spec.turnOrder.includes(s)) &&
      new Set(spec.turnOrder).size === spec.turnOrder.length;
    if (valid) order = [...spec.turnOrder];
    else warnings.push(`\`turnOrder\` must name every seat of the spec exactly once (${sides.join(', ')}) — ignored.`);
  }
  const explicit = !!order;
  if (!order) order = [...sides];
  let lead = explicit ? order[0] : 'player';
  if (spec.firstSeat !== undefined) {
    if (sides.includes(spec.firstSeat)) lead = spec.firstSeat;
    else warnings.push(`\`firstSeat\` "${spec.firstSeat}" is not a seat of this scenario — ${labelFor(lead)} leads.`);
  }
  const idx = order.indexOf(lead);
  return idx <= 0 ? order : [...order.slice(idx), ...order.slice(0, idx)];
};

/** The life a seat with no section starts on: its seat entry's `life`, else 40. */
const seatEntryLife = (spec, side) =>
  (isPodSpec(spec) ? spec.seats : []).find(s => s?.id === side)?.life;

// EDHREC cluster 555 — a seat's dungeon record, copied field by field.
const copyDungeons = map => Object.fromEntries(Object.entries(map).filter(([, r]) => r && typeof r === 'object').map(([seat, r]) => [seat, {
  dungeon: r.dungeon || null, room: r.room || null, entry: Number(r.entry) || 0, completed: Array.isArray(r.completed) ? [...r.completed] : [] }]));

/**
 * spec → gameState. Async because card data is resolved through the real
 * Scryfall path; every name in the scenario is fetched once, in parallel.
 *
 * Returns { state, warnings }. A name that cannot be resolved still produces
 * a card (fetchCardDetails falls back to a placeholder) but is reported, so a
 * typo in a scenario surfaces instead of silently becoming a blank card that
 * makes the test look broken.
 */
export const loadScenario = async (spec) => {
  if(isStateCapture(spec))return {...loadStateCapture(spec),exactCapture:true};
  if (!spec || typeof spec !== 'object') {
    throw new Error('Scenario must be an object.');
  }
  const warnings = [];
  const sides = sidesOf(spec);
  const pod = isPodSpec(spec);
  const names = namesIn(spec, sides);
  const resolved = {};
  await Promise.all(names.map(async (n) => {
    const data = await fetchCardDetails(n);
    if (!data || /could not be retrieved|^Unknown$/i.test(data.rulesText || '') && data.typeLine === 'Unknown') {
      warnings.push(`Could not resolve "${n}" — it will be a placeholder card.`);
    }
    resolved[n] = data;
  }));

  const phase = spec.phase==='cleanup'?'cleanup':STEPS.includes(normalizeStep(spec.phase)) ? normalizeStep(spec.phase) : 'main1';
  const activePlayer = sides.includes(spec.activePlayer) ? spec.activePlayer : 'player';

  const state = {
    stack: [],
    ...(spec.entryOrdinal!==undefined?{entryOrdinal:spec.entryOrdinal}:{}),
    ...(spec.upkeepsBegun?{upkeepsBegun:spec.upkeepsBegun}:{}),
    currentPhase: phase,
    activePlayer,
    // 0.7.20 ZC — a scenario that places attackers on the active side has,
    // by construction, already made the declaration (CR 508.1); without the
    // stamp the step would still owe its turn-based action and refuse every
    // instant the scenario was built to test.
    attackersDeclared: (spec[activePlayer]?.battlefield || []).some(entry =>
      entry && typeof entry === 'object' && (entry.attacking === true || isSeatId(entry.attacking))),
    ...(spec.attackersDeclared !== undefined ? { attackersDeclared: !!spec.attackersDeclared } : {}),
    ...(spec.blocksDeclared!==undefined?{blocksDeclared:!!spec.blocksDeclared}:{}),
    ...(spec.blockTriggersFired!==undefined?{blockTriggersFired:!!spec.blockTriggersFired}:{}),
    ...(spec.blocksDeclaredBy?{blocksDeclaredBy:{...spec.blocksDeclaredBy}}:{}),
    // `priority: null` is legal and meaningful (untap grants none, CR 117.5),
    // so only an ABSENT key defaults to the active player.
    priorityPlayer: 'priority' in spec ? spec.priority : activePlayer,
    passedInSuccession: spec.passedInSuccession ?? 0,
    turnNumber: spec.turn ?? 1,
    ...(spec.phaseTriggersFiredFor ? { phaseTriggersFiredFor: spec.phaseTriggersFiredFor } : {}),
    ...(spec.pendingUntapTriggers?.length ? {pendingUntapTriggers:spec.pendingUntapTriggers} : {}),
    ...(spec.emblems?.length ? {emblems:spec.emblems.map(e=>({...e}))} : {}),
    // EDHREC cluster 144 — each seat's opening life ("your starting life total").
    ...(spec.startingLife && typeof spec.startingLife === 'object' ? {startingLife:Object.fromEntries(Object.entries(spec.startingLife)
      .filter(([seat,life])=>isSeatId(seat)&&Number.isSafeInteger(life)&&life>0))} : {}),
    hasPlayedLandThisTurn: !!spec.hasPlayedLandThisTurn,
    landsPlayedThisTurn: spec.landsPlayedThisTurn ?? 0,
    // The four side-keyed trackers `initializeGame` writes, one entry per
    // seat (seeded in the seat loop below). Every reader defaults an absent
    // entry to 0 / {}, so seeding changes no answer; it keeps a loaded board
    // the same shape as a played one.
    commanderDamage: {},
    ...(spec.playerCounters ? {playerCounters:Object.fromEntries(sides.map(side=>[side,playerCountersOf(spec,side)]))} : {}),
    lifeLostThisTurn: {},
    // EDHREC cluster 144 — the life gained this turn (The Gaffer's condition),
    // when the scenario states it.
    ...(spec.lifeGainedThisTurn && typeof spec.lifeGainedThisTurn === 'object' ? { lifeGainedThisTurn: {} } : {}),
    ...(spec.creatureDiedThisTurn?{creatureDiedThisTurn:true}:{}),
    ...(Number(spec.creaturesDiedThisTurn)>0?{creaturesDiedThisTurn:Number(spec.creaturesDiedThisTurn)}:{}),
    ...(spec.permanentsToGraveyardThisTurn&&typeof spec.permanentsToGraveyardThisTurn==='object'?{permanentsToGraveyardThisTurn:{...spec.permanentsToGraveyardThisTurn}}:{}),
    damageToPlayersThisTurn: {},
    spellsCastThisTurn: {},
    // EDHREC cluster 65 — the seats' casts by name this game (Approach of the Second Sun).
    ...(spec.spellsCastThisGame && typeof spec.spellsCastThisGame === 'object' ? { spellsCastThisGame: JSON.parse(JSON.stringify(spec.spellsCastThisGame)) } : {}),
    // EDHREC cluster 66 — the seats with no maximum hand size for the rest of the game (Sea Gate Restoration).
    ...(spec.noMaximumHandSize && typeof spec.noMaximumHandSize === 'object' ? { noMaximumHandSize: Object.fromEntries(Object.entries(spec.noMaximumHandSize).filter(([, v]) => v === true)) } : {}),
    // EDHREC — the turn's tokens and attackers, stated by a scenario about
    // an "activate only if" ability (Idol of Oblivion, Minas Tirith).
    tokensCreatedThisTurn: { ...(spec.tokensCreatedThisTurn || {}) },
    attackedWithThisTurn: { ...(spec.attackedWithThisTurn || {}) },
    ...(Array.isArray(spec.attackedCreatureRefsThisTurn)?{attackedCreatureRefsThisTurn:spec.attackedCreatureRefsThisTurn}:{}),
    // EDHREC cluster 61 — the additional combat phase's turn records.
    ...(spec.extraCombats?.length ? { extraCombats: spec.extraCombats.map(r => ({ ...r })) } : {}),
    ...(spec.phaseQueue?.length ? { phaseQueue: [...spec.phaseQueue] } : {}),
    ...(spec.combatOrdinal ? { combatOrdinal: spec.combatOrdinal } : {}),
    ...(spec.pendingCombatUntap ? { pendingCombatUntap: { ...spec.pendingCombatUntap } } : {}),
    // EDHREC cluster 542 — the additional beginning phases and upkeep steps,
    // and the rules of an additional combat (waiting, or in progress).
    ...(spec.pendingCombatRules ? { pendingCombatRules: JSON.parse(JSON.stringify(spec.pendingCombatRules)) } : {}),
    ...(spec.combatRules ? { combatRules: JSON.parse(JSON.stringify(spec.combatRules)) } : {}),
    ...(spec.extraPhases?.length ? { extraPhases: spec.extraPhases.map(r => ({ ...r })) } : {}),
    ...(spec.beginningOrdinal > 1 ? { beginningOrdinal: spec.beginningOrdinal } : {}),
    ...(spec.upkeepOrdinal > 1 ? { upkeepOrdinal: spec.upkeepOrdinal } : {}),
    // EDHREC cluster 122 — the waiting extra turns and the one in progress.
    ...(spec.extraTurns?.length ? { extraTurns: spec.extraTurns.map(r => ({ ...r })) } : {}),
    ...(spec.currentExtraTurn ? { currentExtraTurn: { ...spec.currentExtraTurn } } : {}),
    // EDHREC — the turn's flash permission and cast locks, only when a
    // scenario states them (Borne Upon a Wind, Silence); absent otherwise,
    // as on a played board before either resolves.
    ...(spec.flashThisTurn ? { flashThisTurn: { ...spec.flashThisTurn } } : {}),
    ...(spec.castLockThisTurn?.length ? { castLockThisTurn: spec.castLockThisTurn.map(r => ({ ...r })) } : {}),
    // EDHREC cluster 155 — Single Combat's lock until the end of a seat's next turn.
    ...(spec.castLocksUntil?.length ? { castLocksUntil: spec.castLocksUntil.map(({ seat, types, since, source }) => ({ seat, types: [...(types || [])], since, source })) } : {}),
    gameOver: null,
    ...(spec.monarch ? { monarch: spec.monarch } : {}),
    ...(spec.cityBlessing ? {cityBlessing:{...spec.cityBlessing}} : {}),
    // EDHREC cluster 553 — a seat's enduring story (engine/storied.js).
    ...(spec.enduringStory ? {enduringStory:{...spec.enduringStory}} : {}),
    // EDHREC cluster 555 — the initiative and each seat's dungeon (engine/venture.js).
    ...(spec.initiative ? { initiative: spec.initiative } : {}),
    ...(spec.dungeons && typeof spec.dungeons === 'object' ? { dungeons: copyDungeons(spec.dungeons) } : {}),
    ...(spec.venturesThisTurn && typeof spec.venturesThisTurn === 'object' ? { venturesThisTurn: Object.fromEntries(
      Object.entries(spec.venturesThisTurn).filter(([seat, n]) => isSeatId(seat) && Number.isSafeInteger(n) && n > 0)) } : {}),
    // EDHREC cluster 534 — day or night (CR 730), the previous turn's casts
    // per seat, and a day/night change the upkeep has yet to raise.
    ...(spec.dayNight === 'day' || spec.dayNight === 'night' ? { dayNight: spec.dayNight } : {}),
    ...(spec.spellsCastLastTurn && typeof spec.spellsCastLastTurn === 'object' ? { spellsCastLastTurn: Object.fromEntries(Object.entries(spec.spellsCastLastTurn)
      .filter(([seat, n]) => isSeatId(seat) && Number.isSafeInteger(n) && n >= 0)) } : {}),
    ...(spec.dayNightTurned ? { dayNightTurned: { changed: !!spec.dayNightTurned.changed, transformed: [...(spec.dayNightTurned.transformed || [])] } } : {}),
    // EDHREC cluster 541 — the turn's noncombat damage by source colour per
    // seat (Temple of Power) and the seats that descended (Brass's Tunnel-Grinder).
    ...(spec.noncombatDamageByColorThisTurn && typeof spec.noncombatDamageByColorThisTurn === 'object' ? { noncombatDamageByColorThisTurn: Object.fromEntries(
      Object.entries(spec.noncombatDamageByColorThisTurn).filter(([seat, by]) => isSeatId(seat) && by && typeof by === 'object').map(([seat, by]) => [seat, { ...by }])) } : {}),
    ...(spec.descendedThisTurn && typeof spec.descendedThisTurn === 'object' ? { descendedThisTurn: Object.fromEntries(
      Object.entries(spec.descendedThisTurn).filter(([seat, v]) => isSeatId(seat) && v === true)) } : {}),
    ...(spec.delayedMana?.length ? { delayedMana: spec.delayedMana.map(r => ({ ...r })) } : {}),
    // Load straight into play. The phase automation halts entirely while
    // `mulliganPhase` is true, which from outside looks exactly like a hang —
    // a scenario opts into setup only when it explicitly requests mulligans.
    mulliganPhase: !!spec.mulligans,
    logHistory: [`Scenario "${spec.name || 'unnamed'}" loaded.`]
  };

  // A pod carries its seating in state; a two-section spec carries nothing,
  // so `seatsOf(state)` reads the seatless default and every stored two-seat
  // fixture, save and capture keeps its shape.
  if (pod) {
    state.turnOrder = turnOrderOf(spec, sides, warnings);
    state.seats = seatRecordsOf(spec, sides, warnings);
  }

  sides.forEach(side => {
    const s = spec[side] || {};
    const zone = (key) => (s[key] || []).map(e => mintCard(resolved[entryName(e)], side, entryMods(e)));

    state[zoneKey(side, 'Hand')] = zone('hand');
    state[zoneKey(side, 'Battlefield')] = zone('battlefield');
    state[zoneKey(side, 'Graveyard')] = zone('graveyard');
    state[zoneKey(side, 'Exile')] = zone('exile');
    state[zoneKey(side, 'Library')] = zone('library');
    state[zoneKey(side, 'Life')] = s.life ?? seatEntryLife(spec, side) ?? 40;
    state[zoneKey(side, 'ManaPool')] = poolFrom(s.mana);
    state[zoneKey(side, 'CommandZone')] = {
      commander: s.commander
        ? mintCard(resolved[s.commander], side, { isCommander: true, summoningSickness: true })
        : null,
      taxCount: s.commanderTax ?? 0,
      inZone: s.commanderInZone ?? true,
      ...(s.background ? {additional:[{
        commander: mintCard(resolved[s.background], side, {isCommander:true,summoningSickness:true}),
        taxCount:s.backgroundTax ?? 0,inZone:s.backgroundInZone ?? true
      }]} : {})
    };
    state[zoneKey(side, 'DeckedOut')] = false;
    state[zoneKey(side, 'MulliganCount')] = spec.mulligans ? (s.mulliganCount || 0) : 0;
    state[zoneKey(side, 'MulliganState')] = spec.mulligans ? (s.mulliganState || 'deciding') : 'kept';
    state.commanderDamage[side] = {};
    state.lifeLostThisTurn[side] = spec.lifeLostThisTurn?.[side] || 0;
    if (state.lifeGainedThisTurn) state.lifeGainedThisTurn[side] = spec.lifeGainedThisTurn?.[side] || 0;
    state.damageToPlayersThisTurn[side] = 0;
    state.spellsCastThisTurn[side] = { all: 0, noncreature: 0 };
  });

  // The defending player, per attacker (the four-seat series, step 1C). A
  // seat id in `attacking` is the defender that creature attacks; in a pod a
  // bare `true` defaults to the first LIVE opponent in turn order — with a
  // warning, because in a pod "attacking" without "whom" is an authoring gap,
  // not a rule. A two-section spec stamps nothing: the sole opponent is the
  // defender by construction (§0.4 M10), and every y2 round-trip pin stays
  // byte-identical.
  sides.forEach(side => {
    const field = state[zoneKey(side, 'Battlefield')];
    (spec[side]?.battlefield || []).forEach((entry, i) => {
      const wanted = entryMods(entry).attacking;
      const card = field[i];
      if (!wanted || !card) return;
      if (isSeatId(wanted)) {
        if (wanted !== side && sides.includes(wanted)) { card.attackingPlayer = wanted; return; }
        warnings.push(`"${card.name}" attacks "${wanted}", which is ${wanted === side ? 'its own seat' : 'not a seat of this scenario'} — ` +
          (pod ? 'read as attacking the first live opponent in turn order.' : 'the stamp is dropped.'));
      }
      if (!pod) return;
      const defender = opponentsOf(state, side)[0];
      if (!defender) return;
      card.attackingPlayer = defender;
      if (wanted === true) {
        warnings.push(`"${card.name}" attacks with no defending player named — read as attacking ${labelFor(defender)} (write \`"attacking": "${defender}"\` to say whom).`);
      }
    });
  });

  // The stack is built last so `target` can be resolved against the minted
  // battlefield ids — a scenario refers to targets by NAME, like everything
  // else, and never by an id it would have had to invent.
  const findByName = (name) => allOf(state, 'Battlefield')
    .find(c => c.name === name || c.name?.toLowerCase() === String(name).toLowerCase());

  // Combat references use minted battlefield IDs after reload, just like blocks.
  sides.forEach(side => (spec[side]?.battlefield || []).forEach((entry,index) => {
    const ref=entryMods(entry).attackingWalkerRef,attacker=state[zoneKey(side,'Battlefield')][index];
    if(!ref || !attacker?.attacking)return;
    const field=state[zoneKey(ref.seat,'Battlefield')] || [];
    const hit=Number.isInteger(ref.index)?field[ref.index]:field.find(c=>c.name===ref.name);
    attacker.attackingWalkerId=hit?.name===ref.name && /planeswalker|battle/i.test(hit.typeLine||'')
      ? hit.instanceId : generateInstanceId('departed_walker');
  }));

  // 0.6.0 E6 — attachments, by NAME like blocks: `attachedToName` on an aura
  // or equipment entry resolves to the SAME side's minted id, so a scenario
  // can state "Aqueous Form on Grizzly Bears" and the statics scan sees it.
  sides.forEach(side => {
    const fieldKey = zoneKey(side, 'Battlefield');
    const entries = (spec[side]?.battlefield || []);
    entries.forEach((entry, i) => {
      const hostName = entryMods(entry).attachedToName;
      if (!hostName) return;
      const hostSeat = entryMods(entry).attachedToSeat || side;
      const host = (state[zoneKey(hostSeat, 'Battlefield')] || []).find(c =>
        c.name?.toLowerCase() === String(hostName).toLowerCase());
      if (host) state[fieldKey][i] = { ...state[fieldKey][i], attachedTo: host.instanceId, attachedToName: host.name };
    });
    // EDHREC — a reanimation Aura (Animate Dead) waiting on its entry trigger is
    // attached to a GRAVEYARD card, named by seat, index and name like the
    // imprint links; the trigger returns that card when it resolves.
    entries.forEach((entry, i) => {
      const link = entryMods(entry).graveyardAttachment;
      if (!link || !sides.includes(link.seat)) return;
      const target = (state[zoneKey(link.seat, 'Graveyard')] || [])[link.index];
      if (!target || target.name !== link.name || !state[fieldKey][i]) return;
      state[fieldKey][i] = { ...state[fieldKey][i], attachedToGraveyardCardId: target.instanceId, attachedToName: target.name };
    });
  });

  for (const record of spec.delayedDepartures || []) {
    if (!sides.includes(record.controller)) continue;
    // EDHREC cluster 62 — Eerie Interlude's card waits in an exile pile.
    const candidate = record.action==='return'?(state[zoneKey(record.controller,'Graveyard')]||[])[record.graveyardIndex]:
      record.action==='returnFromExile'?(state[zoneKey(record.exileSeat, 'Exile')] || [])[record.exileIndex]:
      (state[zoneKey(record.battlefieldSeat, 'Battlefield')] || [])[record.battlefieldIndex];
    state.delayedDepartures = [...(state.delayedDepartures || []), {
      controller: record.controller, cardId: candidate?.name === record.card ? candidate.instanceId : null,
      sourceName: record.sourceName, action: record.action, after: record.after,
      ...(record.unearthId?{unearthId:record.unearthId}:{}),
      ...(record.dashId?{dashId:record.dashId,enteredAt:candidate?.enteredAt??null}:{}),
      ...(record.blitzId?{blitzId:record.blitzId,enteredAt:candidate?.enteredAt??null}:{}),
      ...(record.putId?{putId:record.putId,enteredAt:candidate?.enteredAt??null}:{}),
      ...(record.warpId?{warpId:record.warpId,enteredAt:candidate?.enteredAt??null}:{}),
      // EDHREC cluster 64 — the upkeep exile keeps its step, its turn and the object's entry.
      ...(record.at?{at:record.at}:{}), ...(Number.isSafeInteger(record.since)?{since:record.since}:{}),
      ...(record.at==='upkeep'||record.at==='endCombat'?{enteredAt:candidate?.enteredAt??null}:{}),
      ...(Number.isSafeInteger(record.turn)?{turn:record.turn}:{}),
      ...(record.action==='return'?{graveyardObjectId:record.graveyardObjectId}:{}),
      ...(record.action==='returnFromExile'&&record.owner?{owner:record.owner}:{})
    }];
  }

  // Linked exile follows the source's battlefield slot across reminted ids.
  for(const side of sides)for(const card of state[zoneKey(side,'Battlefield')]||[]){
    for(const field of ['tempTriggeredAbilities','tempActivatedAbilities'])if(card[field])card[field]=card[field].map(grant=>({...grant,
      afterAbilityLossIds:(grant.afterAbilityLossIds||[]).flatMap(ref=>{
        if(typeof ref==='string')return [ref];
        const source=sides.includes(ref.seat)&&state[zoneKey(ref.seat,'Battlefield')]?.[ref.index];
        return source?.name===ref.name?[abilityLossKey(source)]:[];
      })}));
  }
  for(const side of sides)for(const [index,entry] of (spec[side]?.battlefield||[]).entries()){
    const effects=entryMods(entry).controlEffects;
    if(!Array.isArray(effects)||!state[zoneKey(side,'Battlefield')][index])continue;
    state[zoneKey(side,'Battlefield')][index].controlEffects=effects.filter(e=>sides.includes(e.controller)).map(effect=>{
      const next={...effect},ref=effect.sourceRef;delete next.sourceRef;
      if(ref){
        const source=sides.includes(ref.seat)&&(state[zoneKey(ref.seat,'Battlefield')]||[])[ref.index];
        next.sourceId=source?.name===ref.name?source.instanceId:'expired-source';next.sourceEnteredAt=source?.enteredAt;
      }
      return next;
    });
  }
  for(const side of sides)for(const [index,entry] of (spec[side]?.battlefield||[]).entries()){
    if(entryMods(entry).sharedPlayUsed&&state[zoneKey(side,'Battlefield')][index])state[zoneKey(side,'Battlefield')][index].sharedExilePlayedTurn=turnOrdinal(state);
    // EDHREC cluster 146 — this turn's resolution counts, re-keyed to the new id.
    const counts=entryMods(entry).nthResolutionsThisTurn,placed=state[zoneKey(side,'Battlefield')][index];
    if(counts&&typeof counts==='object'&&placed)placed.nthResolutions=Object.fromEntries(Object.entries(counts)
      .filter(([,count])=>Number.isSafeInteger(count)&&count>0).map(([ability,count])=>[`${placed.instanceId}#${ability}`,{turn:turnOrdinal(state),count}]));
  }
  for (const side of sides) {
    const key = zoneKey(side, 'Exile');
    for (const [index, entry] of (spec[side]?.exile || []).entries()) {
      const shared=entryMods(entry).sharedExileSource;
      if(shared&&state[key][index]){
        const source=sides.includes(shared.seat)&&state[zoneKey(shared.seat,'Battlefield')]?.[shared.index];
        const live=source&&source.name===shared.name&&!shared.expired;
        state[key][index]={...state[key][index],castPermission:{sharedSource:live?sharedExileKey(source):generateInstanceId('expired_shared_exile'),
          sourceName:shared.name,includeLands:true,anyColor:true,exileId:generateInstanceId('shared_exile')}};
      }
      // EDHREC cluster 239 — a card hidden away by a hideaway permanent, re-keyed to the new id.
      const hide=entryMods(entry).hideawaySource;
      if(hide&&state[key][index]){
        const source=sides.includes(hide.seat)&&state[zoneKey(hide.seat,'Battlefield')]?.[hide.index];
        const live=source&&source.name===hide.name&&!hide.expired;
        state[key][index]={...state[key][index],hideawayOf:live?source.instanceId:generateInstanceId('expired_hideaway'),faceDown:true,
          hiddenBy:sides.includes(hide.hiddenBy)?hide.hiddenBy:(live?hide.seat:side)};
      }
      // EDHREC cluster 545 — a craft's material, re-keyed to the permanent it crafted (CR 702.167c).
      const crafted=entryMods(entry).craftSource;
      if(crafted&&state[key][index]&&sides.includes(crafted.seat)){
        const fieldKey=zoneKey(crafted.seat,'Battlefield'),source=state[fieldKey]?.[crafted.index];
        if(source&&source.name===crafted.name){
          const stamp=craftStamp(source);
          state[fieldKey]=state[fieldKey].map((c,i)=>i===crafted.index?{...c,craftedWith:stamp.craft}:c);
          state[key][index]={...state[key][index],exiledBy:stamp};
        }
      }
      const archive=entryMods(entry).archiveSource;
      if(archive&&state[key][index]){
        const source=sides.includes(archive.seat)&&state[zoneKey(archive.seat,'Battlefield')]?.[archive.index];
        const live=source&&source.name===archive.name&&!archive.expired;
        state[key][index]={...state[key][index],sacrificeArchive:{key:live?archiveKey(source):generateInstanceId('expired_archive'),
          sourceName:archive.name,exileId:generateInstanceId('archive_exile')}};
      }
      const costLink=entryMods(entry).castCostSource;
      if(costLink && sides.includes(costLink.seat)){
        const fieldKey=zoneKey(costLink.seat,'Battlefield'),source=state[fieldKey]?.[costLink.index];
        if(source && source.name===costLink.name && state[key][index]){
          const linkId=`${source.instanceId}:scenarioCastExile`;
          state[fieldKey]=state[fieldKey].map((c,i)=>i===costLink.index?{...c,exileCostLink:linkId}:c);
          state[key]=state[key].map((c,i)=>i===index?{...c,castCostExile:linkId}:c);
        }
      }
      const link = entryMods(entry).imprintSource;
      if (!link || !sides.includes(link.seat)) continue;
      const source = (state[zoneKey(link.seat, 'Battlefield')] || [])[link.index];
      if (!source || source.name !== link.name || !state[key][index]) continue;
      state[key][index] = { ...state[key][index], imprintedBy: link.kind === 'hand' ? imprintHandKey(source) : imprintKey(source), imprintOrdinal: link.ordinal };
    }
    for (const [index, entry] of (spec[side]?.exile || []).entries()) {
      // EDHREC cluster 561 — a card haunting a creature on the battlefield (CR 702.55).
      const haunted = entryMods(entry).hauntingTarget;
      if (haunted && sides.includes(haunted.seat) && state[key][index]) {
        const target = (state[zoneKey(haunted.seat, 'Battlefield')] || [])[haunted.index];
        if (target && target.name === haunted.name) {
          state[key][index] = { ...state[key][index], haunting: { targetId: target.instanceId, targetEnteredAt: target.enteredAt, targetName: target.name, controller: sides.includes(haunted.controller) ? haunted.controller : side } };
        }
      }
    }
  }

  // Pending rebound cards are linked to freshly minted exile instances.
  // Exported snapshots use an index plus name rather than persisting old ids.
  for (const record of spec.delayedRebound || []) {
    if (!sides.includes(record.controller) || !sides.includes(record.owner)) continue;
    const key = zoneKey(record.owner, 'Exile');
    const candidate = (state[key] || [])[record.exileIndex];
    if (!candidate || candidate.name !== record.card) continue;
    const reboundId = generateInstanceId('rebound');
    state[key] = state[key].map(c => c === candidate ? { ...c, reboundId } : c);
    state.delayedRebound = [...(state.delayedRebound || []), { controller: record.controller,
      cardId: candidate.instanceId, reboundId, sourceName: candidate.name }];
  }

  // EDHREC cluster 553 — a paradigm record names the exiled card the copy is
  // cast from (engine/paradigm.js), linked the same way: index plus name.
  for (const record of spec.paradigms || []) {
    if (!sides.includes(record.controller) || !sides.includes(record.owner)) continue;
    const candidate = (state[zoneKey(record.owner, 'Exile')] || [])[record.exileIndex];
    if (!candidate || candidate.name !== record.card || candidate.isCopy) continue;
    state.paradigms = [...(state.paradigms || []), { controller: record.controller, name: candidate.name, cardId: candidate.instanceId }];
  }

  // EDHREC cluster 561 — epic records on seats (engine/epic.js).
  for (const record of spec.epicSpells || []) {
    if (!sides.includes(record.controller) || !record.card || !resolved[record.card]) continue;
    const owner = sides.includes(record.owner) ? record.owner : record.controller;
    const baseCard = { ...resolved[record.card], owner };
    const targetCardId = record.targetSeat && sides.includes(record.targetSeat) ? record.targetSeat : undefined;
    state.epicSpells = [...(state.epicSpells || []), {
      controller: record.controller,
      owner,
      epicId: generateInstanceId('epic'),
      sourceName: baseCard.name,
      card: stripEpicFromCard(baseCard),
      ...(targetCardId ? { targetCardId } : {})
    }];
  }

  // 0.4.3 Z2 — declared blocks, by NAME, for the same reason. A block is the
  // one piece of combat state a scenario could not express: `attacking` lives
  // on the attacker, but `blockedBy` is a list of the OTHER side's minted ids,
  // so it has to be resolved here rather than in mintCard. Without it a
  // multi-block board can only be reached by driving the AI's blocker
  // heuristic, which is exactly the nondeterminism scenarios exist to remove.
  sides.forEach(side => {
    const entries = (spec[side]?.battlefield || []);
    entries.forEach((entry, i) => {
      const names = entryMods(entry).blockedBy;
      if (!Array.isArray(names) || names.length === 0) return;
      const attacker = state[zoneKey(side, 'Battlefield')][i];
      const ids = [];
      names.forEach(n => {
        const field=n&&typeof n==='object'?(state[zoneKey(n.seat,'Battlefield')]||[]):null;
        const hit=field?(field[n.index]?.name===n.name?field[n.index]:field.find(c=>c.name===n.name)):findByName(n);
        if (hit) {ids.push(hit.instanceId);if(attacker)hit.blocking=attacker.instanceId;}
        else warnings.push(`"${attacker?.name}" is blocked by "${n}", which is not on either battlefield.`);
      });
      if (attacker) attacker.blockedBy = ids.length?ids:entryMods(entry).wasBlocked?['departed_blocker']:[];
      const bindings = entryMods(entry).mustBlockCombatBindings;
      if (Array.isArray(bindings) && bindings.length && attacker) {
        attacker.mustBlockCombatBindings = bindings.flatMap(b => {
          const bField = b && typeof b === 'object' ? (state[zoneKey(b.seat, 'Battlefield')] || []) : null;
          const hit = bField ? (bField[b.index]?.name === b.name ? bField[b.index] : bField.find(c => c.name === b.name)) : null;
          return hit ? [{ attackerId: hit.instanceId, turn: b.turn, combat: b.combat }] : [];
        });
      }
    });
  });

  state.stack = (spec.stack || []).map(item => {
    const data = resolved[item.card];
    const controller = sides.includes(item.controller) ? item.controller : 'player';
    let targetCardId = null;
    if (item.target) {
      const hit = findByName(item.target);
      if (hit) targetCardId = hit.instanceId;
      else warnings.push(`Stack item "${item.card}" targets "${item.target}", which is not on either battlefield.`);
    }
    // 0.6.0 E8c — `etbTrigger: true` builds the entry as a REAL enters
    // trigger of its card, shaped exactly like events.js's buildStackItem
    // (wrapper card, originalCard, triggerContext with a subject snapshot),
    // so the trigger resolution rungs recognise it. Without this a scenario
    // could only reach an AI-controlled trigger by hoping the practice AI
    // casts the card. The subject is the card itself — the self-enter case.
    if (item.etbTrigger || item.triggerEvent) {
      // 0.6.0 E10a — `triggerEvent` generalises etbTrigger to any event
      // ('endStep', 'upkeep', …): the entry becomes that card's REAL
      // trigger wrapper. The wrapper's originalCard must BE the
      // battlefield instance when the spec also lists the card there — a
      // freshly minted ghost breaks riders addressed by instanceId
      // (Demonic Junker's counters, found driving).
      const eventType = item.triggerEvent || 'etb';
      const onField = (state[zoneKey(controller, 'Battlefield')] || []).find(c => c.name === item.card);
      const original = onField || { ...data, instanceId: generateInstanceId(controller), owner: controller };
      const abilities = compileAbilities(original).filter(a => a.kind === 'triggered' && triggerEventsOf(a.trigger).includes(eventType));
      const ability = eventType === 'attack' && Number.isSafeInteger(item.grantedAnnihilator) && item.grantedAnnihilator >= 0
        ? grantedAnnihilatorAbility(original, item.grantedAnnihilator) : abilities[item.triggerIndex || 0];
      return {
        instanceId: generateInstanceId('stack'),
        card: {
          name: `${data.name} ${eventType === 'etb' ? 'ETB' : eventType} Trigger`,
          typeLine: 'Triggered Ability', manaCost: '', cmc: 0,
          rulesText: ability?.raw || ability?.effectText || `Triggered ability of ${data.name}: ${data.rulesText || ''}`,
          instanceId: `${original.instanceId}_${eventType}_trigger`,
          isTrigger: true,
          // An explicitly stacked scenario trigger has not executed inline.
          // Resolve its compiled effect when this stack item is reached.
          deferredByResolution: true,
          originalCard: original,
          ...(ability ? { ability } : {})
        },
        controller, targetCardId, countered: !!item.countered, isTrigger: true,
        triggerContext: {
          eventType, subjectName: data.name, subjectController: controller,
          payload:sides.includes(item.defender)?{defender:item.defender}:null,
          subject: {
            name: data.name, typeLine: data.typeLine || '',
            power: data.power ?? null, toughness: data.toughness ?? null,
            rulesText: data.rulesText || '', manaCost: data.manaCost || '',
            cmc: data.cmc || 0, color: data.color || ''
          }
        }
      };
    }
    return {
      instanceId: generateInstanceId('stack'),
      card: { ...data, instanceId: generateInstanceId(controller), owner: controller,
        ...(item.giftPromised === false || sides.includes(item.giftPromised) ? { giftPromised: item.giftPromised } : {}),
        // EDHREC cluster 65 — the cast facts a conditional spell reads at resolution.
        ...(item.castDuringOwnMain ? { castDuringOwnMain: true } : {}),
        ...(['exile', 'graveyard', 'command'].includes(item.castFrom) ? { castFrom: item.castFrom } : {}),
        ...(item.dashed ? { dashed: true } : {}),
        ...(item.blitzed ? { blitzed: true } : {}),
        ...(item.warped ? { warped: true } : {}),
        // EDHREC cluster 120 — a spell cast for its pitch cost, or evoked.
        ...(item.pitched ? { pitched: true } : {}),
        ...(item.evoked ? { evoked: true } : {}) },
      controller,
      targetCardId,
      countered: !!item.countered,
      ...(Array.isArray(item.spliced) && item.spliced.length ? { spliced: item.spliced.map(sp => ({ ...sp })) } : {}),
      ...(item.isAbility ? { isAbility: true } : {}),
      ...(item.isTrigger ? { isTrigger: true } : {})
    };
  });

  // 0.5.1 — B2's invariant holds on THIS entry path too: an as-enters
  // permanent (CR 614.12) is never on the battlefield without its choice.
  // The loader mints straight onto the battlefield without enterBattlefield,
  // so a Cavern of Souls whose spec supplies no `chosenType` used to arrive
  // unstamped — its restricted mana then refused every spell, which reads as
  // a mana-payment bug and misleads exactly the investigations scenarios
  // exist to speed up. Stamp the same default enterBattlefield would, and
  // say so: a scenario author who wanted a specific type should hear that
  // one was picked for them.
  //
  // 0.6.4 J2b — STARTING LOYALTY is the same class of gap, found the same way.
  // A planeswalker minted straight onto the battlefield carries its printed
  // `loyalty` string and no loyalty COUNTERS, and `loyaltyOf` reads that as
  // zero. Measured: Shivan Hellkite's {1}{R} killed a 3-loyalty Daretti in one
  // activation, logging «loses 1 loyalty (0 remaining)». The combat path had
  // the identical hole and nobody had damaged a scenario-loaded walker before.
  // `damagePlaneswalker` is now defensive about it too, in the layer that owns
  // the answer; this closes the door it came through, so the walker's own
  // loyalty abilities and the HUD read correctly as well.
  sides.forEach(side => {
    const fieldKey = zoneKey(side, 'Battlefield');
    state[fieldKey] = (state[fieldKey] || []).map(card => {
      // EDHREC cluster 544 — and a battle's printed defense; its protector is
      // the as-enters choice below unless the scenario states one.
      const stamped = withStartingDefense(withStartingLoyalty(card));
      const choice = asEntersChoice(stamped);
      if (!choice || chosenValueOf(stamped) || protectorOf(stamped)) return stamped;
      const answer = defaultAsEntersAnswer(state, side, choice);
      warnings.push(`"${stamped.name}" has an as-enters choice the scenario did not state — defaulted to ${answer} (set \`chosenType\`/\`chosenColor\` to control it).`);
      return withAsEntersChoice(stamped, choice.kind, answer);
    });
  });

  if(Array.isArray(spec.temporaryManaBonuses))state.temporaryManaBonuses=spec.temporaryManaBonuses.filter(b=>
    ['island','swamp','forest','mountain','plains','land','permanent'].includes(b.subject)&&Object.keys(b.bonus||{}).length&&
    Object.entries(b.bonus).every(([c,n])=>['W','U','B','R','G','C'].includes(c)&&Number.isSafeInteger(n)&&n>0))
    .map(({subject,bonus,sourceName})=>({subject,bonus,sourceName,untilTurn:turnOrdinal(state)}));
  if(Array.isArray(spec.blockTaxes))state.blockTaxes=spec.blockTaxes.filter(t=>Number.isSafeInteger(t.amount)&&t.amount>=0&&sides.includes(t.controller))
    .map(t=>({amount:t.amount,controller:t.controller,sourceName:t.sourceName||'War Cadence',untilTurn:turnOrdinal(state)}));
  // EDHREC cluster 132 — Mirri's block cap for this combat; Teferi's +1.
  if(Array.isArray(spec.blockLimits))state.blockLimits=spec.blockLimits.filter(r=>Number.isSafeInteger(r.max)&&r.max>=0&&sides.includes(r.controller))
    .map(r=>({controller:r.controller,max:r.max,combat:Number.isSafeInteger(r.combat)?r.combat:1,sourceName:r.sourceName||null}));
  if(Array.isArray(spec.flashUntilNextTurn))state.flashUntilNextTurn=spec.flashUntilNextTurn.filter(g=>sides.includes(g.seat))
    .map(g=>({seat:g.seat,scope:typeof g.scope==='string'?g.scope:'spells',source:g.source||null}));
  // EDHREC cluster 557 — Avatar's Wrath's restriction until its caster's next turn.
  if(Array.isArray(spec.handOnlyCastLocks))state.handOnlyCastLocks=spec.handOnlyCastLocks.filter(l=>sides.includes(l.seat)).map(l=>({seat:l.seat,source:l.source||null}));
  if(spec.blockChooser&&sides.includes(spec.blockChooser.controller))state.blockChooser={controller:spec.blockChooser.controller,
    sourceName:spec.blockChooser.sourceName||"Berserker's Frenzy",untilTurn:turnOrdinal(state)};
  const damageRecords=sides.flatMap(side=>(state[zoneKey(side,'Battlefield')]||[]).flatMap(card=>(card.scenarioCombatDamage||[]).map(hit=>({
    sourceId:card.instanceId,enteredAt:card.enteredAt,defender:hit.defender,amount:hit.amount,
    // EDHREC cluster 246 — the ledger's facts about the source (engine/prowl.js).
    ...combatHitFacts(card,side)
  }))));
  if(damageRecords.length)state.combatPlayerDamageThisTurn=damageRecords;
  sides.forEach(side=>{state[zoneKey(side,'Battlefield')]=state[zoneKey(side,'Battlefield')].map(card=>{
    if(!card.scenarioCombatDamage)return card;const next={...card};delete next.scenarioCombatDamage;return next;
  });});
  // EDHREC cluster 380 — a prepared creature's copy waits in exile from the start.
  return { state: syncPrepared(state), warnings };
};

/**
 * gameState → spec. mode:'capture' stores exact engine data via stateCapture;
 * the default named format is deliberately lossy: it records names and the handful of
 * modifiers the loader understands, not the whole card object. A scenario
 * that round-trips through Scryfall is the point.
 *
 * A two-seat state captures to the two-section document it always has —
 * exactly these keys, no `seats`, no `turnOrder`. A state with more than two
 * seats captures its seating (`seats`, `turnOrder`) and one section per seat,
 * and a stamped attacker writes `attacking: '<seat>'`.
 */
export const toScenario = (state, { name = 'captured', note = '', mode = 'named' } = {}) => {
  if(mode==='capture')return captureState(state,{name,note});
  if (!state) return null;
  const describe = (card, zoneSeat) => {
    const mods = {};
    if(isSeatId(card.owner)&&card.owner!==zoneSeat)mods.owner=card.owner;
    if(card.controlEffects)mods.controlEffects=card.controlEffects.map(effect=>{
      const next={...effect};
      if(effect.sourceId){
        delete next.sourceId;delete next.sourceEnteredAt;
        next.sourceRef={};
        for(const seat of seatsOf(state)){
          const index=(state[zoneKey(seat,'Battlefield')]||[]).findIndex(c=>c.instanceId===effect.sourceId&&c.enteredAt===effect.sourceEnteredAt);
          if(index>=0)next.sourceRef={seat,index,name:state[zoneKey(seat,'Battlefield')][index].name};
        }
      }
      return next;
    });
    if (card.isToken) { mods.isToken = true; mods.tokenCopy = copyCharacteristics(card); }
    if(card.copyOriginal&&!card.temporaryCopy)mods.permanentCopy={...copyCharacteristics(card),
      copyOriginal:card.copyOriginal,cloneOf:card.cloneOf,printedName:card.printedName};
    if (isSeatId(card.attachedToPlayer)) mods.attachedToPlayer = card.attachedToPlayer;
    if (card.permanentKeywords?.length) mods.permanentKeywords = [...card.permanentKeywords];
    if (card.permanentAddedTypes?.length) mods.permanentAddedTypes = [...card.permanentAddedTypes];
    if (card.permanentAddedColors?.length) mods.permanentAddedColors = [...card.permanentAddedColors];
    if (card.bestowed) mods.bestowed = true;
    if (card.attachedTo) {
      const host = findPermanent(state, card.attachedTo);
      if (host) { mods.attachedToName = host.card.name; mods.attachedToSeat = host.seat; }
    }
    if (card.attachedToGraveyardCardId) for (const seat of seatsOf(state)) {
      const index = (state[zoneKey(seat, 'Graveyard')] || []).findIndex(c => c.instanceId === card.attachedToGraveyardCardId);
      if (index >= 0) mods.graveyardAttachment = { seat, index, name: state[zoneKey(seat, 'Graveyard')][index].name };
    }
    if (card.tapped) mods.tapped = true;
    if (card.counters) mods.counters = card.counters;
    if(isClass(card))mods.classLevel=classLevelOf(card);
    if (card.attacking) mods.attacking = isSeatId(card.attackingPlayer) ? card.attackingPlayer : true;
    if (card.attacking && card.bandId) mods.bandId = card.bandId;
    if(card.attacking && card.attackingWalkerId){
      const hit=findPermanent(state,card.attackingWalkerId);
      mods.attackingWalkerRef=hit?{seat:hit.seat,index:(state[zoneKey(hit.seat,'Battlefield')]||[]).findIndex(c=>c.instanceId===hit.card.instanceId),name:hit.card.name}:
        {seat:card.attackingPlayer,index:-1,name:null};
    }
    if(card.blockedBy?.length){
      mods.wasBlocked=true;
      mods.blockedBy=card.blockedBy.flatMap(id=>{const hit=findPermanent(state,id);return hit?
        [{seat:hit.seat,index:(state[zoneKey(hit.seat,'Battlefield')]||[]).findIndex(c=>c.instanceId===id),name:hit.card.name}]:[];});
    }
    if(card.mustBlockCombatBindings?.length){
      const refs=card.mustBlockCombatBindings.flatMap(b=>{const hit=findPermanent(state,b.attackerId);return hit?
        [{seat:hit.seat,index:(state[zoneKey(hit.seat,'Battlefield')]||[]).findIndex(c=>c.instanceId===b.attackerId),name:hit.card.name,turn:b.turn,combat:b.combat}]:[];});
      if(refs.length)mods.mustBlockCombatBindings=refs;
    }
    if (card.summoningSickness) mods.summoningSickness = true;
    if (card.damageMarked > 0) mods.damageMarked = card.damageMarked;
    if (card.damageDeathtouch) mods.damageDeathtouch = true;
    if(card.sharedExilePlayedTurn===turnOrdinal(state))mods.sharedPlayUsed=true;
    // EDHREC cluster 146 — "the Nth time this ability has resolved this turn", by ability index.
    const counts=Object.entries(card.nthResolutions||{}).filter(([key,v])=>v?.turn===turnOrdinal(state)&&key.startsWith(`${card.instanceId}#`));
    if(counts.length)mods.nthResolutionsThisTurn=Object.fromEntries(counts.map(([key,v])=>[key.slice(card.instanceId.length+1),v.count]));
    if (card.activationLimits) mods.activationLimits={...card.activationLimits};
    if(card.mustBlockThisTurn)mods.mustBlockThisTurn=card.mustBlockThisTurn;
    if (card.graveyardObjectId) mods.graveyardObjectId=card.graveyardObjectId;
    if (card.flashbackGrant) mods.flashbackGrant={...card.flashbackGrant};
    if (Number.isSafeInteger(card.graveyardFromBattlefieldTurn)) mods.graveyardFromBattlefieldTurn=card.graveyardFromBattlefieldTurn;
    if (card.suspendHaste) mods.suspendHaste={...card.suspendHaste};
    if (card.harnessed) mods.harnessed = true;
    if (card.prepared) { mods.prepared = true; mods.preparedSerial = card.preparedSerial || 1; }
    if (card.ringBearer) mods.ringBearer={...card.ringBearer};
    if (card.postControlLockGrants) mods.postControlLockGrants=card.postControlLockGrants;
    if (card.modalFaceIndex!==undefined)mods.modalFaceIndex=card.modalFaceIndex;
    if (card.tempKeywordGrants) mods.tempKeywordGrants=card.tempKeywordGrants;
    if (card.tempGrants) mods.tempGrants=card.tempGrants;
    if (Array.isArray(card.nextTurnGrants)&&card.nextTurnGrants.length) mods.nextTurnGrants=card.nextTurnGrants.map(g=>({...g}));
    if (card.tempProtection) mods.tempProtection=card.tempProtection;
    if (card.enteredAt!==undefined) mods.enteredAt=card.enteredAt;
    if (card.enteredTurn!==undefined) mods.enteredTurn=card.enteredTurn;
    if (card.controlledSinceUpkeep!==undefined) mods.controlledSinceUpkeep=card.controlledSinceUpkeep;
    if (card.attachedAt!==undefined) mods.attachedAt=card.attachedAt;
    for(const field of ['tempTriggeredAbilities','tempActivatedAbilities'])if(card[field])mods[field]=card[field].map(grant=>({...grant,
      afterAbilityLossIds:(grant.afterAbilityLossIds||[]).map(id=>{
        for(const seat of seatsOf(state)){
          const field=state[zoneKey(seat,'Battlefield')]||[],index=field.findIndex(source=>abilityLossKey(source)===id);
          if(index>=0)return {seat,index,name:field[index].name};
        }
        return id;
      })}));
    if(card.sacrificeArchive){
      mods.archiveSource={name:card.sacrificeArchive.sourceName,expired:true};
      for(const seat of seatsOf(state)){
        const field=state[zoneKey(seat,'Battlefield')]||[],index=field.findIndex(source=>archiveKey(source)===card.sacrificeArchive.key);
        if(index>=0)mods.archiveSource={seat,index,name:field[index].name};
      }
    }
    if (card.imprintedBy) for (const seat of seatsOf(state)) {
      const index = (state[zoneKey(seat, 'Battlefield')] || []).findIndex(source => imprintKey(source) === card.imprintedBy || imprintHandKey(source) === card.imprintedBy);
      if (index >= 0) mods.imprintSource = { seat, index, name: state[zoneKey(seat, 'Battlefield')][index].name, ordinal: card.imprintOrdinal,
        ...(imprintHandKey(state[zoneKey(seat, 'Battlefield')][index]) === card.imprintedBy ? { kind: 'hand' } : {}) };
    }
    // EDHREC cluster 545 — a craft's material names the permanent it crafted, by seat and index.
    if(card.exiledBy?.craft)for(const seat of seatsOf(state)){
      const index=(state[zoneKey(seat,'Battlefield')]||[]).findIndex(source=>source.craftedWith===card.exiledBy.craft);
      if(index>=0)mods.craftSource={seat,index,name:state[zoneKey(seat,'Battlefield')][index].name};
    }
    if(card.castCostExile)for(const seat of seatsOf(state)){
      const index=(state[zoneKey(seat,'Battlefield')]||[]).findIndex(source=>source.exileCostLink===card.castCostExile);
      if(index>=0)mods.castCostSource={seat,index,name:state[zoneKey(seat,'Battlefield')][index].name};
    }
    const hits=(state.combatPlayerDamageThisTurn||[]).filter(hit=>hit.sourceId===card.instanceId && hit.enteredAt===card.enteredAt);
    if(hits.length)mods.combatDamageToPlayers=hits.map(({defender,amount})=>({defender,amount}));
    // 0.5.1 — the round trip must keep an as-enters choice (CR 614.12), or
    // capturing a correctly-stamped Cavern and reloading it reproduces the
    // unstamped board state without any author error.
    if (card.chosenType) mods.chosenType = card.chosenType;
    if (card.chosenPlayer) mods.chosenPlayer = card.chosenPlayer;
    // EDHREC cluster 544 — a battle's protector and its defeat.
    if (isSeatId(card.protector)) mods.protector = card.protector;
    if (card.defeated) mods.defeated = true;
    if (card.unearthed) mods.unearthed={...card.unearthed};
    if (card.leavesToExile) mods.leavesToExile={...card.leavesToExile};
    // EDHREC cluster 59 — the put riders' stamps (Sneak Attack).
    if (card.putHaste) mods.putHaste=true;
    if (card.putId) mods.putId=card.putId;
    if (card.warpId) mods.warpId=card.warpId;
    // EDHREC cluster 218 — a blitzed creature's haste, death draw and record key.
    if (card.blitzId) mods.blitzId=card.blitzId;
    // EDHREC cluster 61 — the turn's attack stamps and the exert stamps.
    if (card.attacksThisTurn) mods.attacksThisTurn = card.attacksThisTurn;
    if (card.attackedSeatsThisTurn?.length) mods.attackedSeatsThisTurn = [...card.attackedSeatsThisTurn];
    if (card.attackedPlayersThisTurn?.length) mods.attackedPlayersThisTurn = [...card.attackedPlayersThisTurn];
    if (card.exertedThisTurn) mods.exertedThisTurn = true;
    if (card.mustAttackThisTurn) mods.mustAttackThisTurn = true;
    if (card.mustAttackSeat) mods.mustAttackSeat = card.mustAttackSeat;
    if (card.skipNextUntap) mods.skipNextUntap = true;
    if (card.sagaEnteredTurn) mods.sagaEnteredTurn={...card.sagaEnteredTurn};
    if (card.chosenCardName) mods.chosenCardName = card.chosenCardName;
    if (card.chosenMode) mods.chosenMode = card.chosenMode;
    if (card.chosenColor) mods.chosenColor = card.chosenColor;
    if (Array.isArray(card.imprintedColors)) mods.imprintedColors = [...card.imprintedColors];
    if (card.imprintedName) mods.imprintedName = card.imprintedName;
    // 0.7.2 R3 — same reasoning, for the impulse stamp: capture a live
    // impulse-window board and the reload must still show its ghosts.
    if(card.castPermission?.sharedSource){
      mods.sharedExileSource={name:card.castPermission.sourceName,expired:true};
      for(const seat of seatsOf(state)){
        const field=state[zoneKey(seat,'Battlefield')]||[],index=field.findIndex(source=>sharedExileKey(source)===card.castPermission.sharedSource);
        if(index>=0)mods.sharedExileSource={seat,index,name:field[index].name};
      }
    }else if (card.castPermission) mods.castPermission = { ...card.castPermission };
    if (card.goads?.length) mods.goads = card.goads.map(g => ({ ...g }));
    if (card.detains?.length) mods.detains = card.detains.map(d => ({ ...d }));
    if (card.cantAttackSeats?.length) mods.cantAttackSeats = [...card.cantAttackSeats];
    if (card.counterAttackLocks?.length) mods.counterAttackLocks = card.counterAttackLocks.map(l => ({ ...l }));
    if (card.faceDown && card.faceDownFront) { mods.faceDown = card.faceDownBy; return { name: card.faceDownFront.name, ...mods }; }
    // EDHREC cluster 561 — the creature haunted by an exiled card (CR 702.55).
    if (card.haunting?.targetId) {
      for (const seat of seatsOf(state)) {
        const index = (state[zoneKey(seat, 'Battlefield')] || []).findIndex(t => t.instanceId === card.haunting.targetId && (card.haunting.targetEnteredAt === undefined || t.enteredAt === card.haunting.targetEnteredAt));
        if (index >= 0) {
          mods.hauntingTarget = { seat, index, name: state[zoneKey(seat, 'Battlefield')][index].name, ...(card.haunting.controller ? { controller: card.haunting.controller } : {}) };
          break;
        }
      }
    }
    // EDHREC cluster 239 — the hideaway link, by the hiding permanent's seat and index.
    if (card.hideawayOf) {
      mods.hideawaySource = { name: null, expired: true, hiddenBy: card.hiddenBy };
      for (const seat of seatsOf(state)) {
        const field = state[zoneKey(seat, 'Battlefield')] || [], index = field.findIndex(source => source.instanceId === card.hideawayOf);
        if (index >= 0) mods.hideawaySource = { seat, index, name: field[index].name, hiddenBy: card.hiddenBy };
      }
    }
    if (card.faceDown && !card.hideawayOf) mods.faceDown = true;
    if (card.monstrous) mods.monstrous = true;
    if (card.gainedSuspend) mods.gainedSuspend = true;
    if (card.earthbentOf) {
      if ((card.earthbentOf.returns ?? 1) > 0) mods.earthbent = card.earthbentOf.returns || 1;
      else if (card.earthbentOf.animated) mods.animated = card.earthbentOf.animated;
      else mods.awakened = true;
      // The loader's earthbend adds the haste it recorded adding.
      if (card.earthbentOf.haste && mods.permanentKeywords) {
        mods.permanentKeywords = mods.permanentKeywords.filter(k => String(k).toLowerCase() !== 'haste');
        if (!mods.permanentKeywords.length) delete mods.permanentKeywords;
      }
    }
    // EDHREC cluster 551 — a merged permanent's cards, top first, and how often it mutated.
    if (card.mergedCards?.length > 1) {
      mods.mergedCards = card.mergedCards.map(c => ({ ...c, instanceId: c.instanceId === card.instanceId ? '@self' : c.instanceId }));
      if (card.mutateCount) mods.mutateCount = card.mutateCount;
    }
    // EDHREC cluster 541 — a permanent with its back face up, by its front's name.
    if (card.transformFaceIndex === 1 && card.transformFront?.name && !card.isToken && !card.copyOriginal) mods.transformed = true;
    // EDHREC cluster 546 — a flipped permanent, by its unflipped name.
    if (card.flipped && card.flipFront?.name && !card.isToken && !card.copyOriginal) mods.flipped = true;
    return Object.keys(mods).length > 0 ? { name: card.modalFront?.name||(mods.transformed?card.transformFront.name:mods.flipped?card.flipFront.name:card.name), ...mods } : card.name;
  };
  const side = (key) => ({
    life: state[zoneKey(key, 'Life')],
    commander: state[zoneKey(key, 'CommandZone')]?.commander?.name || undefined,
    commanderTax: state[zoneKey(key, 'CommandZone')]?.taxCount || undefined,
    ...(state[zoneKey(key,'CommandZone')]?.additional?.length ? {
      commanderInZone:state[zoneKey(key,'CommandZone')].inZone,
      background:state[zoneKey(key,'CommandZone')].additional[0].commander.name,
      backgroundTax:state[zoneKey(key,'CommandZone')].additional[0].taxCount,
      backgroundInZone:state[zoneKey(key,'CommandZone')].additional[0].inZone
    } : {}),
    mana: Object.fromEntries(Object.entries(state[zoneKey(key, 'ManaPool')] || {}).filter(([k, v]) => k==='lots'||v > 0)),
    hand: (state[zoneKey(key, 'Hand')] || []).map(card=>describe(card,key)),
    battlefield: (state[zoneKey(key, 'Battlefield')] || []).map(card=>describe(card,key)),
    graveyard: (state[zoneKey(key, 'Graveyard')] || []).map(card=>describe(card,key)),
    // EDHREC cluster 380 — a prepared creature's copy is not a card; it is re-made on load.
    exile: (state[zoneKey(key, 'Exile')] || []).filter(card=>!card.preparedFrom).map(card=>describe(card,key)),
    // Libraries are long and rarely the point; the first few are enough to
    // make draws deterministic, which is what a scenario actually needs.
    library: (state[zoneKey(key, 'Library')] || []).slice(0, 10).map(card=>describe(card,key))
  });

  const seatIds = seatsOf(state);
  const pod = seatIds.length > 2;
  const seatEntry = (id) => {
    const record = seatOf(state, id);
    return {
      id, kind: record.kind, personaId: record.personaId || null,
      ...(isEliminated(state, id) ? { eliminated: { ...record.eliminated } } : {})
    };
  };

  return {
    name,
    note,
    turn: state.turnNumber,
    ...((state.temporaryManaBonuses||[]).some(b=>b.untilTurn===turnOrdinal(state))?{temporaryManaBonuses:state.temporaryManaBonuses.filter(b=>b.untilTurn===turnOrdinal(state)).map(({subject,bonus,sourceName})=>({subject,bonus,sourceName}))}:{}),
    ...((state.blockTaxes||[]).some(t=>t.untilTurn===turnOrdinal(state))?{blockTaxes:state.blockTaxes.filter(t=>t.untilTurn===turnOrdinal(state)).map(({amount,controller,sourceName})=>({amount,controller,sourceName}))}:{}),
    ...(state.blockLimits?.length?{blockLimits:state.blockLimits.map(({controller,max,combat,sourceName})=>({controller,max,combat,sourceName}))}:{}),
    ...(state.flashUntilNextTurn?.length?{flashUntilNextTurn:state.flashUntilNextTurn.map(({seat,scope,source})=>({seat,scope,source}))}:{}),
    ...(state.handOnlyCastLocks?.length?{handOnlyCastLocks:state.handOnlyCastLocks.map(({seat,source})=>({seat,source}))}:{}),
    ...(state.castLocksUntil?.length?{castLocksUntil:state.castLocksUntil.map(({seat,types,since,source})=>({seat,types:[...(types||[])],since,source}))}:{}),
    ...(state.blockChooser?.untilTurn===turnOrdinal(state)?{blockChooser:{controller:state.blockChooser.controller,sourceName:state.blockChooser.sourceName}}:{}),
    ...(state.entryOrdinal!==undefined?{entryOrdinal:state.entryOrdinal}:{}),
    ...(state.upkeepsBegun?{upkeepsBegun:state.upkeepsBegun}:{}),
    phase: state.currentPhase,
    ...(state.blocksDeclared!==undefined?{blocksDeclared:!!state.blocksDeclared}:{}),
    ...(state.blockTriggersFired!==undefined?{blockTriggersFired:!!state.blockTriggersFired}:{}),
    ...(state.blocksDeclaredBy?{blocksDeclaredBy:{...state.blocksDeclaredBy}}:{}),
    ...(state.creatureDiedThisTurn?{creatureDiedThisTurn:true}:{}),
    ...(Number(state.creaturesDiedThisTurn)>0?{creaturesDiedThisTurn:Number(state.creaturesDiedThisTurn)}:{}),
    ...(state.permanentsToGraveyardThisTurn&&typeof state.permanentsToGraveyardThisTurn==='object'?{permanentsToGraveyardThisTurn:{...state.permanentsToGraveyardThisTurn}}:{}),
    ...(Object.values(state.lifeLostThisTurn||{}).some(n=>n>0)?{lifeLostThisTurn:{...state.lifeLostThisTurn}}:{}),
    // EDHREC cluster 144 — the turn's tallies the intervening conditions read.
    ...(Object.values(state.lifeGainedThisTurn||{}).some(n=>n>0)?{lifeGainedThisTurn:{...state.lifeGainedThisTurn}}:{}),
    ...(Object.values(state.tokensCreatedThisTurn||{}).some(n=>n>0)?{tokensCreatedThisTurn:{...state.tokensCreatedThisTurn}}:{}),
    ...(Object.values(state.attackedWithThisTurn||{}).some(n=>n>0)?{attackedWithThisTurn:{...state.attackedWithThisTurn}}:{}),
    ...(Object.keys(state.spellsCastThisGame||{}).length?{spellsCastThisGame:JSON.parse(JSON.stringify(state.spellsCastThisGame))}:{}),
    ...(Object.values(state.noMaximumHandSize||{}).some(Boolean)?{noMaximumHandSize:Object.fromEntries(Object.entries(state.noMaximumHandSize).filter(([,v])=>v===true))}:{}),
    ...(state.phaseTriggersFiredFor ? { phaseTriggersFiredFor: state.phaseTriggersFiredFor } : {}),
    ...(state.pendingUntapTriggers?.length ? {pendingUntapTriggers:state.pendingUntapTriggers} : {}),
    // EDHREC cluster 61 — the additional combat phase's turn records.
    ...(state.extraCombats?.length ? { extraCombats: state.extraCombats.map(r => ({ ...r })) } : {}),
    ...(state.phaseQueue?.length ? { phaseQueue: [...state.phaseQueue] } : {}),
    ...(state.combatOrdinal ? { combatOrdinal: state.combatOrdinal } : {}),
    ...(state.pendingCombatUntap ? { pendingCombatUntap: { ...state.pendingCombatUntap } } : {}),
    // EDHREC cluster 542 — the additional beginning phases and upkeep steps,
    // and the rules of an additional combat (waiting, or in progress).
    ...(state.pendingCombatRules ? { pendingCombatRules: JSON.parse(JSON.stringify(state.pendingCombatRules)) } : {}),
    ...(state.combatRules ? { combatRules: JSON.parse(JSON.stringify(state.combatRules)) } : {}),
    ...(state.extraPhases?.length ? { extraPhases: state.extraPhases.map(r => ({ ...r })) } : {}),
    ...(state.beginningOrdinal > 1 ? { beginningOrdinal: state.beginningOrdinal } : {}),
    ...(state.upkeepOrdinal > 1 ? { upkeepOrdinal: state.upkeepOrdinal } : {}),
    // EDHREC cluster 122 — the waiting extra turns and the one in progress.
    ...(state.extraTurns?.length ? { extraTurns: state.extraTurns.map(r => ({ ...r })) } : {}),
    ...(state.currentExtraTurn ? { currentExtraTurn: { ...state.currentExtraTurn } } : {}),
    ...(state.emblems?.length ? {emblems:state.emblems.map(e=>({...e}))} : {}),
    ...(state.startingLife ? {startingLife:{...state.startingLife}} : {}),
    activePlayer: state.activePlayer,
    ...(state.monarch ? { monarch: state.monarch } : {}),
    ...(state.cityBlessing ? {cityBlessing:{...state.cityBlessing}} : {}),
    ...(state.enduringStory ? {enduringStory:{...state.enduringStory}} : {}),
    // EDHREC cluster 555 — the initiative and each seat's dungeon.
    ...(state.initiative ? { initiative: state.initiative } : {}),
    ...(state.dungeons ? { dungeons: copyDungeons(state.dungeons) } : {}),
    ...(state.venturesThisTurn ? { venturesThisTurn: { ...state.venturesThisTurn } } : {}),
    // EDHREC cluster 534 — day or night, last turn's casts, a change not yet raised.
    ...(state.dayNight ? { dayNight: state.dayNight } : {}),
    ...(state.spellsCastLastTurn ? { spellsCastLastTurn: { ...state.spellsCastLastTurn } } : {}),
    ...(state.dayNightTurned ? { dayNightTurned: { changed: !!state.dayNightTurned.changed, transformed: [...(state.dayNightTurned.transformed || [])] } } : {}),
    // EDHREC cluster 541 — the turn's noncombat damage by source colour, and who descended.
    ...(Object.keys(state.noncombatDamageByColorThisTurn || {}).length ? { noncombatDamageByColorThisTurn: JSON.parse(JSON.stringify(state.noncombatDamageByColorThisTurn)) } : {}),
    ...(Object.values(state.descendedThisTurn || {}).some(Boolean) ? { descendedThisTurn: { ...state.descendedThisTurn } } : {}),
    ...(state.playerCounters ? {playerCounters:{...state.playerCounters}} : {}),
    ...(state.delayedMana?.length ? { delayedMana: state.delayedMana.map(r => ({ ...r })) } : {}),
    ...(state.delayedDepartures?.length ? { delayedDepartures: state.delayedDepartures.map(r => {
      const base = { controller: r.controller, sourceName: r.sourceName, action: r.action, after: r.after,
        ...(r.unearthId?{unearthId:r.unearthId}:{}), ...(r.dashId?{dashId:r.dashId}:{}), ...(r.blitzId?{blitzId:r.blitzId}:{}), ...(r.putId?{putId:r.putId}:{}), ...(r.warpId?{warpId:r.warpId}:{}),
        ...(r.at?{at:r.at}:{}), ...(Number.isSafeInteger(r.since)?{since:r.since}:{}),
        // EDHREC cluster 131 — the Ring's end-of-combat sacrifice is this turn's only.
        ...(Number.isSafeInteger(r.turn)?{turn:r.turn}:{}) };
      if(r.action==='return'){
        const pile=state[zoneKey(r.controller,'Graveyard')]||[],graveyardIndex=pile.findIndex(c=>c.instanceId===r.cardId&&c.graveyardObjectId===r.graveyardObjectId);
        return {...base,graveyardIndex,card:pile[graveyardIndex]?.name,graveyardObjectId:r.graveyardObjectId};
      }
      if(r.action==='returnFromExile'){
        for (const exileSeat of seatIds) {
          const pile = state[zoneKey(exileSeat, 'Exile')] || [], exileIndex = pile.findIndex(c => c.instanceId === r.cardId);
          if (exileIndex >= 0) return { ...base, exileSeat, exileIndex, card: pile[exileIndex].name, ...(r.owner ? { owner: r.owner } : {}) };
        }
        return base;
      }
      for (const battlefieldSeat of seatIds) {
        const pile = state[zoneKey(battlefieldSeat, 'Battlefield')] || [];
        const battlefieldIndex = pile.findIndex(c => c.instanceId === r.cardId);
        if (battlefieldIndex >= 0) return { ...base, battlefieldSeat, battlefieldIndex, card: pile[battlefieldIndex].name };
      }
      return base;
    }) } : {}),
    // EDHREC cluster 553 — the paradigm records, by exile index (engine/paradigm.js).
    ...(state.paradigms?.length ? { paradigms: state.paradigms.flatMap(r => {
      for (const owner of seatIds) {
        const exileIndex = (state[zoneKey(owner, 'Exile')] || []).findIndex(c => c.instanceId === r.cardId && !c.isCopy);
        if (exileIndex >= 0) return [{ controller: r.controller, owner, exileIndex, card: r.name }];
      }
      return [];
    }) } : {}),
    // EDHREC cluster 561 — epic records (engine/epic.js).
    ...(state.epicSpells?.length ? {
      epicSpells: state.epicSpells.map(r => ({
        controller: r.controller,
        owner: r.owner || r.controller,
        card: r.sourceName || r.card?.name || r.name,
        ...(r.targetCardId && isSeatId(r.targetCardId) ? { targetSeat: r.targetCardId } : {})
      }))
    } : {}),
    ...(state.delayedRebound?.length ? { delayedRebound: state.delayedRebound.flatMap(r => {
      for (const owner of seatIds) {
        const pile = state[zoneKey(owner, 'Exile')] || [];
        const exileIndex = pile.findIndex(c => c.instanceId === r.cardId && c.reboundId === r.reboundId);
        if (exileIndex >= 0) return [{ controller: r.controller, owner, exileIndex, card: pile[exileIndex].name }];
      }
      return [];
    }) } : {}),
    priority: state.priorityPlayer,
    passedInSuccession: state.passedInSuccession || 0,
    ...(pod ? { seats: seatIds.map(seatEntry), turnOrder: [...seatIds] } : {}),
    ...Object.fromEntries(seatIds.map(id => [id, side(id)])),
    stack: (state.stack || []).map(i => annihilatorCount(i.card?.ability)!==null?{
      card:i.card.originalCard.name,controller:i.controller,triggerEvent:'attack',defender:annihilatorDefender(i),
      ...(i.card.ability.grantedAnnihilator ? { grantedAnnihilator: annihilatorCount(i.card.ability) } : {}),
      triggerIndex:Math.max(0,compileAbilities(i.card.originalCard).filter(a=>a.kind==='triggered'&&triggerEventsOf(a.trigger).includes('attack'))
        .findIndex(a=>a.id===i.card.ability.id)),...(i.countered?{countered:true}:{})
    }:({
      card: i.card?.name,
      controller: i.controller,
      ...(i.countered ? { countered: true } : {}),
      ...(i.isAbility || i.card?.isAbility ? { isAbility: true } : {}),
      ...(i.isTrigger || i.card?.isTrigger ? { isTrigger: true } : {}),
      // EDHREC cluster 57 — a gift spell's promise (a seat, or false).
      ...(i.card?.giftPromised !== undefined ? { giftPromised: i.card.giftPromised } : {}),
      ...(i.castDuringOwnMain ? { castDuringOwnMain: true } : {}),
      ...(['exile', 'graveyard', 'command'].includes(i.castFrom) ? { castFrom: i.castFrom } : {}),
      // EDHREC cluster 58 — a spell cast for its dash cost.
      ...(i.card?.dashed ? { dashed: true } : {}),
      // EDHREC cluster 218 — and one cast for its blitz cost.
      ...(i.card?.blitzed ? { blitzed: true } : {}),
      // EDHREC cluster 119 — and one cast for its warp cost.
      ...(i.card?.warped ? { warped: true } : {}),
      ...(i.card?.pitched ? { pitched: true } : {}),
      ...(i.card?.evoked ? { evoked: true } : {}),
      ...(Array.isArray(i.spliced) && i.spliced.length ? { spliced: i.spliced.map(sp => ({ ...sp })) } : {})
    }))
  };
};
