// Requests — the multi-audience walk, the state-carried request slots, and
// what happens to them when a seat leaves (four-seat series, step 1F; plan
// §9.4, §0.4 R3, R4, M15, M26).
//
// THE PROBLEM. "Each opponent sacrifices a creature of their choice" is one
// question asked of several seats. At two players the one opponent is asked
// and the answer is applied; at four, three seats answer — two AI seats
// inline, the human through a modal — and the CR says the CHOICES are made in
// APNAP order but the ACTIONS happen at once (CR 101.4). Applying each answer
// as it arrives would split one event into three: three dies batches, three
// trigger placements, and a modal opening in the middle of a resolution.
//
// THE WALK COLLECTS; THE SETTLE APPLIES. `askEachSeat` sorts the audience
// itself (`apnapSort` — the caller's order is never trusted, R4), asks each
// seat through `decide`, RECORDS the answers, and applies nothing until the
// walk completes; then `settle(state, answers)` builds one batch. When a seat
// cannot answer inline (the human), `decide` returns `{ ask: request }` and
// the walk PARKS: it returns that one request with a serialisable
// continuation stamped on it — `audience` (the seat asked), `remainingSeats`,
// `answers` (an ARRAY of `{seat, answer}` — never a seat-keyed map, the
// mirror swaps keys only at depth 0), `resumeKey`, `controller`, `mode` — and
// the rung returns it exactly as it returns a request today; Tabletop parks it
// in the same single slot. When the answer comes back, `resumeRequest` turns
// `resumeKey` into the walk's callbacks through the registry (resumers.js),
// records the answer and walks the rest. Because NOTHING is applied mid-walk,
// no nested request can open mid-walk: at most one human request is ever
// open, and a walk parks exactly one (M26). No second queue exists.
//
// N=2 IS BYTE-IDENTICAL. A walk of ONE seat that parks returns the rung's
// request object UNCHANGED (same reference, no continuation fields): today's
// completion handler settles it as it always has, and the request shape every
// pin asserts on is untouched. The continuation is stamped only when there is
// something to continue — earlier answers or remaining seats.
//
// THE TWO CALLBACKS.
//   decide(state, seat, answers) → answer | { ask: request }
//     the seat's answer (an AI policy, which sees the earlier answers —
//     CR 101.4b), or `{ ask }` to park on that seat. `undefined` reads as null.
//   settle(state, batch, { mode, complete, answers }) → state
//     applies one batch. `mode: 'simultaneous'` (the default): ONE call when
//     the walk completes, `batch === answers`, `complete: true`.
//     `mode: 'sequential'`: one call per seat with `[thatSeat]`, in order,
//     BEFORE the next seat decides (a rule that says each player's choice is
//     carried out before the next chooses); the last call carries
//     `complete: true`, and a sequential walk with no seat at all makes one
//     call with an EMPTY batch so the rung can still pop its item. An answer
//     is settled exactly ONCE, when it is decided — a sequential walk that is
//     resumed or continued past a departed seat never re-settles the answers
//     it carries, and when nothing remains to ask it settles the empty batch.
//   Invariant: a walk that completes ends in exactly one settle whose
//   `complete` is true; a parked walk has made no complete settle; no answer
//   reaches `batch` twice.
//
// THE SLOTS. `PENDING_REQUEST_SLOTS` is the ONE list of state-carried request
// slots — `pendingDecisionOf`, `isSafeToSave`, `closePromptsFor` (Tabletop)
// and `dropRequestsFor` (elimination) all read it (M15, M20). A slot is a
// single request or a list; each names the field(s) that carry its
// ADDRESSEE (the seat asked) and, for a list, the other PARTIES whose
// departure voids an entry (the listener a tax is paid to, the controller of
// a ward's target). Every slot today is the human's; an entry that names no
// seat is addressed to `'player'`.
//
// Imports seats.js (the vocabulary) and resumers.js (the registry) only.

import { apnapSort, asSeat, isSeatId, labelFor, liveSeats } from './seats';
import { resumerFor } from './resumers';
import { askAboutCommanders, commanderHomeRequest } from './commanderHome';

