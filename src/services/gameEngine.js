import {drawLimitSources} from '../engine/drawLimits';
import {offerFirstDraw} from '../engine/drawReveals';
import { activeDrawReplacements, emptyLibraryDrawRequest, dredgeOptions, dredgeDrawRequest, drawStealerFor } from '../engine/drawReplacements';
import {commandPair} from '../engine/commanderPermission';
import { emptyManaAtBoundary } from '../engine/manaPool';
import { manaRetentionFor } from '../engine/manaRetention';
import {attemptUntap,collectUntapTriggers,noteUntapStepUntaps} from '../engine/untap';
import {neverUntaps} from '../engine/hostLocks';
import { untapChoiceFor, beginUntapChoices } from '../engine/tappedHolds';
import { untapLimitsInForce, inUntapLimitClass, applyUntapLimits } from '../engine/untapLimits';
// Core MTG Commander Game State Engine

// engine/ownership imports only the seats leaf, so this cannot cycle back
// through mutations.js → gameEngine.js.
import { ownerOf, revertControlWhere } from '../engine/ownership';
import {settleLinkedControl} from '../engine/linkedControl';
// 0.4.0 W1: the turn structure lives in one place now. engine/phases imports
// only the seats leaf, so this cannot cycle either.
import { STEPS, normalizeStep, stepGrantsPriority, permissionLapsed, turnOrdinal, nextTurnOf, extraTurnOf, takePhaseGrants, turnCountShiftAfter, turnBeginsFor } from '../engine/phases';
import { skipsOpponentsExtraTurns } from '../engine/extraTurnShape';
import { activatesLoyaltyAtInstantSpeed } from '../engine/loyaltyTiming';
// EDHREC cluster 336 — the statics map, computed only when an emblem could grant instant loyalty.
const instantLoyaltyStatics = state => (state?.emblems || []).some(e => e.kind === 'quoted') ? computeStatics(state) : new Map();
import {expireAttackRequirementsAtTurn} from '../engine/attackRequirements';
// 0.7.8 W8: the shared "what is until-end-of-turn residue?" answer, so the
// end-of-turn sweep and freshOnEntry cannot drift again. engine/temporary has
// no imports of its own either — which is the whole reason it is a new leaf
// module rather than an export on mutations.js, since mutations.js already
// imports THIS file.
import { stripUntilEndOfTurn } from '../engine/temporary';
import { clearPlayerProtection, clearPlayerHexproof } from '../engine/playerProtection';
import { phaseInFor, phaseOutPermanents, phasingPermanentIds } from '../engine/phasing';
import { untapDayNight } from '../engine/dayNight';
import { computeStatics, hasLostAllAbilities, skipsDrawStep, expireCastLocks, effectiveStats } from '../engine/statics';
import { staticConditionHolds } from '../engine/staticConditions';
import { effectiveTypeLine, KEEPS_DAMAGE_LINE } from '../engine/replacements';
import { lastingPreventions } from '../engine/combatPrevention';
import { cardColors } from '../engine/colors';
import { staysTappedInUntap, staysTappedIfs, staysTappedUnlessStory, untapsDuringOthersUntap, untapsAllDuringOthersUntap, untapsAllColorsOf, untapLockClassOf } from './triggers';
// The four-seat series, step 2A: every seat's zones are reached through the
// seat vocabulary (engine/seats.js, a leaf), the turn wraps to the next LIVE
// seat, and priority opens for `activeForPriority` (engine/priorityCore.js).
import {
  DEFAULT_ORDER, seatsOf,
  isEliminated, isSeatId, asSeat, zoneKey, labelFor, opponentsOf
} from '../engine/seats';
import { activeForPriority } from '../engine/priorityCore';
import { skipsOpeningDraw, openingDrawSkipLine } from '../engine/twoPlayerOpening';
import { triggerNextMainMana } from '../engine/delayedMana';
import {observeGraveyardArrivals} from '../engine/graveyardArrivals';
import { leaveGraveyard } from '../engine/graveyardObject';

/**
 * Generates a unique instance ID for a card.
 * Timestamp + monotonic counter guarantee uniqueness within a session;
 * the random suffix guards against collisions across reloads/undo restores.
 */
