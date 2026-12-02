import {playerCountersOf} from './playerCounters';
import {currentPlayerMetrics} from './playerMetrics';
import {restoreCastFace} from './castFaces';
import {sharedExileLossTriggers} from './sharedExile';
import {generateInstanceId} from '../services/gameEngine';
import {takeInitiative} from './initiative';
import {commanderEntry} from './commandZone';
import { announceZoneTargets } from './zoneTargets';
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
//   5. `permanentLeft` is announced for every permanent that left: a card
//      that left the GAME (its owner departed) on the LEAVES-THE-BATTLEFIELD
//      half only, `ctx.leftGame: '<the departed seat>'` — other seats'
//      "whenever a creature … leaves the battlefield" observers see it, and
//      no `dies` event is emitted (CR 700.4 — leaving the game is not dying:
//      no Blood Artist, no Zulaport); a card the seat merely CONTROLLED and
//      that went to a live owner's exile as a plain leaves-the-battlefield;
//      a Curse binned by 704.5m as a permanent that died. The seat is named
//      on `ctx` (the fourth argument) as a seat id, never as `true`: 2B's
//      bus reads `leftGame: true` as "the card's owner left", which is the
//      wrong seat for a card the departed seat only controlled, and `'<id>'`
//      as that seat, whose listeners it then skips; `toGraveyard: false`
//      keeps `dies` off on the base before 2B merges. 2B's `observesDies`
//      refuses `leftGame` as well; both hold at once;
//   6. nothing is created or triggered for it: `CREATE_TOKEN` refuses an
//      eliminated controller (mutations.js), the event bus skips its
//      listeners (2B), and the one delayed trigger the engine has today —
//      S16's `atNextEndStep` stamp on a token the seat itself created — is
//      its own object and left in clause 1 (the known limit below says what
//      a future state-level list owes this clause: nothing is filtered here,
//      because nothing exists to filter);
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
//  4th instead of sharing 3rd — the verifier's find). A seat that loses
//  ALONGSIDE is never announced to either — not by the bus's courtesy but
//  by the sweep's ORDER: every loser's objects are removed (clauses 1–4, 6)
//  before ANY departure is announced (clause 5), so a co-loser's observers
//  are off the battlefield when the bus hears of the others' cards — the
//  CR's simultaneous departure, and a guarantee that holds on a bus that
//  walks two seats (today's) as on one that walks every live seat and skips
//  the eliminated (2B). Then the requests and priority settle per seat
//  (clauses 7–8). `nextSeatAfter`, `dropRequestsFor` and every set helper
//  read an eliminated anchor correctly, so nothing below depends on the
//  order beyond that. A SINGLE departure outside the loop (`eliminateSeat`:
//  the scoop, a "loses the game" effect) runs the same clauses in the same
//  order and then SETTLES its state-based actions itself — the Auras and
//  Equipment other seats had on its permanents are orphaned and binned, a
//  seat left losing is swept in a sweep of its own — so no caller holds a
//  state between a departure and its consequences.
//
//  A spell RESOLVING when its own effect makes a seat leave (a "loses the
//  game" sorcery of the loser's, a card of a live seat the loser cast off
//  Gonti) is no longer on the stack when the departure runs — the applier
//  holds it as `ctx.resolvingCard` and disposes of it AFTER the batch — so
//  the applier's disposal (mutations.js) reads the record: a card whose
//  OWNER has left is put nowhere (it left the game with its owner); a card
//  whose CONTROLLER left is exiled to its owner (clause 4's rule for a spell
//  the seat controlled but did not own); nothing enters a battlefield for a
//  departed seat. The corpus's "loses the game" emitters today are triggers
//  (Biovisionary, Demonic Pact), whose disposal is a log line, so the guard
//  is for the spell shape the compiler could emit tomorrow.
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
//   - No state-level delayed-trigger list exists either. The engine's one
//     delayed trigger is the S16 `atNextEndStep` stamp (`sacrifice` /
//     `exile`), written only on tokens the stamping seat itself created —
//     its own objects, gone with it. When a delayed trigger that acts on
//     ANOTHER seat's card lands (a "return it at the beginning of the next
//     end step" on a card the departed seat exiled, a list on the state),
//     clause 6 owes it a filter on the trigger's CONTROLLER (the 800.4
//     sub-rule on triggers: a delayed trigger of a departed player is never
//     put on the stack) — and, if the card is to come back at all, the
//     duration shape above. Until then a stamp of that kind does not exist
//     and this module filters nothing.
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
import {settleLinkedControl} from './linkedControl';
import { dropRequestsFor, PENDING_REQUEST_SLOTS, hasContinuation } from './requests';
import { turnOrdinal } from './phases';
import { emitPermanentLeft } from './events';
// The state-based loop settles a single departure's consequences (sba.js
// imports the sweep from here; the cycle is function-body only, like every
// other in this graph).
import { runStateBasedActions } from './sba';
import { replaceGameLoss } from './gameLossReplacement';
import {gameResultPrevented,clearPreventedDrawLosses} from './winLossPrevention';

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
    || commanderEntry(state?.[zoneKey(owner, 'CommandZone')],commanderId)?.commander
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
  if(gameResultPrevented(state,seat,'lose'))return null;
  if (state[zoneKey(seat, 'Life')] <= 0) return { reason: 'life', by: null, detail: null };
  if (state[zoneKey(seat, 'DeckedOut')]) return { reason: 'decking', by: null, detail: null };
  const row = state.commanderDamage?.[seat] || {};
  const lethal = Object.entries(row).find(([, total]) => num(total) >= 21);
  if (lethal) return { reason: 'commander', by: lethal[0], detail: commanderDetail(state, lethal[0]) };
  if ((playerCountersOf(state, seat).poison || 0) >= 10) return {reason:'poison', by:null, detail:null};
  return null;
};

