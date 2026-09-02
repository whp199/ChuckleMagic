// Core MTG Commander Game State Engine

// engine/ownership has no imports of its own, so this cannot cycle back
// through mutations.js → gameEngine.js.
import { ownerOf, revertControlWhere } from '../engine/ownership';
// 0.4.0 W1: the turn structure lives in one place now. engine/phases has no
// imports of its own, so this cannot cycle either.
import { STEPS, normalizeStep, stepGrantsPriority, permissionLapsed } from '../engine/phases';
// 0.7.8 W8: the shared "what is until-end-of-turn residue?" answer, so the
// end-of-turn sweep and freshOnEntry cannot drift again. engine/temporary has
// no imports of its own either — which is the whole reason it is a new leaf
// module rather than an export on mutations.js, since mutations.js already
// imports THIS file.
import { stripUntilEndOfTurn } from '../engine/temporary';
import { clearPlayerProtection } from '../engine/playerProtection';
import { phaseInFor } from '../engine/phasing';
import { computeStatics, hasLostAllAbilities } from '../engine/statics';
import { staysTappedInUntap, untapsDuringOthersUntap } from './triggers';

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
 * Initial empty mana pool
 */
export const createEmptyManaPool = () => ({ W: 0, U: 0, B: 0, R: 0, G: 0, C: 0 });

/**
 * Initializes a standard game state
 */
/** The seat record for a new game — see engine/seats.js for the shape. */
const normalizeSeats = (seats, opponentId) => ({
  player: seats?.player?.kind === 'ai'
    ? { kind: 'ai', personaId: seats.player.personaId || null }
    : { kind: 'human', personaId: null },
  ai: { kind: 'ai', personaId: seats?.ai?.personaId || opponentId || null }
});

