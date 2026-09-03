// Elimination — loss as a state-based action, CR 800.4a departure in its
// printed order, every loser of one check in one sweep, the last seat
// standing, and the standings (four-seat series, step 2D; plan §7, §0.4 R5,
// R6, R7, R18, M32).
//
// LOSS IS PER SEAT. `seatLoses(state, seat)` is the per-seat form of the
// two-seat `checkGameEnd` this module replaces: life 0 or less (CR 704.5a),
// decked (704.5b), 21 or more combat damage from ONE commander (903.10a —
// 15 + 15 from two commanders is not a loss). The commander-damage row is
// keyed by the commander OBJECT's `_cmd_` instance id, which survives the
// command-zone round trip and every control change, so the row keeps
// accumulating for the object, whoever controls it (R18). Reason precedence
// is the old one: life, decking, commander.
//
// A SEAT THAT LOSES LEAVES THE GAME — `eliminateSeat`, CR 800.4a in its
// printed order, each clause a test in elimination.test.js:
//
//   1. every object it OWNS leaves the game, from EVERY zone of EVERY seat:
//      every battlefield (a permanent of its that someone else controls
//      included), every hand, library, graveyard and exile (its cards
//      sitting face-down or castable in another seat's exile — Gonti,
//      Villainous Wealth, Chaos Wand, the impulse cluster — included), its
//      command zone, and the stack (its spells simply cease — nothing is
//      "countered", nothing `dies`);
//   2. every control effect in its favour ends: a permanent it controlled
//      through a marker (`controlSourceId`, `controlUntilEndOfTurn`) goes
//      home to its owner through `revertControlWhere` — the one revert;
//   3. every non-card object on the stack it controls (a trigger, an
//      ability, a copy) ceases to exist;
//   4. anything it STILL controls — a permanent it cast from another seat's
//      zone and so controlled by default rather than by an effect (Gonti,
//      Villainous Wealth), a spell it controls but does not own — is EXILED
//      to its owner's exile, with a log line;
//   5. `permanentLeft` is announced for every permanent that left, with
//      `leftGame: true`, on the LEAVES-THE-BATTLEFIELD half only: other
//      seats' "whenever a creature … leaves the battlefield" observers see
//      it, and no `dies` event is emitted (CR 700.4 — leaving the game is
//      not dying: no Blood Artist, no Zulaport). 2B's `observesDies`
//      refuses `leftGame` as well; both hold at once;
//   6. nothing is created or triggered for it: `CREATE_TOKEN` refuses an
//      eliminated controller (mutations.js), a delayed trigger stored for it
//      is dropped (today's delayed triggers are stamps on the card and left
//      with it), and the event bus skips its listeners (2B);
//   7. `dropRequestsFor` — every pending slot addressed to it is dropped, a
//      walk parked on it resumes past it, a walk that merely listed it
//      forgets it; and a walk whose CONTROLLER it was (its spell asked the
//      table something) is dropped outright, because that spell ceased to
//      exist in step 1;
//   8. if it held priority, priority passes to the next live seat with
//      `passedInSuccession` KEPT (§5: conceding is not a pass, and the passes
//      already counted were made without an action between them) and
//      `holdingPriority` cleared;
//   9. attackers aimed at it stay attacking — the CR has no "removed from
//      combat" rule for this; combat damage to it is simply not dealt (2C);
//  10. the record: `seats[seat].eliminated = { reason, turn, sweep, by }`
//      (a fresh object — `DEFAULT_SEATS` is frozen), and the log line
//      `=== AI2 leaves the game (commander damage from "Kefka") ===`.
//
//  The record is WRITTEN FIRST in the code below although it is the last
//  clause — and in a sweep of several losers EVERY loser is stamped before
//  ANY of them departs. A compiled leaves-the-battlefield trigger on a live
//  seat applies its mutations inline during clause 5, and that applier ends
//  in state-based actions of its own: the nested pass must see every loser
//  of this sweep as already gone, or it would depart the next one itself
//  with a sweep ordinal of its own (two Earthquaked seats placed 3rd and
//  4th instead of sharing 3rd — the verifier's find). The same pre-stamp is
//  what keeps a seat that loses ALONGSIDE from being announced to: its
//  listeners are still on the battlefield while the earlier loser's
//  permanents leave, and the bus skips the listeners of an eliminated seat
//  (2B), so they see nothing. `nextSeatAfter`, `dropRequestsFor` and every
//  set helper read an eliminated anchor correctly, so nothing below depends
//  on the order beyond that.
//
//  Two stamp leaks the clauses close as they go: a cast permission the
//  departed seat held on someone else's card (an impulse exile, Gonti's
//  prize still in exile — `castPermission.by`) is stripped wherever the
//  card sits, nobody may cast it now; and a draw echo stamped for it before
//  it left (`pendingTurnDrawEvent`, the draw step → Tabletop's draw funnel)
//  is cleared, or "whenever you draw" would fire for a player no longer in
//  the game.
//
//  A Curse enchanting the departed seat is put into its owner's graveyard
//  (CR 704.5m — attached to something that is no longer a player in the
//  game), the same way the orphan sweep bins an Aura whose host left.
//
// ONE SWEEP PER CHECK. `sweepEliminatedSeats` runs inside the state-based
// fixed-point loop (sba.js) — leaving is not itself a state-based action
// (CR 800.4a), it happens as soon as the player loses, and that is this
// moment. EVERY seat that loses in one check leaves in the SAME sweep with a
// shared `sweep` ordinal (R6: two seats Earthquaked together share a place),
// stamped together and then departed in turn order — and ONLY WHEN THE GAME
// GOES ON, i.e. when at least TWO live seats would remain (rule 6 of the
// series). When the check would leave one seat or none, nothing is swept
// and `checkGameEnd` ends the game: at two players that is every loss, so
// the two-player post-loss state is byte-identical to the pre-step one
// (pinned).
//
// "YOU WIN THE GAME" / "LOSES THE GAME" (the WIN_GAME / LOSE_GAME mutations
// of 0.8.4 S18 — mutations.js calls `resolveGameEffect`). A win ends the
// game for the whole table (CR 104.1: the game ends when a player wins) —
// today's record plus `standings`, every other live seat sharing the place
// below the winner. A loss makes the named seat LEAVE (CR 800.4a, reason
// `'effect'` on its record) while two or more other seats are live, and the
// table plays on; with one other seat live that seat wins and the game
// ends with today's record plus `standings`. At two players the record's
// four old fields and the two log lines are byte-identical to S18's.
//
// THE GAME ENDS when at most one seat survives the check: the sole survivor
// wins (CR 104.2a — every opponent has left), or it is a draw ONLY when the
// last live seats all lose together (104.4a — never when two of four die).
// `checkGameEnd` returns the old `{ over, winner, reason, detail }` — at
// N=2 byte-identical, `detail` the old draw string — PLUS `standings`, an
// ARRAY of `{ seat, personaId, place, reason, life, turn, sweep, detail }`
// ordered winner first, then the seats that lost in this check, then the
// departed seats by descending sweep; seats that left in one sweep share a
// place (never a seat-keyed map: the mirror swaps keys at depth 0 only, §4).
// `detail` for a commander loss is `{ commanderId, name, owner }` (R18).
// `concedeSeat` is Tabletop's scoop: at N=2 today's `gameOver` plus
// `standings` and the unchanged log line; in a pod the seat leaves and the
// table plays on. `gameOverLine` is the one source of the watcher's line:
// today's three strings at N=2, `=== GAME OVER: AI2 wins (life) ===` in a pod.
//
// KNOWN LIMITS, written down for PROJECT_STATE §3 (§14.2):
//   - No "exile until this leaves the battlefield" duration shape exists in
//     the engine yet. When it lands, a duration whose SOURCE belonged to a
//     departed seat returns the exiled card at once (the source left the
//     game, so the duration ended), while an O-Ring-style leaves-trigger of
//     the departed seat never fires (step 6).
//   - The human's mulligan declaration position is an approximation (§5,
//     step 2A): AI seats declare in turn order from the first seat, the
//     human at its own pace — the standings and every read here are
//     unaffected; cross-referenced so the two limits are recorded together.
//   - A permanent-duration control effect that stamped no marker is
//     indistinguishable from a permanent the seat controlled by default:
//     both are exiled in step 4 (the CR would return the former). Every
//     GAIN_CONTROL with a source stamps `controlSourceId` today.
//   - The engine has no sandbox flag; a seat at 0 life in a sandbox pod is
//     swept like any other (the two-player sandbox is unaffected: nothing is
//     swept at N=2).
//   - A single-audience request parked without a continuation carries no
//     `controller`, so a departed seat's spell that asked the human exactly
//     one thing leaves its request open; the item it belonged to is gone
//     from the stack, and Tabletop's completion handler pops nothing.
//
// Imports: the seat vocabulary, ownership (the one revert), requests (the
// slot list and `dropRequestsFor`), phases (the positional clock) and
// events (the ONE departure funnel). rules.js re-exports `checkGameEnd`
// from here; the resulting import cycle (rules → elimination → events → …
// → rules) is function-body only, as the sba ↔ mutations cycle is.