let instanceIdCounter = 0;
export const generateInstanceId = (prefix) => {
  instanceIdCounter += 1;
  return `${prefix}_${Date.now().toString(36)}${instanceIdCounter.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
};

/**
 * Shuffles an array in place (Fisher-Yates)
 */
export const shuffle = (array) => {
  const newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
};

/**
 * 0.6.2 G3 — dice. One die of `sides`, 1..sides inclusive.
 *
 * Goes through Math.random like `shuffle` above, deliberately: this engine has
 * one source of randomness and adding a second (a seeded generator for dice
 * only) would make a saved game reproduce its shuffles and not its rolls.
 *
 * Callers must LOG the result before resolving anything off it — a roll whose
 * number never appears is an outcome the player cannot check, and with an AI
 * opponent that is indistinguishable from cheating.
 */
export const rollDie = (sides = 20) => {
  const faces = Math.max(2, parseInt(sides, 10) || 20);
  return 1 + Math.floor(Math.random() * faces);
};

/** `count` dice of `sides`, in roll order. */
export const rollDice = (count = 1, sides = 20) =>
  Array.from({ length: Math.max(1, parseInt(count, 10) || 1) }, () => rollDie(sides));

/**
 * EDHREC cluster 287 — one coin: true when the flipper wins (or it comes up
 * heads). The same single source of randomness as the dice, for the same
 * reason; callers go through engine/coins.js, which logs the result first.
 */
export const flipCoin = () => Math.random() < 0.5;

/**
 * Initial empty mana pool
 */
export const createEmptyManaPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

// ---------------------------------------------------------------------------
// Game setup
// ---------------------------------------------------------------------------

/**
 * The seat records for a new game — see engine/seats.js for the shape. The
 * two default seats are always written: `player` is the human unless the
 * setup seats an AI there (the 0.8.0 AI-vs-AI harness), `ai` is the opponent
 * persona. Step 2A: extra AI seats (`ai2`, `ai3`, …) are accepted as
 * `{ kind, personaId }` records — there is at most one human and it sits at
 * `player`, so every extra seat is an AI by construction.
 */
const normalizeSeats = (seats, opponentId) => {
  const records = {
    player: seats?.player?.kind === 'ai'
      ? { kind: 'ai', personaId: seats.player.personaId || null }
      : { kind: 'human', personaId: null },
    ai: { kind: 'ai', personaId: seats?.ai?.personaId || opponentId || null }
  };
  Object.keys(seats || {}).forEach(id => {
    if (id === 'player' || id === 'ai' || !isSeatId(id)) return;
    records[id] = { kind: 'ai', personaId: seats[id]?.personaId || null };
  });
  return records;
};

// The opening log lines spell the two default seats as they always have;
// every other seat is its stable log token (`AI2 designated Commander: …`).
const OPENING_LABEL = { player: 'Player', ai: 'AI' };
const openingLabel = (seat) => OPENING_LABEL[seat] || labelFor(seat);

/** `order` rotated so that `lead` sits at index 0. */
const rotateToLead = (order, lead) => {
  const idx = order.indexOf(lead);
  return idx <= 0 ? [...order] : [...order.slice(idx), ...order.slice(0, idx)];
};

/**
 * Seat a game from a POD — the four-seat series, step 2A (§0.4 M3 of the
 * plan: the pod rides its own key, `setupData.seats` stays the two-seat
 * object the greeting reads).
 *
 *   initializeGameFromSeats({
 *     pod: { seats: [{ id, kind, personaId, deck, commander, startingLife }, …], firstSeat },
 *     opponentId
 *   })
 *
 * One entry per seat in SEATING order (`player`, `ai`, `ai2`, `ai3`); the
 * pod must seat `player` and `ai` — the two default seats every reader
 * assumes. Every per-seat key is written for every seat (ids minted with the
 * seat id as prefix — `ai2_…`, `ai2_cmd_…`), seven cards are drawn per seat,
 * the four side-keyed trackers are seeded per seat, and every seat starts
 * `deciding` its mulligan (CR 103.5 — the pod mulligan is per seat; the
 * table's effect walks AI seats in turn order from the first seat). The
 * `seats` map is built through `normalizeSeats`; `turnOrder` is the seating
 * rotated so `firstSeat` sits at index 0 (a random first player is a
 * rotation — `turnNumber` counts rounds from that seat and never ticks
 * mid-round), and the first seat is the active player. `opponentId` falls
 * back to the `ai` seat's persona in a pod of three or more (at two seats:
 * `'jace'`, the fallback `initializeGame` has always written).
 *
 * TWO SEATS IS THE SPECIAL CASE: for a `player` + `ai` pod led by `player`
 * the output has EXACTLY the key set and values `initializeGame` has always
 * written, plus `startingLife` (EDHREC cluster 144: each seat's opening life,
 * "your starting life total") and `twoPlayerOpening` (0.101.0: the opening
 * rules of a two-player game, engine/twoPlayerOpening.js) — no `turnOrder`, no `spellStopsThisTurn`/`spellStopIds`, no
 * `eliminationSweeps` (those are written only for a pod of three or more, or
 * when the seating is not the default order), and the two-seat opening lines
 * unchanged. Every stored two-seat state stays the shape it was; the pod adds
 * keys, never changes one.
 *
 * Other setup fields (`sandbox`) are the table's, not the state's, and are
 * not read here.
 */
export const initializeGameFromSeats = ({ pod, opponentId } = {}) => {
  const seen = new Set();
  const seatList = [];
  (Array.isArray(pod?.seats) ? pod.seats : []).forEach(entry => {
    if (!isSeatId(entry?.id) || seen.has(entry.id)) return;
    seen.add(entry.id);
    seatList.push(entry);
  });
  if (!seen.has('player') || !seen.has('ai')) {
    throw new Error('initializeGameFromSeats: the pod must seat "player" and "ai" (the two default seats).');
  }

  const order = seatList.map(e => e.id);
  const n = order.length;
  const lead = order.includes(pod?.firstSeat) ? pod.firstSeat : order[0];
  const turnOrder = rotateToLead(order, lead);

  // Format decks with unique instanceIds. The commander is excluded from the
  // library by name.
  const prepareLibrary = (deckList, seat, commanders) =>
    (deckList || [])
      .filter(card => !commanders.some(commander => card.name === commander.name))
      .map(card => ({
        ...card,
        instanceId: generateInstanceId(seat),
        // 0.3.2 T1: owner is stamped once, at the only sites that mint a card
        // instance, and never re-derived from whichever array the card is in.
        owner: seat,
        tapped: false,
        counters: 0,
        summoningSickness: true
      }));

  // Libraries and hands first, commanders after, in seat order — the order
  // the two-seat setup has always minted in (the id counter and the random
  // sequence are consumed identically).
  const minted = seatList.map(entry => {
    const commanders = entry.commanders || (entry.commander ? [entry.commander] : []);
    if (!Array.isArray(commanders) || commanders.length > 2 || commanders.length === 2 && !commandPair(commanders[0], commanders[1])) {
      // EDHREC cluster 550 — two commanders are a commander and its
      // Background or two partners (CR 702.124); each has its own entry,
      // commander tax and commander damage below.
      throw new Error('Two commanders must pair: Choose a Background requires a commander with that ability and a legendary Background enchantment; partners must share a partner ability.');
    }
    const commander = commanders[0] || null;
    const library = shuffle(prepareLibrary(entry.deck, entry.id, commanders));
    return {
      seat: entry.id,
      commander, commanders,
      hand: library.slice(0, 7),
      library: library.slice(7),
      life: Math.max(1, parseInt(entry.startingLife, 10) || 40)
    };
  });

  const logMessages = ['Game Started!'];
  minted.forEach(({ seat, commanders }) => {
    commanders.forEach(commander => logMessages.push(`${openingLabel(seat)} designated Commander: ${commander.name}`));
  });
  logMessages.push(n > 2 ? 'All players draw 7 cards.' : 'Both players draw 7 cards.');

  // Set up commanders
  minted.forEach(m => {
    const mintCommander = commander => ({
      ...commander,
      instanceId: generateInstanceId(`${m.seat}_cmd`),
      owner: m.seat, isCommander: true, tapped: false, counters: 0, summoningSickness: true
    });
    m.cmdInstance = m.commander ? mintCommander(m.commander) : null;
    m.additional = m.commanders.slice(1).map(commander => ({commander: mintCommander(commander), taxCount: 0, inZone: true}));
  });

  const seatsObject = {};
  seatList.forEach(entry => { seatsObject[entry.id] = { kind: entry.kind, personaId: entry.personaId }; });

  const state = {};
  minted.forEach(({ seat, library, hand, cmdInstance, additional, life }) => {
    state[zoneKey(seat, 'Library')] = library;
    state[zoneKey(seat, 'Hand')] = hand;
    state[zoneKey(seat, 'Battlefield')] = [];
    state[zoneKey(seat, 'Graveyard')] = [];
    state[zoneKey(seat, 'Exile')] = [];
    state[zoneKey(seat, 'CommandZone')] = {
      commander: cmdInstance,
      taxCount: 0,
      inZone: true,
      ...(additional.length ? {additional} : {})
    };
    state[zoneKey(seat, 'Life')] = life;
    state[zoneKey(seat, 'ManaPool')] = createEmptyManaPool();
  });
  // EDHREC cluster 144 — "your starting life total" (Angel of Destiny,
  // Cosmos Elixir) is each seat's opening life; threat.js reads it too.
  state.startingLife = Object.fromEntries(minted.map(({ seat, life }) => [seat, life]));
  // 0.8.4 S18 — phasing's holding zones (engine/phasing.js): a phased-out
  // permanent waits here, treated as though it does not exist, until its
  // controller's next untap step.
  order.forEach(seat => { state[zoneKey(seat, 'PhasedOut')] = []; });
  // 0.8.4 S18 — a player's protection from everything / locked life
  // total, keyed by side (engine/playerProtection.js).
  state.playerProtection = {};

  state.stack = [];
  state.monarch = null;
  state.currentPhase = 'untap'; // See engine/phases.js — STEPS is the whole turn
  state.activePlayer = turnOrder[0];
  // 0.4.0 W2: who may act right now, and how many players have passed in
  // succession without doing anything. Untap grants no priority (CR 117.5),
  // which is why this starts null rather than at the active player.
  state.priorityPlayer = null;
  state.passedInSuccession = 0;
  state.turnNumber = 1;
  state.hasPlayedLandThisTurn = false;
  state.landsPlayedThisTurn = 0;
  // 0.4.2 Y5 — per-side spell counts, cleared each turn. "First noncreature
  // spell each turn" is unreadable without them, and approximating it as
  // "every spell" would make Esper Sentinel strictly stronger than printed.
  state.spellsCastThisTurn = Object.fromEntries(order.map(s => [s, { all: 0, noncreature: 0 }]));
  state.lifeLostThisTurn = Object.fromEntries(order.map(s => [s, 0]));
  state.lifeGainedThisTurn = Object.fromEntries(order.map(s => [s, 0]));
  // 0.7.19 — DAMAGE dealt to each player this turn, the narrower sibling of
  // the tracker above (Spinerock Knoll). Seeded here so a fresh match has the
  // field and JSON round-trips it (matchPersistence).
  state.damageToPlayersThisTurn = Object.fromEntries(order.map(s => [s, 0]));
  // EDHREC — tokens created and attackers declared this turn, per seat
  // (Idol of Oblivion, Minas Tirith); cleared with the turn below.
  state.tokensCreatedThisTurn = Object.fromEntries(order.map(s => [s, 0]));
  state.attackedWithThisTurn = Object.fromEntries(order.map(s => [s, 0]));
  // Commander damage RECEIVED, keyed by defending side then attacking commander id
  state.commanderDamage = Object.fromEntries(order.map(s => [s, {}]));
  order.forEach(seat => { state[zoneKey(seat, 'DeckedOut')] = false; });
  state.gameOver = null; // { winner, reason, detail } once the game ends
  // Which planeswalker the AI is playing as (0.6.1). Lives in gameState so
  // a resumed match faces the same opponent it was started against — the
  // save slot is the whole state, and nothing else survives a reload. In a
  // POD (three seats or more) it falls back to the `ai` seat's persona; at
  // two seats the fallback is `'jace'` as it has always been — the persona
  // is NOT consulted, so `initializeGame(…, { seats: { ai: { personaId } } })`
  // with no `opponentId` keeps its pre-series `'jace'` (pinned).
  state.opponentId = opponentId || (n > 2 ? seatsObject.ai?.personaId : null) || 'jace';
  // 0.8.0 S2 — who sits where. A human at `player` and an AI at `ai` unless
  // the setup says otherwise (an AI in the player's seat is the AI-vs-AI
  // harness); one record per extra seat. Lives in gameState for the same
  // reason `opponentId` does: a resumed match must be played by the same
  // agents it was started with.
  state.seats = normalizeSeats(seatsObject, opponentId);
  state.mulliganPhase = true;
  order.forEach(seat => { state[zoneKey(seat, 'MulliganCount')] = 0; });
  // 'deciding', 'putting_back' (a human seat only), 'kept'
  order.forEach(seat => { state[zoneKey(seat, 'MulliganState')] = 'deciding'; });
  state.logHistory = logMessages;

  // The pod's own fields — absent from a two-seat game in the default order,
  // so nothing stored changes shape (engine/seats.js reads the default
  // seating for a state with no `turnOrder`).
  if (n > 2 || turnOrder.some((seat, i) => seat !== DEFAULT_ORDER[i])) state.turnOrder = turnOrder;
  // 0.101.0 — no free mulligan and no first draw for the starting player: the
  // two-player game's opening rules, gone once its first turn has ended.
  if (n === 2) state.twoPlayerOpening = true;
  if (n > 2) {
    // §0.4 M11 — the human's opponent-spell stops this turn (the table
    // increments it, engine/stops.js reads it, the turn wrap resets it), and
    // beside it the ids of the objects those stops were spent on (4D's fourth
    // fix pass: the cap's reader needs WHICH as well as HOW MANY, or a re-ask
    // about the window the human is sitting in revokes it).
    state.spellStopsThisTurn = 0;
    state.spellStopIds = [];
    // §7 — the ordinal of the last elimination sweep (engine/elimination.js).
    state.eliminationSweeps = 0;
  }
  return state;
};

/**
 * Initializes a standard two-seat game — the positional setup every caller
 * has used since 0.1, kept as a thin adapter over `initializeGameFromSeats`.
 * Its output for the same inputs is byte-for-byte what it always was (pinned
 * by the setup tests): the two-seat pod led by `player`. `options.seats` is
 * the 0.8.0 `{ player: { kind, personaId }, ai: { personaId } }` object;
 * `options.firstSeat` (0.101.0) the seat that plays first, `player` when it
 * is left out.
 */
export const initializeGame = (playerDeckList, aiDeckList, playerCommanderCard, aiCommanderCard, options = {}) =>
  initializeGameFromSeats({
    pod: {
      seats: [
        {
          id: 'player',
          kind: options.seats?.player?.kind,
          personaId: options.seats?.player?.personaId,
          deck: playerDeckList,
          commander: playerCommanderCard,
          ...(options.commanders?.player ? {commanders: options.commanders.player} : {}),
          startingLife: options.startingLife?.player
        },
        {
          id: 'ai',
          kind: 'ai',
          personaId: options.seats?.ai?.personaId,
          deck: aiDeckList,
          commander: aiCommanderCard,
          ...(options.commanders?.ai ? {commanders: options.commanders.ai} : {}),
          startingLife: options.startingLife?.ai
        }
      ],
      firstSeat: options.firstSeat || 'player'
    },
    opponentId: options.opponentId
  });

/** Would the next card `seat` draws be the first of its own draw step? (A card drawn in the upkeep before is not.) */
const firstDrawOfDrawStep = (state, seat) => state.currentPhase === 'draw' && state.activePlayer === seat && !(state.drawStepDraws ?? state.drawsThisTurn?.[seat]);

/**
 * Draws n cards for a side, marking deckedOut when the library runs dry.
 * All draw effects should funnel through here so decking is never missed.
 * Any seat's library and hand; an unknown token reads as the AI's, the bias
 * the key ternaries this replaced always had.
 */
export const drawCards = (state, side, n = 1, options = {}) => {
  const seat = asSeat(side, 'ai');
  const libKey = zoneKey(seat, 'Library');
  const handKey = zoneKey(seat, 'Hand');
  const deckedKey = zoneKey(seat, 'DeckedOut');

  let next = {...state, [libKey]:[...(state[libKey] || [])], [handKey]:[...(state[handKey] || [])],
    logHistory:[...(state.logHistory || [])]};
  let count = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  let logged = false, drawnCount = 0;
  const added = [];
  for (let i = 0; i < count; i++) {
    // Deck D — the draw replacements (engine/drawReplacements.js), read per
    // draw event. An empty library under Out of the Tombs or Laboratory Maniac
    // PARKS the replacement instead of decking out; an empty hand under Phial
    // of Galadriel makes this event two cards (once — the hand is no longer
    // empty for the next one).
    const limit=drawLimitSources(next,seat)[0];
    if(limit&&(next.drawsThisTurn?.[seat]||0)>=1){
      next={...next,logHistory:[...next.logHistory,`[Draw limit] "${limit.name}": ${labelFor(seat)} has already drawn a card this turn.`]};
      break;
    }
    const replacements = activeDrawReplacements(next, seat);
    // EDHREC cluster 109 — dredge: a card in the seat's graveyard offers to
    // replace this draw while the library can pay it. The choice parks (the
    // dredge resumer settles it and draws what is still owed); the one draw
    // the resumer makes on "draw a card" skips the offer, or it would ask again.
    if (!options.skipDredge && next[libKey].length) {
      const dredges = dredgeOptions(next, seat);
      if (dredges.length) {
        next = {...next, pendingResolutionChoice:dredgeDrawRequest({controller:seat, options:dredges, remainingDraws:count - i - 1, stolenDraw:!!options.stolenDraw}),
          logHistory:[...next.logHistory, `[Replacement] ${labelFor(seat)} may dredge instead of drawing (${dredges.map(d => `"${d.source.name}"`).join(', ')}).`]};
        break;
      }
    }
    // EDHREC cluster 160 — Notion Thief: an opponent's draw other than the
    // first in their own draw step is skipped and the Thief's controller
    // draws instead (a draw event of theirs, with their own replacements).
    // The draw it makes is not taken again, so two Thieves cannot loop.
    if (!options.stolenDraw) {
      const firstNow = firstDrawOfDrawStep(next, seat);
      const thief = !firstNow && drawStealerFor(next, seat);
      if (thief) {
        added.shift();
        next = {...next, logHistory:[...next.logHistory,
          `[Replacement] "${thief.source.name}": ${labelFor(seat)} skips that draw and ${labelFor(thief.seat)} draws a card instead.`]};
        next = drawCards(next, thief.seat, 1, {stolenDraw:true});
        next = {...next, [libKey]:[...(next[libKey] || [])], [handKey]:[...(next[handKey] || [])], logHistory:[...(next.logHistory || [])]};
        const asked = next.pendingResolutionChoice;
        if (asked && asked !== state.pendingResolutionChoice) {
          // The thief is asked about its own draw: the draws `seat` still owes follow its answer (CR 121.2).
          if (count - i - 1 > 0) next = {...next, pendingResolutionChoice:{...asked, payload:{...asked.payload, continuations:[...(asked.payload?.continuations || []),
            {controller:seat, mutations:[{type:'DRAW_CARDS', controller:seat, amount:count - i - 1}], context:{deferStateBasedActions:true}}]}}};
          break;
        }
        continue;
      }
    }
    if (!next[libKey].length) {
      const rep = replacements.find(r => r.kind === 'emptyLibraryWin') || replacements.find(r => r.kind === 'emptyLibraryReturn');
      if (rep) {
        const candidates = rep.kind === 'emptyLibraryReturn'
          ? (next[zoneKey(seat, 'Graveyard')] || []).filter(c => /\bcreature\b/i.test(String(c?.typeLine || ''))) : [];
        next = {...next, pendingResolutionChoice:emptyLibraryDrawRequest({controller:seat, replacement:rep, candidates, remainingDraws:count - i - 1}),
          logHistory:[...next.logHistory, `[Replacement] "${rep.source.name}": ${labelFor(seat)} would draw a card from an empty library.`]};
        break;
      }
      next = {...next, [deckedKey]:true, logHistory:[...next.logHistory,
        `System: ${labelFor(seat)} attempts to draw from an empty library — that's a game loss!`]};
      break;
    }
    // CR 614.5, 616.1f — a doubler applies once to a draw and never again to
    // the cards it added, but another doubler does: two of them draw four.
    // `added` holds the added cards still owed, each as the list of doublers
    // that made it. The one that asks for an empty hand comes first, for with
    // a card drawn it no longer applies.
    const spent = added.shift() || [];
    const firstOfStep = firstDrawOfDrawStep(next, seat);
    const doubles = {emptyHandDrawTwo:!next[handKey].length, drawTwo:true, exceptFirstDrawTwo:!firstOfStep};
    for (const kind of Object.keys(doubles)) for (const doubler of doubles[kind] ? replacements : []) {
      if (doubler.kind !== kind || spent.includes(doubler.source.instanceId)) continue;
      spent.push(doubler.source.instanceId);
      count += 1; added.unshift([...spent]);
      next = {...next, logHistory:[...next.logHistory, kind === 'emptyHandDrawTwo'
        ? `[Replacement] "${doubler.source.name}": ${labelFor(seat)} has no cards in hand — draws two cards instead of one.`
        : `[Replacement] "${doubler.source.name}": ${labelFor(seat)} draws two cards instead of one.`]};
    }
    const card = state.mulliganPhase ? next[libKey][0] : { ...next[libKey][0], drawnAtTurn: turnOrdinal(next) }, drawIndex = (next.drawsThisTurn?.[seat] || 0) + 1;
    // EDHREC — Orcish Bowmasters' exception ("except the first one they draw
    // in each of their draw steps") reads this off the event: the first draw
    // of the drawer's own draw step.
    const firstOfDrawStep = firstDrawOfDrawStep(next, seat);
    next = {...next, [libKey]:next[libKey].slice(1), [handKey]:[...next[handKey], card],
      drawsThisTurn:{...(next.drawsThisTurn || {}), [seat]:drawIndex},
      ...(next.currentPhase === 'draw' && next.activePlayer === seat ? {drawStepDraws:(next.drawStepDraws ?? next.drawsThisTurn?.[seat] ?? 0) + 1} : {}),
      pendingDrawEvents:[...(next.pendingDrawEvents || []), {type:'draw', controller:seat, subject:card, payload:{drawIndex, firstOfDrawStep}}],
      logHistory:next.logHistory};
    drawnCount++;
    if (drawIndex === 1 && !state.mulliganPhase) {
      const before = next;
      next = offerFirstDraw(next, seat, card, count - i - 1, generateInstanceId);
      if (next !== before) {next = {...next, logHistory:[...before.logHistory, `${labelFor(seat)} draws a card.`, ...next.logHistory.slice(before.logHistory.length)]};logged = true;}
      if (next.pendingResolutionChoice?.resumeKey === 'firstDrawReveal') break;
    }
  }
  const unlogged = drawnCount - (logged ? 1 : 0);
  if (unlogged > 0) next = {...next, logHistory:[...next.logHistory,
    `${labelFor(seat)} draws ${unlogged === 1 ? 'a card' : `${unlogged} cards`}.`]};
  return next;
};

