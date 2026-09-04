// Seats — who sits where, which seats an AI plays, and the ONE vocabulary
// every module reads seats from (0.8.0 S2; the four-seat series, step 0A).
//
// THIS MODULE IMPORTS NOTHING, AND THAT IS DELIBERATE. `ownership.js`,
// `priorityCore.js`, `phases.js`, `temporary.js` and every other leaf of the
// engine has to be able to ask "which seats are at this table?" without
// creating an import cycle, so the answer lives in a module that depends on
// nothing at all. Do not add an import here — not even a type-only one.
//
// SEAT IDS. A seat id is `'player'`, `'ai'`, `'ai2'`, `'ai3'`, … — the
// anchored `SEAT_ID_RE`. One string is three things at once:
//
//   (a) the VALUE of every side-valued field (`owner`, `controller`,
//       `activePlayer`, `priorityPlayer`, `target`, `who`, `from`, `by`, …);
//   (b) the PREFIX of every per-seat state key — `${seat}${Suffix}` for the
//       suffixes in `SEAT_SUFFIXES` (`ai2Battlefield`, `ai2Life`, …);
//   (c) the PREFIX of every instance id that seat's cards are minted with
//       (`ai2_…`, `ai2_cmd_…` — see ownership.js).
//
// The human, when there is one, is always the `'player'` seat and there is at
// most one human at the table. A seat's KIND (human / AI) is a property of its
// RECORD, never of its id — ask `seatIsHuman`, never `=== 'player'`.
//
// THE TWO-SEAT GAME IS THE SPECIAL CASE N=2 OF EVERYTHING BELOW. A state with
// no `turnOrder` seats `['player', 'ai']`; a seat with no record is live; so
// every helper here reduces to today's two-seat answer on every fixture,
// scenario, save and coverage probe ever written. The FOUR SEATLESS DEFAULTS
// are defined here and nowhere else (the tripwire test pins them):
//
//   seatsOf({})              → ['player', 'ai']
//   opponentsOf({}, 'player') → ['ai']
//   liveSeats({})            → ['player', 'ai']   (an absent `eliminated` is live)
//   nextSeatAfter({}, 'ai')  → 'player'
//
// Every set-valued helper filters ELIMINATED seats out by construction — there
// is one `liveSeats`, and `opponentsOf`, `nextSeatAfter`, `apnapOrder`,
// `apnapSort`, `defaultDefender`, `humanSeat`, `isAiVersusAi` all derive from
// it. No caller re-filters. `seatsOf` (turn order, eliminated seats included)
// is for KEY enumeration — every seat's zones still exist after it leaves.
//
// Every helper is pure and total: it never throws on a bare fixture.

/** A seat id: `player`, `ai`, or `ai` followed by digits. Anchored. */
export const SEAT_ID_RE = /^(player|ai\d*)$/;

/** The seating of every game played before `turnOrder` existed. */
export const DEFAULT_ORDER = Object.freeze(['player', 'ai']);

/**
 * The per-seat state-key suffixes — `${seat}${suffix}` is a key of the flat
 * game state. Copied from mirror.js's `SIDE_PREFIXES` at the wave-0 base
 * commit (seventeen with 0.8.4 S18's `PhasedOut`); the transposition's test
 * pins the two lists equal. The first eleven are written by `initializeGame`;
 * the rest are setup echoes some code paths stamp.
 */
export const SEAT_SUFFIXES = Object.freeze([
  'Battlefield', 'Hand', 'Graveyard', 'Exile', 'Library', 'Life', 'ManaPool',
  'CommandZone', 'MulliganState', 'MulliganCount', 'DeckedOut', 'StartLife',
  'DeckList', 'CmdInstance', 'CommanderCard', 'Lib',
  'PhasedOut'
]);

/**
 * A per-seat state key, anchored at both ends: `ai2Battlefield` parses as
 * seat `ai2` + `Battlefield`, never as `ai` + `2Battlefield`, and `aiHand2`
 * is not a zone key at all.
 */
export const ZONE_KEY_RE = new RegExp(`^(player|ai\\d*)(${SEAT_SUFFIXES.join('|')})$`);