import {
  seatsOf, liveSeats, isEliminated, nextSeatAfter, zoneKey, allOf, labelFor,
  seatOf, seatPersonaId, seatIsHuman, isSeatId, asSeat
} from './seats';
import { ownerOf, ownerOfId, revertControlWhere } from './ownership';
import { dropRequestsFor, PENDING_REQUEST_SLOTS, hasContinuation } from './requests';
import { turnOrdinal } from './phases';
import { emitPermanentLeft } from './events';

// rules.js's `toNumber`, inlined so this module does not import the module
// that re-exports it.
const num = (v) => { const n = parseInt(v, 10); return Number.isNaN(n) ? 0 : n; };

const withLog = (state, lines) => {
  const add = (Array.isArray(lines) ? lines : [lines]).filter(Boolean);
  return add.length === 0 ? state : { ...state, logHistory: [...(state.logHistory || []), ...add] };
};

// The card zones a seat's objects can sit in, beside the battlefield and the
// command zone (0.8.4 S18's phased-out holding zone included: a phased-out
// permanent is on the battlefield for CR 800.4a).
const PILE_SUFFIXES = ['Hand', 'Library', 'Graveyard', 'Exile', 'PhasedOut'];

// ---------------------------------------------------------------------------
// Loss
// ---------------------------------------------------------------------------