// ---------------------------------------------------------------------------
// The turn
// ---------------------------------------------------------------------------

/**
 * `pile.map(fn)` that keeps the array's IDENTITY when no element changed
 * (the four-seat plan §10.6, item 2): the sweeps below run on every seat's
 * every zone at every step, and a lane whose battlefield array is the same
 * object as before can skip its render. An absent pile becomes `[]`, as the
 * sweeps have always written it.
 */
const mapKeepingIdentity = (pile, fn) => {
  if (!Array.isArray(pile)) return [];
  let changed = false;
  const mapped = pile.map(card => {
    const next = fn(card);
    if (next !== card) changed = true;
    return next;
  });
  return changed ? mapped : pile;
};

/** Field-for-field equality of two flat card objects (own keys, `Object.is` values). */
const sameFields = (a, b) => {
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every(k => Object.prototype.hasOwnProperty.call(b, k) && Object.is(a[k], b[k]));
};

/**
 * `stripUntilEndOfTurn`, returning the SAME object when the card carried no
 * residue — the teardown always clones, so identity has to be restored here
 * for `mapKeepingIdentity` to see an untouched pile.
 */
// EDHREC cluster 364 — Ancient Adamantoise: "Damage isn't removed from this
// creature during cleanup steps." (CR 514.2's exception), read at the sweep.
const stripResidue = (card) => {
  // EDHREC cluster 338 — keeping what lasts until a player's next turn.
  const clean = stripUntilEndOfTurn(card, { keepNextTurn: true });
  if (card.damageMarked > 0 && String(card.rulesText || '').split('\n').some(line => KEEPS_DAMAGE_LINE.test(line.trim()))) {
    clean.damageMarked = card.damageMarked;
    if (card.damageDeathtouch) clean.damageDeathtouch = true;
  }
  return sameFields(clean, card) ? card : clean;
};

// The zones at rest the end-of-turn sweep reaches beside the battlefield —
// per seat (see the 0.7.10 note inside `progressPhase`).
const REST_ZONES_SWEPT_AT_END_OF_TURN = ['Graveyard', 'Exile', 'Hand', 'Library', 'PhasedOut'];

/**
 * EDHREC cluster 122 — the turn that begins when this one ends
 * (`engine/phases.js` `nextTurnOf`), with the replacement that skips a
 * waiting extra turn read here, where the turn would begin: "If an opponent
 * would begin an extra turn, that player skips that turn instead" (Trouble in
 * Pairs) — a live copy on any opponent's battlefield. `logs` say which turns
 * were passed over and why.
 */
export const upcomingTurn = (state) => {
  const skippers = new Map();
  let statics = null;
  const skip = (record) => {
    statics = statics || computeStatics(state);
    const by = opponentsOf(state, record.seat).flatMap(side => state[zoneKey(side, 'Battlefield')] || [])
      .find(c => !c.phasedOut && skipsOpponentsExtraTurns(c) && !hasLostAllAbilities(statics, c));
    if (by) skippers.set(record.id, by);
    return !!by;
  };
  const next = nextTurnOf(state, skip);
  const logs = next.skipped.map(r => skippers.has(r.id)
    ? `[Turn] ${labelFor(r.seat)} skips the extra turn${r.source ? ` from "${r.source}"` : ''} ("${skippers.get(r.id).name}").`
    : `[Turn] ${labelFor(r.seat)}'s extra turn${r.source ? ` from "${r.source}"` : ''} is not taken — that player has left the game.`);
  // EDHREC cluster 153 — the turns a pending "skip your next turn" took.
  logs.push(...(next.turnsSkipped || []).map(r => `[Turn] ${labelFor(r.seat)} skips ${r.extra ? 'an extra turn' : 'their turn'}.`));
  return { ...next, logs };
};