export const initializeGame = (playerDeckList, aiDeckList, playerCommanderCard, aiCommanderCard, options = {}) => {
  const playerStartLife = Math.max(1, parseInt(options.startingLife?.player, 10) || 40);
  const aiStartLife = Math.max(1, parseInt(options.startingLife?.ai, 10) || 40);
  const logMessages = [];
  
  // Format decks with unique instanceIds
  const prepareLibrary = (deckList, ownerPrefix) => {
    return deckList
      .filter(card => {
        // Exclude the commander from the library
        if (playerCommanderCard && ownerPrefix === 'player' && card.name === playerCommanderCard.name) return false;
        if (aiCommanderCard && ownerPrefix === 'ai' && card.name === aiCommanderCard.name) return false;
        return true;
      })
      .map(card => ({
        ...card,
        instanceId: generateInstanceId(ownerPrefix),
        // 0.3.2 T1: owner is stamped once, at the only sites that mint a card
        // instance, and never re-derived from whichever array the card is in.
        owner: ownerPrefix,
        tapped: false,
        counters: 0,
        summoningSickness: true
      }));
  };

  let playerLib = shuffle(prepareLibrary(playerDeckList, 'player'));
  let aiLib = shuffle(prepareLibrary(aiDeckList, 'ai'));

  // Draw 7 cards
  const playerHand = playerLib.slice(0, 7);
  playerLib = playerLib.slice(7);

  const aiHand = aiLib.slice(0, 7);
  aiLib = aiLib.slice(7);

  logMessages.push('Game Started!');
  if (playerCommanderCard) logMessages.push(`Player designated Commander: ${playerCommanderCard.name}`);
  if (aiCommanderCard) logMessages.push(`AI designated Commander: ${aiCommanderCard.name}`);
  logMessages.push('Both players draw 7 cards.');

  // Set up commanders
  const playerCmdInstance = playerCommanderCard ? {
    ...playerCommanderCard,
    instanceId: generateInstanceId('player_cmd'),
    owner: 'player',
    isCommander: true,
    tapped: false,
    counters: 0,
    summoningSickness: true
  } : null;

  const aiCmdInstance = aiCommanderCard ? {
    ...aiCommanderCard,
    instanceId: generateInstanceId('ai_cmd'),
    owner: 'ai',
    isCommander: true,
    tapped: false,
    counters: 0,
    summoningSickness: true
  } : null;

  return {
    playerLibrary: playerLib,
    playerHand,
    playerBattlefield: [],
    playerGraveyard: [],
    playerExile: [],
    playerCommandZone: {
      commander: playerCmdInstance,
      taxCount: 0,
      inZone: true
    },
    playerLife: playerStartLife,
    playerManaPool: createEmptyManaPool(),
    
    aiLibrary: aiLib,
    aiHand,
    aiBattlefield: [],
    aiGraveyard: [],
    aiExile: [],
    aiCommandZone: {
      commander: aiCmdInstance,
      taxCount: 0,
      inZone: true
    },
    aiLife: aiStartLife,
    aiManaPool: createEmptyManaPool(),
    // 0.8.4 S18 — phasing's holding zones (engine/phasing.js): a phased-out
    // permanent waits here, treated as though it does not exist, until its
    // controller's next untap step.
    playerPhasedOut: [],
    aiPhasedOut: [],
    // 0.8.4 S18 — a player's protection from everything / locked life
    // total, keyed by side (engine/playerProtection.js).
    playerProtection: {},

    stack: [],
    currentPhase: 'untap', // See engine/phases.js — STEPS is the whole turn
    activePlayer: 'player', // 'player' or 'ai'
    // 0.4.0 W2: who may act right now, and how many players have passed in
    // succession without doing anything. Untap grants no priority (CR 117.5),
    // which is why this starts null rather than at the active player.
    priorityPlayer: null,
    passedInSuccession: 0,
    turnNumber: 1,
    hasPlayedLandThisTurn: false,
    landsPlayedThisTurn: 0,
    // 0.4.2 Y5 — per-side spell counts, cleared each turn. "First noncreature
    // spell each turn" is unreadable without them, and approximating it as
    // "every spell" would make Esper Sentinel strictly stronger than printed.
    spellsCastThisTurn: { player: { all: 0, noncreature: 0 }, ai: { all: 0, noncreature: 0 } },
    lifeLostThisTurn: { player: 0, ai: 0 },
    // 0.7.19 — DAMAGE dealt to each player this turn, the narrower sibling of
    // the tracker above (Spinerock Knoll). Seeded here so a fresh match has the
    // field and JSON round-trips it (matchPersistence).
    damageToPlayersThisTurn: { player: 0, ai: 0 },
    // Commander damage RECEIVED, keyed by defending side then attacking commander id
    commanderDamage: { player: {}, ai: {} },
    playerDeckedOut: false,
    aiDeckedOut: false,
    gameOver: null, // { winner, reason, detail } once the game ends
    // Which planeswalker the AI is playing as (0.6.1). Lives in gameState so
    // a resumed match faces the same opponent it was started against — the
    // save slot is the whole state, and nothing else survives a reload.
    opponentId: options.opponentId || 'jace',
    // 0.8.0 S2 — who sits where. A human at `player` and an AI at `ai` unless
    // the setup says otherwise (an AI in the player's seat is the AI-vs-AI
    // harness). Lives in gameState for the same reason `opponentId` does: a
    // resumed match must be played by the same agents it was started with.
    seats: normalizeSeats(options.seats, options.opponentId),
    mulliganPhase: true,
    playerMulliganCount: 0,
    aiMulliganCount: 0,
    playerMulliganState: 'deciding', // 'deciding', 'putting_back', 'kept'
    aiMulliganState: 'deciding', // 'deciding', 'kept'
    logHistory: logMessages
  };
};

/**
 * Draws n cards for a side, marking deckedOut when the library runs dry.
 * All draw effects should funnel through here so decking is never missed.
 */