/** The name and owner of a commander object, for the standings' detail. */
const commanderDetail = (state, commanderId) => {
  const inZones = [
    ...allOf(state, 'Battlefield'),
    ...(state?.stack || []).map(i => i?.card).filter(Boolean),
    ...allOf(state, 'Graveyard'), ...allOf(state, 'Exile'), ...allOf(state, 'Hand'), ...allOf(state, 'Library')
  ].find(c => c?.instanceId === commanderId) || null;
  const owner = inZones ? ownerOf(inZones, ownerOfId(commanderId, 'player')) : ownerOfId(commanderId, 'player');
  const card = inZones
    || (state?.[zoneKey(owner, 'CommandZone')]?.commander?.instanceId === commanderId
      ? state[zoneKey(owner, 'CommandZone')].commander : null)
    || (state?.[zoneKey(owner, 'CommanderCard')]?.instanceId === commanderId
      ? state[zoneKey(owner, 'CommanderCard')] : null)
    || null;
  return { commanderId, name: card?.name || null, owner };
};

/**
 * Why `seat` loses right now — `{ reason, by, detail }` — or null while it
 * does not. `by` is the commander's instance id for a commander loss, else
 * null; `detail` is `{ commanderId, name, owner }` for a commander loss.
 * The life read is the old raw comparison (`<= 0`), so an absent life total
 * is not a loss and every old fixture reads as it did.
 */
export const lossReasonOf = (state, seat) => {
  if (!state || !isSeatId(seat)) return null;
  if (state[zoneKey(seat, 'Life')] <= 0) return { reason: 'life', by: null, detail: null };
  if (state[zoneKey(seat, 'DeckedOut')]) return { reason: 'decking', by: null, detail: null };
  const row = state.commanderDamage?.[seat] || {};
  const lethal = Object.entries(row).find(([, total]) => num(total) >= 21);
  if (lethal) return { reason: 'commander', by: lethal[0], detail: commanderDetail(state, lethal[0]) };
  return null;
};

/** Does `seat` lose the game right now (CR 704.5a–b, 903.10a)? */
export const seatLoses = (state, seat) => !!lossReasonOf(state, seat);

/** The live seats that lose in this check, in turn order. */
export const losersOf = (state) => liveSeats(state).filter(seat => seatLoses(state, seat));

// The parenthetical of the leaves / GAME OVER lines.
const reasonPhrase = (reason, detail, sourceName = null) => {
  if (reason === 'commander') return detail?.name ? `commander damage from "${detail.name}"` : 'commander damage';
  if (reason === 'effect') return sourceName ? `effect of "${sourceName}"` : 'effect';
  return String(reason || 'effect');
};

// ---------------------------------------------------------------------------
// Departure — CR 800.4a
// ---------------------------------------------------------------------------

// A stack item that is not a card: a trigger, an activated ability, a copy.
const isNonCardStackObject = (item) =>
  !!(item?.isTrigger || item?.card?.isTrigger || item?.card?.isAbility || item?.card?.isCopy);