const slot = (key, { list = false, addressee = [], parties = [] } = {}) =>
  Object.freeze({ key, list, addressee: Object.freeze([...addressee]), parties: Object.freeze([...parties]) });

/**
 * The state-carried request slots. Today Tabletop's `pendingDecisionOf`
 * checks five of them (discard, look, keepSacrifice, cardPick, landRequests —
 * kept here in that relative order), `isSafeToSave` gates on asEnters, and
 * the tax and ward lists are read by their own handlers and the auto-answer;
 * `pendingPlayerChoice` is 3E's and unused until then. This list is the
 * SUPERSET those predicates read once 3A wires them to it (M15, M20). Adding
 * a slot means adding it HERE (and registering its seat-valued fields in
 * mirror.js) — nowhere else.
 */
export const PENDING_REQUEST_SLOTS = Object.freeze([
  slot('pendingResolutionChoice', {addressee:['who','audience'],parties:['controller']}),
  slot('pendingManaAllocation', { addressee: ['controller'] }),
  slot('pendingZoneTarget', { addressee: ['controller'] }),
  slot('pendingResolutionCast', { addressee: ['controller'] }),
  // mutations.js DISCARD — `{ side, count, sourceName, … }`.
  slot('pendingDiscardRequest', { addressee: ['side', 'who'] }),
  // mutations.js LOOK_TOP (scry / surveil) — `{ side, mode, remaining, … }`.
  slot('pendingLookRequest', { addressee: ['side', 'who'] }),
  // resolution.js E8b keep-sacrifice — `{ sourceCardName, filter, keep, sacrifice }`;
  // the 4B walk stamps `audience` on it.
  slot('pendingKeepSacrifice', { addressee: ['side', 'who'] }),
  // mutations.js / resolution.js E8c card picks — `{ type: 'cardPick', zone, … }`.
  slot('pendingCardPick', { addressee: ['who', 'side'] }),
  // mutations.js as-enters choices — `{ cardId, cardName, kind, options, … }`.
  slot('pendingAsEntersChoice', { addressee: ['controller', 'who', 'side'] }),
  // 3E's `choosePlayer` — `{ type: 'choosePlayer', who, purpose, among, … }`.
  slot('pendingPlayerChoice', { addressee: ['who', 'controller'] }),
  // landEntry.js — `[{ type, controller, cardName, instanceId }]`.
  slot('pendingLandRequests', { list: true, addressee: ['controller', 'who', 'side'] }),
  // events.js interventions — `[{ type: 'taxChoice', listenerController, cost, … }]`:
  // the payer is asked; the listener's departure voids the tax.
  slot('pendingTaxRequests', { list: true, addressee: ['side', 'who'], parties: ['listenerController'] }),
  // Tabletop's ward gate — `[{ cardName, cost, targetSide, … }]`: the caster is
  // asked; the target's controller leaving takes the target with it.
  slot('pendingWardRequests', { list: true, addressee: ['who', 'side'], parties: ['targetSide'] })
]);

/** The slot spec for a key, or null. */
export const slotFor = (key) => PENDING_REQUEST_SLOTS.find(s => s.key === key) || null;

/**
 * The seat a request is addressed to: the walk's `audience` when it carries
 * one, else the slot's addressee field(s) in order, else `'player'` — every
 * slot today is the human's.
 */
export const addresseeOf = (spec, request) => {
  if (!request || typeof request !== 'object') return null;
  const audience = asSeat(request.audience, null);
  if (audience) return audience;
  for (const field of spec?.addressee || []) {
    const seat = asSeat(request[field], null);
    if (seat) return seat;
  }
  return 'player';
};

const namesSeat = (spec, request, seat) =>
  addresseeOf(spec, request) === seat ||
  (spec.parties || []).some(field => asSeat(request?.[field], null) === seat);

