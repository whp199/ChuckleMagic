// The decision channel (0.4.3 Z1).
//
// A *request* is the engine saying "I cannot answer this by myself." The
// contract has existed since 0.2.x — `engine/effects.js` entries return
// `{ mutations?, requests? }` and `resolution.js` hands a request up to the
// component layer — and by v0.4.2 five request types were live: `search`,
// `fetchSearch`, `graveyardPick`, `modal` and `brainstorm`.
//
// Two things were missing from it, and 0.4.3 is scoped from them:
//
//   1. A request had no AUDIENCE. Every one was implicitly addressed to the
//      resolving spell's controller, because until now every one was. Path to
//      Exile says "ITS CONTROLLER may search THEIR library", which addresses
//      whoever controlled the creature that just got exiled — and that can be
//      either side, since Pathing your own creature to ramp is a real play.
//
//   2. The AI's answer was hardcoded per request type inside `resolution.js`.
//      `resolveAiSearch` is a good policy and the right idea; it is also a
//      bespoke function, so a sixth request type could not reuse any of it and
//      every new decision would need its own copy of the plumbing.
//
// This module owns both halves: who is being asked, and what the AI answers.
//
// ---------------------------------------------------------------------------
// The rule this channel is built on, stated before anything uses it
// ---------------------------------------------------------------------------
//
// **A request that cannot be addressed or cannot be answered must decline the
// WHOLE clause, and that must be distinguishable from "answered, and the
// answer was to do nothing."**
//
// This is 0.3.3 U4's known-false-conditional lesson in a new place. Zero
// mutations reads as "fall through to the enactor" at every rung in this
// engine — so a request that quietly produced nothing would hand the clause to
// the LLM, which does not know a decision was made and would cheerfully do the
// thing the player just declined. `declined()` and `unanswerable()` below are
// the two outcomes, and they are not the same outcome.
//
// ---------------------------------------------------------------------------
// The four-seat series, step 2B — "the opponent" stops being a value
// ---------------------------------------------------------------------------
//
// At a table of N seats an atom addresses a LIST of live seats, never one
// other side: "each opponent" is every live opponent in APNAP order, "target
// opponent" is a chosen one, "the defending player" is the seat an attack was
// aimed at. `audiencesFor` below is that list; `audienceFor` (singular) stays
// for the callers that ask for one seat, and its `opponent` answer is now the
// SOLE live opponent — null, a refusal, when there are several. Every list is
// live seats only, and a stored seat that has left the game makes the atom
// refuse with a reason, never default (§0.4 R14). This module still imports
// nothing but the seat vocabulary; the chooser for an AI controller
// (`threat.js`) is handed in by the caller as `choose`, because threat.js
// reaches statics.js and abilities.js, and abilities.js imports this file.

import {
  seatsOf, liveSeats, opponentsOf, apnapOrder, isEliminated, isSeatId, asSeat, zoneKey,
  defaultDefender, seatOfPermanent, labelFor
} from './seats';

/**
 * The one other seat, through the vocabulary: `opponentsOf` filters to LIVE
 * seats and reads the two-seat default on a state-less call (a coverage
 * probe asking for `player`'s opponent still gets `ai`), so "the opponent"
 * is exact at every two-seat table and null — there is no such single seat —
 * wherever two or more opponents are live.
 */
const soleOpponentOf = (state, controller) => {
  const opponents = opponentsOf(state || {}, controller);
  return opponents.length === 1 ? opponents[0] : null;
};

/**
 * The side a `who` tag addresses, or null when it cannot be determined.
 *
 * `targetController` is the only tag that needs to look anything up, and the
 * lookup is deliberately the same one `toMutations` has used since 0.3.4 V3 —
 * extracted here rather than reimplemented, because two functions that mean
 * the same thing drift and the drift is a bug (architecture rule 10's
 * corollary, learned on the priority loop).
 *
 * Returning null is a real answer: it means "there is no such player", and
 * every caller must treat it as a refusal rather than defaulting to the
 * controller. Creating Swan Song's Bird for the wrong side is the failure this
 * guards, and handing an opponent's search to the caster is the same shape.
 * Since step 2B `opponent` is that answer too when several opponents are live
 * — the caller that wants the list asks `audiencesFor`.
 */