// A card leaving the stack or the battlefield for exile carries none of the
// stamps that only mean something where it was.
const asExiled = (card) => {
  const clean = { ...card };
  ['castPermission', 'isKicked', 'xValue', 'isOverloaded', 'tapped', 'attacking', 'attackingPlayer',
    'attackingWalkerId', 'blocking', 'blockedBy', 'counters', 'attachedTo', 'attachedToName',
    'attachedToPlayer', 'summoningSickness', 'controlUntilEndOfTurn', 'controlSourceId', 'floatingFrom']
    .forEach(k => delete clean[k]);
  return clean;
};

// The record (clause 10), stamped BEFORE the departure runs — the header's
// re-entrancy reason: a sweep stamps every loser first, then departs them.
const stampEliminated = (state, seat, { reason, by, sweep }) => ({
  ...state,
  eliminationSweeps: Math.max(num(state.eliminationSweeps), sweep),
  seats: {
    ...(state.seats || {}),
    [seat]: { ...seatOf(state, seat), eliminated: { reason, turn: turnOrdinal(state), sweep, by: by || null } }
  }
});

// Clauses 1–9 for a seat whose record is already stamped (`eliminateSeat`
// and the sweep both come through here; nothing else may — an unstamped
// seat would be departed again by the first nested state-based pass).
const departStampedSeat = (state, seat, { reason, detail, sourceName }, ctx) => {
  const label = labelFor(seat);
  const seats = seatsOf(state);
  let updated = { ...state };
  const logs = [`=== ${label} leaves the game (${reasonPhrase(reason, detail, sourceName)}) ===`];

  // Clause 1 — every object it owns leaves, from every zone of every seat.
  const left = [];            // permanents that left the battlefield: { card, fieldSeat }
  let pileCards = 0;
  let spells = 0;
  seats.forEach(fieldSeat => {
    const key = zoneKey(fieldSeat, 'Battlefield');
    const field = updated[key] || [];
    const kept = field.filter(card => {
      if (ownerOf(card, fieldSeat) !== seat) return true;
      left.push({ card, fieldSeat });
      return false;
    });
    if (kept.length !== field.length) updated[key] = kept;
  });
  seats.forEach(pileSeat => {
    PILE_SUFFIXES.forEach(suffix => {
      const key = zoneKey(pileSeat, suffix);
      const pile = updated[key];
      if (!Array.isArray(pile) || pile.length === 0) return;
      const kept = pile.filter(card => {
        if (ownerOf(card, pileSeat) !== seat) return true;
        pileCards += 1;
        return false;
      });
      if (kept.length !== pile.length) updated[key] = kept;
    });
  });
  const cz = updated[zoneKey(seat, 'CommandZone')];
  if (cz && typeof cz === 'object' && cz.commander) updated[zoneKey(seat, 'CommandZone')] = { ...cz, commander: null };

  // Clause 1 (the stack), 3 and 4 — its spells cease, its non-card objects
  // cease, the spells it controls but does not own are exiled to their owners.
  const exiledSpells = [];
  const ceased = [];
  const stack = (updated.stack || []).filter(item => {
    const controller = asSeat(item?.controller, null);
    const card = item?.card || {};
    if (isNonCardStackObject(item)) {
      if (controller !== seat) return true;
      ceased.push(card.name || 'an ability');
      return false;
    }
    const owner = ownerOf(card, controller || seat);
    if (owner === seat) { spells += 1; return false; }
    if (controller === seat) { exiledSpells.push({ card, owner }); return false; }
    return true;
  });
  if (stack.length !== (updated.stack || []).length) updated.stack = stack;
  logs.push(`${label}'s cards leave the game: ${left.length} permanent(s), ${pileCards} card(s) in hands, libraries, graveyards and exile, ${spells} spell(s) on the stack.`);
  ceased.forEach(name => logs.push(`"${name}" on the Stack ceases to exist — ${label} has left the game.`));
  exiledSpells.forEach(({ card, owner }) => {
    const exKey = zoneKey(owner, 'Exile');
    updated[exKey] = [...(updated[exKey] || []), asExiled(card)];
    logs.push(`"${card.name}" on the Stack is exiled — ${label} controlled it and has left the game.`);
  });

  // A card that sat in the departed seat's hand, library, graveyard or exile
  // but belongs to a seat still playing goes to that owner's pile of the same
  // zone (CR 400.3 — it should have been there); a phased-out permanent it
  // controlled is exiled to its owner with the rest of what it controlled.
  PILE_SUFFIXES.forEach(suffix => {
    const key = zoneKey(seat, suffix);
    const pile = updated[key];
    if (!Array.isArray(pile) || pile.length === 0) return;
    const staying = [];
    pile.forEach(card => {
      const owner = ownerOf(card, seat);
      const home = suffix === 'PhasedOut' ? 'Exile' : suffix;
      const homeKey = zoneKey(seats.includes(owner) ? owner : seat, home);
      // An owner not seated at this table (a foreign fixture): stays put
      // rather than vanishing into a key nobody reads, as ownership.js does.
      if (homeKey === key) { staying.push(card); return; }
      updated[homeKey] = [...(updated[homeKey] || []), suffix === 'PhasedOut' ? asExiled(card) : card];
      logs.push(suffix === 'PhasedOut'
        ? `"${card.name}" is exiled — ${label} controlled it phased out and has left the game.`
        : `"${card.name}" goes to ${labelFor(owner)}'s ${suffix.toLowerCase()} — it was in ${label}'s (CR 400.3).`);
    });
    updated[key] = staying;
  });

  // A cast permission the departed seat held on someone else's card (an
  // impulse exile, Gonti's prize still in exile) died with it — nobody may
  // cast the card now. Stripped wherever the card sits, the card the
  // relocation above just moved home included; a stamp leak otherwise
  // (§14.1 risk 9).
  const permissionOf = (card) => asSeat(card?.castPermission?.by, null);
  seats.forEach(pileSeat => {
    PILE_SUFFIXES.forEach(suffix => {
      const key = zoneKey(pileSeat, suffix);
      const pile = updated[key];
      if (!Array.isArray(pile) || !pile.some(card => permissionOf(card) === seat)) return;
      updated[key] = pile.map(card => {
        if (permissionOf(card) !== seat) return card;
        const clean = { ...card };
        delete clean.castPermission;
        logs.push(`"${card.name}" may no longer be cast — ${label}, who could cast it, has left the game.`);
        return clean;
      });
    });
  });

  // Clause 2 — every control effect in its favour ends.
  const control = revertControlWhere(updated, (card, side) =>
    side === seat && ownerOf(card, side) !== seat && !!(card.controlSourceId || card.controlUntilEndOfTurn));
  if (control.changed) {
    updated = control.state;
    control.reverted.forEach(({ card }) =>
      logs.push(`[Control] "${card.name}" returns to ${labelFor(ownerOf(card, seat))} — ${label}'s control of it has ended.`));
    // An object whose owner has ALSO left (a co-loser of this sweep, already
    // stamped) was exiled by the revert instead of returned: it left the
    // battlefield too, and is announced with the rest.
    (control.exiled || []).forEach(({ card, from }) => left.push({ card, fieldSeat: from }));
  }

  // Clause 4 — what it still controls on its battlefield is exiled to its owner.
  const ownField = zoneKey(seat, 'Battlefield');
  (updated[ownField] || []).forEach(card => {
    const owner = ownerOf(card, seat);
    left.push({ card, fieldSeat: seat });
    if (card.isToken || !seats.includes(owner)) {
      logs.push(`Token "${card.name}" ceases to exist — ${label} controlled it and has left the game.`);
      return;
    }
    const exKey = zoneKey(owner, 'Exile');
    updated[exKey] = [...(updated[exKey] || []), asExiled(card)];
    logs.push(`"${card.name}" is exiled to ${labelFor(owner)}'s exile — ${label} controlled it and has left the game.`);
  });
  if ((updated[ownField] || []).length > 0) updated[ownField] = [];

  // A Curse on the departed player has nothing legal to enchant (CR 704.5m).
  seats.forEach(fieldSeat => {
    if (fieldSeat === seat) return;
    const key = zoneKey(fieldSeat, 'Battlefield');
    const field = updated[key] || [];
    const curses = field.filter(c => asSeat(c?.attachedToPlayer, null) === seat);
    if (curses.length === 0) return;
    updated[key] = field.filter(c => !curses.includes(c));
    curses.forEach(curse => {
      left.push({ card: curse, fieldSeat });
      if (curse.isToken) {
        logs.push(`[Aura] Token "${curse.name}" ceases to exist — the player it enchanted has left the game.`);
        return;
      }
      const clean = { ...curse };
      delete clean.attachedToPlayer;
      delete clean.attachedToName;
      const gKey = zoneKey(ownerOf(curse, fieldSeat), 'Graveyard');
      updated[gKey] = [...(updated[gKey] || []), clean];
      logs.push(`[Aura] "${curse.name}" is put into the graveyard — the player it enchanted has left the game.`);
    });
  });

  // Clause 6 — a delayed trigger stored for it is dropped (today's delayed
  // triggers ride the card as `atNextEndStep` stamps and left with it; the
  // state list is the shape the transposition registers).
  if (Array.isArray(updated.delayedTriggers) && updated.delayedTriggers.some(t => asSeat(t?.controller, null) === seat)) {
    updated.delayedTriggers = updated.delayedTriggers.filter(t => asSeat(t?.controller, null) !== seat);
  }
  // …and a draw echo stamped for it before it left (`pendingTurnDrawEvent`)
  // would fire "whenever you draw" for a player no longer in the game.
  if (asSeat(updated.pendingTurnDrawEvent, null) === seat) {
    updated = { ...updated };
    delete updated.pendingTurnDrawEvent;
  }

  updated = withLog(updated, logs);

  // Clause 5 — the departures announced, leaves-the-battlefield half only.
  left.forEach(({ card, fieldSeat }) => {
    updated = emitPermanentLeft(updated, card, fieldSeat, { ...ctx, leftGame: true }, { toGraveyard: false }).state;
  });

  // Clause 7 — the requests.
  updated = dropRequestsFor(updated, seat, ctx);
  PENDING_REQUEST_SLOTS.forEach(spec => {
    const value = updated[spec.key];
    const ownedWalk = (r) => hasContinuation(r) && asSeat(r.controller, null) === seat;
    if (spec.list) {
      if (!Array.isArray(value) || !value.some(ownedWalk)) return;
      updated = withLog({ ...updated, [spec.key]: value.filter(r => !ownedWalk(r)) },
        `[Request] ${label}'s spell asked the table — ${label} has left the game; the request is dropped.`);
      return;
    }
    if (value && ownedWalk(value)) {
      updated = withLog({ ...updated, [spec.key]: null },
        `[Request] "${value.sourceCardName || value.cardName || 'request'}" — ${label}, whose spell asked it, has left the game; the request is dropped.`);
    }
  });

  // Clause 8 — priority, with the pass count kept.
  if (updated.priorityPlayer === seat) {
    const next = nextSeatAfter(updated, seat);
    updated = withLog({ ...updated, priorityPlayer: next, holdingPriority: false },
      next ? `Priority passes to ${labelFor(next)} — ${label} has left the game.` : null);
  } else if (updated.holdingPriority && seatIsHuman(state, seat)) {
    updated = { ...updated, holdingPriority: false };
  }

  // Clause 9 — attackers aimed at it stay attacking: nothing to do.
  return updated;
};