/** Every non-empty slot: `[{ key, request, addressee }]` (list slots one row per entry). */
export const openRequestsOf = (state) => {
  const out = [];
  for (const spec of PENDING_REQUEST_SLOTS) {
    const value = state?.[spec.key];
    if (spec.list) {
      (Array.isArray(value) ? value : []).forEach(request => out.push({ key: spec.key, request, addressee: addresseeOf(spec, request) }));
    } else if (value && typeof value === 'object') {
      out.push({ key: spec.key, request: value, addressee: addresseeOf(spec, value) });
    }
  }
  return out;
};

/** Is any state-carried request open? (The engine half of `pendingDecisionOf`.) */
export const hasOpenRequest = (state) => openRequestsOf(state).length > 0;

/** `decide` returns this to park the walk on the seat being asked. */
export const ask = (request) => ({ ask: request });

const isPark = (verdict) =>
  !!verdict && typeof verdict === 'object' && !Array.isArray(verdict) &&
  Object.prototype.hasOwnProperty.call(verdict, 'ask') && !!verdict.ask && typeof verdict.ask === 'object';

/** Does this request carry a walk's continuation? */
export const hasContinuation = (request) =>
  !!request && typeof request === 'object' && typeof request.resumeKey === 'string' &&
  (Array.isArray(request.remainingSeats) || Array.isArray(request.answers));

const modeOf = (mode) => (mode === 'sequential' ? 'sequential' : 'simultaneous');

const withLog = (state, line) => ({ ...state, logHistory: [...(state?.logHistory || []), line] });

const nameOf = (request) => request?.sourceCardName || request?.cardName || request?.sourceName || 'request';

/**
 * The walk itself. `order` is already APNAP-sorted; `answers` are the entries
 * recorded before this call (a resumed walk). Returns `{ state, request }`.
 */
const walk = (state, order, { decide, settle, resumeKey, controller, mode, answers, startingSeat }) => {
  const collected = answers.map(a => ({ seat: a.seat, answer: a.answer }));
  let current = state;
  for (let i = 0; i < order.length; i += 1) {
    const seat = order[i];
    const verdict = decide(current, seat, collected.map(a => ({ ...a })));
    if (isPark(verdict)) {
      const rest = order.slice(i + 1);
      const request = verdict.ask;
      // A single-audience walk returns the rung's request UNCHANGED — the
      // two-player request shape, byte for byte.
      if (collected.length === 0 && rest.length === 0) return { state: current, request };
      const parked = {
        ...request,
        audience: seat,
        remainingSeats: rest,
        answers: collected,
        resumeKey,
        ...(controller !== undefined ? { controller } : {}),
        ...(startingSeat !== undefined ? { startingSeat } : {}),
        mode
      };
      return { state: current, request: parked };
    }
    const entry = { seat, answer: verdict === undefined ? null : verdict };
    collected.push(entry);
    if (mode === 'sequential') {
      current = settle(current, [entry], { mode, complete: i === order.length - 1, answers: collected.map(a => ({ ...a })) });
    }
  }
  if (mode === 'simultaneous') {
    current = settle(current, collected, { mode, complete: true, answers: collected });
  } else if (order.length === 0) {
    // Sequential with nothing left to ask: every answer in `collected` was
    // settled when it was decided — in this call or, for a walk resumed or
    // continued past a departed seat, before it — so the one complete settle
    // the rung needs to pop its item carries an EMPTY batch. Settling
    // `collected` here re-applied the earlier seats' answers when the last
    // seat of a parked sequential walk left the game.
    current = settle(current, [], { mode, complete: true, answers: collected });
  }
  return { state: current, request: null };
};

/**
 * Ask every seat of `seats` in APNAP order — the caller's order is ignored,
 * eliminated and unknown seats dropped — collecting the answers, and settle
 * ONCE when the walk completes (or per seat under `mode: 'sequential'`).
 * Returns `{ state, request }`: `request` is null when the walk completed
 * inline, else the ONE parked request (with its continuation when there is
 * anything to continue). `answers` seeds a resumed walk.
 */
const choiceOrder = (state, seats, startingSeat) =>
  apnapSort(isSeatId(startingSeat) ? {...state,activePlayer:startingSeat} : state,seats);