/** End damage and duration effects before cleanup triggers receive priority. */
export const clearCleanupEffects = (state) => {
  // EDHREC cluster 122 — the next turn may be an extra one (or the turn order
  // resuming after a chain of them); every "the turn about to begin" read
  // below takes it from the one answer.
  const upcoming=upcomingTurn(state);
  const seats=seatsOf(state),nextActivePlayer=upcoming.activePlayer,nextTurnNumber=upcoming.turnNumber;
  const newLogs=[...state.logHistory];let updatedState={...state};
  if(state.attackRequirements?.length)updatedState.attackRequirements=state.attackRequirements.filter(r=>r.duration!=='thisTurn');
    // Cleanup temporary end-of-turn buffs (Heroic Intervention, Overwhelming
    // Stampede, etc.). 0.7.8 W8 — this used to be 48 lines of deletes that
    // `freshOnEntry` had a SECOND, shorter copy of; the two drifted for six
    // fields and the drift shipped. Both now ask engine/temporary.js, which
    // carries every rationale that used to live here (0.3.2 T3's granted
    // haste, 0.3.4 V4's exact tempGrants teardown, 0.6.0 E7b's marked damage,
    // 0.7.0 P7's crewed Vehicle restore). This sweep has NO extras of its
    // own — that it needed none is itself the evidence the two lists were one
    // list, badly copied.
    //
    // 0.7.10 review — and every OTHER zone too, because residue leaves the
    // battlefield on the object that carried it. Executed pre-tag: a Sol Ring
    // animated into a 4/4 that died the same turn sat in the graveyard as a
    // CREATURE-typed 4/4 for the rest of the game — freshOnEntry strips on
    // battlefield ENTRY and this sweep used to reach only the two
    // battlefields, so nothing ever restored a card at rest. That misreads
    // CR 400.7/121.7 (a card off the battlefield has its printed
    // characteristics) everywhere a zone is READ: "return a creature card
    // from your graveyard" offered the rock. Crew's type line had leaked this
    // way since 0.7.0; Y1's animation widened it to power and toughness.
    // ONE sweep over everything, through the same shared teardown, rather
    // than chasing the N battlefield-exit sites — the W8 drift lesson.
    // Residue is therefore visible off-battlefield only within the turn it
    // was granted, which is also exactly how long it was ever real.
    // 0.8.4 S18 — and the phasing holding zones, which are neither
    // battlefield nor at rest: an until-end-of-turn pump on a creature that
    // phased out must not come back with it.
    // 2A — every seat's zones, and a pile with nothing to strip keeps its
    // identity. "Until end of turn" effects a departed seat created end here
    // too: CR 800.4a does not end them.
    // EDHREC cluster 57 — a player's own hexproof ("You and permanents you
    // control gain hexproof until end of turn") lapses with the same sweep.
    updatedState = clearPlayerHexproof(updatedState);
    seats.forEach(seat => {
      const fieldKey = zoneKey(seat, 'Battlefield');
      updatedState[fieldKey] = mapKeepingIdentity(state[fieldKey], stripResidue);
      REST_ZONES_SWEPT_AT_END_OF_TURN.forEach(suffix => {
        const key = zoneKey(seat, suffix);
        updatedState[key] = mapKeepingIdentity(state[key], stripResidue);
      });
    });

    // 0.3.2 T3: "gain control … until end of turn" ends here. The permanent
    // goes back to its owner's battlefield, tapped state and all — Act of
    // Treason famously hands back a creature that just attacked.
    const beforeControlLog=(updatedState.logHistory||[]).length;
    updatedState = settleLinkedControl(updatedState,{endOfTurn:true});
    newLogs.push(...(updatedState.logHistory||[]).slice(beforeControlLog));
    // EDHREC cluster 433 — and "until the end of your next turn" (Treasure
    // Nabber): the turn its stamp names.
    const control = revertControlWhere(updatedState, (card) => card.controlUntilEndOfTurn === true ||
      (Number.isFinite(card.controlUntilOrdinal) && turnOrdinal(updatedState) >= card.controlUntilOrdinal));
    if (control.changed) {
      updatedState = control.state;
      control.reverted.forEach(({ card }) =>
        newLogs.push(`[Control] "${card.name}" returns to its owner at end of turn.`));
    }

    // 0.6.2 G1 — close the impulse-exile windows that ran out with this turn.
    //
    // Measured against the turn that is about to BEGIN, not the one ending: a
    // window that says "until end of turn" is still open for every priority
    // window inside that turn, and only shut once the turn is over. Asking
    // `state` here would have compared the window against its own turn and
    // found it open forever. The stamp is
    // stripped rather than left to `castableFromExile` alone: the read answer
    // already refuses a lapsed window, but a stamp left on the card keeps the
    // exile pile advertising a cast the player cannot make, and a silent
    // disappearance is exactly the "card I watched vanish" complaint.
    //
    // E12a's unbounded permissions carry no `expiresAfterTurn` and are never
    // touched — `permissionLapsed` is the one answer that decides.
    // 0.7.19 — a lapsing permission may name where the card GOES (Chaos Wand:
    // "put the exiled cards that weren't cast this way on the bottom of that
    // library in a random order"). Collected here and applied after the sweep,
    // to the card's OWNER's library — ownership and `permission.by` are
    // routinely different, and bottoming a stolen card into the thief's deck
    // would be a real card swap nobody asked for.
    // 2A — the clock is positional (phases.js `turnOrdinal` reads the
    // seating), so the probe carries `turnOrder` beside the turn about to
    // begin; without it a pod's ordinals would be computed for two seats.
    const bottomed = [];
    const nextClock = { turnNumber: nextTurnNumber, activePlayer: nextActivePlayer, turnOrder: state.turnOrder,
      ...(upcoming.currentExtraTurn ? { currentExtraTurn: upcoming.currentExtraTurn } : {}) };
    const sweepWindows = (pile, pileSeat) => {
      if (!(pile || []).some(card => card?.castPermission)) return pile || [];
      return pile.flatMap(card => {
        if (!permissionLapsed(card.castPermission, nextClock)) return [card];
        if (card.castPermission.onLapse === 'bottomLibrary') {
          const stripped = { ...card };
          delete stripped.castPermission;
          // Exile is owner-keyed (CR 400.3), so the pile it sat in is the best
          // hint `ownerOf` can be given when the card carries no owner stamp.
          bottomed.push({ card: stripped, hint: pileSeat });
          newLogs.push(`[Window] "${card.name}" was not cast — ${card.castPermission.sourceName || 'the effect'} puts it on the bottom of its owner's library.`);
          return [];
        }
        const closed = { ...card };
        delete closed.castPermission;
        newLogs.push(`[Window] "${card.name}" can no longer be played from exile — ${card.castPermission.sourceName || 'the effect'}'s window has closed.`);
        return [closed];
      });
    };
    seats.forEach(seat => {
      const key = zoneKey(seat, 'Exile');
      updatedState[key] = sweepWindows(updatedState[key] ?? state[key], seat);
    });
    bottomed.forEach(({ card, hint }) => {
      const libKey = zoneKey(ownerOf(card, hint), 'Library');
      const lib = updatedState[libKey] ?? state[libKey] ?? [];
      updatedState[libKey] = [...lib, card];
    });

  updatedState.flashThisTurn={};
  updatedState.castLockThisTurn=[];
  delete updatedState.noAttacksThisTurn;
  delete updatedState.hexproofStrippedBy;
  delete updatedState.lifeGainLocksThisTurn;
  // EDHREC cluster 527 — Angel's Grace's "this turn" and "until end of turn".
  delete updatedState.gameResultLocksThisTurn;
  delete updatedState.lifeFloorsThisTurn;
  // EDHREC cluster 155 — Single Combat's lock ends with its caster's next turn.
  if(state.castLocksUntil?.length)updatedState.castLocksUntil=expireCastLocks(state.castLocksUntil,state.activePlayer,turnOrdinal(state),upcoming.departed);
  // EDHREC cluster 505 — Reflector Mage's lock ends as its controller's next turn begins.
  if(state.nameCastLocks?.length)updatedState.nameCastLocks=state.nameCastLocks.filter(l=>!turnBeginsFor(upcoming,l.until));
  updatedState.nextSpellUncounterable={};
  updatedState.uncounterableThisTurn={};
  updatedState.tokenMultipliersThisTurn={};
  updatedState.nextSpellImprovise={};
  // EDHREC cluster 536 — but for a shield made "until your next turn".
  { const lasting=lastingPreventions(updatedState.combatPreventionEffects,upcoming);
    if(lasting.length)updatedState.combatPreventionEffects=lasting;else delete updatedState.combatPreventionEffects; }
  delete updatedState.temporaryManaBonuses;
  seats.forEach(seat=>{
    updatedState[zoneKey(seat,'ManaPool')]=emptyManaAtBoundary(updatedState[zoneKey(seat,'ManaPool')],turnOrdinal(nextClock),manaRetentionFor(updatedState,seat));
    const key=zoneKey(seat,'Battlefield');
    updatedState[key]=mapKeepingIdentity(updatedState[key],c=>c.floatingFrom?{...c,floatingFrom:undefined}:c);
  });
  return {...updatedState,logHistory:newLogs};
};

/**
 * Steps to the next phase in MTG Commander
 */
