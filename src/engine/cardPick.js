/**
 * 0.7.10 Y4 — THE one answer to "what does choosing a card DO?".
 *
 * A card pick has always had two answerers. The player answers through
 * `pendingCardPick` and Tabletop's `handleCompleteCardPick`; the AI answers
 * inline in whatever rung asked. That was fine while every asker was a scripted
 * entry writing both halves at once — and stops being fine now that the enactor
 * can ask too (REQUEST_CHOICE), because a third caller is where two
 * implementations of one idea become three.
 *
 * This module is that idea, written once. It imports only the seat vocabulary
 * (engine/seats.js, itself import-free), so both the applier (engine/mutations)
 * and the component can depend on it — the same reason engine/temporary.js is
 * a leaf, and the same lesson: 0.7.9 W8 found `freshOnEntry` and
 * `cleanBattlefield` had drifted for six fields with the whole suite green.
 *
 * DELIBERATELY SMALL. Only the four actions that are pure card movement live
 * here. The ones with riders and chains (`stash`, `sacrificeThenReturn`,
 * `putLandRepeat`, `discardThenDraw`) stay where they are: they read request
 * state the enactor never sets, and dragging them in would be a refactor
 * pretending to be a fix.
 */

import { DEFAULT_ORDER, seatsOf, zoneKey, parseZoneKey, labelFor } from './seats';

/** Actions an enactor REQUEST_CHOICE may name, and the zones each may read. */
export const CHOICE_ACTIONS = {
  returnToBattlefield: {
    from: ['Graveyard', 'Exile', 'Hand'],
    verb: 'returned to the battlefield'
  },
  toHand: {
    from: ['Graveyard', 'Exile', 'Battlefield'],
    verb: 'returned to hand'
  },
  exileCards: {
    from: ['Graveyard', 'Hand', 'Battlefield'],
    verb: 'exiled'
  },
  destroy: {
    // Only from the battlefield: "destroy" a card in a graveyard is not a
    // thing the rules can do, and accepting it would let a model quietly
    // launder a graveyard-hate effect through the wrong verb.
    from: ['Battlefield'],
    verb: 'destroyed'
  },
  // 0.7.21 ZJ — Emry's window: the pick is stamped castable from the graveyard
  // until the turn ends; nothing moves. Graveyard only, as the card says.
  grantCastWindow: {
    from: ['Graveyard'],
    verb: 'castable from the graveyard this turn'
  },
  // EDHREC cluster 109 — Conduit of Worlds' window: the same stamp, live only
  // while its holder has cast nothing this turn, and the cast that uses it
  // locks the seat out of further casts this turn.
  grantCastWindowOnce: {
    from: ['Graveyard'],
    verb: 'castable from the graveyard this turn, as the only spell'
  },
  // 0.8.1 — proliferate's pick: every chosen permanent gets another counter
  // of each kind it already has. Battlefields only, both sides.
  proliferate: {
    from: ['Battlefield'],
    verb: 'given another counter of each kind'
  },
  // 0.8.3 S15 — a clone's entry choice; the completion builds ENTER_AS_COPY
  // from the request's rider (the entering card waits there).
  // EDHREC cluster 363 — or a land card in a graveyard (Echoing Deeps).
  enterAsCopy: {
    from: ['Battlefield', 'Graveyard'],
    verb: 'copied by the entering permanent'
  }
};

/** The four piles a pick may read from, per seat. */
const PICK_ZONE_SUFFIXES = ['Battlefield', 'Graveyard', 'Hand', 'Exile'];

/**
 * Every state key a pick may read at a TWO-SEAT table, derived so the two
 * halves cannot disagree. Kept as the constant for legacy validation (the
 * enactor's whitelist, aiValidation.js); a table with more seats asks
 * `pickZonesFor(state)`.
 */
export const PICK_ZONES = DEFAULT_ORDER.flatMap(side =>
  PICK_ZONE_SUFFIXES.map(z => zoneKey(side, z)));

/**
 * Every state key a pick may read at THIS table — the four piles of every
 * seat in `seatsOf(state)`. Exactly `PICK_ZONES` for a two-seat state.
 */