export const askEachSeat = (state, seats, { decide, settle, resumeKey, controller, mode, answers = [], startingSeat } = {}) => {
  if (typeof decide !== 'function') throw new TypeError('askEachSeat: decide must be a function');
  if (typeof settle !== 'function') throw new TypeError('askEachSeat: settle must be a function');
  return walk(state, choiceOrder(state, seats, startingSeat), {
    decide, settle, resumeKey, controller, startingSeat, mode: modeOf(mode), answers: Array.isArray(answers) ? answers : []
  });
};

// Remove `request` from whichever slot holds it — by identity, or by the
// (resumeKey, audience) pair a JSON round trip preserves. Returns
// `{ state, slotKey }`; the state is the same reference when nothing held it.
const releaseSlot = (state, request) => {
  const same = (held) => held === request ||
    (!!held && typeof held === 'object' && typeof request?.resumeKey === 'string' &&
      held.resumeKey === request.resumeKey && held.audience === request.audience);
  for (const spec of PENDING_REQUEST_SLOTS) {
    const value = state?.[spec.key];
    if (spec.list) {
      if (!Array.isArray(value) || !value.some(same)) continue;
      return { state: { ...state, [spec.key]: value.filter(r => !same(r)) }, slotKey: spec.key };
    }
    if (value && same(value)) return { state: { ...state, [spec.key]: null }, slotKey: spec.key };
  }
  return { state, slotKey: null };
};

const callbacksFor = (request, ctx) => {
  const factory = resumerFor(request?.resumeKey);
  if (!factory) return null;
  const built = factory(request, ctx);
  if (!built || typeof built.decide !== 'function' || typeof built.settle !== 'function') return null;
  return built;
};

const discardLine = (request) => `[Request] no resumer for ${request?.resumeKey} — the item is discarded`;

/**
 * Several effects ask for a player at once (Blood Artist as three creatures
 * die): each has its own target (CR 603.3d), so each is asked, in turn. The
 * first question is the open one, the others wait behind it in its `rest`,
 * in the order they were asked, and `resumeRequest` opens the next one.
 */
export const askForPlayer = (state, request) => {
  const open = state.pendingPlayerChoice;
  return open ? { ...state, pendingPlayerChoice: { ...open, rest: [...(open.rest || []), request] } }
    : withLog({ ...state, pendingPlayerChoice: request }, `"${nameOf(request)}": ${labelFor(request.who)} chooses a player.`);
};

// The questions that waited behind an answered one. A player who left
// meanwhile is no candidate, and a sole candidate left is not a question.
const openWaiting = (state, waiting, ctx) => {
  let next = state;
  for (let i = 0; i < waiting.length; i += 1) {
    if (next.gameOver) return next;
    const live = liveSeats(next), among = waiting[i].among.filter(s => live.includes(s)), request = { ...waiting[i], among };
    if (next.pendingPlayerChoice || among.length > 1) { next = askForPlayer(next, request); continue; }
    next = resumeRequest(next, request, among[0] ?? null, ctx).state;
  }
  return next;
};

/**
 * The parked seat answered. Records `{ seat: request.audience, answer }`,
 * applies it now under `mode: 'sequential'`, and walks `remainingSeats`.
 * Returns `{ state, request }` as `askEachSeat` does — `request` null when the
 * walk completed and settled, else the next parked request (the caller parks
 * it as it parked the first). The slot that held `request` is cleared. An
 * unknown `resumeKey` pops the item with a log line instead of throwing.
 * `ctx` reaches the resumer's factory (`tokensData`, …).
 */
export const resumeRequest = (state, request, answer, { commanderAnswers = [], ...ctx } = {}) =>
  // CR 903.9b — where the answer would put a person's commander into a hand or
  // a library, they are asked first; this answer waits behind that question
  // (engine/commanderHome.js; its resumer is in resolution.js).
  askAboutCommanders(commanderAnswers, () => resumeNow(state, request, answer, ctx), asked => {
    const released = releaseSlot(state, request);
    return !released.slotKey || request.rest || hasOpenRequest(released.state) ? null
      : { state: { ...released.state, pendingResolutionChoice: commanderHomeRequest(asked, request.controller || addresseeOf(slotFor(released.slotKey), request), nameOf(request),
        { asked: { slotKey: released.slotKey, request, answer }, known: commanderAnswers }) }, request: null };
  });