/** The seat records of a game with no `seats` field: a human and an AI. */
export const DEFAULT_SEATS = Object.freeze({
  player: Object.freeze({ kind: 'human', personaId: null }),
  ai: Object.freeze({ kind: 'ai', personaId: null })
});

// An extra AI seat (`ai2`, `ai3`, …) that has no record yet. Never the human's
// record: there is at most one human and it sits at `player`, so a third seat
// is an AI by construction.
const EXTRA_AI_SEAT = Object.freeze({ kind: 'ai', personaId: null });
const EXTRA_AI_RE = /^ai\d+$/;

const hasOwn = (o, k) => !!o && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);

/** Is `v` a seat id? */
export const isSeatId = (v) => typeof v === 'string' && SEAT_ID_RE.test(v);

/**
 * Normalise a side token to a seat id, or return `fallback`.
 *
 *   'player' | 'ai' | 'ai2' …  → itself
 *   'Player' | 'PLAYER'        → 'player'   (the legacy CHANGE_LIFE tokens)
 *   'AI'                       → 'ai'
 *   anything else              → fallback
 *
 * The fallback bias is the CALLER's and differs per site (`'ai'` at the zone
 * helpers that used to read `side === 'player' ? … : 'ai…'`, `'player'` at
 * ownership and CHANGE_LIFE); it is stated in the call and never changed by a
 * sweep, because a wrong pick is a silent re-route the suite cannot see.
 * Only the two legacy capitalised tokens are accepted: `'AI2'` is a LOG LABEL
 * (`labelFor`), never a seat token, and reads as the fallback.
 */
export const asSeat = (token, fallback) => {
  if (typeof token !== 'string') return fallback;
  if (SEAT_ID_RE.test(token)) return token;
  const lower = token.toLowerCase();
  if (lower === 'player' || lower === 'ai') return lower;
  return fallback;
};

/**
 * Every seat at the table in TURN ORDER, the seat that took the first turn at
 * index 0 — eliminated seats included (their keys still exist). A state with
 * no usable `turnOrder` is the two-seat game.
 */
export const seatsOf = (state) =>
  (Array.isArray(state?.turnOrder) && state.turnOrder.length >= 2) ? state.turnOrder : DEFAULT_ORDER;

/**
 * The seat record: `{ kind, personaId, eliminated?, spectating?, … }`. An
 * unknown `ai\d+` id is an AI with no persona; anything else unknown keeps
 * reading as the human's default record, as it always has.
 */
export const seatOf = (state, seat) => {
  if (hasOwn(state?.seats, seat) && state.seats[seat]) return state.seats[seat];
  if (hasOwn(DEFAULT_SEATS, seat)) return DEFAULT_SEATS[seat];
  if (typeof seat === 'string' && EXTRA_AI_RE.test(seat)) return EXTRA_AI_SEAT;
  return DEFAULT_SEATS.player;
};

/** Is this seat played by an AI (the opponent always is; the player's may be)? */
export const seatIsAi = (state, seat) => seatOf(state, seat).kind === 'ai';

/** Is this seat played by the human at the keyboard? */
export const seatIsHuman = (state, seat) => !seatIsAi(state, seat);

/** The persona id an AI seat plays as (null for a human seat). */
export const seatPersonaId = (state, seat) => {
  const record = seatOf(state, seat);
  if (record.kind !== 'ai') return null;
  return record.personaId || (seat === 'ai' ? (state?.opponentId || null) : null);
};

/** Has this seat left the game (CR 800.4a)? An absent record is live. */
export const isEliminated = (state, seat) => !!seatOf(state, seat).eliminated;

/** The seats still in the game, in turn order. */
export const liveSeats = (state) => seatsOf(state).filter(s => !isEliminated(state, s));

/**
 * Every LIVE seat other than `seat`, in cyclic turn order starting after
 * `seat`'s position. "Each opponent" is this list; at N=2 it is
 * `[opponentOf(seat)]`. An unknown anchor sees every live seat in order.
 */
export const opponentsOf = (state, seat) => {
  const seats = seatsOf(state);
  const idx = seats.indexOf(seat);
  const rotated = idx < 0 ? seats : [...seats.slice(idx + 1), ...seats.slice(0, idx)];
  return rotated.filter(s => s !== seat && !isEliminated(state, s));
};

