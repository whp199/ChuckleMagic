// 0.3.2 T1 — owner/controller split.
//
// Until now a card's owner was inferred from the array it happened to be
// sitting in. That is only correct while control never changes, which is
// exactly why mind control and Act of Treason were unimplementable.
//
// CR 400.3: an object moving to a hand, library, graveyard or command zone
// goes to its OWNER's copy of that zone. Only the battlefield and the stack
// have a controller. This module is the one place that answers "whose card is
// this?", so the answer cannot drift between the eight sites that ask.
//
// THE FALLBACK CHAIN IS THE POINT. `card.owner` is stamped at creation from
// 0.3.2 on, but undo snapshots, `stateHistory` clones and every test fixture
// written before this release predate the field. Reading owner must never
// throw away a card because it was minted by an older code path.
//
// Four-seat series, step 0A: a side is any SEAT ID (engine/seats.js), and the
// id prefix is decoded by ONE anchored grammar rather than a longest-first
// prefix chain, so an `ai2_…` id can never read as the `ai` seat by an
// ordering mistake. seats.js is a leaf that imports nothing, so this module
// may import it without a cycle.

import { isSeatId, asSeat, seatsOf, zoneKey, isEliminated, labelFor } from './seats';

/** The two sides of the two-seat game, in the order zone-key helpers expect. Kept for its importers. */
export const SIDES = ['player', 'ai'];

// A minted instance id: `<seat>_…` or `<seat>_cmd_…` — `player_l9x_a1`,
// `ai_cmd_l9x_a1`, `ai2_l9x_a1`, `ai2_cmd_l9x_a1`. The seat is the whole
// first token, so `ai2_` never matches `ai_` and vice versa.
const ID_PREFIX_RE = /^(player|ai\d*)(_cmd)?_/;

/**
 * Owner of a card instance.
 *
 *   1. `card.owner`, when stamped with a seat id (0.3.2+).
 *   2. The `instanceId` prefix, decoded by `ID_PREFIX_RE` — `player_*`,
 *      `player_cmd_*`, `ai_*`, `ai_cmd_*`, `ai2_*`, `ai2_cmd_*`, …
 *   3. The LEGACY bare prefix WITHOUT an underscore — pre-0.3.2 fixtures
 *      minted ids like `playerX`/`aiFoo`; this is what made the old
 *      `cardId.startsWith('player')` check work at all.
 *   4. The caller's fallback — for tokens and stubs whose id carries no seat
 *      (`token_beast_…`), the caller knows the controlling seat and that is
 *      the best available answer.
 *
 * Defaults to 'player' only when nothing else is known, matching the old
 * behavior's bias for a card that isn't obviously the AI's.
 */
export const ownerOf = (card, fallback) => {
  if (isSeatId(card?.owner)) return card.owner;

  const id = card?.instanceId || '';
  const minted = ID_PREFIX_RE.exec(id);
  if (minted) return minted[1];
  if (id.startsWith('player')) return 'player';
  if (id.startsWith('ai')) return 'ai';

  return asSeat(fallback, 'player');
};

/**
 * Same question, asked with only an id in hand — the MOVE_CARD path knows the
 * card id before it has located the card. Prefer `ownerOf` whenever the card
 * object is available; this cannot see a stamped `owner` field.
 */
export const ownerOfId = (cardId, fallback) => ownerOf({ instanceId: cardId }, fallback);

/** Stamps ownership onto a freshly minted card instance. */
export const stampOwner = (card, side) => ({ ...card, owner: asSeat(side, 'player') });

/**
 * Zone-key helpers, owner-aware. `zoneKeyFor('graveyard', ownerOf(card))`
 * reads as the rule it implements. `ZONE_KEYS` is the two-seat table its
 * importers read; `zoneKeyFor` answers for any seat id (`'ai2'` →
 * `'ai2Graveyard'`) and, as it always has, reads an unknown side as the
 * player's.
 */
export const ZONE_KEYS = {
  hand: { player: 'playerHand', ai: 'aiHand' },
  battlefield: { player: 'playerBattlefield', ai: 'aiBattlefield' },
  graveyard: { player: 'playerGraveyard', ai: 'aiGraveyard' },
  exile: { player: 'playerExile', ai: 'aiExile' },
  library: { player: 'playerLibrary', ai: 'aiLibrary' }
};

const ZONE_SUFFIX = { hand: 'Hand', battlefield: 'Battlefield', graveyard: 'Graveyard', exile: 'Exile', library: 'Library' };

export const zoneKeyFor = (zoneName, side) =>
  ZONE_SUFFIX[zoneName] ? zoneKey(isSeatId(side) ? side : 'player', ZONE_SUFFIX[zoneName]) : null;

/**
 * Where a card goes when it leaves the battlefield or the stack.
 *
 * The battlefield is the one destination a control-changing effect may
 * redirect: `destControllerOverride` is honored there and nowhere else.
 * Everything else is the owner's, full stop.
 */
export const destinationSideFor = (zoneName, card, { controllerOverride, fallback } = {}) => {
  if (zoneName === 'battlefield' && isSeatId(controllerOverride)) return controllerOverride;
  return ownerOf(card, fallback);
};