export const pickZonesFor = (state) => seatsOf(state).flatMap(side =>
  PICK_ZONE_SUFFIXES.map(z => zoneKey(side, z)));

/**
 * The words shown over the picker when the asker supplied no prompt.
 *
 * NOT cosmetic. `CostChoiceModal`'s own fallback is "choose N card(s) from the
 * AI's hand" — correct for the request it was written for and a lie over a
 * graveyard, which is where enactor requests mostly point. A model that omits
 * `prompt` must not be able to mislabel the board.
 *
 * Whose pile it is reads from the VIEWER's chair: `your` for the viewer's own
 * pile; at a two-seat table (or with no state) every other pile is `the
 * opponent's`, as it always was; with more seats the pile is named by its
 * seat's log label — `AI2's graveyard`.
 */
export const defaultPickLabel = (zone, action, count = 1, { state = null, viewer = 'player' } = {}) => {
  const parsed = parseZoneKey(zone);
  const seat = parsed ? parsed.seat : null;
  const twoSeats = !state || seatsOf(state).length <= 2;
  const side = seat === viewer || (!parsed && viewer === 'player')
    ? 'your'
    : (twoSeats ? "the opponent's" : `${labelFor(seat)}'s`);
  const where = parsed ? parsed.zone.toLowerCase() : String(zone || '').toLowerCase();
  const verb = CHOICE_ACTIONS[action]?.verb || 'chosen';
  return `choose ${count} card${count === 1 ? '' : 's'} in ${side} ${where} to be ${verb}`;
};

/**
 * Is `zone` a legal source for `action`? With a `state`, any pick zone of any
 * seat at that table qualifies (`ai3Graveyard` at a four-seat table); without
 * one, the two-seat constant — the legacy validation the enactor's whitelist
 * runs today.
 */
export const zoneAllowsAction = (zone, action, state = undefined) => {
  const spec = CHOICE_ACTIONS[action];
  if (!spec) return false;
  const zones = state ? pickZonesFor(state) : PICK_ZONES;
  if (!zones.includes(zone)) return false;
  return spec.from.some(z => zone.endsWith(z));
};

/**
 * The mutations a completed pick applies.
 *
 * `controller` is the player who CHOSE, which for these four actions is also
 * the player who gains control of anything put onto the battlefield. It is
 * ignored by the appliers for hand/graveyard/exile destinations, which are
 * owner-keyed (CR 400.3) — passing it anyway keeps one call shape.
 */
// EDHREC cluster 109 — `sourceName` names the ability whose pick this is, so
// a cast window (and the lock a once-only one leaves) is recorded against it.
export const pickActionMutations = (action, picked, { controller = 'player', tapped = false, sourceName = null } = {}) => {
  const ids = (picked || []).map(c => (typeof c === 'string' ? c : c?.instanceId)).filter(Boolean);
  switch (action) {
    case 'returnToBattlefield':
      return ids.map(cardId => ({
        type: 'MOVE_CARD', cardId, to: 'battlefield', controller,
        ...(tapped ? { tapped: true } : {})
      }));
    case 'toHand':
      return ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'hand', controller }));
    case 'exileCards':
      return ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'exile' }));
    case 'destroy':
      return ids.map(cardId => ({ type: 'MOVE_CARD', cardId, to: 'graveyard', destroy: true }));
    case 'grantCastWindow':
      return ids.map(cardId => ({ type: 'GRANT_CAST_WINDOW', cardId, controller, ...(sourceName ? { sourceName } : {}) }));
    case 'grantCastWindowOnce':
      return ids.map(cardId => ({ type: 'GRANT_CAST_WINDOW', cardId, controller, onlyIfNoSpellsCastThisTurn: true, lockAfter: true, ...(sourceName ? { sourceName } : {}) }));
    case 'proliferate':
      // One mutation for the whole pick: the applier reads each card's live
      // counters, which an id list here cannot carry.
      return ids.length > 0 ? [{ type: 'PROLIFERATE_PICKED', cardIds: ids }] : [];
    default:
      // An action nobody serves emits nothing rather than guessing at one —
      // architecture rule 9. The caller reports the refusal.
      return [];
  }
};