/**
 * The next LIVE seat after `seat` in turn order — who receives priority when
 * `seat` passes, whose turn follows `seat`'s. The anchor may itself be
 * eliminated (CR 800.4a hands priority past it) or unknown (the search then
 * starts at index 0). The anchor is never its own successor: null when no
 * OTHER live seat exists. At N=2 this is `opponentOf` for every live seat.
 */
export const nextSeatAfter = (state, seat) => {
  const seats = seatsOf(state);
  const idx = seats.indexOf(seat);
  const n = seats.length;
  for (let k = 1; k <= n; k += 1) {
    const candidate = seats[(idx + k) % n];
    if (candidate !== seat && !isEliminated(state, candidate)) return candidate;
  }
  return null;
};

/**
 * The seat that acts as "the active player" for priority: `activePlayer`
 * while it is live, else the next live seat after it — CR 800.4's "the turn
 * continues without an active player". `activePlayer` itself keeps naming the
 * seat that left mid-turn so the positional turn stamps stay stable.
 */
export const activeSeatForPriority = (state) => {
  const active = state?.activePlayer;
  if (seatsOf(state).includes(active) && !isEliminated(state, active)) return active;
  return nextSeatAfter(state, active);
};

/**
 * APNAP order (CR 101.4): the live seats starting at `activeSeatForPriority`.
 * At N=2 this is `[active, other]`.
 */
export const apnapOrder = (state) => {
  const live = liveSeats(state);
  const idx = live.indexOf(activeSeatForPriority(state));
  return idx <= 0 ? live : [...live.slice(idx), ...live.slice(0, idx)];
};

/** The name the events bus uses for the same walk. */
export const seatsFromActive = apnapOrder;

/**
 * The given seats in APNAP order — deduplicated, eliminated and unknown ids
 * dropped, the CALLER's order ignored (a multi-audience walk never trusts it).
 */
export const apnapSort = (state, seats) => {
  const wanted = new Set(Array.isArray(seats) ? seats : []);
  return apnapOrder(state).filter(s => wanted.has(s));
};

/** The live human seat, or null when nobody human is still playing. */
export const humanSeat = (state) => liveSeats(state).find(s => seatIsHuman(state, s)) || null;

/** Is nobody human still playing — an AI-vs-AI game? */
export const isAiVersusAi = (state) => liveSeats(state).every(s => seatIsAi(state, s));

/** The per-seat state key: `zoneKey('ai2', 'Graveyard')` → `'ai2Graveyard'`. */
export const zoneKey = (seat, suffix) => `${seat}${suffix}`;

/** `'ai2Graveyard'` → `{ seat: 'ai2', zone: 'Graveyard' }`; null for anything else. */
export const parseZoneKey = (key) => {
  if (typeof key !== 'string') return null;
  const m = ZONE_KEY_RE.exec(key);
  return m ? { seat: m[1], zone: m[2] } : null;
};

/** Is `v` a per-seat state key? */
export const isZoneKey = (v) => !!parseZoneKey(v);

/**
 * Every seat's pile for one suffix, concatenated in seat order — the N-seat
 * form of `[...playerBattlefield, ...aiBattlefield]`, and exactly that (by
 * reference order) at N=2. A seat with no key contributes nothing.
 */
export const allOf = (state, suffix) => seatsOf(state).flatMap(s => state?.[zoneKey(s, suffix)] || []);

/** `{ card, seat }` for a permanent on any battlefield, in seat order; null if absent. */
export const findPermanent = (state, id) => {
  if (!id) return null;
  for (const seat of seatsOf(state)) {
    const card = (state?.[zoneKey(seat, 'Battlefield')] || []).find(c => c?.instanceId === id);
    if (card) return { card, seat };
  }
  return null;
};

