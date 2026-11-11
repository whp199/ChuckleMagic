// Maximum hand size and the cleanup discard (CR 514.1). 0.4.4 A2.
//
// The cleanup-step runner uses this calculation for both an automatic discard
// and a saved human choice. Cleanup triggers open priority in the same turn;
// once they resolve, another cleanup recalculates the current maximum.

import { zoneKey, asSeat } from './seats';
import { liveEmblems } from './artifactEmblem';

export const DEFAULT_MAX_HAND_SIZE = 7;

// "You have no maximum hand size" — Reliquary Tower, Thought Vessel, Spellbook.
// Common enough in Commander that ignoring it would make the new rule feel
// broken to anyone playing the deck that cares. PERMANENTS only: the scan
// reads battlefields, so a resolved sorcery granting it for the rest of the
// game (Praetor's Counsel) is NOT covered — its controller would still be
// forced to discard. A duration effect needs a state flag, not this scan.
const NO_MAXIMUM = /\byou have no maximum hand size\b/i;
// EDHREC cluster 176 — "Players have no maximum hand size." (Folio of Fancies), any battlefield.
const PLAYERS_NO_MAXIMUM = /\bplayers have no maximum hand size\b/i;

// "Your maximum hand size is N" — Null Profusion, Venser's Journal's opposite
// number. Written out as words because oracle text does.
// EDHREC cluster 170 — up to "twenty" (Twenty-Toed Toad).
const EXPLICIT_MAX = /\byour maximum hand size is (one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|twenty|\d+)\b/i;
// EDHREC cluster 170 — "Each opponent's maximum hand size is reduced by
// seven." (Jin-Gitaxias, Core Augur): read off every OTHER seat's permanents.
const OPPONENT_REDUCED = /\beach opponent['’]s maximum hand size is reduced by (one|two|three|four|five|six|seven|\d+)\b/i;

const WORD_TO_N = {
  one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, twenty: 20
};
const otherFields = (state, side) => Object.keys(state || {})
  .filter(k => /^(?:player|ai\d*)Battlefield$/.test(k) && k !== zoneKey(asSeat(side, 'ai'), 'Battlefield')).flatMap(k => state[k] || []);

// Any seat's zones (four-seat series, step 1D); an unknown side reads the
// AI's, the bias this file has always had.
const fieldFor = (state, side) => state?.[zoneKey(asSeat(side, 'ai'), 'Battlefield')] || [];

const handFor = (state, side) => state?.[zoneKey(asSeat(side, 'ai'), 'Hand')] || [];

// EDHREC cluster 235 — a permanent's text without the emblems it makes:
// Wrenn and Seven prints "You get an emblem with "You have no maximum hand
// size."", which is the emblem's rule, never the walker's own.
// EDHREC cluster 541 — nor a Saga chapter's "You have no maximum hand size for
// as long as you control this Saga" (The Great Synthesis): that begins when
// the chapter resolves, as the `noMaxHandFor` stamp on the Saga.
const ownText = card => String(card?.rulesText || '').replace(/(\bemblem with )["“][^"”]*["”]/gi, '$1""')
  .replace(/\byou have no maximum hand size for as long as you control this saga\b/gi, '');

/**
 * A side's maximum hand size — a number, or Infinity for "no maximum".
 *
 * Infinity rather than a large number or a boolean flag: it makes the caller's
 * arithmetic (`hand.length - max`) correct without a special case, and
 * `Number.isFinite` is the honest test for "is there a limit at all".
 *
 * Only the controller's OWN permanents are read. Reliquary Tower does not
 * remove your opponent's maximum.
 */
export const maxHandSizeFor = (state, side) => {
  // EDHREC cluster 66 — the duration effect the comment above asked for:
  // "You have no maximum hand size for the rest of the game" (Sea Gate
  // Restoration) is a seat flag SET_NO_MAX_HAND_SIZE writes.
  if (state?.noMaximumHandSize?.[asSeat(side, 'ai')]) return Infinity;
  const field = fieldFor(state, side);
  if (field.some(c => NO_MAXIMUM.test(ownText(c)) || (!c.phasedOut && c.noMaxHandFor === asSeat(side, 'ai')))) return Infinity;
  if ([...field, ...otherFields(state, side)].some(c => PLAYERS_NO_MAXIMUM.test(ownText(c)))) return Infinity;
  // EDHREC cluster 235 — the emblem (Wrenn and Seven's, Tamiyo, Inquisitive Student's).
  if (liveEmblems(state || {}).some(e => e.kind === 'quoted' && e.controller === asSeat(side, 'ai') && NO_MAXIMUM.test(e.text || ''))) return Infinity;

  // If several set an explicit maximum, the LAST one to apply wins under CR
  // 613; with no timestamps here, the smallest is the safe read — it can only
  // ever discard more, never let a hand grow past a limit that exists.
  let explicit = null;
  field.forEach(c => {
    const m = String(c?.rulesText || '').match(EXPLICIT_MAX);
    if (!m) return;
    const n = WORD_TO_N[m[1].toLowerCase()] ?? Number(m[1]);
    if (Number.isFinite(n)) explicit = explicit === null ? n : Math.min(explicit, n);
  });
  const reduced = otherFields(state, side).reduce((n, c) => {
    const m = String(c?.rulesText || '').match(OPPONENT_REDUCED);
    return m ? n + (WORD_TO_N[m[1].toLowerCase()] ?? Number(m[1])) : n;
  }, 0);
  return Math.max(0, (explicit === null ? DEFAULT_MAX_HAND_SIZE : explicit) - reduced);
};

/**
 * How many cards this side must discard at cleanup. 0 when they are at or
 * under their maximum, and 0 when they have no maximum at all.
 */
export const cleanupDiscardCount = (state, side) => {
  const max = maxHandSizeFor(state, side);
  if (!Number.isFinite(max)) return 0;
  return Math.max(0, handFor(state, side).length - max);
};
