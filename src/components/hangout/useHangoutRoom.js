// src/components/hangout/useHangoutRoom.js — what every part of the Brew Night
// screen reads: one object, `brew`, made from one table (0.96.0).
//
// The couch, the table and the bench each draw a different corner of the same
// night. Hand each its own slice and they drift — the bench counts a deck the
// couch has not heard about, a tile says "engine-run" where the gate says
// "not measured". So there is one `brew`, built here from the table
// (`brewTable.js`), and every column is handed the whole of it:
//
//   room, controller          the night and everything that can be done to it
//   turn, presence, bigPull   who is answering, how each guest took the last
//                             beat, the last pull that stopped the table
//   pendingBrief              a brief dealt and not yet shaken on, or null
//   personas                  { [guestId]: persona } for the guests seated
//   supportOf, supportReady   the engine index (every card "not measured"
//                             until it loads — `supportReady` says when)
//   chips                     the brief's rules with their live state
//   stats, skeleton, legality, spend, pull     the deck, measured
//   scripted, practice        whether the table is answering from the script,
//                             and whether that is its own choice (Practice
//                             Mode, no provider) rather than a model gone quiet
//
// Everything derived is memoised on the part of the room it reads, so a line
// of talk does not re-measure the deck.

import { useMemo, useSyncExternalStore } from 'react';
import { chipFor, normalizeConstraints, ruleZeroOn, spendOf } from '../../services/hangoutConstraints';
import { deckLegality, deckStats, pullValue, ruleZeroAsk, skeletonFor } from '../../services/deckRules';
import { getOpponent } from '../../services/opponents';

/** The personas of the guests seated, by id. A guest the roster no longer knows is left out. */
export const personasOf = (guests) => Object.fromEntries(
  (Array.isArray(guests) ? guests : [])
    .map(id => [id, getOpponent(id)])
    .filter(([id, persona]) => persona && persona.id === id)
);

/** The brief's rules as the bar draws them, in the brief's own order; a rule that cannot be read is left out. */
export const chipsOf = (room, supportOf) => normalizeConstraints(room?.brief?.constraints)
  .map(rule => {
    const chip = chipFor(rule, room, { supportOf });
    return chip ? { ...chip, by: rule.by ?? null, params: rule.params } : null;
  })
  .filter(Boolean);

/**
 * What everything TURNED OVER tonight comes to: `{ packs, total, best,
 * unpriced }`. A card still face down is in the pool from the moment its pack
 * opens, but it has not been pulled yet — count it and a sealed pack's price
 * is on the screen before the tear.
 */
export const pullOf = (room) => {
  const packs = Array.isArray(room?.packs) ? room.packs : [];
  const cards = packs.flatMap(pack => {
    const slots = Array.isArray(pack?.slots) ? pack.slots : [];
    const turned = Number.isFinite(pack?.revealed) ? Math.max(0, pack.revealed) : slots.length;
    return slots.slice(0, turned).map(slot => room.cards?.[slot?.cardId]).filter(Boolean);
  });
  return { packs: packs.length, ...pullValue(cards) };
};

/**
 * Rule 0 as the screen reads it (0.97.0): `{ on, count, cards, ask }`. `on`
 * is the brief's switch. `cards` are the deck's cards that are in by the
 * table's leave, the commander first, one entry a card —
 * `{ cardId, name, slot, partner?, shorts }`, where `shorts` are the reasons in a few
 * words each (a commander can have two). `count` is how many cards that is,
 * and `ask` the text a player sends their table ('' with nothing to ask).
 * All empty while the switch is off: with it off those cards are not "in by
 * leave", they are what the legality light is red about.
 */
export const ruleZeroOf = (room, legality = deckLegality(room)) => {
  const byCard = new Map();
  for (const one of legality.rule0) {
    const held = byCard.get(one.cardId) || { cardId: one.cardId, name: one.name, slot: one.slot, ...(one.partner === true ? { partner: true } : {}), shorts: [] };
    held.shorts.push(one.short);
    byCard.set(one.cardId, held);
  }
  const cards = [...byCard.values()];
  return { on: ruleZeroOn(room), count: cards.length, cards, ask: cards.length ? ruleZeroAsk(room) : '' };
};

/**
 * The screen's one reading of a table. `table` is a `createBrewTable` result
 * and must be the same object for as long as the room is on screen.
 */
export const useHangoutRoom = (table) => {
  const room = useSyncExternalStore(table.store.subscribe, table.store.getRoom, table.store.getRoom);
  const signals = useSyncExternalStore(table.signals.subscribe, table.signals.get, table.signals.get);
  const { supportOf, controller } = table;
  const { supportReady } = signals;

  const personas = useMemo(() => personasOf(room.guests), [room.guests]);

  // The deck's own parts: nothing below re-runs for a line of talk, a card
  // turned over or a guest's offer.
  const { deck, brief, cards, packs, pool } = room;
  const measured = useMemo(() => {
    // `supportReady` is read so the marks are re-drawn when the index lands.
    // The pool is here for one rule only: "only what we opened".
    const view = { deck, brief, cards, pool };
    const legality = deckLegality(view);
    return {
      chips: chipsOf(view, supportReady ? supportOf : undefined),
      stats: deckStats(view, { supportOf: supportReady ? supportOf : undefined }),
      skeleton: skeletonFor(view),
      legality,
      spend: spendOf(view),
      rule0: ruleZeroOf(view, legality)
    };
  }, [deck, brief, cards, pool, supportOf, supportReady]);

  const pull = useMemo(() => pullOf({ packs, cards }), [packs, cards]);

  // Read on every draw: it depends on the saved AI settings as much as on the room.
  const scripted = controller.scripted();
  const practice = table.practice();

  return useMemo(() => ({
    room,
    controller,
    turn: signals.turn,
    presence: signals.presence,
    bigPull: signals.bigPull,
    pendingBrief: signals.pendingBrief,
    personas,
    supportOf,
    supportReady,
    ...measured,
    pull,
    scripted,
    practice
  }), [room, controller, signals, personas, supportOf, supportReady, measured, pull, scripted, practice]);
};