/**
 * The AI's answer to a pick, in the order it prefers.
 *
 * Highest mana value first, which is the heuristic the `reanimate` registry
 * entry has used since 0.3.1 ("the best thing in the pile") and is right for
 * every one of the four actions: the best card to reanimate, the best card to
 * take back, and the biggest threat to destroy or exile are all the expensive
 * one. One rule stated once beats four plausible ones.
 */
export const rankForAi = (pool) => [...(pool || [])].sort((a, b) => (b.cmc || 0) - (a.cmc || 0));

/**
 * The candidate list for a request, applied identically on both sides.
 * `candidateIds` is an explicit set; `filterTypes` is a type-line contains-any.
 */
export const poolFor = (state, req) => {
  // 0.7.23 ZO — a pick may span zones (Esix: "a creature other than Esix" is
  // on either battlefield). `zone` stays for every existing request.
  const zone = Array.isArray(req?.zones)
    ? req.zones.flatMap(z => state?.[z] || [])
    : (state?.[req?.zone] || []);
  if (req?.candidateIds) {
    const found = zone.filter(c => req.candidateIds.includes(c.instanceId));
    // Wave-3 3E — a candidate set that spans several seats' piles of the
    // same kind (N'ghathrod: every live opponent's graveyard) must stay
    // pickable even when the request reaches here with only `zone` — the
    // table's intake copies a fixed field list and `zones` is not on it.
    // The missing ids are looked up in every OTHER seat's pile of the same
    // suffix, in seat order — ONLY at a table of three or more seats: at
    // two seats a candidate set spans one pile by construction, and a
    // candidate that changed piles while the pick was open (unreachable in
    // the driven game — nothing resolves while a pick is open — but easy in
    // a hand-built state) keeps reading as "gone", exactly as before this
    // branch existed. Byte-identical at N=2, pinned.
    if (found.length === req.candidateIds.length || Array.isArray(req.zones) || seatsOf(state).length <= 2) return found;
    const parsed = parseZoneKey(req?.zone);
    if (!parsed) return found;
    const missing = req.candidateIds.filter(id => !found.some(c => c.instanceId === id));
    const elsewhere = seatsOf(state).filter(seat => seat !== parsed.seat)
      .flatMap(seat => (state?.[zoneKey(seat, parsed.zone)] || []).filter(c => missing.includes(c.instanceId)));
    return elsewhere.length > 0 ? [...found, ...elsewhere] : found;
  }
  // Truthiness, not `length > 0`, to keep Tabletop's `cardPickPool` semantics
  // exactly: an EMPTY filter list has always meant "nothing qualifies", and
  // quietly turning it into "everything qualifies" would widen live requests
  // this function is only meant to relocate.
  if (req?.filterTypes) {
    // EDHREC cluster 109 — "nonland permanent" and "permanent" are type
    // classes, not words on a type line (Conduit of Worlds' pick).
    const PERMANENT = /\b(?:artifact|creature|enchantment|planeswalker|land|battle)\b/i;
    return zone.filter(c => req.filterTypes.some(t => {
      const want = String(t).toLowerCase(), tl = String(c.typeLine || '');
      if (want === 'nonland permanent') return PERMANENT.test(tl) && !/\bland\b/i.test(tl);
      if (want === 'permanent') return PERMANENT.test(tl);
      return tl.toLowerCase().includes(want);
    }));
  }
  return zone;
};

/** "That player discards that card, then draws a card": the one whose hand it is, not always the first opponent. */
export const discardThenDrawAnswer = (req, picked) => {
  const owner = parseZoneKey(req.zone)?.seat || 'ai', n = req.draw || 0;
  return {
    mutations: [...picked.map(c => ({ type: 'MOVE_CARD', cardId: c.instanceId, to: 'graveyard' })),
      ...(n > 0 ? [{ type: 'DRAW_CARDS', controller: owner, amount: n }] : [])],
    note: `discarded${n > 0 ? `; ${labelFor(owner)} draws ${n === 1 ? 'a card' : `${n} cards`}` : ''}`
  };
};