export const audienceFor = (who, { controller = 'player', state = null, targetId = null, sourceCard = null } = {}) => {
  if (!who || who === 'you' || who === 'each' || who === 'target') return controller;
  if (who === 'opponent') return soleOpponentOf(state, controller);
  if (isSeatId(who)) return who;
  if (who !== 'targetController') return controller;

  if (!state) return null;
  const stack = state.stack || [];
  let target = targetId
    ? stack.find(s => s.instanceId === targetId || s.card?.instanceId === targetId)
    : null;

  // 0.4.2 Y9 — a REMOVAL spell's "its controller" is the controller of the
  // destroyed PERMANENT, which sits on a battlefield, not on the stack. Only
  // looking at the stack (0.3.4 V3's counter-rider case) dropped Pongify's Ape
  // and Stroke of Midnight's Human entirely.
  if (!target && targetId) {
    // Step 2B — every seat's battlefield, in seat order (the two piles, in the
    // same order, at two seats).
    for (const seat of seatsOf(state)) {
      if ((state[zoneKey(seat, 'Battlefield')] || []).some(c => c.instanceId === targetId)) return seat;
    }
    // 0.4.3 Z1 — and by the time an exile RIDER has been applied, the
    // permanent is no longer on any battlefield. Exile and the graveyards
    // are checked last so a card that is still in play always wins.
    const gone = [
      ...(state.exile || []),
      ...seatsOf(state).flatMap(seat => state[zoneKey(seat, 'Exile')] || []),
      ...seatsOf(state).flatMap(seat => state[zoneKey(seat, 'Graveyard')] || [])
    ].find(c => c?.instanceId === targetId);
    if (gone) return gone.controller || gone.owner || null;
  }

  if (!target) {
    // No explicit target: the spell beneath this one, which is still on the
    // stack at this point because resolution pops after mutations are built.
    const beneath = stack.filter(s => s.card?.instanceId !== sourceCard?.instanceId);
    target = beneath[beneath.length - 1] || null;
  }
  return target ? target.controller : null;
};

/**
 * The LIST of live seats an atom addresses — the N-seat form of `audienceFor`
 * (step 2B; §9.2). Returns `{ seats, reason?, among?, needsChoice? }`:
 *
 *   { seats: [...] }                        resolved — loop it.
 *   { seats: [], reason }                   REFUSED — nobody can be addressed;
 *                                           the atom declines whole (the rule
 *                                           at the top of this file).
 *   { seats, among, needsChoice, reason }   a player must be CHOSEN by the
 *     controller among `among` (which `seats` also lists, in APNAP order for
 *     a defender, in turn order after the controller for a target): the
 *     caller asks — a `choosePlayer` request or the CHOOSE_PLAYER
 *     pseudo-mutation for a human, `chooseOpponent` for an AI — or passes
 *     `choose(among, {purpose, controller, state, atom})` and gets the answer
 *     inline. A caller that cannot ask treats it as a refusal; it must never
 *     loop `seats` as if they were all addressed.
 *
 * By the atom's `who` and `scope` (abilities.js; wave 3 adds `scope`):
 *
 *   who:'opponent' scope:'each'       every live opponent, APNAP order
 *   who:'opponent' scope:'target'     [chosenSeat] | the sole live opponent |
 *                                     a choice among the live opponents
 *   who:'opponent' scope:'defending'  [defender] | the sole attacked seat | a
 *                                     choice among the attacked seats (CR
 *                                     802.3a) | REFUSED outside combat — "there
 *                                     is no defending player" (§0.4 R10)
 *   who:'opponent' scope:'damaged'    as 'defending', `damaged` before `defender`
 *   who:'opponent' (no scope)         [audienceFor('opponent')] — the legacy
 *                                     sole opponent; refused at several
 *   who:'each' | scope:'all'          every live seat, APNAP order (the caster
 *                                     included — CR "each player")
 *   who:'target' scope:'player'       [chosenSeat] | a choice among every live seat
 *   who:'targetController'            `audienceFor`'s lookup, as a list
 *   who:'facingOpponent'              REFUSED here — the villainous continuation
 *                                     resolves it (§9.4)
 *   anything else (you, target, a seat id, absent)   [that seat]
 *
 * Every list is LIVE seats only; a `chosenSeat`, `defender` or `damaged`
 * naming a seat that has left the game is REFUSED with a reason, never
 * defaulted. A state-less call (the coverage probes) reads the two-seat
 * defaults. `attackedSeats` is the combat payload's list (step 2C); absent, it
 * is derived from the attackers on every live battlefield — the stamped
 * `attackingPlayer`, else the attacked walker's controller, else the sole
 * opponent of the attacking seat — and no attacker at all is "outside combat".
 */