/**
 * `seat` leaves the game (CR 800.4a, the header's ten clauses). `reason` is
 * `'life' | 'decking' | 'commander' | 'concede' | 'effect'`, `by` the
 * commander's instance id for a commander loss (else null). `opts.sweep` is
 * the sweep ordinal a sweep of several losers shares; without it the
 * departure is a sweep of its own and `eliminationSweeps` increments here.
 * `opts.sourceName` names the card of a `'effect'` loss for the log line;
 * `opts.ctx` reaches the departure funnel (`tokensData`, …). Returns the new
 * state — the same reference when `seat` is not at this table or has
 * already left.
 */
export const eliminateSeat = (state, seat, reason, by = null, opts = {}) => {
  if (!state || !seatsOf(state).includes(seat) || isEliminated(state, seat)) return state;
  const sweep = Number.isFinite(opts.sweep) ? opts.sweep : (num(state.eliminationSweeps) + 1);
  const detail = reason === 'commander' && by ? commanderDetail(state, by) : null;
  const stamped = stampEliminated(state, seat, { reason, by, sweep });
  return departStampedSeat(stamped, seat, { reason, detail, sourceName: opts.sourceName || null }, opts.ctx || {});
};

/**
 * The elimination sweep of one state-based check: every live seat that loses
 * leaves in ONE sweep with a shared ordinal — every loser stamped first, then
 * departed in turn order — but only when at least two live seats would
 * remain. Returns `{ state, changed, departed }`; `state` is the same
 * reference when nothing was swept.
 */