/** Does `seat` lose the game right now (CR 704.5a–b, 903.10a)? */
export const seatLoses = (state, seat) => !!lossReasonOf(state, seat);

/** The live seats that lose in this check, in turn order. */
export const losersOf = (state) => liveSeats(state).filter(seat => seatLoses(state, seat));

// The parenthetical of the leaves / GAME OVER lines.
const reasonPhrase = (reason, detail, sourceName = null) => {
  if (reason === 'commander') return detail?.name ? `commander damage from "${detail.name}"` : 'commander damage';
  if (reason === 'poison') return 'ten or more poison counters';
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
const stampEliminated = (state, seat, { reason, by, sweep, metrics = currentPlayerMetrics(state, seat) }) => ({
  ...state,
  departedPlayerMetrics: [...(state.departedPlayerMetrics || []).filter(record => record.controller !== seat), metrics],
  eliminationSweeps: Math.max(num(state.eliminationSweeps), sweep),
  seats: {
    ...(state.seats || {}),
    [seat]: { ...seatOf(state, seat), eliminated: { reason, turn: turnOrdinal(state), sweep, by: by || null } }
  }
});

// Clauses 1–4 and 6 for a seat whose record is already stamped — the objects
// leave, nothing is announced yet. Returns `{ state, left }`; `left` is every
// permanent that left a battlefield, `{ card, fieldSeat, departed }`, where
// `departed` is the seat whose leaving took the card OUT OF THE GAME (its
// owner) or null when the card merely changed zones (exiled to a live owner,
// a Curse binned) — the stamp `announceDepartures` hands the bus. Only
// `eliminateSeat` and the sweep come through here; nothing else may — an
// unstamped seat would be departed again by the first nested state-based
// pass.
const departStampedSeat = (state, seat, { reason, detail, sourceName }) => {
  const label = labelFor(seat);
  const seats = seatsOf(state);
  let updated = { ...state };
  const logs = [`=== ${label} leaves the game (${reasonPhrase(reason, detail, sourceName)}) ===`];

  if (updated.delayedMana) updated.delayedMana = updated.delayedMana.filter(r => r.controller !== seat);
  if (updated.delayedDraws) updated.delayedDraws = updated.delayedDraws.filter(r => r.controller !== seat);
  if (updated.upkeepPayments) updated.upkeepPayments = updated.upkeepPayments.filter(r => r.controller !== seat);
  if (updated.delayedRebound) updated.delayedRebound = updated.delayedRebound.filter(r => r.controller !== seat);
  // EDHREC cluster 553 — and its paradigm records (engine/paradigm.js).
  if (updated.paradigms) updated.paradigms = updated.paradigms.filter(r => r.controller !== seat);
  // EDHREC cluster 561 — and its epic records (engine/epic.js).
  if (updated.epicSpells) updated.epicSpells = updated.epicSpells.filter(r => r.controller !== seat);
  if (updated.delayedDepartures) updated.delayedDepartures = updated.delayedDepartures.filter(r => r.controller !== seat);
  if (updated.emblems) updated.emblems=updated.emblems.filter(e=>e.controller!==seat);

  // Clause 1 — every object it owns leaves, from every zone of every seat.
  const left = [];
  let pileCards = 0;
  let spells = 0;
  seats.forEach(fieldSeat => {
    const key = zoneKey(fieldSeat, 'Battlefield');
    const field = updated[key] || [];
    const kept = field.filter(card => {
      if (ownerOf(card, fieldSeat) !== seat) return true;
      left.push({ card, fieldSeat, departed: seat });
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
  if (cz && typeof cz === 'object' && cz.commander) updated[zoneKey(seat, 'CommandZone')] = { ...cz, commander: null, ...(cz.additional ? {additional:[]} : {}) };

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
    updated[exKey] = [...(updated[exKey] || []), asExiled(restoreCastFace(card))];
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

  // EDHREC cluster 563 — detentions by the departed seat end when it leaves the game.
  seats.forEach(fieldSeat => {
    const fKey = zoneKey(fieldSeat, 'Battlefield');
    const field = updated[fKey];
    if (!Array.isArray(field) || !field.some(c => Array.isArray(c.detains) && c.detains.some(d => d.controller === seat))) return;
    updated[fKey] = field.map(c => {
      if (!Array.isArray(c.detains) || !c.detains.some(d => d.controller === seat)) return c;
      const kept = c.detains.filter(d => d.controller !== seat);
      const next = { ...c };
      if (kept.length) next.detains = kept; else delete next.detains;
      return next;
    });
  });

  // Clause 2 — every control effect in its favour ends.
  updated=settleLinkedControl(updated,{departedSeat:seat});
  const control = revertControlWhere(updated, (card, side) =>
    side === seat && ownerOf(card, side) !== seat && !!(card.controlSourceId || card.controlUntilEndOfTurn));
  if (control.changed) {
    updated = control.state;
    control.reverted.forEach(({ card }) =>
      logs.push(`[Control] "${card.name}" returns to ${labelFor(ownerOf(card, seat))} — ${label}'s control of it has ended.`));
    // An object whose owner has ALSO left (a co-loser of this sweep, already
    // stamped) was exiled by the revert instead of returned: it left the
    // game with its owner, and is announced with the rest.
    (control.exiled || []).forEach(({ card, from }) =>
      left.push({ card, fieldSeat: from, departed: ownerOf(card, from) }));
  }

  // Clause 4 — what it still controls on its battlefield is exiled to its
  // owner. The card is still in the game (its owner's exile), so the bus is
  // told of a plain leaves-the-battlefield, not of a departure.
  const ownField = zoneKey(seat, 'Battlefield');
  (updated[ownField] || []).forEach(card => {
    const owner = ownerOf(card, seat);
    left.push({ card, fieldSeat: seat, departed: null });
    if (card.isToken || !seats.includes(owner)) {
      logs.push(`Token "${card.name}" ceases to exist — ${label} controlled it and has left the game.`);
      return;
    }
    const exKey = zoneKey(owner, 'Exile');
    updated[exKey] = [...(updated[exKey] || []), asExiled(card)];
    logs.push(`"${card.name}" is exiled to ${labelFor(owner)}'s exile — ${label} controlled it and has left the game.`);
  });
  if ((updated[ownField] || []).length > 0) updated[ownField] = [];

  // A Curse on the departed player has nothing legal to enchant (CR 704.5m):
  // it is put into its owner's graveyard — a permanent that dies (CR 700.4),
  // not one that left the game — announced as the orphan sweep's Aura
  // would be, on both halves.
  seats.forEach(fieldSeat => {
    if (fieldSeat === seat) return;
    const key = zoneKey(fieldSeat, 'Battlefield');
    const field = updated[key] || [];
    const curses = field.filter(c => asSeat(c?.attachedToPlayer, null) === seat);
    if (curses.length === 0) return;
    updated[key] = field.filter(c => !curses.includes(c));
    curses.forEach(curse => {
      left.push({ card: curse, fieldSeat, departed: null, toGraveyard: !curse.isToken });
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

  // Clause 6 — a delayed trigger of its is dropped. The engine's ONE delayed
  // trigger shape today is the S16 `atNextEndStep` stamp on a token the seat
  // itself created (its own object — gone in clause 1 above); there is no
  // state-level list to filter, so nothing is written here (the header's
  // known limit says what a future list owes this clause). What IS stamped
  // on the state for it: a draw echo written before it left
  // (`pendingTurnDrawEvent`) would fire "whenever you draw" for a player no
  // longer in the game — cleared.
  if (asSeat(updated.pendingTurnDrawEvent, null) === seat) {
    updated = { ...updated };
    delete updated.pendingTurnDrawEvent;
  }

  return { state: withLog(updated, logs), left };
};

// Clause 5 — the departures announced through the ONE funnel. A card that
// left the game with its owner is announced on the leaves-the-battlefield
// half only, `ctx.leftGame` naming that owner (2B's contract: `leftGame:
// '<seatId>'` names the departed seat explicitly and the bus skips that
// seat's listeners; `true` would make it read the card's owner, which is
// wrong for a card the departed seat merely controlled); a card exiled to a
// live owner is a plain leaves-the-battlefield; a Curse binned by CR 704.5m
// died. In a sweep this runs AFTER every loser's objects are gone, so a
// co-loser's observers are off the battlefield before anything is announced
// — the CR's simultaneous departure, and a guarantee that does not depend on
// the bus knowing the seat has left.
const announceDepartures = (state, left, ctx) => left.reduce((s, { card, fieldSeat, departed, toGraveyard = false }) =>
  emitPermanentLeft(s, card, fieldSeat, departed ? { ...ctx, leftGame: departed } : ctx, { toGraveyard }).state, state);

// Clauses 7–8 — the requests and priority, once the objects are gone.
const settleDepartedSeat = (state, seat, ctx) => {
  const label = labelFor(seat);
  let updated = state;
  if(['chosenBlocks','chosenBlocksTax'].includes(updated.pendingResolutionChoice?.resumeKey)&&
    [updated.pendingResolutionChoice.controller,updated.pendingResolutionChoice.payload.controller,updated.pendingResolutionChoice.payload.defender].includes(seat))updated={...updated,pendingResolutionChoice:null};
  if (updated.monarch === seat) {
    const monarch = liveSeats(updated).includes(updated.activePlayer) ? updated.activePlayer : nextSeatAfter(updated, updated.activePlayer);
    updated = withLog({ ...updated, monarch }, monarch ? `[Monarch] ${labelFor(monarch)} becomes the monarch as ${label} leaves the game.` : null);
  }
  // EDHREC cluster 555 — CR 725.4: the active player takes the initiative as
  // its holder leaves (the next player in turn order when the active player
  // is leaving too), and ventures into Undercity for taking it.
  if (updated.initiative === seat) {
    const taker = liveSeats(updated).includes(updated.activePlayer) ? updated.activePlayer : nextSeatAfter(updated, updated.activePlayer);
    updated = taker ? takeInitiative({ ...updated, initiative: null }, taker, `${label} leaves the game`) : { ...updated, initiative: null };
  }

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
 * `seat` leaves the game (CR 800.4a, the header's ten clauses) — the single
 * departure OUTSIDE the state-based loop: `concedeSeat` and a "loses the
 * game" effect. `reason` is `'life' | 'decking' | 'commander' | 'concede' |
 * 'effect'`, `by` the commander's instance id for a commander loss (else
 * null). `opts.sweep` is the sweep ordinal a sweep of several losers shares;
 * without it the departure is a sweep of its own and `eliminationSweeps`
 * increments here. `opts.sourceName` names the card of a `'effect'` loss for
 * the log line; `opts.ctx` reaches the departure funnel (`tokensData`, …).
 * Returns the new state with its STATE-BASED ACTIONS SETTLED — a departure
 * orphans the Auras and Equipment other seats had on its permanents, and may
 * leave another seat losing (a co-loser at 0 life is swept, in a sweep of
 * its own: it did not lose at the same moment) — so a caller never holds a
 * state between the departure and its consequences (the verifier's find:
 * the scoop used to hand Tabletop an orphaned Aura until the next check).
 * The same reference when `seat` is not at this table or has already left.
 */
export const eliminateSeat = (state, seat, reason, by = null, opts = {}) => {
  if (!state || !seatsOf(state).includes(seat) || isEliminated(state, seat)) return state;
  const ctx = opts.ctx || {};
  const sweep = Number.isFinite(opts.sweep) ? opts.sweep : (num(state.eliminationSweeps) + 1);
  const detail = reason === 'commander' && by ? commanderDetail(state, by) : null;
  const stamped = stampEliminated(state, seat, { reason, by, sweep });
  const gone = departStampedSeat(stamped, seat, { reason, detail, sourceName: opts.sourceName || null });
  const announced = announceDepartures(gone.state, gone.left, { ...ctx, beforeBattlefieldState: stamped });
  const settled=settleDepartedSeat(announced,seat,ctx);
  return runStateBasedActions(announceZoneTargets(sharedExileLossTriggers(settled,[seat],generateInstanceId,ctx)));
};

/**
 * The elimination sweep of one state-based check: every live seat that loses
 * leaves in ONE sweep with a shared ordinal — every loser stamped first, then
 * every loser's objects removed in turn order, THEN the departures announced,
 * then requests and priority settled per seat — but only when at least two
 * live seats would remain. Returns `{ state, changed, departed }`; `state` is
 * the same reference when nothing was swept. The caller is the state-based
 * loop, which runs the consequences (orphaned attachments) itself.
 */
export const sweepEliminatedSeats = (state, ctx = {}) => {
  if (!state || state.gameOver) return { state, changed: false, departed: [] };
  const cleared=clearPreventedDrawLosses(state);
  if(cleared!==state)return {state:cleared,changed:true,departed:[]};
  const replaced = liveSeats(state).reduce((s, seat) =>
    seatLoses(s, seat) ? replaceGameLoss(s, seat, ctx) : s, state);
  if (replaced !== state) return { state: replaced, changed: true, departed: [] };
  const live = liveSeats(state);
  const losers = live.filter(seat => seatLoses(state, seat));
  if (losers.length === 0 || live.length - losers.length < 2) return { state, changed: false, departed: [] };
  const sweep = num(state.eliminationSweeps) + 1;
  // The reasons are read on the PRE-sweep state: the losses are simultaneous.
  const reasons = losers.map(seat => ({ seat, ...lossReasonOf(state, seat) }));
  // Every loser is stamped BEFORE any of them departs (the header): the
  // nested state-based pass a live seat's leaves-the-battlefield trigger
  // runs during the announcement then sees every loser as gone.
  let updated = reasons.reduce((s, { seat, reason, by }) => stampEliminated(s, seat,
    { reason, by, sweep, metrics: currentPlayerMetrics(state, seat) }), state);
  const beforeDeparture = updated;
  // Every loser's objects leave before ANY departure is announced: a seat
  // that loses alongside has no observer left standing when the bus hears
  // of the others' cards (the header — this is what makes the co-loser's
  // silence a property of the sweep rather than of the bus).
  const left = [];
  reasons.forEach(({ seat, reason, detail }) => {
    const gone = departStampedSeat(updated, seat, { reason, detail, sourceName: null });
    updated = gone.state;
    left.push(...gone.left);
  });
  updated = announceDepartures(updated, left, { ...ctx, beforeBattlefieldState: beforeDeparture });
  losers.forEach(seat => { updated = settleDepartedSeat(updated, seat, ctx); });
  updated=sharedExileLossTriggers(updated,losers,generateInstanceId,ctx);
  return { state: announceZoneTargets(updated), changed: true, departed: losers };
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
 * The standings AS THEY STAND, with nobody losing this check — the finishing
 * table of a game still in progress (4A's "Leave the table": the human's seat
 * has left, two or more seats play on, and the client wants the table it
 * finished in). Live seats read `reason: null`; every departed seat keeps the
 * record its sweep wrote. Additive — `checkGameEnd` is unchanged.
 */
export const standingsNow = (state) => (state
  ? standingsFor(state, { finalLosers: [], finalSweep: num(state.eliminationSweeps) + 1 })
  : []);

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
  if(gameResultPrevented(state,who,type==='WIN_GAME'?'win':'lose'))return withLog(state,
    `[Game] ${source}: ${labelFor(who)} can't ${type==='WIN_GAME'?'win':'lose'} the game — no effect.`);
  const others = liveSeats(state).filter(s => s !== who);
  const finalSweep = num(state.eliminationSweeps) + 1;
  if (type === 'WIN_GAME') {
    // CR 104.1 — the game ends when a player wins, for everyone at the table.
    const detail = `${source}: ${labelFor(who)} wins the game.`;
    const finalLosers = others.map(s => ({ seat: s, reason: 'effect', by: null, detail: null }));
    const result = { over: true, winner: who, reason: 'effect', detail, standings: standingsFor(state, { finalLosers, finalSweep }) };
    return withLog({ ...state, gameOver: result }, [`[Game] ${detail}`, gameOverLine(result)]);
  }
  const replacement = replaceGameLoss(state, who, ctx);
  if (replacement !== state) return runStateBasedActions(replacement);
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