export const audiencesFor = (e, rawCtx = {}) => {
  // Step 3D (the wave-2 carried item) — the controller is a SEAT ID here
  // whatever token the caller held: a legacy 'Player'/'AI' from an older
  // stack item, or a view-built 'AI', reads as its seat with the player
  // fallback every audience read has always had, so "every live opponent"
  // never lists the controller under its own capitalised name.
  const controller = asSeat(rawCtx.controller, 'player');
  const ctx = { ...rawCtx, controller };
  const {
    state = null, chosenSeat = null, defender = null, damaged = null, subjectController = null,
    attackedSeats = null, choose = null
  } = ctx;
  const s = state || {};
  const who = e?.who;
  const scope = e?.scope;

  const live = (seat) => isSeatId(seat) && seatsOf(s).includes(seat) && !isEliminated(s, seat);
  const left = (seat) => ({ seats: [], reason: `${labelFor(seat)} has left the game` });
  const named = (seat) => (live(seat) ? { seats: [seat] } : left(seat));
  const decide = (candidates, purpose) => {
    const among = [...new Set(candidates)].filter(live);
    if (among.length === 0) return { seats: [], reason: `there is no ${purpose} to choose` };
    if (among.length === 1) return { seats: [among[0]] };
    const pick = typeof choose === 'function' ? choose(among, { purpose, controller, state: s, atom: e }) : null;
    if (pick && among.includes(pick)) return { seats: [pick] };
    return { seats: among, among, needsChoice: true, reason: `a ${purpose} must be chosen` };
  };
  const attackedSeatsOf = () => {
    if (Array.isArray(attackedSeats)) return attackedSeats;
    const out = [];
    liveSeats(s).forEach(seat => {
      (s[zoneKey(seat, 'Battlefield')] || []).forEach(c => {
        if (!c?.attacking) return;
        const aimed = isSeatId(c.attackingPlayer) ? c.attackingPlayer
          : ((c.attackingWalkerId && seatOfPermanent(s, c.attackingWalkerId)) || defaultDefender(s, seat));
        if (aimed) out.push(aimed);
      });
    });
    return out;
  };

  if (who === 'each' || scope === 'all') return { seats: apnapOrder(s) };
  if (who === 'opponent') {
    // EDHREC cluster 558 — corrupted: "each opponent who has three or more
    // poison counters" (Feed the Infection) — those with that many now.
    if (scope === 'each' && e?.minPoison > 0) {
      const seats = apnapOrder(s).filter(seat => seat !== controller && (Number(s.playerCounters?.[seat]?.poison) || 0) >= e.minPoison);
      return seats.length ? { seats } : { seats: [], reason: `no opponent has ${e.minPoison} or more poison counters` };
    }
    if (scope === 'each') return { seats: apnapOrder(s).filter(seat => seat !== controller) };
    if (scope === 'target') {
      return chosenSeat ? named(chosenSeat) : decide(opponentsOf(s, controller), 'target opponent');
    }
    // EDHREC cluster 120 — "an opponent" the controller chooses on
    // resolution, untargeted (Baleful Mastery's draw).
    if (scope === 'chosen') {
      return chosenSeat ? named(chosenSeat) : decide(opponentsOf(s, controller), 'opponent');
    }
    if (scope === 'defending' || scope === 'damaged') {
      const stamped = scope === 'damaged' ? (damaged ?? defender) : (defender ?? damaged);
      if (stamped) return named(stamped);
      const attacked = attackedSeatsOf();
      if (attacked.length === 0) return { seats: [], reason: 'there is no defending player' };
      return decide(apnapOrder(s).filter(seat => attacked.includes(seat)), 'defending player');
    }
    const sole = audienceFor('opponent', ctx);
    return sole ? named(sole) : { seats: [], reason: 'there is no single opponent to address' };
  }
  // EDHREC cluster 333 — "a player with the most life or tied for most life"
  // (The Black Gate), chosen among the leaders.
  if (who === 'mostLife') {
    const lives = new Map(apnapOrder(s).filter(live).map(seat => [seat, Number(s[`${seat}Life`]) || 0]));
    const top = Math.max(...lives.values());
    return chosenSeat ? named(chosenSeat) : decide([...lives].filter(([, life]) => life === top).map(([seat]) => seat), 'player with the most life');
  }
  if (who === 'target' && scope === 'player') {
    return chosenSeat ? named(chosenSeat) : decide(apnapOrder(s), 'target player');
  }
  if (who === 'targetController') {
    const seat = audienceFor(who, ctx);
    return seat ? named(seat) : { seats: [], reason: 'there is no such player' };
  }
  if (who === 'facingOpponent') {
    return { seats: [], reason: 'the facing player is chosen by the villainous continuation' };
  }
  // EDHREC cluster 558 — the event's player ("its controller" in a trigger
  // that targets nothing, Chronic Flooding's enchanted land's), when the
  // caller has one; nobody otherwise, never the controller by default.
  if (who === 'subjectController') return subjectController ? named(subjectController) : { seats: [], reason: 'there is no such player' };
  return named(audienceFor(who, ctx));
};

// ---------------------------------------------------------------------------
// AI policies
// ---------------------------------------------------------------------------
//
// The AI has no modals, so when a request is addressed to it, it is answered
// here. Every policy is DETERMINISTIC and never calls a model: a decision that
// varies run to run makes a reported bug unreproducible, and this engine is
// verified by driving scripted games.
//
// A policy returns an ANSWER — a plain object the requesting rung knows how to
// apply — or `null`, meaning "I have no answer", which per the rule at the top
// of this file must decline the whole clause rather than produce nothing.

const POLICIES = new Map();

/** Register the AI's answer for a request type. One policy per type. */
export const registerAiPolicy = (type, fn) => {
  POLICIES.set(type, fn);
};

/** The AI's policy for a request type, or null if it has none. */
export const aiPolicyFor = (type) => POLICIES.get(type) || null;

/**
 * Ask the AI a request. Returns `{ answered: true, answer }` or
 * `{ answered: false }` — never a bare null, so a caller cannot mistake "the
 * AI has no policy for this" for "the AI answered with nothing", which are
 * the two outcomes this whole module exists to keep apart.
 */
export const askAi = (request, args) => {
  const policy = aiPolicyFor(request?.type);
  if (!policy) return { answered: false };
  const answer = policy(request, args);
  if (answer === null || answer === undefined) return { answered: false };
  return { answered: true, answer };
};