export const sweepEliminatedSeats = (state, ctx = {}) => {
  if (!state || state.gameOver) return { state, changed: false, departed: [] };
  const live = liveSeats(state);
  const losers = live.filter(seat => seatLoses(state, seat));
  if (losers.length === 0 || live.length - losers.length < 2) return { state, changed: false, departed: [] };
  const sweep = num(state.eliminationSweeps) + 1;
  // The reasons are read on the PRE-sweep state: the losses are simultaneous.
  const reasons = losers.map(seat => ({ seat, ...lossReasonOf(state, seat) }));
  // Every loser is stamped BEFORE any of them departs (the header): the
  // nested state-based pass a live seat's leaves-the-battlefield trigger
  // runs during the first departure then sees every loser as gone, and a
  // seat that loses alongside is never announced to.
  let updated = reasons.reduce((s, { seat, reason, by }) => stampEliminated(s, seat, { reason, by, sweep }), state);
  reasons.forEach(({ seat, reason, detail }) => {
    updated = departStampedSeat(updated, seat, { reason, detail, sourceName: null }, ctx);
  });
  return { state: updated, changed: true, departed: losers };
};

// ---------------------------------------------------------------------------
// The end of the game, the standings
// ---------------------------------------------------------------------------

// The standings: the winner (or the drawn seats) first, then the seats that
// lost in this check, then the departed seats by descending sweep; seats
// that finished together share a place. `finalLosers` are this check's
// `{ seat, reason, by, detail }`, `finalSweep` the ordinal the check would
// have had as a sweep.
const standingsFor = (state, { finalLosers, finalSweep }) => {
  const seats = seatsOf(state);
  const finalBySeat = new Map(finalLosers.map(l => [l.seat, l]));
  const sweepOf = (seat) => (isEliminated(state, seat) ? num(seatOf(state, seat).eliminated.sweep) : null);
  // How many seats finished strictly better — the winner outlasts everyone,
  // a final loser is outlasted by the survivors, a departed seat by every
  // seat still in the game after its sweep.
  const outlasted = (seat) => {
    if (finalBySeat.has(seat)) return seats.filter(s => !isEliminated(state, s) && !finalBySeat.has(s)).length;
    const sweep = sweepOf(seat);
    if (sweep === null) return 0;
    return seats.filter(s => !isEliminated(state, s) || sweepOf(s) > sweep).length;
  };
  const now = turnOrdinal(state);
  const rows = seats.map(seat => {
    const life = state[zoneKey(seat, 'Life')];
    const base = { seat, personaId: seatPersonaId(state, seat), place: outlasted(seat) + 1, life: life === undefined ? null : life };
    if (finalBySeat.has(seat)) {
      const loss = finalBySeat.get(seat);
      return { ...base, reason: loss.reason, turn: now, sweep: finalSweep, detail: loss.detail || null };
    }
    if (isEliminated(state, seat)) {
      const record = seatOf(state, seat).eliminated;
      return {
        ...base, reason: record.reason || null, turn: record.turn ?? null, sweep: record.sweep ?? null,
        detail: record.reason === 'commander' && record.by ? commanderDetail(state, record.by) : null
      };
    }
    return { ...base, reason: null, turn: now, sweep: null, detail: null };
  });
  return rows
    .map((row, i) => ({ row, i }))
    .sort((a, b) => a.row.place - b.row.place || a.i - b.i)
    .map(({ row }) => row);
};