export const drawCards = (state, side, n = 1) => {
  const libKey = side === 'player' ? 'playerLibrary' : 'aiLibrary';
  const handKey = side === 'player' ? 'playerHand' : 'aiHand';
  const deckedKey = side === 'player' ? 'playerDeckedOut' : 'aiDeckedOut';

  const library = [...state[libKey]];
  const hand = [...state[handKey]];
  const logs = [...state.logHistory];
  let decked = state[deckedKey];

  for (let i = 0; i < n; i++) {
    if (library.length === 0) {
      decked = true;
      logs.push(`System: ${side.toUpperCase()} attempts to draw from an empty library — that's a game loss!`);
      break;
    }
    hand.push(library.shift());
  }
  if (n > 0 && !decked) {
    logs.push(`${side.toUpperCase()} draws ${n === 1 ? 'a card' : `${n} cards`}.`);
  }

  return {
    ...state,
    [libKey]: library,
    [handKey]: hand,
    [deckedKey]: decked,
    logHistory: logs
  };
};

/**
 * Steps to the next phase in MTG Commander
 */
export const progressPhase = (state) => {
  const phaseOrder = STEPS;
  // A pre-0.4.0 snapshot says `combat`; it resumes at declare attackers.
  const currentIndex = phaseOrder.indexOf(normalizeStep(state.currentPhase));
  let nextIndex = currentIndex + 1;
  let nextActivePlayer = state.activePlayer;
  let nextTurnNumber = state.turnNumber;
  let nextHasPlayedLandThisTurn = state.hasPlayedLandThisTurn;
  const newLogs = [...state.logHistory];
  
  let updatedState = { ...state };

  // 0.7.19 — an additional end step (Y'shtola Rhul: "there is an additional
  // end step after this step"). Consumed FIRST on the way out of the last
  // step: the turn does NOT wrap, so until-end-of-turn effects, control
  // reversion and the exile-window sweeps stay live through the extra step
  // and run when the turn really ends. `endStepOrdinal` re-keys the
  // once-per-step trigger latch (so beginning-of-end-step triggers fire
  // again) and answers "is it the first end step of the turn".
  if (nextIndex >= phaseOrder.length && (state.extraEndSteps || 0) > 0) {
    // CR 500.4 — pools empty at the end of each step, this transition
    // included; the pre-float tags die with the mana they described.
    const stripFloat = (field) => (field || []).map(c =>
      c.floatingFrom !== undefined ? { ...c, floatingFrom: undefined } : c);
    return {
      ...state,
      currentPhase: 'end',
      extraEndSteps: state.extraEndSteps - 1,
      endStepOrdinal: (state.endStepOrdinal || 1) + 1,
      priorityPlayer: stepGrantsPriority('end') ? state.activePlayer : null,
      passedInSuccession: 0,
      playerManaPool: createEmptyManaPool(),
      aiManaPool: createEmptyManaPool(),
      playerBattlefield: stripFloat(state.playerBattlefield),
      aiBattlefield: stripFloat(state.aiBattlefield),
      logHistory: [...state.logHistory,
        '--- Additional end step ---',
        `${state.activePlayer.toUpperCase()} entering END Phase (additional).`]
    };
  }

  if (nextIndex >= phaseOrder.length) {
    // End of turn, switch players
    nextIndex = 0;
    nextActivePlayer = state.activePlayer === 'player' ? 'ai' : 'player';
    nextHasPlayedLandThisTurn = false;
    
    if (nextActivePlayer === 'player') {
      nextTurnNumber += 1;
    }
    
    // Cleanup temporary end-of-turn buffs (Heroic Intervention, Overwhelming
    // Stampede, etc.). 0.7.8 W8 — this used to be 48 lines of deletes that
    // `freshOnEntry` had a SECOND, shorter copy of; the two drifted for six
    // fields and the drift shipped. Both now ask engine/temporary.js, which
    // carries every rationale that used to live here (0.3.2 T3's granted
    // haste, 0.3.4 V4's exact tempGrants teardown, 0.6.0 E7b's marked damage,
    // 0.7.0 P7's crewed Vehicle restore). This sweep has NO extras of its
    // own — that it needed none is itself the evidence the two lists were one
    // list, badly copied.
    const cleanBattlefield = (field) => (field || []).map(stripUntilEndOfTurn);

    updatedState.playerBattlefield = cleanBattlefield(state.playerBattlefield);
    updatedState.aiBattlefield = cleanBattlefield(state.aiBattlefield);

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
    ['playerGraveyard', 'aiGraveyard', 'playerExile', 'aiExile',
      'playerHand', 'aiHand', 'playerLibrary', 'aiLibrary',
      'playerPhasedOut', 'aiPhasedOut'].forEach(zone => {
      updatedState[zone] = (state[zone] || []).map(stripUntilEndOfTurn);
    });

    // 0.3.2 T3: "gain control … until end of turn" ends here. The permanent
    // goes back to its owner's battlefield, tapped state and all — Act of
    // Treason famously hands back a creature that just attacked.
    const control = revertControlWhere(updatedState, (card) => card.controlUntilEndOfTurn === true);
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
    const bottomed = [];
    const sweepWindows = (pile, pileSide) => (pile || []).flatMap(card => {
      if (!permissionLapsed(card.castPermission, { turnNumber: nextTurnNumber, activePlayer: nextActivePlayer })) return [card];
      if (card.castPermission.onLapse === 'bottomLibrary') {
        const stripped = { ...card };
        delete stripped.castPermission;
        // Exile is owner-keyed (CR 400.3), so the pile it sat in is the best
        // hint `ownerOf` can be given when the card carries no owner stamp.
        bottomed.push({ card: stripped, hint: pileSide });
        newLogs.push(`[Window] "${card.name}" was not cast — ${card.castPermission.sourceName || 'the effect'} puts it on the bottom of its owner's library.`);
        return [];
      }
      const closed = { ...card };
      delete closed.castPermission;
      newLogs.push(`[Window] "${card.name}" can no longer be played from exile — ${card.castPermission.sourceName || 'the effect'}'s window has closed.`);
      return [closed];
    });
    updatedState.playerExile = sweepWindows(updatedState.playerExile ?? state.playerExile, 'player');
    updatedState.aiExile = sweepWindows(updatedState.aiExile ?? state.aiExile, 'ai');
    bottomed.forEach(({ card, hint }) => {
      const owner = ownerOf(card, hint);
      const libKey = owner === 'player' ? 'playerLibrary' : 'aiLibrary';
      const lib = updatedState[libKey] ?? state[libKey] ?? [];
      updatedState[libKey] = [...lib, card];
    });

    // Reset lands played counter
    updatedState.landsPlayedThisTurn = 0;
    // 0.7.20 ZD — and this turn's extra drops (Explore), which are the turn's.
    updatedState.extraLandDrops = {};
    // 0.4.2 Y5 — "their FIRST noncreature spell EACH TURN" (Esper Sentinel).
    // Counted per side and cleared with the turn, exactly like the land drop.
    updatedState.spellsCastThisTurn = { player: { all: 0, noncreature: 0 }, ai: { all: 0, noncreature: 0 } };
    // 0.6.7 M3 — "the life they lost this turn" (Warlock Class), and the
    // condition Spectacle and Theater of Horrors read. Cleared with the turn,
    // like the two counters above it.
    updatedState.lifeLostThisTurn = { player: 0, ai: 0 };
    // 0.7.19 — cleared beside it, and for the same reason: "this turn" is the
    // whole restriction, and a tracker that leaks would open Spinerock Knoll on
    // a turn nobody was hit.
    updatedState.damageToPlayersThisTurn = { player: 0, ai: 0 };
    // 0.7.19 — defensive reset: nothing about extra end steps may leak into
    // the next turn. (JSON drops the undefined on save.)
    updatedState.extraEndSteps = 0;
    updatedState.endStepOrdinal = undefined;
    
    newLogs.push(`--- Turn ${nextTurnNumber}: ${nextActivePlayer.toUpperCase()}'s Turn ---`);
  }

  const nextPhaseName = phaseOrder[nextIndex];
  newLogs.push(`${nextActivePlayer.toUpperCase()} entering ${nextPhaseName.toUpperCase()} Phase.`);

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
  if (nextPhaseName === 'beginCombat') {
    // 0.7.20 ZC — a proposal that never became a declaration dies with the
    // combat it was made for, and the declaration flag resets so the NEXT
    // declare attackers step owes its turn-based action again (CR 508.1).
    updatedState.playerBattlefield = (updatedState.playerBattlefield || []).map(card => ({
      ...card,
      attacking: false,
      proposedAttack: false,
      proposedWalkerId: undefined,
      blocking: null,
      blockedBy: []
    }));
    updatedState.aiBattlefield = (updatedState.aiBattlefield || []).map(card => ({
      ...card,
      attacking: false,
      proposedAttack: false,
      proposedWalkerId: undefined,
      blocking: null,
      blockedBy: []
    }));
    updatedState.attackersDeclared = false;
    // 0.8.0 S2 — the defending AI seat's blocks are asked for once per combat.
    updatedState.blocksDeclared = false;
    newLogs.push("System: Initialized combat field. Declare attackers and blockers.");
  }

  // Automate certain phases
  if (nextPhaseName === 'untap') {
    // 0.8.4 S18 — "until your next turn" ends here, for the player whose
    // turn is beginning: protection from everything and a locked life total
    // lapse (engine/playerProtection.js), and everything that player holds
    // phased out phases in BEFORE the untap below, so it untaps normally
    // (CR 702.26b). Both are read off `updatedState`, which the turn-wrap
    // block above has already filled for every zone it touched.
    if (updatedState.playerProtection?.[nextActivePlayer]) {
      updatedState = clearPlayerProtection(updatedState, nextActivePlayer);
      newLogs.push(`[Protection] ${nextActivePlayer.toUpperCase()}'s protection from everything ends — a new turn has begun.`);
    }
    {
      const before = { ...updatedState, logHistory: [] };
      const phasedIn = phaseInFor(before, nextActivePlayer);
      if (phasedIn !== before) {
        newLogs.push(...phasedIn.logHistory);
        updatedState = { ...phasedIn, logHistory: updatedState.logHistory };
      }
    }
    // Untap active player's permanents
    const fieldKey = nextActivePlayer === 'player' ? 'playerBattlefield' : 'aiBattlefield';
    const untapStatics = computeStatics(updatedState);
    updatedState[fieldKey] = (updatedState[fieldKey] || []).map(card => {
      const common = {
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
      if (card.skipNextUntap) {
        return { ...card, ...common, skipNextUntap: false };
      }
      // 0.8.0 S7 — "doesn't untap during your untap step" (Mana Vault, Basalt
      // and Grim Monolith): stays as it is. A permanent that has lost its
      // abilities (Imprisoned in the Moon) has lost this one too.
      if (staysTappedInUntap(card) && !hasLostAllAbilities(untapStatics, card)) {
        return { ...card, ...common };
      }
      return { ...card, ...common, tapped: false };
    });
    // 0.8.0 S7 — "Untap this artifact during each other player's untap step"
    // (Bender's Waterskin): the OTHER side's untap step untaps it.
    const otherKey = nextActivePlayer === 'player' ? 'aiBattlefield' : 'playerBattlefield';
    updatedState[otherKey] = (updatedState[otherKey] || []).map(card =>
      card.tapped && untapsDuringOthersUntap(card) && !hasLostAllAbilities(untapStatics, card)
        ? { ...card, tapped: false } : card);
    
    // Reset active player's mana pool
    const manaKey = nextActivePlayer === 'player' ? 'playerManaPool' : 'aiManaPool';
    updatedState[manaKey] = createEmptyManaPool();
    newLogs.push(`System: Untapped all permanents for ${nextActivePlayer.toUpperCase()} and cleared mana pool.`);
  }

  // 0.4.0 W2: the active player receives priority at the start of each step
  // (CR 117.3a), and the pass count starts over. A new step is by definition
  // not "in succession" with anything that happened in the last one.
  const openPriority = (s) => ({
    ...s,
    priorityPlayer: stepGrantsPriority(nextPhaseName) ? nextActivePlayer : null,
    passedInSuccession: 0
  });

  if (nextPhaseName === 'draw') {
    // Active player draws a card (decking-aware)
    const before = { ...updatedState, logHistory: newLogs };
    const drawn = drawCards(before, nextActivePlayer, 1);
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
    const handKey = nextActivePlayer === 'player' ? 'playerHand' : 'aiHand';
    const reallyDrew = drawn[handKey].length > before[handKey].length;
    return openPriority({
      ...drawn,
      ...(reallyDrew ? { pendingTurnDrawEvent: nextActivePlayer } : {}),
      currentPhase: nextPhaseName,
      activePlayer: nextActivePlayer,
      turnNumber: nextTurnNumber,
      hasPlayedLandThisTurn: nextHasPlayedLandThisTurn
    });
  }

  // Mana pools empty as phases change (real MTG rule); untap already reset the
  // active player's pool above, this covers floating mana left in other phases.
  updatedState.playerManaPool = createEmptyManaPool();
  updatedState.aiManaPool = createEmptyManaPool();
  // Per-source pre-float tags die with the emptied pools
  updatedState.playerBattlefield = (updatedState.playerBattlefield || []).map(c =>
    c.floatingFrom ? { ...c, floatingFrom: undefined } : c);
  updatedState.aiBattlefield = (updatedState.aiBattlefield || []).map(c =>
    c.floatingFrom ? { ...c, floatingFrom: undefined } : c);

  return openPriority({
    ...updatedState,
    currentPhase: nextPhaseName,
    activePlayer: nextActivePlayer,
    turnNumber: nextTurnNumber,
    hasPlayedLandThisTurn: nextHasPlayedLandThisTurn,
    logHistory: newLogs
  });
};

/**
 * General helper to move cards between state zones
 */
export const moveCardBetweenZones = (state, cardId, fromZoneName, toZoneName, controllingSide) => {
  const getZoneArray = (zoneName, side) => {
    if (zoneName === 'hand') return side === 'player' ? 'playerHand' : 'aiHand';
    if (zoneName === 'battlefield') return side === 'player' ? 'playerBattlefield' : 'aiBattlefield';
    if (zoneName === 'graveyard') return side === 'player' ? 'playerGraveyard' : 'aiGraveyard';
    if (zoneName === 'exile') return side === 'player' ? 'playerExile' : 'aiExile';
    if (zoneName === 'library') return side === 'player' ? 'playerLibrary' : 'aiLibrary';
    return null;
  };

  // The card leaves the zone it is actually in — that is the CONTROLLER's
  // side. 0.3.2 T2 / CR 400.3: it arrives in its OWNER's zone. The parameter
  // was named `ownerSide` and every caller passed the controller; the two are
  // now told apart rather than conflated.
  const fromKey = getZoneArray(fromZoneName, controllingSide);
  if (!fromKey) return state;

  const cardIndex = state[fromKey].findIndex(c => c.instanceId === cardId);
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
  if (toZoneName === 'graveyard' || toZoneName === 'hand' || toZoneName === 'library') {
    preparedCard.tapped = false;
    preparedCard.counters = 0;
    preparedCard.summoningSickness = true;
  }

  const updatedToZone = [...state[toKey], preparedCard];

  return {
    ...state,
    [fromKey]: updatedFromZone,
    [toKey]: updatedToZone
  };
};
