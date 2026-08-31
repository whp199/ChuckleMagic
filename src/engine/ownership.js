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

/** The two sides, in the order zone-key helpers expect. */
export const SIDES = ['player', 'ai'];

const isSide = (v) => v === 'player' || v === 'ai';

/**
 * Owner of a card instance.
 *
 *   1. `card.owner`, when stamped (0.3.2+).
 *   2. The `instanceId` prefix — `player_*`, `player_cmd_*`, `ai_*`,
 *      `ai_cmd_*`. Every pre-0.3.2 card carries one; this is what made the
 *      old `cardId.startsWith('player')` check work at all.
 *   3. The caller's fallback — for tokens and stubs whose id carries no side
 *      (`token_beast_…`), the caller knows the controlling side and that is
 *      the best available answer.
 *
 * Defaults to 'player' only when nothing else is known, matching the old
 * behavior's bias for a card that isn't obviously the AI's.
 */
export const ownerOf = (card, fallback) => {
  if (isSide(card?.owner)) return card.owner;

  const id = card?.instanceId || '';
  if (id.startsWith('player')) return 'player';
  if (id.startsWith('ai')) return 'ai';

  if (isSide(fallback)) return fallback;
  return 'player';
};

/**
 * Same question, asked with only an id in hand — the MOVE_CARD path knows the
 * card id before it has located the card. Prefer `ownerOf` whenever the card
 * object is available; this cannot see a stamped `owner` field.
 */
export const ownerOfId = (cardId, fallback) => ownerOf({ instanceId: cardId }, fallback);

/** Stamps ownership onto a freshly minted card instance. */
export const stampOwner = (card, side) => ({ ...card, owner: isSide(side) ? side : 'player' });

/**
 * Zone-key helpers, owner-aware. `zoneKeyFor('graveyard', ownerOf(card))`
 * reads as the rule it implements.
 */
export const ZONE_KEYS = {
  hand: { player: 'playerHand', ai: 'aiHand' },
  battlefield: { player: 'playerBattlefield', ai: 'aiBattlefield' },
  graveyard: { player: 'playerGraveyard', ai: 'aiGraveyard' },
  exile: { player: 'playerExile', ai: 'aiExile' },
  library: { player: 'playerLibrary', ai: 'aiLibrary' }
};

export const zoneKeyFor = (zoneName, side) => ZONE_KEYS[zoneName]?.[isSide(side) ? side : 'player'] || null;

/**
 * Where a card goes when it leaves the battlefield or the stack.
 *
 * The battlefield is the one destination a control-changing effect may
 * redirect: `destControllerOverride` is honored there and nowhere else.
 * Everything else is the owner's, full stop.
 */
export const destinationSideFor = (zoneName, card, { controllerOverride, fallback } = {}) => {
  if (zoneName === 'battlefield' && isSide(controllerOverride)) return controllerOverride;
  return ownerOf(card, fallback);
};

/**
 * True when a card is on a battlefield that isn't its owner's — i.e. someone
 * has taken it. Used by the reversion sweeps in T3 and by the log lines that
 * want to say "returns to its owner".
 */
export const isControlledByOpponent = (card, controllingSide) =>
  isSide(controllingSide) && ownerOf(card, controllingSide) !== controllingSide;

/**
 * 0.3.2 T3 — the reversion half of a control change.
 *
 * Walks both battlefields and hands back every permanent for which
 * `shouldRevert(card, controllingSide)` is true, clearing the control markers
 * as it goes. Two callers, both of them sweeps that already existed:
 *
 *   - progressPhase's end-of-turn cleanup  → `controlUntilEndOfTurn`
 *   - runStateBasedActions                  → `controlSourceId` has left play
 *
 * A permanent already on its owner's battlefield is only cleaned, never moved,
 * so a "gain control of your own creature" no-op cannot duplicate it.
 *
 * Returns { state, changed, reverted: [{ card, from }] }. `state` is returned
 * untouched when nothing matched, so callers can use identity to detect work.
 */
export const revertControlWhere = (state, shouldRevert) => {
  const reverted = [];
  let changed = false;

  // Phase 1: decide, without moving anything. Keeps the two passes from
  // seeing each other's output.
  const staying = { player: [], ai: [] };
  const returning = { player: [], ai: [] };

  SIDES.forEach(side => {
    (state[side === 'player' ? 'playerBattlefield' : 'aiBattlefield'] || []).forEach(card => {
      if (!shouldRevert(card, side)) { staying[side].push(card); return; }
      changed = true;
      const clean = { ...card };
      delete clean.controlUntilEndOfTurn;
      delete clean.controlSourceId;

      const owner = ownerOf(clean, side);
      if (owner === side) {
        // Markers cleared, but it was never anyone else's — stays put.
        staying[side].push(clean);
        return;
      }
      // A permanent returning to its owner is newly under their control, so it
      // is summoning sick again and cannot be mid-combat.
      returning[owner].push({
        ...clean,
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

  // Phase 2: rejoin.
  const fields = {
    player: [...staying.player, ...returning.player],
    ai: [...staying.ai, ...returning.ai]
  };

  return {
    state: {
      ...state,
      playerBattlefield: fields.player,
      aiBattlefield: fields.ai
    },
    changed: true,
    reverted
  };
};