/**
 * State-based game-over check over the LIVE seats (rules.js re-exports it).
 * `{ over: false }` while at least two seats survive this check (the sweep
 * departs the losers and the table plays on); else the old
 * `{ over: true, winner, reason, detail }` — the sole survivor, or `'draw'`
 * when the last live seats lose together — plus `standings`.
 */
export const checkGameEnd = (state) => {
  if (!state) return { over: false };
  const live = liveSeats(state);
  const losers = live
    .map(seat => ({ seat, ...(lossReasonOf(state, seat) || {}) }))
    .filter(l => l.reason);
  const lost = new Set(losers.map(l => l.seat));
  const survivors = live.filter(seat => !lost.has(seat));
  if (survivors.length >= 2) return { over: false };
  if (losers.length === 0 && live.length >= seatsOf(state).length) return { over: false };

  const winner = survivors.length === 1 ? survivors[0] : 'draw';
  // The reason of the seat that lost this check, first in seat order — the
  // old `reasonFor('player')` in a two-player draw — or, when the game ends
  // because the previous sweep left one seat, of that sweep's first departed.
  let reason = losers[0]?.reason || null;
  if (!reason) {
    const departed = seatsOf(state).filter(s => isEliminated(state, s));
    const last = Math.max(-1, ...departed.map(s => num(seatOf(state, s).eliminated.sweep)));
    const record = departed.map(s => seatOf(state, s).eliminated).find(r => num(r.sweep) === last);
    reason = record?.reason || null;
  }
  const detail = winner !== 'draw' ? null
    : losers.length === 2 ? 'Both players lost simultaneously.' : 'All remaining players lost simultaneously.';
  const standings = standingsFor(state, { finalLosers: losers, finalSweep: num(state.eliminationSweeps) + 1 });
  return { over: true, winner, reason, detail, standings };
};