/**
 * `{ card, seat }` for a permanent by NAME (case-insensitive) on any
 * battlefield, in seat order; null if absent. `findPermanent`'s sibling for
 * the callers that hold a name rather than an id — the DEV harness verbs,
 * where a name is what a scenario author writes.
 *
 * Wave-4 fix pass — every board this playtester ships plays a MIRROR, so a
 * bare name matches on BOTH sides and "the first seat holding one" is the
 * wrong answer as often as the right one. Three knobs decide it, and a caller
 * that passes none gets exactly `allOf(state, 'Battlefield')` order:
 *
 *   onlySeat   — a FILTER: search this seat's battlefield and no other, so a
 *                name absent from it is a MISS (null) rather than somebody
 *                else's copy
 *   exceptSeat — a FILTER the other way: skip this seat entirely (the
 *                attacker being blocked is never on the blocker's own board,
 *                CR 509.1)
 *   prefer     — a RANK, never a filter: the first hit satisfying the
 *                predicate wins, and seat order still breaks the tie, so a
 *                name NO hit satisfies still resolves — to the first one
 *
 * ROUND 3 of the fix pass adds `onlySeat`, and the distinction above is the
 * whole reason. Round 2 asked for "the blocker on the human's own board"
 * with `prefer: h => h.seat === 'player'` — a rank where a filter was meant
 * — so `d.block('Swamp', …)` at a two-seat mirror walked past the human's
 * empty result and returned the OPPONENT's Swamp, and the attacker (searched
 * `exceptSeat` that seat) then resolved to the human's own creature. A land
 * "blocked" a creature that was not attacking, with a log line and no
 * refusal. A knob that means "on this board" has to be able to say no.
 */
export const findPermanentNamed = (state, name, { onlySeat = null, exceptSeat = null, prefer = null } = {}) => {
  if (name == null) return null;
  const wanted = String(name).toLowerCase();
  const hits = [];
  for (const seat of seatsOf(state)) {
    if (seat === exceptSeat) continue;
    if (onlySeat != null && seat !== onlySeat) continue;
    for (const card of (state?.[zoneKey(seat, 'Battlefield')] || [])) {
      if (card?.name?.toLowerCase() === wanted) hits.push({ card, seat });
    }
  }
  return (prefer ? hits.find(h => prefer(h)) : null) || hits[0] || null;
};

/** The seat whose battlefield holds the permanent, or null. */
export const seatOfPermanent = (state, id) => findPermanent(state, id)?.seat || null;

/**
 * The sole live opponent of `seat`, or null when there are none or several —
 * the defender an unstamped attacker resolves to at N=2, and the reason no
 * two-seat save or scenario needs a stamp.
 */
export const defaultDefender = (state, seat) => {
  const opponents = opponentsOf(state, seat);
  return opponents.length === 1 ? opponents[0] : null;
};

/** The log token for a seat: `'PLAYER' | 'AI' | 'AI2' | 'AI3'`. Stable; never persona-derived. */
export const labelFor = (seat) => String(seat || '').toUpperCase();

/**
 * Why an answer to a `choosePlayer` was not honoured — the ONE phrasing the
 * three stale-answer arms share (the rung resumer in resolution.js, the
 * applier's and Forbidden Orchard's in mutations.js; §0.4 R14).
 *
 * The distinction the wave-4 verifier found missing: the arms tested only
 * "is the answer still a candidate?" and announced that the seat HAD LEFT
 * THE GAME either way, so answering a parked Gonti with a live seat that
 * was never among the candidates wrote "PLAYER has left the game" about a
 * seat sitting at 40 life. Liveness is now read: a departed seat has left,
 * a live one is merely no longer a legal choice, no answer is no choice.
 */
export const staleAnswerReason = (state, answered) => (
  !answered ? 'no player was chosen'
    : liveSeats(state).includes(answered) ? `${labelFor(answered)} is no longer a legal choice`
      : `${labelFor(answered)} has left the game`
);

/**
 * How many positions ahead of the active seat `seat` sits in turn order: 0 for
 * the active seat, else the forward distance in `seatsOf`. Positional and
 * unaffected by eliminations — a departed seat's would-be turns are skipped
 * ordinals, so a duration keyed to "your next turn" keeps its ordinal
 * (`phases.windowExpiry` reads N, not 0, for the active seat's OWN next turn).
 * An unknown seat, or a state with no active player, reads 0.
 */
export const turnsUntil = (state, seat) => {
  const seats = seatsOf(state);
  const n = seats.length;
  const active = seats.indexOf(state?.activePlayer);
  const idx = seats.indexOf(seat);
  if (idx < 0 || active < 0) return 0;
  return (idx - active + n) % n;
};