export const progressPhase = (state) => {
  const phaseOrder = STEPS;
  // A pre-0.4.0 snapshot says `combat`; it resumes at declare attackers.
  const currentIndex = phaseOrder.indexOf(state.currentPhase==='cleanup'?'end':normalizeStep(state.currentPhase));
  let nextIndex = currentIndex + 1;
  let nextActivePlayer = state.activePlayer;
  let nextTurnNumber = state.turnNumber;
  let nextHasPlayedLandThisTurn = state.hasPlayedLandThisTurn;
  // EDHREC cluster 534 — the turn this call ends, for the untap step's day/night check.
  let endedTurn = null;
  // EDHREC cluster 542 — does this call begin a turn (the wrap below)?
  let turnBegins = false;
  const newLogs = [...state.logHistory];
  // Every seat at the table in turn order — eliminated seats included: their
  // zones still exist and the sweeps below must keep reaching them.
  const seats = seatsOf(state);

  let updatedState = { ...state };

  // EDHREC cluster 61 — the additional combat phase. A grant (the
  // ADD_COMBAT_PHASE applier) names the phase GROUP it follows; as that group
  // ends here, the rest of the turn is laid out as a QUEUE of steps — the
  // combat, its additional main phase when the grant carries one, then
  // whatever the turn still owed — and this function takes the queue's head
  // until it drains. "end" is always the queue's last entry, so the wrap
  // below runs only once the queue is empty; the additional end step keeps
  // its own count. A grant inside an additional combat queues behind it.
  // EDHREC cluster 542 — and so do an additional beginning phase and an
  // additional upkeep step (`extraPhases`), taken with it as their group
  // ends, the most recently created first (engine/phases.js `takePhaseGrants`).
  const leaving = normalizeStep(state.currentPhase === 'cleanup' ? 'end' : state.currentPhase);
  {
    const taken = takePhaseGrants(state, leaving);
    let phaseQueue = taken.phaseQueue;
    if (taken.combat) {
      const grant = taken.combat;
      updatedState.pendingCombatUntap = grant.untapAtCombat
        ? { filter: grant.untapAtCombat, controller: grant.controller, source: grant.source } : null;
      // EDHREC cluster 542 — the rules that combat is played under (Bumi,
      // Unleashed: only land creatures attack), in force from its beginning.
      if (grant.rules) updatedState.pendingCombatRules = { ...grant.rules, source: grant.source || null };
      else delete updatedState.pendingCombatRules;
      newLogs.push(`--- Additional combat phase${(grant.count || 1) > 1 ? 's' : ''}${grant.main ? ' and main phase' : ''}${grant.source ? ` ("${grant.source}")` : ''} ---`);
    }
    if (phaseQueue.length) {
      nextIndex = phaseOrder.indexOf(phaseQueue[0]);
      phaseQueue = phaseQueue.slice(1);
    }
    updatedState.phaseQueue = phaseQueue;
    updatedState.extraCombats = taken.extraCombats;
    if (taken.phases.length) {
      if (taken.extraPhases.length) updatedState.extraPhases = taken.extraPhases; else delete updatedState.extraPhases;
    }
  }

  // 0.7.19 — an additional end step (Y'shtola Rhul: "there is an additional
  // end step after this step"). Consumed FIRST on the way out of the last
  // step: the turn does NOT wrap, so until-end-of-turn effects, control
  // reversion and the exile-window sweeps stay live through the extra step
  // and run when the turn really ends. `endStepOrdinal` re-keys the
  // once-per-step trigger latch (so beginning-of-end-step triggers fire
  // again) and answers "is it the first end step of the turn".
  if (nextIndex >= phaseOrder.length && (state.extraEndSteps || 0) > 0) {
    const extra = {
      ...state,
      currentPhase: 'end',
      extraEndSteps: state.extraEndSteps - 1,
      endStepOrdinal: (state.endStepOrdinal || 1) + 1,
      priorityPlayer: stepGrantsPriority('end') ? activeForPriority(state) : null,
      passedInSuccession: 0,
      logHistory: [...state.logHistory,
        '--- Additional end step ---',
        `${labelFor(state.activePlayer)} entering END Phase (additional).`]
    };
    // CR 500.4 — pools empty at the end of each step, this transition
    // included; the pre-float tags die with the mana they described.
    seats.forEach(seat => {
      // EDHREC cluster 146 — a seat's retention keeps its mana here too.
      const retention = manaRetentionFor(state, seat);
      extra[zoneKey(seat, 'ManaPool')] = retention ? emptyManaAtBoundary(state[zoneKey(seat, 'ManaPool')], turnOrdinal(state), retention) : createEmptyManaPool();
      extra[zoneKey(seat, 'Battlefield')] = mapKeepingIdentity(state[zoneKey(seat, 'Battlefield')], c =>
        c.floatingFrom !== undefined ? { ...c, floatingFrom: undefined } : c);
    });
    return extra;
  }

  if (nextIndex >= phaseOrder.length) {
    // End of turn — the turn passes to the next LIVE seat in turn order (2A;
    // CR 800.4a: a departed seat's turns are simply skipped). At two seats
    // that is the other player.
    //
    // `turnNumber` counts ROUNDS: it ticks when the wrap passes index 0 of
    // the turn order — the next active seat sits at or before the current
    // one. At two seats: when the player becomes active again. The UI shows
    // it and `stepTriggerKey` keys on it; the positional `turnOrdinal`
    // (engine/phases.js) is what orders turns.
    //
    // EDHREC cluster 122 — unless an extra turn is waiting: its seat takes
    // it, in the same round, and the turn order resumes after the chain's
    // slot seat once the queue drains (`upcomingTurn`).
    nextIndex = 0;
    turnBegins = true;
    const upcoming = upcomingTurn(state);
    nextActivePlayer = upcoming.activePlayer;
    nextTurnNumber = upcoming.turnNumber;
    nextHasPlayedLandThisTurn = false;

    const beforeCleanupLog=updatedState.logHistory.length;
    updatedState=clearCleanupEffects(updatedState);
    updatedState=expireAttackRequirementsAtTurn(updatedState,nextActivePlayer);
    newLogs.push(...updatedState.logHistory.slice(beforeCleanupLog));
    newLogs.push(...upcoming.logs);
    // Set only now: the sweeps above read the turn that is ending.
    updatedState.extraTurns = upcoming.extraTurns;
    // EDHREC cluster 153 — the skips the turn about to begin spent.
    if (Object.keys(upcoming.turnSkips || {}).length) updatedState.turnSkips = upcoming.turnSkips;
    else delete updatedState.turnSkips;
    if (upcoming.currentExtraTurn) updatedState.currentExtraTurn = upcoming.currentExtraTurn;
    else delete updatedState.currentExtraTurn;
    const turnCountShift = turnCountShiftAfter(state, upcoming);
    if (turnCountShift) updatedState.turnCountShift = turnCountShift;
    else delete updatedState.turnCountShift;

    // Entry-turn eligibility ends only when the turn passes, including after
    // any cleanup priority. Old identical permanents can then group again.
    // EDHREC cluster 61 — the turn's per-object attack tally, attacked seats
    // and exert stamp end with it too.
    seats.forEach(seat=>{updatedState[zoneKey(seat,'Battlefield')]=mapKeepingIdentity(updatedState[zoneKey(seat,'Battlefield')],card=>{
      if(card.enteredTurn===undefined&&card.attacksThisTurn===undefined&&card.attackedSeatsThisTurn===undefined&&card.attackedPlayersThisTurn===undefined&&card.exertedThisTurn===undefined&&card.mustAttackThisTurn===undefined&&card.mustAttackSeat===undefined&&!card.attackedLastTurn)return card;
      const next={...card};
      // "… if it attacked during your last turn" (Goblin Rock Sled): kept from one own turn to the next.
      if(seat===state.activePlayer){delete next.attackedLastTurn;if(card.attacksThisTurn>0&&/attacked during your last turn/i.test(card.rulesText||''))next.attackedLastTurn=true;}
      delete next.enteredTurn;delete next.attacksThisTurn;delete next.attackedSeatsThisTurn;delete next.attackedPlayersThisTurn;delete next.exertedThisTurn;delete next.mustAttackThisTurn;delete next.mustAttackSeat;return next;
    });});

    // Reset lands played counter
    updatedState.landsPlayedThisTurn = 0;
    // 0.7.20 ZD — and this turn's extra drops (Explore), which are the turn's.
    updatedState.extraLandDrops = {};
    // EDHREC — Mistrise Village's "next spell you cast this turn" is the turn's.
    updatedState.nextSpellUncounterable = {};
    updatedState.uncounterableThisTurn = {};
    updatedState.tokenMultipliersThisTurn = {};
    updatedState.nextSpellImprovise = {};
    // EDHREC — and so are Borne Upon a Wind's flash permission and Silence's
    // cast lock: both say "this turn".
    updatedState.flashThisTurn = {};
    // EDHREC cluster 132 — Teferi's "until your next turn" ends as that turn begins.
    if (updatedState.flashUntilNextTurn?.length) updatedState.flashUntilNextTurn = updatedState.flashUntilNextTurn.filter(g => g.seat !== nextActivePlayer);
    // EDHREC cluster 557 — Avatar's Wrath's restriction ends as its caster's next turn begins.
    if (updatedState.handOnlyCastLocks?.length) updatedState.handOnlyCastLocks = updatedState.handOnlyCastLocks.filter(l => !turnBeginsFor(upcoming, l.seat));
    // CR 800.4k — and the spell tax of a player who left ends as their turn would have begun.
    if ((updatedState.temporarySpellTaxes || []).some(t => upcoming.departed.includes(t.seat)))
      updatedState.temporarySpellTaxes = updatedState.temporarySpellTaxes.filter(t => !upcoming.departed.includes(t.seat));
    // EDHREC cluster 536 — but for a shield made "until your next turn".
    { const lasting = lastingPreventions(updatedState.combatPreventionEffects, upcoming);
      if (lasting.length) updatedState.combatPreventionEffects = lasting; else delete updatedState.combatPreventionEffects; }
    updatedState.castLockThisTurn = [];
    delete updatedState.noAttacksThisTurn;
    delete updatedState.hexproofStrippedBy;
    delete updatedState.lifeGainLocksThisTurn;
    // EDHREC cluster 527 — Angel's Grace's "this turn" and "until end of turn".
    delete updatedState.gameResultLocksThisTurn;
    delete updatedState.lifeFloorsThisTurn;
    // EDHREC cluster 155 — Single Combat's lock ends with its caster's next turn.
    if (state.castLocksUntil?.length) updatedState.castLocksUntil = expireCastLocks(state.castLocksUntil, state.activePlayer, turnOrdinal(state), upcoming.departed);
    // EDHREC cluster 505 — Reflector Mage's lock ends as its controller's next turn begins.
    if (state.nameCastLocks?.length) updatedState.nameCastLocks = state.nameCastLocks.filter(l => !turnBeginsFor(upcoming, l.until));
    // EDHREC cluster 110 — "until your next turn" grants (Elspeth, Storm
    // Slayer's flying) end as the turn they name begins: every entry whose
    // recorded ordinal the new turn has reached is dropped, on every field.
    // EDHREC cluster 122 — and so does anything else "until your next turn"
    // whose record names the seat, when that seat's next turn is an extra
    // one the recorded ordinal could not foresee: the grant's own `seat`, a
    // goad's `controller`.
    {
      const nextOrdinal = turnOrdinal({ ...updatedState, activePlayer: nextActivePlayer, turnNumber: nextTurnNumber });
      const extraForSeat = upcoming.currentExtraTurn ? nextActivePlayer : null;
      seats.forEach(seat => { updatedState[zoneKey(seat, 'Battlefield')] = mapKeepingIdentity(updatedState[zoneKey(seat, 'Battlefield')], card => {
        const grants = Array.isArray(card.nextTurnGrants) && card.nextTurnGrants.length ? card.nextTurnGrants : null;
        const goads = extraForSeat && Array.isArray(card.goads) && card.goads.some(g => g.controller === extraForSeat) ? card.goads : null;
        // EDHREC cluster 563 — detain ends at the start of the detainer's next turn (normal or extra).
        const detains = Array.isArray(card.detains) && card.detains.some(d => Number(d.expiresAtTurn) <= nextOrdinal || (extraForSeat && d.controller === extraForSeat)) ? card.detains : null;
        // EDHREC cluster 338 — an animation until a player's next turn ends as that turn begins.
        const chars = Array.isArray(card.tempCharacteristics) && card.tempCharacteristics.some(e => Number.isFinite(e?.expiresAtTurn)) ? card.tempCharacteristics : null;
        // EDHREC cluster 379 — and a quoted ability granted until then (Song of Freyalise).
        const acts = Array.isArray(card.permanentActivatedAbilities) && card.permanentActivatedAbilities.some(g => Number.isFinite(g?.expiresAtTurn)) ? card.permanentActivatedAbilities : null;
        if (acts) {
          const kept = acts.filter(g => !Number.isFinite(g?.expiresAtTurn) || (Number(g.expiresAtTurn) > nextOrdinal && (!extraForSeat || g.seat !== extraForSeat)));
          if (kept.length !== acts.length) {
            card = { ...card };
            if (kept.length) card.permanentActivatedAbilities = kept; else delete card.permanentActivatedAbilities;
          }
        }
        if (!grants && !goads && !detains && !chars) return card;
        const next = { ...card };
        if (chars) {
          const kept = chars.filter(e => !Number.isFinite(e?.expiresAtTurn) || (Number(e.expiresAtTurn) > nextOrdinal && (!extraForSeat || e.seat !== extraForSeat)));
          if (kept.length) next.tempCharacteristics = kept; else delete next.tempCharacteristics;
          if (kept.length === chars.length && !grants && !goads && !detains) return card;
        }
        if (grants) {
          const kept = grants.filter(g => Number(g.expiresAtTurn) > nextOrdinal && (!extraForSeat || g.seat !== extraForSeat));
          if (kept.length) next.nextTurnGrants = kept; else delete next.nextTurnGrants;
        }
        if (goads) next.goads = goads.filter(g => g.controller !== extraForSeat);
        if (detains) {
          const kept = detains.filter(d => Number(d.expiresAtTurn) > nextOrdinal && (!extraForSeat || d.controller !== extraForSeat));
          if (kept.length) next.detains = kept; else delete next.detains;
        }
        return (grants && next.nextTurnGrants === card.nextTurnGrants && !goads && !detains && (!chars || next.tempCharacteristics === chars)) ? card : next;
      }); });
    }
    // EDHREC cluster 534 — the spells each seat cast during the turn that is
    // ending, kept through the next one: its active player's count decides
    // the untap step's day/night check below (CR 730.2), and the older
    // Werewolves' upkeep triggers read "last turn" (boardTriggerConditions.js).
    // Absent when nobody cast a spell, which every reader takes as zero.
    {
      const cast = seats.map(s => [s, Number(state.spellsCastThisTurn?.[s]?.all) || 0]);
      endedTurn = { player: state.activePlayer, casts: Number(state.spellsCastThisTurn?.[state.activePlayer]?.all) || 0 };
      if (cast.some(([, n]) => n > 0)) updatedState.spellsCastLastTurn = Object.fromEntries(cast);
      else delete updatedState.spellsCastLastTurn;
    }
    // 0.4.2 Y5 — "their FIRST noncreature spell EACH TURN" (Esper Sentinel).
    // Counted per seat and cleared with the turn, exactly like the land drop.
    updatedState.spellsCastThisTurn = Object.fromEntries(seats.map(s => [s, { all: 0, noncreature: 0 }]));
    // 0.6.7 M3 — "the life they lost this turn" (Warlock Class), and the
    // condition Spectacle and Theater of Horrors read. Cleared with the turn,
    // like the two counters above it.
    updatedState.lifeLostThisTurn = Object.fromEntries(seats.map(s => [s, 0]));
    delete updatedState.creatureDiedThisTurn;
    delete updatedState.creaturesDiedThisTurn;
    delete updatedState.permanentsToGraveyardThisTurn;
    // EDHREC cluster 284 — the turn's ledgers: nontoken deaths, discards,
    // entries and loyalty activations.
    delete updatedState.nontokenCreaturesDiedThisTurn;
    delete updatedState.creatureDeathsBySeatThisTurn;   // EDHREC cluster 290
    delete updatedState.discardsThisTurn;
    delete updatedState.entriesThisTurn;
    delete updatedState.loyaltyActivationsThisTurn;
    delete updatedState.loyaltyVeilGrants;   // EDHREC cluster 543 — The Chain Veil's, this turn only
    delete updatedState.temporaryManaBonuses;
    updatedState.drawsThisTurn = Object.fromEntries(seats.map(s => [s, 0]));
    updatedState.lifeGainedThisTurn = Object.fromEntries(seats.map(s => [s, 0]));
    // EDHREC cluster 310 — the energy each seat paid or lost this turn.
    delete updatedState.energySpentThisTurn;
    // 0.7.19 — cleared beside it, and for the same reason: "this turn" is the
    // whole restriction, and a tracker that leaks would open Spinerock Knoll on
    // a turn nobody was hit.
    updatedState.damageToPlayersThisTurn = Object.fromEntries(seats.map(s => [s, 0]));
    updatedState.combatPlayerDamageThisTurn=[];
    // EDHREC cluster 541 — the turn's noncombat damage by source colour
    // (Temple of Power) and who descended (Brass's Tunnel-Grinder).
    delete updatedState.noncombatDamageByColorThisTurn;
    // EDHREC cluster 546 — and the turn's record of which creature damaged which.
    delete updatedState.creatureDamageThisTurn;
    delete updatedState.descendedThisTurn;
    // And what an alternative cost asks of the turn (engine/altCosts.js).
    delete updatedState.cardsBuriedThisTurn;
    delete updatedState.librariesSearchedThisTurn;
    delete updatedState.creatureSpellCounteredThisTurn;
    delete updatedState.venturesThisTurn;   // EDHREC cluster 555 — Keen-Eared Sentry's count
    // EDHREC — the turn's tokens and attackers (Idol of Oblivion, Minas Tirith).
    updatedState.tokensCreatedThisTurn = Object.fromEntries(seats.map(s => [s, 0]));
    updatedState.attackedWithThisTurn = Object.fromEntries(seats.map(s => [s, 0]));
    // EDHREC cluster 426 — the turn's land entries per seat (Smuggler's Share).
    delete updatedState.landsEnteredThisTurn;
    // EDHREC cluster 450 — and revolt's departures.
    delete updatedState.permanentLeftThisTurn;
    // EDHREC cluster 462 — this turn's delayed triggers (emblems marked thisTurn) end with it.
    if ((updatedState.emblems || []).some(e => e.thisTurn)) updatedState.emblems = updatedState.emblems.filter(e => !e.thisTurn || e.skipsEnd).map(e => (e.skipsEnd ? { ...e, skipsEnd: undefined } : e));
    // EDHREC cluster 543 — and one "until your next turn" ends as that player's turn begins (Tamiyo, Field Researcher's watch).
    if ((updatedState.emblems || []).some(e => e.until && e.until === nextActivePlayer)) updatedState.emblems = updatedState.emblems.filter(e => !(e.until && e.until === nextActivePlayer));
    delete updatedState.attackedCreatureRefsThisTurn;
    // EDHREC cluster 547 — and the combat's own list of attackers (Kytheon, Hero of Akros).
    delete updatedState.attackedThisCombat;
    // EDHREC cluster 550 (review) — and who was attacked in its declare attackers step.
    delete updatedState.attackedThisStep;
    // 0.7.19 — defensive reset: nothing about extra end steps may leak into
    // the next turn. (JSON drops the undefined on save.)
    updatedState.extraEndSteps = 0;
    updatedState.endStepOrdinal = undefined;
    // EDHREC cluster 61 — and nothing about additional combat phases.
    updatedState.extraCombats = [];
    updatedState.phaseQueue = [];
    updatedState.combatOrdinal = 0;
    updatedState.pendingCombatUntap = null;
    // 0.101.0 — the opening of a two-player game ends with its first turn,
    // whether or not that turn reached its draw step: the second player draws.
    delete updatedState.twoPlayerOpening;
    // EDHREC cluster 542 — nor about additional beginning phases and upkeep
    // steps, or an additional combat's own rules.
    delete updatedState.pendingCombatRules;
    delete updatedState.combatRules;
    delete updatedState.extraPhases;
    delete updatedState.beginningOrdinal;
    delete updatedState.upkeepOrdinal;
    // EDHREC cluster 301 — and the turn's untap riders (Full Throttle, All-Out Assault).
    if (updatedState.turnUntapRiders?.length) updatedState.turnUntapRiders = [];
    if (updatedState.blockLimits?.length) updatedState.blockLimits = [];
    // 2A / §0.4 M11 — the human's opponent-spell stops are counted per turn
    // (the table increments `spellStopsThisTurn`, engine/stops.js reads it
    // with `|| 0`). Reset where the counter EXISTS — a pod seeds it, the
    // table mints it on the first increment — and never minted here for a
    // two-seat state that has none, so a two-seat save keeps its key set.
    // 4D fourth fix pass — `spellStopIds`, the ids those stops were spent on,
    // is half of the same record and is cleared in the same breath: a stale
    // id would hand the next turn a free stop it never paid for. The two are
    // always written together, so either key present resets both.
    if (seats.length > 2 || 'spellStopsThisTurn' in updatedState || 'spellStopIds' in updatedState) {
      updatedState.spellStopsThisTurn = 0;
      updatedState.spellStopIds = [];
    }

    newLogs.push(upcoming.currentExtraTurn
      ? `--- Turn ${nextTurnNumber} (extra turn): ${labelFor(nextActivePlayer)}'s Turn${upcoming.currentExtraTurn.source ? ` ("${upcoming.currentExtraTurn.source}")` : ''} ---`
      : `--- Turn ${nextTurnNumber}: ${labelFor(nextActivePlayer)}'s Turn ---`);
  }

  // 0.101.0 — CR 103.8a: the starting player of a two-player game has no draw
  // step on their first turn. Skipped as any other (nothing draws, no trigger
  // of that step fires), and only once.
  const openingDraw = phaseOrder[nextIndex] === 'draw' && skipsOpeningDraw(updatedState);
  if (openingDraw) delete updatedState.twoPlayerOpening;
  if (openingDraw || (phaseOrder[nextIndex] === 'draw' && skipsDrawStep(updatedState, nextActivePlayer))) {
    // EDHREC cluster 542 — inside a queue of steps the skipped draw step
    // gives way to the queue's next entry, not to a main phase it may not hold.
    if (updatedState.phaseQueue?.length) {
      nextIndex = phaseOrder.indexOf(updatedState.phaseQueue[0]);
      updatedState.phaseQueue = updatedState.phaseQueue.slice(1);
    } else nextIndex = phaseOrder.indexOf('main1');
    newLogs.push(openingDraw ? openingDrawSkipLine(labelFor(nextActivePlayer)) : `${labelFor(nextActivePlayer)} skips their draw step.`);
  }
  const nextPhaseName = phaseOrder[nextIndex];
  // EDHREC cluster 542 — an untap step the turn did not begin with opens an
  // additional beginning phase (Sphinx of the Second Sun), and an upkeep step
  // that follows anything but the turn's first untap step is an additional
  // one (Paradox Haze, or that phase's own): both are counted from 2, which
  // re-keys the step trigger latch (phases.js `phaseTriggerKey`) and answers
  // "first upkeep each turn". Permanents untap and phase again, but the turn
  // is not a new one: summoning sickness, the once-a-turn loyalty mark and
  // "until your next turn" stay as they are (CR 302.6, 606.3, 500.7).
  const additionalUntap = nextPhaseName === 'untap' && !turnBegins;
  if (additionalUntap) {
    updatedState.beginningOrdinal = (updatedState.beginningOrdinal || 1) + 1;
    newLogs.push('--- Additional beginning phase ---');
  }
  if (nextPhaseName === 'upkeep' && !turnBegins && (leaving !== 'untap' || (updatedState.beginningOrdinal || 1) > 1)) {
    updatedState.upkeepOrdinal = (updatedState.upkeepOrdinal || 1) + 1;
    if (leaving !== 'untap') newLogs.push('--- Additional upkeep step ---');
  }
  newLogs.push(`${labelFor(nextActivePlayer)} entering ${nextPhaseName.toUpperCase()} Phase${additionalUntap || (nextPhaseName === 'upkeep' && leaving !== 'untap' && !turnBegins) ? ' (additional)' : ''}.`);

  // Reset combat flags when entering combat — at BEGIN COMBAT specifically.
  // 0.4.0 W1: this used to fire on entering the single `combat` phase. Now
  // that combat has five steps it must fire on the first of them and no other,
  // or stepping from declare-attackers to declare-blockers would wipe the
  // attack declarations it just took.
  //
  // These read `updatedState`, NOT `state`. They used to read `state` — the
  // untouched input — which silently threw away everything the end-of-turn
  // cleanup block above had just done to the same array. The visible bug was
  // that until-end-of-turn buffs granted to a player's own creatures during
  // their OPPONENT's turn never expired: the wrap cleans both battlefields,
  // then this block restored the incoming active player's from the pre-cleanup
  // copy. Found by 0.3.2 T3, whose control reversion was being reverted.
  if (nextPhaseName === 'beginCombat' || nextPhaseName === 'main2') {
    // 0.7.20 ZC — a proposal that never became a declaration dies with the
    // combat it was made for, and the declaration flag resets so the NEXT
    // declare attackers step owes its turn-based action again (CR 508.1).
    // 2A — every seat's field; the stored defender of an attack and of a
    // proposal (`attackingPlayer`, `proposedDefender` — step 2C stamps them)
    // die with the declaration they belonged to. Removed only where a card
    // carries them: a two-seat card, which never does, keeps exactly the key
    // set this reset always gave it.
    const withoutDefender = (card) => {
      if (!('attackingPlayer' in card) && !('proposedDefender' in card) && !('attackingWalkerId' in card) && !('cantAttackSeats' in card) && !('mustBlockCombatBindings' in card)) return card;
      // eslint-disable-next-line no-unused-vars
      const { attackingPlayer, proposedDefender, attackingWalkerId, cantAttackSeats, mustBlockCombatBindings, ...rest } = card;
      return rest;
    };
    seats.forEach(seat => {
      const key = zoneKey(seat, 'Battlefield');
      if (nextPhaseName === 'main2' && !(updatedState[key] || []).some(c =>
        c.attacking || c.blocking || c.blockedBy?.length || c.attackingPlayer || c.attackingWalkerId || c.proposedAttack || c.proposedDefender || c.proposedWalkerId || c.cantAttackSeats?.length || c.mustBlockCombatBindings?.length || c.bandId || c.proposedBandId)) return;
      updatedState[key] = (updatedState[key] || []).map(card => {
        const out = {
          ...withoutDefender(card),
          attacking: false,
          proposedAttack: false,
          proposedWalkerId: undefined,
          blocking: null,
          blockedBy: []
        };
        // EDHREC cluster 121 — a band lasts for the rest of combat, no longer.
        delete out.bandId; delete out.proposedBandId;
        return out;
      });
    });
  }
  if (nextPhaseName === 'main2' && updatedState.combatRules) delete updatedState.combatRules;
  if (nextPhaseName === 'beginCombat') {
    // EDHREC cluster 61 — which combat of the turn this is (Karlach's "first
    // combat phase of the turn"; the once-per-step trigger latch), and the
    // untap an additional combat's grant asked for "at the beginning of that
    // combat" (Moraug, World at War), landed before the step's triggers.
    updatedState.combatOrdinal = (updatedState.combatOrdinal || 0) + 1;
    // EDHREC cluster 542 — an additional combat's own rules begin with it and
    // end with it (computeStatics reads `combatRules`).
    if (updatedState.pendingCombatRules) updatedState.combatRules = updatedState.pendingCombatRules;
    else delete updatedState.combatRules;
    delete updatedState.pendingCombatRules;
    // EDHREC cluster 132 — Mirri's "this combat" block cap ends with it.
    if (updatedState.blockLimits?.length) updatedState.blockLimits = [];
    // EDHREC cluster 301 — "At the beginning of each combat this turn, untap
    // all creatures that attacked this turn" (Full Throttle): every combat of
    // the turn the rider was made in, the same untap the grant's is.
    const eachCombat = (updatedState.turnUntapRiders || []).filter(r => r.when === 'eachCombat' && r.turn === turnOrdinal(updatedState));
    const pendingUntap = updatedState.pendingCombatUntap || (eachCombat.length
      ? { filter: eachCombat[0].filter, controller: eachCombat[0].controller, source: eachCombat[0].source } : null);
    if (pendingUntap) {
      const beforeUntap = { ...updatedState };
      const seat = pendingUntap.controller;
      const key = zoneKey(seat, 'Battlefield');
      const attackedRefs = updatedState.attackedCreatureRefsThisTurn || [];
      const untapped = [];
      updatedState[key] = mapKeepingIdentity(updatedState[key] || [], c => {
        if (!c.tapped || c.phasedOut || !/\bcreature\b/i.test(c.typeLine || '') || neverUntaps(updatedState, c)) return c;
        if (pendingUntap.filter === 'attacked' && !attackedRefs.some(r => r.cardId === c.instanceId && r.enteredAt === (c.enteredAt ?? null))) return c;
        const next = attemptUntap(c, newLogs);
        if (!next.tapped) untapped.push(c.name);
        return next;
      });
      if (untapped.length) newLogs.push(`[Combat] ${labelFor(seat)} untaps ${untapped.map(n => `"${n}"`).join(', ')} at the beginning of ${updatedState.pendingCombatUntap ? 'the additional combat' : 'combat'}${pendingUntap.source ? ` ("${pendingUntap.source}")` : ''}.`);
      updatedState.pendingCombatUntap = null;
      const triggers = collectUntapTriggers(beforeUntap, updatedState, c => !hasLostAllAbilities(computeStatics(updatedState), c));
      if (triggers.length) updatedState.pendingUntapTriggers = [...(updatedState.pendingUntapTriggers || []), ...triggers];
    }
    updatedState.combatDamageComplete = false;
    updatedState.blockTriggersFired = false;
    updatedState.pendingCombatDamage = null;
    updatedState.attackersDeclared = false;
    // EDHREC cluster 550 (review) — a new combat: nobody has been attacked in it yet.
    if (updatedState.attackedThisStep) updatedState.attackedThisStep = null;
    // 0.8.0 S2 — the defending AI seat's blocks are asked for once per combat.
    updatedState.blocksDeclared = false;
    // 2A — and the per-defender record (§6.3 of the plan; 2C/4A write it) is
    // emptied when present, never minted for a two-seat state.
    if (updatedState.blocksDeclaredBy) updatedState.blocksDeclaredBy = {};
    newLogs.push("System: Initialized combat field. Declare attackers and blockers.");
  }

  // EDHREC cluster 122 — "Skip the untap step of that turn" (Savor the
  // Moment): the extra turn's untap step does not happen — nothing untaps
  // and nothing phases in (CR 502.1) — though the turn is still a new turn
  // for summoning sickness and once-per-turn loyalty.
  const skippedUntap = nextPhaseName === 'untap' && !additionalUntap && extraTurnOf(updatedState)?.skipUntap;
  if (skippedUntap) {
    // "Until your next turn" still ends: the turn has begun (0.8.4 S18).
    if (updatedState.playerProtection?.[nextActivePlayer]) {
      updatedState = clearPlayerProtection(updatedState, nextActivePlayer);
      newLogs.push(`[Protection] ${labelFor(nextActivePlayer)}'s protection from everything ends — a new turn has begun.`);
    }
    // EDHREC cluster 273 — and a tax until that player's next turn (Summon: Yojimbo).
    if ((updatedState.temporaryAttackTaxes || []).some(tax => tax.seat === nextActivePlayer)) {
      updatedState = { ...updatedState, temporaryAttackTaxes: updatedState.temporaryAttackTaxes.filter(tax => tax.seat !== nextActivePlayer) };
      newLogs.push(`[Attack tax] ${labelFor(nextActivePlayer)}'s attack tax ends — a new turn has begun.`);
    }
    // EDHREC cluster 328 — and a spell tax until that player's next turn (Elspeth Conquers Death II).
    if ((updatedState.temporarySpellTaxes || []).some(tax => tax.seat === nextActivePlayer)) {
      updatedState = { ...updatedState, temporarySpellTaxes: updatedState.temporarySpellTaxes.filter(tax => tax.seat !== nextActivePlayer) };
      newLogs.push(`[Spell tax] ${labelFor(nextActivePlayer)}'s spell tax ends — a new turn has begun.`);
    }
    const fieldKey = zoneKey(nextActivePlayer, 'Battlefield');
    updatedState[fieldKey] = (updatedState[fieldKey] || []).map(card => ({ ...card, summoningSickness: false, floatingFrom: undefined, loyaltyActivatedThisTurn: false }));
    const loyaltyMap = instantLoyaltyStatics(updatedState);
    seats.filter(seat => seat !== nextActivePlayer).forEach(seat => {
      const key = zoneKey(seat, 'Battlefield');
      // EDHREC cluster 336 — or one an emblem lets activate at instant speed (statics `instantLoyalty`).
      updatedState[key] = mapKeepingIdentity(updatedState[key], c =>
        c.loyaltyActivatedThisTurn && (activatesLoyaltyAtInstantSpeed(c) || loyaltyMap.get(c.instanceId)?.instantLoyalty) ? { ...c, loyaltyActivatedThisTurn: false } : c);
    });
    {
      const retention = manaRetentionFor(updatedState, nextActivePlayer);
      updatedState[zoneKey(nextActivePlayer, 'ManaPool')] = retention ? emptyManaAtBoundary(updatedState[zoneKey(nextActivePlayer, 'ManaPool')],
        turnOrdinal({ ...updatedState, turnNumber: nextTurnNumber, activePlayer: nextActivePlayer }), retention) : createEmptyManaPool();
    }
    newLogs.push(`[Turn] ${labelFor(nextActivePlayer)} skips the untap step of this extra turn${updatedState.currentExtraTurn.source ? ` ("${updatedState.currentExtraTurn.source}")` : ''}.`);
  }

  // Automate certain phases
  if (nextPhaseName === 'untap' && !skippedUntap) {
    // 0.8.4 S18 — "until your next turn" ends here, for the player whose
    // turn is beginning: protection from everything and a locked life total
    // lapse (engine/playerProtection.js), and everything that player holds
    // phased out phases in BEFORE the untap below, so it untaps normally
    // (CR 702.26b). Both are read off `updatedState`, which the turn-wrap
    // block above has already filled for every zone it touched.
    if (!additionalUntap && updatedState.playerProtection?.[nextActivePlayer]) {
      updatedState = clearPlayerProtection(updatedState, nextActivePlayer);
      newLogs.push(`[Protection] ${labelFor(nextActivePlayer)}'s protection from everything ends — a new turn has begun.`);
    }
    // EDHREC cluster 273 — and a tax until that player's next turn (Summon: Yojimbo).
    if (!additionalUntap && (updatedState.temporaryAttackTaxes || []).some(tax => tax.seat === nextActivePlayer)) {
      updatedState = { ...updatedState, temporaryAttackTaxes: updatedState.temporaryAttackTaxes.filter(tax => tax.seat !== nextActivePlayer) };
      newLogs.push(`[Attack tax] ${labelFor(nextActivePlayer)}'s attack tax ends — a new turn has begun.`);
    }
    // EDHREC cluster 328 — and a spell tax until that player's next turn (Elspeth Conquers Death II).
    if (!additionalUntap && (updatedState.temporarySpellTaxes || []).some(tax => tax.seat === nextActivePlayer)) {
      updatedState = { ...updatedState, temporarySpellTaxes: updatedState.temporarySpellTaxes.filter(tax => tax.seat !== nextActivePlayer) };
      newLogs.push(`[Spell tax] ${labelFor(nextActivePlayer)}'s spell tax ends — a new turn has begun.`);
    }
    {
      const before = { ...updatedState, logHistory: [] };
      // EDHREC cluster 538 — the phasing keyword (CR 702.26a, 502.1): as the
      // untap step begins, each phased-in permanent with phasing the active
      // player controls phases out, simultaneously with the phase-in below —
      // so they are read first, and one that phases in now stays in.
      const withPhasing = phasingPermanentIds(before, nextActivePlayer);
      const held = phaseInFor(before, nextActivePlayer);
      const phasedIn = withPhasing.length ? phaseOutPermanents(held === before ? before : held, withPhasing).state : held;
      if (phasedIn !== before) {
        newLogs.push(...phasedIn.logHistory);
        updatedState = { ...phasedIn, logHistory: updatedState.logHistory };
      }
    }
    // EDHREC cluster 534 — the day/night check (CR 730.2, 502.2), after
    // phasing and before the untap: day becomes night if the previous turn's
    // active player cast no spells during it, night becomes day if they cast
    // two or more, and the daybound and nightbound permanents turn with it
    // (engine/dayNight.js). This function cannot emit, so what changed is
    // stamped for the upkeep to raise (events.js emitEvent).
    if (updatedState.dayNight && endedTurn) {
      let lostMap = null;
      const checked = untapDayNight({ ...updatedState, logHistory: [] }, endedTurn.player, endedTurn.casts,
        { hasAbilities: c => !hasLostAllAbilities(lostMap ||= computeStatics(updatedState), c) });
      if (checked.state.dayNight !== updatedState.dayNight) {
        newLogs.push(...checked.state.logHistory);
        updatedState = { ...checked.state, logHistory: updatedState.logHistory, dayNightTurned: { changed: checked.changed, transformed: checked.transformed } };
      }
    }
    // Untap active player's permanents
    const fieldKey = zoneKey(nextActivePlayer, 'Battlefield');
    const beforeUntap={...updatedState};
    const untapStatics = computeStatics(updatedState);
    // EDHREC cluster 167 — Intruder Alarm: a class no seat's untap step untaps.
    const untapLocks = seats.flatMap(seat => isEliminated(updatedState, seat) ? [] : updatedState[zoneKey(seat, 'Battlefield')] || [])
      .filter(c => !c.phasedOut && untapLockClassOf(c) && !hasLostAllAbilities(untapStatics, c)).map(untapLockClassOf);
    const untapLocked = card => untapLocks.some(lock => {
      // EDHREC cluster 176 — Meekstone's power floor ("creatures>=3").
      const [cls, floor] = lock.split('>=');
      if (floor && !(effectiveStats(updatedState, card).power >= Number(floor))) return false;
      return cls === 'permanents' || new RegExp(`\\b${cls.slice(0, -1)}\\b`, 'i').test(effectiveTypeLine(card, untapStatics));
    });
    // EDHREC cluster 535 — "You may choose not to untap this artifact during
    // your untap step." (CR 502.3): the choice is made as the step untaps
    // permanents. An engine seat keeps the permanent tapped while it holds
    // something ("for as long as this artifact remains tapped"); the human is
    // asked, after the rest has untapped, where something depends on it.
    const untapQuestions = [];
    // EDHREC cluster 542 — the step's limits ("Players can't untap more than
    // one land during their untap steps", Winter Orb while it is untapped;
    // Winter Moon's nonbasic lands), read before anything untaps. What a
    // limit covers of the active player's waits in a pool, and the player
    // keeps the limit's number of it once the rest has untapped
    // (engine/untapLimits.js): an engine seat by worth, a human by answer.
    const untapLimits = untapLimitsInForce(updatedState, c => !hasLostAllAbilities(untapStatics, c));
    const limitPool = [], limitTypeLines = {};
    delete updatedState.untapStepUntaps;
    updatedState[fieldKey] = (updatedState[fieldKey] || []).map(card => {
      // EDHREC cluster 542 — an additional beginning phase's untap step is
      // not a new turn: sickness and the loyalty mark stay.
      const common = additionalUntap ? { floatingFrom: undefined } : {
        summoningSickness: false, // Remove sickness on untap
        floatingFrom: undefined,  // stale pre-float dies with the untap
        // A planeswalker may use one loyalty ability per turn (0.3.0 R5)
        loyaltyActivatedThisTurn: false
      };
      // 0.6.7 M4 — "They don't untap during their controller's next untap step"
      // (Kiora Bests the Sea God's chapter II). The flag is consumed HERE and
      // cleared in the same pass, which is what makes it "next" rather than
      // "every": a permanent that skipped this untap step is an ordinary
      // permanent at the following one.
      if (card.phasedOut) return { ...card, ...common };
      if (card.skipNextUntap) {
        return { ...card, ...common, skipNextUntap: false };
      }
      // 0.8.0 S7 — "doesn't untap during your untap step" (Mana Vault, Basalt
      // and Grim Monolith): stays as it is. A permanent that has lost its
      // abilities (Imprisoned in the Moon) has lost this one too.
      if ((staysTappedInUntap(card) || card.tapped && staysTappedIfs(card).some(c => staticConditionHolds(c, updatedState, nextActivePlayer, card))) &&
        !hasLostAllAbilities(untapStatics, card)) {
        return { ...card, ...common };
      }
      // EDHREC cluster 553 — "… unless you have an enduring story" (Bombur, Gentle Dreamer).
      if (card.tapped && staysTappedUnlessStory(card) && !hasLostAllAbilities(untapStatics, card) &&
        !staticConditionHolds({ kind: 'enduringStory' }, updatedState, nextActivePlayer, card)) return { ...card, ...common };
      // EDHREC cluster 251 — "Enchanted creature doesn't untap during its
      // controller's untap step" (Claustrophobia): the Aura's lock on its host.
      if (card.tapped && untapStatics?.get?.(card.instanceId)?.doesntUntap) return { ...card, ...common };
      if (card.tapped && untapLocked(card)) return { ...card, ...common };
      const choice = hasLostAllAbilities(untapStatics, card) ? null : untapChoiceFor(updatedState, nextActivePlayer, card);
      const limited = card.tapped && untapLimits.length > 0 && untapLimits.some(l => inUntapLimitClass(l.cls, effectiveTypeLine(card, untapStatics)));
      if (choice === 'ask' && !limited && !updatedState.pendingResolutionChoice) { untapQuestions.push(card.instanceId); return { ...card, ...common }; }
      if (choice && !(choice === 'ask' && limited)) {
        newLogs.push(`[Untap] ${labelFor(nextActivePlayer)} chooses not to untap "${card.name}".`);
        return { ...card, ...common };
      }
      if (limited) {
        limitPool.push(card.instanceId);
        limitTypeLines[card.instanceId] = effectiveTypeLine(card, untapStatics);
        return { ...card, ...common };
      }
      return { ...attemptUntap(card, newLogs), ...common };
    });
    if (limitPool.length) {
      const limitedState = applyUntapLimits({ ...updatedState, logHistory: [] }, nextActivePlayer, untapLimits, limitPool, limitTypeLines, untapQuestions);
      newLogs.push(...(limitedState.logHistory || []));
      updatedState = { ...limitedState, logHistory: updatedState.logHistory };
    }
    if (untapQuestions.length) updatedState = beginUntapChoices(updatedState, nextActivePlayer, untapQuestions);
    // 0.8.0 S7 — "Untap this artifact during each other player's untap step"
    // (Bender's Waterskin): every OTHER live seat's field, at this seat's
    // untap step (2A — "each other player" is every live opponent).
    seats.filter(seat => seat !== nextActivePlayer && !isEliminated(state, seat)).forEach(seat => {
      const otherKey = zoneKey(seat, 'Battlefield');
      // EDHREC — Seedborn Muse: one such permanent untaps EVERYTHING its
      // controller controls at each other player's untap step; Unwinding
      // Clock's class form untaps its controller's artifacts. Each source's
      // class word is read, and a card untaps when any source's class admits
      // it (by its effective type line).
      const untapAllSources = (updatedState[otherKey] || []).filter(card => untapsAllDuringOthersUntap(card) && !card.phasedOut && !hasLostAllAbilities(untapStatics, card));
      const classes = untapAllSources.map(untapsAllDuringOthersUntap);
      // EDHREC cluster 282 — a colour-limited class (Murkfiend Liege).
      const colorsOf = untapAllSources.map(untapsAllColorsOf);
      const admits = (card) => classes.some((cls, i) => (cls === 'permanents' ||
        new RegExp(`\\b${cls.slice(0, -1)}\\b`, 'i').test(effectiveTypeLine(card, untapStatics))) &&
        (!colorsOf[i].length || colorsOf[i].some(color => cardColors(card, untapStatics).has(color))));
      updatedState[otherKey] = mapKeepingIdentity(updatedState[otherKey], card =>
        card.tapped && !neverUntaps(updatedState, card) && ((classes.length > 0 && admits(card)) || (untapsDuringOthersUntap(card) && !hasLostAllAbilities(untapStatics, card)))
          ? attemptUntap(card, newLogs) : card);
      untapAllSources.forEach(source => newLogs.push(`[Untap] ${labelFor(seat)}'s ${untapsAllDuringOthersUntap(source)} untap during ${labelFor(nextActivePlayer)}'s untap step (${source.name}).`));
    });

    // EDHREC cluster 122 — a walker that activates loyalty abilities on any
    // player's turn (Teferi, Master of Time) gets its once-per-turn mark back
    // at EVERY untap step, so it may activate once in each player's turn.
    const loyaltyMap = instantLoyaltyStatics(updatedState);
    seats.filter(seat => seat !== nextActivePlayer && !additionalUntap).forEach(seat => {
      const key = zoneKey(seat, 'Battlefield');
      // EDHREC cluster 336 — or one an emblem lets activate at instant speed (statics `instantLoyalty`).
      updatedState[key] = mapKeepingIdentity(updatedState[key], c =>
        c.loyaltyActivatedThisTurn && (activatesLoyaltyAtInstantSpeed(c) || loyaltyMap.get(c.instanceId)?.instantLoyalty) ? { ...c, loyaltyActivatedThisTurn: false } : c);
    });
    const untapTriggers=collectUntapTriggers(beforeUntap,updatedState,c=>!hasLostAllAbilities(computeStatics(updatedState),c));
    if (untapTriggers.length) updatedState.pendingUntapTriggers=[...(updatedState.pendingUntapTriggers||[]),...untapTriggers];
    // EDHREC cluster 542 — how many permanents the active player untapped
    // this step (The Millennium Calendar's trigger waits for upkeep with it).
    {
      const now = new Map((updatedState[fieldKey] || []).map(c => [c.instanceId, c]));
      const count = (beforeUntap[fieldKey] || []).filter(c => c.tapped && !c.phasedOut && now.get(c.instanceId) && !now.get(c.instanceId).tapped && !now.get(c.instanceId).phasedOut).length;
      updatedState = noteUntapStepUntaps(updatedState, nextActivePlayer, count);
    }

    // Reset active player's mana pool — EDHREC cluster 146: but for what
    // its retention keeps (Ashling's red, Upwelling's all).
    const manaKey = zoneKey(nextActivePlayer, 'ManaPool');
    const retention = manaRetentionFor(updatedState, nextActivePlayer);
    updatedState[manaKey] = retention ? emptyManaAtBoundary(updatedState[manaKey],
      turnOrdinal({ ...updatedState, turnNumber: nextTurnNumber, activePlayer: nextActivePlayer }), retention) : createEmptyManaPool();
    newLogs.push(`System: Completed the untap step for ${labelFor(nextActivePlayer)} and cleared mana pool.`);
  }

  // 0.4.0 W2: the active player receives priority at the start of each step
  // (CR 117.3a), and the pass count starts over. A new step is by definition
  // not "in succession" with anything that happened in the last one.
  // 2A / CR 800.4 — "the active player" is `activeForPriority`: the
  // active seat while it is live, else the next live seat, so a turn whose
  // active player has left continues to completion without one.
  const openPriority = (s) => ({
    ...s,
    priorityPlayer: stepGrantsPriority(nextPhaseName) ? activeForPriority(s) : null,
    passedInSuccession: 0
  });

  // Mana pools empty as phases change (real MTG rule); untap already reset the
  // active player's pool above, this covers floating mana left in other phases.
  // Per-source pre-float tags die with the emptied pools. Every seat's (2A);
  // a field with no tag keeps its identity. EDHREC cluster 146 (review) — the
  // draw step's early return below had skipped it, so upkeep mana survived
  // into the draw step; and a seat's retention keeps what it keeps.
  // EDHREC cluster 217 — the next step tells a combat's own mana whether combat goes on.
  const emptyPools = () => seats.forEach(seat => {
    updatedState[zoneKey(seat,'ManaPool')]=emptyManaAtBoundary(updatedState[zoneKey(seat,'ManaPool')],
      turnOrdinal({...updatedState,turnNumber:nextTurnNumber,activePlayer:nextActivePlayer}),manaRetentionFor(updatedState,seat),nextPhaseName);
    const key = zoneKey(seat, 'Battlefield');
    updatedState[key] = mapKeepingIdentity(updatedState[key], c =>
      c.floatingFrom ? { ...c, floatingFrom: undefined } : c);
  });

  if (nextPhaseName === 'draw') {
    emptyPools();
    // Active player draws a card (decking-aware)
    // It is that player's draw step already as they draw: "except the first
    // card you draw in each of your draw steps" asks.
    const before = { ...updatedState, currentPhase: nextPhaseName, activePlayer: nextActivePlayer, turnNumber: nextTurnNumber,
      drawStepDraws: 0, logHistory: newLogs };
    // 2A / CR 800.4 — a departed active seat takes no turn-based action: no
    // draw, and no draw-step echo for the event bus.
    const drawn = isEliminated(state, nextActivePlayer) ? before : drawCards(before, nextActivePlayer, 1);
    // 0.7.12 Z2 — the turn's own draw has to reach the event bus.
    //
    // `mutations.js` DRAW_CARDS emits a `draw` event per card and its comment
    // asserted "the turn's own draw is emitted at its step". It was not: this
    // branch called drawCards and returned, and that was the ONLY other draw in
    // the codebase. So every "whenever you draw a card" ability missed the one
    // draw that happens every single turn.
    //
    // Emitted from `advanceStepFrom` rather than here, because gameEngine
    // cannot import events.js — events → gameEngine (generateInstanceId) is a
    // cycle, the same one L3 records for sba.js. This stamps WHO drew and the
    // funnel consumes it. Stamped only when a card actually moved, so a decked
    // player's failed draw fires nothing.
    const handKey = zoneKey(nextActivePlayer, 'Hand');
    const reallyDrew = (drawn[handKey] || []).length > (before[handKey] || []).length;
    return openPriority({
      ...drawn,
      ...(reallyDrew ? { pendingTurnDrawEvent: nextActivePlayer } : {}),
      currentPhase: nextPhaseName,
      activePlayer: nextActivePlayer,
      turnNumber: nextTurnNumber,
      hasPlayedLandThisTurn: nextHasPlayedLandThisTurn
    });
  }

  emptyPools();

  return triggerNextMainMana(openPriority({
    ...updatedState,
    currentPhase: nextPhaseName,
    activePlayer: nextActivePlayer,
    turnNumber: nextTurnNumber,
    hasPlayedLandThisTurn: nextHasPlayedLandThisTurn,
    logHistory: newLogs
  }), generateInstanceId);
};