/** The watcher's line: `=== GAME OVER: PLAYER wins (life) ===` / `AI2 wins` / `Draw`. */
export const gameOverLine = (result) => {
  const who = result?.winner === 'draw' ? 'Draw' : `${labelFor(result?.winner)} wins`;
  return `=== GAME OVER: ${who} (${result?.reason}) ===`;
};

/**
 * Tabletop's scoop. At two players (or whenever only one other seat is
 * live) it writes today's `gameOver` — `{ over: true, winner: <the other
 * seat>, reason: 'concede', detail: null }` — plus `standings`, and the
 * unchanged `=== GAME OVER: PLAYER scoops ===` line. In a pod with two or
 * more other seats live the seat leaves the game (CR 800.4a) and the table
 * plays on. Returns the new state; the same reference once the game is over.
 */
export const concedeSeat = (state, seat, ctx = {}) => {
  if (!state || state.gameOver || !seatsOf(state).includes(seat) || isEliminated(state, seat)) return state;
  const label = labelFor(seat);
  const others = liveSeats(state).filter(s => s !== seat);
  if (others.length >= 2) {
    return eliminateSeat(withLog(state, `=== ${label} scoops ===`), seat, 'concede', null, { ctx });
  }
  const winner = others.length === 1 ? others[0] : 'draw';
  const finalLosers = [{ seat, reason: 'concede', by: null, detail: null }];
  const standings = standingsFor(state, { finalLosers, finalSweep: num(state.eliminationSweeps) + 1 });
  return withLog({
    ...state,
    gameOver: { over: true, winner, reason: 'concede', detail: null, standings }
  }, `=== GAME OVER: ${label} scoops ===`);
};

/**
 * "You win the game" / "<player> loses the game" — the WIN_GAME / LOSE_GAME
 * mutations (0.8.4 S18; mutations.js calls this with the named seat already
 * read through the vocabulary). `type` is `'WIN_GAME' | 'LOSE_GAME'`, `seat`
 * the winner or the loser, `sourceName` the card. The header says what each
 * does at a pod; at two players the result is S18's — `gameOver: { over,
 * winner, reason: 'effect', detail }` plus `standings`, the lines
 * `[Game] "Biovisionary": AI loses the game.` and `=== GAME OVER: PLAYER wins
 * (effect) ===`. A game already over stays as it ended; a seat that has
 * already left neither wins nor loses again.
 */
export const resolveGameEffect = (state, { type, seat, sourceName }, ctx = {}) => {
  if (!state || state.gameOver) return state;
  const who = asSeat(seat, 'player');
  const source = sourceName ? `"${sourceName}"` : 'an effect';
  if (isEliminated(state, who)) {
    return withLog(state, `[Game] ${source}: ${labelFor(who)} has already left the game — no effect.`);
  }
  const others = liveSeats(state).filter(s => s !== who);
  const finalSweep = num(state.eliminationSweeps) + 1;
  if (type === 'WIN_GAME') {
    // CR 104.1 — the game ends when a player wins, for everyone at the table.
    const detail = `${source}: ${labelFor(who)} wins the game.`;
    const finalLosers = others.map(s => ({ seat: s, reason: 'effect', by: null, detail: null }));
    const result = { over: true, winner: who, reason: 'effect', detail, standings: standingsFor(state, { finalLosers, finalSweep }) };
    return withLog({ ...state, gameOver: result }, [`[Game] ${detail}`, gameOverLine(result)]);
  }
  const detail = `${source}: ${labelFor(who)} loses the game.`;
  if (others.length >= 2) {
    // CR 800.4a — it leaves; the table plays on.
    return eliminateSeat(withLog(state, `[Game] ${detail}`), who, 'effect', null, { ctx, sourceName: sourceName || null });
  }
  const winner = others.length === 1 ? others[0] : 'draw';
  const finalLosers = [{ seat: who, reason: 'effect', by: null, detail: null }];
  const result = { over: true, winner, reason: 'effect', detail, standings: standingsFor(state, { finalLosers, finalSweep }) };
  return withLog({ ...state, gameOver: result }, [`[Game] ${detail}`, gameOverLine(result)]);
};