const resumeNow = (state, request, answer, ctx) => {
  if (state?.pendingPlayerChoice?.rest && request?.rest) {
    const { rest, ...asked } = request;
    const result = resumeRequest(state, asked, answer, ctx);
    // Asked again (a player left meanwhile): the others wait behind it still.
    return result.request ? { ...result, request: { ...result.request, rest } } : { ...result, state: openWaiting(result.state, rest, ctx) };
  }
  const released = releaseSlot(state, request);
  let next = released.state;
  const callbacks = callbacksFor(request, ctx);
  if (!callbacks) return { state: withLog(next, discardLine(request)), request: null };
  const { decide, settle } = callbacks;
  const mode = modeOf(request.mode);
  const entry = { seat: request.audience, answer: answer === undefined ? null : answer };
  const answers = [...(Array.isArray(request.answers) ? request.answers : []), entry];
  const order = choiceOrder(next, Array.isArray(request.remainingSeats) ? request.remainingSeats : [], request.startingSeat);
  if (mode === 'sequential') {
    next = settle(next, [entry], { mode, complete: order.length === 0, answers: answers.map(a => ({ ...a })) });
    if (order.length === 0) return { state: next, request: null };
  }
  return walk(next, order, { decide, settle, resumeKey: request.resumeKey, controller: request.controller, startingSeat:request.startingSeat, mode, answers });
};

// A parked walk whose asked seat has left: the rest of the audience still
// answers. Its answer (if any was recorded) and its place in the walk go;
// the walk continues over the remaining seats and settles, or parks again
// in the SAME slot should it reach another seat that must be asked.
const continuePast = (state, slotKey, request, seat, ctx) => {
  const callbacks = callbacksFor(request, ctx);
  if (!callbacks) return withLog(state, discardLine(request));
  const rest = (Array.isArray(request.remainingSeats) ? request.remainingSeats : []).filter(s => s !== seat);
  const answers = (Array.isArray(request.answers) ? request.answers : []).filter(a => a?.seat !== seat);
  const result = walk(state, choiceOrder(state, rest, request.startingSeat).filter(s => s !== seat), {
    decide: callbacks.decide, settle: callbacks.settle, resumeKey: request.resumeKey,
    controller: request.controller, startingSeat:request.startingSeat, mode: modeOf(request.mode), answers
  });
  return result.request ? { ...result.state, [slotKey]: result.request } : result.state;
};

/**
 * A seat has left the game (CR 800.4a): every pending slot addressed to it is
 * dropped, a list entry naming it as a party is dropped, a walk parked ON it
 * resumes past it, and a walk that merely listed it (in `remainingSeats` or
 * `answers`) forgets it and stays parked. Returns the same reference when
 * nothing was pending for the seat.
 *
 * ORDER (corrected in wave 4 — the comment here used to assert the opposite,
 * and the arms below now depend on the truth): elimination.js stamps the
 * seat's record FIRST (`stampEliminated`) and only then settles its requests
 * (`settleDepartedSeat` → here), so by the time this runs the departing seat
 * is ALREADY out of `liveSeats(state)`. That is what makes the `among` prune
 * and the resumers' live-candidate reads agree: neither can offer the seat
 * that is leaving. `seat` is still filtered explicitly by name so a DIRECT
 * caller (a test, the scenario harness) that has not stamped anything gets
 * the same result.
 */
