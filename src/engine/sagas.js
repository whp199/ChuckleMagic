import {deathDestination} from './deathDestination';
import {emitPermanentLeft,orderSimultaneousTriggers} from './events';
// Sagas (CR 714). 0.6.5 K4.
//
// Written the way planeswalkers.js was, and for the same reason: almost none of
// this is new machinery. A Saga's chapter number is a typed COUNTER — the map
// that has existed since 0.2.2 Q1 — so saves, the counter UI, Doubling Season
// and every other counter consumer work on a Saga without being told about one.
//
// What is genuinely new is only the timing:
//
//   CR 714.3a  as it enters, put a lore counter on it — an intrinsic
//              "This Saga enters with a lore counter on it", which is a
//              CR 614.1c replacement effect, not a trigger
//   CR 714.3c  as its controller's PRECOMBAT MAIN PHASE begins, put one more
//              lore counter on it (a turn-based action)
//   CR 714.2b  when the counter arrives and its number equals a chapter's,
//              that chapter ability triggers
//
// The citations above were wrong until 0.9.2's third fix pass, which read them
// off the Comprehensive Rules rather than from memory: 714.2 defines the
// CHAPTER SYMBOL as a keyword ability and 714.3b is READ AHEAD, neither of
// which is what this module was citing them for. The behaviour never depended
// on the numbers; a wrong rule number in a comment is still a wrong rule.
//   CR 714.4  sacrifice it when its lore count is at least its final chapter
//             AND no chapter ability of it is on the stack
//
// The chapter that fires is NOT decided here. Every chapter compiles with the
// same trigger text and carries its own `stage`, and `abilityIsLive` compares
// that stage to the lore count — so exactly one chapter is live when the event
// is emitted, and the rule lives in one place instead of two.

import { normalizeCounters } from '../services/rules';
import { seatsOf, zoneKey, asSeat } from './seats';

const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5 };

export const isSaga = (card) => /\bsaga\b/i.test(String(card?.typeLine || ''));

/** How many lore counters this Saga has. */
export const loreOf = (card) => normalizeCounters(card).lore || 0;

/**
 * The final chapter's number, read from the printed chapter lines.
 *
 * Read from the CHAPTERS rather than from the "Sacrifice after III" reminder:
 * the reminder is one sentence that a reprint can reword, and the chapters are
 * the thing the rule is actually about. Returns 0 when no chapter line is
 * printed, which makes `finalChapterReached` false and stops this module
 * sacrificing a permanent it does not understand.
 */
export const finalChapter = (card) => {
  let highest = 0;
  for (const line of String(card?.rulesText || '').split('\n')) {
    const m = /^\s*(I{1,3}|IV|V)\s*[—–-]/.exec(line);
    if (m) highest = Math.max(highest, ROMAN[m[1].toUpperCase()] || 0);
  }
  return highest;
};

/**
 * CR 714.3a — the first lore counter, put on as it enters.
 *
 * Idempotent, like `withStartingLoyalty`: a Saga that already carries lore
 * (returning mid-effect, or a scenario board) keeps what it has.
 */
export const withFirstLoreCounter = (card) => {
  if (!isSaga(card) || loreOf(card) > 0) return card;
  return { ...card, counters: { ...normalizeCounters(card), lore: 1 } };
};

/**
 * CR 714.3c — one more lore counter.
 *
 * The rule puts it on as the controller's PRECOMBAT MAIN PHASE begins. This
 * engine's caller runs the sweep as the DRAW step ends instead, one step early
 * — see the note at that call site (Tabletop.jsx). Named here so the next
 * reader does not take this function's placement as the rule.
 */
export const withNextLoreCounter = (card) => {
  if (!isSaga(card)) return card;
  return { ...card, counters: { ...normalizeCounters(card), lore: loreOf(card) + 1 } };
};

/**
 * CR 714.4 — is this Saga done?
 *
 * The "and no chapter ability of it is on the stack" half is the caller's, and
 * it is not optional: sacrificing while chapter III is still waiting to resolve
 * is how a Saga's last chapter silently does nothing. `sagaIsFinished` takes the
 * stack so the question cannot be asked without answering that half.
 */
export const sagaIsFinished = (card, stack = []) => {
  const final = finalChapter(card);
  if (!isSaga(card) || final === 0) return false;
  if (loreOf(card) < final) return false;
  const waiting = (stack || []).some(item =>
    item?.card?.originalCard?.instanceId === card.instanceId ||
    item?.card?.instanceId === card.instanceId);
  return !waiting;
};

/**
 * CR 714.4 as a state-based action — the sibling of `sweepDeadPlaneswalkers`,
 * and deliberately shaped like it: returns { state, changed } so the SBA loop
 * runs to a fixed point.
 *
 * The "no chapter ability on the stack" half is why this takes the stack. A
 * Saga at its final chapter is sacrificed only once that chapter has RESOLVED;
 * sacrificing while it is still waiting is how a Saga's last chapter silently
 * does nothing at all.
 */
export const sweepFinishedSagas = (state,ctx={}) => {
  const departures=[];
  let updated = state;
  let changed = false;
  for (const side of seatsOf(state)) {
    const key = zoneKey(side, 'Battlefield');
    const done = (updated[key] || []).filter(c => sagaIsFinished(c, updated.stack));
    if (done.length === 0) continue;
    changed = true;
    const ids = new Set(done.map(c => c.instanceId));
    const logs = done.map(c => `[Saga] "${c.name}" has finished its final chapter and is sacrificed.`);
    updated = {
      ...updated,
      [key]: (updated[key] || []).filter(c => !ids.has(c.instanceId)),
      logHistory: [...(updated.logHistory || []), ...logs]
    };
    // Owner takes the zone, not the controller — 0.6.0 E9b's rule, and a Saga
    // can change hands. An unstamped owner reads as the player's, as it
    // always has here (this site's fallback bias, stated in the `asSeat` call).
    done.forEach(card => {
      const owner = asSeat(card.owner, 'player');
      const destination=deathDestination(state,card,side);
      departures.push({card,side,destination});
      const grave = zoneKey(owner,destination);
      if (card.isToken) return;
      updated = { ...updated, [grave]: [...(updated[grave] || []), card] };
    });
  }
  for(const {card,side,destination} of departures)updated=emitPermanentLeft(updated,card,side,{...ctx,beforeBattlefieldState:state,deferStateBasedActions:true,forceStackTriggers:true},
    {toGraveyard:destination==='Graveyard',sacrificed:true}).state;
  return { state: orderSimultaneousTriggers(updated,state.stack), changed };
};