/**
 * True when a card is on a battlefield that isn't its owner's — i.e. someone
 * has taken it. Used by the reversion sweeps in T3 and by the log lines that
 * want to say "returns to its owner".
 */
export const isControlledByOpponent = (card, controllingSide) =>
  isSeatId(controllingSide) && ownerOf(card, controllingSide) !== controllingSide;

/**
 * 0.3.2 T3 — the reversion half of a control change.
 *
 * Walks every seat's battlefield and hands back every permanent for which
 * `shouldRevert(card, controllingSide)` is true, clearing the control markers
 * as it goes. Two callers, both of them sweeps that already existed:
 *
 *   - progressPhase's end-of-turn cleanup  → `controlUntilEndOfTurn`
 *   - runStateBasedActions                  → `controlSourceId` has left play
 *
 * A permanent already on its owner's battlefield is only cleaned, never moved,
 * so a "gain control of your own creature" no-op cannot duplicate it. A
 * permanent whose owner is not seated at this table (a foreign fixture) is
 * cleaned and stays where it is rather than vanishing into a key nobody reads.
 *
 * Four-seat series, step 2D — a permanent whose control would return to a
 * seat that has LEFT THE GAME is exiled instead (the CR 800.4 sub-rule on
 * control effects that end after a player leaves; cited by content, §14.2):
 * it goes to that owner's exile with its markers cleared and a `[Control]`
 * log line of its own, and is reported under `exiled`, not `reverted`, so a
 * caller that logs "returns to its owner" over `reverted` stays truthful. By
 * construction the departed seat's owned objects have already left the game
 * (elimination.js clause 1), so this branch is the defensive shape of the
 * rule, not a path a well-formed state reaches. No leaves-the-battlefield
 * event is announced here: this module is pure state, as it always was.
 *
 * Returns { state, changed, reverted: [{ card, from }] } — plus
 * `exiled: [{ card, from }]` only when something was exiled. `state` is
 * returned untouched when nothing matched, so callers can use identity to
 * detect work. At N=2 the output is byte-identical to the two-key version
 * this replaced.
 */
export const revertControlWhere = (state, shouldRevert) => {
  const reverted = [];
  const exiled = [];
  let changed = false;
  const seats = seatsOf(state);

  // Phase 1: decide, without moving anything. Keeps the two passes from
  // seeing each other's output.
  const staying = Object.fromEntries(seats.map(s => [s, []]));
  const returning = Object.fromEntries(seats.map(s => [s, []]));
  const exiles = {};

  seats.forEach(side => {
    (state[zoneKey(side, 'Battlefield')] || []).forEach(card => {
      if (!shouldRevert(card, side)) { staying[side].push(card); return; }
      changed = true;
      const clean = { ...card };
      delete clean.controlUntilEndOfTurn;
      delete clean.controlSourceId;
      delete clean.controlUntilOrdinal;

      const owner = ownerOf(clean, side);
      const home = seats.includes(owner) ? owner : side;
      if (home === side) {
        // Markers cleared, but it was never anyone else's — stays put.
        staying[side].push(clean);
        return;
      }
      if (isEliminated(state, home)) {
        // 2D — the owner has left the game: exiled, never returned.
        const exKey = zoneKey(home, 'Exile');
        const gone = { ...clean };
        ['tapped', 'attacking', 'attackingPlayer', 'attackingWalkerId', 'blocking', 'blockedBy',
          'counters', 'attachedTo', 'attachedToName', 'summoningSickness', 'floatingFrom', 'ringBearer']
          .forEach(k => delete gone[k]);
        exiles[exKey] = [...(exiles[exKey] || []), gone];
        exiled.push({ card, from: side });
        return;
      }
      // A permanent returning to its owner is newly under their control, so it
      // is summoning sick again and cannot be mid-combat.
      delete clean.suspendHaste;
      // EDHREC cluster 131 — another player controls it: no longer a Ring-bearer.
      delete clean.ringBearer;
      returning[home].push({
        ...clean,
        controlledSinceUpkeep:state.upkeepsBegun?.[home]||0,
        summoningSickness: true,
        attacking: false,
        blocking: null,
        blockedBy: []
      });
      // The record carries the PRE-revert card: the log wants to know WHY it
      // went home, and the why (controlSourceId) is exactly what `clean`
      // just deleted.
      reverted.push({ card, from: side });
    });
  });

  if (!changed) return { state, changed: false, reverted: [] };

  // Phase 2: rejoin, every seat's battlefield rebuilt in seat order.
  const fields = {};
  seats.forEach(side => { fields[zoneKey(side, 'Battlefield')] = [...staying[side], ...returning[side]]; });
  Object.entries(exiles).forEach(([exKey, cards]) => { fields[exKey] = [...(state[exKey] || []), ...cards]; });
  const lines = exiled.map(({ card }) =>
    `[Control] "${card.name}" would return to ${labelFor(ownerOf(card, 'player'))}, who has left the game — it is exiled instead.`);

  // `exiled` is present only when something was exiled: the result shape a
  // caller that never meets a departed seat sees is the old three-key one.
  return {
    state: lines.length === 0
      ? { ...state, ...fields }
      : { ...state, ...fields, logHistory: [...(state.logHistory || []), ...lines] },
    changed: true,
    reverted,
    ...(exiled.length > 0 ? { exiled } : {})
  };
};