// The zone names `moveCardBetweenZones` accepts, as per-seat key suffixes.
const ZONE_SUFFIX_OF = { hand: 'Hand', battlefield: 'Battlefield', graveyard: 'Graveyard', exile: 'Exile', library: 'Library' };

/**
 * General helper to move cards between state zones
 */
export const moveCardBetweenZones = (state, cardId, fromZoneName, toZoneName, controllingSide) => {
  // Any seat's zone; an unknown side token reads as the AI's, the bias the
  // key ternaries this replaced always had (2A).
  const getZoneArray = (zoneName, side) =>
    ZONE_SUFFIX_OF[zoneName] ? zoneKey(asSeat(side, 'ai'), ZONE_SUFFIX_OF[zoneName]) : null;

  // The card leaves the zone it is actually in — that is the CONTROLLER's
  // side. 0.3.2 T2 / CR 400.3: it arrives in its OWNER's zone. The parameter
  // was named `ownerSide` and every caller passed the controller; the two are
  // now told apart rather than conflated.
  const fromKey = getZoneArray(fromZoneName, controllingSide);
  if (!fromKey) return state;

  const cardIndex = (state[fromKey] || []).findIndex(c => c.instanceId === cardId);
  if (cardIndex === -1) return state;

  const card = state[fromKey][cardIndex];
  const destSide = toZoneName === 'battlefield' ? controllingSide : ownerOf(card, controllingSide);
  const toKey = getZoneArray(toZoneName, destSide);
  if (!toKey) return state;
  const updatedFromZone = state[fromKey].filter(c => c.instanceId !== cardId);

  // Tokens cease to exist when they leave the battlefield
  if (card.isToken && toZoneName !== 'battlefield') {
    return {
      ...state,
      [fromKey]: updatedFromZone,
      logHistory: [...(state.logHistory || []), `System: token "${card.name}" leaves the battlefield and ceases to exist.`]
    };
  }

  // Clean card properties when entering specific zones
  let preparedCard = { ...card };
  if(fromZoneName==='graveyard')preparedCard=leaveGraveyard(preparedCard);
  if(fromZoneName==='exile'){delete preparedCard.suspendId;delete preparedCard.gainedSuspend;delete preparedCard.counters;delete preparedCard.sacrificeArchive;delete preparedCard.replacementCounters;delete preparedCard.exiledWith;delete preparedCard.exiledWithName;}
  if(fromZoneName!==toZoneName){delete preparedCard.suspendHaste;delete preparedCard.ringBearer;}
  if (toZoneName === 'graveyard' || toZoneName === 'hand' || toZoneName === 'library') {
    preparedCard.tapped = false;
    preparedCard.counters = 0;
    preparedCard.summoningSickness = true;
  }

  const updatedToZone = [...(state[toKey] || []), preparedCard];

  return observeGraveyardArrivals(state,{
    ...state,
    [fromKey]: updatedFromZone,
    [toKey]: updatedToZone
  });
};