export const dropRequestsFor = (state, seat, ctx = {}) => {
  if (!isSeatId(seat)) return state;
  let next = state;
  for (const spec of PENDING_REQUEST_SLOTS) {
    const value = state?.[spec.key];
    if (spec.list) {
      if (!Array.isArray(value) || value.length === 0) continue;
      const kept = value.filter(r => !namesSeat(spec, r, seat));
      if (kept.length === value.length) continue;
      next = withLog({ ...next, [spec.key]: kept },
        `[Request] ${labelFor(seat)} has left the game — ${value.length - kept.length} pending ${spec.key} entr${value.length - kept.length === 1 ? 'y' : 'ies'} dropped.`);
      continue;
    }
    if (!value || typeof value !== 'object') continue;
    if (addresseeOf(spec, value) === seat) {
      next = { ...next, [spec.key]: null };
      if (hasContinuation(value)) {
        next = continuePast(next, spec.key, value, seat, ctx);
      } else {
        // FIRST fix pass, 0.9.2 — a QUEUED slot drops its whole queue here
        // (`{ ...head, rest: [...] }` is one object, so setting the slot to
        // null takes every entry with it, which is correct), but the line
        // named only the head: N questions vanished and one was reported.
        // The as-enters batch is the one slot that queues today; anything
        // that grows a `rest` gets counted the same way. Pod-only — an
        // elimination at two seats is game over, which returns above.
        const queued = Array.isArray(value.rest) ? value.rest.length : 0;
        next = withLog(next, queued > 0
          ? `[Request] "${nameOf(value)}" and ${queued} more — ${labelFor(seat)} has left the game; ${queued + 1} requests are dropped.`
          : `[Request] "${nameOf(value)}" — ${labelFor(seat)} has left the game; the request is dropped.`);
      }
      continue;
    }
    let kept = value;
    if (hasContinuation(kept)) {
      const remaining = (kept.remainingSeats || []).filter(s => s !== seat);
      const answers = (kept.answers || []).filter(a => a?.seat !== seat);
      if (remaining.length !== (kept.remainingSeats || []).length || answers.length !== (kept.answers || []).length) {
        kept = { ...kept, remainingSeats: remaining, answers };
      }
    }
    // Wave-3 3E — a choice whose CANDIDATES name the departed seat (a
    // `choosePlayer` its controller has not answered yet) forgets it, so no
    // surface offers a seat that has left (§0.4 R14). With no candidate
    // left the choice is unanswerable: a request with a resumer is resumed
    // with no answer — its resumer's no-candidate arm settles it (the rung
    // declines, the applier applies its batch's rest) — and one without is
    // dropped with a line.
    //
    // Wave-4 fix — but ONLY when the parked seat is the last one to answer.
    // `resumeRequest(…, null)` records `{seat: audience, answer: null}` for
    // the seat parked on: for every `choosePlayer` in the tree today that
    // reads correctly ("no player was chosen", and `remainingSeats` is
    // always empty on them), but a request that carried BOTH a top-level
    // `among` and a live walk continuation — 4B's keep-sacrifice walk is
    // the obvious next one to grow one — would have its parked seat's OPEN
    // question closed with a null answer as the walk moved on. That seat
    // has no legal choice left to make, so the walk steps PAST it without
    // recording one, exactly as it does when the asked seat itself leaves.
    if (Array.isArray(kept.among) && kept.among.includes(seat)) {
      const among = kept.among.filter(s => s !== seat);
      kept = { ...kept, among };
      if (among.length === 0) {
        const walkContinues = hasContinuation(kept) && (kept.remainingSeats || []).length > 0;
        if (walkContinues && callbacksFor(kept, ctx)) {
          next = continuePast({ ...next, [spec.key]: null }, spec.key, kept, addresseeOf(spec, kept), ctx);
        } else if (hasContinuation(kept) && callbacksFor(kept, ctx)) {
          const result = resumeRequest({ ...next, [spec.key]: kept }, kept, null, ctx);
          next = result.request ? { ...result.state, [spec.key]: result.request } : result.state;
        } else {
          next = withLog({ ...next, [spec.key]: null },
            `[Request] "${nameOf(value)}" — ${labelFor(seat)} has left the game and no player is left to choose; the request is dropped.`);
        }
        continue;
      }
    }
    if (kept !== value) next = { ...next, [spec.key]: kept };
  }
  return next;
};
