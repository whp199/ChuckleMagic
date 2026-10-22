// 2026-09-19 — what each object on the stack is aimed at, for the stack
// panel and its arrows.
//
// Reported from a four-seat game: "it wasn't clear which spells on the stack
// were targeting which permanents or other spells on the stack". The panel
// did name a target, in a 0.42rem strip, and only when the id was on the
// human's or the first AI's battlefield — a spell at Teferi's permanent named
// nothing, and a fight spell's second target, a trigger's chosen target and a
// player target were never looked up at all.
//
// This is the one read of a stack item's targets the UI makes. Pure: it
// returns what the item aims at and where that is, and decides nothing.

import { seatsOf, zoneKey } from './seats';

// The zones a chosen target can sit in, in the order they are searched. A
// library is never a target's home (its cards are hidden), so it is not here.
const ZONES = Object.freeze(['Battlefield', 'Graveyard', 'Exile', 'Hand']);

/**
 * Every target id the item carries, in order, without repeats: a sequenced
 * or fixed spell's `targetCardIds`, a grouped spell's `targetGroups`, and the
 * single `targetCardId` every stamp reads — which for a players-zone spell
 * (Sign in Blood) is a seat id.
 */
export const targetIdsOf = (item) => {
  const ids = [];
  const push = (id) => { if (id !== null && id !== undefined && id !== '' && !ids.includes(id)) ids.push(id); };
  if (Array.isArray(item?.targetCardIds)) item.targetCardIds.forEach(push);
  if (Array.isArray(item?.targetGroups)) item.targetGroups.forEach(g => push(g?.targetId));
  push(item?.targetCardId);
  return ids;
};

/** 0.8.4 S16 — a spell aimed at another spell copies it or counters it; the card's own verb says which. */
export const targetVerbOf = (item, target) => {
  if (target?.kind !== 'stack') return 'Targets';
  const text = item?.card?.originalCard?.rulesText || item?.card?.rulesText || '';
  if (/\bexile any number of target spells\b/i.test(text)) return 'Exiles';
  // EDHREC cluster 521 — Commit puts a spell into a library; it counters nothing.
  if (/\bput target spell or nonland permanent into\b/i.test(text)) return 'Targets';
  return /\bcopy target\b/i.test(text) ? 'Copies' : 'Counters';
};

/**
 * The item's targets, resolved against the state:
 *
 *   { id, kind: 'stack',     name, seat, stackId, verb }   another stack object
 *   { id, kind: 'seat',      name: null, seat: id, verb }  a player (the caller names the seat)
 *   { id, kind: 'permanent', name, seat, zone, verb }      on a battlefield, any seat's
 *   { id, kind: 'card',      name, seat, zone, verb }      in a graveyard, exile or hand
 *   { id, kind: 'gone',      name: null, seat: null, verb } nowhere the eye can follow
 *
 * An item with no targets returns []. A 'gone' target is kept rather than
 * dropped: the spell will fizzle, and "aimed at something that left" is the
 * fact a player wants while deciding whether to respond.
 */
export const stackTargetsOf = (item, state) => {
  const stack = Array.isArray(state?.stack) ? state.stack : [];
  const seats = seatsOf(state);
  return targetIdsOf(item).map(id => {
    const onStack = stack.find(s => s !== item && (s?.instanceId === id || s?.card?.instanceId === id));
    if (onStack) return { id, kind: 'stack', name: onStack.card?.name || 'a spell', seat: onStack.controller ?? null, stackId: onStack.instanceId };
    if (seats.includes(id)) return { id, kind: 'seat', name: null, seat: id };
    for (const seat of seats) {
      for (const zone of ZONES) {
        const found = (state?.[zoneKey(seat, zone)] || []).find(c => c?.instanceId === id);
        if (found) return { id, kind: zone === 'Battlefield' ? 'permanent' : 'card', name: found.name || 'a card', seat, zone };
      }
    }
    return { id, kind: 'gone', name: null, seat: null };
  }).map(target => ({ ...target, verb: targetVerbOf(item, target) }));
};
